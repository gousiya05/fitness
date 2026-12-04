import React, { useState } from 'react';
import {
  ChevronRight,
  ChevronLeft,
  Sparkles,
  Target,
  Zap,
  Dumbbell,
  Activity,
  CheckCircle2,
  User,
  Ruler,
  Weight,
  Calendar,
  Apple
} from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from '@/components/ui/card';
import { useNavigate } from 'react-router-dom';
import { toast } from 'sonner';
import { UserProfile } from '@/types';

const steps = [
  { id: 'basics', title: 'Personal Details', icon: User },
  { id: 'metrics', title: 'Body Measurements', icon: Activity },
  { id: 'fitness', title: 'Fitness Goal', icon: Target },
  { id: 'diet', title: 'Dietary Habits', icon: Apple },
];

export default function Onboarding() {
  const navigate = useNavigate();
  const [currentStep, setCurrentStep] = useState(0);
  const [isGenerating, setIsGenerating] = useState(false);
  const [profile, setProfile] = useState<UserProfile>({
    age: 25,
    gender: 'male',
    height: 180,
    weight: 75,
    fitnessGoal: 'weight_loss',
    activityLevel: 'moderate',
    dietPreference: 'non-veg',
    allergies: '',
    workoutExperience: 'intermediate',
    goalWeight: 70,
    dailyWaterIntake: 3,
    stepsGoal: 10000,
  });

  const handleNext = () => {
    if (currentStep < steps.length - 1) {
      setCurrentStep(currentStep + 1);
    } else {
      handleComplete();
    }
  };

  const handlePrev = () => {
    if (currentStep > 0) {
      setCurrentStep(currentStep - 1);
    }
  };

  const handleComplete = async () => {
    setIsGenerating(true);
    try {
      const token = localStorage.getItem('token');
      const response = await fetch('/api/user/profile', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'Authorization': `Bearer ${token}`
        },
        body: JSON.stringify(profile),
      });

      if (!response.ok) throw new Error('Failed to synchronize profile');

      localStorage.setItem('userProfile', JSON.stringify(profile));
      localStorage.setItem('onboarded', 'true');

      toast.success('Onboarding complete! Welcome to FlexAI.');
      navigate('/dashboard');
    } catch (err: any) {
      toast.error(err.message || 'Onboarding failed');
    } finally {
      setIsGenerating(false);
    }
  };

  return (
    <div className="min-h-screen bg-[#F8FAFC] flex flex-col justify-center items-center p-4 antialiased text-slate-800">
      <div className="w-full max-w-xl space-y-6">
        {/* Steps Progress */}
        <div className="flex items-center justify-between px-2">
          {steps.map((s, idx) => {
            const Icon = s.icon;
            const isCompleted = idx < currentStep;
            const isCurrent = idx === currentStep;
            return (
              <div key={s.id} className="flex flex-col items-center flex-1">
                <div
                  className={`h-9 w-9 rounded-full flex items-center justify-center text-xs font-bold transition-all ${
                    isCurrent
                      ? 'bg-[#172554] text-white shadow-xs'
                      : isCompleted
                      ? 'bg-emerald-100 text-emerald-700'
                      : 'bg-slate-200 text-slate-500'
                  }`}
                >
                  {isCompleted ? <CheckCircle2 className="h-4 w-4" /> : <Icon className="h-4 w-4" />}
                </div>
                <span className="text-[11px] font-semibold text-slate-500 mt-1 hidden sm:block">
                  {s.title}
                </span>
              </div>
            );
          })}
        </div>

        {/* Wizard Form Card */}
        <Card className="border border-slate-200/90 shadow-sm bg-white">
          <CardHeader className="pb-4 border-b border-slate-100">
            <CardTitle className="text-lg font-bold text-[#172554]">
              {steps[currentStep].title}
            </CardTitle>
            <CardDescription className="text-xs text-slate-500">
              Step {currentStep + 1} of {steps.length} — customize your fitness profile
            </CardDescription>
          </CardHeader>

          <CardContent className="p-6">
            {/* Step 1: Basics */}
            {currentStep === 0 && (
              <div className="space-y-4">
                <div>
                  <label className="block text-xs font-semibold text-slate-700 uppercase tracking-wider mb-1.5">
                    Gender
                  </label>
                  <select
                    value={profile.gender}
                    onChange={(e) => setProfile({ ...profile, gender: e.target.value as any })}
                    className="h-10 w-full rounded-lg border border-slate-200 bg-white px-3 text-sm text-slate-800 focus:outline-none focus:ring-2 focus:ring-[#2563EB]"
                  >
                    <option value="male">Male</option>
                    <option value="female">Female</option>
                  </select>
                </div>

                <div>
                  <label className="block text-xs font-semibold text-slate-700 uppercase tracking-wider mb-1.5">
                    Age (Years)
                  </label>
                  <Input
                    type="number"
                    value={profile.age}
                    onChange={(e) => setProfile({ ...profile, age: Number(e.target.value) })}
                    placeholder="25"
                  />
                </div>
              </div>
            )}

            {/* Step 2: Metrics */}
            {currentStep === 1 && (
              <div className="space-y-4">
                <div>
                  <label className="block text-xs font-semibold text-slate-700 uppercase tracking-wider mb-1.5">
                    Height (cm)
                  </label>
                  <Input
                    type="number"
                    value={profile.height}
                    onChange={(e) => setProfile({ ...profile, height: Number(e.target.value) })}
                    placeholder="180"
                  />
                </div>

                <div>
                  <label className="block text-xs font-semibold text-slate-700 uppercase tracking-wider mb-1.5">
                    Current Weight (kg)
                  </label>
                  <Input
                    type="number"
                    value={profile.weight}
                    onChange={(e) => setProfile({ ...profile, weight: Number(e.target.value) })}
                    placeholder="75"
                  />
                </div>
              </div>
            )}

            {/* Step 3: Fitness Goal */}
            {currentStep === 2 && (
              <div className="space-y-4">
                <div>
                  <label className="block text-xs font-semibold text-slate-700 uppercase tracking-wider mb-2">
                    Primary Fitness Objective
                  </label>
                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                    {[
                      { id: 'weight_loss', label: 'Weight Loss' },
                      { id: 'muscle_gain', label: 'Muscle Gain' },
                      { id: 'maintenance', label: 'Maintenance' },
                    ].map((g) => (
                      <button
                        key={g.id}
                        type="button"
                        onClick={() => setProfile({ ...profile, fitnessGoal: g.id as any })}
                        className={`p-3 rounded-lg border text-xs font-bold transition-all text-center ${
                          profile.fitnessGoal === g.id
                            ? 'bg-[#172554] text-white border-[#172554]'
                            : 'bg-white text-slate-700 border-slate-200 hover:border-slate-300'
                        }`}
                      >
                        {g.label}
                      </button>
                    ))}
                  </div>
                </div>

                <div>
                  <label className="block text-xs font-semibold text-slate-700 uppercase tracking-wider mb-1.5">
                    Experience Level
                  </label>
                  <select
                    value={profile.workoutExperience}
                    onChange={(e) => setProfile({ ...profile, workoutExperience: e.target.value as any })}
                    className="h-10 w-full rounded-lg border border-slate-200 bg-white px-3 text-sm text-slate-800 focus:outline-none focus:ring-2 focus:ring-[#2563EB]"
                  >
                    <option value="beginner">Beginner</option>
                    <option value="intermediate">Intermediate</option>
                    <option value="advanced">Advanced</option>
                  </select>
                </div>
              </div>
            )}

            {/* Step 4: Diet */}
            {currentStep === 3 && (
              <div className="space-y-4">
                <div>
                  <label className="block text-xs font-semibold text-slate-700 uppercase tracking-wider mb-1.5">
                    Dietary Preference
                  </label>
                  <select
                    value={profile.dietPreference}
                    onChange={(e) => setProfile({ ...profile, dietPreference: e.target.value as any })}
                    className="h-10 w-full rounded-lg border border-slate-200 bg-white px-3 text-sm text-slate-800 focus:outline-none focus:ring-2 focus:ring-[#2563EB]"
                  >
                    <option value="non-veg">Non-Vegetarian</option>
                    <option value="vegetarian">Vegetarian</option>
                    <option value="vegan">Vegan</option>
                  </select>
                </div>

                <div>
                  <label className="block text-xs font-semibold text-slate-700 uppercase tracking-wider mb-1.5">
                    Food Allergies or Intolerances
                  </label>
                  <Input
                    value={profile.allergies || ''}
                    onChange={(e) => setProfile({ ...profile, allergies: e.target.value })}
                    placeholder="e.g. Peanuts, Dairy, Gluten (or None)"
                  />
                </div>
              </div>
            )}

            {/* Wizard Navigation Actions */}
            <div className="flex items-center justify-between pt-6 mt-6 border-t border-slate-100">
              <Button
                type="button"
                variant="outline"
                size="sm"
                onClick={handlePrev}
                disabled={currentStep === 0 || isGenerating}
                className="text-xs"
              >
                <ChevronLeft className="h-4 w-4 mr-1" />
                Previous
              </Button>

              <Button
                type="button"
                variant="default"
                size="sm"
                onClick={handleNext}
                disabled={isGenerating}
                className="text-xs font-semibold px-5"
              >
                {currentStep === steps.length - 1 ? (
                  isGenerating ? 'Configuring Profile...' : 'Complete Setup'
                ) : (
                  <>
                    Next Step
                    <ChevronRight className="h-4 w-4 ml-1" />
                  </>
                )}
              </Button>
            </div>
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
