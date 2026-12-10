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

app.get("/api/health", (_req, res) => {
  res.json({
    status: "ok",
    app: "JARVIS",
    aiConfigured: Boolean(process.env.GROQ_API_KEY)
  });
});

// Groq integration will be added and tested in Phase 2.
// The API key must only be stored in the hosting provider's environment settings.
app.post("/api/chat", (_req, res) => {
  if (!process.env.GROQ_API_KEY) {
    return res.status(503).json({
      error: "JARVIS AI is not configured yet. Add GROQ_API_KEY during Phase 2."
    });
  }
  return res.status(501).json({
    error: "Groq chat endpoint will be enabled in Phase 2."
  });
});

app.get("*", (_req, res) => {
  res.sendFile(path.join(__dirname, "public", "index.html"));
});

app.listen(PORT, () => {
  console.log(`JARVIS is running on port ${PORT}`);
});
