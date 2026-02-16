// background.js
// Handles: timer engine, state sync, blocked sites, group mode, chat,
// leaderboard, AI summary + quiz via Cloudflare Worker.

const QUIZ_API_URL = "https://blockme-ai-quiz.parwathsrirajuk.workers.dev";
const DB_URL = "https://blockme-5c871-default-rtdb.firebaseio.com";

// --------------------------
// Persistent extension state
// --------------------------
let state = {
  status: "idle",
  focusMinutes: 25,
  shortBreak: 5,
  longBreak: 15,
  autoLoop: false,
  endsAt: 0,

  // Pomodoro cycle: current focus number (1–5) in the loop
  // 1–4 → short break, 5 → long break
  pomodoroCycle: 0,

  blocked: [],

  xp: 0,
  sessions: 0,
  streakDays: 0,
  todayXP: 0,
  lastSessionDate: null,

  studySubject: "",
  studyTopic: "",
  summaryPending: false
};

// Load saved state
chrome.storage.local.get("appState", (res) => {
  if (res.appState) state = res.appState;
  applyBlockingRules(); // load rules on startup
});

// Save state
function saveState() {
  chrome.storage.local.set({ appState: state });
}

// -----------------------------------------------------------------
// HELPER: FORCE-BLOCK ANY EXISTING OPEN TABS
// -----------------------------------------------------------------
function forceBlockOpenTabs() {
  if (state.status !== "focus") return;

  const blockedDomains = (state.blocked || []).map((b) => b.toLowerCase());

  chrome.tabs.query({}, (tabs) => {
    tabs.forEach((tab) => {
      if (!tab.url) return;
      const url = tab.url.toLowerCase();

      blockedDomains.forEach((domain) => {
        if (domain && url.includes(domain)) {
          chrome.tabs.update(tab.id, {
            url: chrome.runtime.getURL("blocked.html")
          });
        }
      });
    });
  });
}

// -------------------------------------------------
// BLOCKING ENGINE  (Chrome DeclarativeNetRequest)
// -------------------------------------------------
async function applyBlockingRules() {
  const rules = [];
  let id = 1;

  // Only redirect during focus mode
  if (state.status === "focus") {
    for (let domain of state.blocked || []) {
      if (!domain) continue;

      // Clean domain
      domain = domain.replace(/^https?:\/\//, "");

      rules.push({
        id: id++,
        priority: 1,
        action: {
          type: "redirect",
          redirect: {
            extensionPath: "/blocked.html"
          }
        },
        condition: {
          urlFilter: domain,
          resourceTypes: ["main_frame"]
        }
      });
    }
  }

  await chrome.declarativeNetRequest.updateDynamicRules({
    removeRuleIds: [...Array(500).keys()].map((i) => i + 1),
    addRules: rules
  });

  // Instantly block already open tabs when rules update
  forceBlockOpenTabs();
}

chrome.runtime.onInstalled.addListener(() => applyBlockingRules());
chrome.runtime.onStartup.addListener(() => applyBlockingRules());

// -------------------------------------------------
// Timer tick + auto-loop engine
// -------------------------------------------------
setInterval(() => {
  if (state.status === "focus" || state.status === "break") {
    const ms = state.endsAt - Date.now();

    if (ms <= 0) {
      // BREAK finished
      if (state.status === "break" && state.autoLoop) {
        // Move to next focus session in Pomodoro cycle
        if (!state.pomodoroCycle) {
          state.pomodoroCycle = 1;
        } else if (state.pomodoroCycle < 5) {
          state.pomodoroCycle += 1;
        } else {
          // After long break, restart cycle at 1
          state.pomodoroCycle = 1;
        }

        state.status = "focus";
        state.endsAt = Date.now() + state.focusMinutes * 60000;

        saveState();
        applyBlockingRules();
        forceBlockOpenTabs();
      } else {
        // FOCUS finished or break finished with no auto-loop
        finishSession();
      }
    }
  }

  chrome.runtime.sendMessage({ type: "state" });
}, 500);

// --------------------------------
// Finish session
// --------------------------------
function finishSession() {
  const isFocus = state.status === "focus";

  state.status = "idle";
  state.endsAt = 0;

  if (isFocus) {
    state.xp += 10;
    state.sessions += 1;

    const today = new Date().toDateString();
    const yesterday = new Date(Date.now() - 86400000).toDateString();

    if (state.lastSessionDate !== today) {
      if (state.lastSessionDate === yesterday) {
        state.streakDays += 1;
      } else {
        state.streakDays = 1;
      }
      state.lastSessionDate = today;
    }

    state.todayXP += state.focusMinutes;
    state.summaryPending = true;
    // NOTE: pomodoroCycle is managed when starting focus/break, not here
  }

  saveState();
  applyBlockingRules(); // remove redirect when session ends
}

// -------------------------------------------
// Cloudflare Worker Summary + Quiz
// -------------------------------------------
async function callWorkerAPI(subject, topic) {
  try {
    const res = await fetch(QUIZ_API_URL, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ subject, topic })
    });

    return await res.json();
  } catch (err) {
    return { ok: false, error: err.message };
  }
}

// ----------------------------------------------------
// Firebase REST helpers (Group Mode)
// ----------------------------------------------------
async function dbGet(path) {
  const res = await fetch(`${DB_URL}${path}.json`);
  if (!res.ok) return null;
  return await res.json();
}

async function dbPut(path, data) {
  await fetch(`${DB_URL}${path}.json`, {
    method: "PUT",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(data)
  });
}

async function dbPatch(path, data) {
  await fetch(`${DB_URL}${path}.json`, {
    method: "PATCH",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(data)
  });
}

async function dbDelete(path) {
  await fetch(`${DB_URL}${path}.json`, { method: "DELETE" });
}

// --------------------------------
// MESSAGE HANDLER
// --------------------------------
chrome.runtime.onMessage.addListener((msg, sender, sendResponse) => {
  // --- GET STATE ---
  if (msg.type === "getState") {
    sendResponse(state);
    return true;
  }

  // --- UPDATE SETTINGS ---
  if (msg.type === "updateSettings") {
    Object.assign(state, msg.patch);
    saveState();
    applyBlockingRules(); // also force-block open tabs
    sendResponse({ ok: true });
    return true;
  }

  // --- START ---
  if (msg.type === "start") {
    state.status = "focus";
    state.endsAt = Date.now() + state.focusMinutes * 60000;

    // When user starts with auto-loop enabled, we consider this a fresh cycle
    if (state.autoLoop) {
      state.pomodoroCycle = 1;
    } else {
      state.pomodoroCycle = 0;
    }

    saveState();
    applyBlockingRules();
    forceBlockOpenTabs();
    sendResponse({ ok: true });
    return true;
  }

  // --- PAUSE ---
  if (msg.type === "pause") {
    if (state.status === "focus" || state.status === "break") {
      state.status = "paused";
      state.endsAt = state.endsAt - Date.now();
    }
    saveState();
    applyBlockingRules();
    sendResponse({ ok: true });
    return true;
  }

  // --- RESUME ---
  if (msg.type === "resume") {
    if (state.status === "paused") {
      state.status = "focus";
      state.endsAt = Date.now() + state.endsAt;
    }
    saveState();
    applyBlockingRules();
    forceBlockOpenTabs();
    sendResponse({ ok: true });
    return true;
  }

  // --- RESET ---
  if (msg.type === "reset") {
    state.status = "idle";
    state.endsAt = 0;
    state.pomodoroCycle = 0;
    state.summaryPending = false;
    saveState();
    applyBlockingRules();
    sendResponse({ ok: true });
    return true;
  }

  // -------------------------
  // BLOCKLIST MANAGEMENT
  // -------------------------
  if (msg.type === "addBlocked") {
    state.blocked.push(msg.domain);
    saveState();
    applyBlockingRules();
    forceBlockOpenTabs();
    sendResponse({ ok: true });
    return true;
  }

  if (msg.type === "removeBlocked") {
    state.blocked = state.blocked.filter((d) => d !== msg.domain);
    saveState();
    applyBlockingRules();
    sendResponse({ ok: true });
    return true;
  }

  if (msg.type === "setBlockedList") {
    state.blocked = msg.blocked;
    saveState();
    applyBlockingRules();
    forceBlockOpenTabs();
    sendResponse({ ok: true });
    return true;
  }

  // ----------------------------------------------
  // AI SUMMARY + QUIZ
  // ----------------------------------------------
  if (msg.type === "generateSummary") {
    const subject = msg.subject || "General";
    const topic = msg.topic || "Topic";

    callWorkerAPI(subject, topic).then((data) => {
      if (!data.ok) {
        sendResponse({ ok: false, error: data.error });
      } else {
        sendResponse({
          ok: true,
          summary: data.data.summary,
          quiz: data.data.quiz
        });
      }
    });

    return true;
  }

  // ----------------------------------------------
  // SUMMARY CLOSED → CONTINUE POMODORO (AUTO-LOOP)
  // ----------------------------------------------
  if (msg.type === "summaryClosed") {
    // If auto-loop is off, closing summary does nothing to the timer
    if (!state.autoLoop) {
      sendResponse({ ok: true });
      return true;
    }

    // If pomodoroCycle hasn't been set yet, start from 1
    if (!state.pomodoroCycle) {
      state.pomodoroCycle = 1;
    }

    // For focus sessions:
    // Cycle 1–4 → short break, 5 → long break
    const isLongBreak = state.pomodoroCycle >= 5;

    state.status = "break";
    state.endsAt =
      Date.now() +
      (isLongBreak ? state.longBreak * 60000 : state.shortBreak * 60000);

    saveState();
    applyBlockingRules();
    // No forceBlockOpenTabs here (break time is allowed anywhere)

    sendResponse({ ok: true });
    return true;
  }

  return true;
});
