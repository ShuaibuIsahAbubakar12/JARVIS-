// ==========================================
// JARVIS AI ASSISTANT - COMPLETE APP.JS
// ==========================================

const $ = (id) => document.getElementById(id);

const messages = $("messages");
const form = $("chatForm");
const input = $("messageInput");
const reactor = $("reactor");

// ==========================================
// GLOBAL VARIABLES
// ==========================================

let recognition = null;
let listening = false;
let handsFree = false;
let isSending = false;

let conversationHistory = [];
const MAX_HISTORY_MESSAGES = 20;

let currentSpeech = null;
let selectedVoice = null;

// HANDS-FREE LISTENING CONTROL

function startHandsFreeListening() {

  if (!handsFree || !recognition) return;

  if (listening || isSending) return;

  if (
    "speechSynthesis" in window &&
    window.speechSynthesis.speaking
  ) return;

  try {

    recognition.start();

  } catch (error) {

    console.log("Listening restart:", error.message);

  }

}

function scheduleHandsFreeListening() {

  if (!handsFree) return;

  setTimeout(() => {

    startHandsFreeListening();

  }, 700);

}

// ==========================================
// REACTOR STATUS
// ==========================================

function setStatus(status) {

  const state = $("reactorState");

  if (state) {
    state.textContent = status;
  }

  if (reactor) {
    reactor.dataset.state = status.toLowerCase();
  }

}


// ==========================================
// CHAT MESSAGE DISPLAY
// ==========================================

function addMessage(text, sender = "assistant") {

  if (!messages) return null;

  const message = document.createElement("div");

  message.className = `message ${sender}`;

  message.textContent = text;

  messages.appendChild(message);

  messages.scrollTop = messages.scrollHeight;

  return message;

}


// ==========================================
// CLEAN AI RESPONSE
// ==========================================

function cleanResponse(text) {

  return String(text)

    .replace(/```[\s\S]*?```/g, "Code omitted.")

    .replace(/^#{1,6}\s*/gm, "")

    .replace(/\*\*(.*?)\*\*/g, "$1")

    .replace(/\*(.*?)\*/g, "$1")

    .replace(/__(.*?)__/g, "$1")

    .replace(/~~(.*?)~~/g, "$1")

    .replace(/`([^`]+)`/g, "$1")

    .trim();

}


// ==========================================
// NATURAL VOICE SELECTION
// ==========================================

function loadVoices() {

  if (!("speechSynthesis" in window)) return;

  const voices = window.speechSynthesis.getVoices();

  if (!voices.length) return;

  selectedVoice =

    voices.find(voice =>
      voice.lang === "en-US" &&
      voice.default
    ) ||

    voices.find(voice =>
      voice.lang === "en-US"
    ) ||

    voices.find(voice =>
      voice.lang.startsWith("en")
    ) ||

    null;

}

if ("speechSynthesis" in window) {

  loadVoices();

  window.speechSynthesis.onvoiceschanged = loadVoices;

}


// ==========================================
// JARVIS SPEECH OUTPUT
// ==========================================

function speakText(text) {

  if (!("speechSynthesis" in window)) {

    const note = $("voiceNote");

    if (note) {
      note.textContent = "Speech output is not supported.";
    }

    return;

  }

  window.speechSynthesis.cancel();

  let cleanText = cleanResponse(text);

  cleanText = cleanText

    .replace(/\|/g, ", ")

    .replace(/[•]/g, "")

    .replace(/\s*[-–—]\s*/g, ", ")

    .replace(/\s+/g, " ")

    .trim();

  if (!cleanText) return;

  const speech = new SpeechSynthesisUtterance(cleanText);

  currentSpeech = speech;

  speech.lang = "en-US";

  speech.rate = 0.92;

  speech.pitch = 0.95;

  speech.volume = 1;

  if (selectedVoice) {
    speech.voice = selectedVoice;
  }

  speech.onstart = () => {

    setStatus("SPEAKING");

  };

speech.onend = () => {

  currentSpeech = null;

  if (handsFree) {
    setStatus("STANDBY");
    scheduleHandsFreeListening();
  } else if (!listening && !isSending) {
    setStatus("STANDBY");
  }

};

  };

  speech.onerror = (event) => {

    console.error("SPEECH ERROR:", event.error);

    currentSpeech = null;
    
    if (handsFree) {
  scheduleHandsFreeListening();
    }
    if (!listening && !isSending) {
      setStatus("STANDBY");
    }

  };

  window.speechSynthesis.speak(speech);

}


// ==========================================
// STOP SPEAKING
// ==========================================

function stopSpeaking() {

  if ("speechSynthesis" in window) {

    window.speechSynthesis.cancel();

  }

  currentSpeech = null;

  if (!listening && !isSending) {
    setStatus("STANDBY");
  }

}

if ($("stopButton")) {

  $("stopButton").addEventListener("click", stopSpeaking);

}

// ==========================================
// JARVIS SMART COMMAND ENGINE
// ==========================================

let lastAssistantReply = "";

function handleSmartCommand(text) {

  const command = text.toLowerCase().trim();

  // STOP SPEAKING
  if (
    command === "stop speaking" ||
    command === "stop talking" ||
    command === "be quiet"
  ) {

    stopSpeaking();

    addMessage("Speaking stopped.", "assistant");

    return true;
  }

  // CURRENT TIME
  if (
    command === "what time is it" ||
    command === "tell me the time"
  ) {

    const time = new Date().toLocaleTimeString("en-US", {
      hour: "2-digit",
      minute: "2-digit"
    });

    const reply = "The current time is " + time;

    addMessage(reply, "assistant");

    speakText(reply);

    return true;
  }

  // CURRENT DATE
  if (
    command === "what is today's date" ||
    command === "what's today's date" ||
    command === "tell me today's date"
  ) {

    const date = new Date().toLocaleDateString("en-US", {
      weekday: "long",
      year: "numeric",
      month: "long",
      day: "numeric"
    });

    const reply = "Today is " + date;

    addMessage(reply, "assistant");

    speakText(reply);

    return true;
  }

// REPEAT LAST RESPONSE
if (
  command === "repeat that" ||
  command === "repeat" ||
  command === "repeat last answer" ||
  command === "repeat your last answer"
) {

  if (lastAssistantReply.trim()) {

    addMessage(lastAssistantReply, "assistant");

    speakText(lastAssistantReply);

  } else {

    const reply = "I don't have a previous response to repeat.";

    addMessage(reply, "assistant");

    speakText(reply);

  }

  return true;
}

  // CLEAR CONVERSATION
  if (
    command === "clear conversation" ||
    command === "clear chat"
  ) {

    stopSpeaking();

    conversationHistory = [];

    if (messages) {
      messages.innerHTML = "";
    }

    const reply = "Conversation cleared. How may I assist you?";

    addMessage(reply, "assistant");

    speakText(reply);

    setStatus("STANDBY");

    return true;
  }

  return false;
}
// ==========================================
// SEND MESSAGE TO GROQ AI
// ==========================================

async function sendMessage(text) {

  if (!text || !text.trim() || isSending) return;
 if (handleSmartCommand(text)) return;
  isSending = true;

  stopSpeaking();

  addMessage(text, "user");

  if (input) {
    input.value = "";
  }

  setStatus("PROCESSING");

  const loading = addMessage(
    "JARVIS is thinking...",
    "assistant"
  );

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

      throw new Error(
        data.error || "AI request failed."
      );

    }

    const reply = data.reply;
    lastAssistantReply = cleanResponse(reply);

    if (!reply || typeof reply !== "string") {

      throw new Error("JARVIS returned an empty response.");

    }

    // Save conversation memory

    conversationHistory.push(

      {
        role: "user",
        content: text
      },

      {
        role: "assistant",
        content: reply
      }

    );

    conversationHistory = conversationHistory.slice(
      -MAX_HISTORY_MESSAGES
    );

    // Display clean response

    const formattedReply = cleanResponse(reply);

    if (loading) {
      loading.textContent = formattedReply;
    }

    setStatus("STANDBY");

    // Speak response

    speakText(reply);

  } catch (error) {

    console.error("JARVIS ERROR:", error);

    if (loading) {

      loading.textContent =
        "Sorry, something went wrong. " + error.message;

    }

    setStatus("ERROR");

} finally {

  isSending = false;

  if (handsFree) {
    scheduleHandsFreeListening();
  }

  }

}


// ==========================================
// CHAT FORM
// ==========================================

if (form) {

  form.addEventListener("submit", (event) => {

    event.preventDefault();

    if (!input) return;

    const text = input.value.trim();

    if (!text) return;

    sendMessage(text);

  });

}


// ==========================================
// VOICE RECOGNITION
// ==========================================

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

    const note = $("voiceNote");

    if (note) {
      note.textContent = "Listening...";
    }

  };


  recognition.onresult = (event) => {

    const spokenText =
      event.results[0][0].transcript;

    if (input) {
      input.value = spokenText;
    }

    if (handsFree) {

      sendMessage(spokenText);

    }

  };


  recognition.onerror = (event) => {

    console.error("VOICE ERROR:", event.error);

    listening = false;

    setStatus("STANDBY");

    const note = $("voiceNote");

    if (note) {

      note.textContent =
        "Voice recognition error: " + event.error;

    }

  };


  recognition.onend = () => {

  listening = false;

  if (handsFree && !isSending) {

    setStatus("STANDBY");

    if (
      !("speechSynthesis" in window) ||
      !window.speechSynthesis.speaking
    ) {
      scheduleHandsFreeListening();
    }

  } else if (!isSending) {

    setStatus("STANDBY");

  }

  };
}


// ==========================================
// VOICE BUTTON
// ==========================================

if ($("voiceButton")) {

  $("voiceButton").addEventListener("click", () => {

    if (!recognition) {

      const note = $("voiceNote");

      if (note) {

        note.textContent =
          "Speech recognition is not supported by this browser.";

      }

      return;

    }

    if (listening) {

      recognition.stop();

      return;

    }

    handsFree = false;

    try {

      recognition.start();

    } catch (error) {

      console.error("Recognition start error:", error);

    }

  });

}

// ==========================================
// HANDS-FREE MODE BUTTON
// ==========================================

const handsFreeButton = $("handsFreeButton");

if (handsFreeButton) {

  handsFreeButton.addEventListener("click", () => {

    if (!recognition) {
      $("voiceNote").textContent =
        "Voice recognition is not supported.";
      return;
    }

    handsFree = !handsFree;

    if (handsFree) {

      handsFreeButton.textContent = "HANDS-FREE: ON";

      $("voiceNote").textContent =
        "Hands-free mode activated.";

      startHandsFreeListening();

    } else {

      handsFreeButton.textContent = "HANDS-FREE MODE";

      if (listening) {
        recognition.stop();
      }

      $("voiceNote").textContent =
        "Hands-free mode disabled.";

      setStatus("STANDBY");

    }

  });

}

// ==========================================
// CLEAR CHAT AND MEMORY
// ==========================================

if ($("clearButton")) {

  $("clearButton").addEventListener("click", () => {

    stopSpeaking();

    if (recognition && listening) {

      recognition.stop();

    }

    if (messages) {

      messages.innerHTML = "";

    }

    conversationHistory = [];

    addMessage(
      "JARVIS systems online. How may I assist you?",
      "assistant"
    );

    setStatus("STANDBY");

    const note = $("voiceNote");

    if (note) {
      note.textContent = "Conversation cleared.";
    }

  });

}


// ==========================================
// LIVE CLOCK
// ==========================================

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


// ==========================================
// SERVER CONNECTION
// ==========================================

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

    console.error("CONNECTION ERROR:", error);

    if ($("connection")) {

      $("connection").textContent =
        "CONNECTION OFFLINE";

    }

  }

}


// ==========================================
// INITIALIZE JARVIS
// ==========================================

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


// ==========================================
// START SYSTEM
// ==========================================

initializeJarvis();

console.log("JARVIS SYSTEM INITIALIZED");
