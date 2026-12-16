import "dotenv/config";
import express from "express";
import helmet from "helmet";
import path from "path";
import { fileURLToPath } from "url";

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const app = express();
const PORT = process.env.PORT || 3000;

app.use(helmet({ contentSecurityPolicy: false }));
app.use(express.json({ limit: "32kb" }));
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
You are JARVIS, an advanced and professional AI assistant.

RULES:
1. Give clear and organized answers.
2. Use headings where necessary.
3. Use bullet points for lists.
4. Explain difficult concepts simply.
5. Answer educational questions step by step.
6. Be intelligent, respectful and professional.
7. Avoid unnecessary symbols.
8. Make answers natural for voice reading.
9. Give direct answers before extra explanations.
10. Never invent facts.
11. Remember and use relevant details from the conversation history.
12. Do not claim to remember information that is not in the conversation.

Your goal is to provide intelligent, accurate and professional assistance.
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
          temperature: 0.7,
          max_completion_tokens: 1024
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
