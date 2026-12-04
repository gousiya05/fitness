import express from "express";
import bcrypt from "bcryptjs";
import jwt from "jsonwebtoken";
import multer from "multer";
import http from "http";
import https from "https";
import { GoogleGenAI } from "@google/genai";
import dotenv from "dotenv";
import mongoose from "mongoose";
import cors from "cors";
import { User } from "./models/User.js";
import { Progress } from "./models/Progress.js";
import { WorkoutHistory } from "./models/WorkoutHistory.js";

dotenv.config();

const app = express();
app.use(cors());
app.use(express.json({ limit: "20mb" }));

const upload = multer({ storage: multer.memoryStorage() });

const JWT_SECRET = process.env.JWT_SECRET || "flexai-secret-key-2026";
const USE_MONGODB = !!process.env.MONGODB_URI;
const ML_BACKEND_URL = process.env.ML_BACKEND_URL || "";

let mongoConnected = false;
async function ensureMongoConnected() {
  if (!USE_MONGODB || mongoConnected) return;
  if (mongoose.connection.readyState === 1) {
    mongoConnected = true;
    return;
  }
  await mongoose.connect(process.env.MONGODB_URI as string);
  mongoConnected = true;
}

let aiClient: GoogleGenAI | null = null;
function getAiClient() {
  if (!aiClient) {
    const apiKey = process.env.GEMINI_API_KEY;
    if (!apiKey || apiKey === "MY_GEMINI_API_KEY") {
      throw new Error("GEMINI_API_KEY is not configured. Add it in Vercel Environment Variables.");
    }
    aiClient = new GoogleGenAI({ apiKey });
  }
  return aiClient;
}

const authenticate = (req: any, res: any, next: any) => {
  const token = req.headers.authorization?.split(" ")[1];
  if (!token) return res.status(401).json({ error: "Unauthorized" });
  try {
    const decoded = jwt.verify(token, JWT_SECRET) as any;
    req.userId = decoded.userId;
    next();
  } catch {
    res.status(401).json({ error: "Invalid token" });
  }
};

function proxyToFastAPI(
  req: express.Request,
  res: express.Response,
  targetPath: string,
  method: "GET" | "POST" | "DELETE" = "POST"
): void {
  if (!ML_BACKEND_URL) {
    res.status(503).json({
      error: "ML backend unavailable",
      detail: "ML_BACKEND_URL is not configured in Vercel Environment Variables.",
    });
    return;
  }

  const parsed = new URL(`${ML_BACKEND_URL.replace(/\/$/, "")}${targetPath}`);
  const bodyStr =
    method !== "GET" && req.body && Object.keys(req.body).length > 0
      ? JSON.stringify(req.body)
      : "";

  const isHttps = parsed.protocol === "https:";
  const transport = isHttps ? https : http;

  const options: http.RequestOptions = {
    hostname: parsed.hostname,
    port: parsed.port ? parseInt(parsed.port, 10) : isHttps ? 443 : 80,
    path: parsed.pathname + (parsed.search || ""),
    method,
    headers: {
      "Content-Type": "application/json",
      "Content-Length": Buffer.byteLength(bodyStr),
    },
  };

  const upstream = transport.request(options, (upRes) => {
    let data = "";
    upRes.on("data", (chunk) => {
      data += chunk;
    });
    upRes.on("end", () => {
      try {
        const json = JSON.parse(data);
        res.status(upRes.statusCode || 200).json(json);
      } catch {
        res.status(upRes.statusCode || 500).json({ error: data || "Upstream non-JSON response" });
      }
    });
  });

  upstream.on("error", () => {
    res.status(503).json({
      error: "ML backend unavailable",
      detail: `Cannot connect to FastAPI at ${ML_BACKEND_URL}.`,
      ml_url: ML_BACKEND_URL,
    });
  });

  if (bodyStr) upstream.write(bodyStr);
  upstream.end();
}

// ────────────────────────────────────────────────────────
// Auth Routes
// ────────────────────────────────────────────────────────
app.post("/api/auth/register", async (req, res) => {
  try {
    const { email, password, firstName, lastName } = req.body;
    if (!email || !password || password.length < 6) {
      return res.status(400).json({ error: "Valid email and password (min 6 chars) required" });
    }
    if (USE_MONGODB) {
      await ensureMongoConnected();
      const existingUser = await User.findOne({ email });
      if (existingUser) return res.status(400).json({ error: "User already exists" });
      const hashedPassword = await bcrypt.hash(password, 10);
      await User.create({ email, password: hashedPassword, firstName, lastName, onboarded: false });
    }
    const token = jwt.sign({ userId: email }, JWT_SECRET);
    res.json({ token, user: { email, firstName, lastName, onboarded: false } });
  } catch (error: any) {
    res.status(500).json({ error: error.message });
  }
});

app.post("/api/auth/login", async (req, res) => {
  try {
    const { email, password } = req.body;
    if (USE_MONGODB) {
      await ensureMongoConnected();
      const user = await User.findOne({ email });
      if (!user) return res.status(400).json({ error: "User not found" });
      if (!user.password || !(await bcrypt.compare(password, user.password))) {
        return res.status(400).json({ error: "Invalid credentials" });
      }
      const token = jwt.sign({ userId: email }, JWT_SECRET);
      const userObj = user.toObject();
      delete userObj.password;
      res.json({ token, user: userObj });
    } else {
      const token = jwt.sign({ userId: email }, JWT_SECRET);
      res.json({ token, user: { email, firstName: "User", onboarded: true } });
    }
  } catch (error: any) {
    res.status(500).json({ error: error.message });
  }
});

// ────────────────────────────────────────────────────────
// Profile, Progress & Workout History
// ────────────────────────────────────────────────────────
app.get("/api/user/profile", authenticate, async (req: any, res) => {
  try {
    if (USE_MONGODB) {
      await ensureMongoConnected();
      const user = await User.findOne({ email: req.userId });
      res.json(user ? user : {});
    } else {
      res.json({ email: req.userId });
    }
  } catch (error: any) {
    res.status(500).json({ error: error.message });
  }
});

app.post("/api/user/profile", authenticate, async (req: any, res) => {
  try {
    if (USE_MONGODB) {
      await ensureMongoConnected();
      await User.findOneAndUpdate({ email: req.userId }, { ...req.body, onboarded: true });
    }
    res.json({ success: true });
  } catch (error: any) {
    res.status(500).json({ error: error.message });
  }
});

app.get("/api/progress", authenticate, async (req: any, res) => {
  try {
    if (USE_MONGODB) {
      await ensureMongoConnected();
      const progress = await Progress.find({ email: req.userId }).sort({ date: 1 }).limit(30);
      res.json(progress);
    } else {
      res.json([]);
    }
  } catch (error: any) {
    res.status(500).json({ error: error.message });
  }
});

app.post("/api/progress", authenticate, async (req: any, res) => {
  try {
    if (USE_MONGODB) {
      await ensureMongoConnected();
      const newProgress = await Progress.create({ email: req.userId, ...req.body });
      res.json(newProgress);
    } else {
      res.json({ success: true });
    }
  } catch (error: any) {
    res.status(500).json({ error: error.message });
  }
});

app.get("/api/workout-history", authenticate, async (req: any, res) => {
  try {
    if (USE_MONGODB) {
      await ensureMongoConnected();
      const history = await WorkoutHistory.find({ email: req.userId }).sort({ date: -1 }).limit(50);
      res.json(history);
    } else {
      res.json([]);
    }
  } catch (error: any) {
    res.status(500).json({ error: error.message });
  }
});

app.post("/api/workout-history", authenticate, async (req: any, res) => {
  try {
    if (USE_MONGODB) {
      await ensureMongoConnected();
      const newWorkout = await WorkoutHistory.create({ email: req.userId, ...req.body });
      res.json(newWorkout);
    } else {
      res.json({ success: true });
    }
  } catch (error: any) {
    res.status(500).json({ error: error.message });
  }
});

// ────────────────────────────────────────────────────────
// Food Scanner & Gemini Proxy
// ────────────────────────────────────────────────────────
app.post("/api/food/scan", authenticate, upload.single("image"), async (req: any, res) => {
  try {
    if (!req.file) return res.status(400).json({ error: "No image provided" });

    const apiKey = process.env.GEMINI_API_KEY;
    if (!apiKey || apiKey === "MY_GEMINI_API_KEY") {
      return res.status(503).json({
        error: "Gemini API key not configured",
        detail: "Food scanning requires GEMINI_API_KEY in Vercel Environment Variables.",
        gemini_required: true,
      });
    }

    const ai = getAiClient();
    const prompt = `Analyze this food image. Return ONLY strict JSON (no markdown):
{
  "foodItems": [{"name":"string","calories":number,"protein":"Xg","carbs":"Xg","fat":"Xg","fiber":"Xg","sugar":"Xg","portion":"serving description"}],
  "totalCalories": number,
  "recommendation": "brief health tip string",
  "isHealthy": boolean,
  "confidence": "estimated|database|image-analysis",
  "disclaimer": "Nutritional values are estimates based on visual analysis"
}`;

    const result = await ai.models.generateContent({
      model: "gemini-3.5-flash-lite",
      contents: [
        prompt,
        { inlineData: { data: req.file.buffer.toString("base64"), mimeType: req.file.mimetype } },
      ],
    });

    const text = result.text || "";
    const cleaned = text.replace(/^```json\s*/i, "").replace(/```\s*$/, "").trim();
    const jsonMatch = cleaned.match(/\{[\s\S]*\}/);
    if (!jsonMatch) throw new Error("AI returned invalid JSON structure");

    res.json(JSON.parse(jsonMatch[0]));
  } catch (error: any) {
    console.error("Scanner Error:", error);
    res.status(500).json({ error: error.message || "Analysis failed" });
  }
});

app.get("/api/health", (_req, res) => {
  res.json({
    status: "ok",
    apiKeyConfigured: !!process.env.GEMINI_API_KEY && process.env.GEMINI_API_KEY !== "MY_GEMINI_API_KEY",
    dbConfigured: USE_MONGODB,
    mlBackend: ML_BACKEND_URL || null,
  });
});

app.post("/api/gemini/generate", async (req, res) => {
  try {
    const { prompt, systemInstruction } = req.body;
    const ai = getAiClient();
    const result = await ai.models.generateContent({
      model: "gemini-3.5-flash-lite",
      contents: prompt,
      config: {
        responseMimeType: "application/json",
        systemInstruction: systemInstruction || "You are a fitness expert.",
      },
    });
    res.json({ text: result.text });
  } catch (error: any) {
    console.error("Gemini Error:", error);
    res.status(500).json({ error: error.message });
  }
});

// ────────────────────────────────────────────────────────
// ML Proxy Routes
// ────────────────────────────────────────────────────────
app.get("/api/ml/health", (req, res) => proxyToFastAPI(req, res, "/health", "GET"));
app.post("/api/ml/predict-bmi", (req, res) => proxyToFastAPI(req, res, "/predict-bmi", "POST"));
app.post("/api/ml/predict-calories", (req, res) => proxyToFastAPI(req, res, "/predict-calories", "POST"));
app.post("/api/ml/recommend-workout", (req, res) => proxyToFastAPI(req, res, "/recommend-workout", "POST"));
app.post("/api/ml/agent/advise", (req, res) => proxyToFastAPI(req, res, "/agent/advise", "POST"));
app.get("/api/ml/lab/datasets", (req, res) => proxyToFastAPI(req, res, "/lab/datasets", "GET"));
app.get("/api/ml/lab/algorithms", (req, res) => proxyToFastAPI(req, res, "/lab/algorithms", "GET"));
app.post("/api/ml/lab/train", (req, res) => proxyToFastAPI(req, res, "/lab/train", "POST"));
app.get("/api/ml/lab/models", (req, res) => proxyToFastAPI(req, res, "/lab/models", "GET"));
app.post("/api/ml/lab/predict", (req, res) => proxyToFastAPI(req, res, "/lab/predict", "POST"));
app.get("/api/ml/lab/compare", (req, res) => proxyToFastAPI(req, res, "/lab/compare", "GET"));
app.delete("/api/ml/lab/model/:id", (req, res) => proxyToFastAPI(req, res, `/lab/model/${req.params.id}`, "DELETE"));
app.get("/api/ml/lab/dataset/:name", (req, res) => proxyToFastAPI(req, res, `/lab/dataset/${req.params.name}`, "GET"));

export default app;
