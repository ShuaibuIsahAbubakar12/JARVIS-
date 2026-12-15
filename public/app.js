const $ = (id) => document.getElementById(id);
const messages = $("messages");
const form = $("chatForm");
const input = $("messageInput");
const reactor = $("reactor");
let recognition = null;
let listening = false;
let handsFree = false;

function setState(state, label, title, subtitle) {
  reactor.className = `reactor ${state}`;
  reactor.setAttribute("aria-label", `JARVIS status: ${label}`);
  $("reactorState").textContent = label;
  if (title) $("greeting").textContent = title;
  if (subtitle) $("subtitle").textContent = subtitle;
}
function addMessage(role, text) {
const item = document.createElement("div");
item.className = "message ${role}";

const tag = document.createElement("span");
tag.className = "message-tag";
tag.textContent = role === "user" ? "YOU" : "JARVIS";

const content = document.createElement("div");
content.className = "message-content";

function addInline(parent, value) {
const parts = value.split(/(**.?**|".*?"|*.?*)/g);

parts.forEach(part => {
  if (part.startsWith("**") && part.endsWith("**")) {
    const strong = document.createElement("strong");
    strong.textContent = part.slice(2, -2);
    parent.appendChild(strong);
  } else if (part.startsWith("`") && part.endsWith("`")) {
    const code = document.createElement("code");
    code.textContent = part.slice(1, -1);
    parent.appendChild(code);
  } else if (part.startsWith("*") && part.endsWith("*")) {
    const em = document.createElement("em");
    em.textContent = part.slice(1, -1);
    parent.appendChild(em);
  } else {
    parent.appendChild(document.createTextNode(part));
  }
});

}

const lines = String(text).split("\n");
let paragraph = null;
let list = null;

function endBlocks() {
paragraph = null;
list = null;
}

lines.forEach(line => {
const trimmed = line.trim();

if (!trimmed) {
  endBlocks();
  return;
}

const heading = trimmed.match(/^(#{1,3})\s+(.+)/);
const bullet = trimmed.match(/^[-*]\s+(.+)/);
const numbered = trimmed.match(/^\d+[.)]\s+(.+)/);

if (heading) {
  endBlocks();
  const h = document.createElement(`h${heading[1].length}`);
  addInline(h, heading[2]);
  content.appendChild(h);
  return;
}

if (bullet || numbered) {
  const type = bullet ? "ul" : "ol";

  if (!list || list.tagName.toLowerCase() !== type) {
    endBlocks();
    list = document.createElement(type);
    content.appendChild(list);
  }

  const li = document.createElement("li");
  addInline(li, (bullet || numbered)[1]);
  list.appendChild(li);
  return;
}

list = null;

if (!paragraph) {
  paragraph = document.createElement("p");
  content.appendChild(paragraph);
} else {
  paragraph.appendChild(document.createElement("br"));
}

addInline(paragraph, trimmed);

});

item.append(tag, content);
messages.append(item);
messages.scrollTop = messages.scrollHeight;
}
function speakText(text) {
  if (!("speechSynthesis" in window)) {
    $("voiceNote").textContent = "Voice output is not supported by this browser.";
    return;
  }

  window.speechSynthesis.cancel();

  const cleanText = String(text)
  .replace(/```[\s\S]*?```/g, "Code block omitted.")
  .replace(/`([^`]+)`/g, "$1")
  .replace(/^#{1,6}\s*/gm, "")
  .replace(/\*\*(.*?)\*\*/g, "$1")
  .replace(/\*(.*?)\*/g, "$1")
  .replace(/^\s*[-*]\s+/gm, "")
  .replace(/^\s*\d+[.)]\s+/gm, "")
  .replace(/\[([^\]]+)\]\([^)]+\)/g, "$1")
  .replace(/\n+/g, ". ")
  .trim();

const speech = new SpeechSynthesisUtterance(cleanText);
  speech.lang = "en-US";
  speech.rate = 1;
  speech.pitch = 1;
speech.onend = () => {
  if (handsFree && recognition) {
    setTimeout(() => {
      try {
        recognition.start();
      } catch (error) {
        console.log("Listening restart:", error);
      }
    }, 700);
  }
};
  window.speechSynthesis.speak(speech);
}
function updateClock() {
  const now = new Date();
  $("clock").textContent = now.toLocaleTimeString([], {hour:"2-digit", minute:"2-digit"});
  $("dateLabel").textContent = now.toLocaleDateString([], {weekday:"short", day:"numeric", month:"short", year:"numeric"}).toUpperCase();
}
updateClock(); setInterval(updateClock, 15000);

fetch("/api/health").then(r => r.json()).then(data => {
  $("connection").textContent = data.aiConfigured ? "AI CONFIGURED" : "INTERFACE ONLINE";
}).catch(() => $("connection").textContent = "SERVER OFFLINE");

form.addEventListener("submit", async (event) => {
  event.preventDefault();
  const text = input.value.trim();
  if (!text) return;
  addMessage("user", text);
  input.value = "";
  setState("processing", "PROCESSING", "Processing request.", "Connecting to JARVIS services...");
  try {
    const response = await fetch("/api/chat", {
      method: "POST", headers: {"Content-Type":"application/json"},
      body: JSON.stringify({message:text})
    });
    const data = await response.json();
    const reply = data.reply || data.error || "The service did not return a response.";

addMessage("assistant", reply);
speakText(reply);
  } catch {
    addMessage("assistant", "I cannot reach the server right now. Please check your internet connection.");
  } finally {
    setState("idle", "STANDBY", "At your service.", "Your personal AI assistant is ready.");
  }
});

$("clearButton").addEventListener("click", () => {
  messages.replaceChildren();
  addMessage("assistant", "New session started. AI connection will be configured in Phase 2.");
});

$("voiceButton").addEventListener("click", () => {
  $("voiceNote").textContent = "Voice button tapped.";
  const SpeechRecognition =
    window.SpeechRecognition || window.webkitSpeechRecognition;

  if (handsFree) {
    handsFree = false;
    if (recognition) recognition.stop();
    $("voiceButtonText").textContent = "ACTIVATE VOICE";
    $("voiceNote").textContent = "Hands-free mode stopped.";
    return;
  }

  if (!SpeechRecognition) {
    $("voiceNote").textContent =
      "Speech recognition is not supported by this browser.";
    return;
  }

  handsFree = true;
  recognition = new SpeechRecognition();

  recognition.lang = "en-US";
  recognition.continuous = false;
  recognition.interimResults = false;

  recognition.onstart = () => {
    listening = true;
    $("voiceButtonText").textContent = "HANDS-FREE MODE";
    setState(
      "listening",
      "LISTENING",
      "I am listening.",
      "Speak clearly, then I will process your request."
    );
  };

  recognition.onresult = (event) => {
    input.value = event.results[0][0].transcript;
    form.requestSubmit();
  };

  recognition.onerror = () => {
    $("voiceNote").textContent =
      "Microphone error. Check browser permission.";
    handsFree = false;
    $("voiceButtonText").textContent = "ACTIVATE VOICE";
  };

  recognition.onend = () => {
    listening = false;

    if (handsFree) {
      $("voiceButtonText").textContent = "HANDS-FREE MODE";
    } else {
      $("voiceButtonText").textContent = "ACTIVATE VOICE";
    }

    if (reactor.classList.contains("listening")) {
      setState(
        "idle",
        "STANDBY",
        "At your service.",
        "Your personal AI assistant is ready."
      );
    }
  };

  try {
    recognition.start();
  } catch (error) {
    handsFree = false;
    $("voiceNote").textContent = "Could not start microphone. Try again.";
  }
});
