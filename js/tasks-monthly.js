// frontend/js/tasks-monthly.js
const dbM = window.liloDb;
const authM = window.liloAuth;

const monthlyForm = document.getElementById("monthly-form");
const monthlyList = document.getElementById("monthly-list");
const monthlyEmpty = document.getElementById("monthly-empty");

async function loadMonthlyTasks() {
  const user = authM.currentUser;
  if (!user) return;

  const snap = await dbM
    .collection("users")
    .doc(user.uid)
    .collection("monthlySchedules")
    .orderBy("monthIndex", "asc")
    .orderBy("day", "asc")
    .orderBy("timeString", "asc")
    .get();

  monthlyList.innerHTML = "";
  if (snap.empty) {
    monthlyEmpty.style.display = "block";
    return;
  }
  monthlyEmpty.style.display = "none";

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
    time.textContent = `${d.month} ${d.day} • ${d.timeString}`;

    content.appendChild(title);
    content.appendChild(time);

    const del = document.createElement("button");
    del.textContent = "Delete";
    del.style.background = "transparent";
    del.style.color = "#ef4444";
    del.style.border = "none";
    del.style.cursor = "pointer";

    del.onclick = async () => {
      await dbM
        .collection("users")
        .doc(user.uid)
        .collection("monthlySchedules")
        .doc(doc.id)
        .delete();
      loadMonthlyTasks();
    };

    row.appendChild(content);
    row.appendChild(del);
    monthlyList.appendChild(row);
  });
}

if (monthlyForm) {
  monthlyForm.addEventListener("submit", async e => {
    e.preventDefault();

    const month = document.getElementById("monthly-month").value;
    const day = parseInt(document.getElementById("monthly-day").value);
    const title = document.getElementById("monthly-title").value.trim();
    const time = document.getElementById("monthly-time").value;

    const monthIndex = [
      "January","February","March","April","May","June",
      "July","August","September","October","November","December"
    ].indexOf(month);

    const user = authM.currentUser;
    if (!user) return;

    await dbM
      .collection("users")
      .doc(user.uid)
      .collection("monthlySchedules")
      .add({
        month,
        monthIndex,
        day,
        title,
        timeString: time,
        createdAt: firebase.firestore.FieldValue.serverTimestamp()
      });

    monthlyForm.reset();
    loadMonthlyTasks();
  });

  authM.onAuthStateChanged(u => {
    if (u) loadMonthlyTasks();
  });
}
