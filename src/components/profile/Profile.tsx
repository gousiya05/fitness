import React, { useState, useEffect } from 'react';
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Badge } from '@/components/ui/badge';
import {
  User,
  Mail,
  Settings,
  Bell,
  Shield,
  LogOut,
  Loader2,
  CheckCircle2,
  Save,
  Scale,
  Ruler,
  Target
} from 'lucide-react';
import { toast } from 'sonner';

export default function Profile({ user: initialUser }: { user: any }) {
  const [loading, setLoading] = useState(false);
  const [fetching, setFetching] = useState(true);
  const [formData, setFormData] = useState({
    firstName: '',
    lastName: '',
    age: '',
    gender: 'Male',
    weight: '',
    height: '',
    fitnessGoal: 'maintenance',
    activityLevel: 'moderate',
    dietPreference: 'non-veg',
    allergies: ''
  });

  const storedUser = localStorage.getItem('user');
  const user = storedUser ? JSON.parse(storedUser) : initialUser;
  const userEmail = user?.email || 'athlete@flexai.com';

  useEffect(() => {
    const fetchProfile = async () => {
      try {
        const token = localStorage.getItem('token');
        if (!token) return;
        const res = await fetch('/api/user/profile', {
          headers: { 'Authorization': `Bearer ${token}` }
        });
        if (res.ok) {
          const data = await res.json();
          setFormData({
            firstName: data.firstName || user?.displayName?.split(' ')[0] || '',
            lastName: data.lastName || user?.displayName?.split(' ')[1] || '',
            age: data.age ? String(data.age) : '25',
            gender: data.gender ? (data.gender.toLowerCase().includes('fem') ? 'Female' : 'Male') : 'Male',
            weight: data.weight ? String(data.weight) : '75',
            height: data.height ? String(data.height) : '180',
            fitnessGoal: data.fitnessGoal || 'maintenance',
            activityLevel: data.activityLevel || 'moderate',
            dietPreference: data.dietPreference || 'non-veg',
            allergies: data.allergies || ''
          });
        }
      } catch (err) {
        console.error("Failed to load profile", err);
      } finally {
        setFetching(false);
      }
    };
    fetchProfile();
  }, []);

  const handleChange = (e: React.ChangeEvent<HTMLInputElement | HTMLSelectElement>) => {
    setFormData({ ...formData, [e.target.name]: e.target.value });
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);
    try {
      const token = localStorage.getItem('token');
      const res = await fetch('/api/user/profile', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'Authorization': `Bearer ${token}`
        },
        body: JSON.stringify({
          ...formData,
          age: Number(formData.age),
          weight: Number(formData.weight),
          height: Number(formData.height)
        })
      });
      if (!res.ok) throw new Error("Failed to update profile");
      toast.success("Profile Updated Successfully", { description: "Your biometric values have been synced." });

      // Update local storage so dashboard & other pages pick it up instantly
      const currentProfile = {
        age: Number(formData.age),
        gender: formData.gender.toLowerCase(),
        weight: Number(formData.weight),
        height: Number(formData.height),
        fitnessGoal: formData.fitnessGoal,
        activityLevel: formData.activityLevel,
        dietPreference: formData.dietPreference,
        allergies: formData.allergies
      };
      localStorage.setItem('userProfile', JSON.stringify(currentProfile));

      // Update stored user display name if changed
      const updatedUser = {
        ...user,
        displayName: `${formData.firstName} ${formData.lastName}`.trim() || user?.displayName
      };
      localStorage.setItem('user', JSON.stringify(updatedUser));
      window.dispatchEvent(new Event('auth-change'));
    } catch (err: any) {
      toast.error(err.message || "Failed to update profile");
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="max-w-4xl mx-auto space-y-6 pb-12">
      {/* Profile Overview Card */}
      <Card className="border border-slate-200/80 shadow-xs">
        <CardContent className="p-6 flex flex-col sm:flex-row sm:items-center justify-between gap-6">
          <div className="flex items-center gap-4">
            <div className="h-16 w-16 rounded-full bg-[#172554] text-white font-bold text-2xl flex items-center justify-center shrink-0 border-2 border-slate-200">
              {(formData.firstName || userEmail).charAt(0).toUpperCase()}
            </div>
            <div>
              <div className="flex items-center gap-2">
                <h2 className="text-xl font-bold text-[#172554]">
                  {formData.firstName ? `${formData.firstName} ${formData.lastName}` : 'Athlete Account'}
                </h2>
                <Badge variant="primary" className="text-xs">Active Member</Badge>
              </div>
              <p className="text-xs text-slate-500 mt-0.5">{userEmail}</p>
              <div className="flex items-center gap-3 mt-2 text-xs text-slate-500">
                <span>Weight: <strong className="text-slate-800">{formData.weight || 75} kg</strong></span>
                <span>Height: <strong className="text-slate-800">{formData.height || 180} cm</strong></span>
              </div>
            </div>
          </div>
        </CardContent>
      </Card>

      {/* Profile & Biometric Settings Form */}
      <Card className="border border-slate-200/80 shadow-xs">
        <CardHeader className="border-b border-slate-100 pb-4">
          <CardTitle className="text-base font-bold text-[#172554] flex items-center gap-2">
            <Settings className="h-4 w-4 text-[#2563EB]" />
            Personal & Biometric Settings
          </CardTitle>
          <CardDescription className="text-xs text-slate-500">
            Keep your physiological metrics up to date for accurate ML calorie expenditure and diet estimations.
          </CardDescription>
        </CardHeader>
        <CardContent className="p-6">
          <form onSubmit={handleSubmit} className="space-y-6">
            {/* Identity */}
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label className="block text-xs font-semibold text-slate-700 uppercase tracking-wider mb-1.5">
                  First Name
                </label>
                <Input
                  name="firstName"
                  value={formData.firstName}
                  onChange={handleChange}
                  placeholder="John"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700 uppercase tracking-wider mb-1.5">
                  Last Name
                </label>
                <Input
                  name="lastName"
                  value={formData.lastName}
                  onChange={handleChange}
                  placeholder="Doe"
                />
              </div>
            </div>

            {/* Metrics */}
            <div className="grid grid-cols-1 sm:grid-cols-4 gap-4">
              <div>
                <label className="block text-xs font-semibold text-slate-700 uppercase tracking-wider mb-1.5">
                  Gender
                </label>
                <select
                  name="gender"
                  value={formData.gender}
                  onChange={handleChange}
                  className="h-10 w-full rounded-lg border border-slate-200 bg-white px-3 text-sm text-slate-800 focus:outline-none focus:ring-2 focus:ring-[#2563EB]"
                >
                  <option value="Male">Male</option>
                  <option value="Female">Female</option>
                </select>
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700 uppercase tracking-wider mb-1.5">
                  Age (Years)
                </label>
                <Input
                  name="age"
                  type="number"
                  value={formData.age}
                  onChange={handleChange}
                  placeholder="25"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700 uppercase tracking-wider mb-1.5">
                  Height (cm)
                </label>
                <Input
                  name="height"
                  type="number"
                  value={formData.height}
                  onChange={handleChange}
                  placeholder="180"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700 uppercase tracking-wider mb-1.5">
                  Weight (kg)
                </label>
                <Input
                  name="weight"
                  type="number"
                  value={formData.weight}
                  onChange={handleChange}
                  placeholder="75"
                />
              </div>
            </div>

            {/* Goals & Preferences */}
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
              <div>
                <label className="block text-xs font-semibold text-slate-700 uppercase tracking-wider mb-1.5">
                  Fitness Objective
                </label>
                <select
                  name="fitnessGoal"
                  value={formData.fitnessGoal}
                  onChange={handleChange}
                  className="h-10 w-full rounded-lg border border-slate-200 bg-white px-3 text-sm text-slate-800 focus:outline-none focus:ring-2 focus:ring-[#2563EB]"
                >
                  <option value="weight_loss">Fat Loss</option>
                  <option value="muscle_gain">Muscle Building / Hypertrophy</option>
                  <option value="maintenance">Maintenance & Performance</option>
                </select>
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700 uppercase tracking-wider mb-1.5">
                  Activity Level
                </label>
                <select
                  name="activityLevel"
                  value={formData.activityLevel}
                  onChange={handleChange}
                  className="h-10 w-full rounded-lg border border-slate-200 bg-white px-3 text-sm text-slate-800 focus:outline-none focus:ring-2 focus:ring-[#2563EB]"
                >
                  <option value="sedentary">Sedentary (Desk Job)</option>
                  <option value="light">Light (1-2 days/week)</option>
                  <option value="moderate">Moderate (3-5 days/week)</option>
                  <option value="active">Active (6-7 days/week)</option>
                  <option value="very_active">Very Active (Athlete)</option>
                </select>
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700 uppercase tracking-wider mb-1.5">
                  Dietary Style
                </label>
                <select
                  name="dietPreference"
                  value={formData.dietPreference}
                  onChange={handleChange}
                  className="h-10 w-full rounded-lg border border-slate-200 bg-white px-3 text-sm text-slate-800 focus:outline-none focus:ring-2 focus:ring-[#2563EB]"
                >
                  <option value="non-veg">Non-Vegetarian</option>
                  <option value="vegetarian">Vegetarian</option>
                  <option value="vegan">Vegan</option>
                </select>
              </div>
            </div>

            <div className="flex justify-end pt-2">
              <Button
                type="submit"
                disabled={loading}
                variant="default"
                size="default"
                className="font-semibold text-xs px-6"
              >
                {loading ? (
                  <>
                    <Loader2 className="h-4 w-4 mr-2 animate-spin" />
                    Saving Changes...
                  </>
                ) : (
                  <>
                    <Save className="h-4 w-4 mr-2" />
                    Save Profile
                  </>
                )}
              </Button>
            </div>
          </form>
        </CardContent>
      </Card>
    </div>
  );
}
