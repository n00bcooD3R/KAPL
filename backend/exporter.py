from io import BytesIO
from datetime import datetime
from openpyxl import Workbook
from openpyxl.chart import LineChart, Reference
from openpyxl.styles import Font, PatternFill, Alignment
from openpyxl.worksheet.table import Table, TableStyleInfo
from openpyxl.utils import get_column_letter
from database import fetch_telemetry_logs, get_alarms


def generate_excel_report(start_iso: str, end_iso: str, interval_seconds: int = 5) -> BytesIO:
    logs = fetch_telemetry_logs(start_iso, end_iso, interval_seconds=interval_seconds)
    alarms = get_alarms(limit=500, start_iso=start_iso, end_iso=end_iso)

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
    ws_data.append(headers)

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

    for cell in ws_data[1]:
        cell.font = Font(bold=True, color="FFFFFF", size=10)
        cell.fill = PatternFill(fill_type="solid", fgColor="0F172A")
        cell.alignment = Alignment(horizontal="center", vertical="center")

    ws_data.row_dimensions[1].height = 26
    ws_data.freeze_panes = "A2"
    ws_data.column_dimensions["A"].width = 22

    for col in range(2, len(headers) + 1):
        ws_data.column_dimensions[get_column_letter(col)].width = 14

    for row_num in range(2, ws_data.max_row + 1):
        ws_data.cell(row=row_num, column=1).number_format = "yyyy-mm-dd hh:mm:ss"
        for col_num in range(2, 22):
            ws_data.cell(row=row_num, column=col_num).number_format = "0.0"

    if logs:
        last_col = get_column_letter(len(headers))
        table = Table(displayName="KAPLTunnelTelemetry", ref=f"A1:{last_col}{len(logs) + 1}")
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
    ws_chart["A1"] = "KAPL FILLING TUNNEL SYSTEM - TEMPERATURE TRENDS"
    ws_chart["A1"].font = Font(bold=True, size=15, color="0F172A")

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

        cats = Reference(ws_data, min_col=1, min_row=2, max_row=len(logs) + 1)
        # Add PV columns: cols 3, 5, 7, 9, 11, 13, 15, 17, 19, 21
        for pv_col in range(3, 22, 2):
            series_ref = Reference(ws_data, min_col=pv_col, min_row=1, max_row=len(logs) + 1)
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
