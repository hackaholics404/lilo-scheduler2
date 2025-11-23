document.addEventListener("DOMContentLoaded", () => {
    const settingsBtn = document.querySelector(".nav-item:nth-child(5)");
    const panel = document.getElementById("settings-panel");
    const closeBtn = document.getElementById("settings-close");

    // Open panel
    settingsBtn.addEventListener("click", () => {
        panel.classList.add("open");
    });

    // Close panel
    closeBtn.addEventListener("click", () => {
        panel.classList.remove("open");
    });

    // Close when clicking outside
    document.addEventListener("click", (e) => {
        if (!panel.contains(e.target) && 
            !settingsBtn.contains(e.target) &&
            panel.classList.contains("open")) {
            panel.classList.remove("open");
        }
    });

    // Put user details from Firebase
    firebase.auth().onAuthStateChanged((user) => {
        if (user) {
            document.getElementById("settings-email").textContent = user.email;
            document.getElementById("settings-uid").textContent = user.uid;
        }
    });
});
