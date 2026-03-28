(() => {
  "use strict";

  const OVERLAY_ID = "captcha-hell-overlay";
  const MAX_FAILS = 3;

  let overlayEl = null;
  let modalCardEl = null;
  let promptEl = null;
  let gridEl = null;
  let errorEl = null;
  let attemptsEl = null;
  let closeBtnEl = null;

  let currentChallenge = null;
  let selectedIndexes = new Set();
  let currentMode = "action"; // action | close
  let failedAttempts = 0;

  let pendingClick = null;
  let bypassNextSyntheticClick = false;
  let suppressAllInterception = false;

  const challenges = [
    {
      prompt: "Select all EVEN numbers",
      items: [2, 5, 7, 3, 8, 4, 1, 6, 9],
      promptMatch: (v) => typeof v === "number" && v % 2 === 0
    },
    {
      prompt: "Select all ODD numbers",
      items: [10, 1, 6, 5, 8, 2, 11, 4, 12],
      promptMatch: (v) => typeof v === "number" && Math.abs(v % 2) === 1
    },
    {
      prompt: "Select all VOWELS",
      items: ["A", "B", "E", "G", "I", "L", "O", "R", "U"],
      promptMatch: (v) => typeof v === "string" && "AEIOU".includes(v.toUpperCase())
    },
    {
      prompt: "Select all CONSONANTS",
      items: ["A", "T", "E", "M", "I", "K", "O", "P", "U"],
      promptMatch: (v) => typeof v === "string" && /^[A-Z]$/i.test(v) && !"AEIOU".includes(v.toUpperCase())
    },
    {
      prompt: "Select all FRUITS",
      items: ["apple", "carrot", "banana", "broccoli", "grape", "potato", "pear", "onion", "mango"],
      promptMatch: (v) => ["apple", "banana", "grape", "pear", "mango"].includes(String(v).toLowerCase())
    },
    {
      prompt: "Select all ANIMALS",
      items: ["cat", "rock", "dog", "chair", "fox", "table", "owl", "lamp", "yak"],
      promptMatch: (v) => ["cat", "dog", "fox", "owl", "yak"].includes(String(v).toLowerCase())
    },
    {
      prompt: "Select all BLUE things",
      items: ["sky", "banana", "ocean", "strawberry", "sapphire", "lime", "blueberry", "pumpkin", "jeans"],
      promptMatch: (v) => ["sky", "ocean", "sapphire", "blueberry", "jeans"].includes(String(v).toLowerCase())
    },
    {
      prompt: "Select all HAPPY emoji",
      items: ["😀", "😢", "😄", "😡", "🙂", "😭", "😎", "😠", "😁"],
      promptMatch: (v) => ["😀", "😄", "🙂", "😎", "😁"].includes(String(v))
    },
    {
      prompt: "Select all PRIME numbers",
      items: [2, 4, 5, 6, 7, 8, 9, 11, 12],
      promptMatch: (v) => {
        if (typeof v !== "number" || v < 2) return false;
        for (let i = 2; i * i <= v; i++) {
          if (v % i === 0) return false;
        }
        return true;
      }
    },
    {
      prompt: "Select all MULTIPLES OF 3",
      items: [1, 3, 4, 6, 8, 9, 10, 12, 14],
      promptMatch: (v) => typeof v === "number" && v % 3 === 0
    },
    {
      prompt: "Select all UPPERCASE letters",
      items: ["A", "b", "C", "d", "E", "f", "G", "h", "I"],
      promptMatch: (v) => typeof v === "string" && v.length === 1 && v === v.toUpperCase() && v !== v.toLowerCase()
    },
    {
      prompt: "Select all NUMBERS GREATER THAN 50",
      items: [12, 67, 49, 88, 5, 51, 23, 70, 44],
      promptMatch: (v) => typeof v === "number" && v > 50
    }
  ];

  function pickRandomChallenge() {
    return challenges[Math.floor(Math.random() * challenges.length)];
  }

  function ensureOverlay() {
    if (overlayEl && overlayEl.isConnected) return;

    overlayEl = document.createElement("div");
    overlayEl.id = OVERLAY_ID;
    overlayEl.style.position = "fixed";
    overlayEl.style.inset = "0";
    overlayEl.style.background = "rgba(0, 0, 0, 0.85)";
    overlayEl.style.display = "none";
    overlayEl.style.alignItems = "center";
    overlayEl.style.justifyContent = "center";
    overlayEl.style.zIndex = "2147483647";
    overlayEl.style.fontFamily = "Arial, sans-serif";

    modalCardEl = document.createElement("div");
    modalCardEl.style.background = "#ffffff";
    modalCardEl.style.borderRadius = "12px";
    modalCardEl.style.width = "min(520px, 92vw)";
    modalCardEl.style.padding = "20px";
    modalCardEl.style.boxShadow = "0 20px 60px rgba(0, 0, 0, 0.4)";
    modalCardEl.style.position = "relative";
    modalCardEl.style.border = "1px solid #dcdcdc";

    closeBtnEl = document.createElement("button");
    closeBtnEl.type = "button";
    closeBtnEl.textContent = "✕";
    closeBtnEl.style.position = "absolute";
    closeBtnEl.style.top = "10px";
    closeBtnEl.style.right = "10px";
    closeBtnEl.style.width = "32px";
    closeBtnEl.style.height = "32px";
    closeBtnEl.style.borderRadius = "50%";
    closeBtnEl.style.border = "1px solid #cfcfcf";
    closeBtnEl.style.background = "#fff";
    closeBtnEl.style.cursor = "pointer";
    closeBtnEl.style.fontSize = "16px";

    const titleEl = document.createElement("div");
    titleEl.textContent = "I\'m not a robot";
    titleEl.style.fontSize = "24px";
    titleEl.style.fontWeight = "700";
    titleEl.style.marginBottom = "14px";
    titleEl.style.color = "#202124";

    promptEl = document.createElement("div");
    promptEl.style.fontSize = "17px";
    promptEl.style.marginBottom = "10px";
    promptEl.style.color = "#1f1f1f";

    attemptsEl = document.createElement("div");
    attemptsEl.style.fontSize = "13px";
    attemptsEl.style.color = "#555";
    attemptsEl.style.marginBottom = "12px";

    gridEl = document.createElement("div");
    gridEl.style.display = "grid";
    gridEl.style.gridTemplateColumns = "repeat(3, minmax(0, 1fr))";
    gridEl.style.gap = "10px";
    gridEl.style.marginBottom = "14px";

    const verifyBtn = document.createElement("button");
    verifyBtn.type = "button";
    verifyBtn.textContent = "Verify";
    verifyBtn.style.width = "100%";
    verifyBtn.style.border = "none";
    verifyBtn.style.borderRadius = "8px";
    verifyBtn.style.padding = "12px 16px";
    verifyBtn.style.fontSize = "16px";
    verifyBtn.style.fontWeight = "700";
    verifyBtn.style.color = "#fff";
    verifyBtn.style.background = "#34a853";
    verifyBtn.style.cursor = "pointer";

    errorEl = document.createElement("div");
    errorEl.style.minHeight = "22px";
    errorEl.style.marginTop = "10px";
    errorEl.style.color = "#d93025";
    errorEl.style.fontWeight = "600";

    const footerEl = document.createElement("div");
    footerEl.textContent = "C.A.P.T.C.H.A. — Completely Automated Process That Confirms Humans Are (doing nothing)";
    footerEl.style.marginTop = "14px";
    footerEl.style.fontSize = "11px";
    footerEl.style.color = "#70757a";
    footerEl.style.textAlign = "center";

    verifyBtn.addEventListener("click", (e) => {
      e.preventDefault();
      e.stopPropagation();
      verifySelection();
    });

    closeBtnEl.addEventListener("click", (e) => {
      e.preventDefault();
      e.stopPropagation();
      if (!overlayEl || overlayEl.style.display === "none") return;
      startCaptcha("close");
    });

    modalCardEl.addEventListener("click", (e) => {
      e.stopPropagation();
    });

    modalCardEl.appendChild(closeBtnEl);
    modalCardEl.appendChild(titleEl);
    modalCardEl.appendChild(promptEl);
    modalCardEl.appendChild(attemptsEl);
    modalCardEl.appendChild(gridEl);
    modalCardEl.appendChild(verifyBtn);
    modalCardEl.appendChild(errorEl);
    modalCardEl.appendChild(footerEl);

    overlayEl.appendChild(modalCardEl);
    document.documentElement.appendChild(overlayEl);
  }

  function buildGrid(challenge) {
    selectedIndexes = new Set();
    gridEl.textContent = "";

    challenge.items.forEach((item, idx) => {
      const tile = document.createElement("button");
      tile.type = "button";
      tile.textContent = String(item);
      tile.dataset.index = String(idx);
      tile.style.minHeight = "88px";
      tile.style.borderRadius = "10px";
      tile.style.border = "2px solid #dadce0";
      tile.style.background = "#f8f9fa";
      tile.style.fontSize = "30px";
      tile.style.fontWeight = "700";
      tile.style.color = "#202124";
      tile.style.cursor = "pointer";
      tile.style.transition = "transform 0.08s ease, background-color 0.12s ease, border-color 0.12s ease";

      tile.addEventListener("click", (e) => {
        e.preventDefault();
        e.stopPropagation();

        const index = Number(tile.dataset.index);
        if (selectedIndexes.has(index)) {
          selectedIndexes.delete(index);
          tile.style.background = "#f8f9fa";
          tile.style.borderColor = "#dadce0";
          tile.style.color = "#202124";
          tile.style.transform = "scale(1)";
        } else {
          selectedIndexes.add(index);
          tile.style.background = "#1a73e8";
          tile.style.borderColor = "#1a73e8";
          tile.style.color = "#fff";
          tile.style.transform = "scale(0.98)";
        }
      });

      gridEl.appendChild(tile);
    });
  }

  function getCorrectIndexSet(challenge) {
    const correct = new Set();
    for (let i = 0; i < challenge.items.length; i++) {
      const item = challenge.items[i];
      const matchesPrompt = !!challenge.promptMatch(item);
      if (!matchesPrompt) {
        correct.add(i);
      }
    }
    return correct;
  }

  function setsEqual(a, b) {
    if (a.size !== b.size) return false;
    for (const value of a) {
      if (!b.has(value)) return false;
    }
    return true;
  }

  function updateAttemptText() {
    const modeLabel = currentMode === "close" ? "Close captcha" : "Click captcha";
    attemptsEl.textContent = `${modeLabel} attempt ${failedAttempts + 1} of ${MAX_FAILS}`;
  }

  function startCaptcha(mode) {
    ensureOverlay();
    currentMode = mode;
    failedAttempts = 0;
    currentChallenge = pickRandomChallenge();
    errorEl.textContent = "";
    promptEl.textContent = currentChallenge.prompt;
    updateAttemptText();
    buildGrid(currentChallenge);
    overlayEl.style.display = "flex";
  }

  function refreshCaptchaForRetry() {
    currentChallenge = pickRandomChallenge();
    promptEl.textContent = currentChallenge.prompt;
    buildGrid(currentChallenge);
    updateAttemptText();
  }

  function hideOverlay() {
    if (overlayEl) {
      overlayEl.style.display = "none";
    }
    currentChallenge = null;
    selectedIndexes = new Set();
    failedAttempts = 0;
    currentMode = "action";
    errorEl.textContent = "";
  }

  function replayPendingClick() {
    if (!pendingClick || !pendingClick.target || !pendingClick.target.isConnected) {
      pendingClick = null;
      return;
    }

    const { target, clientX, clientY, button } = pendingClick;
    pendingClick = null;

    suppressAllInterception = true;
    bypassNextSyntheticClick = true;

    try {
      const evt = new MouseEvent("click", {
        bubbles: true,
        cancelable: true,
        composed: true,
        view: window,
        button,
        buttons: 1,
        clientX,
        clientY
      });
      target.dispatchEvent(evt);
    } catch (_err) {
      try {
        target.click();
      } catch (_ignored) {
        // If target cannot be clicked, fail silently.
      }
    } finally {
      setTimeout(() => {
        suppressAllInterception = false;
      }, 0);
    }
  }

  function verifySelection() {
    if (!currentChallenge) return;

    const modeAtVerification = currentMode;
    const correctSet = getCorrectIndexSet(currentChallenge);
    const success = setsEqual(selectedIndexes, correctSet);

    if (success) {
      hideOverlay();
      if (modeAtVerification === "action") {
        replayPendingClick();
      } else {
        pendingClick = null;
      }
      return;
    }

    failedAttempts += 1;
    if (failedAttempts >= MAX_FAILS) {
      hideOverlay();
      if (modeAtVerification === "action") {
        replayPendingClick();
      } else {
        pendingClick = null;
      }
      return;
    }

    errorEl.textContent = "Incorrect. Try again.";
    refreshCaptchaForRetry();
  }

  function shouldIgnoreClick(event) {
    if (event.button !== 0) return true;

    if (suppressAllInterception) return true;

    if (bypassNextSyntheticClick) {
      bypassNextSyntheticClick = false;
      return true;
    }

    const target = event.target;
    if (!(target instanceof Element)) return true;

    if (overlayEl && overlayEl.contains(target)) return true;

    return false;
  }

  function clickInterceptor(event) {
    if (shouldIgnoreClick(event)) return;

    if (!event.isTrusted) return;

    event.preventDefault();
    event.stopPropagation();
    if (typeof event.stopImmediatePropagation === "function") {
      event.stopImmediatePropagation();
    }

    pendingClick = {
      target: event.target,
      clientX: event.clientX,
      clientY: event.clientY,
      button: event.button
    };

    startCaptcha("action");
  }

  document.addEventListener("click", clickInterceptor, true);
})();
