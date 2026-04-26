const CHATBOT_SELECTORS = [
  "textarea",
  "input[type='text']",
  "[role='textbox']",
  "div[contenteditable='true']"
];

let lastFocusedChatInput = null;

function isExtensionUiNode(node) {
  if (!node || !(node instanceof Element)) return false;
  return Boolean(node.closest("#injscan-panel, #aim-panel"));
}

function isValidChatInput(node) {
  if (!node || !(node instanceof HTMLElement)) return false;
  if (isExtensionUiNode(node)) return false;
  if (node.hasAttribute("disabled") || node.getAttribute("aria-disabled") === "true") return false;
  const rect = node.getBoundingClientRect();
  if (rect.width <= 150 || rect.height <= 20) return false;
  return CHATBOT_SELECTORS.some((selector) => {
    try {
      return node.matches(selector);
    } catch (_error) {
      return false;
    }
  });
}

function findFromFocusChain() {
  let current = document.activeElement;
  let steps = 0;
  while (current && steps < 16) {
    if (isValidChatInput(current)) return current;
    current = current.parentElement;
    steps += 1;
  }
  return null;
}

function findChatInput() {
  const focused = findFromFocusChain();
  if (focused) {
    lastFocusedChatInput = focused;
    return focused;
  }
  if (isValidChatInput(lastFocusedChatInput)) {
    return lastFocusedChatInput;
  }

  for (const selector of CHATBOT_SELECTORS) {
    const candidates = document.querySelectorAll(selector);
    for (const node of candidates) {
      if (isValidChatInput(node)) {
        lastFocusedChatInput = node;
        return node;
      }
    }
  }
  return null;
}

document.addEventListener("focusin", (event) => {
  const target = event.target;
  if (isValidChatInput(target)) {
    lastFocusedChatInput = target;
  }
}, true);

chrome.runtime.onMessage.addListener((message, _sender, sendResponse) => {
  if (message.type === "DETECT_CHATBOT") {
    sendResponse({ detected: Boolean(findChatInput()) });
  }
});

window.PromexDetector = {
  findChatInput
};
