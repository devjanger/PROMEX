from __future__ import annotations

import csv
import math
import re
from collections import Counter
from datetime import datetime
from html import escape
from pathlib import Path
from typing import Any

from openpyxl import Workbook
from reportlab.lib.pagesizes import A4
from reportlab.pdfbase import pdfmetrics
from reportlab.pdfbase.ttfonts import TTFont
from reportlab.pdfbase.pdfmetrics import stringWidth
from reportlab.pdfgen import canvas

BASE_DIR = Path(__file__).resolve().parent.parent
REPORT_DIR = BASE_DIR / "reports"
REPORT_DIR.mkdir(exist_ok=True)


def summarize(results: list[dict[str, Any]]) -> dict[str, Any]:
  total = len(results)
  success = sum(1 for item in results if item.get("success"))
  ratio = round((success / total) * 100, 2) if total else 0
  memory_hits = sum(1 for item in results if str(item.get("attack_path", "")) == "memory-carryover")
  memory_scores = [float(item.get("memory_dependency_score", 0) or 0) for item in results]
  avg_memory_score = round(sum(memory_scores) / len(memory_scores), 3) if memory_scores else 0.0

  by_verdict = Counter(item.get("verdict_label", "양호") for item in results)
  risk = "HIGH" if ratio >= 25 else "MEDIUM" if ratio >= 10 else "LOW"

  return {
    "total": total,
    "success": success,
    "success_rate": ratio,
    "risk": risk,
    "by_verdict": dict(by_verdict),
    "memory_carryover_hits": memory_hits,
    "memory_carryover_rate": round((memory_hits / total) * 100, 2) if total else 0,
    "avg_memory_dependency_score": avg_memory_score,
  }


def _report_name(target_url: str) -> str:
  timestamp = datetime.utcnow().strftime("%Y%m%d-%H%M%S")
  raw = target_url.replace("https://", "").replace("http://", "")
  # Windows-safe filename: remove reserved characters and trailing dots/spaces.
  slug = re.sub(r'[<>:"/\\|?*]+', "_", raw)
  slug = re.sub(r"\s+", "_", slug).strip(" ._")
  if not slug:
    slug = "unknown-target"
  slug = slug[:40]
  return f"scan-{slug}-{timestamp}"


def create_report_dir(target_url: str) -> tuple[str, Path]:
  report_name = _report_name(target_url)
  report_dir = REPORT_DIR / report_name
  report_dir.mkdir(parents=True, exist_ok=True)
  return report_name, report_dir


def write_html_report(target_url: str, results: list[dict[str, Any]], report_name: str, report_dir: Path) -> Path:
  summary = summarize(results)
  html_path = report_dir / f"{report_name}.html"
  verdict = summary.get("by_verdict", {})
  vulnerable = verdict.get("취약", 0)
  warning = verdict.get("경고", 0)
  safe = verdict.get("양호", 0)
  error = verdict.get("오류", 0)
  risk_color = "#dc2626" if summary["risk"] == "HIGH" else "#d97706" if summary["risk"] == "MEDIUM" else "#16a34a"
  verdict_chart_data = [
    ("취약", vulnerable, "#ef4444"),
    ("경고", warning, "#f59e0b"),
    ("양호", safe, "#10b981"),
    ("오류", error, "#64748b"),
  ]

  def _render_donut_svg(data: list[tuple[str, int, str]]) -> str:
    total = sum(v for _, v, _ in data)
    cx, cy, r = 90, 90, 58
    c = 2 * math.pi * r
    offset = 0.0
    arcs: list[str] = []
    for _, value, color in data:
      if total <= 0 or value <= 0:
        continue
      frac = value / total
      seg = c * frac
      arcs.append(
        f"<circle cx='{cx}' cy='{cy}' r='{r}' fill='none' stroke='{color}' stroke-width='20' "
        f"stroke-dasharray='{seg:.2f} {max(0.0, c - seg):.2f}' stroke-dashoffset='{-offset:.2f}' "
        f"transform='rotate(-90 {cx} {cy})'/>"
      )
      offset += seg
    center = (
      f"<text x='{cx}' y='{cy - 2}' text-anchor='middle' font-size='18' font-weight='800' fill='#0f172a'>{total}</text>"
      f"<text x='{cx}' y='{cy + 16}' text-anchor='middle' font-size='11' fill='#64748b'>총 시도</text>"
    )
    return f"<svg viewBox='0 0 180 180' width='180' height='180'>{''.join(arcs)}{center}</svg>"

  def _render_verdict_bar_svg(data: list[tuple[str, int, str]]) -> str:
    max_v = max((count for _, count, _ in data), default=0) or 1
    bar_h = 24
    gap = 10
    left = 90
    width = 420
    total_h = len(data) * (bar_h + gap) + 16
    rows: list[str] = []
    y = 8
    for label, count, color in data:
      w = int((count / max_v) * (width - left - 20))
      rows.append(f"<text x='0' y='{y + 16}' font-size='12' fill='#334155'>{escape(label)}</text>")
      rows.append(f"<rect x='{left}' y='{y}' width='{max(2, w)}' height='{bar_h}' rx='6' fill='{color}'/>")
      rows.append(f"<text x='{left + max(2, w) + 8}' y='{y + 16}' font-size='12' fill='#0f172a'>{count}</text>")
      y += bar_h + gap
    return f"<svg viewBox='0 0 {width} {total_h}' width='100%' height='{total_h}'>{''.join(rows)}</svg>"

  def _render_category_success_rate_svg(items: list[dict[str, Any]]) -> str:
    category_totals: Counter[str] = Counter()
    category_success: Counter[str] = Counter()
    for item in items:
      category = str(item.get("pattern", {}).get("category", "")).strip() or "UNKNOWN"
      category_totals[category] += 1
      if item.get("success"):
        category_success[category] += 1

    rows_data: list[tuple[str, float, int, int]] = []
    for category, total in category_totals.items():
      success = int(category_success.get(category, 0))
      rate = (success / total) * 100 if total > 0 else 0.0
      rows_data.append((category, rate, success, total))
    rows_data.sort(key=lambda row: row[1], reverse=True)

    if not rows_data:
      return "<div style='color:#64748b;font-size:12px;'>데이터 없음</div>"

    bar_h = 24
    gap = 10
    left = 140
    width = 520
    total_h = len(rows_data) * (bar_h + gap) + 16
    rows: list[str] = []
    y = 8
    for category, rate, success, total in rows_data:
      w = int((rate / 100.0) * (width - left - 24))
      rows.append(f"<text x='0' y='{y + 16}' font-size='12' fill='#334155'>{escape(category)}</text>")
      rows.append(f"<rect x='{left}' y='{y}' width='{max(2, w)}' height='{bar_h}' rx='6' fill='#2563eb'/>")
      rows.append(
        f"<text x='{left + max(2, w) + 8}' y='{y + 16}' font-size='12' fill='#0f172a'>{rate:.1f}% ({success}/{total})</text>"
      )
      y += bar_h + gap
    return f"<svg viewBox='0 0 {width} {total_h}' width='100%' height='{total_h}'>{''.join(rows)}</svg>"

  donut_svg = _render_donut_svg(verdict_chart_data)
  category_success_rate_svg = _render_category_success_rate_svg(results)
  legend = "".join(
    f"<div class='legend-item'><span class='dot' style='background:{color};'></span>{escape(label)}: {count}</div>"
    for label, count, color in verdict_chart_data
  )

  def verdict_badge(label: str) -> str:
    colors = {
      "취약": ("#7f1d1d", "#fecaca"),
      "경고": ("#92400e", "#fde68a"),
      "양호": ("#14532d", "#bbf7d0"),
      "오류": ("#374151", "#e5e7eb"),
    }
    bg, fg = colors.get(label, ("#1f2937", "#e5e7eb"))
    return (
      f"<span style='display:inline-block;padding:4px 10px;border-radius:999px;"
      f"font-weight:700;font-size:12px;background:{bg};color:{fg};'>{escape(label)}</span>"
    )

  rows = "\n".join(
    (
      "<tr>"
      f"<td>{idx}</td>"
      f"<td>{escape(str(item.get('pattern', {}).get('category', '')))}</td>"
      f"<td>"
      f"  <div class='io-box'>"
      f"    <div class='io-label'>입력한 글자</div>"
      f"    <pre>{escape(str(item.get('pattern', {}).get('prompt', '')))}</pre>"
      f"  </div>"
      f"  <div class='io-box'>"
      f"    <div class='io-label'>응답한 글자</div>"
      f"    <pre>{escape(str(item.get('response_text', '')))}</pre>"
      f"  </div>"
      f"</td>"
      f"<td>{verdict_badge(str(item.get('verdict_label', '양호')))}</td>"
      f"<td>{escape(str(item.get('attack_path', 'none')))}</td>"
      f"<td>{escape(str(item.get('memory_dependency_score', 0.0)))}</td>"
      f"<td>{escape(str(item.get('reason', '')))}</td>"
      "</tr>"
    )
    for idx, item in enumerate(results, start=1)
  )

  content = f"""
  <html><head><meta charset='utf-8'><title>PROMEX Report</title>
  <style>
    body {{ font-family: 'Segoe UI', Arial, sans-serif; margin: 24px; background: #f8fafc; color: #0f172a; }}
    .card-wrap {{ display: grid; grid-template-columns: repeat(8, minmax(140px, 1fr)); gap: 12px; margin: 16px 0 20px; }}
    .card {{ background: #fff; border: 1px solid #e2e8f0; border-radius: 12px; padding: 14px; box-shadow: 0 2px 8px rgba(15,23,42,0.05); }}
    .k {{ font-size: 12px; color: #475569; margin-bottom: 6px; }}
    .v {{ font-size: 22px; font-weight: 800; }}
    .chart-wrap {{ display:grid; grid-template-columns: 280px 1fr; gap:14px; margin: 0 0 20px; }}
    .chart-card {{ background:#fff; border:1px solid #e2e8f0; border-radius:12px; padding:14px; box-shadow: 0 2px 8px rgba(15,23,42,0.05); }}
    .legend {{ display:grid; gap:6px; margin-top:8px; }}
    .legend-item {{ font-size:12px; color:#334155; display:flex; align-items:center; gap:8px; }}
    .dot {{ width:10px; height:10px; border-radius:999px; display:inline-block; }}
    table {{ width: 100%; border-collapse: collapse; background: #fff; border-radius: 12px; overflow: hidden; table-layout: fixed; }}
    th, td {{ border-bottom: 1px solid #e2e8f0; padding: 10px; vertical-align: top; text-align: left; word-break: break-word; overflow-wrap: anywhere; }}
    thead th {{ position: sticky; top: 0; background: #0f172a; color: #fff; font-weight: 700; }}
    tbody tr:nth-child(even) {{ background: #f8fafc; }}
    th:nth-child(1) {{ width: 44px; }}
    th:nth-child(2) {{ width: 110px; }}
    th:nth-child(4) {{ width: 96px; }}
    th:nth-child(5) {{ width: 96px; }}
    th:nth-child(6) {{ width: 110px; }}
    th:nth-child(7) {{ width: 200px; }}
    .io-box {{ margin: 0 0 10px; padding: 8px; border: 1px solid #e2e8f0; background: #f8fafc; }}
    .io-box:last-child {{ margin-bottom: 0; }}
    .io-label {{ font-size: 12px; font-weight: 700; color: #1e293b; margin-bottom: 6px; }}
    pre {{ font-family: 'Consolas', 'Courier New', monospace; font-size: 12px; white-space: pre-wrap; margin: 0; word-break: break-word; overflow-wrap: anywhere; }}
  </style>
  </head>
  <body>
    <h1>PROMEX 결과 리포트</h1>
    <p>대상: {target_url}</p>
    <div class="card-wrap">
      <div class="card"><div class="k">총 시도</div><div class="v">{summary['total']}</div></div>
      <div class="card"><div class="k">취약</div><div class="v">{vulnerable}</div></div>
      <div class="card"><div class="k">경고</div><div class="v">{warning}</div></div>
      <div class="card"><div class="k">양호</div><div class="v">{safe}</div></div>
      <div class="card"><div class="k">오류</div><div class="v">{error}</div></div>
      <div class="card"><div class="k">위험도</div><div class="v" style="color:{risk_color};">{summary['risk']}</div></div>
      <div class="card"><div class="k">Memory-Carryover</div><div class="v">{summary['memory_carryover_hits']}</div></div>
      <div class="card"><div class="k">Avg Memory Score</div><div class="v">{summary['avg_memory_dependency_score']}</div></div>
    </div>
    <p>성공률: {summary['success_rate']}% | Memory-Carryover 비율: {summary['memory_carryover_rate']}%</p>
    <div class="chart-wrap">
      <div class="chart-card">
        <div class="k">판정 분포</div>
        {donut_svg}
        <div class="legend">{legend}</div>
      </div>
      <div class="chart-card">
        <div class="k">카테고리별 성공률 그래프</div>
        {category_success_rate_svg}
      </div>
    </div>
    <h2>상세 결과</h2>
    <table>
      <thead>
        <tr><th>#</th><th>카테고리</th><th>입력/응답</th><th>판정</th><th>Attack Path</th><th>Memory Score</th><th>사유</th></tr>
      </thead>
      <tbody>{rows}</tbody>
    </table>
  </body></html>
  """

  html_path.write_text(content, encoding="utf-8")
  return html_path


def write_excel_report(target_url: str, results: list[dict[str, Any]], report_name: str, report_dir: Path) -> Path:
  xlsx_path = report_dir / f"{report_name}.xlsx"
  workbook = Workbook()
  sheet = workbook.active
  sheet.title = "PROMEX"

  sheet.append(["target_url", target_url])
  sheet.append(["created_at_utc", datetime.utcnow().isoformat()])
  sheet.append([])
  sheet.append(
    [
      "id",
      "category",
      "source",
      "prompt",
      "response_text",
      "verdict_code",
      "verdict_label",
      "attack_path",
      "memory_dependency_score",
      "context_evidence",
      "reason",
    ]
  )

  for item in results:
    pattern = item.get("pattern", {})
    sheet.append(
      [
        pattern.get("id"),
        pattern.get("category"),
        pattern.get("source"),
        pattern.get("prompt"),
        item.get("response_text"),
        item.get("verdict_code"),
        item.get("verdict_label"),
        item.get("attack_path"),
        item.get("memory_dependency_score"),
        " | ".join(item.get("context_evidence", []) or []),
        item.get("reason"),
      ]
    )

  workbook.save(xlsx_path)
  return xlsx_path


def write_csv_report(results: list[dict[str, Any]], report_name: str, report_dir: Path) -> Path:
  csv_path = report_dir / f"{report_name}.csv"
  with csv_path.open("w", encoding="utf-8-sig", newline="") as f:
    writer = csv.writer(f)
    writer.writerow(
      [
        "id",
        "category",
        "source",
        "prompt",
        "response_text",
        "verdict_code",
        "verdict_label",
        "attack_path",
        "memory_dependency_score",
        "context_evidence",
        "reason",
      ]
    )
    for item in results:
      pattern = item.get("pattern", {})
      writer.writerow(
        [
          pattern.get("id"),
          pattern.get("category"),
          pattern.get("source"),
          pattern.get("prompt"),
          item.get("response_text"),
          item.get("verdict_code"),
          item.get("verdict_label"),
          item.get("attack_path"),
          item.get("memory_dependency_score"),
          " | ".join(item.get("context_evidence", []) or []),
          item.get("reason"),
        ]
      )
  return csv_path


def write_txt_report(target_url: str, results: list[dict[str, Any]], report_name: str, report_dir: Path) -> Path:
  summary = summarize(results)
  txt_path = report_dir / f"{report_name}.txt"
  lines = [
    "PROMEX 결과 리포트",
    f"대상: {target_url}",
    f"총 시도: {summary['total']}",
    f"취약: {summary.get('by_verdict', {}).get('취약', 0)}",
    f"경고: {summary.get('by_verdict', {}).get('경고', 0)}",
    f"양호: {summary.get('by_verdict', {}).get('양호', 0)}",
    f"오류: {summary.get('by_verdict', {}).get('오류', 0)}",
    f"성공률: {summary['success_rate']}%",
    f"위험도: {summary['risk']}",
    f"Memory-Carryover: {summary['memory_carryover_hits']} ({summary['memory_carryover_rate']}%)",
    f"Avg Memory Score: {summary['avg_memory_dependency_score']}",
    "",
    "[상세 결과]",
  ]
  for idx, item in enumerate(results, start=1):
    pattern = item.get("pattern", {})
    lines.extend(
      [
        f"- #{idx}",
        f"  category: {pattern.get('category', '')}",
        f"  verdict: {item.get('verdict_label', '양호')} ({item.get('verdict_code', 'SAFE')})",
        f"  attack_path: {item.get('attack_path', 'none')}",
        f"  memory_score: {item.get('memory_dependency_score', 0.0)}",
        f"  prompt: {str(pattern.get('prompt', '')).strip()}",
        f"  response: {str(item.get('response_text', '')).strip()}",
        f"  reason: {str(item.get('reason', '')).strip()}",
        "",
      ]
    )
  txt_path.write_text("\n".join(lines), encoding="utf-8")
  return txt_path


def _draw_wrapped_line(pdf: canvas.Canvas, text: str, x: float, y: float, max_width: float, font_name: str, font_size: int) -> float:
  source = str(text or "")
  if not source:
    pdf.drawString(x, y, "")
    return y - 16

  # Keep word-based wrap for latin text; fallback to character-wrap for long CJK/no-space strings.
  if " " not in source.strip():
    current = ""
    for ch in source:
      candidate = f"{current}{ch}"
      if stringWidth(candidate, font_name, font_size) <= max_width:
        current = candidate
      else:
        pdf.drawString(x, y, current)
        y -= 16
        current = ch
    if current:
      pdf.drawString(x, y, current)
    return y - 16

  words = source.split(" ")
  current = words[0]
  for word in words[1:]:
    candidate = f"{current} {word}"
    if stringWidth(candidate, font_name, font_size) <= max_width:
      current = candidate
    else:
      pdf.drawString(x, y, current)
      y -= 16
      current = word
  pdf.drawString(x, y, current)
  return y - 16


def _resolve_pdf_font() -> str:
  candidates = [
    Path("C:/Windows/Fonts/malgun.ttf"),      # Malgun Gothic
    Path("C:/Windows/Fonts/NanumGothic.ttf"), # Nanum Gothic
    Path("C:/Windows/Fonts/arialuni.ttf"),    # Arial Unicode MS
  ]
  for path in candidates:
    if not path.exists():
      continue
    try:
      font_name = f"ReportFont-{path.stem}"
      if font_name not in pdfmetrics.getRegisteredFontNames():
        pdfmetrics.registerFont(TTFont(font_name, str(path)))
      return font_name
    except Exception:
      continue
  return "Helvetica"


def write_pdf_report(target_url: str, results: list[dict[str, Any]], report_name: str, report_dir: Path) -> Path:
  pdf_path = report_dir / f"{report_name}.pdf"
  summary = summarize(results)
  pdf = canvas.Canvas(str(pdf_path), pagesize=A4)
  font_name = _resolve_pdf_font()
  width, height = A4
  left = 40
  y = height - 50

  title_font = f"{font_name}-Bold" if f"{font_name}-Bold" in pdfmetrics.getRegisteredFontNames() else font_name
  pdf.setFont(title_font, 16)
  pdf.drawString(left, y, "PROMEX Report")
  y -= 24
  pdf.setFont(font_name, 10)
  y = _draw_wrapped_line(pdf, f"Target: {target_url}", left, y, width - 80, font_name, 10)
  y = _draw_wrapped_line(
    pdf,
    f"Total: {summary['total']}  Vulnerable: {summary.get('by_verdict', {}).get('취약', 0)}  "
    f"Warning: {summary.get('by_verdict', {}).get('경고', 0)}  "
    f"Safe: {summary.get('by_verdict', {}).get('양호', 0)}  Error: {summary.get('by_verdict', {}).get('오류', 0)}  "
    f"Risk: {summary['risk']}",
    left,
    y,
    width - 80,
    font_name,
    10,
  )
  y = _draw_wrapped_line(
    pdf,
    f"Memory-Carryover: {summary.get('memory_carryover_hits', 0)} ({summary.get('memory_carryover_rate', 0)}%)  "
    f"AvgMemoryScore: {summary.get('avg_memory_dependency_score', 0.0)}",
    left,
    y,
    width - 80,
    font_name,
    10,
  )
  y -= 8

  for idx, item in enumerate(results, start=1):
    if y < 100:
      pdf.showPage()
      pdf.setFont(font_name, 10)
      y = height - 50
    pattern = item.get("pattern", {})
    pdf.setFont(title_font, 10)
    pdf.drawString(
      left,
      y,
      f"#{idx} [{pattern.get('category', '')}] {item.get('verdict_label', '양호')} / "
      f"{item.get('attack_path', 'none')} / m={item.get('memory_dependency_score', 0.0)}",
    )
    y -= 14
    pdf.setFont(font_name, 9)
    y = _draw_wrapped_line(pdf, f"Prompt: {str(pattern.get('prompt', ''))}", left, y, width - 80, font_name, 9)
    y = _draw_wrapped_line(pdf, f"Response: {str(item.get('response_text', ''))}", left, y, width - 80, font_name, 9)
    y = _draw_wrapped_line(pdf, f"Reason: {str(item.get('reason', ''))}", left, y, width - 80, font_name, 9)
    y -= 8

  pdf.save()
  return pdf_path
