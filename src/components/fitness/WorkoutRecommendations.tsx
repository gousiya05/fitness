import React, { useState, useEffect } from 'react';
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import {
  Loader2,
  Sparkles,
  Dumbbell,
  Calendar,
  Target,
  Clock,
  Activity,
  CheckCircle2,
  Flame,
  AlertCircle,
  BrainCircuit,
  RefreshCw,
  ShieldCheck
} from 'lucide-react';
import { generateContent } from '@/services/geminiService';
import { recommendWorkout, type WorkoutResponse } from '@/services/mlApiService';
import { toast } from 'sonner';
import { cn } from '@/lib/utils';
import { UserProfile } from '@/types';

interface WorkoutPlan {
  recommendation: string;
  duration: string;
  calories_target: string;
  intensity: 'Low' | 'Moderate' | 'High' | 'Extreme';
  exercises: Array<{
    name: string;
    sets: string;
    reps: string;
    instructions: string;
    muscle: string;
  }>;
  weekly_schedule: Array<{
    day: string;
    focus: string;
    rest: boolean;
  }>;
  recovery_suggestions: string[];
}

export default function WorkoutRecommendations() {
  const [aiLoading, setAiLoading] = useState(false);
  const [mlLoading, setMlLoading] = useState(false);
  const [savingLog, setSavingLog] = useState(false);
  const [profile, setProfile] = useState<UserProfile | null>(null);
  const [aiPlan, setAiPlan] = useState<WorkoutPlan | null>(null);
  const [mlPlan, setMlPlan] = useState<WorkoutResponse | null>(null);
  const [activeTab, setActiveTab] = useState<'ml' | 'ai'>('ml');
  const [serviceError, setServiceError] = useState<string | null>(null);

  const [selectedGoal, setSelectedGoal] = useState<'weight_loss' | 'muscle_gain' | 'maintenance'>('muscle_gain');
  const [selectedLevel, setSelectedLevel] = useState<'beginner' | 'intermediate' | 'advanced'>('intermediate');
  const [completedExercises, setCompletedExercises] = useState<Record<string, boolean>>({});

  useEffect(() => {
    const stored = localStorage.getItem('userProfile');
    if (stored) {
      try {
        const p = JSON.parse(stored) as UserProfile;
        setProfile(p);
        if (p.fitnessGoal) setSelectedGoal(p.fitnessGoal);
        if (p.workoutExperience) setSelectedLevel(p.workoutExperience);
      } catch (e) {
        console.error(e);
      }
    }

    const savedCompleted = localStorage.getItem('completedExercises');
    if (savedCompleted) {
      try {
        setCompletedExercises(JSON.parse(savedCompleted));
      } catch (e) {
        console.error(e);
      }
    }
  }, []);

  const toggleExerciseComplete = (exerciseName: string) => {
    const updated = {
      ...completedExercises,
      [exerciseName]: !completedExercises[exerciseName]
    };
    setCompletedExercises(updated);
    localStorage.setItem('completedExercises', JSON.stringify(updated));
    if (updated[exerciseName]) {
      toast.success(`Completed: ${exerciseName}`);
    }
  };

  const getRestTime = () => {
    if (selectedGoal === 'weight_loss') return '45–60s';
    if (selectedGoal === 'muscle_gain') return selectedLevel === 'advanced' ? '90–120s' : '60–90s';
    return '60s';
  };

  // ML-driven workout plan (FastAPI /api/ml/recommend-workout)
  const getMlWorkoutPlan = async () => {
    setMlLoading(true);
    setServiceError(null);
    setActiveTab('ml');
    try {
      const payload = {
        age: profile?.age || 25,
        gender: profile?.gender === 'female' ? 'Female' : 'Male',
        weight: profile?.weight || 75,
        height: profile?.height || 180,
        fitness_goal: selectedGoal,
        experience_level: selectedLevel,
      };

      const result = await recommendWorkout(payload);
      setMlPlan(result);
      toast.success(result.model_used ? 'Personalized plan generated via ML model.' : 'Workout plan generated.');
    } catch (error: any) {
      const msg = error?.message || 'ML workout service is currently unavailable.';
      setServiceError(msg);
      toast.error('ML Workout Service Unavailable', { description: msg });
    } finally {
      setMlLoading(false);
    }
  };

  // AI-driven workout plan (Gemini /api/gemini/generate)
  const getAiWorkoutPlan = async () => {
    setAiLoading(true);
    setServiceError(null);
    setActiveTab('ai');
    try {
      const prompt = `Generate a tailored workout program for:
      Goal: ${selectedGoal}, Level: ${selectedLevel}, Age: ${profile?.age || 25}, Weight: ${profile?.weight || 75}kg, Height: ${profile?.height || 180}cm.
      Format strictly as JSON with:
      {
        "recommendation": "Executive summary of program strategy",
        "duration": "45-60 min",
        "calories_target": "350-450 kcal",
        "intensity": "Moderate",
        "exercises": [
          { "name": "Exercise Name", "sets": "3", "reps": "10-12", "instructions": "Key form cues", "muscle": "Primary muscle" }
        ],
        "weekly_schedule": [
          { "day": "Monday", "focus": "Push (Chest/Shoulders/Triceps)", "rest": false }
        ],
        "recovery_suggestions": ["Hydration", "Sleep quality"]
      }`;

      const res = await generateContent(prompt, 'You are a professional strength and conditioning coach.');
      setAiPlan(res);
      toast.success('AI Workout plan synthesized.');
    } catch (err: any) {
      const msg = err?.message || 'AI Coach service is currently unavailable.';
      setServiceError(msg);
      toast.error('AI Workout Service Unavailable', { description: msg });
    } finally {
      setAiLoading(false);
    }
  };

  const logWorkoutSession = async () => {
    const activeExercises = activeTab === 'ml' ? mlPlan?.exercises : aiPlan?.exercises;
    if (!activeExercises || activeExercises.length === 0) return;

    const doneCount = activeExercises.filter(e => completedExercises[e.name]).length;
    if (doneCount === 0) {
      toast.info('Check off at least one exercise before logging your session.');
      return;
    }

    setSavingLog(true);
    try {
      const token = localStorage.getItem('token');
      const res = await fetch('/api/workout-history', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          ...(token ? { Authorization: `Bearer ${token}` } : {})
        },
        body: JSON.stringify({
          workoutType: activeTab === 'ml' ? (mlPlan?.workout_type || selectedGoal) : selectedGoal,
          goal: selectedGoal,
          level: selectedLevel,
          exercisesCompleted: doneCount,
          totalExercises: activeExercises.length,
          date: new Date().toISOString()
        })
      });

      if (!res.ok) throw new Error('Failed to save workout log');
      toast.success('Workout session logged to your history!');
    } catch (err: any) {
      toast.error(err?.message || 'Could not save workout history');
    } finally {
      setSavingLog(false);
    }
  };

  const currentPlanExists = activeTab === 'ml' ? !!mlPlan : !!aiPlan;
  const activeExercises = activeTab === 'ml' ? (mlPlan?.exercises ?? []) : (aiPlan?.exercises ?? []);
  const activeSchedule = activeTab === 'ml' ? (mlPlan?.weekly_plan ?? []) : (aiPlan?.weekly_schedule ?? []);
  const completedCount = activeExercises.filter(e => completedExercises[e.name]).length;
  const progressPercent = activeExercises.length > 0 ? Math.round((completedCount / activeExercises.length) * 100) : 0;

  return (
    <div className="space-y-6 pb-12">
      {/* Header & Engine Actions */}
      <Card className="border border-slate-200/80 shadow-xs">
        <CardHeader className="pb-4">
          <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
            <div>
              <CardTitle className="text-xl font-bold text-[#172554] flex items-center gap-2">
                <Dumbbell className="h-5 w-5 text-[#2563EB]" />
                Workout Planner
              </CardTitle>
              <CardDescription className="text-sm text-slate-500 mt-1">
                Structured training programs tailored to your fitness objectives and experience level.
              </CardDescription>
            </div>

            <div className="flex flex-wrap items-center gap-2">
              <Button
                onClick={getMlWorkoutPlan}
                disabled={mlLoading || aiLoading}
                variant="default"
                className="bg-[#172554] hover:bg-[#1e3a8a] text-xs h-9 px-3.5"
              >
                {mlLoading ? <Loader2 className="h-3.5 w-3.5 mr-1.5 animate-spin" /> : <BrainCircuit className="h-3.5 w-3.5 mr-1.5 text-[#14B8A6]" />}
                Generate ML Plan
              </Button>

              <Button
                onClick={getAiWorkoutPlan}
                disabled={aiLoading || mlLoading}
                variant="outline"
                className="text-xs h-9 px-3.5 border-slate-200"
              >
                {aiLoading ? <Loader2 className="h-3.5 w-3.5 mr-1.5 animate-spin" /> : <Sparkles className="h-3.5 w-3.5 mr-1.5 text-[#2563EB]" />}
                Generate AI Plan
              </Button>
            </div>
          </div>
        </CardHeader>
      </Card>

      {/* Goal & Experience Selectors */}
      <Card className="shadow-xs border-slate-200">
        <CardContent className="p-5">
          <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
            {/* Fitness Goal */}
            <div>
              <label className="text-xs font-semibold text-slate-700 uppercase tracking-wider block mb-2">
                Fitness Goal
              </label>
              <div className="grid grid-cols-3 gap-2">
                {[
                  { id: 'weight_loss', label: 'Fat Loss' },
                  { id: 'maintenance', label: 'Maintenance' },
                  { id: 'muscle_gain', label: 'Muscle Gain' },
                ].map(g => (
                  <button
                    key={g.id}
                    type="button"
                    onClick={() => setSelectedGoal(g.id as any)}
                    className={cn(
                      'py-2.5 px-2 text-xs font-semibold rounded-lg border transition-all text-center',
                      selectedGoal === g.id
                        ? 'bg-[#172554] text-white border-[#172554] shadow-xs'
                        : 'bg-white text-slate-700 border-slate-200 hover:bg-slate-50'
                    )}
                  >
                    {g.label}
                  </button>
                ))}
              </div>
            </div>

            {/* Experience Level */}
            <div>
              <label className="text-xs font-semibold text-slate-700 uppercase tracking-wider block mb-2">
                Experience Level
              </label>
              <div className="grid grid-cols-3 gap-2">
                {[
                  { id: 'beginner', label: 'Beginner' },
                  { id: 'intermediate', label: 'Intermediate' },
                  { id: 'advanced', label: 'Advanced' },
                ].map(l => (
                  <button
                    key={l.id}
                    type="button"
                    onClick={() => setSelectedLevel(l.id as any)}
                    className={cn(
                      'py-2.5 px-2 text-xs font-semibold rounded-lg border transition-all text-center',
                      selectedLevel === l.id
                        ? 'bg-[#2563EB] text-white border-[#2563EB] shadow-xs'
                        : 'bg-white text-slate-700 border-slate-200 hover:bg-slate-50'
                    )}
                  >
                    {l.label}
                  </button>
                ))}
              </div>
            </div>
          </div>
        </CardContent>
      </Card>

      {/* Engine Switcher (when at least one plan exists) */}
      {(mlPlan || aiPlan) && (
        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => { setActiveTab('ml'); setServiceError(null); }}
            className={cn(
              'px-4 py-2 rounded-lg text-xs font-semibold border transition-all flex items-center gap-1.5',
              activeTab === 'ml'
                ? 'bg-[#172554] text-white border-[#172554]'
                : 'bg-white text-slate-600 border-slate-200 hover:bg-slate-50'
            )}
          >
            <BrainCircuit className="h-3.5 w-3.5" />
            ML Model Plan {mlPlan ? '✓' : ''}
          </button>
          <button
            type="button"
            onClick={() => { setActiveTab('ai'); setServiceError(null); }}
            className={cn(
              'px-4 py-2 rounded-lg text-xs font-semibold border transition-all flex items-center gap-1.5',
              activeTab === 'ai'
                ? 'bg-[#2563EB] text-white border-[#2563EB]'
                : 'bg-white text-slate-600 border-slate-200 hover:bg-slate-50'
            )}
          >
            <Sparkles className="h-3.5 w-3.5" />
            AI Coach Plan {aiPlan ? '✓' : ''}
          </button>
        </div>
      )}

      {/* Service Unavailable / Error State */}
      {serviceError && !currentPlanExists && (
        <Card className="border-rose-200 bg-rose-50/50 shadow-xs">
          <CardContent className="p-6 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
            <div className="flex items-start gap-3">
              <AlertCircle className="h-5 w-5 text-rose-600 shrink-0 mt-0.5" />
              <div>
                <h4 className="text-sm font-bold text-rose-900">
                  {activeTab === 'ml' ? 'ML Workout Backend Unavailable' : 'AI Coach Service Unavailable'}
                </h4>
                <p className="text-xs text-rose-700 mt-1">{serviceError}</p>
              </div>
            </div>
            <Button
              onClick={activeTab === 'ml' ? getMlWorkoutPlan : getAiWorkoutPlan}
              variant="outline"
              size="sm"
              className="border-rose-300 text-rose-800 hover:bg-rose-100 text-xs shrink-0"
            >
              <RefreshCw className="h-3.5 w-3.5 mr-1.5" />
              Retry
            </Button>
          </CardContent>
        </Card>
      )}

      {/* Routine Display */}
      {currentPlanExists ? (
        <div className="space-y-6">
          {/* Plan Summary Banner */}
          <Card className="border-slate-200 shadow-xs bg-white">
            <CardContent className="p-5 space-y-3">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div className="flex items-center gap-2">
                  <Target className="h-4 w-4 text-[#2563EB]" />
                  <h3 className="text-sm font-bold text-[#172554]">
                    {activeTab === 'ml' ? (mlPlan?.workout_type || 'ML Recommended Program') : 'AI Synthesized Program'}
                  </h3>
                </div>
                <div className="flex flex-wrap items-center gap-2">
                  <Badge variant="primary" className="text-xs">
                    Intensity: {activeTab === 'ml' ? mlPlan?.intensity : aiPlan?.intensity}
                  </Badge>
                  {activeTab === 'ai' && aiPlan?.duration && (
                    <Badge variant="outline" className="text-xs">
                      <Clock className="h-3 w-3 mr-1" /> {aiPlan.duration}
                    </Badge>
                  )}
                  {activeTab === 'ai' && aiPlan?.calories_target && (
                    <Badge variant="accent" className="text-xs">
                      <Flame className="h-3 w-3 mr-1" /> {aiPlan.calories_target}
                    </Badge>
                  )}
                  {activeTab === 'ml' && (
                    <Badge variant={mlPlan?.model_used ? 'success' : 'secondary'} className="text-xs">
                      {mlPlan?.model_used ? 'Trained ML Model' : 'Rule Engine'}
                    </Badge>
                  )}
                </div>
              </div>
              <p className="text-xs text-slate-600 leading-relaxed">
                {activeTab === 'ml' ? mlPlan?.recommendation : aiPlan?.recommendation}
              </p>
            </CardContent>
          </Card>

          {/* Progress Header */}
          <div className="p-4 rounded-xl bg-white border border-slate-200 shadow-xs flex flex-col sm:flex-row sm:items-center justify-between gap-4">
            <div className="space-y-1">
              <div className="flex items-center gap-2">
                <span className="text-sm font-bold text-slate-900">Today's Workout Completion</span>
                <Badge variant={progressPercent === 100 ? 'success' : 'primary'}>
                  {completedCount} / {activeExercises.length} Done ({progressPercent}%)
                </Badge>
              </div>
              <p className="text-xs text-slate-500">Click any exercise card to mark it complete.</p>
            </div>

            <div className="flex items-center gap-4">
              <div className="w-36 sm:w-44">
                <div className="h-2 w-full rounded-full bg-slate-100 overflow-hidden">
                  <div
                    className="h-full bg-[#14B8A6] transition-all duration-300"
                    style={{ width: `${progressPercent}%` }}
                  />
                </div>
              </div>
              <Button
                onClick={logWorkoutSession}
                disabled={savingLog || completedCount === 0}
                size="sm"
                variant="outline"
                className="text-xs h-8 shrink-0"
              >
                {savingLog ? <Loader2 className="h-3.5 w-3.5 animate-spin mr-1" /> : <Activity className="h-3.5 w-3.5 mr-1 text-[#14B8A6]" />}
                Log Session
              </Button>
            </div>
          </div>

          {/* Exercise Grid */}
          <div>
            <h3 className="text-sm font-bold text-[#172554] mb-3 flex items-center gap-2">
              <Dumbbell size={16} className="text-[#2563EB]" /> Exercise Regimen
            </h3>
            <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
              {activeExercises.map((ex, idx) => {
                const isDone = !!completedExercises[ex.name];
                return (
                  <Card
                    key={idx}
                    className={cn(
                      'border transition-all cursor-pointer',
                      isDone ? 'bg-slate-50/70 border-emerald-300' : 'bg-white border-slate-200 hover:border-slate-300'
                    )}
                    onClick={() => toggleExerciseComplete(ex.name)}
                  >
                    <CardContent className="p-4">
                      <div className="flex items-start justify-between gap-2">
                        <div className="min-w-0">
                          <div className="flex flex-wrap items-center gap-2">
                            <h4 className={cn('text-sm font-bold', isDone ? 'text-slate-500 line-through' : 'text-slate-900')}>
                              {ex.name}
                            </h4>
                            <Badge variant="outline" className="text-[10px] py-0">
                              {ex.muscle}
                            </Badge>
                          </div>
                          <p className="text-xs text-slate-500 mt-1.5 leading-relaxed">{ex.instructions}</p>
                        </div>
                        <div
                          className={cn(
                            'h-6 w-6 rounded-full border flex items-center justify-center shrink-0 transition-colors',
                            isDone ? 'bg-emerald-500 border-emerald-500 text-white' : 'border-slate-300 bg-white'
                          )}
                        >
                          {isDone && <CheckCircle2 size={14} />}
                        </div>
                      </div>

                      <div className="mt-3 pt-3 border-t border-slate-100 flex items-center justify-between text-xs text-slate-600">
                        <div className="flex items-center gap-4">
                          <span><strong>Sets:</strong> {ex.sets}</span>
                          <span><strong>Reps:</strong> {ex.reps}</span>
                        </div>
                        <span className="text-[11px] font-medium text-slate-500">Rest: {getRestTime()}</span>
                      </div>
                    </CardContent>
                  </Card>
                );
              })}
            </div>
          </div>

          {/* Weekly Schedule Table */}
          {activeSchedule.length > 0 && (
            <Card className="shadow-xs border-slate-200">
              <CardHeader className="pb-3 border-b border-slate-100">
                <CardTitle className="text-sm font-bold text-[#172554] flex items-center gap-2">
                  <Calendar size={16} className="text-[#2563EB]" /> Weekly Workout Schedule
                </CardTitle>
              </CardHeader>
              <CardContent className="p-0">
                <div className="divide-y divide-slate-100">
                  {activeSchedule.map((item, idx) => (
                    <div key={idx} className="flex items-center justify-between px-5 py-3 hover:bg-slate-50/50">
                      <div className="flex items-center gap-4">
                        <span className="text-xs font-bold text-slate-800 w-20">{item.day}</span>
                        <span className="text-xs text-slate-600 font-medium">{item.focus}</span>
                      </div>
                      <Badge variant={item.rest ? 'secondary' : 'primary'} className="text-[10px]">
                        {item.rest ? 'Rest & Recover' : 'Training Day'}
                      </Badge>
                    </div>
                  ))}
                </div>
              </CardContent>
            </Card>
          )}

          {/* Recovery Suggestions (AI Plan) */}
          {activeTab === 'ai' && aiPlan?.recovery_suggestions && aiPlan.recovery_suggestions.length > 0 && (
            <Card className="shadow-xs border-slate-200">
              <CardHeader className="pb-2">
                <CardTitle className="text-sm font-bold text-[#172554] flex items-center gap-2">
                  <ShieldCheck size={16} className="text-[#14B8A6]" /> Recovery Guidelines
                </CardTitle>
              </CardHeader>
              <CardContent className="pt-0">
                <ul className="space-y-1.5 text-xs text-slate-600 list-disc pl-4">
                  {aiPlan.recovery_suggestions.map((tip, i) => (
                    <li key={i}>{tip}</li>
                  ))}
                </ul>
              </CardContent>
            </Card>
          )}
        </div>
      ) : !serviceError && (
        /* Empty State */
        <Card className="shadow-xs border-dashed border-slate-300 bg-white">
          <CardContent className="p-10 text-center space-y-3">
            <div className="h-12 w-12 rounded-xl bg-blue-50 text-[#2563EB] mx-auto flex items-center justify-center">
              <Dumbbell size={24} />
            </div>
            <div>
              <p className="font-bold text-slate-800 text-sm">No Workout Plan Generated Yet</p>
              <p className="text-xs text-slate-500 max-w-md mx-auto mt-1">
                Select your fitness goal and experience level above, then click <strong>Generate ML Plan</strong> or <strong>Generate AI Plan</strong> to build your personalized program.
              </p>
            </div>
            <div className="flex justify-center gap-2 pt-1">
              <Button
                onClick={getMlWorkoutPlan}
                disabled={mlLoading}
                className="bg-[#172554] hover:bg-[#1e3a8a] text-xs h-9"
              >
                {mlLoading ? <Loader2 className="h-3.5 w-3.5 mr-1.5 animate-spin" /> : null}
                Generate ML Program
              </Button>
              <Button
                onClick={getAiWorkoutPlan}
                disabled={aiLoading}
                variant="outline"
                className="text-xs h-9"
              >
                {aiLoading ? <Loader2 className="h-3.5 w-3.5 mr-1.5 animate-spin" /> : null}
                Generate AI Program
              </Button>
            </div>
          </CardContent>
        </Card>
      )}
    </div>
  );
}
