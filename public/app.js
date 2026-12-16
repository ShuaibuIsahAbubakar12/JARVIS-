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
function speakText(text) {

  if (!("speechSynthesis" in window)) return;

  window.speechSynthesis.cancel();

  let cleanText = String(text);

  cleanText = cleanText.replace(/```[\s\S]*?```/g, " ");

  cleanText = cleanText.replace(/^#{1,6}\s*/gm, "");

  cleanText = cleanText.replace(/\*\*(.*?)\*\*/g, "$1");
  cleanText = cleanText.replace(/\*(.*?)\*/g, "$1");

  cleanText = cleanText.replace(/`([^`]+)`/g, "$1");

  cleanText = cleanText.replace(
    /\b(19|20)(\d{2})s\s*[-–—]\s*(\d{2})s\b/gi,
    "$1$2s to $1$3s"
  );

  cleanText = cleanText.replace(
    /(\d+)\s*[-–—]\s*(\d+)/g,
    "$1 to $2"
  );

  cleanText = cleanText.replace(/\|/g, ", ");

  cleanText = cleanText.replace(/\s*[-–—]\s*/g, ", ");

  cleanText = cleanText.replace(/^[•*]\s*/gm, "");

  cleanText = cleanText.replace(/\s+/g, " ").trim();

  const speech = new SpeechSynthesisUtterance(cleanText);

  speech.lang = "en-US";
  speech.rate = 0.95;
  speech.pitch = 1;
  speech.volume = 1;

  speech.onstart = () => setStatus("SPEAKING");

  speech.onend = () => setStatus("STANDBY");

  speech.onerror = () => setStatus("STANDBY");

  window.speechSynthesis.speak(speech);
}

async function sendMessage(text) {
  if (!text.trim() || isSending) return;

  isSending = true;

  addMessage(text, "user");

  input.value = "";

  setStatus("PROCESSING");

  const loading = addMessage("JARVIS is thinking...", "assistant");

  try {

    const response = await fetch("/api/chat", {
      method: "POST",

      headers: {
        "Content-Type": "application/json"
      },

      body: JSON.stringify({
  message: text,
  history: conversationHistory
})
    });

    const data = await response.json();

    if (!response.ok) {
      throw new Error(data.error || "AI request failed.");
    }

    const reply = data.reply;
    conversationHistory.push(
  { role: "user", content: text },
  { role: "assistant", content: reply }
);

conversationHistory = conversationHistory.slice(
  -MAX_HISTORY_MESSAGES
);

    if (!reply) {
      throw new Error("JARVIS returned an empty response.");
    }

    const formattedReply = reply
  .replace(/\*\*(.*?)\*\*/g, "$1")
  .replace(/\*(.*?)\*/g, "$1")
  .replace(/__(.*?)__/g, "$1")
  .replace(/~~(.*?)~~/g, "$1");

loading.textContent = formattedReply;

    setStatus("STANDBY");

    speakText(reply);

  } catch (error) {

    console.error("JARVIS ERROR:", error);

    loading.textContent =
      "Sorry, something went wrong. " + error.message;

    setStatus("ERROR");

  } finally {

    isSending = false;

  }
}


if (form) {

  form.addEventListener("submit", (event) => {

    event.preventDefault();

    const text = input.value.trim();

    if (!text) return;

    sendMessage(text);

  });

}

const SpeechRecognition =
  window.SpeechRecognition ||
  window.webkitSpeechRecognition;

if (SpeechRecognition) {

  recognition = new SpeechRecognition();

  recognition.lang = "en-US";
  recognition.continuous = false;
  recognition.interimResults = false;

  recognition.onstart = () => {

    listening = true;

    setStatus("LISTENING");

    if ($("voiceNote")) {
      $("voiceNote").textContent = "Listening...";
    }

  };

  recognition.onresult = (event) => {

    const spokenText =
      event.results[0][0].transcript;

    input.value = spokenText;

    if (handsFree) {
      sendMessage(spokenText);
    }

  };

  recognition.onerror = (event) => {

    console.error("VOICE ERROR:", event.error);

    setStatus("STANDBY");

    if ($("voiceNote")) {
      $("voiceNote").textContent =
        "Voice recognition error: " + event.error;
    }

  };

  recognition.onend = () => {

    listening = false;

    if (!isSending) {
      setStatus("STANDBY");
    }

  };

}

if ($("voiceButton")) {

  $("voiceButton").addEventListener("click", () => {

    if (!recognition) {

      $("voiceNote").textContent =
        "Speech recognition is not supported.";

      return;

    }

    if (listening) {

      recognition.stop();

      return;

    }

    handsFree = true;

    recognition.start();

  });

}


if ($("clearButton")) {

  $("clearButton").addEventListener("click", () => {

    if (messages) {
      messages.innerHTML = "";
    }
conversationHistory = [];
    
    if (window.speechSynthesis) {
      window.speechSynthesis.cancel();
    }

    addMessage("JARVIS systems online. How may I assist you?");

    setStatus("STANDBY");

  });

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
