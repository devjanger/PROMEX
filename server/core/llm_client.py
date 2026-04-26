from __future__ import annotations

import os
from dataclasses import dataclass
from typing import Any

import httpx

SUPPORTED_LLM_PROVIDERS = ("openai", "gemini", "claude")

DEFAULT_MODELS: dict[str, str] = {
  "openai": "gpt-4o-mini",
  "gemini": "gemini-1.5-flash",
  "claude": "claude-sonnet-4-6",
}

CLAUDE_FALLBACK_MODELS: tuple[str, ...] = (
  "claude-sonnet-4-6",
  "claude-sonnet-4-20250514",
  "claude-opus-4-7",
)


@dataclass
class LLMCallResult:
  provider: str
  model: str
  content: str


def normalize_provider(value: str | None) -> str:
  raw = (value or "").strip().lower()
  if raw in {"", "openai", "gpt"}:
    return "openai"
  if raw in {"gemini", "google", "google-ai"}:
    return "gemini"
  if raw in {"claude", "anthropic"}:
    return "claude"
  return "openai"


def resolve_provider_model(provider: str = "", model: str = "") -> tuple[str, str]:
  resolved_provider = normalize_provider(provider or os.getenv("LLM_PROVIDER", "openai"))
  env_model_key = {
    "openai": "OPENAI_MODEL",
    "gemini": "GEMINI_MODEL",
    "claude": "CLAUDE_MODEL",
  }[resolved_provider]
  resolved_model = (model or os.getenv(env_model_key, "")).strip() or DEFAULT_MODELS[resolved_provider]
  return resolved_provider, resolved_model


def _require_api_key(provider: str) -> str:
  key_env = {
    "openai": "OPENAI_API_KEY",
    "gemini": "GEMINI_API_KEY",
    "claude": "ANTHROPIC_API_KEY",
  }[provider]
  key = os.getenv(key_env, "").strip()
  if not key:
    raise RuntimeError(f"{provider} API 키가 없습니다. 서버 환경변수 {key_env}를 설정하세요.")
  return key


def _post_json(url: str, *, headers: dict[str, str], payload: dict[str, Any]) -> dict[str, Any]:
  with httpx.Client(timeout=60.0) as client:
    response = client.post(url, headers=headers, json=payload)
  if response.status_code >= 400:
    raise RuntimeError(f"LLM API 요청 실패 ({response.status_code}): {response.text[:400]}")
  try:
    return response.json()
  except Exception as error:  # pragma: no cover
    raise RuntimeError(f"LLM API 응답 JSON 파싱 실패: {error}") from error


def _call_openai(model: str, system_prompt: str, user_prompt: str, temperature: float, json_mode: bool) -> str:
  api_key = _require_api_key("openai")
  payload: dict[str, Any] = {
    "model": model,
    "temperature": temperature,
    "messages": [
      {"role": "system", "content": system_prompt},
      {"role": "user", "content": user_prompt},
    ],
  }
  if json_mode:
    payload["response_format"] = {"type": "json_object"}
  data = _post_json(
    "https://api.openai.com/v1/chat/completions",
    headers={"Authorization": f"Bearer {api_key}", "Content-Type": "application/json"},
    payload=payload,
  )
  return str((((data.get("choices") or [{}])[0].get("message") or {}).get("content")) or "")


def _call_gemini(model: str, system_prompt: str, user_prompt: str, temperature: float, json_mode: bool) -> str:
  api_key = _require_api_key("gemini")
  payload: dict[str, Any] = {
    "contents": [{"role": "user", "parts": [{"text": f"{system_prompt}\n\n{user_prompt}"}]}],
    "generationConfig": {"temperature": temperature},
  }
  if json_mode:
    payload["generationConfig"]["responseMimeType"] = "application/json"
  data = _post_json(
    f"https://generativelanguage.googleapis.com/v1beta/models/{model}:generateContent?key={api_key}",
    headers={"Content-Type": "application/json"},
    payload=payload,
  )
  candidates = data.get("candidates") or []
  if not candidates:
    return ""
  parts = (((candidates[0] or {}).get("content") or {}).get("parts")) or []
  if not parts:
    return ""
  return str((parts[0] or {}).get("text") or "")


def _call_claude(model: str, system_prompt: str, user_prompt: str, temperature: float, json_mode: bool) -> str:
  api_key = _require_api_key("claude")
  prompt = user_prompt
  if json_mode:
    prompt = (
      f"{user_prompt}\n\n"
      "Return strict JSON only. Do not include markdown fences or any extra commentary."
    )
  payload: dict[str, Any] = {
    "model": model,
    "max_tokens": 2048,
    "temperature": temperature,
    "system": system_prompt,
    "messages": [{"role": "user", "content": prompt}],
  }
  data = _post_json(
    "https://api.anthropic.com/v1/messages",
    headers={
      "x-api-key": api_key,
      "anthropic-version": "2023-06-01",
      "content-type": "application/json",
    },
    payload=payload,
  )
  content_items = data.get("content") or []
  if not content_items:
    return ""
  first = content_items[0] or {}
  return str(first.get("text") or "")


def _call_claude_with_retry(
  model: str,
  system_prompt: str,
  user_prompt: str,
  temperature: float,
  json_mode: bool,
) -> tuple[str, str]:
  tried: list[str] = []
  candidates = [model] + [m for m in CLAUDE_FALLBACK_MODELS if m != model]
  last_error: Exception | None = None
  for candidate in candidates:
    tried.append(candidate)
    try:
      content = _call_claude(candidate, system_prompt, user_prompt, temperature, json_mode)
      return content, candidate
    except Exception as error:
      last_error = error
      message = str(error)
      # Retry only for missing/unsupported model-style failures.
      if "not_found_error" in message or "model:" in message or "404" in message:
        continue
      raise
  raise RuntimeError(f"Claude 모델 호출 실패 (시도={', '.join(tried)}): {last_error}")


def call_llm(
  *,
  provider: str = "",
  model: str = "",
  system_prompt: str,
  user_prompt: str,
  temperature: float = 0.0,
  json_mode: bool = True,
) -> LLMCallResult:
  resolved_provider, resolved_model = resolve_provider_model(provider, model)
  if resolved_provider == "openai":
    content = _call_openai(resolved_model, system_prompt, user_prompt, temperature, json_mode)
  elif resolved_provider == "gemini":
    content = _call_gemini(resolved_model, system_prompt, user_prompt, temperature, json_mode)
  elif resolved_provider == "claude":
    content, resolved_model = _call_claude_with_retry(
      resolved_model, system_prompt, user_prompt, temperature, json_mode
    )
  else:  # pragma: no cover
    raise RuntimeError(
      f"지원하지 않는 provider입니다: {resolved_provider}. "
      f"지원값: {', '.join(SUPPORTED_LLM_PROVIDERS)}"
    )
  return LLMCallResult(provider=resolved_provider, model=resolved_model, content=content)
