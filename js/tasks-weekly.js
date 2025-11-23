// frontend/js/tasks-weekly.js
const dbW = window.liloDb;
const authW = window.liloAuth;

const weeklyForm = document.getElementById("weekly-form");
const weeklyList = document.getElementById("weekly-list");
const weeklyEmpty = document.getElementById("weekly-empty");

async function loadWeeklyTasks() {
  const user = authW.currentUser;
  if (!user) return;

  const snap = await dbW
    .collection("users")
    .doc(user.uid)
    .collection("weeklySchedules")
    .orderBy("weekdayIndex", "asc")
    .orderBy("timeString", "asc")
    .get();

  weeklyList.innerHTML = "";
  if (snap.empty) {
    weeklyEmpty.style.display = "block";
    return;
  }

  weeklyEmpty.style.display = "none";

  snap.forEach(doc => {
    const d = doc.data();
    const row = document.createElement("div");
    row.className = "task-item";

    const content = document.createElement("div");
    content.className = "task-content";

    const title = document.createElement("div");
    title.className = "task-title";
    title.textContent = d.title;

    const time = document.createElement("div");
    time.className = "task-time";
    time.textContent = `${d.weekday} – ${d.timeString}`;

    content.appendChild(title);
    content.appendChild(time);

    const del = document.createElement("button");
    del.textContent = "Delete";
    del.style.background = "transparent";
    del.style.border = "none";
    del.style.color = "#ef4444";
    del.style.cursor = "pointer";

    del.onclick = async () => {
      await dbW
        .collection("users")
        .doc(user.uid)
        .collection("weeklySchedules")
        .doc(doc.id)
        .delete();
      loadWeeklyTasks();
    };

    row.appendChild(content);
    row.appendChild(del);
    weeklyList.appendChild(row);
  });
}

if (weeklyForm) {
  weeklyForm.addEventListener("submit", async e => {
    e.preventDefault();

    const weekday = document.getElementById("weekly-day").value;
    const title = document.getElementById("weekly-title").value.trim();
    const time = document.getElementById("weekly-time").value;

    const index = ["Monday","Tuesday","Wednesday","Thursday","Friday","Saturday","Sunday"].indexOf(weekday);

    const user = authW.currentUser;
    if (!user) return;

    await dbW
      .collection("users")
      .doc(user.uid)
      .collection("weeklySchedules")
      .add({
        title,
        weekday,
        weekdayIndex: index,
        timeString: time,
        createdAt: firebase.firestore.FieldValue.serverTimestamp()
      });

    weeklyForm.reset();
    loadWeeklyTasks();
  });

  authW.onAuthStateChanged(u => {
    if (u) loadWeeklyTasks();
  });
}
