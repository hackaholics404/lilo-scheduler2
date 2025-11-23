(function () {
  if (!window.firebase) return;

  const auth = firebase.auth();
  const db = firebase.firestore();

  const listEl = document.getElementById("alarms-list");
  const alarmAudio = new Audio("assets/sounds/alarm.mp3"); // create this file

  function renderEmpty() {
    if (!listEl) return;
    listEl.innerHTML = `
      <div class="task-item">
        <div class="task-content">
          <div class="task-title">No alarms yet</div>
          <div class="task-time">Use Lilo: "set alarm for wake up at 5:30am"</div>
        </div>
      </div>
    `;
  }

  function renderSnapshot(user, snapshot) {
    if (!listEl) return;
    listEl.innerHTML = "";

    if (snapshot.empty) {
      renderEmpty();
      return;
    }

    snapshot.forEach((doc) => {
      const data = doc.data();
      const row = document.createElement("div");
      row.className = "task-item";
      row.dataset.id = doc.id;

      const icon = document.createElement("div");
      icon.className = "task-checkbox" + (data.active ? " checked" : "");
      icon.innerHTML = `<i class="fas fa-bell"></i>`;

      const content = document.createElement("div");
      content.className = "task-content";

      const title = document.createElement("div");
      title.className = "task-title";
      title.textContent = data.label || "Alarm";

      const time = document.createElement("div");
      time.className = "task-time";
      const whenDate = data.when ? data.when.toDate() : null;
      time.textContent = whenDate
        ? `${data.timeLabel || ""} – ${whenDate.toDateString()}`
        : data.timeLabel || "No time";

      const delBtn = document.createElement("button");
      delBtn.textContent = "🗑️";
      delBtn.style.border = "none";
      delBtn.style.background = "transparent";
      delBtn.style.cursor = "pointer";
      delBtn.style.marginLeft = "8px";

      icon.addEventListener("click", async () => {
        const newState = !icon.classList.contains("checked");
        icon.classList.toggle("checked");
        await db
          .collection("users")
          .doc(user.uid)
          .collection("alarms")
          .doc(doc.id)
          .update({ active: newState });
      });

      delBtn.addEventListener("click", async () => {
        await db
          .collection("users")
          .doc(user.uid)
          .collection("alarms")
          .doc(doc.id)
          .delete();
      });

      content.appendChild(title);
      content.appendChild(time);
      row.appendChild(icon);
      row.appendChild(content);
      row.appendChild(delBtn);
      listEl.appendChild(row);
    });
  }

  // periodic check for near alarms
  let unsubscribeChecker = null;

  function startAlarmChecker(user) {
    if (!("Notification" in window)) return;
    Notification.requestPermission();

    if (unsubscribeChecker) unsubscribeChecker();

    // Listen to active, not-triggered alarms
    unsubscribeChecker = db
      .collection("users")
      .doc(user.uid)
      .collection("alarms")
      .where("active", "==", true)
      .where("triggered", "==", false)
      .onSnapshot((snapshot) => {
        const now = new Date();
        snapshot.forEach(async (doc) => {
          const data = doc.data();
          if (!data.when) return;
          const whenDate = data.when.toDate();
          const diff = whenDate - now;
          if (diff <= 0 && diff > -60 * 1000) {
            try {
              alarmAudio.play();
            } catch (e) {}
            if (Notification.permission === "granted") {
              new Notification("⏰ Alarm", {
                body: data.label || "Alarm time!",
              });
            } else {
              alert("Alarm: " + (data.label || "Alarm time!"));
            }
            await db
              .collection("users")
              .doc(user.uid)
              .collection("alarms")
              .doc(doc.id)
              .update({ triggered: true });
          }
        });
      });
  }

  auth.onAuthStateChanged((user) => {
    if (!listEl) return;
    if (!user) {
      renderEmpty();
      if (unsubscribeChecker) unsubscribeChecker();
      return;
    }

    db.collection("users")
      .doc(user.uid)
      .collection("alarms")
      .orderBy("when", "asc")
      .onSnapshot((snapshot) => {
        renderSnapshot(user, snapshot);
      });

    startAlarmChecker(user);
  });
})();
