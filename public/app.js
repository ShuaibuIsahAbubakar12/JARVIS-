import { TextToSpeech } from "@capacitor-community/text-to-speech";
import { Capacitor, registerPlugin } from "@capacitor/core";
import { SpeechRecognition } from "@capacitor-community/speech-recognition";
import { AppLauncher } from "@capacitor/app-launcher";

const AppDiscovery = registerPlugin("AppDiscovery");
// ==========================================
// JARVIS AI ASSISTANT - COMPLETE APP.JS
// ==========================================
const API_BASE = "https://jarvis-1-pnpk.onrender.com";
console.log("JARVIS BUILD VERSION: 2026-12-24-01");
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
// DYNAMIC PHONE APP DISCOVERY
// ==========================================

let installedAppsCache = [];

async function getInstalledPhoneApps() {

  if (!Capacitor.isNativePlatform()) {
    return [];
  }

  try {

    const result = await AppDiscovery.getInstalledApps();

    installedAppsCache = result.apps || [];

    return installedAppsCache;

  } catch (error) {

    console.error("App discovery error:", error);

    return [];

  }
}

// ==========================================
// SMART PHONE APP RECOGNITION
// ==========================================

async function openPhoneApp(appName) {

  if (!Capacitor.isNativePlatform()) {
    return "Please use the JARVIS Android app.";
  }

  try {

    // NORMALIZE APP NAME
    const requestedName = String(appName)
      .toLowerCase()
      .trim()
      .replace(/[.!?]+$/g, "")
      .replace(/\b(my|the|app|application|please)\b/g, "")
      .replace(/\s+/g, " ")
      .trim();

    // OPEN ANDROID SETTINGS
    if (
      ["settings", "phone settings", "device settings"]
        .includes(requestedName)
    ) {
      await AppDiscovery.openSettings();
      return "Opening Android Settings.";
    }

    // DISCOVER INSTALLED APPS
    const apps = await getInstalledPhoneApps();

    // EXACT MATCH FIRST
    let selectedApp = apps.find(app =>
      app.name.toLowerCase().trim() === requestedName
    );

    // PARTIAL MATCH SECOND
    if (!selectedApp) {
      const matches = apps.filter(app =>
        app.name.toLowerCase().trim().includes(requestedName)
      );

      if (matches.length === 1) {
        selectedApp = matches[0];
      }
    }

    if (!selectedApp) {
      return `I couldn't find an installed app named ${appName}.`;
    }

    // OPEN SELECTED APP
    const result = await AppLauncher.openUrl({
      url: selectedApp.packageName
    });

    if (result.completed) {
      return `Opening ${selectedApp.name}.`;
    }

    return `I couldn't open ${selectedApp.name}.`;

  } catch (error) {

    console.error("App launch error:", error);

    return "Something went wrong while opening the app.";

  }
}

// ==========================================
// ANDROID NATIVE SPEECH RECOGNITION
// ==========================================

async function startNativeListening() {

  if (listening || isSending) return;

  try {

    const available = await SpeechRecognition.available();

    if (!available.available) {
      setVoiceNote("Android speech recognition is unavailable.");
      return;
    }

    let permission = await SpeechRecognition.checkPermissions();

    if (permission.speechRecognition !== "granted") {
      permission = await SpeechRecognition.requestPermissions();
    }

    if (permission.speechRecognition !== "granted") {
      setVoiceNote("Microphone permission was not granted.");
      return;
    }

    listening = true;
    setStatus("LISTENING");
    setVoiceNote("Listening...");

    const result = await SpeechRecognition.start({
      language: "en-US",
      maxResults: 1,
      partialResults: false,
      popup: false
    });

    listening = false;

    const spokenText = result.matches?.[0]?.trim();

    if (spokenText) {
      if (input) input.value = spokenText;
      await sendMessage(spokenText);
    } else {
      setStatus("STANDBY");
      setVoiceNote("No speech detected.");
      if (handsFree) scheduleHandsFreeListening();
    }

  } catch (error) {

    listening = false;

    console.error("NATIVE SPEECH ERROR:", error);

    setVoiceNote("Android speech error: " + error.message);
    setStatus("STANDBY");

    if (handsFree) scheduleHandsFreeListening();

  }
}


async function stopNativeListening() {

  try {
    await SpeechRecognition.stop();
  } catch (error) {
    console.error("NATIVE STOP ERROR:", error);
  }

  listening = false;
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
// VOICE NOTE
// ==========================================

function setVoiceNote(text) {

  const note = $("voiceNote");

  if (note) {
    note.textContent = text;
  }

}

// ==========================================
// SAFE MARKDOWN MESSAGE RENDERER
// ==========================================

function escapeHTML(text) {
  return String(text)
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#039;");
}

function formatMessage(text) {
  let source = String(text ?? "");

  source = source.replace(/<br\s*\/?>/gi, "\n");
  // Remove all inline citation markers
source = source.replace(/【[^】]*†[^】]*】|\[[^\]]*†[^\]]*\]/g, "");
  // Add line breaks before numbered sections
  source = source.replace(
    /\s+(?=(?:\d+[.)]\s+)(?:Hardware|Software|What Is|How They Work|Summary|User Action|Software Interpretation|System Call|Hardware Execution|Result)\b)/gi,
    "\n"
  );

  // Add line breaks before common headings
  source = source.replace(
    /\s+(?=(?:Hardware vs\. Software|What Is Hardware\?|What Is Software\?|How They Work Together|Quick Overview)\b)/gi,
    "\n"
  );

  // Separate bullet points
  source = source.replace(/\s+[-*+]\s+(?=[A-Z])/g, "\n- ");

  source = escapeHTML(source);

  // Preserve inline formatting
  function inlineFormat(value) {
    return value
      .replace(/\*\*(.*?)\*\*/g, "<strong>$1</strong>")
      .replace(/__(.*?)__/g, "<strong>$1</strong>")
      .replace(/\*(.*?)\*/g, "<em>$1</em>")
      .replace(/`([^`]+)`/g, "<code>$1</code>");
  }

  const lines = source.split("\n");
  let html = "";
  let inList = false;
  let listType = "";

  function closeList() {
    if (inList) {
      html += `</${listType}>`;
      inList = false;
      listType = "";
    }
  }

  for (const rawLine of lines) {
    const line = rawLine.trim();

    if (!line) {
      closeList();
      continue;
    }

    // Headings
    const heading = line.match(/^(#{1,3})\s+(.+)$/);

    if (heading) {
      closeList();
      const level = heading[1].length;
      html += `<h${level}>${inlineFormat(heading[2])}</h${level}>`;
      continue;
    }

    // Numbered section headings
    const section = line.match(
      /^\d+\.\s+(Hardware|Software|What Is|How They Work|Summary)\b(.*)$/i
    );

    if (section) {
      closeList();
      html += `<h3>${inlineFormat(section[1] + section[2])}</h3>`;
      continue;
    }

    // Table separator
    if (/^\|?[\s:|-]+\|?$/.test(line) && line.includes("---")) {
      continue;
    }

    // Tables
    if (line.startsWith("|") && line.endsWith("|")) {
      closeList();

      const cells = line.slice(1, -1)
        .split("|")
        .map(cell => `<span>${inlineFormat(cell.trim())}</span>`);

      html += `<div class="table-row">${cells.join("")}</div>`;
      continue;
    }

    // Bullet lists
    const bullet = line.match(/^[-*+]\s+(.+)$/);

    if (bullet) {
      if (!inList || listType !== "ul") {
        closeList();
        html += "<ul>";
        inList = true;
        listType = "ul";
      }

      html += `<li>${inlineFormat(bullet[1])}</li>`;
      continue;
    }

    // Numbered lists
    const numbered = line.match(/^\d+[.)]\s+(.+)$/);

    if (numbered) {
      if (!inList || listType !== "ol") {
        closeList();
        html += "<ol>";
        inList = true;
        listType = "ol";
      }

      html += `<li>${inlineFormat(numbered[1])}</li>`;
      continue;
    }

    closeList();

    html += `<p>${inlineFormat(line)}</p>`;
  }

  closeList();

  return html;
}


// ==========================================
// MESSAGE DISPLAY
// ==========================================

function addMessage(text, sender = "assistant") {

  if (!messages) return null;

  const message = document.createElement("div");

  message.className = `message ${sender}`;

  if (sender === "assistant") {
    message.innerHTML = formatMessage(text);
  } else {
    message.textContent = text;
  }

  messages.appendChild(message);

  messages.scrollTop = messages.scrollHeight;

  return message;
}


// ==========================================
// ADVANCED AI RESPONSE CLEANER
// ==========================================

function cleanResponse(text) {

  let result = String(text ?? "");

  // Remove code blocks
  result = result.replace(/```[\s\S]*?```/g, "Code omitted.");

  // Convert HTML line breaks into real line breaks
  result = result.replace(/<br\s*\/?>/gi, "\n");

  // Convert common HTML block endings into line breaks
  result = result.replace(/<\/(p|div|li|h[1-6]|tr)>/gi, "\n");

  // Remove remaining HTML tags
  result = result.replace(/<[^>]*>/g, "");

  // Decode HTML entities
  const decoder = document.createElement("textarea");
  decoder.innerHTML = result;
  result = decoder.value;

  // Remove Markdown table separator rows
  result = result.replace(
    /^\s*\|?\s*:?-{3,}:?\s*(\|\s*:?-{3,}:?\s*)+\|?\s*$/gm,
    ""
  );

  // Convert Markdown table rows into readable text
  result = result.replace(/^\s*\|(.+)\|\s*$/gm, (row) => {
    return row
      .split("|")
      .map(cell => cell.trim())
      .filter(Boolean)
      .join("  —  ");
  });

  // Remove Markdown headings
  result = result.replace(/^#{1,6}\s*/gm, "");

  // Remove bold and italic formatting
  result = result.replace(/\*\*(.*?)\*\*/gs, "$1");
  result = result.replace(/\*(.*?)\*/gs, "$1");
  result = result.replace(/__(.*?)__/gs, "$1");
  result = result.replace(/_(.*?)_/gs, "$1");

  // Remove strikethrough
  result = result.replace(/~~(.*?)~~/gs, "$1");

  // Remove inline code formatting
  result = result.replace(/`([^`]+)`/g, "$1");

  // Convert Markdown links into readable text
  result = result.replace(/\[([^\]]+)\]\([^)]+\)/g, "$1");

  // Remove unnecessary horizontal lines
  result = result.replace(/^\s*[-*_]{3,}\s*$/gm, "");

  // Clean excessive spaces
  result = result.replace(/[ \t]{2,}/g, " ");

  // Clean excessive empty lines
  result = result.replace(/\n{3,}/g, "\n\n");

  return result.trim();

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

async function startHandsFreeListening() {

  if (!handsFree || listening || isSending) return;

  if (Capacitor.isNativePlatform()) {

    await startNativeListening();

  } else {

    if (!recognition) {
      setVoiceNote("Browser speech recognition is unavailable.");
      return;
    }

    try {
      recognition.start();
    } catch (error) {
      console.error("HANDS-FREE START ERROR:", error);
    }

  }

}

// ==========================================
// STOP SPEAKING
// ==========================================

async function stopSpeaking() {

  // Stop browser voice
  if ("speechSynthesis" in window) {
    window.speechSynthesis.cancel();
  }

  // Stop native Android voice
  if (Capacitor.isNativePlatform()) {
    try {
      await TextToSpeech.stop();
    } catch (error) {
      console.error("STOP VOICE ERROR:", error);
    }
  }

  currentSpeech = null;

  if (!listening && !isSending) {
    setStatus("STANDBY");
  }

}

// ==========================================
// AI SPEECH OUTPUT - CLEAN VERSION
// ==========================================

async function speakText(text) {

  setVoiceNote("Platform: " + Capacitor.getPlatform() + " | Native: " + Capacitor.isNativePlatform());

  let cleanText = cleanResponse(text);

  cleanText = cleanText
    .replace(/[|•▪◦]/g, ", ")
    .replace(/^\s*[-+]\s+/gm, "")
    .replace(/^\s*\d+[.)]\s+/gm, "")
    .replace(/\s+[–—]\s+/g, ". ")
    .replace(/[ \t]+/g, " ")
    .replace(/\n{2,}/g, ". ")
    .replace(/\n/g, ", ")
    .replace(/([.!?])\s*,/g, "$1")
    .replace(/,{2,}/g, ",")
    .replace(/\s+([,.!?])/g, "$1")
    .trim();

  if (!cleanText) {
    if (handsFree) scheduleHandsFreeListening();
    return;
  }

  // ANDROID NATIVE VOICE
  if (Capacitor.isNativePlatform()) {

    try {
      window.speechSynthesis?.cancel();

      currentSpeech = null;
      setStatus("SPEAKING");

      await TextToSpeech.speak({
        text: cleanText,
        lang: "en-US",
        rate: 0.92,
        pitch: 0.95,
        volume: 1.0
      });

      if (handsFree) {
        setStatus("STANDBY");
        scheduleHandsFreeListening();
      } else if (!listening && !isSending) {
        setStatus("STANDBY");
      }

    } catch (error) {
      console.error("ANDROID TTS ERROR:", error);
      setVoiceNote("Android voice error: " + error.message);
      setStatus("STANDBY");
    }

    return;
  }

  // BROWSER VOICE
  if (!("speechSynthesis" in window)) {
  setVoiceNote(
    "Platform: " + Capacitor.getPlatform() +
    " | Native: " + Capacitor.isNativePlatform()
  );
  return;
  }

  window.speechSynthesis.cancel();

  const speech = new SpeechSynthesisUtterance(cleanText);

  currentSpeech = speech;

  speech.lang = "en-US";
  speech.rate = 0.92;
  speech.pitch = 0.95;
  speech.volume = 1;

  if (selectedVoice) {
    speech.voice = selectedVoice;
  }

  speech.onstart = () => setStatus("SPEAKING");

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

  const command = String(text)
  console.log("JARVIS RECEIVED COMMAND:", JSON.stringify(text));
  console.log("JARVIS NORMALIZED COMMAND:", JSON.stringify(command));
  .toLowerCase()
  .trim()
  .replace(/\s+/g, " ")
  .replace(/[.!?]+$/g, "");
  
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
  
// OPEN PHONE APPS DYNAMICALLY
const appCommand = command.match(
  /^(?:(?:hey|hello)\s+)?(?:jarvis[,\s]*)?(?:please\s+)?(?:open|launch|start)\s+(.+)$/
);
  if (appCommand) {

    const appName = appCommand[1]
      .trim()
      .replace(/[.!?]+$/g, "");

    stopSpeaking();

    addMessage(`Opening ${appName}...`, "assistant");

    openPhoneApp(appName).then((reply) => {

      lastAssistantReply = reply;

      addMessage(reply, "assistant");

      speakText(reply);

    });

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

    const response = await fetch(`${API_BASE}/api/chat`, {

      method: "POST",

      headers: {
        "Content-Type": "application/json"
      },

      body: JSON.stringify({

        message: text,

        history: conversationHistory

      })

    });

    const rawResponse = await response.text();

let data;

try {
  data = JSON.parse(rawResponse);
} catch (error) {
  throw new Error(
    `Server returned HTML or invalid JSON. Status: ${response.status}. Response: ${rawResponse.slice(0, 300)}`
  );
}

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

      loading.innerHTML = formatMessage(reply);
    }

    setStatus("STANDBY");

    // SPEAK RESPONSE

    await speakText(reply);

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

const BrowserSpeechRecognition =

  window.SpeechRecognition ||

  window.webkitSpeechRecognition;

if (BrowserSpeechRecognition) {

  recognition = new BrowserSpeechRecognition();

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

  voiceButton.addEventListener("click", async () => {

    // ONE-TIME LISTENING
    handsFree = false;

    clearTimeout(restartTimer);

    if (listening) {

      if (Capacitor.isNativePlatform()) {
        await stopNativeListening();
      } else if (recognition) {
        recognition.stop();
      }

      return;
    }

    if (Capacitor.isNativePlatform()) {

      await startNativeListening();

    } else {

      if (!recognition) {
        setVoiceNote("Browser speech recognition is unavailable.");
        return;
      }

      try {
        recognition.start();
      } catch (error) {
        console.error("VOICE START ERROR:", error);
      }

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

    if (listening) {
  if (Capacitor.isNativePlatform()) {
    stopNativeListening();
  } else if (recognition) {
    recognition.stop();
  }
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

    const response = await fetch(`${API_BASE}/api/health`);
  

    const rawResponse = await response.text();

let data;

try {
  data = JSON.parse(rawResponse);
} catch (error) {
  throw new Error("Health endpoint returned invalid JSON.");
}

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

  setVoiceNote("JARVIS BUILD TEST 2026-12-26");

  if ($("greeting")) {
    $("greeting").textContent = "Good day. I am JARVIS.";
  }

  if ($("subtitle")) {
    $("subtitle").textContent = "Your personal AI assistant.";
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
