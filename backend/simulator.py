import random
import math
import time


class TunnelSimulator:
    """Thermal and motor physics simulator for the KAPL Filling Tunnel System."""

    def __init__(self, zones_cfg: list, motors_cfg: list, heaters_cfg: list = None):
        self.zones = {}
        for z in zones_cfg:
            sp = float(z.get("sp", 45.0))
            self.zones[z["id"]] = {
                "id": z["id"],
                "name": z["name"],
                "group": z["group"],
                "sp": sp,
                "pv": round(sp + random.uniform(-1.5, 1.5), 1),
                "alarm_high": float(z.get("alarm_high", 280.0)),
                "warn_high": float(z.get("warn_high", 260.0)),
            }

        self.motors = {}
        for idx, m in enumerate(motors_cfg):
            self.motors[m["id"]] = {
                "id": m["id"],
                "number": idx + 1,
                "name": m["name"],
                "running": True,
                "fault": False,
                "rpm": 1450 if idx < 5 else 320,
                "current_a": round(random.uniform(3.2, 6.8), 1),
            }

        heaters_cfg = heaters_cfg or [
            {"id": f"ht{i}", "name": f"Heater HT{i}"} for i in range(1, 6)
        ]
        self.heaters = {}
        for idx, h in enumerate(heaters_cfg):
            self.heaters[h["id"]] = {
                "id": h["id"],
                "number": idx + 1,
                "name": h["name"],
                "running": True,
            }

        self.ambient_temp = 26.5
        self.start_time = time.time()

    def set_setpoint(self, zone_id: str, new_sp: float):
        if zone_id in self.zones:
            self.zones[zone_id]["sp"] = float(new_sp)

    def set_motor(self, motor_id: str, running: bool):
        if motor_id in self.motors:
            self.motors[motor_id]["running"] = bool(running)
            if not running:
                self.motors[motor_id]["rpm"] = 0
                self.motors[motor_id]["current_a"] = 0.0
            else:
                idx = self.motors[motor_id]["number"] - 1
                self.motors[motor_id]["rpm"] = 1450 if idx < 5 else 320
                self.motors[motor_id]["current_a"] = round(random.uniform(3.5, 6.5), 1)

    def set_heater(self, heater_id: str, running: bool):
        if heater_id in self.heaters:
            self.heaters[heater_id]["running"] = bool(running)

    def step(self) -> dict:
        elapsed = time.time() - self.start_time

        m1_on = self.motors["m1"]["running"]
        m2_on = self.motors["m2"]["running"]
        m3_on = self.motors["m3"]["running"]
        m4_on = self.motors["m4"]["running"]
        m6_on = self.motors["m6"]["running"]

        heater_zone_map = {"t3": "ht1", "t4": "ht2", "t5": "ht3", "t6": "ht4", "t7": "ht5"}
        any_heater_on = any(h["running"] for h in self.heaters.values())
        active_heaters_ratio = sum(1 for h in self.heaters.values() if h["running"]) / max(1, len(self.heaters))

        for zid, z in self.zones.items():
            grp = z["group"]
            sp = z["sp"]
            pv = z["pv"]

            if grp == "DRY":
                target = sp if m1_on else self.ambient_temp + 5.0
            elif grp == "HOT":
                if zid in heater_zone_map:
                    ht_on = self.heaters.get(heater_zone_map[zid], {}).get("running", False)
                    if not ht_on:
                        target = self.ambient_temp + (65.0 if (m2_on or m4_on) else 15.0)
                    elif m2_on and m4_on:
                        target = sp
                    elif m2_on or m4_on:
                        target = sp * 0.78
                    else:
                        target = sp * 0.55
                else:  # t8 recirculation
                    if any_heater_on and m4_on:
                        target = sp * (0.4 + 0.6 * active_heaters_ratio)
                    else:
                        target = self.ambient_temp + 20.0
            else:  # COOL
                target = sp if m3_on else self.ambient_temp + 12.0

            drift = math.sin(elapsed * 0.25 + hash(zid) % 7) * 0.6
            noise = random.uniform(-0.35, 0.35)
            new_pv = pv + (target - pv) * 0.12 + drift * 0.1 + noise
            z["pv"] = round(max(15.0, new_pv), 1)

        for mid, m in self.motors.items():
            if m["running"]:
                base_rpm = 1450 if m["number"] < 6 else 320
                m["rpm"] = int(base_rpm + random.randint(-8, 8))
                m["current_a"] = round(max(1.2, m["current_a"] + random.uniform(-0.15, 0.15)), 1)

        dry_airflow = round(1200 + random.uniform(-18, 18), 0) if m1_on else 0
        cool_airflow = round(1200 + random.uniform(-18, 18), 0) if m3_on else 0
        conveyor_speed = round(12.5 + random.uniform(-0.2, 0.2), 1) if m6_on else 0.0

        return {
            "temperatures": {
                zid: {
                    "id": z["id"],
                    "name": z["name"],
                    "group": z["group"],
                    "sp": round(z["sp"], 1),
                    "pv": z["pv"],
                    "alarm_high": z["alarm_high"],
                    "warn_high": z["warn_high"],
                }
                for zid, z in self.zones.items()
            },
            "motors": {mid: dict(m) for mid, m in self.motors.items()},
            "heaters": {hid: dict(h) for hid, h in self.heaters.items()},
            "dry_airflow": dry_airflow,
            "cool_airflow": cool_airflow,
            "conveyor_speed": conveyor_speed,
        }
