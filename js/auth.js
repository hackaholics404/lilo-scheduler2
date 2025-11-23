/****************************************************
 * AUTH.JS — FINAL CLEAN SINGLE VERSION
 * Works on: index.html, signup.html, dashboard + schedules
 ****************************************************/
(() => {
  // Use Firebase from firebase-init.js (window.liloAuth / window.liloDb)
  // Use Firebase instance from firebase-init.js ONLY
  // Use Firebase from firebase-init.js only
  const auth = window.liloAuth;
  const db   = window.liloDb;

  if (!auth) console.error("AUTH not loaded — firebase-init.js failed");
  if (!db) console.error("DB not loaded — firebase-init.js failed");



  /* --------- Redirect helpers --------- */
  function gotoDashboard() {
    window.location.href = "dashboard.html";
  }

  function gotoLogin() {
    window.location.href = "index.html";
  }

  /* --------- Auth state listener --------- */
  auth.onAuthStateChanged((user) => {
    const path = location.pathname;

    const isLogin  = path.endsWith("index.html") || path.endsWith("login.html");
    const isSignup = path.endsWith("signup.html");
    const isProtected =
      path.endsWith("dashboard.html") ||
      path.endsWith("weekly.html") ||
      path.endsWith("monthly.html") ||
      path.endsWith("yearly.html") ||
      path.endsWith("alarms.html");

    // Not logged in → block protected pages
    if (!user && isProtected) {
      return gotoLogin();
    }

    // Logged in → push away from login/signup
    if (user && (isLogin || isSignup)) {
      return gotoDashboard();
    }

    // Fill dashboard user info if elements exist
    if (user) {
      const initials = (user.displayName || user.email || "U")[0].toUpperCase();

      const avatar  = document.getElementById("user-avatar");
      const pAvatar = document.getElementById("panel-avatar");
      const pName   = document.getElementById("panel-name");
      const pEmail  = document.getElementById("panel-email");
      const pId     = document.getElementById("panel-id");

      if (avatar)  avatar.textContent  = initials;
      if (pAvatar) pAvatar.textContent = initials;
      if (pName)   pName.textContent   = user.displayName || "Lilo User";
      if (pEmail)  pEmail.textContent  = user.email;
      if (pId)     pId.textContent     = user.uid;
    }
  });

  /* --------- SIGNUP --------- */
  const signupForm = document.getElementById("signup-form");
  if (signupForm) {
    signupForm.addEventListener("submit", async (e) => {
      e.preventDefault();

      const name     = document.getElementById("signup-name").value.trim();
      const email    = document.getElementById("signup-email").value.trim();
      const password = document.getElementById("signup-password").value;
      const msg      = document.getElementById("signup-message");

      msg.style.display = "none";

      try {
        const cred = await auth.createUserWithEmailAndPassword(email, password);
        await cred.user.updateProfile({ displayName: name });

        await db.collection("users").doc(cred.user.uid).set({
          name,
          email,
          createdAt: new Date()
        });

        msg.textContent   = "Account created! Redirecting…";
        msg.className     = "msg success";
        msg.style.display = "block";

        setTimeout(gotoDashboard, 800);
      } catch (err) {
        msg.textContent   = err.message;
        msg.className     = "msg error";
        msg.style.display = "block";
      }
    });
  }

  /* --------- LOGIN --------- */
  const loginForm = document.getElementById("login-form");
  if (loginForm) {
    loginForm.addEventListener("submit", async (e) => {
      e.preventDefault();

      const email    = document.getElementById("login-email").value.trim();
      const password = document.getElementById("login-password").value.trim();
      const msg      = document.getElementById("login-message");

      msg.style.display = "none";

      try {
        await auth.signInWithEmailAndPassword(email, password);
        msg.textContent   = "Logging in…";
        msg.className     = "msg success";
        msg.style.display = "block";
        setTimeout(gotoDashboard, 600);
      } catch (err) {
        msg.textContent   = err.message;
        msg.className     = "msg error";
        msg.style.display = "block";
      }
    });
  }

  /* --------- LOGOUT --------- */
  const logoutBtn = document.getElementById("logout-btn");
  if (logoutBtn) {
    logoutBtn.addEventListener("click", async () => {
      await auth.signOut();
      gotoLogin();
    });
  }
})();
