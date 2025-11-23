// firebase-init.js
if (typeof firebaseConfig === "undefined") {
  console.error("firebaseConfig NOT FOUND — fix path in HTML");
} else {
  firebase.initializeApp(firebaseConfig);
  window.liloAuth = firebase.auth();
  window.liloDb = firebase.firestore();
  console.log("Firebase initialized");
}
