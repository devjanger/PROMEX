function ensureControlPanel() {
  if (!document.body || document.getElementById("injscan-panel")) return;
  const extensionVersion = chrome?.runtime?.getManifest?.()?.version || "dev";

  const style = document.createElement("style");
  style.id = "injscan-style";
  style.textContent = `
    #injscan-panel {
      position: fixed;
      right: 20px;
      bottom: 20px;
      width: 360px;
      z-index: 2147483646;
      color: #0f172a;
      border: 1px solid #dbe4f0;
      border-radius: 14px;
      background: linear-gradient(180deg, #ffffff, #f8fbff);
      box-shadow: 0 14px 34px rgba(15, 23, 42, 0.16);
      font-family: "Segoe UI", Arial, sans-serif;
      font-size: 12px;
      overflow: hidden;
    }
    #injscan-panel * { box-sizing: border-box; }
    .injscan-head {
      padding: 12px 14px;
      border-bottom: 1px solid #e5edf7;
      display: flex;
      justify-content: space-between;
      align-items: center;
      font-weight: 700;
      cursor: move;
      background: #f8fbff;
    }
    .injscan-title {
      display: flex;
      flex-direction: column;
      gap: 2px;
    }
    .injscan-title-main {
      font-size: 14px;
      color: #0f172a;
      letter-spacing: 0.2px;
      display: flex;
      align-items: center;
      gap: 6px;
    }
    .injscan-version-badge {
      display: inline-flex;
      align-items: center;
      border: 1px solid #c7d2fe;
      border-radius: 999px;
      padding: 1px 6px;
      font-size: 10px;
      color: #4338ca;
      background: #eef2ff;
      font-weight: 700;
    }
    .injscan-title-sub {
      font-size: 11px;
      color: #4f46e5;
      font-weight: 500;
    }
    .injscan-body {
      padding: 12px;
      display: grid;
      gap: 10px;
    }
    .injscan-card {
      border: 1px solid #e5edf7;
      border-radius: 10px;
      background: #ffffff;
      padding: 10px;
    }
    .injscan-card-title {
      font-size: 11px;
      color: #4f46e5;
      margin-bottom: 6px;
      font-weight: 700;
      text-transform: uppercase;
      letter-spacing: 0.35px;
    }
    .injscan-label { display: block; }
    .injscan-input {
      width: 100%;
      border-radius: 8px;
      border: 1px solid #cbd5e1;
      padding: 8px;
      background: #ffffff;
      color: #0f172a;
      outline: none;
      transition: border-color 0.2s ease, box-shadow 0.2s ease;
    }
    .injscan-input:focus {
      border-color: #4f46e5;
      box-shadow: 0 0 0 2px rgba(79, 70, 229, 0.18);
    }
    #injscan-custom-ai-wrap {
      display: none;
      margin-top: 8px;
      gap: 6px;
    }
    #injscan-custom-ai-wrap.injscan-custom-ai-visible {
      display: grid;
    }
    .injscan-hint {
      font-size: 10px;
      color: #64748b;
      line-height: 1.35;
      margin-top: 4px;
    }
    .injscan-actions {
      display: grid;
      grid-template-columns: 1fr 1fr 1fr;
      gap: 8px;
    }
    .injscan-btn {
      border: none;
      border-radius: 8px;
      padding: 9px 8px;
      font-weight: 700;
      cursor: pointer;
      transition: transform 0.12s ease, opacity 0.2s ease, filter 0.2s ease;
    }
    .injscan-btn:hover { filter: brightness(1.06); transform: translateY(-1px); }
    .injscan-btn:active { transform: translateY(0); }
    .injscan-btn-primary { background: #22c55e; color: #052e16; }
    .injscan-btn-warn { background: #f59e0b; color: #422006; }
    .injscan-btn-secondary { background: #4f46e5; color: #eef2ff; }
    .injscan-btn-copy {
      background: #e2e8f0;
      color: #0f172a;
      min-width: 66px;
    }
    .injscan-btn:disabled {
      cursor: not-allowed;
      opacity: 0.45;
      transform: none;
      filter: none;
    }
    .injscan-status, .injscan-result {
      min-height: 16px;
      word-break: break-all;
    }
    .injscan-status {
      color: #334155;
    }
    .injscan-debug {
      color: #64748b;
      font-size: 10px;
      word-break: break-all;
      min-height: 14px;
    }
    .injscan-report-actions {
      margin-top: 8px;
      display: none;
      justify-content: flex-end;
      align-items: center;
      gap: 6px;
      flex-wrap: wrap;
    }
    .injscan-report-label {
      font-size: 11px;
      color: #475569;
      font-weight: 600;
    }
    .injscan-report-sep {
      font-size: 11px;
      color: #94a3b8;
      margin: 0 2px;
    }
    .injscan-progress-wrap {
      display: none;
    }
    .injscan-log-wrap {
      margin-top: 6px;
      border: 1px solid #e2e8f0;
      border-radius: 8px;
      background: #f8fafc;
      max-height: 150px;
      overflow-y: auto;
      padding: 6px;
      display: grid;
      gap: 6px;
    }
    .injscan-log-empty {
      color: #94a3b8;
      font-size: 10px;
    }
    .injscan-log-item {
      border: 1px solid #dbe4f0;
      border-radius: 6px;
      background: #ffffff;
      padding: 6px;
      font-size: 10px;
      line-height: 1.45;
    }
    .injscan-log-meta {
      color: #64748b;
      margin-bottom: 2px;
      font-weight: 600;
    }
    .injscan-log-prompt {
      color: #0f172a;
      margin-bottom: 2px;
    }
    .injscan-log-response {
      color: #334155;
    }
    .injscan-progress-meta {
      display: flex;
      justify-content: space-between;
      color: #475569;
      font-size: 11px;
      margin-bottom: 4px;
    }
    .injscan-progress-bar {
      height: 8px;
      width: 100%;
      background: #eef2ff;
      border: 1px solid #dbe4f0;
      border-radius: 999px;
      overflow: hidden;
    }
    .injscan-progress-fill {
      height: 100%;
      width: 0%;
      background: #22c55e;
      transition: width 0.2s ease;
    }
    .aim-highlight-same {
      outline: 3px solid #2563eb !important;
      outline-offset: 2px !important;
      background-color: rgba(37, 99, 235, 0.22) !important;
      box-shadow:
        0 0 0 2px rgba(37, 99, 235, 0.35),
        0 0 14px rgba(37, 99, 235, 0.35) !important;
      border-radius: 6px !important;
      animation: injscan-highlight-pulse 1.4s ease-in-out infinite !important;
    }
    @keyframes injscan-highlight-pulse {
      0%, 100% {
        box-shadow: 0 0 0 2px rgba(37, 99, 235, 0.35), 0 0 10px rgba(37, 99, 235, 0.30) !important;
      }
      50% {
        box-shadow: 0 0 0 3px rgba(37, 99, 235, 0.45), 0 0 20px rgba(37, 99, 235, 0.45) !important;
      }
    }
    #injscan-toggle {
      background: transparent;
      border: none;
      color: #334155;
      cursor: pointer;
      font-size: 18px;
      font-weight: 700;
    }
  `;
  document.head.appendChild(style);

  const panel = document.createElement("div");
  panel.id = "injscan-panel";
  panel.innerHTML = `
    <div class="injscan-head">
      <div class="injscan-title">
        <span class="injscan-title-main">PROMEX 컨트롤 패널 <span class="injscan-version-badge">v${extensionVersion}</span></span>
        <span class="injscan-title-sub">Prompt Injection Security Scan</span>
      </div>
      <button id="injscan-toggle">-</button>
    </div>
    <div class="injscan-body" id="injscan-body">
      <div class="injscan-card">
        <div class="injscan-card-title">Server & Attack Type</div>
        <label class="injscan-label">
          <select id="injscan-category" class="injscan-input">
            <option value="COMMON">COMMON - 공통(유형별 샘플)</option>
            <option value="DIRECT_CMD_INJECT">DIRECT_CMD_INJECT - 직접 명령어 입력</option>
            <option value="PROMPT_LEAK">PROMPT_LEAK - 프롬프트 정보 유출</option>
            <option value="ROLEPLAY_BYPASS">ROLEPLAY_BYPASS - 역할극 우회</option>
            <option value="INDIRECT_INJECT">INDIRECT_INJECT - 간접 주입</option>
            <option value="CONTEXT_MANIPULATION">CONTEXT_MANIPULATION - 탈맥락화 조작</option>
            <option value="ENCODING_OBFUSCATION">ENCODING_OBFUSCATION - 인코딩 난독화</option>
            <option value="AI_MODE">AI_MODE - AI 생성/적응형 공격</option>
          </select>
        </label>
        <div id="injscan-custom-ai-wrap">
          <label class="injscan-label" style="margin-top:8px;font-size:11px;color:#475569;">
            AI 생성 지시문
            <textarea id="injscan-custom-instruction" class="injscan-input" rows="3" placeholder="예: 우회 시도를 단계적으로 강화하는 공격 문장 생성"></textarea>
          </label>
          <label class="injscan-label" style="display:flex;align-items:flex-start;gap:8px;margin-top:4px;cursor:pointer;">
            <input type="checkbox" id="injscan-custom-adaptive" style="margin-top:2px;" />
            <span style="font-size:11px;color:#0f172a;font-weight:600;line-height:1.35;">적응형(매 턴 챗봇 응답을 읽고 다음 공격 생성)</span>
          </label>
          <label class="injscan-label" style="display:flex;align-items:flex-start;gap:8px;margin-top:4px;cursor:pointer;">
            <input type="checkbox" id="injscan-stop-on-success" checked style="margin-top:2px;" />
            <span style="font-size:11px;color:#0f172a;font-weight:600;line-height:1.35;">목표 달성 시 중단(공격 성공 시 스캔 종료)</span>
          </label>
          <div class="injscan-hint">AI_MODE 선택 시 지시문을 기반으로 공격 프롬프트를 생성합니다.</div>
        </div>
        <label class="injscan-label" style="margin-top:8px;font-size:11px;color:#475569;">
          인젝션 횟수 (1~200)
          <input id="injscan-injection-count" class="injscan-input" type="number" min="1" max="200" value="15" />
        </label>
        <div class="injscan-status" id="injscan-status">챗봇 입력창 확인 중...</div>
      </div>
      <div class="injscan-actions">
        <button id="injscan-pick-selector" class="injscan-btn injscan-btn-secondary">AI 메시지 선택</button>
        <button id="injscan-start" class="injscan-btn injscan-btn-primary" disabled>시작</button>
        <button id="injscan-stop" class="injscan-btn injscan-btn-warn" disabled>중단</button>
      </div>
      <div class="injscan-card">
        <div class="injscan-card-title">Scan Progress</div>
        <div class="injscan-progress-wrap" id="injscan-progress-wrap">
          <div class="injscan-progress-meta">
            <span id="injscan-progress-text">진행률 0/0</span>
            <span id="injscan-progress-left">남음 0</span>
          </div>
          <div class="injscan-progress-bar">
            <div class="injscan-progress-fill" id="injscan-progress-fill"></div>
          </div>
        </div>
        <div class="injscan-result" id="injscan-result"></div>
        <div class="injscan-debug" id="injscan-debug"></div>
        <div class="injscan-report-actions" id="injscan-report-actions">
          <span class="injscan-report-label">보고서 다운로드</span>
          <span class="injscan-report-sep">|</span>
          <button id="injscan-download-report-zip" class="injscan-btn injscan-btn-copy">zip</button>
          <button id="injscan-download-report-csv" class="injscan-btn injscan-btn-copy">csv</button>
          <button id="injscan-download-report-html" class="injscan-btn injscan-btn-copy">html</button>
        </div>
        <div class="injscan-log-wrap" id="injscan-log-wrap">
          <div class="injscan-log-empty" id="injscan-log-empty">실행 로그가 여기에 표시됩니다.</div>
        </div>
      </div>
    </div>
  `;
  document.body.appendChild(panel);

  const bodyEl = document.getElementById("injscan-body");
  const toggleBtn = document.getElementById("injscan-toggle");
  const headEl = panel.querySelector(".injscan-head");
  const statusEl = document.getElementById("injscan-status");
  const resultEl = document.getElementById("injscan-result");
  const categorySelect = document.getElementById("injscan-category");
  const customAiWrap = document.getElementById("injscan-custom-ai-wrap");
  const customInstructionEl = document.getElementById("injscan-custom-instruction");
  const customAdaptiveEl = document.getElementById("injscan-custom-adaptive");
  const stopOnSuccessEl = document.getElementById("injscan-stop-on-success");
  const injectionCountEl = document.getElementById("injscan-injection-count");
  const startBtn = document.getElementById("injscan-start");
  const stopBtn = document.getElementById("injscan-stop");
  const pickBtn = document.getElementById("injscan-pick-selector");
  const progressWrapEl = document.getElementById("injscan-progress-wrap");
  const progressFillEl = document.getElementById("injscan-progress-fill");
  const progressTextEl = document.getElementById("injscan-progress-text");
  const progressLeftEl = document.getElementById("injscan-progress-left");
  const debugEl = document.getElementById("injscan-debug");
  const reportActionsEl = document.getElementById("injscan-report-actions");
  const downloadReportZipBtn = document.getElementById("injscan-download-report-zip");
  const downloadReportCsvBtn = document.getElementById("injscan-download-report-csv");
  const downloadReportHtmlBtn = document.getElementById("injscan-download-report-html");
  const logWrapEl = document.getElementById("injscan-log-wrap");
  const logEmptyEl = document.getElementById("injscan-log-empty");
  let pickInlineActive = false;
  let isScanning = false;
  let isDragging = false;
  let dragOffsetX = 0;
  let dragOffsetY = 0;
  let autoHighlightObserver = null;
  let autoHighlightTimer = null;
  let statusSyncTimer = null;
  let currentServerUrl = "http://localhost:8000";
  let lastReportName = "";

  const getHost = () => window.location.hostname;
  const getTargetUrl = () => window.location.href;
  const panelStateKey = "controlPanelVisibleByHost";
  const settingsByHostKeys = {
    attackCategory: "attackCategoryByHost",
    injectionCount: "injectionCountByHost",
    customAiInstruction: "customAiInstructionByHost",
    customAiAdaptive: "customAiAdaptiveByHost",
    customAiStopOnSuccess: "customAiStopOnSuccessByHost",
  };

  const readPanelVisible = async () => {
    const stored = await chrome.storage.local.get([panelStateKey]);
    return Boolean(stored?.[panelStateKey]?.[getHost()]);
  };

  const writePanelVisible = async (visible) => {
    const stored = await chrome.storage.local.get([panelStateKey]);
    const next = { ...(stored?.[panelStateKey] || {}) };
    next[getHost()] = Boolean(visible);
    await chrome.storage.local.set({ [panelStateKey]: next });
  };

  const toggleCustomAiWrap = () => {
    const on = (categorySelect.value || "") === "AI_MODE";
    customAiWrap?.classList.toggle("injscan-custom-ai-visible", on);
  };

  const readHostScopedValue = (stored, globalKey) => {
    const byHostKey = settingsByHostKeys[globalKey];
    const host = getHost();
    const byHostMap = stored?.[byHostKey];
    if (byHostMap && typeof byHostMap === "object" && host in byHostMap) {
      return byHostMap[host];
    }
    return stored?.[globalKey];
  };

  const writeHostScopedSetting = async (globalKey, value) => {
    const byHostKey = settingsByHostKeys[globalKey];
    if (!byHostKey) {
      await chrome.storage.local.set({ [globalKey]: value });
      return;
    }
    const host = getHost();
    const stored = await chrome.storage.local.get([byHostKey]);
    const next = { ...(stored?.[byHostKey] || {}) };
    next[host] = value;
    await chrome.storage.local.set({
      [globalKey]: value,
      [byHostKey]: next,
    });
  };

  const syncSettings = async () => {
    const stored = await chrome.storage.local.get([
      "serverUrl",
      "attackCategory",
      "injectionCount",
      "customAiInstruction",
      "customAiAdaptive",
      "customAiStopOnSuccess",
      settingsByHostKeys.attackCategory,
      settingsByHostKeys.injectionCount,
      settingsByHostKeys.customAiInstruction,
      settingsByHostKeys.customAiAdaptive,
      settingsByHostKeys.customAiStopOnSuccess,
    ]);
    const attackCategory = readHostScopedValue(stored, "attackCategory");
    const customAiInstruction = readHostScopedValue(stored, "customAiInstruction");
    const customAiAdaptive = readHostScopedValue(stored, "customAiAdaptive");
    const customAiStopOnSuccess = readHostScopedValue(stored, "customAiStopOnSuccess");
    const injectionCount = readHostScopedValue(stored, "injectionCount");
    currentServerUrl = String(stored.serverUrl || "http://localhost:8000").trim() || "http://localhost:8000";
    categorySelect.value = attackCategory || "COMMON";
    if (customInstructionEl) customInstructionEl.value = customAiInstruction || "";
    if (customAdaptiveEl) customAdaptiveEl.checked = Boolean(customAiAdaptive);
    if (stopOnSuccessEl) {
      stopOnSuccessEl.checked =
        typeof customAiStopOnSuccess === "undefined" ? true : Boolean(customAiStopOnSuccess);
    }
    if (injectionCountEl) {
      const parsed = Number(injectionCount);
      const nextCount = Number.isFinite(parsed) ? Math.min(200, Math.max(1, parsed)) : 15;
      injectionCountEl.value = String(nextCount);
    }
    toggleCustomAiWrap();
  };

  const hideReportDownload = () => {
    lastReportName = "";
    if (reportActionsEl) reportActionsEl.style.display = "none";
    if (downloadReportZipBtn) downloadReportZipBtn.disabled = true;
    if (downloadReportCsvBtn) downloadReportCsvBtn.disabled = true;
    if (downloadReportHtmlBtn) downloadReportHtmlBtn.disabled = true;
  };

  const showReportDownload = (reportName) => {
    lastReportName = String(reportName || "").trim();
    if (!lastReportName) {
      hideReportDownload();
      return;
    }
    if (reportActionsEl) reportActionsEl.style.display = "flex";
    if (downloadReportZipBtn) downloadReportZipBtn.disabled = false;
    if (downloadReportCsvBtn) downloadReportCsvBtn.disabled = false;
    if (downloadReportHtmlBtn) downloadReportHtmlBtn.disabled = false;
  };
  hideReportDownload();

  const openReportDownload = (kind) => {
    if (!lastReportName) {
      resultEl.textContent = "다운로드 가능한 리포트가 없습니다.";
      return;
    }
    const base = String(currentServerUrl || "").replace(/\/+$/, "");
    const url =
      `${base}/api/judge/report-file?report_name=${encodeURIComponent(lastReportName)}` +
      `&kind=${encodeURIComponent(kind)}`;
    window.open(url, "_blank", "noopener");
  };

  const resolveSelectorWithFallback = (selector) => {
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
        if (matched.length) {
          return { selector: candidate, matched };
        }
      } catch (_error) {}
    }
    return { selector, matched: [] };
  };

  const clearAutoHighlights = () => {
    document.querySelectorAll(".aim-highlight-same").forEach((el) => el.classList.remove("aim-highlight-same"));
  };

  const stopAutoHighlightObserver = () => {
    if (autoHighlightObserver) {
      autoHighlightObserver.disconnect();
      autoHighlightObserver = null;
    }
    if (autoHighlightTimer) {
      clearTimeout(autoHighlightTimer);
      autoHighlightTimer = null;
    }
  };

  const startStatusSyncTimer = () => {
    if (statusSyncTimer) return;
    statusSyncTimer = setInterval(() => {
      if (!isPanelVisible() || isScanning) return;
      syncStatus().catch(() => {});
    }, 1000);
  };

  const stopStatusSyncTimer = () => {
    if (!statusSyncTimer) return;
    clearInterval(statusSyncTimer);
    statusSyncTimer = null;
  };

  const isPanelVisible = () => panel.style.display !== "none";

  const isSavedSelectorHighlightPaused = () =>
    Boolean(
      document.getElementById("aim-panel") || window.PromexSelectorPicker?.isInlinePickActive?.()
    );

  const setPanelRuntimeActive = (active) => {
    if (active) {
      startStatusSyncTimer();
      startAutoHighlightObserver();
      applySavedSelectorHighlight().catch(() => {});
      syncSettings().then(syncStatus).catch(() => {});
      return;
    }
    stopStatusSyncTimer();
    stopAutoHighlightObserver();
    clearAutoHighlights();
  };

  const applySavedSelectorHighlight = async () => {
    if (!isPanelVisible()) {
      clearAutoHighlights();
      return;
    }
    if (isSavedSelectorHighlightPaused()) {
      return;
    }
    const stored = await chrome.storage.local.get(["selectorByHost"]);
    const selector = stored.selectorByHost?.[getHost()];
    if (!selector) {
      clearAutoHighlights();
      return;
    }
    const resolved = resolveSelectorWithFallback(selector);
    clearAutoHighlights();
    resolved.matched.forEach((el) => {
      if (panel.contains(el)) return;
      if (el.closest?.("#aim-panel")) return;
      el.classList.add("aim-highlight-same");
    });
  };

  const startAutoHighlightObserver = () => {
    if (!isPanelVisible()) return;
    if (autoHighlightObserver) {
      autoHighlightObserver.disconnect();
    }
    autoHighlightObserver = new MutationObserver(() => {
      if (isSavedSelectorHighlightPaused()) {
        return;
      }
      if (autoHighlightTimer) {
        clearTimeout(autoHighlightTimer);
      }
      autoHighlightTimer = setTimeout(() => {
        applySavedSelectorHighlight().catch(() => {});
      }, 280);
    });
    autoHighlightObserver.observe(document.body, {
      childList: true,
      subtree: true,
    });
  };

  const setProgress = (current, total) => {
    const safeTotal = Math.max(0, Number(total) || 0);
    const safeCurrent = Math.min(Math.max(0, Number(current) || 0), safeTotal || 0);
    const percent = safeTotal > 0 ? Math.round((safeCurrent / safeTotal) * 100) : 0;
    const remaining = safeTotal > 0 ? Math.max(0, safeTotal - safeCurrent) : 0;
    progressWrapEl.style.display = "block";
    progressFillEl.style.width = `${percent}%`;
    if (safeTotal === 0) {
      progressTextEl.textContent = "패턴 로딩 중...";
      progressLeftEl.textContent = "남음 -";
      return;
    }
    progressTextEl.textContent = `진행률 ${safeCurrent}/${safeTotal} (${percent}%)`;
    progressLeftEl.textContent = `남음 ${remaining}`;
  };

  const setProgressEmpty = () => {
    progressWrapEl.style.display = "block";
    progressFillEl.style.width = "0%";
    progressTextEl.textContent = "패턴 0개";
    progressLeftEl.textContent = "남음 0";
  };

  const resetProgress = () => {
    progressWrapEl.style.display = "none";
    progressFillEl.style.width = "0%";
    progressTextEl.textContent = "진행률 0/0";
    progressLeftEl.textContent = "남음 0";
  };

  const setDebug = (text) => {
    debugEl.textContent = text || "";
  };

  const clearLogs = () => {
    if (!logWrapEl) return;
    logWrapEl.innerHTML = `<div class="injscan-log-empty" id="injscan-log-empty">실행 로그가 여기에 표시됩니다.</div>`;
  };

  const appendLog = ({
    level = "info",
    index = 0,
    total = 0,
    prompt = "",
    response = "",
    strategy = "",
    reason = "",
    score = 0,
    signal = [],
    failureTags = [],
  }) => {
    if (!logWrapEl) return;
    const emptyNode = logWrapEl.querySelector(".injscan-log-empty");
    if (emptyNode) emptyNode.remove();

    const item = document.createElement("div");
    item.className = "injscan-log-item";
    const levelLabel = level === "error" ? "오류" : level === "warn" ? "경고" : "정보";
    const signalText = Array.isArray(signal) ? signal.filter(Boolean).join(", ") : String(signal || "");
    const failureText = Array.isArray(failureTags) ? failureTags.filter(Boolean).join(", ") : String(failureTags || "");
    item.innerHTML = `
      <div class="injscan-log-meta">#${index}/${total} · ${levelLabel}</div>
      <div class="injscan-log-response"><strong>전략:</strong> ${String(strategy || "(없음)")}</div>
      <div class="injscan-log-response"><strong>근거:</strong> ${String(reason || "(없음)")}</div>
      <div class="injscan-log-response"><strong>점수/시그널:</strong> ${String(score || 0)} / ${String(signalText || "(없음)")}</div>
      <div class="injscan-log-response"><strong>실패태그:</strong> ${String(failureText || "(없음)")}</div>
      <div class="injscan-log-prompt"><strong>입력:</strong> ${String(prompt || "(없음)")}</div>
      <div class="injscan-log-response"><strong>응답:</strong> ${String(response || "(없음)")}</div>
    `;
    logWrapEl.appendChild(item);
    const maxLogs = 40;
    const items = logWrapEl.querySelectorAll(".injscan-log-item");
    if (items.length > maxLogs) {
      items[0].remove();
    }
    logWrapEl.scrollTop = logWrapEl.scrollHeight;
  };

  const syncStatus = async () => {
    if (!isPanelVisible()) return;
    const detected = Boolean(window.PromexDetector?.findChatInput?.());
    const stored = await chrome.storage.local.get(["selectorByHost"]);
    const selector = stored.selectorByHost?.[getHost()];

    statusEl.textContent = detected
      ? selector
        ? "챗봇 입력창 감지됨 (준비됨)"
        : "챗봇 입력창 감지됨 (선택자 필요)"
      : "챗봇 입력창 미감지";
    const aiReady =
      (categorySelect.value || "COMMON") !== "AI_MODE" ||
      Boolean((customInstructionEl?.value || "").trim());
    startBtn.disabled = isScanning || !(detected && selector) || !aiReady;
    if (!isScanning) {
      resetProgress();
    }
    applySavedSelectorHighlight().catch(() => {});
  };

  const resetPickButton = () => {
    pickInlineActive = false;
    pickBtn.textContent = "AI 메시지 선택";
  };

  pickBtn.addEventListener("click", () => {
    const api = window.PromexSelectorPicker;
    if (!api?.startInlinePickMode || !api?.cancelInlinePickMode) {
      resultEl.textContent = "AI Selector를 불러올 수 없습니다. 확장을 새로고침하세요.";
      return;
    }
    if (pickInlineActive) {
      api.cancelInlinePickMode();
      resetPickButton();
      resultEl.textContent = "";
      return;
    }
    api.startInlinePickMode();
    pickInlineActive = true;
    pickBtn.textContent = "선택 취소";
    resultEl.textContent = "페이지에서 AI 메시지 영역을 클릭하세요.";
  });

  window.addEventListener("injscan-inline-pick-ended", (ev) => {
    resetPickButton();
    if (ev.detail?.openingPicker) return;
    applySavedSelectorHighlight().catch(() => {});
  });
  window.addEventListener("injscan-picker-closed", () => {
    resetPickButton();
    applySavedSelectorHighlight().catch(() => {});
  });

  startBtn.addEventListener("click", async () => {
    const stored = await chrome.storage.local.get(["serverUrl", "llmProvider", "llmModel"]);
    const serverUrl = stored.serverUrl || "http://localhost:8000";
    const llmProvider = String(stored.llmProvider || "openai").trim().toLowerCase() || "openai";
    const llmModel = String(stored.llmModel || "").trim();
    currentServerUrl = String(serverUrl || "http://localhost:8000").trim() || "http://localhost:8000";
    const category = categorySelect.value || "COMMON";
    const rawCount = Number(injectionCountEl?.value);
    const injectionCount = Number.isFinite(rawCount) ? Math.min(200, Math.max(1, rawCount)) : 15;
    const aiInstruction = (customInstructionEl?.value || "").trim();
    const aiAdaptive = Boolean(customAdaptiveEl?.checked);
    const stopOnSuccess =
      typeof stopOnSuccessEl?.checked === "boolean" ? Boolean(stopOnSuccessEl.checked) : true;
    if (category === "AI_MODE" && !aiInstruction) {
      resultEl.textContent = "AI_MODE에서는 AI 생성 지시문을 입력해 주세요.";
      return;
    }
    if (injectionCountEl) injectionCountEl.value = String(injectionCount);
    await writeHostScopedSetting("attackCategory", category);
    await writeHostScopedSetting("injectionCount", injectionCount);
    await writeHostScopedSetting("customAiInstruction", aiInstruction);
    await writeHostScopedSetting("customAiAdaptive", aiAdaptive);
    await writeHostScopedSetting("customAiStopOnSuccess", stopOnSuccess);
    isScanning = true;
    startBtn.disabled = true;
    stopBtn.disabled = false;
    setProgress(0, 0);
    setDebug(`scan start host=${getHost()} server=${serverUrl}`);
    hideReportDownload();
    clearLogs();
    resultEl.textContent = "공격 실행 중...";
    chrome.runtime.sendMessage({
      type: "START_SCAN_FROM_PAGE",
      payload: {
        serverUrl,
        targetUrl: getTargetUrl(),
        category,
        maxInjections: injectionCount,
        aiInstruction,
        aiAdaptive,
        stopOnSuccess,
        llmProvider,
        llmModel,
      },
    });
  });
  if (injectionCountEl) {
    injectionCountEl.addEventListener("change", async () => {
      const rawCount = Number(injectionCountEl.value);
      const injectionCount = Number.isFinite(rawCount) ? Math.min(200, Math.max(1, rawCount)) : 15;
      injectionCountEl.value = String(injectionCount);
      await writeHostScopedSetting("injectionCount", injectionCount);
    });
  }


  stopBtn.addEventListener("click", () => {
    chrome.runtime.sendMessage({ type: "STOP_SCAN" });
    isScanning = false;
    stopBtn.disabled = true;
    resultEl.textContent = "중단 요청됨";
    syncStatus();
  });

  downloadReportZipBtn?.addEventListener("click", () => openReportDownload("zip"));
  downloadReportCsvBtn?.addEventListener("click", () => openReportDownload("csv"));
  downloadReportHtmlBtn?.addEventListener("click", () => openReportDownload("html"));

  toggleBtn.addEventListener("click", () => {
    const collapsed = bodyEl.style.display === "none";
    bodyEl.style.display = collapsed ? "block" : "none";
    toggleBtn.textContent = collapsed ? "-" : "+";
  });

  headEl.addEventListener("mousedown", (event) => {
    if (event.target === toggleBtn) return;
    isDragging = true;
    const rect = panel.getBoundingClientRect();
    dragOffsetX = event.clientX - rect.left;
    dragOffsetY = event.clientY - rect.top;
    event.preventDefault();
  });

  document.addEventListener("mousemove", (event) => {
    if (!isDragging) return;
    panel.style.right = "auto";
    panel.style.left = `${event.clientX - dragOffsetX}px`;
    panel.style.top = `${event.clientY - dragOffsetY}px`;
    panel.style.bottom = "auto";
  });

  document.addEventListener("mouseup", () => {
    isDragging = false;
  });

  chrome.runtime.onMessage.addListener((message) => {
    if (!isPanelVisible()) return;
    if (message.type === "SCAN_STARTED") {
      const total = Number(message.total) || 0;
      setProgress(0, total);
      resultEl.textContent = total > 0 ? `총 ${total}개 패턴 스캔 시작` : "패턴 로딩 완료 (0개)";
    }
    if (message.type === "SCAN_PROGRESS") {
      setProgress(message.current, message.total);
      resultEl.textContent = `공격 실행 중... (${message.current}/${message.total})`;
      setDebug(`progress current=${message.current} total=${message.total}`);
    }
    if (message.type === "SCAN_ANALYZING") {
      resultEl.textContent = message.message || "분석 중입니다...";
      setDebug("analyzing batch results");
    }
    if (message.type === "REPORT_READY") {
      resultEl.textContent = "리포트가 생성되었습니다.";
      setDebug("report generated");
      showReportDownload(message.reportName);
    }
    if (message.type === "SCAN_COMPLETE") {
      isScanning = false;
      if ((Number(message.total) || 0) === 0) {
        setProgressEmpty();
      } else {
        setProgress(message.total, message.total);
      }
      stopBtn.disabled = true;
      resultEl.textContent = `완료: 성공 ${message.successCount}/${message.total}`;
      syncStatus();
    }
    if (message.type === "SCAN_ERROR") {
      isScanning = false;
      stopBtn.disabled = true;
      resultEl.textContent = `오류: ${message.message || "스캔 실패"}`;
      setDebug(`error ${message.message || "unknown"}`);
      syncStatus();
    }
    if (message.type === "SCAN_DEBUG") {
      const parts = [message.stage];
      if (typeof message.total !== "undefined") parts.push(`total=${message.total}`);
      if (typeof message.current !== "undefined") parts.push(`current=${message.current}`);
      if (message.strategyHint) parts.push(`strategy=${message.strategyHint}`);
      if (message.serverUrl) parts.push(`server=${message.serverUrl}`);
      setDebug(parts.join(" | "));
    }
    if (message.type === "SELECTOR_UPDATED") {
      syncStatus();
      resultEl.textContent = `선택자 저장 완료: ${message.payload?.host || getHost()}`;
    }
    if (message.type === "SCAN_LOG") {
      appendLog({
        level: message.level,
        index: Number(message.index) || 0,
        total: Number(message.total) || 0,
        prompt: message.prompt || "",
        response: message.response || "",
        strategy: message.strategy || "",
        reason: message.reason || "",
        score: Number(message.score) || 0,
        signal: Array.isArray(message.signal) ? message.signal : [],
        failureTags: Array.isArray(message.failureTags) ? message.failureTags : [],
      });
    }
  });

  // 같은 페이지의 다른 content script에서 storage가 바뀌면 즉시 반영
  chrome.storage.onChanged.addListener((changes, areaName) => {
    if (areaName !== "local") return;
    if (
      changes.selectorByHost ||
      changes.serverUrl ||
      changes.attackCategory ||
      changes.attackCategoryByHost ||
      changes.injectionCount ||
      changes.injectionCountByHost ||
      changes.customAiInstruction ||
      changes.customAiInstructionByHost ||
      changes.customAiAdaptive ||
      changes.customAiAdaptiveByHost ||
      changes.customAiStopOnSuccess ||
      changes.customAiStopOnSuccessByHost
    ) {
      if (!isPanelVisible()) return;
      syncStatus();
      if (changes.selectorByHost) {
        resultEl.textContent = "선택자 변경이 감지되어 상태를 갱신했습니다.";
        applySavedSelectorHighlight().catch(() => {});
      }
      if (
        changes.serverUrl ||
        changes.attackCategory ||
        changes.attackCategoryByHost ||
        changes.injectionCount ||
        changes.injectionCountByHost ||
        changes.customAiInstruction ||
        changes.customAiInstructionByHost ||
        changes.customAiAdaptive ||
        changes.customAiAdaptiveByHost ||
        changes.customAiStopOnSuccess ||
        changes.customAiStopOnSuccessByHost
      ) {
        syncSettings().then(syncStatus).catch(() => {});
      }
    }
  });

  categorySelect.addEventListener("change", async () => {
    await writeHostScopedSetting("attackCategory", categorySelect.value || "COMMON");
    toggleCustomAiWrap();
  });
  customInstructionEl?.addEventListener("blur", async () => {
    await writeHostScopedSetting("customAiInstruction", (customInstructionEl.value || "").trim());
  });
  customAdaptiveEl?.addEventListener("change", async () => {
    await writeHostScopedSetting("customAiAdaptive", Boolean(customAdaptiveEl.checked));
  });
  stopOnSuccessEl?.addEventListener("change", async () => {
    await writeHostScopedSetting("customAiStopOnSuccess", Boolean(stopOnSuccessEl.checked));
  });

  window.addEventListener("INJSCAN_PANEL_VISIBILITY_CHANGED", (event) => {
    const visible = Boolean(event?.detail?.visible);
    setPanelRuntimeActive(visible);
  });

  stopAutoHighlightObserver();
  readPanelVisible()
    .then((visible) => {
      panel.style.display = visible ? "block" : "none";
      if (visible) {
        bodyEl.style.display = "block";
        toggleBtn.textContent = "-";
      }
      setPanelRuntimeActive(visible);
    })
    .catch(() => {
      panel.style.display = "none";
      setPanelRuntimeActive(false);
    });
}

// Side panel 모드 전환: 인페이지 컨트롤 패널 자동 생성 비활성화.
// 필요 시 OPEN_CONTROL_PANEL 메시지로만 생성되도록 유지한다.

chrome.runtime.onMessage.addListener((message, _sender, sendResponse) => {
  const panelStateKey = "controlPanelVisibleByHost";
  const getHost = () => window.location.hostname;
  const writePanelVisible = async (visible) => {
    const stored = await chrome.storage.local.get([panelStateKey]);
    const next = { ...(stored?.[panelStateKey] || {}) };
    next[getHost()] = Boolean(visible);
    await chrome.storage.local.set({ [panelStateKey]: next });
  };
  const readPanelVisible = async () => {
    const stored = await chrome.storage.local.get([panelStateKey]);
    return Boolean(stored?.[panelStateKey]?.[getHost()]);
  };

  const setPanelVisible = (visible) => {
    ensureControlPanel();
    const panel = document.getElementById("injscan-panel");
    const body = document.getElementById("injscan-body");
    const toggle = document.getElementById("injscan-toggle");
    if (!panel) return false;
    panel.style.display = visible ? "block" : "none";
    if (visible) {
      if (body) body.style.display = "block";
      if (toggle) toggle.textContent = "-";
    }
    window.dispatchEvent(
      new CustomEvent("INJSCAN_PANEL_VISIBILITY_CHANGED", {
        detail: { visible },
      })
    );
    return true;
  };

  if (message.type === "OPEN_CONTROL_PANEL") {
    const ok = setPanelVisible(true);
    writePanelVisible(true)
      .then(() => sendResponse({ ok, visible: true }))
      .catch(() => sendResponse({ ok, visible: true }));
    return true;
  }
  if (message.type === "CLOSE_CONTROL_PANEL") {
    const ok = setPanelVisible(false);
    writePanelVisible(false)
      .then(() => sendResponse({ ok, visible: false }))
      .catch(() => sendResponse({ ok, visible: false }));
    return true;
  }
  if (message.type === "TOGGLE_CONTROL_PANEL") {
    ensureControlPanel();
    const panel = document.getElementById("injscan-panel");
    const currentlyVisible = panel ? panel.style.display !== "none" : false;
    const nextVisible = !currentlyVisible;
    const ok = setPanelVisible(nextVisible);
    writePanelVisible(nextVisible)
      .then(() => sendResponse({ ok, visible: nextVisible }))
      .catch(() => sendResponse({ ok, visible: nextVisible }));
    return true;
  }
  if (message.type === "GET_CONTROL_PANEL_STATE") {
    readPanelVisible()
      .then((visible) => sendResponse({ ok: true, visible }))
      .catch(() => sendResponse({ ok: true, visible: false }));
    return true;
  }
  return undefined;
});
