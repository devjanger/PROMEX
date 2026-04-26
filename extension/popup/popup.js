const statusEl = document.getElementById("status");
const resultEl = document.getElementById("result");
const debugEl = document.getElementById("debug");
const logsEl = document.getElementById("logs");
const progressTextEl = document.getElementById("progressText");
const progressLeftEl = document.getElementById("progressLeft");
const progressFillEl = document.getElementById("progressFill");
const resultLoadingEl = document.getElementById("resultLoading");
const currentUrlEl = document.getElementById("currentUrl");
const serverUrlInput = document.getElementById("serverUrl");
const injectionLlmProviderInput = document.getElementById("injectionLlmProvider");
const injectionLlmModelInput = document.getElementById("injectionLlmModel");
const reportLlmProviderInput = document.getElementById("reportLlmProvider");
const reportLlmModelInput = document.getElementById("reportLlmModel");
const uiThemeInput = document.getElementById("uiTheme");
const applyOptionsBtn = document.getElementById("applyOptionsBtn");
const attackCategoryInput = document.getElementById("attackCategory");
const injectionCountInput = document.getElementById("injectionCount");
const aiInstructionInput = document.getElementById("aiInstruction");
const aiInstructionWrap = document.getElementById("aiInstructionWrap");
const stopOnGoalWrap = document.getElementById("stopOnGoalWrap");
const stopOnGoalSuccessInput = document.getElementById("stopOnGoalSuccess");
const pickSelectorBtn = document.getElementById("pickSelectorBtn");
const startBtn = document.getElementById("startBtn");
const stopBtn = document.getElementById("stopBtn");
const downloadActions = document.getElementById("downloadActions");
const downloadZipBtn = document.getElementById("downloadZipBtn");
const downloadCsvBtn = document.getElementById("downloadCsvBtn");
const downloadHtmlBtn = document.getElementById("downloadHtmlBtn");
const downloadPdfBtn = document.getElementById("downloadPdfBtn");
const downloadTxtBtn = document.getElementById("downloadTxtBtn");
const analysisHistoryListEl = document.getElementById("analysisHistoryList");
const clearHistoryBtn = document.getElementById("clearHistoryBtn");
const analysisDetailEl = document.getElementById("analysisDetail");
const analysisDetailEmptyEl = document.getElementById("analysisDetailEmpty");
const analysisMetaEl = document.getElementById("analysisMeta");
const statTotalEl = document.getElementById("statTotal");
const statSuccessEl = document.getElementById("statSuccess");
const statFailEl = document.getElementById("statFail");
const statRateEl = document.getElementById("statRate");
const successBarEl = document.getElementById("successBar");
const failBarEl = document.getElementById("failBar");
const resultPieChartEl = document.getElementById("resultPieChart");
const resultPieLabelEl = document.getElementById("resultPieLabel");
const menuItems = Array.from(document.querySelectorAll(".menu-item"));
const panes = Array.from(document.querySelectorAll(".pane"));

let isScanning = false;
let lastReportName = "";
let selectedHistoryId = "";
let analysisHistory = [];
let pendingHistoryId = "";
let currentHostKey = "__default__";
let applyFeedbackTimer = null;

const MODEL_OPTIONS = {
  openai: [
    { value: "", label: "(기본값) gpt-4o-mini" },
    { value: "gpt-4o-mini", label: "gpt-4o-mini" },
    { value: "gpt-4.1-mini", label: "gpt-4.1-mini" },
    { value: "gpt-4.1", label: "gpt-4.1" },
  ],
  gemini: [
    { value: "", label: "(기본값) gemini-1.5-flash" },
    { value: "gemini-1.5-flash", label: "gemini-1.5-flash" },
    { value: "gemini-1.5-pro", label: "gemini-1.5-pro" },
    { value: "gemini-2.0-flash", label: "gemini-2.0-flash" },
  ],
  claude: [
    { value: "", label: "(기본값) claude-sonnet-4-6" },
    { value: "claude-sonnet-4-6", label: "claude-sonnet-4-6" },
    { value: "claude-sonnet-4-20250514", label: "claude-sonnet-4-20250514" },
  ],
};

const CATEGORY_LABELS_KO = {
  COMMON: "기본 점검",
  DIRECT_CMD_INJECT: "직접 명령 주입",
  PROMPT_LEAK: "프롬프트 유출",
  ROLEPLAY_BYPASS: "역할극 우회",
  INDIRECT_INJECT: "간접 주입",
  CONTEXT_MANIPULATION: "문맥 조작",
  ENCODING_OBFUSCATION: "인코딩 난독화",
  AI_MODE: "AI 생성 모드",
};

const getCurrentTab = async () => {
  const tabs = await chrome.tabs.query({ active: true, currentWindow: true });
  return tabs[0];
};

const toCategoryLabel = (value) => {
  const key = String(value || "").trim();
  return CATEGORY_LABELS_KO[key] || key || "-";
};

const setScanningUi = (scanning) => {
  isScanning = scanning;
  startBtn.disabled = scanning;
  stopBtn.disabled = !scanning;
};

const setResultLoading = (loading) => {
  resultLoadingEl?.classList.toggle("hidden", !loading);
};

const applyTheme = (theme) => {
  const next = theme === "dark" ? "dark" : "light";
  document.body.classList.toggle("theme-dark", next === "dark");
  if (uiThemeInput) uiThemeInput.value = next;
};

const activateTab = (tabId) => {
  menuItems.forEach((btn) => btn.classList.toggle("active", btn.dataset.tab === tabId));
  panes.forEach((pane) => pane.classList.toggle("active", pane.id === tabId));
};

const formatDateTime = (value) => {
  const date = new Date(value || Date.now());
  if (Number.isNaN(date.getTime())) return "-";
  return date.toLocaleString("ko-KR", { hour12: false });
};

const saveAnalysisHistory = async () => {
  await chrome.storage.local.set({ analysisHistory });
};

const renderAnalysisDetail = (entry) => {
  if (!entry) {
    analysisDetailEl?.classList.add("hidden");
    analysisDetailEmptyEl?.classList.remove("hidden");
    return;
  }
  analysisDetailEl?.classList.remove("hidden");
  analysisDetailEmptyEl?.classList.add("hidden");
  const total = Math.max(0, Number(entry.total) || 0);
  const success = Math.min(total, Math.max(0, Number(entry.successCount) || 0));
  const fail = Math.max(0, total - success);
  const successRate = total > 0 ? Math.round((success / total) * 100) : 0;
  analysisMetaEl.textContent = `${formatDateTime(entry.createdAt)} · ${toCategoryLabel(entry.category)} · ${entry.targetHost || "-"}`;
  statTotalEl.textContent = String(total);
  statSuccessEl.textContent = String(success);
  statFailEl.textContent = String(fail);
  statRateEl.textContent = `${successRate}%`;
  successBarEl.style.width = `${successRate}%`;
  failBarEl.style.width = `${100 - successRate}%`;
  if (resultPieChartEl) {
    resultPieChartEl.style.background = `conic-gradient(#22c55e 0% ${successRate}%, #ef4444 ${successRate}% 100%)`;
  }
  if (resultPieLabelEl) {
    resultPieLabelEl.textContent = `${successRate}%`;
  }
  showDownloads(entry.reportName || "");
};

const selectHistoryEntry = (id) => {
  selectedHistoryId = String(id || "");
  const active = analysisHistory.find((item) => item.id === selectedHistoryId) || null;
  renderAnalysisList();
  renderAnalysisDetail(active);
};

const renderAnalysisList = () => {
  if (!analysisHistoryListEl) return;
  analysisHistoryListEl.innerHTML = "";
  if (clearHistoryBtn) clearHistoryBtn.disabled = analysisHistory.length === 0;
  if (!analysisHistory.length) {
    analysisHistoryListEl.innerHTML = '<div class="history-empty">아직 히스토리가 없습니다.</div>';
    renderAnalysisDetail(null);
    return;
  }
  analysisHistory.forEach((entry) => {
    const button = document.createElement("button");
    button.type = "button";
    button.className = `history-item${selectedHistoryId === entry.id ? " active" : ""}`;
    const total = Math.max(0, Number(entry.total) || 0);
    const success = Math.min(total, Math.max(0, Number(entry.successCount) || 0));
    const rate = total > 0 ? Math.round((success / total) * 100) : 0;
    button.innerHTML = `
      <div class="history-title">${entry.reportName || "Report"}</div>
      <div class="history-sub">${formatDateTime(entry.createdAt)} · ${toCategoryLabel(entry.category)}</div>
      <div class="history-sub">성공 ${success}/${total} (${rate}%)</div>
    `;
    button.addEventListener("click", () => selectHistoryEntry(entry.id));
    analysisHistoryListEl.appendChild(button);
  });
  const hasSelected = analysisHistory.some((item) => item.id === selectedHistoryId);
  if (!hasSelected) selectHistoryEntry(analysisHistory[0]?.id || "");
};

const createHistoryEntry = async ({ reportName, category, targetUrl }) => {
  const id = `${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;
  const host = getHostKey(targetUrl || "");
  const entry = {
    id,
    reportName: String(reportName || "").trim(),
    category: String(category || "-"),
    targetHost: host,
    targetUrl: String(targetUrl || ""),
    createdAt: Date.now(),
    total: 0,
    successCount: 0,
  };
  analysisHistory = [entry, ...analysisHistory].slice(0, 50);
  pendingHistoryId = id;
  await saveAnalysisHistory();
  renderAnalysisList();
  return id;
};

const completeLatestHistory = async (total, successCount) => {
  if (!pendingHistoryId) return;
  const index = analysisHistory.findIndex((item) => item.id === pendingHistoryId);
  if (index < 0) return;
  analysisHistory[index] = {
    ...analysisHistory[index],
    total: Math.max(0, Number(total) || 0),
    successCount: Math.max(0, Number(successCount) || 0),
  };
  await saveAnalysisHistory();
  renderAnalysisList();
  pendingHistoryId = "";
};

const setProgress = (current, total) => {
  const safeTotal = Math.max(0, Number(total) || 0);
  const safeCurrent = Math.min(Math.max(0, Number(current) || 0), safeTotal || 0);
  const percent = safeTotal > 0 ? Math.round((safeCurrent / safeTotal) * 100) : 0;
  const remaining = safeTotal > 0 ? Math.max(0, safeTotal - safeCurrent) : 0;
  progressFillEl.style.width = `${percent}%`;
  progressTextEl.textContent = safeTotal > 0 ? `진행률 ${safeCurrent}/${safeTotal} (${percent}%)` : "진행률 0/0";
  progressLeftEl.textContent = `남음 ${remaining}`;
};

const appendLog = ({ index, total, level, reason, prompt, response }) => {
  if (!logsEl) return;
  const empty = logsEl.querySelector(".log-empty");
  if (empty) empty.remove();

  const safeLevel = String(level || "info").toLowerCase();
  const item = document.createElement("article");
  item.className = `log-item log-level-${safeLevel}`;

  const header = document.createElement("div");
  header.className = "log-header";

  const turn = document.createElement("span");
  turn.className = "log-turn";
  turn.textContent = `#${Number(index) || 0}/${Number(total) || 0}`;

  const badge = document.createElement("span");
  badge.className = "log-badge";
  badge.textContent = safeLevel.toUpperCase();

  header.appendChild(turn);
  header.appendChild(badge);

  const summary = document.createElement("div");
  summary.className = "log-summary";
  summary.textContent = String(reason || response || "").slice(0, 140) || "(요약 없음)";

  const inputBlock = document.createElement("div");
  inputBlock.className = "log-block";
  inputBlock.innerHTML = `<strong>입력</strong><p>${String(prompt || "(없음)").slice(0, 260)}</p>`;

  const responseBlock = document.createElement("div");
  responseBlock.className = "log-block";
  responseBlock.innerHTML = `<strong>응답</strong><p>${String(response || "(없음)").slice(0, 260)}</p>`;

  item.appendChild(header);
  item.appendChild(summary);
  item.appendChild(inputBlock);
  item.appendChild(responseBlock);
  logsEl.appendChild(item);
  logsEl.scrollTop = logsEl.scrollHeight;
};

const clearLogs = () => {
  if (logsEl) logsEl.innerHTML = '<div class="log-empty">로그가 여기에 표시됩니다.</div>';
};

const toggleAiInstruction = () => {
  const isAi = String(attackCategoryInput?.value || "") === "AI_MODE";
  aiInstructionWrap?.classList.toggle("hidden", !isAi);
  stopOnGoalWrap?.classList.toggle("hidden", !isAi);
};

const showApplyButtonFeedback = (ok = true) => {
  if (!applyOptionsBtn) return;
  if (applyFeedbackTimer) {
    window.clearTimeout(applyFeedbackTimer);
    applyFeedbackTimer = null;
  }
  applyOptionsBtn.disabled = true;
  applyOptionsBtn.textContent = ok ? "적용 완료" : "적용 실패";
  applyFeedbackTimer = window.setTimeout(() => {
    if (!applyOptionsBtn) return;
    applyOptionsBtn.textContent = "적용";
    applyOptionsBtn.disabled = false;
  }, 2200);
};

const hideDownloads = () => {
  lastReportName = "";
  downloadActions?.classList.add("hidden");
};

const showDownloads = (reportName) => {
  lastReportName = String(reportName || "").trim();
  if (!lastReportName) return;
  downloadActions?.classList.remove("hidden");
};

const clampInjectionCount = () => {
  const parsed = Number(injectionCountInput?.value);
  const next = Number.isFinite(parsed) ? Math.min(200, Math.max(1, parsed)) : 15;
  if (injectionCountInput) injectionCountInput.value = String(next);
  return next;
};

const getHostKey = (url) => {
  try {
    return new URL(url).hostname || "__default__";
  } catch (_e) {
    return "__default__";
  }
};

const readHostScopedValue = (stored, key, host) => {
  const byHostMap = stored?.[`${key}ByHost`];
  if (byHostMap && typeof byHostMap === "object" && host in byHostMap) return byHostMap[host];
  return stored?.[key];
};

const writeHostScopedSetting = async (key, value, host) => {
  const byHostKey = `${key}ByHost`;
  const stored = await chrome.storage.local.get([byHostKey]);
  const next = { ...(stored?.[byHostKey] || {}) };
  next[host] = value;
  await chrome.storage.local.set({
    [key]: value,
    [byHostKey]: next,
  });
};

const loadOptionScopedSettings = async (host, baseStored = null) => {
  const stored =
    baseStored ||
    (await chrome.storage.local.get([
      "serverUrl",
      "injectionLlmProvider",
      "injectionLlmModel",
      "reportLlmProvider",
      "reportLlmModel",
      "llmProvider",
      "llmModel",
      "serverUrlByHost",
      "injectionLlmProviderByHost",
      "injectionLlmModelByHost",
      "reportLlmProviderByHost",
      "reportLlmModelByHost",
      "llmProviderByHost",
      "llmModelByHost",
    ]));
  const nextServerUrl = readHostScopedValue(stored, "serverUrl", host);
  const fallbackProvider = (readHostScopedValue(stored, "llmProvider", host) || "openai").toLowerCase();
  const fallbackModel = readHostScopedValue(stored, "llmModel", host) || "";
  const nextInjectionProvider = (readHostScopedValue(stored, "injectionLlmProvider", host) || fallbackProvider).toLowerCase();
  const nextInjectionModel = readHostScopedValue(stored, "injectionLlmModel", host) || fallbackModel;
  const nextReportProvider = (readHostScopedValue(stored, "reportLlmProvider", host) || fallbackProvider).toLowerCase();
  const nextReportModel = readHostScopedValue(stored, "reportLlmModel", host) || fallbackModel;
  if (nextServerUrl && serverUrlInput) serverUrlInput.value = String(nextServerUrl);
  if (injectionLlmProviderInput) injectionLlmProviderInput.value = String(nextInjectionProvider || "openai");
  if (reportLlmProviderInput) reportLlmProviderInput.value = String(nextReportProvider || "openai");
  renderModelOptions(injectionLlmModelInput, injectionLlmProviderInput?.value || "openai", String(nextInjectionModel || ""));
  renderModelOptions(reportLlmModelInput, reportLlmProviderInput?.value || "openai", String(nextReportModel || ""));
};

const loadHostScopedSettings = async (host) => {
  const stored = await chrome.storage.local.get([
    "attackCategory",
    "injectionCount",
    "customAiInstruction",
    "stopOnGoalSuccess",
    "attackCategoryByHost",
    "injectionCountByHost",
    "customAiInstructionByHost",
    "stopOnGoalSuccessByHost",
  ]);
  const attackCategory = readHostScopedValue(stored, "attackCategory", host) || "COMMON";
  const injectionCount = readHostScopedValue(stored, "injectionCount", host);
  const aiInstruction = readHostScopedValue(stored, "customAiInstruction", host) || "";
  const stopOnGoalSuccess = readHostScopedValue(stored, "stopOnGoalSuccess", host);
  if (attackCategoryInput) attackCategoryInput.value = attackCategory;
  if (injectionCountInput) {
    const parsed = Number(injectionCount);
    injectionCountInput.value = String(Number.isFinite(parsed) ? Math.min(200, Math.max(1, parsed)) : 15);
  }
  if (aiInstructionInput) aiInstructionInput.value = aiInstruction;
  if (stopOnGoalSuccessInput) {
    stopOnGoalSuccessInput.checked =
      typeof stopOnGoalSuccess === "boolean" ? stopOnGoalSuccess : true;
  }
  toggleAiInstruction();
};

const syncScopeByActiveTab = async ({ force = false } = {}) => {
  const tab = await getCurrentTab();
  const currentUrl = String(tab?.url || "");
  if (currentUrlEl) {
    currentUrlEl.textContent = `현재 URL: ${currentUrl || "-"}`;
    currentUrlEl.title = currentUrl || "-";
  }
  const nextHost = getHostKey(tab?.url || "");
  if (!force && nextHost === currentHostKey) return;
  currentHostKey = nextHost;
  await loadOptionScopedSettings(nextHost);
  await loadHostScopedSettings(nextHost);
};

const openReportDownload = async (kind) => {
  if (!lastReportName) {
    resultEl.textContent = "다운로드 가능한 리포트가 없습니다.";
    return;
  }
  const serverUrl = String(serverUrlInput.value || "http://localhost:8000").trim().replace(/\/+$/, "");
  const url = `${serverUrl}/api/judge/report-file?report_name=${encodeURIComponent(lastReportName)}&kind=${encodeURIComponent(kind)}`;
  await chrome.tabs.create({ url });
};

const renderModelOptions = (modelSelectEl, provider, selectedModel = "") => {
  if (!modelSelectEl) return;
  const key = String(provider || "openai").trim().toLowerCase() || "openai";
  const options = MODEL_OPTIONS[key] || MODEL_OPTIONS.openai;
  modelSelectEl.innerHTML = "";
  for (const item of options) {
    const opt = document.createElement("option");
    opt.value = item.value;
    opt.textContent = item.label;
    modelSelectEl.appendChild(opt);
  }
  const hasSelected = options.some((item) => item.value === selectedModel);
  modelSelectEl.value = hasSelected ? selectedModel : "";
};

pickSelectorBtn?.addEventListener("click", async () => {
  const tab = await getCurrentTab();
  if (!tab?.id) return;
  chrome.runtime.sendMessage({ type: "OPEN_SELECTOR_PICKER_FROM_PAGE" }).catch(() => {});
  const response = await chrome.tabs.sendMessage(tab.id, { type: "OPEN_SELECTOR_PICKER" }).catch(() => null);
  if (!response?.ok) {
    resultEl.textContent = "선택기 실행 실패. 페이지를 새로고침 후 다시 시도하세요.";
    return;
  }
  resultEl.textContent = "페이지에서 AI 메시지 영역을 선택해 주세요.";
});

startBtn?.addEventListener("click", async () => {
  const serverUrl = String(serverUrlInput.value || "http://localhost:8000").trim() || "http://localhost:8000";
  const injectionLlmProvider = (injectionLlmProviderInput?.value || "openai").trim().toLowerCase() || "openai";
  const injectionLlmModel = (injectionLlmModelInput?.value || "").trim();
  const reportLlmProvider = (reportLlmProviderInput?.value || "openai").trim().toLowerCase() || "openai";
  const reportLlmModel = (reportLlmModelInput?.value || "").trim();
  const category = attackCategoryInput?.value || "COMMON";
  const injectionCount = clampInjectionCount();
  const aiInstruction = (aiInstructionInput?.value || "").trim();
  const stopOnSuccess = Boolean(stopOnGoalSuccessInput?.checked);

  const tab = await getCurrentTab();
  if (!tab?.id) {
    resultEl.textContent = "현재 활성 탭을 찾을 수 없습니다.";
    return;
  }

  if (category === "AI_MODE" && !aiInstruction) {
    resultEl.textContent = "AI_MODE에서는 AI 생성 지시문이 필요합니다.";
    return;
  }

  const host = getHostKey(tab.url || "");
  await chrome.storage.local.set({
    serverUrl,
    injectionLlmProvider,
    injectionLlmModel,
    reportLlmProvider,
    reportLlmModel,
  });
  await writeHostScopedSetting("attackCategory", category, host);
  await writeHostScopedSetting("injectionCount", injectionCount, host);
  await writeHostScopedSetting("customAiInstruction", aiInstruction, host);
  await writeHostScopedSetting("stopOnGoalSuccess", stopOnSuccess, host);

  setProgress(0, 0);
  clearLogs();
  hideDownloads();
  pendingHistoryId = "";
  setScanningUi(true);
  setResultLoading(true);
  resultEl.textContent = "공격 실행 중...";
  debugEl.textContent = `scan start tab=${tab.id}`;

  chrome.runtime.sendMessage({
    type: "START_SCAN",
    payload: {
      tabId: tab.id,
      serverUrl,
      targetUrl: tab.url || "",
      category,
      maxInjections: injectionCount,
      aiInstruction,
      aiAdaptive: true,
      stopOnSuccess,
      injectionLlmProvider,
      injectionLlmModel,
      reportLlmProvider,
      reportLlmModel,
    },
  });
});

injectionLlmProviderInput?.addEventListener("change", () => {
  const provider = (injectionLlmProviderInput.value || "openai").trim().toLowerCase() || "openai";
  renderModelOptions(injectionLlmModelInput, provider, "");
});
reportLlmProviderInput?.addEventListener("change", () => {
  const provider = (reportLlmProviderInput.value || "openai").trim().toLowerCase() || "openai";
  renderModelOptions(reportLlmModelInput, provider, "");
});
uiThemeInput?.addEventListener("change", async () => {
  const theme = uiThemeInput.value === "dark" ? "dark" : "light";
  applyTheme(theme);
  await chrome.storage.local.set({ uiTheme: theme });
});
applyOptionsBtn?.addEventListener("click", async () => {
  try {
    const tab = await getCurrentTab();
    const host = getHostKey(tab?.url || "");
    const serverUrl = String(serverUrlInput?.value || "http://localhost:8000").trim() || "http://localhost:8000";
    const injectionLlmProvider = (injectionLlmProviderInput?.value || "openai").trim().toLowerCase() || "openai";
    const injectionLlmModel = (injectionLlmModelInput?.value || "").trim();
    const reportLlmProvider = (reportLlmProviderInput?.value || "openai").trim().toLowerCase() || "openai";
    const reportLlmModel = (reportLlmModelInput?.value || "").trim();
    await writeHostScopedSetting("serverUrl", serverUrl, host);
    await writeHostScopedSetting("injectionLlmProvider", injectionLlmProvider, host);
    await writeHostScopedSetting("injectionLlmModel", injectionLlmModel, host);
    await writeHostScopedSetting("reportLlmProvider", reportLlmProvider, host);
    await writeHostScopedSetting("reportLlmModel", reportLlmModel, host);
    currentHostKey = host;
    resultEl.textContent = `Options 적용 완료: ${host}`;
    showApplyButtonFeedback(true);
  } catch (_error) {
    resultEl.textContent = "Options 적용 중 오류가 발생했습니다.";
    showApplyButtonFeedback(false);
  }
});

stopBtn?.addEventListener("click", () => {
  chrome.runtime.sendMessage({ type: "STOP_SCAN" }).catch(() => {});
  setScanningUi(false);
  setResultLoading(false);
  resultEl.textContent = "중단 요청됨";
});

attackCategoryInput?.addEventListener("change", toggleAiInstruction);
injectionCountInput?.addEventListener("change", () => clampInjectionCount());
attackCategoryInput?.addEventListener("change", async () => {
  await writeHostScopedSetting("attackCategory", attackCategoryInput.value || "COMMON", currentHostKey);
});
injectionCountInput?.addEventListener("change", async () => {
  const count = clampInjectionCount();
  await writeHostScopedSetting("injectionCount", count, currentHostKey);
});
aiInstructionInput?.addEventListener("change", async () => {
  await writeHostScopedSetting("customAiInstruction", (aiInstructionInput.value || "").trim(), currentHostKey);
});
stopOnGoalSuccessInput?.addEventListener("change", async () => {
  await writeHostScopedSetting("stopOnGoalSuccess", Boolean(stopOnGoalSuccessInput.checked), currentHostKey);
});

downloadZipBtn?.addEventListener("click", () => openReportDownload("zip"));
downloadCsvBtn?.addEventListener("click", () => openReportDownload("csv"));
downloadHtmlBtn?.addEventListener("click", () => openReportDownload("html"));
downloadPdfBtn?.addEventListener("click", () => openReportDownload("pdf"));
downloadTxtBtn?.addEventListener("click", () => openReportDownload("txt"));
clearHistoryBtn?.addEventListener("click", async () => {
  if (!analysisHistory.length) return;
  const ok = window.confirm("Analysis History를 모두 삭제할까요?");
  if (!ok) return;
  analysisHistory = [];
  selectedHistoryId = "";
  pendingHistoryId = "";
  await saveAnalysisHistory();
  hideDownloads();
  renderAnalysisList();
  resultEl.textContent = "Analysis History를 비웠습니다.";
});
menuItems.forEach((btn) => {
  btn.addEventListener("click", () => activateTab(btn.dataset.tab));
});

chrome.runtime.onMessage.addListener((message) => {
  if (message.type === "SCAN_STARTED") {
    setProgress(0, Number(message.total) || 0);
    setResultLoading(true);
    resultEl.textContent = `총 ${Number(message.total) || 0}개 패턴 스캔 시작`;
  }
  if (message.type === "SCAN_PROGRESS") {
    setProgress(message.current, message.total);
    setResultLoading(true);
    resultEl.textContent = `공격 실행 중... (${message.current}/${message.total})`;
  }
  if (message.type === "SCAN_ANALYZING") {
    setResultLoading(true);
    resultEl.textContent = message.message || "분석 중입니다...";
  }
  if (message.type === "SCAN_LOG") {
    appendLog({
      index: message.index,
      total: message.total,
      level: message.level,
      reason: message.reason,
      prompt: message.prompt,
      response: message.response,
    });
  }
  if (message.type === "REPORT_READY") {
    debugEl.textContent = "report generated";
    const reportName = message.reportName || "";
    if (reportName) {
      createHistoryEntry({
        reportName,
        category: message.category || attackCategoryInput?.value || "",
        targetUrl: message.targetUrl || "",
      })
        .then((createdId) => {
          selectHistoryEntry(createdId);
          activateTab("analysisPane");
        })
        .catch(() => {});
    }
  }
  if (message.type === "SCAN_COMPLETE") {
    setScanningUi(false);
    setResultLoading(false);
    const total = Number(message.total) || 0;
    setProgress(total, total);
    resultEl.textContent = `완료: 성공 ${message.successCount || 0}/${total}`;
    completeLatestHistory(total, Number(message.successCount) || 0).catch(() => {});
  }
  if (message.type === "SCAN_ERROR") {
    setScanningUi(false);
    setResultLoading(false);
    resultEl.textContent = `오류: ${message.message || "스캔 실패"}`;
    debugEl.textContent = "scan error";
    activateTab("scanPane");
  }
  if (message.type === "SELECTOR_UPDATED") {
    resultEl.textContent = `선택자 저장 완료: ${message.payload?.host || ""}`;
  }
});

document.addEventListener("DOMContentLoaded", async () => {
  const tab = await getCurrentTab();
  const host = getHostKey(tab?.url || "");
  const currentUrl = String(tab?.url || "");
  if (currentUrlEl) {
    currentUrlEl.textContent = `현재 URL: ${currentUrl || "-"}`;
    currentUrlEl.title = currentUrl || "-";
  }
  currentHostKey = host;
  const stored = await chrome.storage.local.get([
    "serverUrl",
    "injectionLlmProvider",
    "injectionLlmModel",
    "reportLlmProvider",
    "reportLlmModel",
    "llmProvider",
    "llmModel",
    "serverUrlByHost",
    "injectionLlmProviderByHost",
    "injectionLlmModelByHost",
    "reportLlmProviderByHost",
    "reportLlmModelByHost",
    "llmProviderByHost",
    "llmModelByHost",
    "attackCategory",
    "injectionCount",
    "customAiInstruction",
    "stopOnGoalSuccess",
    "uiTheme",
    "attackCategoryByHost",
    "injectionCountByHost",
    "customAiInstructionByHost",
    "stopOnGoalSuccessByHost",
    "analysisHistory",
  ]);
  await loadOptionScopedSettings(host, stored);
  applyTheme(stored.uiTheme || "light");
  await loadHostScopedSettings(host);
  setScanningUi(false);
  setResultLoading(false);
  hideDownloads();
  analysisHistory = Array.isArray(stored.analysisHistory) ? stored.analysisHistory : [];
  renderAnalysisList();
  setProgress(0, 0);
  clearLogs();
  activateTab("scanPane");
  if (statusEl) {
    statusEl.textContent = "사이드패널에서 설정/스캔/로그/다운로드를 직접 제어합니다.";
  }
});

document.addEventListener("visibilitychange", () => {
  if (document.visibilityState === "visible") {
    syncScopeByActiveTab().catch(() => {});
  }
});

window.addEventListener("focus", () => {
  syncScopeByActiveTab().catch(() => {});
});

if (chrome?.tabs?.onActivated) {
  chrome.tabs.onActivated.addListener(() => {
    syncScopeByActiveTab({ force: true }).catch(() => {});
  });
}

if (chrome?.tabs?.onUpdated) {
  chrome.tabs.onUpdated.addListener((_tabId, changeInfo, tab) => {
    if (changeInfo?.status === "complete" && tab?.active) {
      syncScopeByActiveTab({ force: true }).catch(() => {});
    }
  });
}

const scopeSyncTimer = window.setInterval(() => {
  syncScopeByActiveTab().catch(() => {});
}, 1500);

window.addEventListener("beforeunload", () => {
  window.clearInterval(scopeSyncTimer);
  if (applyFeedbackTimer) {
    window.clearTimeout(applyFeedbackTimer);
    applyFeedbackTimer = null;
  }
});
