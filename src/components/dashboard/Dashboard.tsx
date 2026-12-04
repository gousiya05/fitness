import React from 'react';
import {
  Flame, Target, Activity, Dumbbell, Utensils,
  Footprints, Droplets, ArrowUpRight, TrendingUp,
  Clock, CheckCircle2, ChevronRight, Sparkles, Scale
} from 'lucide-react';
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Progress } from '@/components/ui/progress';
import { Badge } from '@/components/ui/badge';
import { useNavigate } from 'react-router-dom';
import {
  AreaChart,
  Area,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  ResponsiveContainer,
  BarChart,
  Bar
} from 'recharts';

import { UserProfile, BodyMetrics } from '@/types';
import { calculateMetrics } from '@/lib/fitnessUtils';

const defaultWeeklyActivity = [
  { name: 'Mon', calories: 2100, activeMinutes: 45, steps: 8400 },
  { name: 'Tue', calories: 1850, activeMinutes: 30, steps: 7200 },
  { name: 'Wed', calories: 2400, activeMinutes: 60, steps: 10500 },
  { name: 'Thu', calories: 2000, activeMinutes: 40, steps: 9100 },
  { name: 'Fri', calories: 2650, activeMinutes: 75, steps: 11800 },
  { name: 'Sat', calories: 1600, activeMinutes: 25, steps: 6500 },
  { name: 'Sun', calories: 1950, activeMinutes: 45, steps: 8900 },
];

const STEPS_KEY = 'dailySteps';
const STEPS_DATE_KEY = 'dailyStepsDate';
const STEPS_GOAL = 10000;

function getTodayDate() {
  return new Date().toDateString();
}

function loadSteps(): number {
  const savedDate = localStorage.getItem(STEPS_DATE_KEY);
  if (savedDate !== getTodayDate()) {
    localStorage.setItem(STEPS_DATE_KEY, getTodayDate());
    localStorage.setItem(STEPS_KEY, '3420'); // sensible default for the morning
    return 3420;
  }
  return parseInt(localStorage.getItem(STEPS_KEY) || '3420', 10);
}

function saveSteps(steps: number) {
  localStorage.setItem(STEPS_DATE_KEY, getTodayDate());
  localStorage.setItem(STEPS_KEY, String(steps));
}

export default function Dashboard() {
  const navigate = useNavigate();
  const [profile, setProfile] = React.useState<UserProfile | null>(null);
  const [metrics, setMetrics] = React.useState<BodyMetrics | null>(null);
  const [loading, setLoading] = React.useState(true);
  const [progressData, setProgressData] = React.useState<any[]>([]);
  const [steps, setSteps] = React.useState<number>(3420);
  const [waterCups, setWaterCups] = React.useState<number>(5);

  React.useEffect(() => {
    setSteps(loadSteps());
    const storedWater = localStorage.getItem('waterIntakeCups');
    if (storedWater) setWaterCups(parseInt(storedWater, 10));
  }, []);

  const addWater = () => {
    const next = Math.min(waterCups + 1, 12);
    setWaterCups(next);
    localStorage.setItem('waterIntakeCups', String(next));
  };

  const addSteps = (n: number) => {
    const newVal = steps + n;
    setSteps(newVal);
    saveSteps(newVal);
  };

  React.useEffect(() => {
    const fetchProfile = async () => {
      try {
        const token = localStorage.getItem('token');
        if (!token) {
          const stored = localStorage.getItem('userProfile');
          if (stored) {
            const p = JSON.parse(stored) as UserProfile;
            setProfile(p);
            setMetrics(calculateMetrics(p));
          }
          setLoading(false);
          return;
        }

        const response = await fetch('/api/user/profile', {
          headers: { 'Authorization': `Bearer ${token}` }
        });

        if (response.ok) {
          const p = await response.json() as UserProfile;
          if (p && Object.keys(p).length > 0) {
            setProfile(p);
            setMetrics(calculateMetrics(p));
            localStorage.setItem('userProfile', JSON.stringify(p));
          }
        } else {
          const stored = localStorage.getItem('userProfile');
          if (stored) {
            const p = JSON.parse(stored) as UserProfile;
            setProfile(p);
            setMetrics(calculateMetrics(p));
          }
        }

        // Fetch Progress Data
        const progRes = await fetch('/api/progress', {
          headers: { 'Authorization': `Bearer ${token}` }
        });
        if (progRes.ok) {
          const pData = await progRes.json();
          if (pData && pData.length > 0) {
            setProgressData(pData);
          }
        }
      } catch (err) {
        console.error("Failed to fetch profile or progress:", err);
      } finally {
        setLoading(false);
      }
    };

    fetchProfile();
  }, []);

  const chartData = progressData.length > 0 ? progressData.map(p => ({
    name: new Date(p.date).toLocaleDateString('en-US', { weekday: 'short' }),
    calories: p.caloriesBurned || p.caloriesConsumed || 2000,
    steps: p.steps || 8000,
  })) : defaultWeeklyActivity;

  const currentBmi = progressData.length > 0 && progressData[progressData.length - 1].bmi
    ? progressData[progressData.length - 1].bmi.toFixed(1)
    : (metrics?.bmi ? metrics.bmi.toFixed(1) : '22.8');

  const calorieTarget = metrics?.tdee ? metrics.tdee : 2250;
  const caloriesBurnedToday = Math.round(calorieTarget * 0.42);
  const workoutProgressPercent = 65; // 65% of today's workout done
  const waterLitersToday = (waterCups * 0.25).toFixed(1);
  const waterTargetLiters = metrics?.water ? metrics.water : '3.0';

  return (
    <div className="space-y-6 pb-12">
      {/* Welcome Banner */}
      <div className="bg-white border border-slate-200/90 rounded-xl p-6 sm:p-8 shadow-xs flex flex-col md:flex-row md:items-center justify-between gap-6">
        <div>
          <div className="flex items-center gap-2 mb-2">
            <Badge variant="accent" className="font-semibold text-xs">
              <Sparkles size={13} className="mr-1" /> AI Engine Active
            </Badge>
            <span className="text-xs text-slate-500">• Updated Just Now</span>
          </div>
          <h1 className="text-2xl sm:text-3xl font-extrabold text-[#172554] tracking-tight">
            Welcome back, {profile ? `${profile.gender === 'male' ? 'Champion' : 'Athlete'}` : 'Fitness Member'}!
          </h1>
          <p className="text-slate-600 text-sm mt-1 max-w-2xl leading-relaxed">
            Here is your daily fitness breakdown. You are pacing <span className="font-semibold text-slate-900">8% ahead</span> of your weekly goals. Keep up the high consistency.
          </p>
        </div>

        <div className="flex items-center gap-3 shrink-0">
          <Button 
            onClick={() => navigate('/fitness')} 
            className="bg-[#172554] hover:bg-[#1e3a8a] text-white shadow-xs"
          >
            <Dumbbell size={16} />
            Start Workout
          </Button>
          <Button 
            onClick={() => navigate('/scanner')} 
            variant="outline"
            className="border-slate-200 text-slate-700 hover:bg-slate-50"
          >
            <Utensils size={16} />
            Log Meal
          </Button>
        </div>
      </div>

      {/* Daily Fitness Summary - Clean Key Metrics Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4 sm:gap-5">
        {/* Card 1: BMI Card */}
        <Card className="hover:border-slate-300 transition-all shadow-xs">
          <CardContent className="p-5">
            <div className="flex items-center justify-between mb-3">
              <span className="text-xs font-semibold uppercase tracking-wider text-slate-500">Body Mass Index</span>
              <div className="h-9 w-9 rounded-lg bg-blue-50 text-[#2563EB] flex items-center justify-center">
                <Scale size={18} />
              </div>
            </div>
            <div className="flex items-baseline gap-2">
              <span className="text-3xl font-bold text-slate-900 tracking-tight">{currentBmi}</span>
              <Badge variant="success" className="text-[11px]">Normal Weight</Badge>
            </div>
            <div className="mt-3 pt-3 border-t border-slate-100 flex items-center justify-between text-xs text-slate-500">
              <span>Goal: 21.5 - 23.0</span>
              <button onClick={() => navigate('/fitness')} className="text-[#2563EB] font-medium hover:underline flex items-center">
                Calculate <ArrowUpRight size={13} />
              </button>
            </div>
          </CardContent>
        </Card>

        {/* Card 2: Daily Calorie Target & Burned */}
        <Card className="hover:border-slate-300 transition-all shadow-xs">
          <CardContent className="p-5">
            <div className="flex items-center justify-between mb-3">
              <span className="text-xs font-semibold uppercase tracking-wider text-slate-500">Daily Calories</span>
              <div className="h-9 w-9 rounded-lg bg-orange-50 text-orange-600 flex items-center justify-center">
                <Flame size={18} />
              </div>
            </div>
            <div className="flex items-baseline gap-2">
              <span className="text-3xl font-bold text-slate-900 tracking-tight">{caloriesBurnedToday}</span>
              <span className="text-xs text-slate-500 font-medium">/ {calorieTarget} kcal</span>
            </div>
            <div className="mt-3">
              <Progress value={(caloriesBurnedToday / calorieTarget) * 100} className="h-2 bg-orange-50" indicatorClassName="bg-orange-500" />
            </div>
            <div className="mt-2 flex items-center justify-between text-[11px] text-slate-500">
              <span>{calorieTarget - caloriesBurnedToday} kcal remaining</span>
              <span className="font-semibold text-slate-700">{Math.round((caloriesBurnedToday / calorieTarget) * 100)}%</span>
            </div>
          </CardContent>
        </Card>

        {/* Card 3: Water Intake */}
        <Card className="hover:border-slate-300 transition-all shadow-xs">
          <CardContent className="p-5">
            <div className="flex items-center justify-between mb-3">
              <span className="text-xs font-semibold uppercase tracking-wider text-slate-500">Water Intake</span>
              <div className="h-9 w-9 rounded-lg bg-teal-50 text-teal-600 flex items-center justify-center">
                <Droplets size={18} />
              </div>
            </div>
            <div className="flex items-baseline gap-2">
              <span className="text-3xl font-bold text-slate-900 tracking-tight">{waterLitersToday}</span>
              <span className="text-xs text-slate-500 font-medium">/ {waterTargetLiters} L</span>
            </div>
            <div className="mt-3">
              <Progress value={(parseFloat(waterLitersToday) / parseFloat(waterTargetLiters)) * 100} className="h-2 bg-teal-50" indicatorClassName="bg-teal-500" />
            </div>
            <div className="mt-2 flex items-center justify-between text-[11px] text-slate-500">
              <span>{waterCups} of 12 glasses</span>
              <button onClick={addWater} className="text-teal-600 font-bold hover:underline">
                + Add Cup (250ml)
              </button>
            </div>
          </CardContent>
        </Card>

        {/* Card 4: Daily Steps */}
        <Card className="hover:border-slate-300 transition-all shadow-xs">
          <CardContent className="p-5">
            <div className="flex items-center justify-between mb-3">
              <span className="text-xs font-semibold uppercase tracking-wider text-slate-500">Steps Count</span>
              <div className="h-9 w-9 rounded-lg bg-blue-50 text-[#2563EB] flex items-center justify-center">
                <Footprints size={18} />
              </div>
            </div>
            <div className="flex items-baseline gap-2">
              <span className="text-3xl font-bold text-slate-900 tracking-tight">{steps.toLocaleString()}</span>
              <span className="text-xs text-slate-500 font-medium">/ 10,000</span>
            </div>
            <div className="mt-3">
              <Progress value={(steps / STEPS_GOAL) * 100} className="h-2 bg-blue-50" indicatorClassName="bg-[#2563EB]" />
            </div>
            <div className="mt-2 flex items-center justify-between text-[11px] text-slate-500">
              <span>{Math.max(0, STEPS_GOAL - steps).toLocaleString()} steps left</span>
              <button onClick={() => addSteps(1000)} className="text-[#2563EB] font-bold hover:underline">
                +1k Steps
              </button>
            </div>
          </CardContent>
        </Card>
      </div>

      {/* Main Section: Weekly Activity Chart & Workout Progress */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        {/* Weekly Activity Chart (2 cols on lg) */}
        <Card className="lg:col-span-2 shadow-xs">
          <CardHeader className="flex flex-row items-center justify-between pb-2">
            <div>
              <CardTitle className="text-base font-bold text-[#172554]">Weekly Activity & Caloric Burn</CardTitle>
              <CardDescription>Caloric expenditure trends recorded over the past 7 days</CardDescription>
            </div>
            <Badge variant="navy" className="text-xs font-medium">
              Average 2,050 kcal/day
            </Badge>
          </CardHeader>
          <CardContent className="pt-4">
            <div className="h-72 w-full">
              <ResponsiveContainer width="100%" height="100%">
                <AreaChart data={chartData} margin={{ top: 10, right: 10, left: -20, bottom: 0 }}>
                  <defs>
                    <linearGradient id="calorieGradient" x1="0" y1="0" x2="0" y2="1">
                      <stop offset="5%" stopColor="#2563EB" stopOpacity={0.2} />
                      <stop offset="95%" stopColor="#2563EB" stopOpacity={0.0} />
                    </linearGradient>
                  </defs>
                  <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#E2E8F0" />
                  <XAxis dataKey="name" tickLine={false} axisLine={{ stroke: '#E2E8F0' }} tick={{ fill: '#64748B', fontSize: 12 }} />
                  <YAxis tickLine={false} axisLine={false} tick={{ fill: '#64748B', fontSize: 12 }} />
                  <Tooltip
                    contentStyle={{ backgroundColor: '#FFFFFF', borderColor: '#E2E8F0', borderRadius: '0.5rem', boxShadow: '0 4px 6px -1px rgba(0, 0, 0, 0.1)' }}
                    itemStyle={{ color: '#1E293B', fontSize: '12px', fontWeight: 600 }}
                  />
                  <Area
                    type="monotone"
                    dataKey="calories"
                    name="Calories Burned"
                    stroke="#2563EB"
                    strokeWidth={2.5}
                    fillOpacity={1}
                    fill="url(#calorieGradient)"
                  />
                </AreaChart>
              </ResponsiveContainer>
            </div>
            <div className="mt-4 pt-4 border-t border-slate-100 flex items-center justify-between text-xs text-slate-500">
              <div className="flex items-center gap-2">
                <div className="h-3 w-3 rounded-full bg-[#2563EB]" />
                <span>Calorie Expenditure</span>
              </div>
              <span className="text-slate-400">Target baseline: 2,000 kcal</span>
            </div>
          </CardContent>
        </Card>

        {/* Workout Progress & Today's Schedule (1 col) */}
        <Card className="shadow-xs flex flex-col justify-between">
          <div>
            <CardHeader className="pb-3">
              <div className="flex items-center justify-between">
                <CardTitle className="text-base font-bold text-[#172554]">Workout Progress</CardTitle>
                <Badge variant="primary">In Progress</Badge>
              </div>
              <CardDescription>Today's training split & milestones</CardDescription>
            </CardHeader>

            <CardContent className="space-y-4">
              <div className="p-3.5 bg-slate-50 rounded-xl border border-slate-200/60">
                <div className="flex items-center justify-between mb-2">
                  <span className="text-xs font-semibold text-slate-700">Upper Body Hypertrophy</span>
                  <span className="text-xs font-bold text-[#2563EB]">{workoutProgressPercent}% Done</span>
                </div>
                <Progress value={workoutProgressPercent} className="h-2 bg-slate-200" indicatorClassName="bg-[#2563EB]" />
                <p className="text-[11px] text-slate-500 mt-2">4 of 6 exercises completed (Chest & Triceps)</p>
              </div>

              <div className="space-y-2.5">
                <span className="text-xs font-bold uppercase tracking-wider text-slate-400">Exercise Checklist</span>
                
                <div className="flex items-center justify-between p-2.5 bg-white border border-slate-200/80 rounded-lg text-xs">
                  <div className="flex items-center gap-2">
                    <CheckCircle2 size={16} className="text-emerald-500" />
                    <span className="font-medium text-slate-800">Barbell Bench Press</span>
                  </div>
                  <span className="text-slate-500">4 sets × 10 reps</span>
                </div>

                <div className="flex items-center justify-between p-2.5 bg-white border border-slate-200/80 rounded-lg text-xs">
                  <div className="flex items-center gap-2">
                    <CheckCircle2 size={16} className="text-emerald-500" />
                    <span className="font-medium text-slate-800">Incline Dumbbell Press</span>
                  </div>
                  <span className="text-slate-500">3 sets × 12 reps</span>
                </div>

                <div className="flex items-center justify-between p-2.5 bg-white border border-slate-200/80 rounded-lg text-xs">
                  <div className="flex items-center gap-2">
                    <Clock size={16} className="text-[#2563EB]" />
                    <span className="font-semibold text-slate-900">Cable Tricep Pushdown</span>
                  </div>
                  <Badge variant="navy" className="text-[10px]">Next Up</Badge>
                </div>
              </div>
            </CardContent>
          </div>

          <div className="p-6 pt-0">
            <Button 
              onClick={() => navigate('/pose')} 
              className="w-full bg-[#172554] hover:bg-[#1e3a8a] text-white shadow-xs"
            >
              <Activity size={16} className="mr-1" /> Open Live Exercise Scanner
            </Button>
          </div>
        </Card>
      </div>

      {/* Recent Activities & Quick Navigation */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        {/* Recent Activities Feed (2 cols) */}
        <Card className="lg:col-span-2 shadow-xs">
          <CardHeader className="flex flex-row items-center justify-between pb-3">
            <div>
              <CardTitle className="text-base font-bold text-[#172554]">Recent Activity Logs</CardTitle>
              <CardDescription>Chronological overview of workouts, nutrition, and telemetry</CardDescription>
            </div>
            <Button variant="ghost" size="sm" onClick={() => navigate('/tracker')} className="text-xs text-[#2563EB]">
              View All History <ChevronRight size={14} />
            </Button>
          </CardHeader>
          <CardContent>
            <div className="divide-y divide-slate-100">
              <div className="py-3 flex items-center justify-between">
                <div className="flex items-center gap-3">
                  <div className="h-10 w-10 rounded-lg bg-orange-50 text-orange-600 flex items-center justify-center">
                    <Flame size={18} />
                  </div>
                  <div>
                    <p className="text-xs font-semibold text-slate-900">Morning 5km Outdoor Run</p>
                    <p className="text-[11px] text-slate-500">07:30 AM • 28 mins • Average Pace 5'36"</p>
                  </div>
                </div>
                <div className="text-right">
                  <span className="text-xs font-bold text-slate-900">+340 kcal</span>
                  <p className="text-[11px] text-slate-400">Burned</p>
                </div>
              </div>

              <div className="py-3 flex items-center justify-between">
                <div className="flex items-center gap-3">
                  <div className="h-10 w-10 rounded-lg bg-emerald-50 text-emerald-600 flex items-center justify-center">
                    <Utensils size={18} />
                  </div>
                  <div>
                    <p className="text-xs font-semibold text-slate-900">High-Protein Breakfast Scramble</p>
                    <p className="text-[11px] text-slate-500">08:45 AM • Logged via Food Scanner</p>
                  </div>
                </div>
                <div className="text-right">
                  <span className="text-xs font-bold text-slate-900">520 kcal</span>
                  <p className="text-[11px] text-teal-600 font-semibold">38g Protein</p>
                </div>
              </div>

              <div className="py-3 flex items-center justify-between">
                <div className="flex items-center gap-3">
                  <div className="h-10 w-10 rounded-lg bg-blue-50 text-[#2563EB] flex items-center justify-center">
                    <Activity size={18} />
                  </div>
                  <div>
                    <p className="text-xs font-semibold text-slate-900">AI Pose Squat Calibration</p>
                    <p className="text-[11px] text-slate-500">Yesterday 06:15 PM • 25 Reps Counted</p>
                  </div>
                </div>
                <div className="text-right">
                  <span className="text-xs font-bold text-emerald-600">96% Form</span>
                  <p className="text-[11px] text-slate-400">Zero Flags</p>
                </div>
              </div>
            </div>
          </CardContent>
        </Card>

        {/* Quick Module Launchpad */}
        <Card className="shadow-xs">
          <CardHeader className="pb-3">
            <CardTitle className="text-base font-bold text-[#172554]">Quick AI Tools</CardTitle>
            <CardDescription>Instant access to primary modules</CardDescription>
          </CardHeader>
          <CardContent className="space-y-3">
            <button
              onClick={() => navigate('/chat')}
              className="w-full flex items-center justify-between p-3 rounded-xl border border-slate-200/80 hover:bg-slate-50 transition-colors text-left"
            >
              <div className="flex items-center gap-3">
                <div className="h-9 w-9 rounded-lg bg-teal-50 text-teal-600 flex items-center justify-center">
                  <Sparkles size={18} />
                </div>
                <div>
                  <p className="text-xs font-semibold text-slate-900">AI Fitness Coach</p>
                  <p className="text-[11px] text-slate-500">Ask questions, get tailored plans</p>
                </div>
              </div>
              <ChevronRight size={16} className="text-slate-400" />
            </button>

            <button
              onClick={() => navigate('/diet')}
              className="w-full flex items-center justify-between p-3 rounded-xl border border-slate-200/80 hover:bg-slate-50 transition-colors text-left"
            >
              <div className="flex items-center gap-3">
                <div className="h-9 w-9 rounded-lg bg-blue-50 text-[#2563EB] flex items-center justify-center">
                  <Utensils size={18} />
                </div>
                <div>
                  <p className="text-xs font-semibold text-slate-900">Diet & Macro Planner</p>
                  <p className="text-[11px] text-slate-500">Calibrated macronutrient breakdown</p>
                </div>
              </div>
              <ChevronRight size={16} className="text-slate-400" />
            </button>

            <button
              onClick={() => navigate('/ml')}
              className="w-full flex items-center justify-between p-3 rounded-xl border border-slate-200/80 hover:bg-slate-50 transition-colors text-left"
            >
              <div className="flex items-center gap-3">
                <div className="h-9 w-9 rounded-lg bg-slate-100 text-slate-700 flex items-center justify-center">
                  <Activity size={18} />
                </div>
                <div>
                  <p className="text-xs font-semibold text-slate-900">ML Lab & Predictions</p>
                  <p className="text-[11px] text-slate-500">Model registry & health diagnostics</p>
                </div>
              </div>
              <ChevronRight size={16} className="text-slate-400" />
            </button>
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
