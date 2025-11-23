async function undoLastAction() {
    if (!lastAction) {
        return liloAddMessage("Nothing to undo!");
    }

    if (lastAction.type === "delete") {
        // Restore deleted task
        await db.collection("users").doc(userId)
            .collection("tasks").doc("today").collection("items")
            .doc(lastAction.taskId).set(lastAction.oldData);

        liloAddMessage("I restored the last deleted task ✔");
    }

    lastAction = null;
    loadTodayTasks();
}
