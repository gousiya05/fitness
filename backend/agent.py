"""
FlexAI — Intelligent Python AI Agent (CIA-3)
Implements a goal-directed, tool-using AI Agent (`FlexAIAgent`) that:
  1. Perceives user biometric state, fitness goal, and natural-language query.
  2. Reasons about which internal ML models and domain tools to invoke.
  3. Executes selected tools (`bmi_metabolic_tool`, `calorie_burn_tool`, `workout_planner_tool`).
  4. Synthesizes an actionable recommendation with an explicit reasoning trace,
     optionally enhanced by Gemini (`gemini-3.5-flash-lite`) when GEMINI_API_KEY is set.
"""

import ast
import json
import logging
import os
import urllib.error
import urllib.request
from typing import Any, Dict, List, Optional

import numpy as np

log = logging.getLogger("fitai.agent")


class FlexAIAgent:
    """Goal-directed fitness & nutrition AI agent backed by scikit-learn models."""

    def __init__(self, models_registry: dict):
        self.models = models_registry

    # ── 1. PERCEPTION & INTENT CLASSIFICATION ────────────────────────────────
    def _select_tools(self, query: str) -> List[str]:
        q = (query or "").lower()
        selected: List[str] = []

        if any(k in q for k in ("bmi", "weight", "fat", "calorie", "macro", "diet", "nutrition", "protein", "bmr", "tdee", "cut", "bulk")):
            selected.append("bmi_metabolic_tool")

        if any(k in q for k in ("burn", "cardio", "run", "heart", "expenditure", "session", "hiit", "fat burn")):
            selected.append("calorie_burn_tool")

        if any(k in q for k in ("workout", "exercise", "train", "muscle", "strength", "plan", "program", "split", "ab", "leg", "chest", "back")):
            selected.append("workout_planner_tool")

        # Default: run full holistic assessment if query is broad or greeting
        if not selected:
            selected = ["bmi_metabolic_tool", "workout_planner_tool"]

        return selected

    # ── 2. AGENT TOOLS ───────────────────────────────────────────────────────
    def _run_bmi_metabolic_tool(self, profile: Dict[str, Any]) -> Dict[str, Any]:
        weight = float(profile.get("weight", 75))
        height = float(profile.get("height", 180))
        age = int(profile.get("age", 25))
        gender = str(profile.get("gender", "Male"))
        goal = str(profile.get("fitness_goal", "maintenance"))

        h_m = height / 100.0
        bmi_val = round(weight / (h_m * h_m), 1)

        category = "Normal"
        model_used = False
        bmi_model = self.models.get("bmi")
        bmi_encoder = self.models.get("bmi_encoder")

        if bmi_model is not None and bmi_encoder is not None:
            try:
                g_num = 1 if gender.lower().startswith("m") else 0
                pred = bmi_model.predict(np.array([[g_num, height, weight]]))[0]
                category = str(bmi_encoder.inverse_transform([pred])[0])
                model_used = True
            except Exception as exc:
                log.warning(f"Agent bmi_model fallback: {exc}")

        if not model_used:
            if bmi_val < 18.5:
                category = "Underweight"
            elif bmi_val < 25:
                category = "Normal"
            elif bmi_val < 30:
                category = "Overweight"
            else:
                category = "Obese"

        # Mifflin-St Jeor BMR & TDEE
        bmr = round(10 * weight + 6.25 * height - 5 * age + (5 if gender.lower().startswith("m") else -161))
        tdee = round(bmr * 1.55)
        target_cal = tdee - 500 if goal == "weight_loss" else (tdee + 300 if goal == "muscle_gain" else tdee)
        protein_g = round(weight * (2.2 if goal == "muscle_gain" else (2.0 if goal == "weight_loss" else 1.8)))
        fat_g = round((target_cal * 0.25) / 9)
        carbs_g = max(50, round((target_cal - protein_g * 4 - fat_g * 9) / 4))

        return {
            "tool": "bmi_metabolic_tool",
            "model_used": model_used,
            "bmi": bmi_val,
            "category": category,
            "bmr_kcal": bmr,
            "tdee_kcal": tdee,
            "target_calories_kcal": target_cal,
            "macros_g": {"protein": protein_g, "carbs": carbs_g, "fat": fat_g},
        }

    def _run_calorie_burn_tool(self, profile: Dict[str, Any]) -> Dict[str, Any]:
        weight = float(profile.get("weight", 75))
        height = float(profile.get("height", 180))
        age = int(profile.get("age", 25))
        gender = str(profile.get("gender", "Male"))
        duration = float(profile.get("duration", 40))
        heart_rate = float(profile.get("heart_rate", 140))
        body_temp = float(profile.get("body_temp", 37.2))

        burned = round((heart_rate * 0.6309 - weight * 0.1988 + age * 0.2017 - 55.0969) * (duration / 4.184), 1)
        burned = max(50.0, burned)
        model_used = False

        cal_model = self.models.get("calorie")
        cal_encoder = self.models.get("calorie_encoder")
        if cal_model is not None and cal_encoder is not None:
            try:
                g_num = 1 if gender.lower().startswith("m") else 0
                pred = cal_model.predict(np.array([[g_num, age, height, weight, duration, heart_rate, body_temp]]))[0]
                burned = round(float(pred), 1)
                model_used = True
            except Exception as exc:
                log.warning(f"Agent calorie_model fallback: {exc}")

        return {
            "tool": "calorie_burn_tool",
            "model_used": model_used,
            "assumed_duration_min": duration,
            "assumed_heart_rate_bpm": heart_rate,
            "estimated_calories_burned": burned,
            "estimated_fat_burn_grams": round((burned * 0.6) / 9.0, 1),
        }

    def _run_workout_planner_tool(self, profile: Dict[str, Any]) -> Dict[str, Any]:
        goal = str(profile.get("fitness_goal", "muscle_gain"))
        level = str(profile.get("experience_level", "intermediate"))

        df = self.models.get("workout")
        matched_program = None
        model_used = False

        if df is not None:
            try:
                goal_kw = {
                    "weight_loss": ["Weight Loss", "Fat Loss", "Cardio"],
                    "muscle_gain": ["Bodybuilding", "Strength", "Hypertrophy", "Muscle"],
                    "maintenance": ["General Fitness", "Athletics", "Conditioning"],
                }.get(goal, ["General Fitness"])
                level_kw = {
                    "beginner": ["Beginner", "Novice"],
                    "intermediate": ["Intermediate"],
                    "advanced": ["Advanced"],
                }.get(level, ["Intermediate"])

                def _has(cell: str, kws: List[str]) -> bool:
                    try:
                        vals = ast.literal_eval(cell) if isinstance(cell, str) else []
                        return any(k in v for k in kws for v in vals)
                    except Exception:
                        return False

                filtered = df[df["goal"].apply(lambda c: _has(c, goal_kw)) & df["level"].apply(lambda c: _has(c, level_kw))]
                if filtered.empty:
                    filtered = df[df["goal"].apply(lambda c: _has(c, goal_kw))]
                if filtered.empty:
                    filtered = df

                best = filtered.sort_values("total_exercises", ascending=False).iloc[0]
                matched_program = {
                    "title": str(best["title"]).strip(),
                    "program_length_weeks": str(best.get("program_length", "N/A")),
                    "total_exercises": int(best.get("total_exercises", 0)),
                }
                model_used = True
            except Exception as exc:
                log.warning(f"Agent workout_planner_tool fallback: {exc}")

        return {
            "tool": "workout_planner_tool",
            "model_used": model_used,
            "goal": goal,
            "experience_level": level,
            "recommended_program": matched_program,
        }

    # ── 3. OPTIONAL GEMINI SYNTHESIS IN PYTHON ───────────────────────────────
    def _synthesize_with_gemini(self, query: str, profile: Dict[str, Any], tool_outputs: Dict[str, Any]) -> Optional[str]:
        api_key = os.getenv("GEMINI_API_KEY", "").strip()
        if not api_key or api_key == "MY_GEMINI_API_KEY":
            return None

        url = f"https://generativelanguage.googleapis.com/v1beta/models/gemini-3.5-flash-lite:generateContent?key={api_key}"
        prompt = (
            "You are FlexAI, an intelligent Python fitness agent. "
            "Based on the user's question and the real ML tool outputs below, provide a concise, actionable coaching response (3-5 sentences).\n\n"
            f"User Query: {query}\n"
            f"User Profile: {json.dumps(profile)}\n"
            f"ML Tool Outputs: {json.dumps(tool_outputs)}\n"
        )
        payload = json.dumps({
            "contents": [{"parts": [{"text": prompt}]}],
        }).encode("utf-8")

        req = urllib.request.Request(url, data=payload, headers={"Content-Type": "application/json"}, method="POST")
        try:
            with urllib.request.urlopen(req, timeout=12) as resp:
                data = json.loads(resp.read().decode("utf-8"))
                return data["candidates"][0]["content"]["parts"][0]["text"].strip()
        except Exception as exc:
            log.warning(f"Agent Gemini synthesis skipped: {exc}")
            return None

    # ── 4. MAIN AGENT RUN LOOP ───────────────────────────────────────────────
    def run(self, query: str, profile: Dict[str, Any]) -> Dict[str, Any]:
        reasoning_steps: List[str] = []
        reasoning_steps.append(
            f"Perceived user state: age={profile.get('age', 25)}, weight={profile.get('weight', 75)}kg, "
            f"height={profile.get('height', 180)}cm, goal={profile.get('fitness_goal', 'maintenance')}."
        )

        tools_to_run = self._select_tools(query)
        reasoning_steps.append(f"Selected agent tools based on query intent: {', '.join(tools_to_run)}.")

        tool_outputs: Dict[str, Any] = {}
        for tool_name in tools_to_run:
            if tool_name == "bmi_metabolic_tool":
                res = self._run_bmi_metabolic_tool(profile)
                tool_outputs["bmi_metabolic"] = res
                reasoning_steps.append(
                    f"Executed bmi_metabolic_tool (ML={res['model_used']}): BMI={res['bmi']} ({res['category']}), "
                    f"Target={res['target_calories_kcal']} kcal/day."
                )
            elif tool_name == "calorie_burn_tool":
                res = self._run_calorie_burn_tool(profile)
                tool_outputs["calorie_burn"] = res
                reasoning_steps.append(
                    f"Executed calorie_burn_tool (ML={res['model_used']}): {res['estimated_calories_burned']} kcal "
                    f"for {res['assumed_duration_min']} min."
                )
            elif tool_name == "workout_planner_tool":
                res = self._run_workout_planner_tool(profile)
                tool_outputs["workout_planner"] = res
                prog = res.get("recommended_program")
                prog_title = prog["title"] if prog else f"{res['goal']} ({res['experience_level']})"
                reasoning_steps.append(
                    f"Executed workout_planner_tool (ML={res['model_used']}): matched '{prog_title}'."
                )

        # Synthesize final decision
        llm_answer = self._synthesize_with_gemini(query, profile, tool_outputs)
        used_llm = llm_answer is not None

        if llm_answer:
            response_text = llm_answer
            reasoning_steps.append("Synthesized personalized response via Gemini 3.5 Flash Lite using ML tool outputs.")
        else:
            parts = []
            if "bmi_metabolic" in tool_outputs:
                bm = tool_outputs["bmi_metabolic"]
                m = bm["macros_g"]
                parts.append(
                    f"Your BMI is {bm['bmi']} ({bm['category']}). For your {profile.get('fitness_goal', 'maintenance').replace('_', ' ')} goal, "
                    f"target {bm['target_calories_kcal']} kcal/day ({m['protein']}g protein, {m['carbs']}g carbs, {m['fat']}g fat)."
                )
            if "calorie_burn" in tool_outputs:
                cb = tool_outputs["calorie_burn"]
                parts.append(
                    f"A {cb['assumed_duration_min']}-minute session at {cb['assumed_heart_rate_bpm']} BPM burns ~{cb['estimated_calories_burned']} kcal "
                    f"({cb['estimated_fat_burn_grams']}g fat oxidation)."
                )
            if "workout_planner" in tool_outputs:
                wp = tool_outputs["workout_planner"]
                if wp.get("recommended_program"):
                    p = wp["recommended_program"]
                    parts.append(
                        f"Recommended program: '{p['title']}' ({p['program_length_weeks']} weeks, {p['total_exercises']} exercises) "
                        f"for {wp['experience_level']} level."
                    )
            response_text = " ".join(parts)
            reasoning_steps.append("Synthesized deterministic multi-factor recommendation from ML tool outputs.")

        msg_type = "nutrition" if "bmi_metabolic" in tool_outputs and "workout_planner" not in tool_outputs else (
            "workout" if "workout_planner" in tool_outputs else "text"
        )

        return {
            "content": response_text,
            "type": msg_type,
            "tools_used": tools_to_run,
            "reasoning_steps": reasoning_steps,
            "tool_outputs": tool_outputs,
            "llm_synthesized": used_llm,
        }
