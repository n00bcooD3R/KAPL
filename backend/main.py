import asyncio
from contextlib import asynccontextmanager
from pathlib import Path
from datetime import datetime
from fastapi import FastAPI, WebSocket, WebSocketDisconnect, HTTPException, Query
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import StreamingResponse
from fastapi.staticfiles import StaticFiles
from pydantic import BaseModel

from database import (
    init_database,
    save_telemetry,
    get_alarms,
    acknowledge_alarm,
    fetch_recent_history,
    log_setpoint_change,
)
from plc_engine import TunnelPLCEngine, load_config, save_config, DEFAULT_REPORT_FIELDS
from fx5u_client import parse_fx5u_address
from exporter import generate_excel_report

engine = TunnelPLCEngine()
connected_clients: set[WebSocket] = set()
latest_telemetry: dict = {}


class SetpointRequest(BaseModel):
    zone_id: str
    setpoint: float


class MotorControlRequest(BaseModel):
    motor_id: str
    running: bool


class HeaterControlRequest(BaseModel):
    heater_id: str
    running: bool


class AdminVerifyRequest(BaseModel):
    password: str


class PlcTestRequest(BaseModel):
    plc_ip: str | None = None
    plc_port: int | None = None
    register: str | None = None


async def telemetry_loop():
    global latest_telemetry
    last_log_ts = 0.0
    while True:
        try:
            data = engine.read_telemetry()
            data["active_alarms"] = get_alarms(limit=50, active_only=True)
            latest_telemetry = data

            cfg = load_config()
            now_ts = asyncio.get_event_loop().time()
            interval = max(1, int(cfg.get("log_interval_seconds", 5)))
            should_log = (
                cfg.get("logging_enabled", True)
                and data.get("connected", False)
                and data.get("logging_active", False)
            )
            if should_log and (now_ts - last_log_ts >= interval):
                save_telemetry(data)
                last_log_ts = now_ts

            dead = []
            for ws in connected_clients:
                try:
                    await ws.send_json(data)
                except Exception:
                    dead.append(ws)
            for ws in dead:
                connected_clients.discard(ws)
        except Exception as exc:
            print("Telemetry loop error:", exc)
        await asyncio.sleep(1.0)


@asynccontextmanager
async def lifespan(app: FastAPI):
    init_database()
    task = asyncio.create_task(telemetry_loop())
    yield
    task.cancel()


app = FastAPI(title="KAPL Filling Tunnel SCADA API", lifespan=lifespan)

app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)


@app.get("/api/live")
def get_live():
    if not latest_telemetry:
        return engine.read_telemetry()
    return latest_telemetry


@app.get("/api/history")
def get_history(limit: int = Query(60, ge=1, le=500)):
    return fetch_recent_history(limit=limit)


@app.get("/api/alarms")
def list_alarms(limit: int = Query(50, ge=1, le=500), active_only: bool = False):
    return get_alarms(limit=limit, active_only=active_only)


@app.post("/api/alarms/{alarm_id}/ack")
def ack_alarm(alarm_id: int):
    acknowledge_alarm(alarm_id)
    return {"status": "ok", "id": alarm_id}


def _require_simulation():
    if not load_config().get("use_simulation", True):
        raise HTTPException(status_code=403, detail="Controls disabled in PLC Live Mode (read-only)")


@app.post("/api/setpoint")
def update_setpoint(req: SetpointRequest):
    _require_simulation()
    old_sp = engine.simulator.zones.get(req.zone_id, {}).get("sp")
    ok = engine.write_setpoint(req.zone_id, req.setpoint)
    if not ok:
        raise HTTPException(status_code=404, detail="Zone not found")
    log_setpoint_change(req.zone_id, old_sp, req.setpoint)
    return {"status": "ok", "zone_id": req.zone_id, "setpoint": req.setpoint}


@app.post("/api/motor")
def control_motor(req: MotorControlRequest):
    _require_simulation()
    ok = engine.write_motor(req.motor_id, req.running)
    if not ok:
        raise HTTPException(status_code=404, detail="Motor not found")
    return {"status": "ok", "motor_id": req.motor_id, "running": req.running}


@app.post("/api/heater")
def control_heater(req: HeaterControlRequest):
    _require_simulation()
    ok = engine.write_heater(req.heater_id, req.running)
    if not ok:
        raise HTTPException(status_code=404, detail="Heater not found")
    return {"status": "ok", "heater_id": req.heater_id, "running": req.running}


@app.post("/api/motor/emergency_stop")
def emergency_stop():
    _require_simulation()
    for i in range(1, 7):
        engine.write_motor(f"m{i}", False)
    for i in range(1, 6):
        engine.write_heater(f"ht{i}", False)
    return {"status": "ok", "message": "All 6 motors and 5 heaters stopped"}


@app.post("/api/motor/start_all")
def start_all_motors():
    _require_simulation()
    for i in range(1, 7):
        engine.write_motor(f"m{i}", True)
    for i in range(1, 6):
        engine.write_heater(f"ht{i}", True)
    return {"status": "ok", "message": "All 6 motors and 5 heaters started"}


@app.get("/api/config")
def get_config():
    cfg = dict(load_config())
    cfg.pop("admin_password", None)
    if not cfg.get("report_fields"):
        cfg["report_fields"] = DEFAULT_REPORT_FIELDS
    return cfg


@app.post("/api/config")
def update_config(new_cfg: dict):
    cfg = load_config()
    for key in [
        "plc_ip",
        "plc_port",
        "use_simulation",
        "logging_enabled",
        "logging_trigger_enabled",
        "logging_trigger_register",
        "sim_logging_bit",
        "log_interval_seconds",
        "scaling_enabled",
        "raw_min",
        "raw_max",
        "temp_min",
        "temp_max",
    ]:
        if key in new_cfg:
            cfg[key] = new_cfg[key]

    # Validate & save FX5U registers for logging trigger, zones, motors, and heaters
    try:
        trigger_enabled = bool(cfg.get("logging_trigger_enabled", True))
        trigger_reg = str(cfg.get("logging_trigger_register", "") or "").strip().upper()
        if trigger_reg:
            parsed_trigger = parse_fx5u_address(trigger_reg)
            if parsed_trigger["kind"] != "bit" and parsed_trigger["bit_index"] is None:
                raise ValueError(
                    f"Logging trigger register '{trigger_reg}' must be a bit/coil (e.g. M100, X0, D200.0)"
                )
            cfg["logging_trigger_register"] = parsed_trigger["raw"]
        elif trigger_enabled:
            raise ValueError("Logging trigger memory bit register is required when trigger gating is enabled")
        else:
            cfg["logging_trigger_register"] = ""

        if isinstance(new_cfg.get("zones"), list):
            for item in new_cfg["zones"]:
                if "register" in item:
                    parse_fx5u_address(item["register"])
            cfg["zones"] = new_cfg["zones"]

        if isinstance(new_cfg.get("motors"), list):
            for item in new_cfg["motors"]:
                if "register" in item:
                    parse_fx5u_address(item["register"])
            cfg["motors"] = new_cfg["motors"]

        if isinstance(new_cfg.get("heaters"), list):
            for item in new_cfg["heaters"]:
                if "register" in item:
                    parse_fx5u_address(item["register"])
            cfg["heaters"] = new_cfg["heaters"]

        if isinstance(new_cfg.get("report_fields"), list):
            cleaned_fields = []
            for item in new_cfg["report_fields"]:
                reg = str(item.get("register") or "").strip().upper()
                if reg:
                    parsed = parse_fx5u_address(reg)
                    if parsed["kind"] != "word" or parsed["bit_index"] is not None:
                        raise ValueError(
                            f"Report field '{item.get('label', item.get('id'))}' register '{reg}' must be a word register (e.g. D300)"
                        )
                    reg = parsed["raw"]
                cleaned_fields.append({**item, "register": reg})
            cfg["report_fields"] = cleaned_fields
    except ValueError as exc:
        raise HTTPException(status_code=400, detail=str(exc))

    save_config(cfg)
    engine.reload_config()
    return {"status": "ok"}


@app.post("/api/admin/verify")
def verify_admin(req: AdminVerifyRequest):
    cfg = load_config()
    if req.password == cfg.get("admin_password", "admin123"):
        return {"authorized": True}
    raise HTTPException(status_code=401, detail="Invalid password")


@app.get("/api/plc/status")
def get_plc_status():
    return engine.get_plc_status()


@app.post("/api/plc/test")
def test_plc_connection(req: PlcTestRequest):
    return engine.test_plc_connection(ip=req.plc_ip, port=req.plc_port, register=req.register)


@app.get("/api/report/preview")
def preview_report_header():
    return engine.read_report_metadata()


@app.get("/api/export.xlsx")
def export_excel(
    start: str | None = Query(None),
    end: str | None = Query(None),
    interval: int = Query(5, ge=5, le=7200),
):
    report_meta = engine.read_report_metadata()
    buf = generate_excel_report(start, end, interval_seconds=interval, report_meta=report_meta)
    filename = f"KAPL_Tunnel_Report_{datetime.now().strftime('%Y%m%d_%H%M%S')}.xlsx"
    return StreamingResponse(
        buf,
        media_type="application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
        headers={"Content-Disposition": f'attachment; filename="{filename}"'},
    )


@app.websocket("/ws/live")
async def websocket_live(ws: WebSocket):
    await ws.accept()
    connected_clients.add(ws)
    try:
        if latest_telemetry:
            await ws.send_json(latest_telemetry)
        while True:
            await ws.receive_text()
    except WebSocketDisconnect:
        connected_clients.discard(ws)


DIST_DIR = Path(__file__).resolve().parent.parent / "frontend" / "dist"
if DIST_DIR.exists():
    app.mount("/", StaticFiles(directory=str(DIST_DIR), html=True), name="static")
