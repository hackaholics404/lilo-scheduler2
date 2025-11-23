// Smooth open / close + typing animation for Lilo

const bubble = document.getElementById("lilo-bubble");
const windowBox = document.getElementById("lilo-window");
const messagesBox = document.getElementById("lilo-messages");

// Safe: some pages (signup, etc.) don't have the chatbot UI
if (bubble && windowBox) {
  bubble.addEventListener("click", () => {
  windowBox.classList.toggle("open");
});
}

// Also allow Quick Add (on dashboard) to open chat
document.addEventListener("DOMContentLoaded", () => {
  const quickAdd = document.getElementById("quick-add-btn");
  if (quickAdd && windowBox) {
    quickAdd.addEventListener("click", () => {
      windowBox.classList.add("open");
    });
  }
});

// Typing animation
function liloTyping() {
  if (!messagesBox) return null;
  const typingMsg = document.createElement("div");
  typingMsg.className = "message lilo typing";
  typingMsg.innerHTML = `
    <div class="message-bubble">
      <span class="dot"></span><span class="dot"></span><span class="dot"></span>
    </div>`;
  messagesBox.appendChild(typingMsg);
  messagesBox.scrollTop = messagesBox.scrollHeight;
  return typingMsg;
}

// Expose reply helper for chatbot.js
window.liloReply = function(text) {
  const typing = liloTyping();
  if (!messagesBox) return;
  setTimeout(() => {
    if (typing) typing.remove();
    const msg = document.createElement("div");
    msg.className = "message lilo";
    msg.innerHTML = `<div class="message-bubble">${text}</div>`;
    messagesBox.appendChild(msg);
    messagesBox.scrollTop = messagesBox.scrollHeight;
  }, 900);
};
