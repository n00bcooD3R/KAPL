from io import BytesIO
from pathlib import Path
from datetime import datetime
from openpyxl import Workbook
from openpyxl.chart import LineChart, Reference
from openpyxl.drawing.image import Image as XLImage
from openpyxl.styles import Font, PatternFill, Alignment, Border, Side
from openpyxl.worksheet.table import Table, TableStyleInfo
from openpyxl.utils import get_column_letter
from database import fetch_telemetry_logs, get_alarms

LOGO_PATH = Path(__file__).resolve().parent.parent / "frontend" / "public" / "kapl-logo.png"


def generate_excel_report(
    start_iso: str | None = None,
    end_iso: str | None = None,
    interval_seconds: int = 5,
    report_meta: dict | None = None,
) -> BytesIO:
    logs = fetch_telemetry_logs(start_iso, end_iso, interval_seconds=interval_seconds)
    alarms = get_alarms(limit=500, start_iso=start_iso, end_iso=end_iso)

    meta = report_meta or {}
    generated_at = meta.get("generated_at") or datetime.now().astimezone().strftime("%Y-%m-%d %H:%M:%S")
    field_map = {f.get("id"): f.get("value", "") for f in meta.get("fields", [])}

    def _val(fid: str) -> str:
        v = field_map.get(fid, "")
        return "" if v is None else str(v)

    wb = Workbook()

    # --- Sheet 1: Tunnel Telemetry Logs ---
    ws_data = wb.active
    ws_data.title = "Tunnel Telemetry Logs"

    headers = ["Timestamp"]
    for i in range(1, 11):
        headers.append(f"T{i} SP (°C)")
        headers.append(f"T{i} PV (°C)")
    for i in range(1, 7):
        headers.append(f"Motor {i}")
    headers.extend(["Dry Airflow (CFM)", "Cool Airflow (CFM)", "Conveyor (m/min)", "Status"])

    # Company Banner (Rows 1-3)
    banner_fill = PatternFill(fill_type="solid", fgColor="0F172A")
    for r in range(1, 4):
        for c in range(1, 9):
            ws_data.cell(row=r, column=c).fill = banner_fill

    ws_data.row_dimensions[1].height = 22
    ws_data.row_dimensions[2].height = 22
    ws_data.row_dimensions[3].height = 18

    if LOGO_PATH.exists():
        try:
            logo_img = XLImage(str(LOGO_PATH))
            logo_img.width = 187
            logo_img.height = 50
            ws_data.add_image(logo_img, "A1")
        except Exception:
            pass

    ws_data.merge_cells("C1:H2")
    title_cell = ws_data["C1"]
    title_cell.value = "KARNATAKA ANTIBIOTICS & PHARMA LIMITED PVT.LTD"
    title_cell.font = Font(bold=True, color="FFFFFF", size=14)
    title_cell.alignment = Alignment(horizontal="center", vertical="center")

    ws_data.merge_cells("C3:H3")
    sub_cell = ws_data["C3"]
    sub_cell.value = "KAPL FILLING TUNNEL SYSTEM - BATCH & TEMPERATURE REPORT"
    sub_cell.font = Font(bold=True, color="38BDF8", size=10)
    sub_cell.alignment = Alignment(horizontal="center", vertical="center")

    ws_data.row_dimensions[4].height = 8

    # Report Batch & Process Metadata (Rows 5-11)
    thin = Side(border_style="thin", color="CBD5E1")
    meta_border = Border(left=thin, right=thin, top=thin, bottom=thin)
    label_fill = PatternFill(fill_type="solid", fgColor="F1F5F9")
    val_fill = PatternFill(fill_type="solid", fgColor="FFFFFF")

    left_rows = [
        ("Recipe Type  :", _val("recipe_type")),
        ("Product Name :", _val("product_name")),
        ("Opert.Name   :", _val("operator_name")),
        ("Batch No     :", _val("batch_no")),
        ("Batch Size   :", _val("batch_size")),
        ("Data Logging Time  : (min)", _val("data_logging_time")),
        ("Current date and time :", generated_at),
    ]
    right_rows = [
        ("Set Point          : (Deg C)", _val("set_point")),
        ("HZ Overshoot       : (Deg C)", _val("hz_overshoot")),
        ("Convey.Start Temp  : (Deg C)", _val("convey_start_temp")),
        ("Convey.Stop Temp   : (Deg C)", _val("convey_stop_temp")),
        ("Conv Spd (mm/Min)  :", _val("conv_speed")),
        ("CZ Overshoot       : (Deg C)", _val("cz_overshoot")),
        ("", ""),
    ]

    for idx in range(len(left_rows)):
        r = 5 + idx
        ws_data.row_dimensions[r].height = 20
        l_lbl, l_val = left_rows[idx]
        r_lbl, r_val = right_rows[idx]

        # Left label (A) + Left value (B:C)
        c_lbl = ws_data.cell(row=r, column=1, value=l_lbl)
        c_lbl.font = Font(bold=True, color="0F172A", size=10)
        c_lbl.fill = label_fill
        c_lbl.alignment = Alignment(horizontal="left", vertical="center")
        c_lbl.border = meta_border

        ws_data.merge_cells(start_row=r, start_column=2, end_row=r, end_column=3)
        c_val = ws_data.cell(row=r, column=2, value=l_val)
        c_val.font = Font(color="0F172A", size=10)
        c_val.fill = val_fill
        c_val.alignment = Alignment(horizontal="left", vertical="center")
        for col_i in (2, 3):
            ws_data.cell(row=r, column=col_i).border = meta_border

        # Right label (D:E) + Right value (F:G)
        if r_lbl:
            ws_data.merge_cells(start_row=r, start_column=4, end_row=r, end_column=5)
            rc_lbl = ws_data.cell(row=r, column=4, value=r_lbl)
            rc_lbl.font = Font(bold=True, color="0F172A", size=10)
            rc_lbl.fill = label_fill
            rc_lbl.alignment = Alignment(horizontal="left", vertical="center")
            for col_i in (4, 5):
                ws_data.cell(row=r, column=col_i).border = meta_border

            ws_data.merge_cells(start_row=r, start_column=6, end_row=r, end_column=7)
            rc_val = ws_data.cell(row=r, column=6, value=r_val)
            rc_val.font = Font(color="0F172A", size=10)
            rc_val.fill = val_fill
            rc_val.alignment = Alignment(horizontal="left", vertical="center")
            for col_i in (6, 7):
                ws_data.cell(row=r, column=col_i).border = meta_border

    ws_data.row_dimensions[12].height = 10

    # Telemetry Table (Row 13+)
    header_row = 13
    for col_idx, h_text in enumerate(headers, start=1):
        cell = ws_data.cell(row=header_row, column=col_idx, value=h_text)
        cell.font = Font(bold=True, color="FFFFFF", size=10)
        cell.fill = PatternFill(fill_type="solid", fgColor="0F172A")
        cell.alignment = Alignment(horizontal="center", vertical="center")

    ws_data.row_dimensions[header_row].height = 26

    for log in logs:
        ts = datetime.fromisoformat(log["timestamp"])
        if ts.tzinfo is not None:
            ts = ts.replace(tzinfo=None)

        row = [ts]
        for i in range(1, 11):
            row.append(log[f"t{i}_sp"])
            row.append(log[f"t{i}_pv"])
        for i in range(1, 7):
            row.append("ON" if log[f"m{i}_running"] else "OFF")
        row.extend([
            log["dry_airflow"],
            log["cool_airflow"],
            log["conveyor_speed"],
            log["status_summary"],
        ])
        ws_data.append(row)

    ws_data.freeze_panes = f"A{header_row + 1}"
    ws_data.column_dimensions["A"].width = 27

    for col in range(2, len(headers) + 1):
        ws_data.column_dimensions[get_column_letter(col)].width = 14

    for row_num in range(header_row + 1, ws_data.max_row + 1):
        ws_data.cell(row=row_num, column=1).number_format = "yyyy-mm-dd hh:mm:ss"
        for col_num in range(2, 22):
            ws_data.cell(row=row_num, column=col_num).number_format = "0.0"

    if logs:
        last_col = get_column_letter(len(headers))
        table = Table(
            displayName="KAPLTunnelTelemetry",
            ref=f"A{header_row}:{last_col}{header_row + len(logs)}",
        )
        table.tableStyleInfo = TableStyleInfo(
            name="TableStyleMedium9",
            showFirstColumn=False,
            showLastColumn=False,
            showRowStripes=True,
            showColumnStripes=False,
        )
        ws_data.add_table(table)

    # --- Sheet 2: Temperature Trends ---
    ws_chart = wb.create_sheet(title="Temperature Trends")
    ws_chart["A1"] = "KARNATAKA ANTIBIOTICS & PHARMA LIMITED PVT.LTD - TEMPERATURE TRENDS"
    ws_chart["A1"].font = Font(bold=True, size=14, color="0F172A")

    if logs:
        chart = LineChart()
        chart.title = "Tunnel Temperature Zones T1 - T10 PV (°C)"
        chart.style = 13
        chart.height = 15
        chart.width = 30
        chart.y_axis.title = "Temperature (°C)"
        chart.x_axis.title = "Timestamp"
        chart.y_axis.numFmt = "0.0"
        chart.legend.position = "b"

        cats = Reference(ws_data, min_col=1, min_row=header_row + 1, max_row=header_row + len(logs))
        # Add PV columns: cols 3, 5, 7, 9, 11, 13, 15, 17, 19, 21
        for pv_col in range(3, 22, 2):
            series_ref = Reference(ws_data, min_col=pv_col, min_row=header_row, max_row=header_row + len(logs))
            chart.add_data(series_ref, titles_from_data=True)
        chart.set_categories(cats)
        ws_chart.add_chart(chart, "A3")

    # --- Sheet 3: Alarm Event Log ---
    ws_alarms = wb.create_sheet(title="Alarm Event Log")
    ws_alarms.append(["ID", "Timestamp", "Tag / Zone", "Severity", "Description", "Value", "Acknowledged", "Ack Timestamp"])

    for a in alarms:
        ws_alarms.append([
            a["id"], a["timestamp"], a["tag"], a["severity"], a["message"], a["value"],
            "YES" if a["acknowledged"] else "NO", a["ack_timestamp"] or "-"
        ])

    for cell in ws_alarms[1]:
        cell.font = Font(bold=True, color="FFFFFF")
        cell.fill = PatternFill(fill_type="solid", fgColor="B91C1C")
        cell.alignment = Alignment(horizontal="center")

    output = BytesIO()
    wb.save(output)
    output.seek(0)
    return output
