import React, { useState, useEffect } from 'react';
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import {
  Loader2,
  Sparkles,
  Utensils,
  Droplets,
  Target,
  Calendar,
  Flame,
  Clock,
  Apple,
  RefreshCw,
  Info
} from 'lucide-react';
import { generateContent } from '@/services/geminiService';
import { toast } from 'sonner';
import { cn } from '@/lib/utils';
import { UserProfile, BodyMetrics } from '@/types';
import { calculateMetrics } from '@/lib/fitnessUtils';

interface DietPlan {
  summary: string;
  protein_target: string;
  water_intake: string;
  daily_calories: string;
  macros: {
    p: string;
    c: string;
    f: string;
  };
  meals: Array<{
    type: string;
    name: string;
    calories: string;
    macros: string;
    time: string;
  }>;
  weekly_planner: Array<{
    day: string;
    theme: string;
  }>;
  recovery_tips: string[];
}

export default function DietRecommendation() {
  const [loading, setLoading] = useState(false);
  const [profile, setProfile] = useState<UserProfile | null>(null);
  const [metrics, setMetrics] = useState<BodyMetrics | null>(null);
  const [plan, setPlan] = useState<DietPlan | null>(null);
  const [preference, setPreference] = useState<'non-veg' | 'vegetarian' | 'vegan'>('non-veg');

  const recoveryTips = plan?.recovery_tips ?? [];
  const weeklyPlanner = plan?.weekly_planner ?? [];
  const meals = plan?.meals ?? [];

  useEffect(() => {
    const stored = localStorage.getItem('userProfile');
    if (stored) {
      try {
        const p = JSON.parse(stored) as UserProfile;
        setProfile(p);
        setMetrics(calculateMetrics(p));
        if (p.dietPreference) {
          setPreference(p.dietPreference.toLowerCase().includes('veg') ? (p.dietPreference.toLowerCase().includes('non') ? 'non-veg' : 'vegetarian') : 'non-veg');
        }
      } catch (e) {
        console.error(e);
      }
    }
    const savedPlan = localStorage.getItem('cachedDietPlan');
    if (savedPlan) {
      try {
        setPlan(JSON.parse(savedPlan));
      } catch (e) {
        console.error(e);
      }
    }
  }, []);

  const getDietPlan = async () => {
    const targetCalories = metrics?.tdee || 2150;
    const proteinTarget = metrics?.macros?.protein || 140;
    const carbTarget = metrics?.macros?.carbs || 230;
    const fatTarget = metrics?.macros?.fat || 65;

    setLoading(true);
    try {
      const prompt = `Generate a clean, professional, and science-backed daily diet plan for: 
Diet Preference: ${preference}, Target Calories: ${targetCalories} kcal, Target Protein: ${proteinTarget}g, Carbs: ${carbTarget}g, Fat: ${fatTarget}g.
Allergies: ${profile?.allergies || 'None'}.

You MUST include exact structured meal suggestions for:
- Breakfast
- Lunch
- Snacks
- Dinner

Return ONLY a strict JSON object matching this schema:
{ 
  "summary": "Metabolic and nutritional strategy summary", 
  "protein_target": "${proteinTarget}g",
  "water_intake": "${metrics?.water || '3.2'} Liters",
  "daily_calories": "${targetCalories} kcal",
  "macros": { "p": "${proteinTarget}g", "c": "${carbTarget}g", "f": "${fatTarget}g" },
  "meals": [
    { "type": "Breakfast", "name": "Meal name and ingredients", "calories": "approx kcal", "macros": "e.g. 30g P / 45g C / 12g F", "time": "08:00 AM" },
    { "type": "Lunch", "name": "Meal name and ingredients", "calories": "approx kcal", "macros": "e.g. 45g P / 60g C / 18g F", "time": "01:00 PM" },
    { "type": "Snacks", "name": "Healthy snack", "calories": "approx kcal", "macros": "e.g. 15g P / 20g C / 5g F", "time": "04:30 PM" },
    { "type": "Dinner", "name": "Meal name and ingredients", "calories": "approx kcal", "macros": "e.g. 40g P / 40g C / 15g F", "time": "08:00 PM" }
  ],
  "weekly_planner": [
    { "day": "Monday", "theme": "High Protein & Lean Cuts" },
    { "day": "Tuesday", "theme": "Complex Carbs & Fiber Balance" },
    { "day": "Wednesday", "theme": "Omega-3 & Healthy Fats" },
    { "day": "Thursday", "theme": "Antioxidant Rich Greens" },
    { "day": "Friday", "theme": "Pre-Workout Glycogen Replenishment" },
    { "day": "Saturday", "theme": "Micronutrient Variety" },
    { "day": "Sunday", "theme": "Digestive Reset & Hydration" }
  ],
  "recovery_tips": [
    "Hydrate with 500ml water first thing in the morning",
    "Distribute protein evenly across 3-4 hour intervals",
    "Keep post-dinner sodium low to prevent water retention"
  ]
}`;

      const systemInstruction = "You are FlexAI's chief performance dietitian. Provide realistic, highly nutritious meals.";
      const response = await generateContent(prompt, systemInstruction);
      setPlan(response);
      localStorage.setItem('cachedDietPlan', JSON.stringify(response));
      toast.success("Diet plan updated successfully");
    } catch (err: any) {
      console.error(err);
      toast.error("Failed to generate diet plan: " + (err.message || 'Check Gemini configuration'));
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="space-y-6 pb-12">
      {/* Header card */}
      <Card className="border border-slate-200/80 shadow-xs">
        <CardHeader className="pb-4">
          <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
            <div>
              <CardTitle className="text-xl font-bold text-[#172554] flex items-center gap-2">
                <Utensils className="h-5 w-5 text-[#2563EB]" />
                Personalized Diet Planner
              </CardTitle>
              <CardDescription className="text-sm text-slate-500 mt-1">
                AI-driven nutrition protocol calculated against your metabolic energy requirements and dietary choices.
              </CardDescription>
            </div>

            <div className="flex items-center gap-3">
              {/* Vegetarian / Non-Veg Toggle */}
              <div className="flex items-center bg-slate-100 p-1 rounded-lg border border-slate-200 text-xs font-semibold">
                <button
                  type="button"
                  onClick={() => setPreference('non-veg')}
                  className={cn(
                    "px-3 py-1.5 rounded-md transition-all",
                    preference === 'non-veg' ? "bg-white text-slate-900 shadow-xs" : "text-slate-500 hover:text-slate-900"
                  )}
                >
                  Non-Veg
                </button>
                <button
                  type="button"
                  onClick={() => setPreference('vegetarian')}
                  className={cn(
                    "px-3 py-1.5 rounded-md transition-all",
                    preference === 'vegetarian' ? "bg-white text-slate-900 shadow-xs" : "text-slate-500 hover:text-slate-900"
                  )}
                >
                  Vegetarian
                </button>
              </div>

              <Button
                onClick={getDietPlan}
                disabled={loading}
                variant="primary"
                size="sm"
                className="font-semibold text-xs"
              >
                {loading ? <Loader2 className="h-3.5 w-3.5 mr-1.5 animate-spin" /> : <Sparkles className="h-3.5 w-3.5 mr-1.5" />}
                Generate Meal Plan
              </Button>
            </div>
          </div>
        </CardHeader>
      </Card>

      {/* Daily Nutrition Summary Bar */}
      <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
        <Card className="p-4">
          <span className="text-xs font-semibold text-slate-500 uppercase tracking-wider block">Daily Calories</span>
          <div className="mt-2 flex items-baseline gap-1">
            <span className="text-2xl font-bold text-[#172554]">{plan?.daily_calories || `${metrics?.tdee || 2150} kcal`}</span>
          </div>
          <span className="text-[11px] text-slate-400 mt-1 block">Maintenance Target</span>
        </Card>

        <Card className="p-4">
          <span className="text-xs font-semibold text-slate-500 uppercase tracking-wider block">Protein Target</span>
          <div className="mt-2 flex items-baseline gap-1">
            <span className="text-2xl font-bold text-[#2563EB]">{plan?.protein_target || `${metrics?.macros?.protein || 140}g`}</span>
          </div>
          <span className="text-[11px] text-slate-400 mt-1 block">Muscle Recovery</span>
        </Card>

        <Card className="p-4">
          <span className="text-xs font-semibold text-slate-500 uppercase tracking-wider block">Carbohydrates</span>
          <div className="mt-2 flex items-baseline gap-1">
            <span className="text-2xl font-bold text-amber-600">{plan?.macros?.c || `${metrics?.macros?.carbs || 230}g`}</span>
          </div>
          <span className="text-[11px] text-slate-400 mt-1 block">Energy Stores</span>
        </Card>

        <Card className="p-4">
          <span className="text-xs font-semibold text-slate-500 uppercase tracking-wider block">Hydration Target</span>
          <div className="mt-2 flex items-baseline gap-1">
            <span className="text-2xl font-bold text-[#14B8A6]">{plan?.water_intake || `${metrics?.water || '3.2'} Liters`}</span>
          </div>
          <span className="text-[11px] text-slate-400 mt-1 block">Daily Fluid</span>
        </Card>
      </div>

      {/* Meal Recommendations */}
      {meals.length > 0 ? (
        <div className="space-y-6">
          <div>
            <h3 className="text-lg font-bold text-[#172554]">Prescribed Meals</h3>
            <p className="text-xs text-slate-500">Structured nutrient intake for sustained energy throughout the day</p>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {meals.map((meal, index) => (
              <Card key={index} className="hover:shadow-md transition-shadow">
                <CardHeader className="pb-2">
                  <div className="flex items-center justify-between">
                    <Badge variant="navy" className="text-xs uppercase font-bold tracking-wider">
                      {meal.type}
                    </Badge>
                    <span className="text-xs text-slate-500 flex items-center gap-1 font-medium">
                      <Clock className="h-3 w-3" />
                      {meal.time}
                    </span>
                  </div>
                  <CardTitle className="text-base font-bold text-[#172554] mt-2">
                    {meal.name}
                  </CardTitle>
                </CardHeader>
                <CardContent className="pt-2">
                  <div className="flex items-center justify-between p-3 rounded-lg bg-slate-50 border border-slate-100 text-xs">
                    <div>
                      <span className="text-slate-400 block text-[10px] uppercase font-semibold">Calories</span>
                      <strong className="text-slate-800">{meal.calories}</strong>
                    </div>
                    <div className="text-right">
                      <span className="text-slate-400 block text-[10px] uppercase font-semibold">Macronutrients</span>
                      <strong className="text-[#2563EB]">{meal.macros}</strong>
                    </div>
                  </div>
                </CardContent>
              </Card>
            ))}
          </div>

          {/* Weekly Planner Schedule & Tips */}
          <div className="grid grid-cols-1 lg:grid-cols-3 gap-6 pt-4">
            <Card className="lg:col-span-2">
              <CardHeader className="pb-3">
                <CardTitle className="text-base font-bold text-[#172554] flex items-center gap-2">
                  <Calendar className="h-4 w-4 text-[#2563EB]" />
                  Weekly Nutrition Themes
                </CardTitle>
                <CardDescription className="text-xs">Balanced dietary variation across seven days</CardDescription>
              </CardHeader>
              <CardContent className="p-0">
                <div className="divide-y divide-slate-100 text-xs">
                  {weeklyPlanner.map((item, idx) => (
                    <div key={idx} className="p-3.5 px-6 flex items-center justify-between hover:bg-slate-50/50">
                      <span className="font-semibold text-slate-800">{item.day}</span>
                      <span className="text-slate-600">{item.theme}</span>
                    </div>
                  ))}
                </div>
              </CardContent>
            </Card>

            <Card className="bg-slate-50/70 border-slate-200">
              <CardHeader className="pb-3">
                <CardTitle className="text-base font-bold text-[#172554] flex items-center gap-2">
                  <Info className="h-4 w-4 text-[#14B8A6]" />
                  Dietitian Recommendations
                </CardTitle>
              </CardHeader>
              <CardContent>
                <ul className="space-y-3 text-xs text-slate-600">
                  {recoveryTips.map((tip, i) => (
                    <li key={i} className="flex items-start gap-2.5">
                      <span className="h-1.5 w-1.5 rounded-full bg-[#14B8A6] mt-1.5 shrink-0" />
                      <span>{tip}</span>
                    </li>
                  ))}
                </ul>
              </CardContent>
            </Card>
          </div>
        </div>
      ) : (
        <Card className="py-12 border-dashed border-2 flex flex-col items-center justify-center text-center space-y-3 bg-white">
          <Apple className="h-12 w-12 text-slate-300" />
          <h4 className="text-base font-semibold text-slate-800">No diet plan generated yet</h4>
          <p className="text-xs text-slate-500 max-w-sm">
            Click "Generate Meal Plan" above to create an AI-powered personalized diet protocol.
          </p>
          <Button
            onClick={getDietPlan}
            disabled={loading}
            variant="default"
            size="sm"
            className="text-xs font-semibold mt-2"
          >
            {loading ? <Loader2 className="h-3.5 w-3.5 mr-2 animate-spin" /> : <Sparkles className="h-3.5 w-3.5 mr-2" />}
            Generate Plan Now
          </Button>
        </Card>
      )}
    </div>
  );
}
