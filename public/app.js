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
let lastAssistantReply = "";
let restartTimer = null;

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
// VOICE NOTE
// ==========================================

function setVoiceNote(text) {

  const note = $("voiceNote");

  if (note) {
    note.textContent = text;
  }

}

// ==========================================
// MESSAGE DISPLAY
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
// LOAD SYSTEM VOICES
// ==========================================

function loadVoices() {

  if (!("speechSynthesis" in window)) return;

  const voices = window.speechSynthesis.getVoices();

  if (!voices.length) return;

  selectedVoice =

    voices.find(v =>
      v.lang === "en-US" && v.default
    ) ||

    voices.find(v =>
      v.lang === "en-US"
    ) ||

    voices.find(v =>
      v.lang.startsWith("en")
    ) ||

    null;

}

if ("speechSynthesis" in window) {

  loadVoices();

  window.speechSynthesis.onvoiceschanged = loadVoices;

}

// ==========================================
// HANDS-FREE LISTENING CONTROL
// ==========================================

function startHandsFreeListening() {

  if (!handsFree || !recognition) return;

  if (listening || isSending) return;

  if (
    "speechSynthesis" in window &&
    (
      window.speechSynthesis.speaking ||
      window.speechSynthesis.pending
    )
  ) {
    return;
  }

  try {

    recognition.start();

  } catch (error) {

    console.log("Listening start:", error.message);

  }

}

function scheduleHandsFreeListening() {

  if (!handsFree) return;

  clearTimeout(restartTimer);

  restartTimer = setTimeout(() => {

    startHandsFreeListening();

  }, 900);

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

// ==========================================
// AI SPEECH OUTPUT
// ==========================================

function speakText(text) {

  if (!("speechSynthesis" in window)) {

    setVoiceNote("Speech output is not supported.");

    return;

  }

  window.speechSynthesis.cancel();

  const cleanText = cleanResponse(text)

    .replace(/\|/g, ", ")

    .replace(/[•]/g, "")

    .replace(/\s*[-–—]\s*/g, ", ")

    .replace(/\s+/g, " ")

    .trim();

  if (!cleanText) {

    if (handsFree) {
      scheduleHandsFreeListening();
    }

    return;

  }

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

  speech.onerror = (event) => {

    console.error("SPEECH ERROR:", event.error);

    currentSpeech = null;

    if (handsFree) {

      scheduleHandsFreeListening();

    } else {

      setStatus("STANDBY");

    }

  };

  window.speechSynthesis.speak(speech);

}

// ==========================================
// SMART COMMAND ENGINE
// ==========================================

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

    if (handsFree) {
      scheduleHandsFreeListening();
    }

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

    lastAssistantReply = reply;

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

    lastAssistantReply = reply;

    addMessage(reply, "assistant");

    speakText(reply);

    return true;

  }

  // REPEAT LAST ANSWER

  if (
    command === "repeat that" ||
    command === "repeat" ||
    command === "repeat last answer" ||
    command === "repeat your last answer"
  ) {

    const reply = lastAssistantReply ||
      "I don't have a previous response to repeat.";

    addMessage(reply, "assistant");

    speakText(reply);

    return true;

  }

  // CLEAR CONVERSATION

  if (
    command === "clear conversation" ||
    command === "clear chat"
  ) {

    stopSpeaking();

    conversationHistory = [];

    lastAssistantReply = "";

    if (messages) {
      messages.innerHTML = "";
    }

    const reply = "Conversation cleared. How may I assist you?";

    addMessage(reply, "assistant");

    speakText(reply);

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

    if (!reply || typeof reply !== "string") {

      throw new Error("JARVIS returned an empty response.");

    }

    lastAssistantReply = cleanResponse(reply);

    // SAVE CONVERSATION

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

    // DISPLAY RESPONSE

    if (loading) {

      loading.textContent = cleanResponse(reply);

    }

    setStatus("STANDBY");

    // SPEAK RESPONSE

    speakText(reply);

  } catch (error) {

    console.error("JARVIS ERROR:", error);

    if (loading) {

      loading.textContent =
        "Sorry, something went wrong. " + error.message;

    }

    setStatus("ERROR");

    setVoiceNote("AI connection error.");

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

    if (text) {
      sendMessage(text);
    }

  });

}

// ==========================================
// VOICE RECOGNITION SETUP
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

    setVoiceNote("Listening...");

  };

  recognition.onresult = (event) => {

    const spokenText =
      event.results[0][0].transcript.trim();

    if (!spokenText) return;

    if (input) {
      input.value = spokenText;
    }

    sendMessage(spokenText);

  };

  recognition.onerror = (event) => {

    console.error("VOICE ERROR:", event.error);

    listening = false;

    setVoiceNote("Voice recognition: " + event.error);

    if (handsFree) {

      scheduleHandsFreeListening();

    } else {

      setStatus("STANDBY");

    }

  };

  recognition.onend = () => {

    listening = false;

    if (handsFree) {

      if (!isSending) {

        if (
          !("speechSynthesis" in window) ||
          (
            !window.speechSynthesis.speaking &&
            !window.speechSynthesis.pending
          )
        ) {

          scheduleHandsFreeListening();

        }

      }

    } else if (!isSending) {

      setStatus("STANDBY");

    }

  };

}

// ==========================================
// ACTIVATE VOICE BUTTON
// ==========================================

const voiceButton = $("voiceButton");

if (voiceButton) {

  voiceButton.addEventListener("click", () => {

    if (!recognition) {

      setVoiceNote(
        "Speech recognition is not supported by this browser."
      );

      return;

    }

    // ACTIVATE VOICE IS ONE-TIME LISTENING

    handsFree = false;

    clearTimeout(restartTimer);

    if (listening) {

      recognition.stop();

      return;

    }

    try {

      recognition.start();

    } catch (error) {

      console.error("VOICE START ERROR:", error);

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

      setVoiceNote(
        "Speech recognition is not supported by this browser."
      );

      return;

    }

    handsFree = !handsFree;

    if (handsFree) {

      handsFreeButton.textContent = "HANDS-FREE: ON";

      setVoiceNote("Hands-free mode activated.");

      startHandsFreeListening();

    } else {

      handsFreeButton.textContent = "HANDS-FREE MODE";

      clearTimeout(restartTimer);

      if (listening) {

        recognition.stop();

      }

      setStatus("STANDBY");

      setVoiceNote("Hands-free mode disabled.");

    }

  });

}

// ==========================================
// STOP SPEAKING BUTTON
// ==========================================

const stopButton = $("stopButton");

if (stopButton) {

  stopButton.addEventListener("click", () => {

    stopSpeaking();

    if (handsFree) {

      scheduleHandsFreeListening();

    }

  });

}

// ==========================================
// CLEAR CHAT BUTTON
// ==========================================

const clearButton = $("clearButton");

if (clearButton) {

  clearButton.addEventListener("click", () => {

    stopSpeaking();

    if (recognition && listening) {

      recognition.stop();

    }

    conversationHistory = [];

    lastAssistantReply = "";

    if (messages) {

      messages.innerHTML = "";

    }

    addMessage(
      "JARVIS systems online. How may I assist you?",
      "assistant"
    );

    setStatus("STANDBY");

    setVoiceNote("Conversation cleared.");

    if (handsFree) {

      scheduleHandsFreeListening();

    }

  });

}

// ==========================================
// LIVE CLOCK
// ==========================================

function updateClock() {

  const now = new Date();

  if ($("clock")) {

    $("clock").textContent = now.toLocaleTimeString(
      "en-US",
      {
        hour: "2-digit",
        minute: "2-digit",
        second: "2-digit"
      }
    );

  }

  if ($("dateLabel")) {

    $("dateLabel").textContent = now.toLocaleDateString(
      "en-US",
      {
        weekday: "long",
        year: "numeric",
        month: "long",
        day: "numeric"
      }
    );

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

      $("connection").textContent = "CONNECTION OFFLINE";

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
