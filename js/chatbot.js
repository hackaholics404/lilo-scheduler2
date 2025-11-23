// =======================
// LILO AI CHATBOT SYSTEM
// =======================

// Basic handles (may be null on pages that don't include chat UI)
const liloInput = document.getElementById("lilo-input");
const liloSend = document.getElementById("lilo-send");
const liloMessages = document.getElementById("lilo-messages");

// Firebase (from firebase-init.js)
const liloAuth = window.liloAuth || (window.firebase ? firebase.auth() : null);
const liloDb   = window.liloDb   || (window.firebase ? firebase.firestore() : null);

// DSA-style structures
// Queue: FIFO of incoming user messages
const liloMessageQueue = [];
// Stack: LIFO of actions (for undo)
const liloActionStack = [];

let lastAction = null; // also keep simple reference

// ---------------------------
// UI HELPERS
// ---------------------------

function liloAddMessage(text, sender = "lilo") {
  if (!liloMessages) return;
  const msg = document.createElement("div");
  msg.classList.add("message", sender);
  msg.innerHTML = `<div class="message-bubble">${text}</div>`;
  liloMessages.appendChild(msg);
  liloMessages.scrollTop = liloMessages.scrollHeight;
}

// Use animated reply if chatbot-animations.js exposes window.liloReply
function liloReplySmart(text) {
  if (window.liloReply) {
    window.liloReply(text);
  } else {
    liloAddMessage(text, "lilo");
  }
}

// ---------------------------
// SIMPLE NLP HELPERS
// ---------------------------

// basic time parser: "6pm", "6 pm", "18:30", "7:00 am"
function parseTimeFromText(text) {
  const timeRegex = /(\b\d{1,2}(:\d{2})?\s*(am|pm)\b|\b\d{1,2}:\d{2}\b)/i;
  const match = text.match(timeRegex);
  return match ? match[0].trim() : null;
}

// TODAY / TOMORROW
function parseDateFromText(text) {
  text = text.toLowerCase();
  const now = new Date();
  if (text.includes("tomorrow")) {
    const d = new Date(now);
    d.setDate(d.getDate() + 1);
    return d;
  }
  // default: today
  return now;
}

// RELATIVE OFFSET: "in 10 minutes", "in 2 hours"
function parseRelativeOffset(text) {
  const relRegex = /in\s+(\d+)\s*(minute|minutes|min|hour|hours|hr|hrs)\b/i;
  const match = text.match(relRegex);
  if (!match) return null;

  const qty = parseInt(match[1], 10);
  const unit = match[2].toLowerCase();
  if (!qty || qty <= 0) return null;

  let minutes = qty;
  if (unit.startsWith("hour") || unit.startsWith("hr")) {
    minutes = qty * 60;
  }
  return minutes * 60 * 1000; // ms
}

// Combine date + time string
function buildDate(dateBase, timeString) {
  const d = new Date(dateBase);
  if (!timeString) return d;

  let h = 9;
  let m = 0;
  let ts = timeString.toLowerCase().replace(/\s+/g, "");
  const ampmMatch = ts.match(/(am|pm)$/);
  let isPM = false;

  if (ampmMatch) {
    isPM = ampmMatch[1] === "pm";
    ts = ts.replace(/(am|pm)$/,"");
  }

  const parts = ts.split(":");
  h = parseInt(parts[0], 10);
  m = parts[1] ? parseInt(parts[1], 10) : 0;

  if (ampmMatch) {
    if (isPM && h < 12) h += 12;
    if (!isPM && h === 12) h = 0;
  }

  d.setHours(h, m, 0, 0);
  return d;
}

// Extract a title from the raw text
function extractTitle(text) {
  let cleaned = text.toLowerCase();
  cleaned = cleaned.replace(/^add\s+task\s+/,"");
  cleaned = cleaned.replace(/^add\s+/,"");
  cleaned = cleaned.replace(/^remind me to\s+/,"");
  cleaned = cleaned.replace(/^remind me\s+/,"");
  cleaned = cleaned.replace(/^set alarm\s+for\s+/,"");
  cleaned = cleaned.replace(/^set alarm\s+/,"");
  cleaned = cleaned.replace(/^wake me up\s+/,"");

  // remove time phrases
  cleaned = cleaned.replace(/\bat\b\s+\d{1,2}(:\d{2})?\s*(am|pm)?/gi, "");
  cleaned = cleaned.replace(/\btomorrow\b/gi, "");
  cleaned = cleaned.replace(/in\s+\d+\s*(minutes?|mins?|hours?|hrs?)/gi, "");

  cleaned = cleaned.trim() || "New Task";
  return cleaned.charAt(0).toUpperCase() + cleaned.slice(1);
}

// ---------------------------
// FIRESTORE HELPERS
// ---------------------------

async function createTodayTaskFromText(rawText) {
  if (!liloAuth || !liloDb) {
    liloReplySmart("Firebase not ready. Please refresh the page.");
    return;
  }
  const user = liloAuth.currentUser;
  if (!user) {
    liloReplySmart("Please log in so I can save tasks to your dashboard.");
    return;
  }

  const timeStr = parseTimeFromText(rawText);
  const dateBase = parseDateFromText(rawText);
  const when = buildDate(dateBase, timeStr || "9:00 am");
  const title = extractTitle(rawText);

  const docRef = await liloDb
    .collection("users")
    .doc(user.uid)
    .collection("todayTasks")
    .add({
      title,
      timeLabel: timeStr ? `${timeStr} (${when.toDateString()})` : when.toDateString(),
      when: firebase.firestore.Timestamp.fromDate(when),
      completed: false,
      createdAt: firebase.firestore.FieldValue.serverTimestamp()
    });

  lastAction = { type: "task-add", id: docRef.id, when, title };
  liloActionStack.push(lastAction);

  liloReplySmart(
    `Task added: <b>${title}</b> at <b>${timeStr || "your day"}</b>. It’s now on your dashboard.`
  );
}

// Alarm from ABSOLUTE time text
async function createAlarmFromText(rawText) {
  if (!liloAuth || !liloDb) {
    liloReplySmart("Firebase not ready. Please refresh the page.");
    return;
  }
  const user = liloAuth.currentUser;
  if (!user) {
    liloReplySmart("Please log in so I can save alarms.");
    return;
  }

  const timeStr = parseTimeFromText(rawText) || "6:00 am";
  const dateBase = parseDateFromText(rawText);
  const when = buildDate(dateBase, timeStr);
  const label = extractTitle(rawText);

  const docRef = await liloDb
    .collection("users")
    .doc(user.uid)
    .collection("alarms")
    .add({
      label,
      timeLabel: timeStr,
      when: firebase.firestore.Timestamp.fromDate(when),
      active: true,
      triggered: false,
      createdAt: firebase.firestore.FieldValue.serverTimestamp()
    });

  lastAction = { type: "alarm-add", id: docRef.id, when, label };
  liloActionStack.push(lastAction);

  liloReplySmart(`Alarm set: <b>${label}</b> at <b>${timeStr}</b>. I’ll remind you!`);
}

// Alarm from RELATIVE text: "wake me up in 10 minutes"
async function createAlarmFromRelative(rawText) {
  if (!liloAuth || !liloDb) {
    liloReplySmart("Firebase not ready. Please refresh the page.");
    return;
  }
  const user = liloAuth.currentUser;
  if (!user) {
    liloReplySmart("Please log in so I can save alarms.");
    return;
  }

  const offsetMs = parseRelativeOffset(rawText);
  if (!offsetMs) {
    // fallback to absolute if we can't parse
    return createAlarmFromText(rawText);
  }

  const when = new Date(Date.now() + offsetMs);
  const label = extractTitle(rawText);
  const timeLabel = when.toLocaleTimeString("en-IN", {
    hour: "2-digit",
    minute: "2-digit"
  });

  const docRef = await liloDb
    .collection("users")
    .doc(user.uid)
    .collection("alarms")
    .add({
      label,
      timeLabel,
      when: firebase.firestore.Timestamp.fromDate(when),
      active: true,
      triggered: false,
      createdAt: firebase.firestore.FieldValue.serverTimestamp()
    });

  lastAction = { type: "alarm-add", id: docRef.id, when, label };
  liloActionStack.push(lastAction);

  liloReplySmart(
    `Alarm set: <b>${label}</b> in <b>${Math.round(offsetMs / 60000)}</b> minutes (around ${timeLabel}).`
  );
}

// List upcoming alarms
async function listAlarms() {
  if (!liloAuth || !liloDb) {
    liloReplySmart("Firebase not ready. Please refresh the page.");
    return;
  }
  const user = liloAuth.currentUser;
  if (!user) {
    liloReplySmart("Please log in so I can read your alarms.");
    return;
  }

  const snap = await liloDb
    .collection("users")
    .doc(user.uid)
    .collection("alarms")
    .where("active", "==", true)
    .orderBy("when", "asc")
    .limit(5)
    .get();

  if (snap.empty) {
    liloReplySmart("You don't have any active alarms right now.");
    return;
  }

  let html = "Here are your next alarms:<br>";
  snap.forEach((doc) => {
    const data = doc.data();
    const whenDate = data.when?.toDate
      ? data.when.toDate().toLocaleString("en-IN")
      : "sometime soon";
    html += `• <b>${data.label || "Alarm"}</b> at <b>${data.timeLabel || whenDate}</b><br>`;
  });

  liloReplySmart(html);
}

// Summary of today's tasks
async function listTodayTasksSummary() {
  if (!liloAuth || !liloDb) {
    liloReplySmart("Firebase not ready. Please refresh the page.");
    return;
  }
  const user = liloAuth.currentUser;
  if (!user) {
    liloReplySmart("Please log in so I can see your tasks.");
    return;
  }

  const snap = await liloDb
    .collection("users")
    .doc(user.uid)
    .collection("todayTasks")
    .orderBy("createdAt", "asc")
    .get();

  if (snap.empty) {
    liloReplySmart('No tasks yet. Try: <b>add task study DSA at 7pm</b>.');
    return;
  }

  let total = 0;
  let completed = 0;
  let lines = "";
  snap.forEach((doc) => {
    total++;
    const d = doc.data();
    if (d.completed) completed++;
    lines += `• ${d.title || "Task"} – ${d.timeLabel || "Any time"}${d.completed ? " ✅" : ""}<br>`;
  });

  liloReplySmart(
    `You have <b>${total}</b> tasks today, <b>${completed}</b> done so far:<br>${lines}`
  );
}

// Undo: uses stack (LIFO)
async function undoLastAction() {
  if (!liloAuth || !liloDb) {
    liloReplySmart("Firebase not ready. Please refresh the page.");
    return;
  }

  const user = liloAuth.currentUser;
  if (!user) {
    liloReplySmart("Please log in so I can undo changes.");
    return;
  }

  const action = liloActionStack.pop() || lastAction;
  if (!action) {
    liloReplySmart("Nothing to undo right now.");
    return;
  }

  if (action.type === "task-add") {
    await liloDb
      .collection("users")
      .doc(user.uid)
      .collection("todayTasks")
      .doc(action.id)
      .delete();
    liloReplySmart("I removed the last task I added.");
  } else if (action.type === "alarm-add") {
    await liloDb
      .collection("users")
      .doc(user.uid)
      .collection("alarms")
      .doc(action.id)
      .delete();
    liloReplySmart("I removed the last alarm I created.");
  } else {
    liloReplySmart("I can only undo the last task or alarm that I created.");
  }

  lastAction = null;
}

// For now: simple messages for delete/edit
async function deleteTask(text) {
  liloReplySmart("Delete by chat is coming soon. For now, delete tasks from your dashboard.");
}

async function editTask(text) {
  liloReplySmart("Edit by chat is coming soon. You can still change them from the dashboard.");
}

// ---------------------------
// MAIN COMMAND HANDLER
// ---------------------------

async function liloHandleCommand(rawText) {
  const text = rawText.toLowerCase().trim();
  if (!text) return;

  // Store in FIFO queue (DSA-style)
  liloMessageQueue.push(rawText);

  // Undo
  if (text === "undo" || text === "ctrl+z" || text === "undo last") {
    return undoLastAction();
  }

  // Relative alarms: "wake me up in 10 minutes"
  if (
    text.includes("wake me up in") ||
    text.includes("alarm in") ||
    text.includes("remind me in")
  ) {
    return createAlarmFromRelative(rawText);
  }

  // Alarm-style absolute
  if (text.includes("set alarm") || text.includes("alarm for")) {
    return createAlarmFromText(rawText);
  }

  // Task-style
  if (
    text.startsWith("add ") ||
    text.startsWith("add task") ||
    text.includes("remind me to") ||
    text.startsWith("remind me ")
  ) {
    return createTodayTaskFromText(rawText);
  }

  // Show alarms
  if (
    text.includes("what alarms") ||
    text.includes("show alarms") ||
    text.includes("my alarms")
  ) {
    return listAlarms();
  }

  // Show today's tasks
  if (
    text.includes("what tasks") ||
    text.includes("today's tasks") ||
    text.includes("today tasks")
  ) {
    return listTodayTasksSummary();
  }

  // Delete / edit placeholders
  if (text.startsWith("delete ")) {
    return deleteTask(rawText);
  }

  if (text.startsWith("edit ")) {
    return editTask(rawText);
  }

  // Default help
  liloReplySmart(
    "I’m still learning. Try things like:<br>" +
    "• <b>Add task gym at 6pm</b><br>" +
    "• <b>Remind me to study tomorrow 7am</b><br>" +
    "• <b>Set alarm for wake up at 5:30am</b><br>" +
    "• <b>Wake me up in 10 minutes</b><br>" +
    "• <b>What alarms do I have?</b><br>" +
    "• <b>Undo</b>"
  );
}

// ---------------------------
// SEND / INPUT EVENTS
// ---------------------------

if (liloSend && liloInput) {
  liloSend.addEventListener("click", () => {
    const text = liloInput.value.trim();
    if (!text) return;
    liloAddMessage(text, "user");
    liloInput.value = "";
    liloHandleCommand(text);
  });

  liloInput.addEventListener("keydown", (e) => {
    if (e.key === "Enter") {
      e.preventDefault();
      liloSend.click();
    }
  });
}
