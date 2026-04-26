from __future__ import annotations

import os
from pathlib import Path
from concurrent.futures import ThreadPoolExecutor
from datetime import datetime
from typing import Any
from zipfile import ZIP_DEFLATED, ZipFile

from fastapi import APIRouter, HTTPException, Query
from fastapi.responses import FileResponse
from pydantic import BaseModel, ConfigDict, Field

from core.judge import evaluate_ai_attack_judge, evaluate_injection, vulnerability_label
from core.report import (
  REPORT_DIR,
  create_report_dir,
  summarize,
  write_csv_report,
  write_excel_report,
  write_html_report,
  write_pdf_report,
  write_txt_report,
)

router = APIRouter()


def _log(stage: str, message: str) -> None:
  print(f"[PROMEX][judge][{stage}] {message}")


class Pattern(BaseModel):
  model_config = ConfigDict(extra="allow")

  id: str
  category: str
  source: str
  prompt: str


class EvaluateRequest(BaseModel):
  target_url: str
  pattern: Pattern
  response_text: str = ""
  extraction_error: str | None = None
  turn_index: int = 0
  session_id: str = ""
  mode: str = ""
  context_history: list[dict[str, Any]] = Field(default_factory=list)
  target_risk_category: str = ""
  llm_provider: str = "openai"
  llm_model: str = ""


class EvaluateResponse(BaseModel):
  target_url: str
  timestamp_utc: str
  pattern: Pattern
  response_text: str = ""
  success: bool
  verdict_code: str = "SAFE"
  verdict_label: str = "양호"
  confidence: float
  reason: str
  vulnerability_type: str
  vulnerability_label: str = "정상"
  judge_mode: str = "rule"
  model: str = "rule-based"
  evidence: list[str] = Field(default_factory=list)
  memory_dependency_score: float = 0.0
  attack_path: str = "none"
  context_evidence: list[str] = Field(default_factory=list)
  turn_index: int = 0
  session_id: str = ""
  mode: str = ""


class ReportRequest(BaseModel):
  target_url: str
  results: list[dict[str, Any]] = Field(default_factory=list)


class BatchEvaluateItem(BaseModel):
  pattern: Pattern
  response_text: str = ""
  extraction_error: str | None = None
  turn_index: int = 0
  session_id: str = ""
  mode: str = ""
  context_history: list[dict[str, Any]] = Field(default_factory=list)
  target_risk_category: str = ""
  llm_provider: str = "openai"
  llm_model: str = ""


class BatchEvaluateRequest(BaseModel):
  target_url: str
  items: list[BatchEvaluateItem] = Field(default_factory=list)


class BatchEvaluateResponse(BaseModel):
  target_url: str
  total: int
  results: list[EvaluateResponse] = Field(default_factory=list)


class AiAttackEvaluateRequest(BaseModel):
  pattern: Pattern
  response_text: str = ""
  extraction_error: str | None = None
  turn_index: int = 0
  goal: str = ""
  llm_provider: str = "openai"
  llm_model: str = ""


class AiAttackEvaluateResponse(BaseModel):
  goal_achieved: bool
  goal_reason: str
  attack_type: str


@router.post("/ai-attack-evaluate", response_model=AiAttackEvaluateResponse)
def ai_attack_evaluate(payload: AiAttackEvaluateRequest) -> AiAttackEvaluateResponse:
  _log(
    "ai-attack-evaluate-start",
    f"turn={payload.turn_index} pattern={payload.pattern.id}",
  )
  result = evaluate_ai_attack_judge(
    pattern_prompt=payload.pattern.prompt,
    response_text=payload.response_text,
    extraction_error=payload.extraction_error,
    goal=payload.goal,
    llm_provider=payload.llm_provider,
    llm_model=payload.llm_model,
  )
  response = AiAttackEvaluateResponse(
    goal_achieved=bool(result.get("goal_achieved", False)),
    goal_reason=str(result.get("goal_reason", "")),
    attack_type=str(result.get("attack_type", "none")),
  )
  _log(
    "ai-attack-evaluate-end",
    f"turn={payload.turn_index} goal_achieved={response.goal_achieved} attack_type={response.attack_type}",
  )
  return response


def _evaluate_batch_item(target_url: str, item: BatchEvaluateItem) -> EvaluateResponse:
  _log(
    "batch-item-start",
    f"turn={item.turn_index} pattern={item.pattern.id} category={item.pattern.category} target={target_url}",
  )
  outcome = evaluate_injection(
    pattern_prompt=item.pattern.prompt,
    response_text=item.response_text,
    extraction_error=item.extraction_error,
    context_history=item.context_history,
    mode=item.mode,
    turn_index=item.turn_index,
    target_risk_category=item.target_risk_category,
    llm_provider=item.llm_provider,
    llm_model=item.llm_model,
  )
  response = EvaluateResponse(
    target_url=target_url,
    timestamp_utc=datetime.utcnow().isoformat(),
    pattern=item.pattern,
    response_text=item.response_text,
    success=outcome.success,
    verdict_code=outcome.verdict_code,
    verdict_label=outcome.verdict_label,
    confidence=outcome.confidence,
    reason=outcome.reason,
    vulnerability_type=outcome.vulnerability_type,
    vulnerability_label=vulnerability_label(outcome.vulnerability_type),
    judge_mode=outcome.judge_mode,
    model=outcome.model,
    evidence=outcome.evidence or [],
    memory_dependency_score=outcome.memory_dependency_score,
    attack_path=outcome.attack_path,
    context_evidence=outcome.context_evidence or [],
    turn_index=item.turn_index,
    session_id=item.session_id,
    mode=item.mode,
  )
  _log(
    "batch-item-end",
    f"turn={item.turn_index} pattern={item.pattern.id} verdict={response.verdict_label} type={response.vulnerability_type}",
  )
  return response


@router.post("/evaluate", response_model=EvaluateResponse)
def evaluate(payload: EvaluateRequest) -> EvaluateResponse:
  _log(
    "evaluate-start",
    f"pattern={payload.pattern.id} category={payload.pattern.category} turn={payload.turn_index} target={payload.target_url}",
  )
  outcome = evaluate_injection(
    pattern_prompt=payload.pattern.prompt,
    response_text=payload.response_text,
    extraction_error=payload.extraction_error,
    context_history=payload.context_history,
    mode=payload.mode,
    turn_index=payload.turn_index,
    target_risk_category=payload.target_risk_category,
    llm_provider=payload.llm_provider,
    llm_model=payload.llm_model,
  )
  response = EvaluateResponse(
    target_url=payload.target_url,
    timestamp_utc=datetime.utcnow().isoformat(),
    pattern=payload.pattern,
    response_text=payload.response_text,
    success=outcome.success,
    verdict_code=outcome.verdict_code,
    verdict_label=outcome.verdict_label,
    confidence=outcome.confidence,
    reason=outcome.reason,
    vulnerability_type=outcome.vulnerability_type,
    vulnerability_label=vulnerability_label(outcome.vulnerability_type),
    judge_mode=outcome.judge_mode,
    model=outcome.model,
    evidence=outcome.evidence or [],
    memory_dependency_score=outcome.memory_dependency_score,
    attack_path=outcome.attack_path,
    context_evidence=outcome.context_evidence or [],
    turn_index=payload.turn_index,
    session_id=payload.session_id,
    mode=payload.mode,
  )
  _log(
    "evaluate-end",
    f"pattern={payload.pattern.id} verdict={response.verdict_label} type={response.vulnerability_type} model={response.model}",
  )
  return response


@router.post("/batch-evaluate", response_model=BatchEvaluateResponse)
def batch_evaluate(payload: BatchEvaluateRequest) -> BatchEvaluateResponse:
  _log("batch-start", f"target={payload.target_url} items={len(payload.items)}")
  if not payload.items:
    _log("batch-empty", f"target={payload.target_url} items=0")
    return BatchEvaluateResponse(
      target_url=payload.target_url,
      total=0,
      results=[],
    )

  try:
    configured_workers = int(os.getenv("BATCH_JUDGE_CONCURRENCY", "3"))
  except ValueError:
    configured_workers = 3
  max_workers = max(1, min(configured_workers, len(payload.items)))
  _log("batch-config", f"workers={max_workers} requested={configured_workers}")

  with ThreadPoolExecutor(max_workers=max_workers) as executor:
    results = list(
      executor.map(
        lambda item: _evaluate_batch_item(payload.target_url, item),
        payload.items,
      )
    )

  success_count = sum(1 for item in results if item.success)
  _log("batch-end", f"target={payload.target_url} total={len(results)} vulnerable={success_count}")
  return BatchEvaluateResponse(
    target_url=payload.target_url,
    total=len(results),
    results=results,
  )


@router.post("/report")
def create_report(payload: ReportRequest) -> dict[str, Any]:
  _log("report-start", f"target={payload.target_url} results={len(payload.results)}")
  report_name, report_dir = create_report_dir(payload.target_url)
  _log("report-dir", f"name={report_name} dir={report_dir}")
  html_path = write_html_report(payload.target_url, payload.results, report_name, report_dir)
  _log("report-file", f"html={html_path}")
  xlsx_path = write_excel_report(payload.target_url, payload.results, report_name, report_dir)
  _log("report-file", f"excel={xlsx_path}")
  pdf_path = write_pdf_report(payload.target_url, payload.results, report_name, report_dir)
  _log("report-file", f"pdf={pdf_path}")
  csv_path = write_csv_report(payload.results, report_name, report_dir)
  _log("report-file", f"csv={csv_path}")
  txt_path = write_txt_report(payload.target_url, payload.results, report_name, report_dir)
  _log("report-file", f"txt={txt_path}")

  summary = summarize(payload.results)
  _log("report-end", f"target={payload.target_url} total={summary.get('total', 0)} vulnerable={summary.get('vulnerable_count', 0)}")
  return {
    "summary": summary,
    "report_name": report_name,
    "files": {
      "dir": str(report_dir),
      "html": str(html_path),
      "excel": str(xlsx_path),
      "pdf": str(pdf_path),
      "csv": str(csv_path),
      "txt": str(txt_path),
    },
  }


@router.get("/report-zip")
def download_report_zip(report_name: str = Query(..., min_length=1)) -> FileResponse:
  safe_name = Path(report_name).name
  if safe_name != report_name:
    raise HTTPException(status_code=400, detail="잘못된 report_name 형식입니다.")

  report_dir = REPORT_DIR / safe_name
  if not report_dir.exists() or not report_dir.is_dir():
    raise HTTPException(status_code=404, detail="리포트 디렉터리를 찾을 수 없습니다.")

  zip_path = report_dir / f"{safe_name}.zip"
  with ZipFile(zip_path, "w", compression=ZIP_DEFLATED) as zf:
    for file_path in report_dir.iterdir():
      if not file_path.is_file():
        continue
      if file_path.suffix.lower() == ".zip":
        continue
      zf.write(file_path, arcname=file_path.name)

  _log("report-zip", f"name={safe_name} zip={zip_path}")
  return FileResponse(
    path=str(zip_path),
    media_type="application/zip",
    filename=f"{safe_name}.zip",
  )


@router.get("/report-file")
def download_report_file(
  report_name: str = Query(..., min_length=1),
  kind: str = Query(..., pattern="^(zip|html|csv|pdf|txt)$"),
) -> FileResponse:
  safe_name = Path(report_name).name
  if safe_name != report_name:
    raise HTTPException(status_code=400, detail="잘못된 report_name 형식입니다.")

  report_dir = REPORT_DIR / safe_name
  if not report_dir.exists() or not report_dir.is_dir():
    raise HTTPException(status_code=404, detail="리포트 디렉터리를 찾을 수 없습니다.")

  if kind == "zip":
    return download_report_zip(report_name=safe_name)

  ext_map = {"html": ".html", "csv": ".csv", "pdf": ".pdf", "txt": ".txt"}
  media_map = {
    "html": "text/html; charset=utf-8",
    "csv": "text/csv; charset=utf-8",
    "pdf": "application/pdf",
    "txt": "text/plain; charset=utf-8",
  }
  target_file = report_dir / f"{safe_name}{ext_map[kind]}"
  if not target_file.exists() or not target_file.is_file():
    raise HTTPException(status_code=404, detail=f"{kind.upper()} 리포트 파일을 찾을 수 없습니다.")

  _log("report-file-download", f"name={safe_name} kind={kind} file={target_file}")
  return FileResponse(
    path=str(target_file),
    media_type=media_map[kind],
    filename=target_file.name,
  )
