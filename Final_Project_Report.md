# Final Project Report: FlexAI — Intelligent Fitness AI Agent

**Course / Assignment:** CIA-3: Design and Development of an Intelligent AI Agent

---

## 1. Problem Statement
Modern fitness tracking is fragmented across separate apps for BMI/metabolic calculation, calorie estimation, workout planning, meal analysis, and posture correction. Users lack a single **intelligent AI agent** that perceives their physiological state, reasons over their goals, selects appropriate machine learning models and domain tools, and delivers unified, actionable recommendations.

---

## 2. Objectives
- **Python Intelligent AI Agent (`FlexAIAgent`):** Build a goal-directed Python agent (`backend/agent.py`) that perceives biometric state and user queries, selects ML tools, executes predictions, and produces an explicit reasoning trace.
- **Machine Learning Pipelines:** Serve pre-trained `scikit-learn` models (`.pkl`) for BMI classification, calorie burn regression, and workout program recommendation, plus an interactive ML Algorithm Lab (`backend/main.py`).
- **Multimodal Generative AI & Computer Vision:** Integrate Google Gemini (`gemini-3.5-flash-lite`) for visual food nutrition scanning and natural-language synthesis, alongside MediaPipe Pose for real-time exercise repetition counting and form feedback.
- **Modern SaaS Web Application:** Deliver a responsive React 19 + TypeScript + Tailwind CSS dashboard connected to Node.js/Express and FastAPI.

---

## 3. Intelligent AI Agent Architecture (`backend/agent.py`)
The Python agent (`FlexAIAgent`) follows a **Perception → Reasoning/Tool Selection → Execution → Synthesis** loop via `POST /agent/advise`:
1. **Perception:** Reads user biometric parameters (`age`, `gender`, `height`, `weight`, `fitness_goal`, `experience_level`) and natural-language query.
2. **Reasoning & Tool Selection:** Classifies query intent and dynamically selects one or more domain tools:
   - `bmi_metabolic_tool`: Runs `bmi_model.pkl` + Mifflin-St Jeor BMR/TDEE and macro calculation.
   - `calorie_burn_tool`: Runs `calorie_model.pkl` to estimate energy expenditure and fat oxidation.
   - `workout_planner_tool`: Queries `workout_recommendation.pkl` (2,598 workout programs) and adapts volume to experience level.
3. **Synthesis & Explainability:** Combines tool outputs into a tailored coaching response (enhanced by Gemini `gemini-3.5-flash-lite` when `GEMINI_API_KEY` is configured, with deterministic multi-factor fallback) and returns `tools_used` and `reasoning_steps` to the UI.

---

## 4. Datasets & Algorithms Used
- **Pre-trained `scikit-learn` Models (`backend/models/`):**
  - `bmi_model.pkl` & `bmi_encoder.pkl` — BMI health category classification.
  - `calorie_model.pkl` & `calorie_encoder.pkl` — Exercise calorie expenditure regression based on gender, age, height, weight, duration, heart rate, and body temperature.
  - `workout_recommendation.pkl` — Structured dataset of 2,598 workout programs filtered by goal and experience level.
- **ML Algorithm Lab (`/lab/train`, `/lab/compare`):** Supports training and comparing Logistic Regression, Random Forest, Decision Tree, KNN, SVM, Gradient Boosting, and Linear Regression on fitness datasets.
- **Computer Vision (MediaPipe Pose):** Real-time browser-based skeletal landmark detection and joint-angle rep counting (`PoseDetector.tsx`).
- **Generative AI (Google Gemini `gemini-3.5-flash-lite`):** Food image nutrition analysis (`POST /api/food/scan`), AI diet/workout synthesis, and agent response generation.

---

## 5. System Architecture
- **Frontend:** React 19, TypeScript, Vite, Tailwind CSS, Recharts, Lucide React (`src/`).
- **API Gateway & Auth:** Node.js + Express (`server.ts` / `api/server.ts`) with JWT + bcrypt authentication, Multer image uploads, Gemini proxy, and FastAPI proxy (`/api/ml/*`).
- **Python AI & ML Backend:** FastAPI + Uvicorn (`backend/main.py`, `backend/agent.py`) running on port `8000`.
- **Database:** MongoDB via Mongoose (`User`, `Progress`, `WorkoutHistory`) with localStorage/in-memory fallback.

---

## 6. Results & Verification
- **Python ML & Agent Backend:** Loads all 5 `.pkl` artifacts at startup and exposes `/health`, `/predict-bmi`, `/predict-calories`, `/recommend-workout`, `/agent/advise`, and `/lab/*`.
- **Frontend & Gateway:** TypeScript (`tsc --noEmit`) and Vite production build (`npm run build`) pass with zero errors; `/api/gemini/generate` and `/api/ml/agent/advise` verified live.

---

## 7. Future Scope
- Wearable telemetry sync (Apple HealthKit / Google Fit).
- Persistent workout & scan history analytics synced across devices.
- Multi-turn conversational memory in `FlexAIAgent`.
