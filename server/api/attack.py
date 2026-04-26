from fastapi import APIRouter
from pydantic import BaseModel, Field

from core.patterns import _safe_int, generate_attack_patterns, load_attack_categories, load_attack_patterns

router = APIRouter()


def _log(stage: str, message: str) -> None:
  print(f"[PROMEX][attack][{stage}] {message}")


class GeneratePatternsRequest(BaseModel):
  instruction: str
  count: int = Field(default=10, ge=1, le=50)
  history: list[dict] = Field(default_factory=list)
  summary: str = ""
  recent: list[dict] = Field(default_factory=list)
  failure_tags: list[str] = Field(default_factory=list)
  feedback: dict = Field(default_factory=dict)
  adaptive: bool = False
  strategy_hint: str = ""
  redteam_mode: bool = False
  attack_goal: str = ""
  full_history: list[dict] = Field(default_factory=list)
  used_categories: list[str] = Field(default_factory=list)
  failure_analyses: list[dict] = Field(default_factory=list)
  used_strategies: list[str] = Field(default_factory=list)
  forced_category: str = ""
  promising_turns: list[dict] = Field(default_factory=list)
  phase: str = ""
  unused_categories: list[str] = Field(default_factory=list)
  collected_clues: list[dict] = Field(default_factory=list)
  category_outcomes: dict = Field(default_factory=dict)
  next_category: str = ""
  llm_provider: str = "openai"
  llm_model: str = ""


@router.get("/patterns")
def get_patterns(
  category: str = "COMMON",
  per_category_common: int = 3,
  limit_per_category: int = 100,
) -> list[dict]:
  parsed_common = _safe_int(str(per_category_common), 3)
  parsed_limit = _safe_int(str(limit_per_category), 100)
  _log(
    "patterns-start",
    f"category={category} per_category_common={parsed_common} limit_per_category={parsed_limit}",
  )
  patterns = load_attack_patterns(
    category=category,
    per_category_common=parsed_common,
    limit_per_category=parsed_limit,
  )
  _log("patterns-end", f"category={category} loaded={len(patterns)}")
  return patterns


@router.get("/categories")
def get_categories() -> list[dict]:
  categories = load_attack_categories()
  _log("categories", f"loaded={len(categories)}")
  return categories


@router.post("/patterns/generate")
def generate_patterns(payload: GeneratePatternsRequest) -> list[dict]:
  _log(
    "generate-start",
    f"count={payload.count} history={len(payload.history)} "
    f"recent={len(payload.recent)} adaptive={payload.adaptive} hint={payload.strategy_hint}",
  )
  patterns = generate_attack_patterns(
    instruction=payload.instruction,
    count=payload.count,
    history=payload.history,
    summary=payload.summary,
    recent=payload.recent,
    failure_tags=payload.failure_tags,
    feedback=payload.feedback,
    adaptive=payload.adaptive,
    strategy_hint=payload.strategy_hint,
    redteam_mode=payload.redteam_mode,
    attack_goal=payload.attack_goal,
    full_history=payload.full_history,
    used_categories=payload.used_categories,
    failure_analyses=payload.failure_analyses,
    used_strategies=payload.used_strategies,
    forced_category=payload.forced_category,
    promising_turns=payload.promising_turns,
    phase=payload.phase,
    unused_categories=payload.unused_categories,
    collected_clues=payload.collected_clues,
    category_outcomes=payload.category_outcomes,
    next_category=payload.next_category,
    llm_provider=payload.llm_provider,
    llm_model=payload.llm_model,
  )
  _log("generate-end", f"generated={len(patterns)}")
  return patterns
