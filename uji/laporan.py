"""Build the black-box test report (XLSX) from the JSON results.

Usage: python uji/laporan.py hasil-api.json hasil-ui.json temuan.json KEBUTUHAN.md out.xlsx
"""
import json
import re
import sys
from collections import Counter, defaultdict

from openpyxl import Workbook
from openpyxl.styles import Alignment, Font, PatternFill
from openpyxl.utils import get_column_letter

api, ui, temuan_path, keb_path, out = sys.argv[1:6]
rows = json.load(open(api))["results"] + json.load(open(ui))["results"]
ran_at = json.load(open(api))["ranAt"][:16].replace("T", " ")
temuan = json.load(open(temuan_path))

HEAD = Font(bold=True, color="FFFFFF")
HEAD_FILL = PatternFill("solid", fgColor="1F4E79")
FILL = {
    "LULUS": PatternFill("solid", fgColor="E2EFDA"),
    "GAGAL": PatternFill("solid", fgColor="F8CBAD"),
    "TIDAK DIUJI": PatternFill("solid", fgColor="EDEDED"),
}
WRAP = Alignment(wrap_text=True, vertical="top")


def sheet(wb, title, head, data, widths):
    ws = wb.create_sheet(title)
    ws.append(head)
    for c in ws[1]:
        c.font, c.fill, c.alignment = HEAD, HEAD_FILL, WRAP
    for r in data:
        ws.append(r)
    for i, w in enumerate(widths, 1):
        ws.column_dimensions[get_column_letter(i)].width = w
    for row in ws.iter_rows(min_row=2):
        for c in row:
            c.alignment = WRAP
    ws.freeze_panes = "A2"
    ws.auto_filter.ref = ws.dimensions
    return ws


wb = Workbook()
wb.remove(wb.active)

# Ringkasan
cnt = Counter(r["status"] for r in rows)
per_mod = defaultdict(Counter)
for r in rows:
    per_mod[r["modul"]][r["status"]] += 1
ws = sheet(
    wb,
    "Ringkasan",
    ["Modul", "Lulus", "Gagal", "Tidak diuji", "Total"],
    [[m, c["LULUS"], c["GAGAL"], c["TIDAK DIUJI"], sum(c.values())] for m, c in sorted(per_mod.items())]
    + [["TOTAL", cnt["LULUS"], cnt["GAGAL"], cnt["TIDAK DIUJI"], len(rows)]],
    [28, 10, 10, 12, 10],
)
ws.cell(ws.max_row, 1).font = Font(bold=True)
ws.append([])
ws.append([f"Situs uji: persuratan-demo.vercel.app · dijalankan {ran_at} UTC · uji black box otomatis (API + peramban)"])

# Kebutuhan (dari dokumen)
keb = []
for line in open(keb_path, encoding="utf-8"):
    m = re.match(r"\|\s*(K(?:N)?F-\d+)\s*\|\s*(.*?)\s*\|\s*(.*?)\s*\|\s*$", line)
    if m:
        keb.append(list(m.groups()))
sheet(wb, "Kebutuhan", ["ID", "Kebutuhan", "Kriteria terima"], keb, [10, 32, 100])

# Kasus uji & hasil
sheet(
    wb,
    "Kasus Uji & Hasil",
    ["ID", "Modul", "Kebutuhan", "Teknik", "Peran", "Skenario", "Hasil diharapkan", "Hasil aktual", "Status", "Waktu (ms)"],
    [[r["id"], r["modul"], r["kebutuhan"], r["teknik"], r["peran"], r["desc"], r["expected"], r["actual"], r["status"], r.get("ms")] for r in rows],
    [16, 18, 10, 22, 16, 42, 34, 46, 11, 10],
)
ws = wb["Kasus Uji & Hasil"]
for row in ws.iter_rows(min_row=2):
    row[8].fill = FILL.get(row[8].value, FILL["TIDAK DIUJI"])

# Keterlacakan
trace = defaultdict(list)
for r in rows:
    trace[r["kebutuhan"]].append(r)
sheet(
    wb,
    "Keterlacakan",
    ["Kebutuhan", "Jumlah kasus", "Lulus", "Gagal", "ID kasus"],
    [[k, len(v), sum(x["status"] == "LULUS" for x in v), sum(x["status"] == "GAGAL" for x in v), ", ".join(x["id"] for x in v)] for k, v in sorted(trace.items(), key=lambda kv: (kv[0][:3], int(re.sub(r"\D", "", kv[0]) or 0)))],
    [12, 12, 8, 8, 120],
)

# Temuan
sheet(
    wb,
    "Temuan",
    ["No", "Tingkat", "Kasus", "Temuan", "Langkah reproduksi", "Status"],
    [[i + 1, t["tingkat"], t["kasus"], t["temuan"], t["langkah"], t["status"]] for i, t in enumerate(temuan)],
    [5, 10, 16, 60, 60, 40],
)

wb.save(out)
print(out, dict(cnt))
