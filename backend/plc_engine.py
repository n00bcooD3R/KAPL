import json
from pathlib import Path
from datetime import datetime
from simulator import TunnelSimulator
from database import log_alarm
from fx5u_client import MitsubishiFX5UClient

BASE_DIR = Path(__file__).resolve().parent
CONFIG_PATH = BASE_DIR / "config.json"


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

    def reload_config(self):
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
        except Exception:
            if self.client:
                self.client.close()
            self.plc_connected = False
            return False

    def read_telemetry(self) -> dict:
        use_sim = bool(self.config.get("use_simulation", True))
        ts = datetime.now().astimezone().isoformat(timespec="seconds")

        if not use_sim:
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

                    payload = {
                        "timestamp": ts,
                        "connected": True,
                        "is_simulation": False,
                        "mode": "FX5U LIVE",
                        "temperatures": temps,
                        "motors": motors,
                        "heaters": heaters,
                        "dry_airflow": 1200 if motors.get("m1", {}).get("running") else 0,
                        "cool_airflow": 1200 if motors.get("m3", {}).get("running") else 0,
                        "conveyor_speed": 12.5 if motors.get("m6", {}).get("running") else 0.0,
                    }
                except Exception:
                    if self.client:
                        self.client.close()
                    self.plc_connected = False
                    payload = self._offline_payload(ts)
            else:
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

            payload = {
                "timestamp": ts,
                "connected": True,
                "is_simulation": True,
                "mode": "SIMULATION",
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
