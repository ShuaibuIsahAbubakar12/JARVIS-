const $ = (id) => document.getElementById(id);

const messages = $("messages");
const form = $("chatForm");
const input = $("messageInput");
const reactor = $("reactor");

let recognition = null;
let listening = false;
let handsFree = false;
let isSending = false;
let conversationHistory = [];
const MAX_HISTORY_MESSAGES = 20;

function setStatus(status) {
  const state = $("reactorState");

  if (state) {
    state.textContent = status;
  }

  if (reactor) {
    reactor.dataset.state = status.toLowerCase();
  }
}

function addMessage(text, sender = "assistant") {
  if (!messages) return;

  const message = document.createElement("div");

  message.className = `message ${sender}`;
  message.textContent = text;

  messages.appendChild(message);

  messages.scrollTop = messages.scrollHeight;

  return message;
}
    );

    function speakText(text) {

if (!("speechSynthesis" in window)) return;

window.speechSynthesis.cancel();

let cleanText = String(text);

cleanText = cleanText.replace(/"[\s\S]*?"/g, " ");
cleanText = cleanText.replace(/^#{1,6}\s*/gm, "");
cleanText = cleanText.replaceAll("**", "");
cleanText = cleanText.replaceAll("*", "");
cleanText = cleanText.replaceAll("__", "");
cleanText = cleanText.replaceAll("`", "");
cleanText = cleanText.replaceAll("|", ", ");
cleanText = cleanText.replace(/\s+/g, " ").trim();

const speech = new SpeechSynthesisUtterance(cleanText);

speech.lang = "en-US";
speech.rate = 0.92;
speech.pitch = 0.95;
speech.volume = 1;

speech.onstart = () => setStatus("SPEAKING");
speech.onend = () => setStatus("STANDBY");
speech.onerror = () => setStatus("STANDBY");

window.speechSynthesis.speak(speech);
    }


function updateClock() {

  const now = new Date();

  if ($("clock")) {

    $("clock").textContent =
      now.toLocaleTimeString("en-US", {
        hour: "2-digit",
        minute: "2-digit",
        second: "2-digit"
      });

  }

  if ($("dateLabel")) {

    $("dateLabel").textContent =
      now.toLocaleDateString("en-US", {
        weekday: "long",
        year: "numeric",
        month: "long",
        day: "numeric"
      });

  }

}

updateClock();

setInterval(updateClock, 1000);

async function checkConnection() {

  try {

    const response = await fetch("/api/health");

    const data = await response.json();

    if (!response.ok || data.status !== "ok") {
      throw new Error("Server unavailable");
    }

    if ($("connection")) {
      $("connection").textContent =
        data.aiConfigured
          ? "AI SYSTEM ONLINE"
          : "AI KEY NOT CONFIGURED";
    }

  } catch (error) {

    console.error(error);

    if ($("connection")) {
      $("connection").textContent =
        "CONNECTION OFFLINE";
    }

  }

}

function initializeJarvis() {

  setStatus("STANDBY");

  if ($("greeting")) {
    $("greeting").textContent =
      "Good day. I am JARVIS.";
  }

  if ($("subtitle")) {
    $("subtitle").textContent =
      "Your personal AI assistant.";
  }

  if (messages && messages.children.length === 0) {

    addMessage(
      "JARVIS systems online. How may I assist you?",
      "assistant"
    );

  }

  checkConnection();

}

initializeJarvis();

console.log("JARVIS SYSTEM INITIALIZED");
