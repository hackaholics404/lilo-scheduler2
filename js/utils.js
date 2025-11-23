/****************************************************
 * AUTH.JS — FINAL VERSION
 * Works for: index.html (login), signup.html,
 * and protects: dashboard, weekly, monthly, yearly
 ****************************************************/

// Use Firebase compat globals (from CDN scripts)
const auth = firebase.auth();
const db = firebase.firestore();

/* -----------------------------
   Redirect helpers
----------------------------- */
function gotoDashboard() {
  window.location.href = "dashboard.html";
}

function gotoLogin() {
  window.location.href = "index.html";
}

/* -----------------------------
   Global auth state
----------------------------- */
auth.onAuthStateChanged((user) => {
  const path = window.location.pathname;

  const onLogin =
    path.endsWith("index.html") ||
    path.endsWith("login.html") ||
    path.endsWith("/frontend/") ||
    path.endsWith("/frontend");
  const onSignup = path.endsWith("signup.html");

  const onProtected =
    path.endsWith("dashboard.html") ||
    path.endsWith("weekly.html") ||
    path.endsWith("monthly.html") ||
    path.endsWith("yearly.html");

  // If not logged in and on protected page → go login
  if (!user && onProtected) {
    gotoLogin();
    return;
  }

  // If logged in and on login/signup → go dashboard
  if (user && (onLogin || onSignup)) {
    gotoDashboard();
    return;
  }

  // Fill dashboard user info
  if (user) {
    const initials = (user.displayName || user.email || "U")
      .charAt(0)
      .toUpperCase();

    const avatar = document.getElementById("user-avatar");
    const pAvatar = document.getElementById("panel-avatar");
    const pName = document.getElementById("panel-name");
    const pEmail = document.getElementById("panel-email");
    const pId = document.getElementById("panel-id");

    if (avatar) avatar.textContent = initials;
    if (pAvatar) pAvatar.textContent = initials;
    if (pName) pName.textContent = user.displayName || "Lilo User";
    if (pEmail) pEmail.textContent = user.email || "";
    if (pId) pId.textContent = user.uid;
  }
});

/* -----------------------------
   Signup form
----------------------------- */
const signupForm = document.getElementById("signup-form");
if (signupForm) {
  signupForm.addEventListener("submit", async (e) => {
    e.preventDefault();

    const name = document.getElementById("signup-name").value.trim();
    const email = document.getElementById("signup-email").value.trim();
    const password = document.getElementById("signup-password").value;
    const msg = document.getElementById("signup-message");

    msg.style.display = "none";

    try {
      const cred = await auth.createUserWithEmailAndPassword(email, password);
      await cred.user.updateProfile({ displayName: name });

      await db.collection("users").doc(cred.user.uid).set({
        name,
        email,
        createdAt: new Date()
      });

      msg.textContent = "Account created! Redirecting...";
      msg.className = "msg success";
      msg.style.display = "block";

      setTimeout(gotoDashboard, 800);
    } catch (err) {
      msg.textContent = err.message;
      msg.className = "msg error";
      msg.style.display = "block";
    }
  });
}

/* -----------------------------
   Login form
----------------------------- */
const loginForm = document.getElementById("login-form");
if (loginForm) {
  loginForm.addEventListener("submit", async (e) => {
    e.preventDefault();

    const email = document.getElementById("login-email").value.trim();
    const password = document.getElementById("login-password").value;
    const msg = document.getElementById("login-message");

    msg.style.display = "none";

    try {
      await auth.signInWithEmailAndPassword(email, password);

      msg.textContent = "Logging in...";
      msg.className = "msg success";
      msg.style.display = "block";

      setTimeout(gotoDashboard, 600);
    } catch (err) {
      msg.textContent = err.message;
      msg.className = "msg error";
      msg.style.display = "block";
    }
  });
}

/* -----------------------------
   Logout button
----------------------------- */
const logoutBtn = document.getElementById("logout-btn");
if (logoutBtn) {
  logoutBtn.addEventListener("click", async () => {
    await auth.signOut();
    gotoLogin();
  });
}
