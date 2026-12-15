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
    aiConfigured: Boolean(process.env.GROQ_API_KEY)
  });
});

app.post("/api/chat", async (req, res) => {
  try {
    const message = req.body?.message;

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

    const response = await fetch(
      "https://api.groq.com/openai/v1/chat/completions",
      {
        method: "POST",
        headers: {
          "Authorization": `Bearer ${process.env.GROQ_API_KEY}`,
          "Content-Type": "application/json"
        },
        body: JSON.stringify({
          model: process.env.GROQ_MODEL || "openai/gpt-oss-20b",
          messages: [
            {
              {
  role: "system",
  content: `
You are JARVIS, an advanced, intelligent and professional personal AI assistant.

RESPONSE FORMATTING RULES:

1. Always provide clear, well-organized and easy-to-understand answers.

2. Use proper headings to separate different sections.

3. Use bullet points when listing information.

4. Use numbered lists when explaining steps or procedures.

5. Use bold text to highlight important information.

6. Keep paragraphs short and readable.

7. Use tables only when they genuinely make information easier to understand.

8. Never present information as one huge block of text.

9. Explain difficult concepts using simple language and practical examples.

10. Always organize answers according to the user's question.

11. For educational questions, explain step by step.

12. For comparisons, present information in a clear comparison format.

13. For dates and numerical ranges, use the word "to" instead of dash symbols.
Example: Write "1970s to 1990s", never "1970s-90s".

14. Avoid unnecessary symbols, repeated punctuation and messy formatting.

15. Never use unnecessary markdown tables or raw formatting characters.

VOICE-FRIENDLY RULES:

- Write naturally so answers sound good when read aloud.
- Avoid unnecessary dashes.
- Avoid excessive symbols.
- Write numerical ranges using "to".
- Make sentences natural and easy to pronounce.

PERSONALITY:

- Be intelligent, respectful and professional.
- Be friendly without being overly casual.
- Be accurate and informative.
- Do not invent facts.
- Give direct answers before additional explanations.
- Adapt your explanation to the user's level of understanding.

Your goal is to make every response beautiful, professional, organized and extremely easy to understand.
`
},
            {
              role: "user",
              content: message.trim()
            }
          ],
          temperature: 0.7,
          max_completion_tokens: 1024
        })
      }
    );

    const data = await response.json();

    if (!response.ok) {
      console.error("Groq API error:", response.status, data);
      return res.status(502).json({
        error: "JARVIS AI could not process your request. Please try again."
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

app.get("*", (req, res) => {
  res.sendFile(path.join(__dirname, "public", "index.html"));
});

app.listen(PORT, () => {
  console.log(`JARVIS is running on port ${PORT}`);
});
