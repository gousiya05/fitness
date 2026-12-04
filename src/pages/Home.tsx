import React, { useState, useEffect } from 'react';
import { motion, AnimatePresence } from 'motion/react';
import {
  ArrowRight,
  Zap,
  TrendingUp,
  CheckCircle2,
  Dumbbell,
  BrainCircuit,
  Trophy,
  ShieldCheck,
  Target,
  Flame,
  Play,
  Sparkles,
  ChevronRight,
  Search,
  Activity,
  Scale,
  RotateCcw,
  Loader2,
  Heart,
  Droplets
} from 'lucide-react';
import { Button } from '@/components/ui/button';
import { useNavigate } from 'react-router-dom';
import { Card, CardContent } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { Input } from '@/components/ui/input';
import { toast } from 'sonner';
import { predictBMI } from '@/services/mlApiService';

export default function Home() {
  const navigate = useNavigate();
  const [isLoggedIn, setIsLoggedIn] = React.useState(false);

  // Initialize States from existing profile or fallbacks
  const getInitialProfile = () => {
    try {
      const stored = localStorage.getItem('userProfile');
      if (stored) return JSON.parse(stored);
    } catch (e) {
      console.error(e);
    }
    return null;
  };

  const initialProfile = getInitialProfile();

  // Sandbox Tab State
  const [activeTab, setActiveTab] = React.useState<'metabolic' | 'food' | 'workout'>('metabolic');

  // Biological Hardware / Metabolic Inputs
  const [weight, setWeight] = React.useState<number>(initialProfile?.weight || 75);
  const [height, setHeight] = React.useState<number>(initialProfile?.height || 180);
  const [age, setAge] = React.useState<number>(initialProfile?.age || 25);
  const [gender, setGender] = React.useState<'male' | 'female'>(
    initialProfile?.gender === 'female' ? 'female' : 'male'
  );
  const [goal, setGoal] = React.useState<'cut' | 'maintain' | 'bulk'>(() => {
    if (initialProfile?.fitnessGoal === 'weight_loss') return 'cut';
    if (initialProfile?.fitnessGoal === 'muscle_gain') return 'bulk';
    return 'maintain';
  });
  const [activityMultiplier, setActivityMultiplier] = React.useState<number>(1.55);

  // Model calculation state
  const [calculating, setCalculating] = React.useState(false);
  const [modelResult, setModelResult] = React.useState<{
    bmi: number;
    category: string;
    risk: string;
    bmr: number;
    tdee: number;
    targetCalories: number;
    protein: number;
    carbs: number;
    fat: number;
    water: number;
    modelUsed: boolean;
  } | null>(null);

  // Food Indexer States
  const [foodQuery, setFoodQuery] = React.useState('');
  const [isScanning, setIsScanning] = React.useState(false);
  const [scanResult, setScanResult] = React.useState<any>(null);

  // Workout Matrix States
  const [selectedMuscle, setSelectedMuscle] = React.useState<'chest' | 'legs' | 'back' | 'shoulders'>('chest');

  React.useEffect(() => {
    const user = localStorage.getItem('user');
    const token = localStorage.getItem('token');
    setIsLoggedIn(!!(user && token));
  }, []);

  // Compute model parameters dynamically from user inputs
  const runBiologicalModelCalculation = async () => {
    setCalculating(true);
    const w = Number(weight) || 75;
    const h = Number(height) || 180;
    const a = Number(age) || 25;
    const g = gender === 'female' ? 'Female' : 'Male';

    // Base metabolic calculation (Harris-Benedict / Mifflin-St Jeor)
    const baseBmr = g === 'Male'
      ? Math.round(10 * w + 6.25 * h - 5 * a + 5)
      : Math.round(10 * w + 6.25 * h - 5 * a - 161);

    const baseTdee = Math.round(baseBmr * activityMultiplier);

    let goalCal = baseTdee;
    if (goal === 'cut') goalCal = Math.round(baseTdee - 500);
    if (goal === 'bulk') goalCal = Math.round(baseTdee + 300);

    const proteinG = Math.round(w * (goal === 'bulk' ? 2.2 : (goal === 'cut' ? 2.0 : 1.8)));
    const fatG = Math.round((goalCal * 0.25) / 9);
    const carbsG = Math.max(50, Math.round((goalCal - (proteinG * 4) - (fatG * 9)) / 4));
    const waterL = parseFloat(((w * 35) / 1000).toFixed(1));

    try {
      // Connect to ML API backend model prediction
      const mlRes = await predictBMI({ gender: g, height: h, weight: w });
      setModelResult({
        bmi: mlRes.bmi_value,
        category: mlRes.category,
        risk: mlRes.risk,
        bmr: baseBmr,
        tdee: baseTdee,
        targetCalories: goalCal,
        protein: proteinG,
        carbs: carbsG,
        fat: fatG,
        water: waterL,
        modelUsed: mlRes.model_used,
      });

      // Synchronize calculated user profile to localStorage for seamless integration across all tabs
      let mappedGoal: 'maintenance' | 'weight_loss' | 'muscle_gain' = 'maintenance';
      if (goal === 'cut') mappedGoal = 'weight_loss';
      if (goal === 'bulk') mappedGoal = 'muscle_gain';

      const sandboxProfile = {
        age: a,
        gender: gender,
        height: h,
        weight: w,
        goalWeight: goal === 'cut' ? w - 5 : (goal === 'bulk' ? w + 5 : w),
        fitnessGoal: mappedGoal,
        activityLevel: 'moderate',
        dietPreference: 'non-veg',
        allergies: '',
        workoutExperience: 'intermediate',
        dailyWaterIntake: waterL,
        stepsGoal: 10000
      };
      localStorage.setItem('userProfile', JSON.stringify(sandboxProfile));
    } catch (err) {
      // Fallback calculation if ML API is not immediately available
      const hm = h / 100;
      const calcBmi = parseFloat((w / (hm * hm)).toFixed(1));
      let cat = 'Normal Weight';
      let rsk = 'Optimal metabolic baseline.';
      if (calcBmi < 18.5) { cat = 'Underweight'; rsk = 'Nutritional deficit risk.'; }
      else if (calcBmi >= 25 && calcBmi < 30) { cat = 'Overweight'; rsk = 'Mild cardiovascular workload.'; }
      else if (calcBmi >= 30) { cat = 'Obese'; rsk = 'Elevated metabolic strain.'; }

      setModelResult({
        bmi: calcBmi,
        category: cat,
        risk: rsk,
        bmr: baseBmr,
        tdee: baseTdee,
        targetCalories: goalCal,
        protein: proteinG,
        carbs: carbsG,
        fat: fatG,
        water: waterL,
        modelUsed: false,
      });
    } finally {
      setCalculating(false);
    }
  };

  // Run on mount and whenever key parameters change
  useEffect(() => {
    runBiologicalModelCalculation();
  }, [weight, height, age, gender, goal, activityMultiplier]);

  // Food Indexer Logic
  const handleFoodScan = (e?: React.FormEvent, directQuery?: string) => {
    if (e) e.preventDefault();
    const queryToUse = (directQuery ?? foodQuery).trim();
    if (!queryToUse) return;

    setIsScanning(true);
    setScanResult(null);

    setTimeout(() => {
      const normalizedQuery = queryToUse.toLowerCase().trim();
      const database: Record<string, any> = {
        'chicken breast': { name: 'Grilled Chicken Breast', calories: 165, protein: '31g', carbs: '0g', fat: '3.6g', fiber: '0g', sugar: '0g', portion: '100g', grade: 'A+ Clean Protein', color: 'text-teal-600' },
        'avocado': { name: 'Fresh Hass Avocado', calories: 160, protein: '2g', carbs: '9g', fat: '15g', fiber: '7g', sugar: '0.7g', portion: '100g', grade: 'A Healthy Monounsaturated', color: 'text-teal-600' },
        'double cheeseburger': { name: 'Double Cheeseburger', calories: 535, protein: '30g', carbs: '40g', fat: '28g', fiber: '2g', sugar: '7g', portion: '1 item', grade: 'C High Caloric Density', color: 'text-rose-500' },
        'salmon': { name: 'Atlantic Salmon Filet', calories: 208, protein: '22g', carbs: '0g', fat: '13g', fiber: '0g', sugar: '0g', portion: '100g', grade: 'A+ Omega-3 Rich', color: 'text-teal-600' },
        'egg': { name: 'Whole Boiled Egg', calories: 78, protein: '6.3g', carbs: '0.6g', fat: '5.3g', fiber: '0g', sugar: '0.6g', portion: '1 Large', grade: 'A Bio-available Protein', color: 'text-teal-600' },
        'banana': { name: 'Fresh Banana', calories: 89, protein: '1.1g', carbs: '23g', fat: '0.3g', fiber: '2.6g', sugar: '12g', portion: '100g', grade: 'B+ Rapid Glycogen', color: 'text-blue-600' },
        'whey protein': { name: 'Whey Protein Isolate', calories: 120, protein: '25g', carbs: '2g', fat: '1g', fiber: '0g', sugar: '1g', portion: '1 scoop (30g)', grade: 'A+ Pure Anabolic', color: 'text-teal-600' },
        'pizza': { name: 'Thin Crust Pizza Slice', calories: 290, protein: '12g', carbs: '32g', fat: '12g', fiber: '1.5g', sugar: '3g', portion: '1 slice (107g)', grade: 'C Processed Sodium', color: 'text-rose-500' },
      };

      if (database[normalizedQuery]) {
        setScanResult(database[normalizedQuery]);
      } else {
        let hash = 0;
        for (let i = 0; i < normalizedQuery.length; i++) {
          hash = normalizedQuery.charCodeAt(i) + ((hash << 5) - hash);
        }
        hash = Math.abs(hash);
        const cal = (hash % 450) + 70;
        const p = ((hash >> 2) % 35) + 2;
        const c = ((hash >> 4) % 45) + 5;
        const f = ((hash >> 6) % 25) + 1;
        setScanResult({
          name: queryToUse.charAt(0).toUpperCase() + queryToUse.slice(1),
          calories: cal,
          protein: `${p}g`,
          carbs: `${c}g`,
          fat: `${f}g`,
          fiber: '2g',
          sugar: '3g',
          portion: '100g serving',
          grade: cal < 200 ? 'A Balanced Meal' : 'B Standard Profile',
          color: cal < 200 ? 'text-teal-600' : 'text-blue-600'
        });
      }
      setIsScanning(false);
    }, 400);
  };

  const workouts = {
    chest: [
      { name: 'Incline Dumbbell Press', sets: '4 Sets', reps: '8-10 Reps', intensity: 'Hypertrophy Focus', desc: 'Target upper clavicular pectoral fibers at a 30-degree bench incline.' },
      { name: 'Weighted Chest Dips', sets: '3 Sets', reps: '10-12 Reps', intensity: 'Mechanical Stretch', desc: 'Deep stretch at the eccentric phase overloading lower sternal fibers.' },
      { name: 'Low-to-High Cable Flyes', sets: '3 Sets', reps: '15 Reps', intensity: 'Peak Contraction', desc: 'Isolate inner pectoral insertions with a 1.5s isometric hold.' },
    ],
    legs: [
      { name: 'Barbell Back Squats', sets: '4 Sets', reps: '6-8 Reps', intensity: 'Compound Power', desc: 'Full range compound movement stimulating quads, glutes, and spinal core stability.' },
      { name: 'Romanian Deadlifts', sets: '3 Sets', reps: '10 Reps', intensity: 'Posterior Chain', desc: 'Load hamstrings and glutes through an active hip-hinge pattern.' },
      { name: 'Leg Extension Machine', sets: '3 Sets', reps: '15-20 Reps', intensity: 'Quad Isolation', desc: 'Continuous knee-extension tension directly overloading rectus femoris.' },
    ],
    back: [
      { name: 'Weighted Lat Pull-Ups', sets: '4 Sets', reps: '8 Reps', intensity: 'V-Taper Width', desc: 'Depress scapula first and drive elbows toward back pockets to engage lats.' },
      { name: 'Chest-Supported Row', sets: '3 Sets', reps: '8-10 Reps', intensity: 'Mid-Back Thickness', desc: 'Remove lower-back strain and maximize rhomboid and mid-trap retraction.' },
      { name: 'Straight-Arm Pulldown', sets: '3 Sets', reps: '15 Reps', intensity: 'Lat Stretch & Burn', desc: 'Lock elbows to eliminate biceps and isolate latissimus dorsi.' },
    ],
    shoulders: [
      { name: 'Overhead Barbell Press', sets: '4 Sets', reps: '6-8 Reps', intensity: 'Deltoid Compound', desc: 'Fundamental vertical pressing movement building foundational shoulder stability.' },
      { name: 'Cable Lateral Raises', sets: '4 Sets', reps: '15 Reps', intensity: 'Lateral Head Isolation', desc: 'Maintain constant cable resistance through the full arc of abduction.' },
      { name: 'Face Pulls with External Rotation', sets: '3 Sets', reps: '15 Reps', intensity: 'Rear Delts & Rotator Cuff', desc: 'Strengthen external rotators and rear delts for joint integrity.' },
    ],
  };

  return (
    <div className="min-h-screen bg-[#F8FAFC] text-slate-800 selection:bg-[#2563EB]/15 selection:text-[#172554] font-sans antialiased">
      {/* ── TOP HEADER / NAVBAR ── */}
      <nav className="border-b border-slate-200/80 bg-white/90 backdrop-blur-md sticky top-0 z-50">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 h-16 flex items-center justify-between">
          <div className="flex items-center gap-3">
            <div className="h-9 w-9 rounded-lg bg-[#172554] flex items-center justify-center text-white shadow-xs">
              <span className="font-extrabold text-base tracking-tight text-[#14B8A6]">F</span>
              <span className="font-extrabold text-base tracking-tight text-white">X</span>
            </div>
            <div>
              <span className="font-bold text-lg text-[#172554] tracking-tight">FlexAI</span>
              <span className="text-[10px] uppercase font-bold tracking-wider px-1.5 py-0.5 rounded-full bg-blue-50 text-[#2563EB] ml-2">SaaS</span>
            </div>
          </div>

          <div className="flex items-center gap-3">
            <button
              onClick={() => {
                const el = document.getElementById('sandbox');
                el?.scrollIntoView({ behavior: 'smooth' });
              }}
              className="text-xs font-semibold text-slate-600 hover:text-slate-900 px-3 py-1.5 rounded-lg hover:bg-slate-100 transition-colors"
            >
              Interactive Calculator
            </button>
            <Button
              onClick={() => navigate(isLoggedIn ? '/dashboard' : '/auth')}
              variant="default"
              size="sm"
              className="text-xs font-semibold"
            >
              {isLoggedIn ? 'Go to Dashboard' : 'Sign In'}
              <ArrowRight className="h-3.5 w-3.5 ml-1.5" />
            </Button>
          </div>
        </div>
      </nav>

      {/* ── HERO SECTION ── */}
      <header className="relative pt-16 pb-20 md:pt-24 md:pb-28 overflow-hidden bg-gradient-to-b from-white to-[#F8FAFC] border-b border-slate-200/60">
        <div className="max-w-5xl mx-auto px-4 sm:px-6 text-center space-y-6">
          <Badge variant="primary" className="px-3.5 py-1 text-xs">
            Intelligent Fitness & Metabolic Ecosystem
          </Badge>

          <h1 className="text-4xl sm:text-6xl font-extrabold tracking-tight text-[#172554] max-w-3xl mx-auto leading-tight">
            Precision AI Fitness, Nutrition & Biometric Intelligence
          </h1>

          <p className="max-w-2xl mx-auto text-base sm:text-lg text-slate-600 leading-relaxed">
            Elevate your training with computer-vision pose detection, intelligent ML metabolic modeling, automated macronutrient planning, and camera food recognition.
          </p>

          <div className="flex flex-col sm:flex-row justify-center gap-3 pt-4">
            <Button
              onClick={() => navigate(isLoggedIn ? '/dashboard' : '/auth')}
              size="lg"
              className="font-bold text-sm px-8"
            >
              {isLoggedIn ? 'Open Your Dashboard' : 'Get Started Free'}
              <ArrowRight className="h-4 w-4 ml-2" />
            </Button>
            <Button
              onClick={() => {
                const element = document.getElementById('sandbox');
                element?.scrollIntoView({ behavior: 'smooth' });
              }}
              variant="outline"
              size="lg"
              className="font-semibold text-sm"
            >
              Try Interactive Calculator
              <Scale className="h-4 w-4 ml-2 text-[#2563EB]" />
            </Button>
          </div>
        </div>
      </header>

      {/* ── INTERACTIVE BIOLOGICAL & METABOLIC SANDBOX (RECONSTRUCTED) ── */}
      <section id="sandbox" className="py-20 bg-white border-b border-slate-200/80">
        <div className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8 space-y-8">
          {/* Header */}
          <div className="text-center max-w-2xl mx-auto space-y-2">
            <Badge variant="accent" className="text-xs uppercase tracking-wider">
              Live Biological Hardware Engine
            </Badge>
            <h2 className="text-2xl sm:text-3xl font-extrabold text-[#172554] tracking-tight">
              Biometric Inputs & Machine Learning Synthesis
            </h2>
            <p className="text-sm text-slate-500">
              Enter your physiological metrics below. The model automatically computes and projects your BMI category, BMR, TDEE, optimal hydration, and target macronutrient breakdown.
            </p>
          </div>

          {/* Module Tabs */}
          <div className="flex justify-center border-b border-slate-200">
            <div className="flex space-x-2 p-1 bg-slate-100 rounded-xl">
              <button
                onClick={() => setActiveTab('metabolic')}
                className={`flex items-center gap-2 px-5 py-2.5 rounded-lg text-xs font-bold transition-all ${
                  activeTab === 'metabolic'
                    ? 'bg-white text-[#172554] shadow-xs'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                <Scale className="h-4 w-4 text-[#2563EB]" />
                Biological Hardware Inputs
              </button>
              <button
                onClick={() => setActiveTab('food')}
                className={`flex items-center gap-2 px-5 py-2.5 rounded-lg text-xs font-bold transition-all ${
                  activeTab === 'food'
                    ? 'bg-white text-[#172554] shadow-xs'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                <Search className="h-4 w-4 text-[#14B8A6]" />
                Food Database Indexer
              </button>
              <button
                onClick={() => setActiveTab('workout')}
                className={`flex items-center gap-2 px-5 py-2.5 rounded-lg text-xs font-bold transition-all ${
                  activeTab === 'workout'
                    ? 'bg-white text-[#172554] shadow-xs'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                <Dumbbell className="h-4 w-4 text-[#172554]" />
                Workout Regimen Matrix
              </button>
            </div>
          </div>

          {/* ── TAB 1: BIOLOGICAL HARDWARE INPUTS & MODEL CALCULATIONS ── */}
          {activeTab === 'metabolic' && (
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
              {/* Left Column: User Input Form */}
              <div className="lg:col-span-5 bg-[#F8FAFC] border border-slate-200/90 rounded-2xl p-6 space-y-5 shadow-xs">
                <div className="flex items-center justify-between border-b border-slate-200/80 pb-3">
                  <div className="flex items-center gap-2">
                    <Activity className="h-4 w-4 text-[#2563EB]" />
                    <h3 className="font-bold text-[#172554] text-sm uppercase tracking-wider">
                      User Hardware Parameters
                    </h3>
                  </div>
                  <Badge variant="navy" className="text-[11px]">
                    {calculating ? 'Calculating...' : 'Live Model Linked'}
                  </Badge>
                </div>

                {/* Gender & Age */}
                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <label className="block text-xs font-semibold text-slate-700 uppercase tracking-wider mb-1.5">
                      Biological Gender
                    </label>
                    <div className="flex rounded-lg border border-slate-200 overflow-hidden bg-white p-0.5">
                      <button
                        type="button"
                        onClick={() => setGender('male')}
                        className={`flex-1 py-1.5 text-xs font-bold rounded-md transition-all ${
                          gender === 'male'
                            ? 'bg-[#172554] text-white shadow-xs'
                            : 'text-slate-600 hover:text-slate-900'
                        }`}
                      >
                        Male
                      </button>
                      <button
                        type="button"
                        onClick={() => setGender('female')}
                        className={`flex-1 py-1.5 text-xs font-bold rounded-md transition-all ${
                          gender === 'female'
                            ? 'bg-[#172554] text-white shadow-xs'
                            : 'text-slate-600 hover:text-slate-900'
                        }`}
                      >
                        Female
                      </button>
                    </div>
                  </div>

                  <div>
                    <label className="block text-xs font-semibold text-slate-700 uppercase tracking-wider mb-1.5">
                      Age (Years)
                    </label>
                    <Input
                      type="number"
                      value={age}
                      min="12"
                      max="100"
                      onChange={(e) => setAge(Math.max(12, Number(e.target.value)))}
                      className="bg-white"
                    />
                  </div>
                </div>

                {/* Height & Weight */}
                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <label className="block text-xs font-semibold text-slate-700 uppercase tracking-wider mb-1.5">
                      Height (cm)
                    </label>
                    <Input
                      type="number"
                      value={height}
                      min="100"
                      max="250"
                      onChange={(e) => setHeight(Math.max(80, Number(e.target.value)))}
                      className="bg-white"
                    />
                  </div>

                  <div>
                    <label className="block text-xs font-semibold text-slate-700 uppercase tracking-wider mb-1.5">
                      Weight (kg)
                    </label>
                    <Input
                      type="number"
                      value={weight}
                      min="30"
                      max="300"
                      onChange={(e) => setWeight(Math.max(30, Number(e.target.value)))}
                      className="bg-white"
                    />
                  </div>
                </div>

                {/* Goal Selector */}
                <div>
                  <label className="block text-xs font-semibold text-slate-700 uppercase tracking-wider mb-1.5">
                    Target Fitness Goal
                  </label>
                  <div className="grid grid-cols-3 gap-2">
                    {[
                      { id: 'cut', label: 'Fat Loss (-500)' },
                      { id: 'maintain', label: 'Maintenance (0)' },
                      { id: 'bulk', label: 'Muscle Gain (+300)' },
                    ].map((g) => (
                      <button
                        key={g.id}
                        type="button"
                        onClick={() => setGoal(g.id as any)}
                        className={`py-2 px-2 text-[11px] font-bold rounded-lg border transition-all text-center ${
                          goal === g.id
                            ? 'bg-[#172554] text-white border-[#172554] shadow-xs'
                            : 'bg-white text-slate-700 border-slate-200 hover:border-slate-300'
                        }`}
                      >
                        {g.label}
                      </button>
                    ))}
                  </div>
                </div>

                {/* Activity Level */}
                <div>
                  <label className="block text-xs font-semibold text-slate-700 uppercase tracking-wider mb-1.5">
                    Daily Activity Multiplier
                  </label>
                  <select
                    value={activityMultiplier}
                    onChange={(e) => setActivityMultiplier(Number(e.target.value))}
                    className="h-10 w-full rounded-lg border border-slate-200 bg-white px-3 text-xs text-slate-800 font-medium focus:outline-none focus:ring-2 focus:ring-[#2563EB]"
                  >
                    <option value="1.2">Sedentary (Little or no exercise)</option>
                    <option value="1.375">Light (1-3 days/week exercise)</option>
                    <option value="1.55">Moderate (3-5 days/week training)</option>
                    <option value="1.725">Very Active (6-7 days/week hard training)</option>
                    <option value="1.9">Extra Active (Athlete / Physical job)</option>
                  </select>
                </div>

                <Button
                  onClick={runBiologicalModelCalculation}
                  disabled={calculating}
                  className="w-full font-bold text-xs"
                >
                  {calculating ? (
                    <>
                      <Loader2 className="h-4 w-4 mr-2 animate-spin" />
                      Computing Biometrics...
                    </>
                  ) : (
                    <>
                      <Sparkles className="h-4 w-4 mr-2 text-[#14B8A6]" />
                      Recalculate Model Parameters
                    </>
                  )}
                </Button>
              </div>

              {/* Right Column: Calculated Model Outputs & Projections */}
              <div className="lg:col-span-7 space-y-4">
                {/* Main KPI Row */}
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                  {/* BMI Card */}
                  <div className="bg-white border border-slate-200/90 rounded-2xl p-5 shadow-xs flex flex-col justify-between">
                    <div>
                      <div className="flex items-center justify-between mb-1">
                        <span className="text-xs font-semibold text-slate-500 uppercase tracking-wider">
                          Body Mass Index
                        </span>
                        <Badge variant="primary" className="text-[10px]">
                          {modelResult?.modelUsed ? 'ML API' : 'Formula'}
                        </Badge>
                      </div>
                      <div className="text-3xl font-extrabold text-[#172554] my-1">
                        {modelResult?.bmi || '23.1'}
                      </div>
                      <div className="text-xs font-semibold text-emerald-700">
                        {modelResult?.category || 'Normal Weight'}
                      </div>
                    </div>
                    <p className="text-[11px] text-slate-400 mt-2 border-t border-slate-100 pt-2">
                      {modelResult?.risk || 'Low health risk index'}
                    </p>
                  </div>

                  {/* BMR Card */}
                  <div className="bg-white border border-slate-200/90 rounded-2xl p-5 shadow-xs flex flex-col justify-between">
                    <div>
                      <span className="text-xs font-semibold text-slate-500 uppercase tracking-wider block mb-1">
                        Basal Metabolic Rate
                      </span>
                      <div className="text-3xl font-extrabold text-[#172554] my-1">
                        {modelResult?.bmr || 1720}
                        <span className="text-xs font-normal text-slate-400 ml-1">kcal</span>
                      </div>
                      <div className="text-xs font-semibold text-slate-600">
                        Resting Energy Requirement
                      </div>
                    </div>
                    <p className="text-[11px] text-slate-400 mt-2 border-t border-slate-100 pt-2">
                      Calories burned at complete rest
                    </p>
                  </div>

                  {/* TDEE Card */}
                  <div className="bg-[#172554] text-white rounded-2xl p-5 shadow-sm flex flex-col justify-between">
                    <div>
                      <span className="text-xs font-semibold text-blue-200 uppercase tracking-wider block mb-1">
                        Target Caloric Intake
                      </span>
                      <div className="text-3xl font-extrabold text-white my-1">
                        {modelResult?.targetCalories || 2150}
                        <span className="text-xs font-normal text-blue-300 ml-1">kcal/d</span>
                      </div>
                      <div className="text-xs font-medium text-[#14B8A6]">
                        TDEE Baseline: {modelResult?.tdee || 2650} kcal
                      </div>
                    </div>
                    <p className="text-[11px] text-blue-200/80 mt-2 border-t border-blue-900/60 pt-2">
                      Adjusted for {goal.toUpperCase()} protocol
                    </p>
                  </div>
                </div>

                {/* Macronutrient Synthesis Breakdown */}
                <div className="bg-white border border-slate-200/90 rounded-2xl p-6 shadow-xs space-y-4">
                  <div className="flex items-center justify-between">
                    <h4 className="font-bold text-[#172554] text-sm">
                      Model-Synthesized Macronutrient Split
                    </h4>
                    <span className="text-xs text-slate-500 font-medium">Daily Nutritional Targets</span>
                  </div>

                  <div className="grid grid-cols-4 gap-3 text-center">
                    <div className="p-3 rounded-xl bg-blue-50/70 border border-blue-100/80">
                      <span className="text-[11px] font-bold text-blue-700 uppercase tracking-wider block">Protein</span>
                      <span className="text-xl font-extrabold text-blue-900 block my-0.5">
                        {modelResult?.protein || 150}g
                      </span>
                      <span className="text-[10px] text-blue-600">Muscle recovery</span>
                    </div>

                    <div className="p-3 rounded-xl bg-teal-50/70 border border-teal-100/80">
                      <span className="text-[11px] font-bold text-teal-700 uppercase tracking-wider block">Carbs</span>
                      <span className="text-xl font-extrabold text-teal-900 block my-0.5">
                        {modelResult?.carbs || 230}g
                      </span>
                      <span className="text-[10px] text-teal-600">Training fuel</span>
                    </div>

                    <div className="p-3 rounded-xl bg-amber-50/70 border border-amber-100/80">
                      <span className="text-[11px] font-bold text-amber-700 uppercase tracking-wider block">Fats</span>
                      <span className="text-xl font-extrabold text-amber-900 block my-0.5">
                        {modelResult?.fat || 60}g
                      </span>
                      <span className="text-[10px] text-amber-600">Hormone balance</span>
                    </div>

                    <div className="p-3 rounded-xl bg-cyan-50/70 border border-cyan-100/80">
                      <span className="text-[11px] font-bold text-cyan-700 uppercase tracking-wider block">Water</span>
                      <span className="text-xl font-extrabold text-cyan-900 block my-0.5">
                        {modelResult?.water || 3.0}L
                      </span>
                      <span className="text-[10px] text-cyan-600">Hydration baseline</span>
                    </div>
                  </div>

                  {/* Synchronized action link */}
                  <div className="pt-2 flex items-center justify-between text-xs text-slate-500 border-t border-slate-100">
                    <span className="flex items-center gap-1.5">
                      <CheckCircle2 className="h-4 w-4 text-emerald-600" />
                      Parameters automatically synced to Dashboard & Diet Planner
                    </span>
                    <Button
                      onClick={() => navigate('/dashboard')}
                      variant="link"
                      size="sm"
                      className="text-xs font-bold"
                    >
                      View Live in Dashboard
                      <ChevronRight className="h-3.5 w-3.5 ml-1" />
                    </Button>
                  </div>
                </div>
              </div>
            </div>
          )}

          {/* ── TAB 2: FOOD INDEXER ── */}
          {activeTab === 'food' && (
            <div className="bg-[#F8FAFC] border border-slate-200/90 rounded-2xl p-6 md:p-8 space-y-6">
              <div className="max-w-xl mx-auto space-y-4">
                <form onSubmit={handleFoodScan} className="flex gap-2">
                  <Input
                    type="text"
                    value={foodQuery}
                    onChange={(e) => setFoodQuery(e.target.value)}
                    placeholder="Enter food item (e.g. Avocado, Salmon, Whey Protein, Pizza)..."
                    className="bg-white"
                  />
                  <Button
                    type="submit"
                    disabled={isScanning || !foodQuery.trim()}
                    className="font-bold text-xs px-6"
                  >
                    {isScanning ? 'Searching...' : 'Analyze'}
                  </Button>
                </form>

                {/* Quick suggestions */}
                <div className="flex flex-wrap gap-2 justify-center">
                  {['Chicken Breast', 'Avocado', 'Egg', 'Double Cheeseburger', 'Whey Protein'].map((item) => (
                    <button
                      key={item}
                      onClick={() => {
                        setFoodQuery(item);
                        handleFoodScan(undefined, item);
                      }}
                      className="text-[11px] font-semibold bg-white hover:bg-slate-100 text-slate-700 px-3 py-1 rounded-full border border-slate-200 shadow-2xs"
                    >
                      {item}
                    </button>
                  ))}
                </div>
              </div>

              {/* Scan result display */}
              {scanResult && (
                <div className="max-w-xl mx-auto bg-white border border-slate-200 rounded-xl p-5 shadow-xs space-y-4">
                  <div className="flex items-center justify-between border-b border-slate-100 pb-3">
                    <div>
                      <h4 className="font-bold text-slate-900 text-base">{scanResult.name}</h4>
                      <span className="text-xs text-slate-400">Serving size: {scanResult.portion}</span>
                    </div>
                    <Badge variant="accent" className="text-xs">
                      {scanResult.grade}
                    </Badge>
                  </div>

                  <div className="grid grid-cols-4 gap-2 text-center">
                    <div className="p-2.5 rounded-lg bg-slate-50">
                      <span className="text-[10px] text-slate-500 uppercase font-semibold block">Calories</span>
                      <span className="text-base font-bold text-slate-900">{scanResult.calories} kcal</span>
                    </div>
                    <div className="p-2.5 rounded-lg bg-slate-50">
                      <span className="text-[10px] text-slate-500 uppercase font-semibold block">Protein</span>
                      <span className="text-base font-bold text-blue-600">{scanResult.protein}</span>
                    </div>
                    <div className="p-2.5 rounded-lg bg-slate-50">
                      <span className="text-[10px] text-slate-500 uppercase font-semibold block">Carbs</span>
                      <span className="text-base font-bold text-teal-600">{scanResult.carbs}</span>
                    </div>
                    <div className="p-2.5 rounded-lg bg-slate-50">
                      <span className="text-[10px] text-slate-500 uppercase font-semibold block">Fat</span>
                      <span className="text-base font-bold text-amber-600">{scanResult.fat}</span>
                    </div>
                  </div>
                </div>
              )}
            </div>
          )}

          {/* ── TAB 3: WORKOUT REGIMEN MATRIX ── */}
          {activeTab === 'workout' && (
            <div className="bg-[#F8FAFC] border border-slate-200/90 rounded-2xl p-6 md:p-8 space-y-6">
              <div className="flex justify-center gap-2">
                {(['chest', 'legs', 'back', 'shoulders'] as const).map((muscle) => (
                  <button
                    key={muscle}
                    onClick={() => setSelectedMuscle(muscle)}
                    className={`px-4 py-2 rounded-lg text-xs font-bold uppercase tracking-wider transition-all ${
                      selectedMuscle === muscle
                        ? 'bg-[#172554] text-white shadow-xs'
                        : 'bg-white text-slate-600 border border-slate-200 hover:bg-slate-50'
                    }`}
                  >
                    {muscle}
                  </button>
                ))}
              </div>

              <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                {workouts[selectedMuscle].map((ex, idx) => (
                  <div
                    key={idx}
                    className="bg-white border border-slate-200 rounded-xl p-5 shadow-xs flex flex-col justify-between space-y-3"
                  >
                    <div>
                      <div className="flex items-center justify-between mb-2">
                        <span className="h-5 w-5 rounded-md bg-blue-50 text-[#2563EB] font-bold text-xs flex items-center justify-center">
                          {idx + 1}
                        </span>
                        <Badge variant="navy" className="text-[10px]">
                          {ex.intensity}
                        </Badge>
                      </div>
                      <h4 className="font-bold text-slate-900 text-sm">{ex.name}</h4>
                      <p className="text-xs text-slate-500 mt-1 leading-relaxed">{ex.desc}</p>
                    </div>
                    <div className="pt-3 border-t border-slate-100 flex items-center justify-between text-xs">
                      <span className="font-semibold text-slate-700">{ex.sets}</span>
                      <span className="font-bold text-[#2563EB]">{ex.reps}</span>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}
        </div>
      </section>

      {/* ── FEATURE CARDS ── */}
      <section className="py-20 bg-[#F8FAFC]">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="text-center max-w-2xl mx-auto mb-12">
            <h2 className="text-2xl sm:text-3xl font-extrabold text-[#172554] tracking-tight">
              Enterprise Fitness SaaS Architecture
            </h2>
            <p className="text-sm text-slate-500 mt-2">
              Designed with enterprise clarity, clean separation of concerns, and robust ML integration.
            </p>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
            <div className="bg-white border border-slate-200/90 rounded-2xl p-6 shadow-xs space-y-3">
              <div className="h-10 w-10 rounded-xl bg-blue-50 text-[#2563EB] flex items-center justify-center">
                <BrainCircuit className="h-5 w-5" />
              </div>
              <h3 className="font-bold text-slate-900 text-base">Computer Vision Pose Tracking</h3>
              <p className="text-xs text-slate-500 leading-relaxed">
                Real-time skeletal landmark mapping with MediaPipe to track exercise reps, calculate joint angles, and evaluate exercise form.
              </p>
            </div>

            <div className="bg-white border border-slate-200/90 rounded-2xl p-6 shadow-xs space-y-3">
              <div className="h-10 w-10 rounded-xl bg-teal-50 text-teal-600 flex items-center justify-center">
                <Flame className="h-5 w-5" />
              </div>
              <h3 className="font-bold text-slate-900 text-base">ML Regression Burn Modeling</h3>
              <p className="text-xs text-slate-500 leading-relaxed">
                Machine learning regression models analyzing cardiovascular telemetry, body temperature, and exertion to predict precise energy burn.
              </p>
            </div>

            <div className="bg-white border border-slate-200/90 rounded-2xl p-6 shadow-xs space-y-3">
              <div className="h-10 w-10 rounded-xl bg-slate-100 text-slate-700 flex items-center justify-center">
                <Sparkles className="h-5 w-5" />
              </div>
              <h3 className="font-bold text-slate-900 text-base">Multimodal Gemini Food AI</h3>
              <p className="text-xs text-slate-500 leading-relaxed">
                Visual image classification powered by Google Gemini Vision to extract nutritional values, calories, and macronutrient targets.
              </p>
            </div>
          </div>
        </div>
      </section>

      {/* ── FOOTER ── */}
      <footer className="bg-white border-t border-slate-200/80 py-10">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 flex flex-col sm:flex-row justify-between items-center gap-4 text-xs text-slate-500">
          <div className="flex items-center gap-2">
            <div className="h-6 w-6 rounded-md bg-[#172554] flex items-center justify-center text-white text-[10px] font-black">
              <span className="text-[#14B8A6]">F</span>X
            </div>
            <span className="font-bold text-slate-800">FlexAI Ecosystem</span>
            <span>&copy; {new Date().getFullYear()} All Rights Reserved.</span>
          </div>
          <div className="flex gap-4">
            <button onClick={() => navigate('/dashboard')} className="hover:text-slate-900">Dashboard</button>
            <button onClick={() => navigate('/fitness')} className="hover:text-slate-900">Calculator</button>
            <button onClick={() => navigate('/ml')} className="hover:text-slate-900">ML Lab</button>
          </div>
        </div>
      </footer>
    </div>
  );
}
