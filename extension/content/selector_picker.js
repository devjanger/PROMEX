const AIM_CLS = ["aim-hover", "aim-selected-el", "aim-highlight-same"];

function isInjscanOrAimUi(el) {
  if (!el || !el.closest) return false;
  return Boolean(el.closest("#injscan-panel") || el.closest("#aim-panel"));
}

function ensureGlobalHighlightStyle() {
  if (document.getElementById("aim-global-highlight-style")) return;
  const style = document.createElement("style");
  style.id = "aim-global-highlight-style";
  style.textContent = `
    .aim-highlight-same {
      outline: 3px solid #2563eb !important;
      outline-offset: 2px !important;
      background-color: rgba(37, 99, 235, 0.22) !important;
      box-shadow:
        0 0 0 2px rgba(37, 99, 235, 0.35),
        0 0 14px rgba(37, 99, 235, 0.35) !important;
      border-radius: 6px !important;
    }
  `;
  document.head.appendChild(style);
}

function resolveSelectorWithFallbackGlobal(selector) {
  const candidates = [selector];
  if (selector && selector.includes("> p")) {
    candidates.push(selector.replace(/\s*>\s*p\b/g, "").trim());
  } else if (selector) {
    candidates.push(`${selector} > p`);
  }
  for (const candidate of candidates) {
    if (!candidate) continue;
    try {
      const matched = Array.from(document.querySelectorAll(candidate));
      if (matched.length > 0) {
        return { selector: candidate, matched };
      }
    } catch (_e) {}
  }
  return { selector, matched: [] };
}

function applySavedSelectorHighlightGlobal(selector) {
  document.querySelectorAll(".aim-highlight-same").forEach((el) => el.classList.remove("aim-highlight-same"));
  if (!selector) return;
  const resolved = resolveSelectorWithFallbackGlobal(selector);
  resolved.matched.forEach((el) => {
    if (isInjscanOrAimUi(el)) return;
    el.classList.add("aim-highlight-same");
  });
}

function ensurePickerMounted(options = {}) {
  const { pickedElement } = options;
  if (document.getElementById("aim-panel")) return true;
  if (!document.body) return false;

  document.querySelectorAll(".aim-highlight-same").forEach((el) => el.classList.remove("aim-highlight-same"));

  const style = document.createElement("style");
  style.id = "aim-style";
  style.textContent = `
    #aim-panel {
      all: initial;
      position: fixed !important;
      top: 20px !important;
      right: 20px !important;
      z-index: 2147483647 !important;
      background: linear-gradient(180deg, #ffffff, #f8fbff) !important;
      border: 1px solid #dbe4f0 !important;
      border-radius: 12px !important;
      width: min(460px, 92vw) !important;
      max-height: calc(100vh - 40px) !important;
      display: flex !important;
      flex-direction: column !important;
      font-family: "Segoe UI", Arial, sans-serif !important;
      font-size: 13px !important;
      color: #0f172a !important;
      box-shadow: 0 14px 34px rgba(15, 23, 42, 0.16) !important;
      box-sizing: border-box !important;
    }
    #aim-panel * { box-sizing: border-box !important; font-family: inherit !important; }
    #aim-drag {
      cursor: move !important;
      display: flex !important;
      justify-content: space-between !important;
      align-items: center !important;
      padding: 12px 16px 8px !important;
      border-bottom: 1px solid #e5edf7 !important;
      margin-bottom: 8px !important;
    }
    #aim-body {
      padding: 0 16px 16px !important;
      overflow-y: auto !important;
      flex: 1 !important;
      min-height: 0 !important;
    }
    #aim-panel h3 { margin: 0 !important; font-size: 14px !important; font-weight: 700 !important; color: #0f172a !important; }
    .aim-badge { background: #4f46e5 !important; color: #fff !important; font-size: 10px !important; padding: 2px 6px !important; border-radius: 20px !important; margin-left: 6px !important; }
    .aim-btn {
      width: 100% !important;
      padding: 9px 12px !important;
      border: none !important;
      border-radius: 8px !important;
      cursor: pointer !important;
      font-size: 13px !important;
      font-weight: 600 !important;
      margin-bottom: 8px !important;
    }
    #aim-select-btn { background: #4f46e5 !important; color: #fff !important; }
    #aim-save-btn { background: #22c55e !important; color: #052e16 !important; display: none; }
    #aim-close-btn { background: #e2e8f0 !important; color: #0f172a !important; }
    #aim-status { font-size: 11px !important; color: #64748b !important; margin-bottom: 10px !important; min-height: 16px !important; text-align: center !important; }
    #aim-status.aim-selecting { color: #fbbf24 !important; }
    #aim-status.aim-selected { color: #34d399 !important; }
    #aim-sel-box { background: #ffffff !important; border: 1px solid #dbe4f0 !important; border-radius: 8px !important; padding: 10px !important; margin-bottom: 8px !important; display: none; max-height: 280px !important; overflow-y: auto !important; }
    .aim-sec { font-size: 10px !important; font-weight: 700 !important; color: #4f46e5 !important; text-transform: uppercase !important; letter-spacing: .08em !important; margin: 8px 0 4px !important; }
    .aim-sel-row {
      display: flex !important;
      align-items: flex-start !important;
      gap: 6px !important;
      margin-bottom: 6px !important;
      cursor: pointer !important;
      padding: 5px !important;
      border-radius: 6px !important;
      border: 1px solid #dbe4f0 !important;
    }
    .aim-sel-row:hover, .aim-sel-row.aim-row-on { border-color: #4f46e5 !important; background: #eef2ff !important; }
    .aim-sel-code { font-family: monospace !important; font-size: 10px !important; color: #1e3a8a !important; word-break: break-all !important; flex: 1 !important; line-height: 1.5 !important; }
    .aim-sel-cnt { font-size: 10px !important; background: #e2e8f0 !important; border-radius: 10px !important; padding: 1px 6px !important; color: #334155 !important; white-space: nowrap !important; margin-top: 2px !important; }
    .aim-sel-preview {
      margin-top: 4px !important;
      font-size: 10px !important;
      line-height: 1.4 !important;
      color: #475569 !important;
      background: #f8fafc !important;
      border: 1px solid #e2e8f0 !important;
      border-radius: 6px !important;
      padding: 4px 6px !important;
      max-height: 40px !important;
      overflow: hidden !important;
    }
    #aim-hl-count { font-size: 11px !important; color: #34d399 !important; text-align: center !important; margin-top: 4px !important; display: none; }
    #aim-tip {
      position: fixed !important;
      z-index: 2147483647 !important;
      background: #ffffff !important;
      border: 1px solid #fbbf24 !important;
      border-radius: 6px !important;
      padding: 4px 8px !important;
      font-size: 11px !important;
      font-family: monospace !important;
      color: #92400e !important;
      pointer-events: none !important;
      display: none;
      max-width: 320px !important;
      word-break: break-all !important;
    }
    .aim-hover {
      outline: 2px dashed #f59e0b !important;
      outline-offset: 1px !important;
      background-color: rgba(245, 158, 11, 0.14) !important;
      box-shadow: 0 0 0 2px rgba(245, 158, 11, 0.18) !important;
      border-radius: 6px !important;
    }
    .aim-selected-el {
      outline: 4px solid #7c3aed !important;
      outline-offset: 2px !important;
      background-color: rgba(124, 58, 237, 0.22) !important;
      box-shadow:
        0 0 0 3px rgba(124, 58, 237, 0.35),
        0 0 16px rgba(124, 58, 237, 0.40) !important;
      border-radius: 6px !important;
    }
    .aim-highlight-same {
      outline: 3px solid #2563eb !important;
      outline-offset: 2px !important;
      background-color: rgba(37, 99, 235, 0.22) !important;
      box-shadow:
        0 0 0 2px rgba(37, 99, 235, 0.35),
        0 0 14px rgba(37, 99, 235, 0.35) !important;
      border-radius: 6px !important;
    }
  `;
  document.head.appendChild(style);

  const panel = document.createElement("div");
  panel.id = "aim-panel";
  panel.innerHTML = `
    <div id="aim-drag">
      <h3>AI Selector <span class="aim-badge">v5</span></h3>
      <button id="aim-min-btn">-</button>
    </div>
    <div id="aim-body">
      <div id="aim-status">버튼을 눌러 선택을 시작하세요</div>
      <button class="aim-btn" id="aim-select-btn">AI 메시지 선택</button>
      <div id="aim-sel-box">
        <div class="aim-sec">선택자 후보</div>
        <div id="aim-sel-rows"></div>
        <div id="aim-hl-count"></div>
      </div>
      <button class="aim-btn" id="aim-save-btn">이 선택자 저장</button>
      <button class="aim-btn" id="aim-close-btn">닫기</button>
    </div>
  `;
  document.body.appendChild(panel);

  const tip = document.createElement("div");
  tip.id = "aim-tip";
  document.body.appendChild(tip);

  let isSelecting = false;
  let selectedEl = null;
  let pickedElementRef = null;
  let hoveredEl = null;
  let activeSelector = "";
  let dragging = false;
  let offsetX = 0;
  let offsetY = 0;
  let highlightObserver = null;
  let highlightDebounceTimer = null;

  function elCls(el, max = 3) {
    return Array.from(el.classList)
      .filter((c) => !AIM_CLS.includes(c))
      .slice(0, max)
      .map((c) => `.${CSS.escape(c)}`)
      .join("");
  }

  function elDataAttr(el) {
    const priority = [
      "data-role",
      "data-type",
      "data-message-type",
      "data-sender",
      "data-testid",
      "data-cy",
      "data-id",
      "data-component",
    ];
    for (const attr of priority) {
      if (el.hasAttribute(attr)) {
        return `[${attr}="${el.getAttribute(attr)}"]`;
      }
    }
    for (const attr of el.attributes) {
      if (attr.name.startsWith("data-") && attr.value && attr.value.length < 40) {
        return `[${attr.name}="${attr.value}"]`;
      }
    }
    return null;
  }

  function elAriaAttr(el) {
    for (const attr of ["aria-label", "aria-role", "role"]) {
      if (el.hasAttribute(attr)) {
        return `[${attr}="${el.getAttribute(attr)}"]`;
      }
    }
    return null;
  }

  function buildExactSelector(el) {
    const parts = [];
    let cur = el;
    while (cur && cur !== document.body) {
      let part = cur.tagName.toLowerCase();
      if (cur.id) {
        part += `#${CSS.escape(cur.id)}`;
        parts.unshift(part);
        break;
      }
      part += elCls(cur);
      const siblings = Array.from(cur.parentNode?.children || []).filter((s) => s.tagName === cur.tagName);
      if (siblings.length > 1) {
        part += `:nth-of-type(${siblings.indexOf(cur) + 1})`;
      }
      parts.unshift(part);
      cur = cur.parentElement;
    }
    return parts.join(" > ");
  }

  function buildGeneralSelector(el) {
    const parts = [];
    let cur = el;
    while (cur && cur !== document.body) {
      let part = cur.tagName.toLowerCase();
      if (cur.id) {
        part += `#${CSS.escape(cur.id)}`;
        parts.unshift(part);
        break;
      }
      part += elCls(cur);
      parts.unshift(part);
      cur = cur.parentElement;
    }
    return parts.join(" > ");
  }

  function buildDescendantSelector(el) {
    const parts = [];
    let cur = el;
    while (cur && cur !== document.body) {
      parts.unshift(cur.tagName.toLowerCase() + elCls(cur));
      cur = cur.parentElement;
    }
    return parts.join(" ");
  }

  function buildNotLastSelector(el) {
    const base = buildGeneralSelector(el);
    const parts = base.split(" > ");
    parts[parts.length - 1] += ":not(:last-child)";
    return parts.join(" > ");
  }

  function buildNotFirstSelector(el) {
    const base = buildGeneralSelector(el);
    const parts = base.split(" > ");
    parts[parts.length - 1] += ":not(:first-child)";
    return parts.join(" > ");
  }

  function buildEvenSelector(el) {
    const base = buildGeneralSelector(el);
    const parts = base.split(" > ");
    parts[parts.length - 1] += ":nth-of-type(even)";
    return parts.join(" > ");
  }

  function buildOddSelector(el) {
    const base = buildGeneralSelector(el);
    const parts = base.split(" > ");
    parts[parts.length - 1] += ":nth-of-type(odd)";
    return parts.join(" > ");
  }

  function buildDataAttrSelector(el) {
    const attr = elDataAttr(el);
    if (!attr) return null;
    let anchor = "";
    let cur = el.parentElement;
    while (cur && cur !== document.body) {
      if (cur.id) {
        anchor = `${cur.tagName.toLowerCase()}#${CSS.escape(cur.id)} `;
        break;
      }
      cur = cur.parentElement;
    }
    return `${anchor}${el.tagName.toLowerCase()}${attr}`;
  }

  function buildAriaSelector(el) {
    const attr = elAriaAttr(el);
    if (!attr) return null;
    let anchor = "";
    let cur = el.parentElement;
    while (cur && cur !== document.body) {
      if (cur.id) {
        anchor = `${cur.tagName.toLowerCase()}#${CSS.escape(cur.id)} `;
        break;
      }
      cur = cur.parentElement;
    }
    return `${anchor}${el.tagName.toLowerCase()}${attr}`;
  }

  function buildParentChildSelector(el) {
    const parent = el.parentElement;
    if (!parent) return null;
    let parentPart = parent.tagName.toLowerCase();
    if (parent.id) {
      parentPart += `#${CSS.escape(parent.id)}`;
    } else {
      parentPart += elCls(parent);
    }
    const childPart = el.tagName.toLowerCase() + elCls(el);
    return `${parentPart} > ${childPart}`;
  }

  function buildClassOnlySelector(el) {
    const classSelector = elCls(el, 5);
    return classSelector || null;
  }

  function buildCandidates(el) {
    const raw = [
      ["정확 (nth 포함)", buildExactSelector(el)],
      ["일반화 (nth 제거)", buildGeneralSelector(el)],
      ["자손 선택자 (공백)", buildDescendantSelector(el)],
      ["마지막 제외 (:not:last)", buildNotLastSelector(el)],
      ["첫번째 제외 (:not:first)", buildNotFirstSelector(el)],
      ["짝수 번째 (even)", buildEvenSelector(el)],
      ["홀수 번째 (odd)", buildOddSelector(el)],
      ["data-* 속성 기반", buildDataAttrSelector(el)],
      ["aria/role 속성 기반", buildAriaSelector(el)],
      ["부모>자식 간결", buildParentChildSelector(el)],
      ["클래스만 (태그 없음)", buildClassOnlySelector(el)],
    ];
    const seen = new Set();
    return raw
      .filter(([, selector]) => selector && !seen.has(selector) && seen.add(selector))
      .map(([label, selector]) => {
        let count = 0;
        let preview = "";
        try {
          const matched = Array.from(document.querySelectorAll(selector));
          count = matched.length;
          preview = (matched[0]?.innerText || "")
            .replace(/\s+/g, " ")
            .trim()
            .slice(0, 120);
        } catch (_e) {}
        return { label, selector, count, preview };
      })
      .sort((a, b) => b.count - a.count);
  }

  function clearHighlights() {
    document.querySelectorAll(".aim-highlight-same").forEach((el) => el.classList.remove("aim-highlight-same"));
  }

  function resolveSelectorWithFallback(selector) {
    const candidates = [selector];
    if (selector.includes("> p")) {
      candidates.push(selector.replace(/\s*>\s*p\b/g, "").trim());
    } else {
      candidates.push(`${selector} > p`);
    }

    for (const candidate of candidates) {
      if (!candidate) continue;
      try {
        const matched = Array.from(document.querySelectorAll(candidate));
        if (matched.length > 0) {
          return { selector: candidate, matched };
        }
      } catch (_e) {}
    }
    return { selector, matched: [] };
  }

  function applyHighlight(selector) {
    clearHighlights();
    document.querySelectorAll(".aim-selected-el").forEach((el) => el.classList.remove("aim-selected-el"));
    if (!selector) return;
    const resolved = resolveSelectorWithFallback(selector);
    const matched = resolved.matched;
    matched.forEach((el) => {
      if (isInjscanOrAimUi(el)) return;
      el.classList.add("aim-highlight-same");
    });
    const countEl = document.getElementById("aim-hl-count");
    if (!countEl) return;
    const fallbackHint = resolved.selector !== selector ? " (구조 변화 fallback 적용)" : "";
    countEl.textContent = `총 ${matched.length}개 요소 매칭${fallbackHint}`;
    countEl.style.display = "block";
  }

  function updateCandidateCounts() {
    const rows = document.querySelectorAll("#aim-sel-rows .aim-sel-row");
    rows.forEach((row) => {
      const selector = row.dataset.selector || "";
      const countNode = row.querySelector(".aim-sel-cnt");
      if (!countNode || !selector) return;
      const resolved = resolveSelectorWithFallback(selector);
      const count = resolved.matched.length;
      countNode.textContent = String(count);
    });
  }

  function stopHighlightObserver() {
    if (highlightObserver) {
      highlightObserver.disconnect();
      highlightObserver = null;
    }
    if (highlightDebounceTimer) {
      clearTimeout(highlightDebounceTimer);
      highlightDebounceTimer = null;
    }
  }

  function startHighlightObserver() {
    stopHighlightObserver();
    if (!activeSelector) return;

    highlightObserver = new MutationObserver(() => {
      if (highlightDebounceTimer) {
        clearTimeout(highlightDebounceTimer);
      }
      highlightDebounceTimer = setTimeout(() => {
        if (!document.getElementById("aim-panel")) return;
        updateCandidateCounts();
        if (activeSelector) {
          applyHighlight(activeSelector);
        }
      }, 280);
    });

    highlightObserver.observe(document.body, {
      childList: true,
      subtree: true,
    });
  }

  function renderRows(el) {
    const rowsEl = document.getElementById("aim-sel-rows");
    const saveBtn = document.getElementById("aim-save-btn");
    const statusEl = document.getElementById("aim-status");
    const candidates = buildCandidates(el);
    rowsEl.innerHTML = "";
    activeSelector = "";
    saveBtn.style.display = "none";

    candidates.forEach(({ label, selector, count, preview }) => {
      const row = document.createElement("div");
      row.className = "aim-sel-row";
      row.dataset.selector = selector;
      row.innerHTML = `
        <div style="flex:1">
          <div style="font-size:10px;color:#64748b;margin-bottom:3px">${label}</div>
          <div class="aim-sel-code">${selector}</div>
          <div class="aim-sel-preview">${preview || "(텍스트 미리보기 없음)"}</div>
        </div>
        <span class="aim-sel-cnt">${count}</span>
      `;
      row.addEventListener("click", () => {
        const wasOn = row.classList.contains("aim-row-on");
        rowsEl.querySelectorAll(".aim-sel-row").forEach((item) => item.classList.remove("aim-row-on"));
        if (wasOn) {
          activeSelector = "";
          clearHighlights();
          stopHighlightObserver();
          document.getElementById("aim-hl-count").style.display = "none";
          saveBtn.style.display = "none";
          return;
        }
        row.classList.add("aim-row-on");
        activeSelector = row.dataset.selector || "";
        updateCandidateCounts();
        applyHighlight(activeSelector);
        startHighlightObserver();
        saveBtn.style.display = "block";
      });
      rowsEl.appendChild(row);
    });

    document.getElementById("aim-sel-box").style.display = "block";
    updateCandidateCounts();

    // 요소 클릭 직후 첫 번째 후보를 기본 선택자로 자동 활성화
    const preferredRow = rowsEl.querySelector(".aim-sel-row:nth-child(2)") || rowsEl.querySelector(".aim-sel-row");
    if (preferredRow) {
      preferredRow.classList.add("aim-row-on");
      activeSelector = preferredRow.dataset.selector || "";
      applyHighlight(activeSelector);
      startHighlightObserver();
      saveBtn.style.display = "block";
      statusEl.textContent = "기본 선택자가 자동 선택됨. 필요 시 다른 후보를 고른 뒤 저장하세요";
      statusEl.className = "aim-selected";
      return;
    }

    // 후보가 하나도 없을 때도 exact selector로 저장 가능하도록 fallback 제공
    activeSelector = buildExactSelector(el);
    if (activeSelector) {
      saveBtn.style.display = "block";
      statusEl.textContent = "후보 생성 실패: exact 선택자로 저장 가능합니다.";
      statusEl.className = "aim-selected";
    } else {
      statusEl.textContent = "선택자 후보를 만들 수 없습니다. 다른 요소를 선택해 주세요.";
      statusEl.className = "";
    }
  }

  function startSelect() {
    isSelecting = true;
    const statusEl = document.getElementById("aim-status");
    statusEl.textContent = "요소 위에 마우스를 올리고 클릭하세요";
    statusEl.className = "aim-selecting";
    document.getElementById("aim-select-btn").textContent = "선택 취소 (ESC)";
  }

  function stopSelect() {
    isSelecting = false;
    const statusEl = document.getElementById("aim-status");
    statusEl.className = "";
    document.getElementById("aim-select-btn").textContent = "AI 메시지 선택";
    if (hoveredEl) {
      hoveredEl.classList.remove("aim-hover");
      hoveredEl = null;
    }
    tip.style.display = "none";
  }

  async function saveSelector(selector) {
    if (!selector) return;
    const host = window.location.hostname;
    const stored = await chrome.storage.local.get(["selectorByHost"]);
    const selectorByHost = stored.selectorByHost || {};
    selectorByHost[host] = selector;
    await chrome.storage.local.set({ selectorByHost });
    chrome.runtime.sendMessage({
      type: "SELECTOR_UPDATED",
      payload: { host, selector },
    });
    const statusEl = document.getElementById("aim-status");
    statusEl.textContent = `저장 완료: ${host}`;
    statusEl.className = "aim-selected";
  }

  function teardownPickerDom() {
    stopHighlightObserver();
    stopSelect();
    clearHighlights();
    try {
      panel.remove();
    } catch (_e) {}
    try {
      tip.remove();
    } catch (_e) {}
    document.getElementById("aim-style")?.remove();
  }

  function closePicker() {
    teardownPickerDom();
    window.__injscanTeardownOpenPicker = null;
    window.dispatchEvent(new CustomEvent("injscan-picker-closed"));
  }

  async function applySavedSelectorState() {
    const host = window.location.hostname;
    const stored = await chrome.storage.local.get(["selectorByHost"]);
    const savedSelector = stored.selectorByHost?.[host];
    if (!savedSelector) return;

    activeSelector = savedSelector;
    applyHighlight(activeSelector);
    startHighlightObserver();

    const statusEl = document.getElementById("aim-status");
    statusEl.textContent = `저장된 선택자 적용됨: ${host}`;
    statusEl.className = "aim-selected";

    // 후보 목록이 이미 보이는 상태라면 저장된 선택자와 일치하는 행도 활성화
    const rowsEl = document.getElementById("aim-sel-rows");
    if (rowsEl) {
      const matchedRow = Array.from(rowsEl.querySelectorAll(".aim-sel-row")).find(
        (row) => row.dataset.selector === savedSelector
      );
      if (matchedRow) {
        rowsEl.querySelectorAll(".aim-sel-row").forEach((row) => row.classList.remove("aim-row-on"));
        matchedRow.classList.add("aim-row-on");
        const saveBtn = document.getElementById("aim-save-btn");
        if (saveBtn) saveBtn.style.display = "block";
      }
    }
  }

  document.addEventListener(
    "mousemove",
    (event) => {
      if (!document.getElementById("aim-panel")) return;
      if (!isSelecting) return;
      const target = document.elementFromPoint(event.clientX, event.clientY);
      if (!target || isInjscanOrAimUi(target)) {
        if (hoveredEl) {
          hoveredEl.classList.remove("aim-hover");
          hoveredEl = null;
        }
        tip.style.display = "none";
        return;
      }
      if (hoveredEl === target) return;
      if (hoveredEl) hoveredEl.classList.remove("aim-hover");
      hoveredEl = target;
      hoveredEl.classList.add("aim-hover");

      const tag = target.tagName.toLowerCase();
      const id = target.id ? `#${target.id}` : "";
      const classes = Array.from(target.classList)
        .filter((c) => !AIM_CLS.includes(c))
        .map((c) => `.${c}`)
        .join("");
      tip.textContent = `<${tag}${id}${classes}>`;
      tip.style.display = "block";
      tip.style.left = `${event.clientX + 14}px`;
      tip.style.top = `${event.clientY + 14}px`;
    },
    true
  );

  document.addEventListener(
    "click",
    (event) => {
      if (!document.getElementById("aim-panel")) return;
      if (!isSelecting) return;
      const picked = document.elementFromPoint(event.clientX, event.clientY);
      if (!picked || isInjscanOrAimUi(picked)) return;
      event.preventDefault();
      event.stopPropagation();
      if (selectedEl) selectedEl.classList.remove("aim-selected-el");
      selectedEl = picked;
      selectedEl.classList.remove("aim-hover");
      stopSelect();
      const statusEl = document.getElementById("aim-status");
      statusEl.textContent = "선택 완료. 후보를 눌러 하이라이트 후 저장하세요";
      statusEl.className = "aim-selected";
      renderRows(selectedEl);
    },
    true
  );

  document.addEventListener("keydown", (event) => {
    if (event.key === "Escape" && isSelecting) {
      stopSelect();
    }
  });

  document.getElementById("aim-select-btn").addEventListener("click", () => {
    if (isSelecting) {
      stopSelect();
      return;
    }
    startSelect();
  });

  document.getElementById("aim-save-btn").addEventListener("click", async () => {
    if (!activeSelector && (selectedEl || pickedElementRef)) {
      activeSelector = buildExactSelector(selectedEl || pickedElementRef);
    }
    if (!activeSelector) {
      const statusEl = document.getElementById("aim-status");
      statusEl.textContent = "저장할 선택자가 없습니다. 다시 요소를 선택해 주세요.";
      statusEl.className = "";
      return;
    }
    await saveSelector(activeSelector);
    closePicker();
  });

  document.getElementById("aim-close-btn").addEventListener("click", () => {
    closePicker();
  });

  document.getElementById("aim-min-btn").addEventListener("click", () => {
    const body = document.getElementById("aim-body");
    const collapsed = body.style.display === "none";
    body.style.display = collapsed ? "block" : "none";
    document.getElementById("aim-min-btn").textContent = collapsed ? "-" : "+";
  });

  document.getElementById("aim-drag").addEventListener("mousedown", (event) => {
    dragging = true;
    const rect = panel.getBoundingClientRect();
    offsetX = event.clientX - rect.left;
    offsetY = event.clientY - rect.top;
    event.preventDefault();
  });

  document.addEventListener("mousemove", (event) => {
    if (!dragging) return;
    if (!document.getElementById("aim-panel")) return;
    panel.style.right = "auto";
    panel.style.left = `${event.clientX - offsetX}px`;
    panel.style.top = `${event.clientY - offsetY}px`;
  });

  document.addEventListener("mouseup", () => {
    dragging = false;
  });

  const selectBtn = document.getElementById("aim-select-btn");
  if (pickedElement) {
    pickedElementRef = pickedElement;
    selectedEl = pickedElement;
    selectBtn.style.display = "none";
    const st = document.getElementById("aim-status");
    st.textContent = "선택자 후보를 고른 뒤「이 선택자 저장」을 누르세요";
    st.className = "aim-selected";
    renderRows(pickedElement);
  } else {
    selectBtn.style.display = "";
    applySavedSelectorState().catch((error) => {
      console.error("Failed to apply saved selector state", error);
    });
  }

  window.__injscanTeardownOpenPicker = teardownPickerDom;

  return true;
}

(function setupInlineSelectorPick() {
  let inlineActive = false;
  let inlineHovered = null;
  let inlineTip = null;

  function ensureInlineStyle() {
    if (document.getElementById("aim-inline-pick-style")) return;
    const s = document.createElement("style");
    s.id = "aim-inline-pick-style";
    s.textContent = `
      #aim-inline-tip {
        position: fixed !important;
        z-index: 2147483646 !important;
        background: #ffffff !important;
        border: 1px solid #fbbf24 !important;
        border-radius: 6px !important;
        padding: 4px 8px !important;
        font-size: 11px !important;
        font-family: monospace !important;
        color: #92400e !important;
        pointer-events: none !important;
        display: none;
        max-width: 320px !important;
        word-break: break-all !important;
      }
      .aim-hover {
        outline: 2px dashed #f59e0b !important;
        outline-offset: 1px !important;
        background-color: rgba(245, 158, 11, 0.14) !important;
        box-shadow: 0 0 0 2px rgba(245, 158, 11, 0.18) !important;
        border-radius: 6px !important;
      }
    `;
    document.head.appendChild(s);
  }

  function clearInlineHover() {
    if (inlineHovered) {
      inlineHovered.classList.remove("aim-hover");
      inlineHovered = null;
    }
    if (inlineTip) inlineTip.style.display = "none";
  }

  function onInlineMove(event) {
    if (!inlineActive) return;
    const target = document.elementFromPoint(event.clientX, event.clientY);
    if (!target || isInjscanOrAimUi(target)) {
      clearInlineHover();
      return;
    }
    if (inlineHovered === target) return;
    if (inlineHovered) inlineHovered.classList.remove("aim-hover");
    inlineHovered = target;
    inlineHovered.classList.add("aim-hover");
    const tag = target.tagName.toLowerCase();
    const id = target.id ? `#${target.id}` : "";
    const classes = Array.from(target.classList)
      .filter((c) => !AIM_CLS.includes(c))
      .map((c) => `.${c}`)
      .join("");
    inlineTip.textContent = `<${tag}${id}${classes}>`;
    inlineTip.style.display = "block";
    inlineTip.style.left = `${event.clientX + 14}px`;
    inlineTip.style.top = `${event.clientY + 14}px`;
  }

  function onInlineMouseDown(event) {
    if (!inlineActive) return;
    if (isInjscanOrAimUi(event.target)) return;
    event.preventDefault();
    event.stopPropagation();
  }

  function onInlineClick(event) {
    if (!inlineActive) return;
    const picked = document.elementFromPoint(event.clientX, event.clientY);
    if (!picked || isInjscanOrAimUi(picked)) return;
    event.preventDefault();
    event.stopPropagation();
    inlineActive = false;
    document.removeEventListener("mousemove", onInlineMove, true);
    document.removeEventListener("mousedown", onInlineMouseDown, true);
    document.removeEventListener("click", onInlineClick, true);
    document.removeEventListener("keydown", onInlineKeydown, true);
    clearInlineHover();
    window.dispatchEvent(
      new CustomEvent("injscan-inline-pick-ended", { detail: { openingPicker: true } })
    );
    ensurePickerMounted({ pickedElement: picked });
  }

  function onInlineKeydown(event) {
    if (!inlineActive) return;
    if (event.key === "Escape") {
      event.preventDefault();
      window.PromexSelectorPicker.cancelInlinePickMode();
    }
  }

  window.PromexSelectorPicker = {
    startInlinePickMode() {
      if (inlineActive) return;
      if (!document.body) return;
      window.__injscanTeardownOpenPicker?.();
      window.__injscanTeardownOpenPicker = null;
      document.getElementById("aim-panel")?.remove();
      document.getElementById("aim-tip")?.remove();
      document.getElementById("aim-style")?.remove();
      document.querySelectorAll(".aim-highlight-same").forEach((el) => el.classList.remove("aim-highlight-same"));

      ensureInlineStyle();
      if (!inlineTip) {
        inlineTip = document.createElement("div");
        inlineTip.id = "aim-inline-tip";
        document.body.appendChild(inlineTip);
      }
      inlineActive = true;
      document.addEventListener("mousemove", onInlineMove, true);
      document.addEventListener("mousedown", onInlineMouseDown, true);
      document.addEventListener("click", onInlineClick, true);
      document.addEventListener("keydown", onInlineKeydown, true);
    },

    cancelInlinePickMode() {
      if (!inlineActive) return;
      inlineActive = false;
      document.removeEventListener("mousemove", onInlineMove, true);
      document.removeEventListener("mousedown", onInlineMouseDown, true);
      document.removeEventListener("click", onInlineClick, true);
      document.removeEventListener("keydown", onInlineKeydown, true);
      clearInlineHover();
      window.dispatchEvent(new CustomEvent("injscan-inline-pick-ended", { detail: {} }));
    },

    isInlinePickActive() {
      return inlineActive;
    },
  };
})();

chrome.runtime.onMessage.addListener((message, _sender, sendResponse) => {
  if (message.type === "OPEN_SELECTOR_PICKER") {
    const mounted = ensurePickerMounted();
    sendResponse({ ok: mounted });
    return true;
  }
  return undefined;
});

(function setupPersistentSavedSelectorHighlight() {
  ensureGlobalHighlightStyle();
  let observer = null;
  let timer = null;

  const host = () => window.location.hostname;

  const refresh = async () => {
    const stored = await chrome.storage.local.get(["selectorByHost"]);
    const selector = stored.selectorByHost?.[host()] || "";
    applySavedSelectorHighlightGlobal(selector);
  };

  const restartObserver = () => {
    if (observer) observer.disconnect();
    observer = new MutationObserver(() => {
      if (document.getElementById("aim-panel")) return;
      if (timer) clearTimeout(timer);
      timer = setTimeout(() => {
        refresh().catch(() => {});
      }, 240);
    });
    observer.observe(document.body, { childList: true, subtree: true });
  };

  refresh().catch(() => {});
  restartObserver();

  chrome.storage.onChanged.addListener((changes, areaName) => {
    if (areaName !== "local") return;
    if (changes.selectorByHost) {
      refresh().catch(() => {});
    }
  });
})();
