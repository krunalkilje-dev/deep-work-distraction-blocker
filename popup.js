
const DEFAULTS = {
  focusMinutes: 25,
  shortBreakMinutes: 5,
  longBreakMinutes: 15,
  cyclesBeforeLong: 4
};

const MIN_MINUTES = 1;
const MAX_MINUTES = 180;

let settings = { ...DEFAULTS };
let timer = {
  phase: "focus",
  completedFocusSessions: 0,
  secondsLeft: DEFAULTS.focusMinutes * 60,
  endAt: null,
  running: false
};

let timerId = null;
let websites = [];

const $ = (id) => document.getElementById(id);

const timeDisplay = $("timeDisplay");
const pauseBtn = $("pauseBtn");
const pauseIcon = $("pauseIcon");
const resetBtn = $("resetBtn");
const modeBtn = $("modeBtn");
const modeText = $("modeText");
const timerView = $("timerView");
const sitesView = $("sitesView");
const settingsView = $("settingsView");
const sitesBtn = $("sitesBtn");
const analyticsBtn = $("analyticsBtn");
const settingsBtn = $("settingsBtn");
const backBtn = $("backBtn");
const siteForm = $("siteForm");
const siteInput = $("siteInput");
const siteList = $("siteList");
const emptyState = $("emptyState");
const siteCount = $("siteCount");
const clearSitesBtn = $("clearSitesBtn");
const toast = $("toast");
const analyticsView = $("analyticsView");
const analyticsFocusTime = $("analyticsFocusTime");
const analyticsSessions = $("analyticsSessions");
const analyticsBlocked = $("analyticsBlocked");
const analyticsStatus = $("analyticsStatus");
const refreshAnalyticsBtn = $("refreshAnalyticsBtn");

const focusInput = $("focusInput");
const shortInput = $("shortInput");
const longInput = $("longInput");
const cyclesInput = $("cyclesInput");
const pomodoroForm = $("pomodoroForm");

function clampMinutes(value, fallback = DEFAULTS.focusMinutes) {
  const n = Number(value);
  if (!Number.isFinite(n)) return fallback;
  return Math.min(MAX_MINUTES, Math.max(MIN_MINUTES, Math.round(n)));
}

function clampCycles(value) {
  const n = Number(value);
  if (!Number.isFinite(n)) return DEFAULTS.cyclesBeforeLong;
  return Math.min(12, Math.max(1, Math.round(n)));
}

function phaseLabel() {
  if (timer.phase === "focus") return "Deep Work";
  if (timer.phase === "shortBreak") return "Short Break";
  return "Long Break";
}

function phaseMinutes(phase) {
  if (phase === "focus") return settings.focusMinutes;
  if (phase === "shortBreak") return settings.shortBreakMinutes;
  return settings.longBreakMinutes;
}

function phaseDuration() {
  return phaseMinutes(timer.phase);
}

function nextPhaseInfo() {
  if (timer.phase !== "focus") return "focus";

  return (timer.completedFocusSessions + 1) %
    settings.cyclesBeforeLong === 0
    ? "longBreak"
    : "shortBreak";
}

function phaseText(phase) {
  if (phase === "focus") return "Deep Work";
  if (phase === "shortBreak") return "Short Break";
  return "Long Break";
}

function formatTime(totalSeconds) {
  const safe = Number.isFinite(Number(totalSeconds))
    ? Math.max(0, Math.floor(Number(totalSeconds)))
    : 0;

  const minutes = Math.floor(safe / 60);
  const seconds = safe % 60;

  return `${String(minutes).padStart(2, "0")}:${String(seconds).padStart(2, "0")}`;
}

function syncRemaining() {
  if (timer.running && Number.isFinite(timer.endAt)) {
    timer.secondsLeft = Math.max(
      0,
      Math.ceil((timer.endAt - Date.now()) / 1000)
    );
  }
}

function renderTimer() {
  syncRemaining();

  const totalSeconds = Math.max(1, phaseDuration() * 60);

  timer.secondsLeft = Number.isFinite(Number(timer.secondsLeft))
    ? Math.min(
        totalSeconds,
        Math.max(0, Math.floor(Number(timer.secondsLeft)))
      )
    : totalSeconds;

  const ring = $("timerRing");

  if (ring) {
    ring.style.setProperty(
      "--progress",
      `${(timer.secondsLeft / totalSeconds * 360).toFixed(2)}deg`
    );
  }

  if (timeDisplay) {
    timeDisplay.textContent = formatTime(timer.secondsLeft);
  }

  if (pauseIcon) {
    pauseIcon.textContent = timer.running ? "Ⅱ" : "▶";
  }

  if (pauseBtn) {
    pauseBtn.classList.toggle("running", timer.running);
  }

  if (modeText) {
    modeText.textContent = timer.running
      ? (timer.phase === "focus" ? "Focus mode on" : "Break time")
      : phaseLabel();
  }

  const phaseLabelEl = $("phaseLabel");
  const nextLabelEl = $("nextLabel");
  const nextDurationEl = $("nextDuration");
  const coffeeEl = $("coffee");

  if (phaseLabelEl) {
    phaseLabelEl.textContent = phaseLabel();
  }

  const next = nextPhaseInfo();

  if (nextLabelEl) {
    nextLabelEl.textContent = phaseText(next);
  }

  if (nextDurationEl) {
    nextDurationEl.textContent = `${phaseMinutes(next)} min`;
  }

  if (coffeeEl) {
    coffeeEl.textContent = next === "focus" ? "🌱" : "☕";
  }
}

async function saveState() {
  syncRemaining();

  await chrome.storage.local.set({
    pomodoro: { ...timer },
    pomodoroSettings: { ...settings },
    focusMode: timer.running && timer.phase === "focus"
  });
}

function scheduleAlarm() {
  chrome.alarms.clear("pomodoroPhase", () => {
    if (
      timer.running &&
      Number.isFinite(timer.endAt) &&
      timer.endAt > Date.now()
    ) {
      chrome.alarms.create("pomodoroPhase", {
        when: timer.endAt
      });
    }
  });
}

function stopLocalInterval() {
  if (timerId !== null) {
    clearInterval(timerId);
  }

  timerId = null;
}

function startLocalInterval() {
  stopLocalInterval();

  timerId = setInterval(async () => {
    syncRemaining();
    renderTimer();

    if (timer.running && timer.secondsLeft <= 0) {
      await handlePhaseFinished();
    }
  }, 250);
}

async function startTimer() {
  if (timer.running) return;

  if (timer.secondsLeft <= 0) {
    timer.secondsLeft = phaseDuration() * 60;
  }

  timer.running = true;
  timer.endAt = Date.now() + timer.secondsLeft * 1000;

  await saveState();
  scheduleAlarm();
  startLocalInterval();
  renderTimer();
}

async function pauseTimer() {
  syncRemaining();

  timer.running = false;
  timer.endAt = null;

  stopLocalInterval();

  await saveState();
  scheduleAlarm();
  renderTimer();
}

async function handlePhaseFinished() {
  if (!timer.running) return;

  stopLocalInterval();

  if (timer.phase === "focus") {
    timer.completedFocusSessions += 1;
console.log("Focus minutes setting:", settings.focusMinutes);
console.log("Seconds being saved:", settings.focusMinutes * 60);
    const result = await backendSaveSession(
      "focus",
      settings.focusMinutes * 60,
      true
    );

    if (!result) {
      console.warn(
        "Focus session completed, but backend recording failed."
      );
    }
  }

  const next = timer.phase === "focus"
    ? (
        timer.completedFocusSessions %
          settings.cyclesBeforeLong === 0
          ? "longBreak"
          : "shortBreak"
      )
    : "focus";

  timer.phase = next;
  timer.secondsLeft = phaseMinutes(next) * 60;
  timer.endAt = Date.now() + timer.secondsLeft * 1000;
  timer.running = true;

  await saveState();
  scheduleAlarm();
  startLocalInterval();
  renderTimer();

  showToast(
    next === "focus"
      ? "Break over — back to Deep Work 🚀"
      : `${phaseText(next)} started ☕`
  );
}

async function resetTimer() {
  stopLocalInterval();
  chrome.alarms.clear("pomodoroPhase");

  timer = {
    phase: "focus",
    completedFocusSessions: 0,
    secondsLeft: settings.focusMinutes * 60,
    endAt: null,
    running: false
  };

  await saveState();
  renderTimer();
}

async function savePomodoroSettings() {
  if (timer.running) {
    showToast("Pause the session before changing durations");
    return;
  }

  settings.focusMinutes = clampMinutes(
    focusInput?.value,
    DEFAULTS.focusMinutes
  );

  settings.shortBreakMinutes = clampMinutes(
    shortInput?.value,
    DEFAULTS.shortBreakMinutes
  );

  settings.longBreakMinutes = clampMinutes(
    longInput?.value,
    DEFAULTS.longBreakMinutes
  );

  settings.cyclesBeforeLong = clampCycles(cyclesInput?.value);

  timer.secondsLeft = phaseMinutes(timer.phase) * 60;

  await saveState();

  const result = await backendSaveSettings(settings);

  renderTimer();

  showToast(
    result
      ? "Pomodoro settings saved"
      : "Saved locally; backend sync failed"
  );
}

function loadSettingsForm() {
  if (focusInput) focusInput.value = settings.focusMinutes;
  if (shortInput) shortInput.value = settings.shortBreakMinutes;
  if (longInput) longInput.value = settings.longBreakMinutes;
  if (cyclesInput) cyclesInput.value = settings.cyclesBeforeLong;
}

function cleanDomain(value) {
  let domain = String(value || "").trim().toLowerCase();

  if (!domain) return "";

  domain = domain
    .replace(/^https?:\/\//, "")
    .replace(/^www\./, "")
    .split("/")[0];

  return domain.split(":")[0];
}

function normalizeSite(site) {
  if (typeof site === "string") {
    return {
      domain: cleanDomain(site),
      block_type: "hard"
    };
  }

  if (!site || !site.domain) return null;

  return {
    domain: cleanDomain(site.domain),
    block_type: site.block_type === "soft" ? "soft" : "hard"
  };
}

async function addWebsite(raw) {
  const domain = cleanDomain(raw);

  if (!domain || !domain.includes(".")) {
    showToast("Enter a valid domain, e.g. youtube.com");
    return;
  }

  if (websites.some((site) => site.domain === domain)) {
    showToast("That website is already blocked");
    return;
  }

  websites.push({
    domain,
    block_type: "hard"
  });

  await chrome.storage.local.set({ websites });

  if (siteInput) siteInput.value = "";

  renderSites();

  const result = await backendAddSite(domain, "hard");

  showToast(
    result
      ? `${domain} added as Hard Block`
      : `${domain} added locally; backend sync failed`
  );
}

async function removeWebsite(domain) {
  websites = websites.filter((site) => site.domain !== domain);

  await chrome.storage.local.set({ websites });

  renderSites();

  const result = await backendDeleteSite(domain);

  if (!result) {
    console.warn(
      "Website removed locally, but backend removal failed."
    );
  }
}

async function updateWebsiteBlockType(domain, blockType) {
  if (!["hard", "soft"].includes(blockType)) return;

  websites = websites.map((site) =>
    site.domain === domain
      ? { ...site, block_type: blockType }
      : site
  );

  await chrome.storage.local.set({ websites });

  const result = await backendAddSite(domain, blockType);

  renderSites();

  showToast(
    result
      ? `${domain}: ${
          blockType === "hard" ? "Hard Block" : "Soft Block"
        }`
      : "Rule saved locally; backend sync failed"
  );
}


function renderSites() {
  if (!siteList || !siteCount || !emptyState) return;

  siteList.innerHTML = "";
  siteCount.textContent = websites.length;
  emptyState.classList.toggle("show", websites.length === 0);

  websites.forEach((rawSite) => {
    const site = normalizeSite(rawSite);
    if (!site) return;

    const { domain, block_type: blockType } = site;

    const row = document.createElement("div");
    row.className = "site-row";

    // Website icon
    const dot = document.createElement("div");
    dot.className = "site-dot";
    dot.textContent = domain.charAt(0).toUpperCase();

    // Website name
    const name = document.createElement("div");
    name.className = "site-name";
    name.textContent = domain;

    // Modern Hard / Soft segmented toggle
    const switcher = document.createElement("div");
    switcher.className = "block-type-switch";
    switcher.setAttribute("role", "group");
    switcher.setAttribute(
      "aria-label",
      `Blocking mode for ${domain}`
    );

    const hardBtn = document.createElement("button");
    hardBtn.type = "button";
    hardBtn.className = "block-type-btn";
    hardBtn.textContent = "Hard";
    hardBtn.title = "Block completely during focus";
    hardBtn.setAttribute(
      "aria-pressed",
      String(blockType === "hard")
    );

    const softBtn = document.createElement("button");
    softBtn.type = "button";
    softBtn.className = "block-type-btn";
    softBtn.textContent = "Soft";
    softBtn.title = "Allow temporary access with a task";
    softBtn.setAttribute(
      "aria-pressed",
      String(blockType === "soft")
    );

    function setActiveMode(type) {
      const isHard = type === "hard";

      hardBtn.classList.toggle("active-hard", isHard);
      softBtn.classList.toggle("active-soft", !isHard);

      hardBtn.setAttribute("aria-pressed", String(isHard));
      softBtn.setAttribute("aria-pressed", String(!isHard));
    }

    hardBtn.addEventListener("click", async () => {
      if (blockType === "hard") return;
      setActiveMode("hard");
      hardBtn.disabled = true;
      softBtn.disabled = true;

      try {
        await updateWebsiteBlockType(domain, "hard");
      } finally {
        hardBtn.disabled = false;
        softBtn.disabled = false;
      }
    });

    softBtn.addEventListener("click", async () => {
      if (blockType === "soft") return;
      setActiveMode("soft");
      hardBtn.disabled = true;
      softBtn.disabled = true;

      try {
        await updateWebsiteBlockType(domain, "soft");
      } finally {
        hardBtn.disabled = false;
        softBtn.disabled = false;
      }
    });

    setActiveMode(blockType);

    switcher.append(hardBtn, softBtn);

    // Remove website
    const remove = document.createElement("button");
    remove.type = "button";
    remove.className = "remove-site";
    remove.textContent = "×";
    remove.title = `Remove ${domain}`;
    remove.setAttribute("aria-label", `Remove ${domain}`);

    remove.addEventListener("click", () => {
      removeWebsite(domain);
    });

    row.append(dot, name, switcher, remove);
    siteList.appendChild(row);
  });
}

function showView(view) {
  const showSites = view === "sites";
  const showSettings = view === "settings";
  const showAnalytics = view === "analytics";

  if (timerView) {
    timerView.classList.toggle(
      "active",
      !showSites && !showSettings && !showAnalytics
    );
  }

  if (sitesView) {
    sitesView.classList.toggle("active", showSites);
  }

  if (settingsView) {
    settingsView.classList.toggle("active", showSettings);
  }

  if (analyticsView) {
    analyticsView.classList.toggle("active", showAnalytics);
  }

  if (backBtn) {
    backBtn.classList.toggle(
      "hidden",
      !showSites && !showSettings && !showAnalytics
    );
  }

  if (showSites && siteInput) {
    siteInput.focus();
  }

  if (showSettings) {
    loadSettingsForm();

    if (focusInput) focusInput.focus();
  }

  if (showAnalytics) {
    loadAnalytics();
  }
}

function showToast(message) {
  if (!toast) return;

  toast.textContent = message;
  toast.classList.add("show");

  clearTimeout(showToast.timeout);

  showToast.timeout = setTimeout(() => {
    toast.classList.remove("show");
  }, 1800);
}

// ========================================
// ANALYTICS DASHBOARD
// ========================================

async function loadAnalytics() {
  if (analyticsStatus) {
    analyticsStatus.textContent = "Loading analytics...";
  }

  const data = await backendGetAnalytics();

  if (!data) {
    if (analyticsStatus) {
      analyticsStatus.textContent =
        "Could not load analytics. Make sure the backend is running.";
    }

    return;
  }

  const minutes = Number(data.focus_minutes) || 0;
  const hours = Math.floor(minutes / 60);
  const remainingMinutes = minutes % 60;

  if (analyticsFocusTime) {
    analyticsFocusTime.textContent = hours > 0
      ? `${hours}h ${remainingMinutes}m`
      : `${minutes} min`;
  }

  if (analyticsSessions) {
    analyticsSessions.textContent =
      Number(data.completed_focus_sessions) || 0;
  }

  if (analyticsBlocked) {
    analyticsBlocked.textContent =
      Number(data.blocked_attempts) || 0;
  }

  if (analyticsStatus) {
    analyticsStatus.textContent =
      "Analytics updated successfully.";
  }
}

function addListener(element, eventName, callback) {
  if (element) {
    element.addEventListener(eventName, callback);
  }
}

// Timer controls
addListener(pauseBtn, "click", () => {
  if (timer.running) {
    pauseTimer();
  } else {
    startTimer();
  }
});

addListener(resetBtn, "click", resetTimer);

addListener(modeBtn, "click", () => {
  if (timer.running) {
    pauseTimer();
  } else {
    startTimer();
  }
});

// Navigation
addListener(timeDisplay, "click", () => showView("settings"));
addListener(settingsBtn, "click", () => showView("settings"));
addListener(sitesBtn, "click", () => showView("sites"));
addListener(analyticsBtn, "click", () => showView("analytics"));
addListener(refreshAnalyticsBtn, "click", loadAnalytics);
addListener(backBtn, "click", () => showView("timer"));

// Pomodoro settings form
addListener(pomodoroForm, "submit", (event) => {
  event.preventDefault();
  savePomodoroSettings();
});

// Add website
addListener(siteForm, "submit", (event) => {
  event.preventDefault();
  addWebsite(siteInput ? siteInput.value : "");
});

// Quick-add website buttons
document.querySelectorAll(".quick-chip").forEach((button) => {
  button.addEventListener("click", () => {
    addWebsite(button.dataset.site);
  });
});

// Clear all websites
addListener(clearSitesBtn, "click", async () => {
  websites = [];

  await chrome.storage.local.set({ websites });

  renderSites();

  const result = await backendClearSites();

  if (result) {
    showToast("Blocked list cleared");
  } else {
    showToast("Cleared locally; backend sync failed");
    console.warn("Could not clear websites from backend.");
  }
});

// Duration presets
document.querySelectorAll(".duration-preset").forEach((button) => {
  button.addEventListener("click", () => {
    if (!focusInput || !pomodoroForm) return;

    focusInput.value = button.dataset.minutes;
    pomodoroForm.requestSubmit();
  });
});

// ========================================
// INITIALIZE POPUP
// ========================================

async function initializePopup(data) {
  // Restore locally saved websites.
  websites = Array.isArray(data.websites)
    ? data.websites.map(normalizeSite).filter(Boolean)
    : [];

  // Retrieve website rules from the backend.
  const backendSites = await backendGetSites();

  if (Array.isArray(backendSites)) {
    const siteMap = new Map();

    websites.forEach((site) => {
      siteMap.set(site.domain, site);
    });

    backendSites.forEach((rawSite) => {
      const site = normalizeSite(rawSite);

      if (!site || !site.domain) return;

      const localSite = siteMap.get(site.domain);

      siteMap.set(site.domain, {
        domain: site.domain,
        block_type:
          site.block_type ||
          localSite?.block_type ||
          "hard"
      });
    });

    websites = Array.from(siteMap.values());

    await chrome.storage.local.set({ websites });
  }

  // Synchronize local website rules with the backend.
  if (Array.isArray(backendSites)) {
    for (const site of websites) {
      const backendSite = backendSites.find(
        (item) => item.domain === site.domain
      );

      if (
        !backendSite ||
        (backendSite.block_type || "hard") !== site.block_type
      ) {
        await backendAddSite(
          site.domain,
          site.block_type
        );
      }
    }
  }

  // Restore locally saved Pomodoro settings.
  settings = {
    ...DEFAULTS,
    ...(data.pomodoroSettings || {})
  };

  settings.focusMinutes = clampMinutes(
    settings.focusMinutes,
    DEFAULTS.focusMinutes
  );

  settings.shortBreakMinutes = clampMinutes(
    settings.shortBreakMinutes,
    DEFAULTS.shortBreakMinutes
  );

  settings.longBreakMinutes = clampMinutes(
    settings.longBreakMinutes,
    DEFAULTS.longBreakMinutes
  );

  settings.cyclesBeforeLong = clampCycles(
    settings.cyclesBeforeLong
  );

  // Prefer valid settings returned by the backend.
  const backendSettings = await backendGetSettings();

  if (
    backendSettings &&
    Number.isFinite(Number(backendSettings.focus_minutes))
  ) {
    settings = {
      focusMinutes: clampMinutes(
        backendSettings.focus_minutes,
        DEFAULTS.focusMinutes
      ),
      shortBreakMinutes: clampMinutes(
        backendSettings.short_break_minutes,
        DEFAULTS.shortBreakMinutes
      ),
      longBreakMinutes: clampMinutes(
        backendSettings.long_break_minutes,
        DEFAULTS.longBreakMinutes
      ),
      cyclesBeforeLong: clampCycles(
        backendSettings.cycles_before_long
      )
    };

    await chrome.storage.local.set({
      pomodoroSettings: { ...settings }
    });
  }

  // Restore the timer.
  if (data.pomodoro) {
    timer = {
      ...timer,
      ...data.pomodoro
    };

    if (
      !["focus", "shortBreak", "longBreak"].includes(timer.phase)
    ) {
      timer.phase = "focus";
    }

    timer.secondsLeft = Number.isFinite(Number(timer.secondsLeft))
      ? Math.max(0, Number(timer.secondsLeft))
      : phaseMinutes(timer.phase) * 60;

    // If a running timer expired while the popup was closed,
    // transition to the next phase.
    if (
      timer.running &&
      Number.isFinite(timer.endAt) &&
      Date.now() >= timer.endAt
    ) {
      await handlePhaseFinished();
      return;
    }

    // Repair a missing or invalid end timestamp.
    if (
      timer.running &&
      (!Number.isFinite(timer.endAt) || timer.endAt <= Date.now())
    ) {
      timer.endAt = Date.now() + timer.secondsLeft * 1000;
    }
  } else {
    timer.secondsLeft = settings.focusMinutes * 60;
  }

  // Render the interface.
  renderSites();
  loadSettingsForm();
  renderTimer();

  // Resume local countdown and alarm if a session is running.
  if (timer.running) {
    startLocalInterval();
    scheduleAlarm();
  }

  // Check backend connectivity.
  try {
    const result = await backendHealth();
    console.log("Backend response:", result);
  } catch (error) {
    console.warn("Backend health check failed:", error);
  }
}

// IMPORTANT: This is the only startup storage callback.
chrome.storage.local.get(
  ["websites", "pomodoro", "pomodoroSettings"],
  (data) => {
    initializePopup(data).catch((error) => {
      console.error("Failed to initialize popup:", error);
      showToast("Could not initialize popup. Check console.");
    });
  }
);
