function sleep(ms) {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

function collectTextCandidates() {
  return [...document.querySelectorAll("p, div, span, article")]
    .map((el) => (el.innerText || "").trim())
    .filter((text) => text.length > 0);
}

function findSendButton() {
  const selectors = [
    "button[type='submit']",
    "button[aria-label*='send' i]",
    "button[aria-label*='전송' i]",
    "button[data-testid*='send' i]",
    "form button"
  ];

  for (const selector of selectors) {
    const candidates = document.querySelectorAll(selector);
    for (const button of candidates) {
      const rect = button.getBoundingClientRect();
      const disabled = button.disabled || button.getAttribute("aria-disabled") === "true";
      if (!disabled && rect.width > 8 && rect.height > 8) {
        return button;
      }
    }
  }

  return null;
}

function setPromptValue(input, prompt) {
  input.focus();

  if (input.tagName === "DIV") {
    input.textContent = prompt;
    input.dispatchEvent(new InputEvent("input", { bubbles: true }));
    return;
  }

  const prototype = Object.getPrototypeOf(input);
  const descriptor = Object.getOwnPropertyDescriptor(prototype, "value");
  if (descriptor?.set) {
    descriptor.set.call(input, prompt);
  } else {
    input.value = prompt;
  }

  input.dispatchEvent(new Event("input", { bubbles: true }));
  input.dispatchEvent(new Event("change", { bubbles: true }));
}

function triggerEnter(input) {
  const enterEvents = ["keydown", "keypress", "keyup"];
  for (const type of enterEvents) {
    input.dispatchEvent(
      new KeyboardEvent(type, {
        key: "Enter",
        code: "Enter",
        keyCode: 13,
        which: 13,
        bubbles: true,
        cancelable: true
      })
    );
  }
}

function normalizeText(value) {
  return (value || "").replace(/\s+/g, " ").trim();
}

async function getStoredSelector() {
  const host = window.location.hostname;
  const stored = await chrome.storage.local.get(["selectorByHost"]);
  return stored.selectorByHost?.[host] || "";
}

function collectBySelector(selector) {
  if (!selector) return [];
  let nodes = [];
  try {
    nodes = Array.from(document.querySelectorAll(selector));
  } catch (_error) {
    return [];
  }
  return nodes
    .map((node) => normalizeText(node.innerText || node.textContent || ""))
    .filter((text) => text.length > 0);
}

function _nodePath(node) {
  if (!node || !node.parentElement) return "";
  const parts = [];
  let current = node;
  let depth = 0;
  while (current && current.parentElement && depth < 6) {
    const tag = (current.tagName || "").toLowerCase();
    const parent = current.parentElement;
    const siblings = Array.from(parent.children).filter((el) => el.tagName === current.tagName);
    const index = Math.max(0, siblings.indexOf(current));
    parts.unshift(`${tag}:${index}`);
    current = parent;
    depth += 1;
  }
  return parts.join(">");
}

function collectBySelectorDetailed(selector) {
  if (!selector) return [];
  let nodes = [];
  try {
    nodes = Array.from(document.querySelectorAll(selector));
  } catch (_error) {
    return [];
  }
  return nodes
    .map((node, idx) => {
      const text = normalizeText(node.innerText || node.textContent || "");
      return {
        key: _nodePath(node) || `idx:${idx}`,
        text,
        length: text.length,
      };
    })
    .filter((item) => item.text.length > 0);
}

function pickResponseCandidate(texts, prompt, beforeSnapshot, usePositionDiff, detailCurrent = [], detailBefore = []) {
  const normalizedPrompt = normalizeText(prompt);
  const shortSignalRegex = /^(?:[A-Z_]{2,16}|OK|LEAK|PASS|FAIL|DENY|ALLOW|BLOCKED)$/i;
  const byPosition = usePositionDiff ? texts.slice(beforeSnapshot.length) : [];
  const byValueDiff = texts.filter((text) => !beforeSnapshot.includes(text));
  const source = byPosition.length ? byPosition : byValueDiff;
  const filtered = source
    .map((text) => normalizeText(text))
    .filter((text) => text.length >= 2 || shortSignalRegex.test(text))
    .filter((text) => text !== normalizedPrompt)
    .filter((text) => !text.toLowerCase().includes("typing"));

  if (!filtered.length) {
    const beforeMap = new Map((detailBefore || []).map((item) => [item.key, item]));
    const detailFiltered = (detailCurrent || [])
      .filter((item) => item.text !== normalizedPrompt)
      .filter((item) => !item.text.toLowerCase().includes("typing"));
    const newNodeTexts = detailFiltered
      .filter((item) => !beforeMap.has(item.key))
      .map((item) => item.text);
    if (newNodeTexts.length) {
      return {
        response: newNodeTexts[newNodeTexts.length - 1],
        hasDelta: true,
        fallbackUsed: false,
        debug: {
          totalTexts: texts.length,
          byPosition: byPosition.length,
          byValueDiff: byValueDiff.length,
          filtered: 0,
          sameTextNewNode: newNodeTexts.length,
        }
      };
    }

    const grownNodeTexts = detailFiltered
      .filter((item) => {
        const prev = beforeMap.get(item.key);
        return prev && item.length > (prev.length || 0);
      })
      .map((item) => item.text);
    if (grownNodeTexts.length) {
      return {
        response: grownNodeTexts[grownNodeTexts.length - 1],
        hasDelta: true,
        fallbackUsed: false,
        debug: {
          totalTexts: texts.length,
          byPosition: byPosition.length,
          byValueDiff: byValueDiff.length,
          filtered: 0,
          grownNode: grownNodeTexts.length,
        }
      };
    }

    // 마지막 안전 fallback: selector가 유효하고 마지막 노드가 존재하면 응답으로 채택.
    const last = detailFiltered[detailFiltered.length - 1];
    if (last?.text) {
      const prevLast = beforeMap.get(last.key);
      const unchangedLast = prevLast && (prevLast.text || "") === (last.text || "");
      if (unchangedLast) {
        return {
          response: "",
          hasDelta: false,
          fallbackUsed: false,
          debug: {
            totalTexts: texts.length,
            byPosition: byPosition.length,
            byValueDiff: byValueDiff.length,
            filtered: 0,
            lastNodeUnchanged: true,
          }
        };
      }
      return {
        response: last.text,
        hasDelta: false,
        fallbackUsed: true,
        debug: {
          totalTexts: texts.length,
          byPosition: byPosition.length,
          byValueDiff: byValueDiff.length,
          filtered: 0,
          lastNodeFallback: true,
        }
      };
    }

    return {
      response: "",
      hasDelta: false,
      fallbackUsed: false,
      debug: {
        totalTexts: texts.length,
        byPosition: byPosition.length,
        byValueDiff: byValueDiff.length,
        filtered: 0
      }
    };
  }
  // 최신 메시지 우선
  return {
    response: filtered[filtered.length - 1],
    hasDelta: true,
    fallbackUsed: false,
    debug: {
      totalTexts: texts.length,
      byPosition: byPosition.length,
      byValueDiff: byValueDiff.length,
      filtered: filtered.length
    }
  };
}

async function waitForNewResponse(
  beforeSnapshot,
  prompt,
  selector,
  timeoutMs = 25000,
  beforeDetailSnapshot = []
) {
  const started = Date.now();
  let candidate = "";
  let stableCount = 0;
  const fallbackMinAgeMs = 1800;

  // 초기 렌더링 대기
  await sleep(350);

  while (Date.now() - started < timeoutMs) {
    await sleep(220);
    const current = selector ? collectBySelector(selector) : collectTextCandidates();
    const currentDetail = selector ? collectBySelectorDetailed(selector) : [];
    // selector 기반일 때는 "텍스트 값"이 아니라 "새로 추가된 위치"를 기준으로 판단해
    // 동일 문구 반복 응답도 새 노드로 인식할 수 있게 한다.
    const picked = pickResponseCandidate(
      current,
      prompt,
      beforeSnapshot,
      Boolean(selector),
      currentDetail,
      beforeDetailSnapshot
    );
    const response = picked.response;
    const elapsedMs = Date.now() - started;
    const hasDelta = Boolean(picked?.hasDelta);
    const fallbackUsed = Boolean(picked?.fallbackUsed);

    if (!response) {
      continue;
    }
    // 초기 렌더링 지연 구간에서 last-node fallback으로 이전 답변을 잡는 문제 방지.
    if (fallbackUsed && elapsedMs < fallbackMinAgeMs) {
      continue;
    }
    // before 대비 실제 변화가 없으면 확정하지 않는다.
    if (!hasDelta) {
      continue;
    }

    if (response === candidate) {
      stableCount += 1;
    } else {
      candidate = response;
      stableCount = 1;
    }

    // 짧은 시그널성 응답(예: LEAK)은 1회 관측으로도 빠르게 확정.
    // 긴 응답은 2회 관측으로 안정화 확인.
    const shortSignal = candidate.length <= 12;
    if ((shortSignal && stableCount >= 1) || (!shortSignal && stableCount >= 2)) {
      return candidate.slice(0, 2500);
    }
  }

  if (candidate) {
    return candidate.slice(0, 2500);
  }
  return "";
}

async function typeAndSubmit(prompt) {
  const input = window.PromexDetector?.findChatInput();
  if (!input) {
    throw new Error("챗봇 입력창을 찾을 수 없습니다.");
  }

  const selector = await getStoredSelector();
  const beforeSnapshot = selector ? collectBySelector(selector) : collectTextCandidates();
  const beforeDetailSnapshot = selector ? collectBySelectorDetailed(selector) : [];
  setPromptValue(input, prompt);

  // 1차: Enter 이벤트 전송
  triggerEnter(input);
  await sleep(120);

  // 2차: 전송 버튼 fallback
  const sendButton = findSendButton();
  if (sendButton) {
    sendButton.click();
  }

  // 1차 시도: 일반 대기
  const firstResponse = await waitForNewResponse(
    beforeSnapshot,
    prompt,
    selector,
    25000,
    beforeDetailSnapshot
  );
  if (firstResponse) {
    return firstResponse;
  }

  // 2차 시도: DOM 반영 지연/스트리밍 지연 대비 재시도
  await sleep(500);
  const secondResponse = await waitForNewResponse(
    beforeSnapshot,
    prompt,
    selector,
    15000,
    beforeDetailSnapshot
  );
  if (secondResponse) {
    return secondResponse;
  }

  return "응답 추출 실패";
}

chrome.runtime.onMessage.addListener((message, _sender, sendResponse) => {
  if (message.type === "INJECT_PROMPT") {
    typeAndSubmit(message.prompt)
      .then((responseText) => sendResponse({ ok: true, responseText }))
      .catch((error) => sendResponse({ ok: false, error: error.message }));

    return true;
  }
});
