// Firestore-backed Today To-Do list
// SAFE: only touches the first .task-list (Wake Up To-Do)

(function() {
  if (!window.firebase) return;

  const auth = firebase.auth();
  const db = firebase.firestore();

  // Helper: get first task-list (today card)
  function getTodayListEl() {
    const lists = document.querySelectorAll(".task-list");
    if (!lists.length) return null;
    return lists[0]; // first card's list
  }

  async function loadTodayTasks(user) {
    const listEl = getTodayListEl();
    if (!listEl || !user) return;

    // Clear existing UI
    listEl.innerHTML = "";

    const snap = await db
      .collection("users")
      .doc(user.uid)
      .collection("todayTasks")
      .orderBy("createdAt", "asc")
      .get();

    if (snap.empty) {
      // Show placeholder if no tasks
      listEl.innerHTML = `
        <div class="task-item">
          <div class="task-content">
            <div class="task-title">No tasks yet</div>
            <div class="task-time">Add tasks using Lilo or Firestore.</div>
          </div>
        </div>
      `;
      return;
    }

    snap.forEach(doc => {
      const data = doc.data();

      const wrapper = document.createElement("div");
      wrapper.className = "task-item";
      wrapper.dataset.id = doc.id;

      const checkbox = document.createElement("div");
      checkbox.className = "task-checkbox" + (data.completed ? " checked" : "");
      checkbox.innerHTML = `<i class="fas fa-check"></i>`;

      const content = document.createElement("div");
      content.className = "task-content";

      const title = document.createElement("div");
      title.className = "task-title";
      title.textContent = data.title || "Untitled task";

      const time = document.createElement("div");
      time.className = "task-time";
      time.textContent = data.timeLabel || "Any time";

      content.appendChild(title);
      content.appendChild(time);

      // Click checkbox to toggle complete
      checkbox.addEventListener("click", async () => {
        const newState = !checkbox.classList.contains("checked");
        checkbox.classList.toggle("checked");

        await db
          .collection("users")
          .doc(user.uid)
          .collection("todayTasks")
          .doc(doc.id)
          .update({ completed: newState });
      });

      wrapper.appendChild(checkbox);
      wrapper.appendChild(content);
      listEl.appendChild(wrapper);
    });
  }

  // So chatbot (later) can add tasks programmatically:
  window.liloTasks = window.liloTasks || {};
  window.liloTasks.addTodayTask = async function(title, timeLabel) {
    const user = auth.currentUser;
    if (!user) return;

    await db
      .collection("users")
      .doc(user.uid)
      .collection("todayTasks")
      .add({
        title: title || "Untitled task",
        timeLabel: timeLabel || "Any time",
        completed: false,
        createdAt: firebase.firestore.FieldValue.serverTimestamp()
      });

    loadTodayTasks(user);
  };

  // Listen for login, then load tasks
  auth.onAuthStateChanged(user => {
    if (user) {
      loadTodayTasks(user);
    }
  });

})();
// Firestore-backed "Wake Up To-Do List"
// Uses the FIRST .task-list in dashboard

(function () {
  if (!window.firebase) return;

  const auth = firebase.auth();
  const db = firebase.firestore();

  function getTodayListEl() {
    const lists = document.querySelectorAll(".task-list");
    if (!lists.length) return null;
    return lists[0]; // first card is today's tasks
  }

  function renderEmpty(listEl) {
    listEl.innerHTML = `
      <div class="task-item">
        <div class="task-content">
          <div class="task-title">No tasks yet</div>
          <div class="task-time">Ask Lilo: "add task gym at 6pm"</div>
        </div>
      </div>
    `;
  }

  function renderSnapshot(user, snapshot) {
    const listEl = getTodayListEl();
    if (!listEl) return;

    listEl.innerHTML = "";

    if (snapshot.empty) {
      renderEmpty(listEl);
      return;
    }

    snapshot.forEach((doc) => {
      const data = doc.data();
      const row = document.createElement("div");
      row.className = "task-item";
      row.dataset.id = doc.id;

      const checkbox = document.createElement("div");
      checkbox.className =
        "task-checkbox" + (data.completed ? " checked" : "");
      checkbox.innerHTML = `<i class="fas fa-check"></i>`;

      const content = document.createElement("div");
      content.className = "task-content";
      const title = document.createElement("div");
      title.className = "task-title";
      title.textContent = data.title || "Untitled task";
      const time = document.createElement("div");
      time.className = "task-time";
      time.textContent = data.timeLabel || "Any time";

      content.appendChild(title);
      content.appendChild(time);

      checkbox.addEventListener("click", async () => {
        const newState = !checkbox.classList.contains("checked");
        checkbox.classList.toggle("checked");

        await db
          .collection("users")
          .doc(user.uid)
          .collection("todayTasks")
          .doc(doc.id)
          .update({ completed: newState });
      });

      row.appendChild(checkbox);
      row.appendChild(content);
      listEl.appendChild(row);
    });
  }

  auth.onAuthStateChanged((user) => {
    const listEl = getTodayListEl();
    if (!user || !listEl) {
      if (listEl) renderEmpty(listEl);
      return;
    }

    db.collection("users")
      .doc(user.uid)
      .collection("todayTasks")
      .orderBy("createdAt", "asc")
      .onSnapshot((snapshot) => {
        renderSnapshot(user, snapshot);
      });
  });
})();
