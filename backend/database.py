import sqlite3
from pathlib import Path
from datetime import datetime

BASE_DIR = Path(__file__).resolve().parent
DB_PATH = BASE_DIR / "scada_logs.db"


def get_connection():
    con = sqlite3.connect(DB_PATH)
    con.row_factory = sqlite3.Row
    return con


def init_database():
    with get_connection() as con:
        con.execute("""
            CREATE TABLE IF NOT EXISTS telemetry_logs (
                id INTEGER PRIMARY KEY AUTOINCREMENT,
                timestamp TEXT NOT NULL,
                t1_sp REAL NOT NULL, t1_pv REAL NOT NULL,
                t2_sp REAL NOT NULL, t2_pv REAL NOT NULL,
                t3_sp REAL NOT NULL, t3_pv REAL NOT NULL,
                t4_sp REAL NOT NULL, t4_pv REAL NOT NULL,
                t5_sp REAL NOT NULL, t5_pv REAL NOT NULL,
                t6_sp REAL NOT NULL, t6_pv REAL NOT NULL,
                t7_sp REAL NOT NULL, t7_pv REAL NOT NULL,
                t8_sp REAL NOT NULL, t8_pv REAL NOT NULL,
                t9_sp REAL NOT NULL, t9_pv REAL NOT NULL,
                t10_sp REAL NOT NULL, t10_pv REAL NOT NULL,
                m1_running INTEGER NOT NULL DEFAULT 1,
                m2_running INTEGER NOT NULL DEFAULT 1,
                m3_running INTEGER NOT NULL DEFAULT 1,
                m4_running INTEGER NOT NULL DEFAULT 1,
                m5_running INTEGER NOT NULL DEFAULT 1,
                m6_running INTEGER NOT NULL DEFAULT 1,
                dry_airflow REAL NOT NULL DEFAULT 1200.0,
                cool_airflow REAL NOT NULL DEFAULT 1200.0,
                conveyor_speed REAL NOT NULL DEFAULT 12.5,
                status_summary TEXT NOT NULL DEFAULT 'OPERATIONAL'
            )
        """)

        con.execute("""
            CREATE TABLE IF NOT EXISTS alarms (
                id INTEGER PRIMARY KEY AUTOINCREMENT,
                timestamp TEXT NOT NULL,
                tag TEXT NOT NULL,
                severity TEXT NOT NULL,
                message TEXT NOT NULL,
                value REAL,
                acknowledged INTEGER NOT NULL DEFAULT 0,
                ack_timestamp TEXT
            )
        """)

        con.execute("""
            CREATE TABLE IF NOT EXISTS setpoint_audit (
                id INTEGER PRIMARY KEY AUTOINCREMENT,
                timestamp TEXT NOT NULL,
                target_unit TEXT NOT NULL,
                old_value REAL,
                new_value REAL NOT NULL,
                operator TEXT DEFAULT 'SYSTEM'
            )
        """)
        con.commit()


def save_telemetry(data: dict):
    temps = data.get("temperatures", {})
    motors = data.get("motors", {})

    def _t(key: str, field: str, default: float = 0.0) -> float:
        val = temps.get(key, {}).get(field)
        return float(val) if val is not None else default

    def _m(key: str) -> int:
        return 1 if motors.get(key, {}).get("running", False) else 0

    with get_connection() as con:
        con.execute("""
            INSERT INTO telemetry_logs (
                timestamp,
                t1_sp, t1_pv, t2_sp, t2_pv, t3_sp, t3_pv, t4_sp, t4_pv, t5_sp, t5_pv,
                t6_sp, t6_pv, t7_sp, t7_pv, t8_sp, t8_pv, t9_sp, t9_pv, t10_sp, t10_pv,
                m1_running, m2_running, m3_running, m4_running, m5_running, m6_running,
                dry_airflow, cool_airflow, conveyor_speed, status_summary
            ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
        """, (
            data.get("timestamp", datetime.now().astimezone().isoformat()),
            _t("t1", "sp"), _t("t1", "pv"),
            _t("t2", "sp"), _t("t2", "pv"),
            _t("t3", "sp"), _t("t3", "pv"),
            _t("t4", "sp"), _t("t4", "pv"),
            _t("t5", "sp"), _t("t5", "pv"),
            _t("t6", "sp"), _t("t6", "pv"),
            _t("t7", "sp"), _t("t7", "pv"),
            _t("t8", "sp"), _t("t8", "pv"),
            _t("t9", "sp"), _t("t9", "pv"),
            _t("t10", "sp"), _t("t10", "pv"),
            _m("m1"), _m("m2"), _m("m3"), _m("m4"), _m("m5"), _m("m6"),
            float(data.get("dry_airflow", 1200.0)),
            float(data.get("cool_airflow", 1200.0)),
            float(data.get("conveyor_speed", 12.5)),
            data.get("status_summary", "OPERATIONAL"),
        ))
        con.commit()


def log_alarm(tag: str, severity: str, message: str, value: float = None):
    with get_connection() as con:
        existing = con.execute("""
            SELECT id FROM alarms
            WHERE tag = ? AND message = ? AND acknowledged = 0
            ORDER BY id DESC LIMIT 1
        """, (tag, message)).fetchone()

        if not existing:
            con.execute("""
                INSERT INTO alarms (timestamp, tag, severity, message, value, acknowledged)
                VALUES (?, ?, ?, ?, ?, 0)
            """, (datetime.now().astimezone().isoformat(timespec="seconds"), tag, severity, message, value))
            con.commit()


def acknowledge_alarm(alarm_id: int):
    with get_connection() as con:
        con.execute("""
            UPDATE alarms
            SET acknowledged = 1, ack_timestamp = ?
            WHERE id = ?
        """, (datetime.now().astimezone().isoformat(timespec="seconds"), alarm_id))
        con.commit()


def get_alarms(limit: int = 50, active_only: bool = False, start_iso: str = None, end_iso: str = None):
    with get_connection() as con:
        conditions = []
        params = []
        if active_only:
            conditions.append("acknowledged = 0")
        if start_iso:
            conditions.append("timestamp >= ?")
            params.append(start_iso)
        if end_iso:
            conditions.append("timestamp <= ?")
            params.append(end_iso)

        where_clause = f"WHERE {' AND '.join(conditions)}" if conditions else ""
        params.append(limit)
        rows = con.execute(
            f"SELECT * FROM alarms {where_clause} ORDER BY id DESC LIMIT ?",
            tuple(params)
        ).fetchall()
        return [dict(r) for r in rows]


def fetch_telemetry_logs(start_iso: str = None, end_iso: str = None, interval_seconds: int = 5):
    with get_connection() as con:
        conditions = []
        params = []
        if start_iso:
            conditions.append("timestamp >= ?")
            params.append(start_iso)
        if end_iso:
            conditions.append("timestamp <= ?")
            params.append(end_iso)

        where_clause = f"WHERE {' AND '.join(conditions)}" if conditions else ""
        rows = con.execute(
            f"SELECT * FROM telemetry_logs {where_clause} ORDER BY id ASC",
            tuple(params),
        ).fetchall()

        if not rows:
            return []

        if interval_seconds <= 5:
            return [dict(r) for r in rows]

        sampled = []
        last_ts = None
        for r in rows:
            row_dict = dict(r)
            try:
                cur_ts = datetime.fromisoformat(row_dict["timestamp"])
                if last_ts is None or (cur_ts - last_ts).total_seconds() >= interval_seconds:
                    sampled.append(row_dict)
                    last_ts = cur_ts
            except Exception:
                sampled.append(row_dict)
        return sampled


def fetch_recent_history(limit: int = 60):
    with get_connection() as con:
        rows = con.execute("""
            SELECT * FROM telemetry_logs
            ORDER BY id DESC LIMIT ?
        """, (limit,)).fetchall()
        return [dict(r) for r in reversed(rows)]


def log_setpoint_change(target_unit: str, old_value: float, new_value: float, operator: str = "OPERATOR"):
    with get_connection() as con:
        con.execute("""
            INSERT INTO setpoint_audit (timestamp, target_unit, old_value, new_value, operator)
            VALUES (?, ?, ?, ?, ?)
        """, (datetime.now().astimezone().isoformat(timespec="seconds"), target_unit, old_value, new_value, operator))
        con.commit()
