import json
import threading
import time
from pathlib import Path
from datetime import datetime
from simulator import TunnelSimulator
from database import log_alarm
from fx5u_client import MitsubishiFX5UClient, parse_fx5u_address

BASE_DIR = Path(__file__).resolve().parent
CONFIG_PATH = BASE_DIR / "config.json"

DEFAULT_REPORT_FIELDS = [
    {"id": "recipe_type", "label": "Recipe Type", "unit": "", "register": "", "data_type": "string", "words": 10, "sim_value": "AMK"},
    {"id": "product_name", "label": "Product Name", "unit": "", "register": "", "data_type": "string", "words": 10, "sim_value": "AMK 100"},
    {"id": "operator_name", "label": "Opert.Name", "unit": "", "register": "", "data_type": "string", "words": 10, "sim_value": "KRT"},
    {"id": "batch_no", "label": "Batch No", "unit": "", "register": "", "data_type": "string", "words": 10, "sim_value": "17901326"},
    {"id": "batch_size", "label": "Batch Size", "unit": "", "register": "", "data_type": "int", "words": 1, "sim_value": "200 Ltrs"},
    {"id": "set_point", "label": "Set Point", "unit": "Deg C", "register": "", "data_type": "scale_0.1", "words": 1, "sim_value": "350"},
    {"id": "hz_overshoot", "label": "HZ Overshoot", "unit": "Deg C", "register": "", "data_type": "scale_0.1", "words": 1, "sim_value": "360"},
    {"id": "convey_start_temp", "label": "Convey.Start Temp", "unit": "Deg C", "register": "", "data_type": "scale_0.1", "words": 1, "sim_value": "310"},
    {"id": "convey_stop_temp", "label": "Convey.Stop Temp", "unit": "Deg C", "register": "", "data_type": "scale_0.1", "words": 1, "sim_value": "300"},
    {"id": "conv_speed", "label": "Conv Spd (mm/Min)", "unit": "", "register": "", "data_type": "int", "words": 1, "sim_value": "100"},
    {"id": "cz_overshoot", "label": "CZ Overshoot", "unit": "Deg C", "register": "", "data_type": "scale_0.1", "words": 1, "sim_value": ""},
    {"id": "data_logging_time", "label": "Data Logging Time", "unit": "min", "register": "", "data_type": "int", "words": 1, "sim_value": "5"},
]

DEFAULT_SIM_REPORT_VALUES = {f["id"]: f["sim_value"] for f in DEFAULT_REPORT_FIELDS}


def load_config() -> dict:
    if CONFIG_PATH.exists():
        return json.loads(CONFIG_PATH.read_text(encoding="utf-8"))
    return {}


def save_config(cfg: dict):
    CONFIG_PATH.write_text(json.dumps(cfg, indent=2), encoding="utf-8")


class TunnelPLCEngine:
    """Manages Mitsubishi FX5U-32M SLMP/MC-Protocol communication and Simulation mode."""

    def __init__(self):
        self.config = load_config()
        self.simulator = TunnelSimulator(
            self.config.get("zones", []),
            self.config.get("motors", []),
            self.config.get("heaters", []),
        )
        self.client: MitsubishiFX5UClient | None = None
        self.plc_connected = False
        self._plc_lock = threading.Lock()
        self.last_plc_success_at: str | None = None
        self.last_plc_attempt_at: str | None = None
        self.last_plc_error: str | None = None
        self.last_plc_latency_ms: float | None = None
        self.plc_success_count: int = 0
        self.plc_error_count: int = 0

    def reload_config(self):
        with self._plc_lock:
            if self.client is not None:
                self.client.close()
                self.client = None
            self.plc_connected = False
            self.config = load_config()
            self.simulator = TunnelSimulator(
                self.config.get("zones", []),
                self.config.get("motors", []),
                self.config.get("heaters", []),
            )

    def _scale_pv(self, raw_val: float, zone_scale: float = 0.1) -> float:
        if self.config.get("scaling_enabled", False):
            r_min = float(self.config.get("raw_min", 0.0))
            r_max = float(self.config.get("raw_max", 4000.0))
            t_min = float(self.config.get("temp_min", 0.0))
            t_max = float(self.config.get("temp_max", 400.0))
            if r_max == r_min:
                return 0.0
            scaled = t_min + ((raw_val - r_min) / (r_max - r_min)) * (t_max - t_min)
            return round(max(0.0, scaled), 1)
        return round(float(raw_val) * float(zone_scale), 1)

    def _connect_plc(self) -> bool:
        if self.client and self.plc_connected and self.client.is_connected():
            return True
        try:
            ip = self.config.get("plc_ip", "192.168.3.39")
            port = int(self.config.get("plc_port", 5002))
            self.client = MitsubishiFX5UClient(ip=ip, port=port, timeout=1.5)
            self.client.connect()
            self.plc_connected = True
            return True
        except Exception as exc:
            if self.client:
                self.client.close()
            self.plc_connected = False
            self.last_plc_error = str(exc)
            return False

    def read_telemetry(self) -> dict:
        use_sim = bool(self.config.get("use_simulation", True))
        ts = datetime.now().astimezone().isoformat(timespec="seconds")

        if not use_sim:
            with self._plc_lock:
                self.last_plc_attempt_at = ts
                t_start = time.perf_counter()
                if self._connect_plc():
                    try:
                        temps = {}
                        for z in self.config.get("zones", []):
                            reg = z.get("register", "D100")
                            raw_val = float(self.client.read_register_value(reg))
                            pv = self._scale_pv(raw_val, float(z.get("scale", 0.1)))
                            temps[z["id"]] = {
                                "id": z["id"],
                                "name": z["name"],
                                "group": z["group"],
                                "register": reg,
                                "sp": float(z.get("sp", 0.0)),
                                "pv": pv,
                                "alarm_high": float(z.get("alarm_high", 280.0)),
                                "warn_high": float(z.get("warn_high", 260.0)),
                            }

                        motors = {}
                        for idx, m in enumerate(self.config.get("motors", [])):
                            reg = m.get("register", f"Y{idx}")
                            running = bool(self.client.read_register_value(reg))
                            motors[m["id"]] = {
                                "id": m["id"],
                                "number": idx + 1,
                                "name": m["name"],
                                "register": reg,
                                "running": running,
                                "fault": False,
                                "rpm": (1450 if idx < 5 else 320) if running else 0,
                                "current_a": 4.8 if running else 0.0,
                            }

                        heaters = {}
                        for idx, h in enumerate(self.config.get("heaters", [])):
                            reg = h.get("register", f"Y{idx + 6}")
                            running = bool(self.client.read_register_value(reg))
                            heaters[h["id"]] = {
                                "id": h["id"],
                                "number": idx + 1,
                                "name": h["name"],
                                "register": reg,
                                "running": running,
                            }

                        trigger_enabled = bool(self.config.get("logging_trigger_enabled", True))
                        trigger_reg = str(self.config.get("logging_trigger_register", "M100") or "").strip().upper()
                        if trigger_enabled:
                            log_bit_on = bool(self.client.read_register_value(trigger_reg)) if trigger_reg else False
                        else:
                            log_bit_on = True

                        payload = {
                            "timestamp": ts,
                            "connected": True,
                            "is_simulation": False,
                            "mode": "FX5U LIVE",
                            "logging_trigger_enabled": trigger_enabled,
                            "logging_trigger_register": trigger_reg,
                            "logging_trigger_active": log_bit_on,
                            "logging_active": bool(self.config.get("logging_enabled", True)) and log_bit_on,
                            "temperatures": temps,
                            "motors": motors,
                            "heaters": heaters,
                            "dry_airflow": 1200 if motors.get("m1", {}).get("running") else 0,
                            "cool_airflow": 1200 if motors.get("m3", {}).get("running") else 0,
                            "conveyor_speed": 12.5 if motors.get("m6", {}).get("running") else 0.0,
                        }
                        self.last_plc_success_at = ts
                        self.last_plc_error = None
                        self.last_plc_latency_ms = round((time.perf_counter() - t_start) * 1000.0, 1)
                        self.plc_success_count += 1
                    except Exception as exc:
                        if self.client:
                            self.client.close()
                        self.plc_connected = False
                        self.last_plc_error = str(exc)
                        self.last_plc_latency_ms = None
                        self.plc_error_count += 1
                        payload = self._offline_payload(ts)
                else:
                    self.last_plc_latency_ms = None
                    self.plc_error_count += 1
                    payload = self._offline_payload(ts)
        else:
            sim_data = self.simulator.step()
            # Attach configured registers for display
            for z in self.config.get("zones", []):
                if z["id"] in sim_data["temperatures"]:
                    sim_data["temperatures"][z["id"]]["register"] = z.get("register", "")
            for m in self.config.get("motors", []):
                if m["id"] in sim_data["motors"]:
                    sim_data["motors"][m["id"]]["register"] = m.get("register", "")
            for h in self.config.get("heaters", []):
                if h["id"] in sim_data["heaters"]:
                    sim_data["heaters"][h["id"]]["register"] = h.get("register", "")

            trigger_enabled = bool(self.config.get("logging_trigger_enabled", True))
            trigger_reg = str(self.config.get("logging_trigger_register", "M100") or "").strip().upper()
            sim_bit = bool(self.config.get("sim_logging_bit", True))
            log_bit_on = (sim_bit if trigger_reg else False) if trigger_enabled else True

            payload = {
                "timestamp": ts,
                "connected": True,
                "is_simulation": True,
                "mode": "SIMULATION",
                "logging_trigger_enabled": trigger_enabled,
                "logging_trigger_register": trigger_reg,
                "logging_trigger_active": log_bit_on,
                "logging_active": bool(self.config.get("logging_enabled", True)) and log_bit_on,
                **sim_data,
            }

        if payload.get("connected", False):
            status_summary = "OPERATIONAL"
            for zid, z in payload["temperatures"].items():
                pv = z.get("pv")
                if pv is None:
                    continue
                if pv >= z["alarm_high"]:
                    status_summary = "ALARM"
                    log_alarm(z["name"], "CRITICAL", f"High temperature alarm ({pv}°C >= {z['alarm_high']}°C)", pv)
                elif pv >= z["warn_high"] and status_summary != "ALARM":
                    status_summary = "WARNING"
                    log_alarm(z["name"], "WARNING", f"Elevated temperature warning ({pv}°C >= {z['warn_high']}°C)", pv)
            payload["status_summary"] = status_summary
        else:
            payload["status_summary"] = "PLC OFFLINE"

        return payload

    def _offline_payload(self, ts: str) -> dict:
        temps = {
            z["id"]: {
                "id": z["id"],
                "name": z["name"],
                "group": z["group"],
                "register": z.get("register", ""),
                "sp": float(z.get("sp", 0.0)),
                "pv": None,
                "alarm_high": float(z.get("alarm_high", 280.0)),
                "warn_high": float(z.get("warn_high", 260.0)),
            }
            for z in self.config.get("zones", [])
        }
        motors = {
            m["id"]: {
                "id": m["id"],
                "number": idx + 1,
                "name": m["name"],
                "register": m.get("register", ""),
                "running": False,
                "fault": False,
                "rpm": 0,
                "current_a": 0.0,
            }
            for idx, m in enumerate(self.config.get("motors", []))
        }
        heaters = {
            h["id"]: {
                "id": h["id"],
                "number": idx + 1,
                "name": h["name"],
                "register": h.get("register", ""),
                "running": False,
            }
            for idx, h in enumerate(self.config.get("heaters", []))
        }
        return {
            "timestamp": ts,
            "connected": False,
            "is_simulation": False,
            "mode": "PLC OFFLINE",
            "logging_trigger_enabled": bool(self.config.get("logging_trigger_enabled", True)),
            "logging_trigger_register": str(self.config.get("logging_trigger_register", "M100") or "").strip().upper(),
            "logging_trigger_active": False,
            "logging_active": False,
            "temperatures": temps,
            "motors": motors,
            "heaters": heaters,
            "dry_airflow": 0,
            "cool_airflow": 0,
            "conveyor_speed": 0.0,
        }

    def write_setpoint(self, zone_id: str, new_sp: float) -> bool:
        self.simulator.set_setpoint(zone_id, new_sp)
        for z in self.config.get("zones", []):
            if z["id"] == zone_id:
                z["sp"] = float(new_sp)
                save_config(self.config)
                return True
        return False

    def write_motor(self, motor_id: str, running: bool) -> bool:
        self.simulator.set_motor(motor_id, running)
        return True

    def write_heater(self, heater_id: str, running: bool) -> bool:
        self.simulator.set_heater(heater_id, running)
        return True

    def get_plc_status(self) -> dict:
        use_sim = bool(self.config.get("use_simulation", True))
        connected = False if use_sim else bool(self.plc_connected and self.client and self.client.is_connected())
        return {
            "use_simulation": use_sim,
            "plc_ip": self.config.get("plc_ip", "192.168.3.39"),
            "plc_port": int(self.config.get("plc_port", 5002)),
            "connected": connected,
            "communication_happening": (not use_sim) and connected and self.last_plc_error is None and self.last_plc_success_at is not None,
            "communicated_before": self.last_plc_success_at is not None,
            "last_success_at": self.last_plc_success_at,
            "last_attempt_at": self.last_plc_attempt_at,
            "last_error": self.last_plc_error,
            "last_latency_ms": self.last_plc_latency_ms,
            "success_count": self.plc_success_count,
            "error_count": self.plc_error_count,
        }

    def test_plc_connection(self, ip: str | None = None, port: int | None = None, register: str | None = None) -> dict:
        target_ip = str(ip or self.config.get("plc_ip", "192.168.3.39")).strip()
        target_port = int(port if port is not None else self.config.get("plc_port", 5002))
        default_reg = (self.config.get("zones") or [{}])[0].get("register", "D100")
        target_reg = str(register or default_reg).strip().upper()
        tested_at = datetime.now().astimezone().isoformat(timespec="seconds")
        t_start = time.perf_counter()

        test_client: MitsubishiFX5UClient | None = None
        try:
            parsed = parse_fx5u_address(target_reg)
            with self._plc_lock:
                if (
                    not bool(self.config.get("use_simulation", True))
                    and self.plc_connected
                    and self.client is not None
                    and self.client.is_connected()
                    and self.client.ip == target_ip
                    and self.client.port == target_port
                ):
                    val = self.client.read_register_value(parsed["raw"])
                else:
                    test_client = MitsubishiFX5UClient(ip=target_ip, port=target_port, timeout=2.0)
                    test_client.connect()
                    val = test_client.read_register_value(parsed["raw"])
            latency_ms = round((time.perf_counter() - t_start) * 1000.0, 1)
            self.last_plc_success_at = tested_at
            self.last_plc_error = None
            return {
                "ok": True,
                "ip": target_ip,
                "port": target_port,
                "register": parsed["raw"],
                "sample_value": val,
                "latency_ms": latency_ms,
                "tested_at": tested_at,
                "error": None,
            }
        except Exception as exc:
            latency_ms = round((time.perf_counter() - t_start) * 1000.0, 1)
            return {
                "ok": False,
                "ip": target_ip,
                "port": target_port,
                "register": target_reg,
                "sample_value": None,
                "latency_ms": latency_ms,
                "tested_at": tested_at,
                "error": str(exc),
            }
        finally:
            if test_client is not None:
                test_client.close()

    def read_report_metadata(self) -> dict:
        fields_cfg = self.config.get("report_fields") or DEFAULT_REPORT_FIELDS
        use_sim = bool(self.config.get("use_simulation", True))
        generated_at = datetime.now().astimezone().strftime("%Y-%m-%d %H:%M:%S")
        results = []

        if not use_sim:
            with self._plc_lock:
                connected = self._connect_plc()
                for f in fields_cfg:
                    reg = str(f.get("register") or "").strip().upper()
                    dtype = f.get("data_type", "int")
                    words = int(f.get("words") or 10)
                    val = ""
                    if connected and reg:
                        try:
                            val = self.client.read_typed_value(reg, data_type=dtype, word_count=words)
                        except Exception:
                            val = ""
                    results.append({
                        "id": f.get("id", ""),
                        "label": f.get("label", ""),
                        "unit": f.get("unit", ""),
                        "register": reg,
                        "data_type": dtype,
                        "value": val,
                    })
        else:
            for f in fields_cfg:
                fid = f.get("id", "")
                sim_val = f.get("sim_value")
                if sim_val is None:
                    sim_val = DEFAULT_SIM_REPORT_VALUES.get(fid, "")
                results.append({
                    "id": fid,
                    "label": f.get("label", ""),
                    "unit": f.get("unit", ""),
                    "register": str(f.get("register") or "").strip().upper(),
                    "data_type": f.get("data_type", "int"),
                    "value": sim_val,
                })

        return {
            "generated_at": generated_at,
            "fields": results,
        }
