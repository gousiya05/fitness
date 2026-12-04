import React, { useState, useEffect } from 'react';
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import {
  Flame,
  Activity,
  Zap,
  Scale,
  Clock,
  Heart,
  TrendingUp,
  Loader2,
  Calendar,
  Sparkles,
  Info,
  CheckCircle2,
  Target
} from 'lucide-react';
import { cn } from '@/lib/utils';
import {
  ResponsiveContainer,
  AreaChart,
  Area,
  LineChart,
  Line,
  BarChart,
  Bar,
  XAxis,
  YAxis,
  Tooltip,
  CartesianGrid
} from 'recharts';
import { predictCalories } from '@/services/mlApiService';
import { toast } from 'sonner';

export default function CalorieTracker() {
  const [metrics, setMetrics] = useState({
    exercise: 'Running',
    duration: '30',
    heartRate: '145',
    weight: '75',
    age: '25',
    gender: 'Male',
    height: '175',
    bodyTemp: '37.0',
  });

  const [prediction, setPrediction] = useState<{
    burned: number;
    fatBurn: number;
    intensity: string;
    modelUsed: boolean;
  } | null>(null);
  const [loading, setLoading] = useState(false);
  const [calorieHistory, setCalorieHistory] = useState<Array<{ day: string; calories: number }>>([]);
  const [weightHistory, setWeightHistory] = useState<Array<{ week: string; weight: number }>>([]);
  const [bmiHistory, setBmiHistory] = useState<Array<{ day: string; bmi: number }>>([]);

  useEffect(() => {
    // Sync with existing profile
    const stored = localStorage.getItem('userProfile');
    if (stored) {
      try {
        const p = JSON.parse(stored);
        setMetrics(prev => ({
          ...prev,
          weight: p.weight?.toString() || prev.weight,
          age: p.age?.toString() || prev.age,
          gender: p.gender === 'female' ? 'Female' : 'Male',
          height: p.height?.toString() || prev.height,
        }));
      } catch (e) {
        console.error(e);
      }
    }

    // Load saved historical analytics
    const storedCalories = localStorage.getItem('calorieHistory');
    if (storedCalories) {
      try {
        setCalorieHistory(JSON.parse(storedCalories));
      } catch (e) {
        console.error(e);
      }
    } else {
      setCalorieHistory([
        { day: 'Mon', calories: 2100 },
        { day: 'Tue', calories: 1950 },
        { day: 'Wed', calories: 2400 },
        { day: 'Thu', calories: 2050 },
        { day: 'Fri', calories: 2600 },
        { day: 'Sat', calories: 1800 },
        { day: 'Sun', calories: 2200 },
      ]);
    }

    const storedBmi = localStorage.getItem('bmiHistory');
    if (storedBmi) {
      try {
        setBmiHistory(JSON.parse(storedBmi));
      } catch (e) {
        console.error(e);
      }
    } else {
      setBmiHistory([
        { day: 'Mon', bmi: 23.4 },
        { day: 'Tue', bmi: 23.3 },
        { day: 'Wed', bmi: 23.2 },
        { day: 'Thu', bmi: 23.1 },
        { day: 'Fri', bmi: 23.0 },
        { day: 'Sat', bmi: 22.9 },
        { day: 'Sun', bmi: 22.8 },
      ]);
    }

    setWeightHistory([
      { week: 'W1', weight: 77.2 },
      { week: 'W2', weight: 76.8 },
      { week: 'W3', weight: 76.2 },
      { week: 'W4', weight: 75.8 },
      { week: 'W5', weight: 75.3 },
      { week: 'W6', weight: 75.0 },
    ]);
  }, []);

  const calculateBurn = async () => {
    const duration = parseFloat(metrics.duration);
    const hr = parseFloat(metrics.heartRate);
    const weight = parseFloat(metrics.weight);
    const age = parseFloat(metrics.age);
    const height = parseFloat(metrics.height);
    const bodyTemp = parseFloat(metrics.bodyTemp);

    if (!(duration > 0 && hr > 0 && weight > 0)) {
      toast.error('Please enter valid exercise metrics.');
      return;
    }

    setLoading(true);
    try {
      const result = await predictCalories({
        gender: metrics.gender,
        age,
        height,
        weight,
        duration,
        heart_rate: hr,
        body_temp: bodyTemp,
      });

      setPrediction({
        burned: result.calories_burned,
        fatBurn: result.fat_burn_grams,
        intensity: result.intensity,
        modelUsed: result.model_used,
      });

      // Update history in state and storage
      const days = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];
      const today = days[new Date().getDay()];
      const updated = [...calorieHistory.filter(c => c.day !== today), { day: today, calories: result.calories_burned }];
      setCalorieHistory(updated);
      localStorage.setItem('calorieHistory', JSON.stringify(updated));

      toast.success(result.model_used ? 'Calorie expenditure computed with ML model' : 'Calorie expenditure calculated');
    } catch (err: any) {
      console.warn('ML calorie API fallback to formula:', err);
      // Fallback standard metabolic equivalent formula
      const estBurned = Math.round((hr * 0.6309 - weight * 0.1988 + age * 0.2017 - 55.0969) * (duration / 4.184));
      const safeBurned = Math.max(100, Math.min(1200, estBurned > 0 ? estBurned : Math.round(duration * 9.5)));

      setPrediction({
        burned: safeBurned,
        fatBurn: hr < 140 ? 65 : 45,
        intensity: hr > 155 ? 'High Intensity' : hr > 130 ? 'Moderate Aerobic' : 'Light Recovery',
        modelUsed: false,
      });

      const days = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];
      const today = days[new Date().getDay()];
      const updated = [...calorieHistory.filter(c => c.day !== today), { day: today, calories: safeBurned }];
      setCalorieHistory(updated);
      localStorage.setItem('calorieHistory', JSON.stringify(updated));

      toast.success('Calculated using standard metabolic burn formula');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="space-y-6 pb-12">
      {/* Header */}
      <Card className="border border-slate-200/80 shadow-xs">
        <CardHeader className="pb-4">
          <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
            <div>
              <CardTitle className="text-xl font-bold text-[#172554] flex items-center gap-2">
                <TrendingUp className="h-5 w-5 text-[#2563EB]" />
                Progress Tracker & Calorie Estimator
              </CardTitle>
              <CardDescription className="text-sm text-slate-500 mt-1">
                Log workout sessions to predict caloric expenditure using ML regression and monitor historical trends.
              </CardDescription>
            </div>
            {prediction && (
              <Badge variant={prediction.modelUsed ? 'accent' : 'outline'} className="text-xs">
                {prediction.modelUsed ? 'ML Regression Model' : 'Formula Mode'}
              </Badge>
            )}
          </div>
        </CardHeader>
      </Card>

      {/* ── Predictor Inputs & Output ── */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        <Card className="lg:col-span-2 border border-slate-200">
          <CardHeader className="pb-3 border-b border-slate-100">
            <CardTitle className="text-base font-bold text-[#172554] flex items-center gap-2">
              <Flame className="h-4 w-4 text-rose-500" />
              Workout Calorie Calculator
            </CardTitle>
            <CardDescription className="text-xs text-slate-500">
              Input exercise telemetry to predict calories and target fat oxidation
            </CardDescription>
          </CardHeader>
          <CardContent className="p-6 space-y-5">
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
              <div>
                <label className="block text-xs font-semibold text-slate-700 uppercase tracking-wider mb-1.5">
                  Exercise Activity
                </label>
                <select
                  value={metrics.exercise}
                  onChange={(e) => setMetrics({ ...metrics, exercise: e.target.value })}
                  className="h-10 w-full rounded-lg border border-slate-200 bg-white px-3 text-sm text-slate-800 focus:outline-none focus:ring-2 focus:ring-[#2563EB]"
                >
                  <option value="Running">Running</option>
                  <option value="Cycling">Cycling</option>
                  <option value="Weightlifting">Weight Training</option>
                  <option value="HIIT">HIIT Workout</option>
                  <option value="Swimming">Swimming</option>
                  <option value="Walking">Brisk Walk</option>
                </select>
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700 uppercase tracking-wider mb-1.5">
                  Duration (Minutes)
                </label>
                <Input
                  type="number"
                  value={metrics.duration}
                  onChange={(e) => setMetrics({ ...metrics, duration: e.target.value })}
                  placeholder="30"
                  min="5"
                  max="300"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700 uppercase tracking-wider mb-1.5">
                  Avg Heart Rate (BPM)
                </label>
                <Input
                  type="number"
                  value={metrics.heartRate}
                  onChange={(e) => setMetrics({ ...metrics, heartRate: e.target.value })}
                  placeholder="145"
                  min="60"
                  max="220"
                />
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
              <div>
                <label className="block text-xs font-semibold text-slate-700 uppercase tracking-wider mb-1.5">
                  Body Weight (kg)
                </label>
                <Input
                  type="number"
                  value={metrics.weight}
                  onChange={(e) => setMetrics({ ...metrics, weight: e.target.value })}
                  placeholder="75"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700 uppercase tracking-wider mb-1.5">
                  Body Temp (°C)
                </label>
                <Input
                  type="number"
                  step="0.1"
                  value={metrics.bodyTemp}
                  onChange={(e) => setMetrics({ ...metrics, bodyTemp: e.target.value })}
                  placeholder="37.0"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700 uppercase tracking-wider mb-1.5">
                  User Age
                </label>
                <Input
                  type="number"
                  value={metrics.age}
                  onChange={(e) => setMetrics({ ...metrics, age: e.target.value })}
                  placeholder="25"
                />
              </div>
            </div>

            <div className="flex justify-end pt-2">
              <Button
                onClick={calculateBurn}
                disabled={loading}
                variant="default"
                size="default"
                className="font-semibold text-xs px-6"
              >
                {loading ? (
                  <>
                    <Loader2 className="h-4 w-4 mr-2 animate-spin" />
                    Calculating Expenditure...
                  </>
                ) : (
                  <>
                    <Activity className="h-4 w-4 mr-2" />
                    Calculate Caloric Burn
                  </>
                )}
              </Button>
            </div>
          </CardContent>
        </Card>

        {/* Prediction Result Display */}
        <Card className="border border-slate-200 flex flex-col justify-between">
          <CardHeader className="pb-3 border-b border-slate-100">
            <CardTitle className="text-base font-bold text-[#172554]">Session Summary</CardTitle>
            <CardDescription className="text-xs">Estimated expenditure for logged session</CardDescription>
          </CardHeader>
          <CardContent className="p-6 space-y-4">
            <div className="text-center p-4 rounded-xl bg-slate-50 border border-slate-100">
              <span className="text-xs font-semibold text-slate-500 uppercase tracking-wider block">
                Estimated Burn
              </span>
              <span className="text-4xl font-extrabold text-[#172554] block my-1">
                {prediction ? prediction.burned : '—'}
              </span>
              <span className="text-xs text-slate-400">Calories (kcal)</span>
            </div>

            <div className="space-y-2 text-xs">
              <div className="flex items-center justify-between p-2.5 rounded-lg bg-slate-50">
                <span className="text-slate-500 font-medium">Cardiovascular Intensity</span>
                <span className="font-semibold text-[#2563EB]">{prediction?.intensity || 'Awaiting entry'}</span>
              </div>
              <div className="flex items-center justify-between p-2.5 rounded-lg bg-slate-50">
                <span className="text-slate-500 font-medium">Estimated Fat Oxidation</span>
                <span className="font-semibold text-emerald-600">
                  {prediction ? `${prediction.fatBurn}g` : '—'}
                </span>
              </div>
            </div>
          </CardContent>
        </Card>
      </div>

      {/* ── Visual Analytics & History Charts ── */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        {/* Weight Progress Chart */}
        <Card className="border border-slate-200">
          <CardHeader className="pb-3 flex flex-row items-center justify-between">
            <div>
              <CardTitle className="text-base font-bold text-[#172554]">Weight Trend Progress</CardTitle>
              <CardDescription className="text-xs">Weekly body weight records (kg)</CardDescription>
            </div>
            <Badge variant="navy" className="text-xs">Goal: 74 kg</Badge>
          </CardHeader>
          <CardContent>
            <div className="h-56 w-full">
              <ResponsiveContainer width="100%" height="100%">
                <LineChart data={weightHistory} margin={{ top: 10, right: 10, left: -20, bottom: 0 }}>
                  <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#F1F5F9" />
                  <XAxis dataKey="week" stroke="#94A3B8" fontSize={11} tickLine={false} />
                  <YAxis stroke="#94A3B8" fontSize={11} tickLine={false} domain={['dataMin - 1', 'dataMax + 1']} />
                  <Tooltip
                    contentStyle={{
                      backgroundColor: '#FFFFFF',
                      borderRadius: '8px',
                      border: '1px solid #E2E8F0',
                      fontSize: '12px'
                    }}
                  />
                  <Line
                    type="monotone"
                    dataKey="weight"
                    stroke="#14B8A6"
                    strokeWidth={2.5}
                    dot={{ r: 4, fill: '#14B8A6' }}
                  />
                </LineChart>
              </ResponsiveContainer>
            </div>
          </CardContent>
        </Card>

        {/* Daily Calorie Intake / Burn Bar Chart */}
        <Card className="border border-slate-200">
          <CardHeader className="pb-3 flex flex-row items-center justify-between">
            <div>
              <CardTitle className="text-base font-bold text-[#172554]">Daily Calorie History</CardTitle>
              <CardDescription className="text-xs">Recorded daily energy consumption & expenditure</CardDescription>
            </div>
            <Badge variant="outline" className="text-xs">Last 7 Days</Badge>
          </CardHeader>
          <CardContent>
            <div className="h-56 w-full">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={calorieHistory} margin={{ top: 10, right: 10, left: -20, bottom: 0 }}>
                  <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#F1F5F9" />
                  <XAxis dataKey="day" stroke="#94A3B8" fontSize={11} tickLine={false} />
                  <YAxis stroke="#94A3B8" fontSize={11} tickLine={false} domain={[0, 3000]} />
                  <Tooltip
                    contentStyle={{
                      backgroundColor: '#FFFFFF',
                      borderRadius: '8px',
                      border: '1px solid #E2E8F0',
                      fontSize: '12px'
                    }}
                  />
                  <Bar dataKey="calories" fill="#2563EB" radius={[4, 4, 0, 0]} />
                </BarChart>
              </ResponsiveContainer>
            </div>
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
