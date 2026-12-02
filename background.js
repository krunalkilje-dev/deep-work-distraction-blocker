// ========================================
// FASTAPI: RECORD BLOCKED WEBSITE ATTEMPTS
// ========================================

const API_BASE = "http://127.0.0.1:8000";

const SOFT_BLOCK_ALARM_PREFIX = "softBlock:";
const SOFT_BLOCK_REMINDER_PREFIX = "softReminder:";
const SOFT_BLOCK_ACCESS_KEY = "softBlockAccess";

async function getSoftBlockAccess() {
    const data = await chrome.storage.local.get(
        SOFT_BLOCK_ACCESS_KEY
    );

    return data[SOFT_BLOCK_ACCESS_KEY] || {};
}



async function recordBlockedAttempt(domain) {
    try {
        let { deviceId } = await chrome.storage.local.get("deviceId");

        if (!deviceId) {
            deviceId = crypto.randomUUID();

            await chrome.storage.local.set({
                deviceId
            });
        }

        const response = await fetch(
            `${API_BASE}/api/block-events`,
            {
                method: "POST",
                headers: {
                    "Content-Type": "application/json"
                },
                body: JSON.stringify({
                    device_id: deviceId,
                    domain: domain
                })
            }
        );

        if (!response.ok) {
            console.warn(
                "Could not record blocked attempt:",
                response.status
            );
        }
    } catch (error) {
        console.warn(
            "Backend unavailable; blocked attempt not recorded.",
            error
        );
    }
}

function cleanDomain(value) {
  return String(value || "")
    .trim()
    .toLowerCase()
    .replace(/^https?:\/\//, "")
    .replace(/^www\./, "")
    .split("/")[0];
}


function getSiteRule(site) {
    // Support older entries stored as plain strings.
    if (typeof site === "string") {
        return {
            domain: cleanDomain(site),
            block_type: "hard"
        };
    }

    if (!site || !site.domain) {
        return null;
    }

    return {
        domain: cleanDomain(site.domain),
        block_type: site.block_type === "soft" ? "soft" : "hard"
    };
}

function findMatchingSite(hostname, websites) {
    const host = hostname.toLowerCase();

    return websites
        .map(getSiteRule)
        .filter(Boolean)
        .find((site) => {
            return (
                site.domain &&
                (host === site.domain ||
                    host.endsWith("." + site.domain))
            );
        }) || null;
}


async function enforceBlocking() {
  const data = await chrome.storage.local.get(["websites", "focusMode"]);
  if (!data.focusMode) return;

  const tabs = await chrome.tabs.query({});
  const websites = Array.isArray(data.websites) ? data.websites : [];
  const blockedPage = chrome.runtime.getURL("blocked.html");

  for (const tab of tabs) {
    if (!tab.id || !tab.url) continue;
    try {
      const url = new URL(tab.url);
      if (url.protocol === "chrome:" || url.protocol === "chrome-extension:") continue;
      
const matchedSite = findMatchingSite(url.hostname, websites);

if (matchedSite?.block_type === "hard") {
    await recordBlockedAttempt(url.hostname);

    await chrome.tabs.update(tab.id, {
        url: blockedPage
    });
}

    } catch (_) {}
  }
}


chrome.tabs.onUpdated.addListener(async (tabId, changeInfo, tab) => {
    if (changeInfo.status !== "loading" || !tab.url) return;

    const data = await chrome.storage.local.get([
        "websites",
        "focusMode"
    ]);

    if (!data.focusMode) return;

    try {
        const url = new URL(tab.url);

        if (
            url.protocol === "chrome:" ||
            url.protocol === "chrome-extension:"
        ) {
            return;
        }

        const websites = Array.isArray(data.websites)
            ? data.websites
            : [];

        const matchedSite = findMatchingSite(
            url.hostname,
            websites
        );

        
if (!matchedSite) return;

if (matchedSite.block_type === "hard") {
    const access = await getSoftBlockAccess();

    // Hard Block sites are allowed only during an active break.
    const pomodoroData = await chrome.storage.local.get("pomodoro");
    const timer = pomodoroData.pomodoro;

    const onBreak =
        timer?.running &&
        timer.phase !== "focus";

    if (!onBreak) {
        await recordBlockedAttempt(url.hostname);

        await chrome.tabs.update(tabId, {
            url: chrome.runtime.getURL("blocked.html")
        });
    }

    return;
}

// Soft Block: check for a valid temporary access grant.
const access = await getSoftBlockAccess();
const grant = access[matchedSite.domain];

if (!grant || Date.now() >= grant.expiresAt) {
    if (grant) {
        delete access[matchedSite.domain];

        await chrome.storage.local.set({
            [SOFT_BLOCK_ACCESS_KEY]: access
        });
    }

    await chrome.tabs.update(tabId, {
        url: chrome.runtime.getURL(
            `soft-access.html?domain=${encodeURIComponent(matchedSite.domain)}`
        )
    });
}


        // Soft Block access rules will be added separately.
    } catch (error) {
        console.warn("Could not check website rule:", error);
    }
});


chrome.runtime.onInstalled.addListener(() => {
  chrome.alarms.clear("pomodoroPhase");
});

chrome.alarms.onAlarm.addListener(async (alarm) => {
  
    // Handle Soft Block reminders and expiry before Pomodoro alarms.
    if (alarm.name.startsWith(SOFT_BLOCK_REMINDER_PREFIX)) {
        const parts = alarm.name
            .slice(SOFT_BLOCK_REMINDER_PREFIX.length)
            .split(":");

        const percent = Number(parts[0]);
        const domain = parts.slice(1).join(":");

        const access = await getSoftBlockAccess();
        const grant = access[domain];

        if (!grant || Date.now() >= grant.expiresAt) return;

        if (![25, 50, 75].includes(percent)) return;

        if (!grant.remindersShown.includes(percent)) {
            grant.remindersShown.push(percent);

            await chrome.storage.local.set({
                [SOFT_BLOCK_ACCESS_KEY]: access
            });

            chrome.notifications.create(
                `soft-reminder-${percent}-${domain}`,
                {
                    type: "basic",
                    iconUrl: "icon128.png",
                    title: `Deep Work — ${percent}% of your time used`,
                    message: `Task: ${grant.task}\n${domain} access is limited to ${grant.durationMinutes} minutes.`,
                    priority: 1
                }
            );
        }

        return;
    }

    if (alarm.name.startsWith(SOFT_BLOCK_ALARM_PREFIX)) {
        const domain = alarm.name.slice(
            SOFT_BLOCK_ALARM_PREFIX.length
        );

        const access = await getSoftBlockAccess();
        const grant = access[domain];

        if (!grant) return;

        if (Date.now() < grant.expiresAt) {
            chrome.alarms.create(alarm.name, {
                when: grant.expiresAt
            });
            return;
        }

        delete access[domain];

        await chrome.storage.local.set({
            [SOFT_BLOCK_ACCESS_KEY]: access
        });

        const tabs = await chrome.tabs.query({});

        for (const tab of tabs) {
            if (!tab.id || !tab.url) continue;

            try {
                const url = new URL(tab.url);

                if (
                    url.protocol !== "chrome:" &&
                    url.protocol !== "chrome-extension:" &&
                    (url.hostname === domain ||
                        url.hostname.endsWith("." + domain))
                ) {
                    await chrome.tabs.update(tab.id, {
                        url: chrome.runtime.getURL("blocked.html")
                    });
                }
            } catch (_) {}
        }

        chrome.notifications.create(
            `soft-expired-${domain}`,
            {
                type: "basic",
                iconUrl: "icon128.png",
                title: "Deep Work — Time is up",
                message: `Your temporary access to ${domain} has ended. Return to your task: ${grant.task}`,
                priority: 2
            }
        );

        return;
    }

    if (alarm.name !== "pomodoroPhase") return;

  const data = await chrome.storage.local.get(["pomodoro"]);
  const timer = data.pomodoro;
  if (!timer || !timer.running) return;

  if (timer.endAt && Date.now() < timer.endAt) {
    chrome.alarms.create("pomodoroPhase", { when: timer.endAt });
    return;
  }

  let phase = timer.phase;
  let completedFocusSessions = timer.completedFocusSessions || 0;

  if (phase === "focus") {
    completedFocusSessions += 1;
    phase = completedFocusSessions % (timer.cyclesBeforeLong || 4) === 0
      ? "longBreak"
      : "shortBreak";
  } else if (phase === "shortBreak") {
    phase = "focus";
  } else {
    phase = "focus";
  }

  const durationMinutes = phase === "focus"
    ? timer.focusMinutes
    : phase === "shortBreak"
      ? timer.shortBreakMinutes
      : timer.longBreakMinutes;

  const endAt = Date.now() + durationMinutes * 60 * 1000;

  const nextTimer = {
    ...timer,
    phase,
    completedFocusSessions,
    secondsLeft: durationMinutes * 60,
    endAt,
    running: true
  };

  await chrome.storage.local.set({
    pomodoro: nextTimer,
    focusMode: phase === "focus"
  });

  chrome.alarms.create("pomodoroPhase", { when: endAt });
  await enforceBlocking();

});

chrome.runtime.onMessage.addListener((message, sender, sendResponse) => {
    if (message.type !== "REQUEST_SOFT_ACCESS") {
        return;
    }

    (async () => {
        const domain = cleanDomain(message.domain);
        const task = String(message.task || "").trim();
        const durationMinutes = Number(message.durationMinutes);

        if (!domain || !task || task.length > 200) {
            throw new Error("Enter a valid website and task.");
        }

        if (
            !Number.isInteger(durationMinutes) ||
            durationMinutes < 5 ||
            durationMinutes > 60
        ) {
            throw new Error("Choose a duration between 5 and 60 minutes.");
        }

        const data = await chrome.storage.local.get([
            "websites",
            "focusMode"
        ]);

        if (!data.focusMode) {
            throw new Error("Focus Mode is not active.");
        }

        const websites = Array.isArray(data.websites)
            ? data.websites
            : [];

        const rule = findMatchingSite(domain, websites);

        if (!rule || rule.block_type !== "soft") {
            throw new Error("This website is not configured for Soft Block.");
        }

        const now = Date.now();
        const expiresAt = now + durationMinutes * 60 * 1000;

        const access = await getSoftBlockAccess();

        access[rule.domain] = {
            task,
            startedAt: now,
            expiresAt,
            durationMinutes,
            remindersShown: []
        };

        await chrome.storage.local.set({
            [SOFT_BLOCK_ACCESS_KEY]: access
        });

        chrome.alarms.create(
            `${SOFT_BLOCK_ALARM_PREFIX}${rule.domain}`,
            { when: expiresAt }
        );

        for (const percent of [25, 50, 75]) {
            const reminderAt = now +
                durationMinutes * 60 * 1000 * percent / 100;

            chrome.alarms.create(
                `${SOFT_BLOCK_REMINDER_PREFIX}${percent}:${rule.domain}`,
                { when: reminderAt }
            );
        }

        sendResponse({
            success: true,
            url: `https://${rule.domain}/`
        });
    })().catch((error) => {
        sendResponse({
            success: false,
            error: error.message || "Could not grant access."
        });
    });

    return true;
});
