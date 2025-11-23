// frontend/js/tasks-yearly.js
const dbY = window.liloDb;
const authY = window.liloAuth;

const yearlyForm = document.getElementById("yearly-form");
const yearlyList = document.getElementById("yearly-list");
const yearlyEmpty = document.getElementById("yearly-empty");

async function loadYearlyTasks() {
  const user = authY.currentUser;
  if (!user || !yearlyList) return;

  const snap = await dbY
    .collection("users")
    .doc(user.uid)
    .collection("yearlySchedules")
    .orderBy("triggerAt", "asc") // FIFO by time
    .get();

  yearlyList.innerHTML = "";
  if (snap.empty) {
    if (yearlyEmpty) yearlyEmpty.style.display = "block";
    return;
  }
  if (yearlyEmpty) yearlyEmpty.style.display = "none";

  snap.forEach((doc) => {
    const d = doc.data();
    const row = document.createElement("div");
    row.className = "task-item";
    row.dataset.id = doc.id;

    const content = document.createElement("div");
    content.className = "task-content";

    const title = document.createElement("div");
    title.className = "task-title";
    title.textContent = d.title;

    const dt = d.triggerAt?.toDate
      ? d.triggerAt.toDate().toLocaleString()
      : d.datetimeString || "";

    const time = document.createElement("div");
    time.className = "task-time";
    time.textContent = dt;

    content.appendChild(title);
    content.appendChild(time);

    const deleteBtn = document.createElement("button");
    deleteBtn.textContent = "Delete";
    deleteBtn.style.border = "none";
    deleteBtn.style.background = "transparent";
    deleteBtn.style.color = "#ef4444";
    deleteBtn.style.cursor = "pointer";
    deleteBtn.style.fontSize = "12px";

    deleteBtn.addEventListener("click", async () => {
      await dbY
        .collection("users")
        .doc(user.uid)
        .collection("yearlySchedules")
        .doc(doc.id)
        .delete();
      loadYearlyTasks();
    });

    row.appendChild(content);
    row.appendChild(deleteBtn);
    yearlyList.appendChild(row);
  });
}

if (yearlyForm) {
  yearlyForm.addEventListener("submit", async (e) => {
    e.preventDefault();
    const titleEl = document.getElementById("yearly-title");
    const dtEl = document.getElementById("yearly-datetime");
    const title = titleEl.value.trim();
    const dtVal = dtEl.value;
    if (!title || !dtVal) return;

    const user = authY.currentUser;
    if (!user) return;

    const dateObj = new Date(dtVal);

    await dbY
      .collection("users")
      .doc(user.uid)
      .collection("yearlySchedules")
      .add({
        title,
        triggerAt: firebase.firestore.Timestamp.fromDate(dateObj),
        datetimeString: dateObj.toISOString(),
        createdAt: firebase.firestore.FieldValue.serverTimestamp()
      });

    titleEl.value = "";
    dtEl.value = "";
    loadYearlyTasks();
  });

  window.addEventListener("load", () => {
    const unsub = authY.onAuthStateChanged((u) => {
      if (u) loadYearlyTasks();
      unsub();
    });
  });
}
