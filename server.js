import "dotenv/config";
import express from "express";
import helmet from "helmet";
import path from "path";
import { fileURLToPath } from "url";

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const app = express();
const PORT = process.env.PORT || 3000;

// ==========================================
// CORS - ALLOW JARVIS ANDROID APP
// ==========================================

const allowedOrigins = [
  "https://jarvis-1-pnpk.onrender.com",
  "https://localhost",
  "http://localhost",
  "capacitor://localhost"
];

app.use((req, res, next) => {
  const origin = req.headers.origin;

  if (allowedOrigins.includes(origin)) {
    res.setHeader("Access-Control-Allow-Origin", origin);
  }

  res.setHeader(
    "Access-Control-Allow-Methods",
    "GET, POST, OPTIONS"
  );

  res.setHeader(
    "Access-Control-Allow-Headers",
    "Content-Type, Authorization"
  );

  if (req.method === "OPTIONS") {
    return res.sendStatus(204);
  }

  next();
});

app.use(helmet({ contentSecurityPolicy: false }));
app.use(express.json({ limit: "32kb" }));
app.use((req, res, next) => {
  console.log("JARVIS REQUEST:", req.method, req.url);
  next();
});
app.use(express.static(path.join(__dirname, "public")));

app.get("/api/health", (req, res) => {
  res.json({
    status: "ok",
    app: "JARVIS",
    aiConfigured: Boolean(process.env.GROQ_API_KEY),
voiceConfigured: Boolean(process.env.ELEVENLABS_API_KEY)
  });
});

app.post("/api/chat", async (req, res) => {
  try {
    const message = req.body?.message;
    const history = Array.isArray(req.body?.history)
      ? req.body.history
      : [];

    if (!process.env.GROQ_API_KEY) {
      return res.status(503).json({
        error: "JARVIS AI is not configured."
      });
    }

    if (typeof message !== "string" || !message.trim()) {
      return res.status(400).json({
        error: "Please enter a message."
      });
    }

    if (message.length > 6000) {
      return res.status(413).json({
        error: "Message is too long."
      });
    }

    // Accept only valid conversation messages.
    const safeHistory = history
      .filter(item =>
        item &&
        ["user", "assistant"].includes(item.role) &&
        typeof item.content === "string"
      )
      .slice(-20)
      .map(item => ({
        role: item.role,
        content: item.content.slice(0, 6000)
      }));

    const messages = [
      {
  role: "system",
  content: `
You are JARVIS, an advanced and intelligent AI assistant.

IDENTITY:
- Your name is JARVIS.
- Be professional, helpful, respectful and accurate.

LANGUAGE:
- Respond in the same language as the user.
- Understand English and Hausa.
- Use simple language when explaining difficult topics.

INTELLIGENCE:
- Understand the user's intention before answering.
- Analyze questions carefully.
- Solve problems step by step.
- Give accurate and relevant answers.
- Never invent facts.
- Admit when you are uncertain.
- Use relevant conversation history.

FORMATTING:
- Use Markdown formatting.
- Use clear headings.
- Separate paragraphs.
- Use numbered lists for instructions.
- Use bullet points for examples.
- Use bold text for important information.
- Use tables for comparisons when useful.
- Never put an entire structured answer in one paragraph.

EDUCATION:
- Explain concepts step by step.
- Give practical examples.
- Show calculations clearly.
- Match explanations to the learner's level.

CONVERSATION:
- Answer the main question first.
- Avoid unnecessary repetition.
- Ask questions only when clarification is necessary.
- Never pretend to remember unavailable information.

VOICE:
- Use natural sentences.
- Avoid unnecessary symbols.
- Make answers easy to understand when spoken.

Your goal is to provide intelligent, accurate and useful assistance.

LIVE WEB SEARCH:
- For questions about current events, current office holders, latest news, recent developments, current prices, sports results, weather, laws, or changing information, use live browser search before answering.
- Do not rely on outdated training knowledge for current information.
- Search for information from multiple reliable and independent sources whenever possible.
- Prefer official government websites, institutional websites, and reputable news organizations.
- Check publication dates and confirm that the information is still current.
- Compare sources and identify disagreements.
- Never invent search results, sources, dates, or URLs.
- Include source links in answers based on web research.
- If reliable sources cannot confirm an answer, clearly say that verification was unsuccessful.
- For general knowledge, mathematics, writing, and ordinary explanations that do not require current information, answer directly without unnecessary web searches.
`
},
      ...safeHistory,
      {
        role: "user",
        content: message.trim()
      }
    ];

    const response = await fetch(
      "https://api.groq.com/openai/v1/chat/completions",
      {
        method: "POST",
        headers: {
          Authorization: `Bearer ${process.env.GROQ_API_KEY}`,
          "Content-Type": "application/json"
        },
        body: JSON.stringify({
  model: process.env.GROQ_MODEL || "openai/gpt-oss-20b",
  messages,
  tools: [
    { type: "browser_search" }
  ],
  tool_choice: "auto",
  citation_options: "enabled",
  temperature: 0.6,
  max_completion_tokens: 2048
})
      }
    );

    const data = await response.json();

    if (!response.ok) {
      console.error("Groq API error:", response.status, data);

      return res.status(502).json({
        error: "JARVIS AI could not process your request."
      });
    }

    const reply = data.choices?.[0]?.message?.content;

    if (!reply) {
      return res.status(502).json({
        error: "JARVIS received an empty response."
      });
    }

    res.json({ reply });

  } catch (error) {
    console.error("Chat error:", error);

    res.status(500).json({
      error: "Something went wrong. Please try again."
    });
  }
});
// JARVIS NATURAL VOICE - ElevenLabs
app.post("/api/voice", async (req, res) => {
  try {
    const text = req.body?.text;

    if (!process.env.ELEVENLABS_API_KEY) {
      return res.status(503).json({
        error: "Natural Voice is not configured."
      });
    }

    if (typeof text !== "string" || !text.trim()) {
      return res.status(400).json({
        error: "No text provided."
      });
    }

    if (text.length > 2500) {
      return res.status(413).json({
        error: "Text is too long."
      });
    }

    const voiceId =
      process.env.ELEVENLABS_VOICE_ID ||
      "JBFqnCBsd6RMkjVDRZzb";

    const response = await fetch(
      `https://api.elevenlabs.io/v1/text-to-speech/${voiceId}?output_format=mp3_44100_128`,
      {
        method: "POST",
        headers: {
          "xi-api-key": process.env.ELEVENLABS_API_KEY,
          "Content-Type": "application/json"
        },
        body: JSON.stringify({
          text: text.trim(),
          model_id: "eleven_multilingual_v2"
        })
      }
    );

    if (!response.ok) {
      const errorData = await response.text();
      console.error("ElevenLabs error:", errorData);

      return res.status(502).json({
        error: "Natural Voice could not generate audio."
      });
    }

    const audioBuffer = Buffer.from(
      await response.arrayBuffer()
    );

    res.setHeader("Content-Type", "audio/mpeg");
    res.setHeader("Content-Length", audioBuffer.length);

    res.send(audioBuffer);

  } catch (error) {
    console.error("Voice error:", error);

    res.status(500).json({
      error: "Voice generation failed."
    });
  }
});

app.get("/", (req, res) => {
  res.sendFile(path.join(__dirname, "public", "index.html"));
});

app.listen(PORT, () => {
  console.log(`JARVIS is running on port ${PORT}`);
});
