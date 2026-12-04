import React, { useState, useEffect } from 'react';
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import {
  Calculator,
  Scale,
  Ruler,
  Activity,
  Heart,
  TrendingUp,
  AlertCircle,
  Apple,
  Dumbbell,
  Loader2,
  Sparkles,
  Info,
  CheckCircle2
} from 'lucide-react';
import { toast } from 'sonner';
import { predictBMI } from '@/services/mlApiService';

export default function BMICalculator() {
  const [weight, setWeight] = useState<string>('75');
  const [height, setHeight] = useState<string>('180');
  const [age, setAge] = useState<string>('25');
  const [gender, setGender] = useState<string>('Male');
  const [activityLevel, setActivityLevel] = useState<string>('moderate');

  const [bmi, setBmi] = useState<number | null>(23.1);
  const [category, setCategory] = useState<string>('Normal / Healthy Weight');
  const [risk, setRisk] = useState<string>('Low risk of weight-related health conditions');
  const [bmr, setBmr] = useState<number>(1725);
  const [tdee, setTdee] = useState<number>(2415);
  const [calorieIntake, setCalorieIntake] = useState<number>(2415);
  const [loading, setLoading] = useState(false);
  const [modelUsed, setModelUsed] = useState(false);
  const [bmiHistory, setBmiHistory] = useState<Array<{ day: string; bmi: number }>>([]);

  // Load profile from localStorage on mount if available
  useEffect(() => {
    const stored = localStorage.getItem('userProfile');
    if (stored) {
      try {
        const p = JSON.parse(stored);
        if (p.weight) setWeight(String(p.weight));
        if (p.height) setHeight(String(p.height));
        if (p.age) setAge(String(p.age));
        if (p.gender) setGender(p.gender === 'female' ? 'Female' : 'Male');
        if (p.activityLevel) setActivityLevel(p.activityLevel);
      } catch (e) {
        console.error(e);
      }
    }

    const storedHistory = localStorage.getItem('bmiHistory');
    if (storedHistory) {
      try {
        setBmiHistory(JSON.parse(storedHistory));
      } catch (e) {
        console.error(e);
      }
    }
  }, []);

  const calculateBMIAndMetabolics = async () => {
    const w = parseFloat(weight);
    const h = parseFloat(height);
    const a = parseFloat(age) || 25;
    if (!(w > 0 && h > 0)) {
      toast.error('Please enter valid numeric weight and height values.');
      return;
    }

    // Standard clinical BMR: Mifflin-St Jeor
    // Male: 10*w + 6.25*h - 5*a + 5
    // Female: 10*w + 6.25*h - 5*a - 161
    const baseBmr = Math.round(
      10 * w + 6.25 * h - 5 * a + (gender === 'Male' ? 5 : -161)
    );
    setBmr(baseBmr);

    const mults: Record<string, number> = {
      sedentary: 1.2,
      light: 1.375,
      moderate: 1.55,
      very_active: 1.725,
      extra_active: 1.9,
    };
    const factor = mults[activityLevel] || 1.55;
    const calculatedTdee = Math.round(baseBmr * factor);
    setTdee(calculatedTdee);

    setLoading(true);
    try {
      const result = await predictBMI({ gender, height: h, weight: w });
      setBmi(result.bmi_value);
      setCategory(result.category);
      setRisk(result.risk);
      setCalorieIntake(result.calorie_intake || calculatedTdee);
      setModelUsed(result.model_used);

      // Persist to localStorage
      const days = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];
      const dayLabel = days[new Date().getDay()];
      const newEntry = { day: dayLabel, bmi: result.bmi_value, ts: Date.now() };
      const existing: any[] = JSON.parse(localStorage.getItem('bmiHistory') || '[]');
      const updated = [...existing, newEntry].slice(-7);
      localStorage.setItem('bmiHistory', JSON.stringify(updated));
      setBmiHistory(updated);

      toast.success(result.model_used ? 'BMI calculated via Trained ML Model' : 'BMI & Metabolic values computed.');
    } catch (error) {
      console.warn('ML API unreachable, using local fallback formulas:', error);
      const hm = h / 100;
      const rawBmi = w / (hm * hm);
      const roundedBmi = parseFloat(rawBmi.toFixed(1));
      setBmi(roundedBmi);
      setModelUsed(false);
      setCalorieIntake(calculatedTdee);

      if (rawBmi < 18.5) {
        setCategory('Underweight');
        setRisk('Increased vulnerability to nutritional deficiencies');
      } else if (rawBmi < 25) {
        setCategory('Normal / Healthy');
        setRisk('Optimal metabolic health index');
      } else if (rawBmi < 30) {
        setCategory('Overweight');
        setRisk('Moderate cardiovascular risk');
      } else {
        setCategory('Obese Class I/II');
        setRisk('High cardiovascular and metabolic risk profile');
      }
      toast.info('Calculated using standard clinical guidelines.');
    } finally {
      setLoading(false);
    }
  };

  const getBmiBadgeVariant = (val: number | null) => {
    if (!val) return 'default';
    if (val < 18.5) return 'warning';
    if (val < 25) return 'success';
    if (val < 30) return 'warning';
    return 'destructive';
  };

  return (
    <div className="space-y-6">
      {/* Module Title */}
      <div>
        <h2 className="text-xl font-bold text-[#172554] tracking-tight">BMI & Metabolic Calculator</h2>
        <p className="text-sm text-slate-500 mt-0.5">
          Compute precise Body Mass Index, Basal Metabolic Rate (BMR), and Total Daily Energy Expenditure (TDEE).
        </p>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        {/* Input Form (5 cols) */}
        <Card className="lg:col-span-5 shadow-xs border-slate-200">
          <CardHeader className="pb-4">
            <CardTitle className="text-base font-bold text-[#172554] flex items-center gap-2">
              <Calculator size={18} className="text-[#2563EB]" /> Biometric Inputs
            </CardTitle>
            <CardDescription>
              Enter accurate physical measurements to derive metabolic rates.
            </CardDescription>
          </CardHeader>
          <CardContent className="space-y-4">
            {/* Gender Toggle */}
            <div className="space-y-1.5">
              <label className="text-xs font-semibold text-slate-700">Biological Gender</label>
              <div className="grid grid-cols-2 gap-2">
                {['Male', 'Female'].map(g => (
                  <button
                    key={g}
                    type="button"
                    onClick={() => setGender(g)}
                    className={`py-2 px-3 text-xs font-semibold rounded-lg border transition-all ${
                      gender === g
                        ? 'bg-[#172554] text-white border-[#172554] shadow-xs'
                        : 'bg-white text-slate-700 border-slate-200 hover:bg-slate-50'
                    }`}
                  >
                    {g}
                  </button>
                ))}
              </div>
            </div>

            {/* Age & Weight Inputs */}
            <div className="grid grid-cols-2 gap-3">
              <div className="space-y-1.5">
                <label className="text-xs font-semibold text-slate-700">Age (years)</label>
                <Input
                  type="number"
                  value={age}
                  onChange={e => setAge(e.target.value)}
                  placeholder="25"
                  min="10"
                  max="100"
                />
              </div>

              <div className="space-y-1.5">
                <label className="text-xs font-semibold text-slate-700">Weight (kg)</label>
                <Input
                  type="number"
                  value={weight}
                  onChange={e => setWeight(e.target.value)}
                  placeholder="75"
                  step="0.5"
                />
              </div>
            </div>

            {/* Height Input */}
            <div className="space-y-1.5">
              <label className="text-xs font-semibold text-slate-700">Height (cm)</label>
              <Input
                type="number"
                value={height}
                onChange={e => setHeight(e.target.value)}
                placeholder="180"
              />
            </div>

            {/* Activity Level */}
            <div className="space-y-1.5">
              <label className="text-xs font-semibold text-slate-700">Physical Activity Factor</label>
              <select
                value={activityLevel}
                onChange={e => setActivityLevel(e.target.value)}
                className="w-full h-10 px-3 text-sm bg-white border border-slate-200 rounded-lg text-slate-800 focus:outline-none focus:ring-2 focus:ring-[#2563EB]"
              >
                <option value="sedentary">Sedentary (Little or no exercise)</option>
                <option value="light">Lightly Active (1-3 days/week)</option>
                <option value="moderate">Moderately Active (3-5 days/week)</option>
                <option value="very_active">Very Active (6-7 days/week)</option>
                <option value="extra_active">Extra Active (Intense training / labor)</option>
              </select>
            </div>

            <Button
              onClick={calculateBMIAndMetabolics}
              disabled={loading}
              className="w-full bg-[#172554] hover:bg-[#1e3a8a] text-white font-semibold h-10 mt-2"
            >
              {loading ? (
                <>
                  <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                  Calculating...
                </>
              ) : (
                'Calculate BMI & Metabolic Targets'
              )}
            </Button>
          </CardContent>
        </Card>

        {/* Results Output (7 cols) */}
        <div className="lg:col-span-7 space-y-4">
          {/* Top 3 Metric Cards */}
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            {/* BMI Card */}
            <Card className="shadow-xs border-slate-200 bg-white">
              <CardContent className="p-4">
                <div className="flex items-center justify-between">
                  <span className="text-xs font-semibold text-slate-500 uppercase tracking-wider">BMI</span>
                  <Activity size={16} className="text-[#2563EB]" />
                </div>
                <div className="mt-2 flex items-baseline gap-2">
                  <span className="text-2xl font-extrabold text-[#172554]">
                    {bmi ? bmi.toFixed(1) : '—'}
                  </span>
                  <Badge variant={getBmiBadgeVariant(bmi)} className="text-[10px] py-0">
                    {category.split(' ')[0]}
                  </Badge>
                </div>
                <p className="text-[11px] text-slate-500 mt-1">Normal: 18.5 – 24.9</p>
              </CardContent>
            </Card>

            {/* BMR Card */}
            <Card className="shadow-xs border-slate-200 bg-white">
              <CardContent className="p-4">
                <div className="flex items-center justify-between">
                  <span className="text-xs font-semibold text-slate-500 uppercase tracking-wider">BMR</span>
                  <Heart size={16} className="text-rose-500" />
                </div>
                <div className="mt-2 flex items-baseline gap-1">
                  <span className="text-2xl font-extrabold text-[#172554]">{bmr}</span>
                  <span className="text-xs text-slate-500 font-medium">kcal/day</span>
                </div>
                <p className="text-[11px] text-slate-500 mt-1">Basal resting rate</p>
              </CardContent>
            </Card>

            {/* TDEE Card */}
            <Card className="shadow-xs border-slate-200 bg-white">
              <CardContent className="p-4">
                <div className="flex items-center justify-between">
                  <span className="text-xs font-semibold text-slate-500 uppercase tracking-wider">TDEE</span>
                  <Sparkles size={16} className="text-[#14B8A6]" />
                </div>
                <div className="mt-2 flex items-baseline gap-1">
                  <span className="text-2xl font-extrabold text-[#172554]">{tdee}</span>
                  <span className="text-xs text-slate-500 font-medium">kcal/day</span>
                </div>
                <p className="text-[11px] text-slate-500 mt-1">Maintenance burn</p>
              </CardContent>
            </Card>
          </div>

          {/* Diagnostic & Recommendation Card */}
          <Card className="shadow-xs border-slate-200">
            <CardHeader className="pb-2">
              <div className="flex items-center justify-between">
                <CardTitle className="text-sm font-bold text-[#172554]">Clinical Diagnostic & Health Risk</CardTitle>
                {modelUsed && (
                  <Badge variant="accent" className="text-[10px]">
                    Validated with Trained ML Model
                  </Badge>
                )}
              </div>
            </CardHeader>
            <CardContent className="space-y-4">
              <div className="p-3.5 rounded-lg bg-slate-50 border border-slate-100 space-y-1">
                <div className="flex items-center gap-2">
                  <span className="text-xs font-bold text-slate-800">Classification:</span>
                  <span className="text-xs font-semibold text-[#2563EB]">{category}</span>
                </div>
                <p className="text-xs text-slate-600 leading-relaxed">{risk}</p>
              </div>

              {/* BMI Scale Guide */}
              <div className="space-y-2">
                <div className="flex justify-between text-[11px] font-semibold text-slate-500">
                  <span>Underweight (&lt;18.5)</span>
                  <span>Normal (18.5-24.9)</span>
                  <span>Overweight (25-29.9)</span>
                  <span>Obese (30+)</span>
                </div>
                <div className="grid grid-cols-4 h-2.5 rounded-full overflow-hidden gap-0.5">
                  <div className="bg-amber-400" />
                  <div className="bg-emerald-500" />
                  <div className="bg-orange-400" />
                  <div className="bg-rose-500" />
                </div>
              </div>

              {/* Actionable Calorie Targets */}
              <div className="border-t border-slate-100 pt-3">
                <p className="text-xs font-bold text-slate-800 mb-2">Adjusted Calorie Targets by Goal</p>
                <div className="grid grid-cols-3 gap-2 text-center">
                  <div className="p-2.5 rounded-lg border border-slate-200 bg-white">
                    <p className="text-[11px] text-slate-500 font-medium">Fat Loss (-500 kcal)</p>
                    <p className="text-sm font-extrabold text-[#172554] mt-0.5">{Math.max(tdee - 500, 1200)} kcal</p>
                  </div>
                  <div className="p-2.5 rounded-lg border border-blue-200 bg-blue-50/40">
                    <p className="text-[11px] text-[#2563EB] font-medium">Maintenance</p>
                    <p className="text-sm font-extrabold text-[#2563EB] mt-0.5">{tdee} kcal</p>
                  </div>
                  <div className="p-2.5 rounded-lg border border-slate-200 bg-white">
                    <p className="text-[11px] text-slate-500 font-medium">Muscle Gain (+350 kcal)</p>
                    <p className="text-sm font-extrabold text-[#172554] mt-0.5">{tdee + 350} kcal</p>
                  </div>
                </div>
              </div>
            </CardContent>
          </Card>
        </div>
      </div>
    </div>
  );
}
