import React, { useState } from 'react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import {
  LayoutDashboard,
  User,
  Calculator,
  Dumbbell,
  Apple,
  Camera,
  Activity,
  MessageSquare,
  TrendingUp,
  Settings,
  Bell,
  LogOut,
  Menu,
  X,
  ChevronDown,
  Sparkles,
  Flame,
  ExternalLink
} from 'lucide-react';
import { cn } from '@/lib/utils';
import { toast } from 'sonner';

interface LayoutProps {
  children: React.ReactNode;
}

const navItems = [
  { id: 'dashboard', label: 'Overview', icon: LayoutDashboard, path: '/dashboard' },
  { id: 'profile', label: 'My Profile', icon: User, path: '/profile' },
  { id: 'bmi', label: 'BMI & Metabolic', icon: Calculator, path: '/fitness' },
  { id: 'workout', label: 'Workout Planner', icon: Dumbbell, path: '/workouts' },
  { id: 'diet', label: 'Diet Planner', icon: Apple, path: '/diet' },
  { id: 'scanner', label: 'Food Scanner', icon: Camera, path: '/scanner' },
  { id: 'pose', label: 'Exercise Scanner', icon: Activity, path: '/pose' },
  { id: 'chat', label: 'AI Fitness Coach', icon: MessageSquare, path: '/chat' },
  { id: 'tracker', label: 'Progress Tracker', icon: TrendingUp, path: '/tracker' },
  { id: 'settings', label: 'Settings', icon: Settings, path: '/profile' },
];

export default function Layout({ children }: LayoutProps) {
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [userDropdownOpen, setUserDropdownOpen] = useState(false);
  const [notificationsOpen, setNotificationsOpen] = useState(false);
  const location = useLocation();
  const navigate = useNavigate();

  // Retrieve user info
  const storedUser = localStorage.getItem('user');
  const user = storedUser ? JSON.parse(storedUser) : null;
  const userName = user?.displayName || user?.firstName || (user?.email ? user.email.split('@')[0] : 'Fitness Pro');
  const userEmail = user?.email || 'user@flexai.com';

  const handleLogout = () => {
    localStorage.removeItem('user');
    localStorage.removeItem('token');
    window.dispatchEvent(new Event('auth-change'));
    navigate('/');
    toast.success("Successfully logged out");
  };

  const getPageTitle = () => {
    const path = location.pathname;
    if (path.startsWith('/dashboard')) return 'Dashboard Overview';
    if (path.startsWith('/profile')) return 'My Profile & Settings';
    if (path.startsWith('/fitness')) return 'BMI & Metabolic Calculator';
    if (path.startsWith('/workouts')) return 'Workout Planner';
    if (path.startsWith('/diet')) return 'Personalized Diet Planner';
    if (path.startsWith('/scanner')) return 'AI Food Scanner';
    if (path.startsWith('/pose')) return 'Exercise Scanner (Live Pose)';
    if (path.startsWith('/chat')) return 'AI Fitness Coach';
    if (path.startsWith('/tracker')) return 'Progress & Metabolic Tracker';
    if (path.startsWith('/ml')) return 'ML Algorithm Lab';
    return 'FlexAI Fitness Dashboard';
  };

  const isNavActive = (item: typeof navItems[0]) => {
    if (item.id === 'settings' && location.pathname === '/profile') return false;
    return location.pathname === item.path;
  };

  return (
    <div className="min-h-screen bg-[#F8FAFC] flex flex-col md:flex-row text-slate-800 font-sans antialiased selection:bg-[#2563EB]/15 selection:text-[#172554]">
      {/* ─────────────────────────────────────────────────────────────
          SIDEBAR NAVIGATION (Desktop)
         ───────────────────────────────────────────────────────────── */}
      <aside className="hidden md:flex flex-col w-64 border-r border-slate-200/80 bg-white min-h-screen sticky top-0 z-30 shrink-0">
        {/* Brand Header */}
        <div className="h-16 flex items-center px-6 border-b border-slate-100">
          <Link to="/dashboard" className="flex items-center gap-3 group">
            <div className="h-9 w-9 rounded-lg bg-[#172554] flex items-center justify-center text-white shadow-xs group-hover:bg-[#1e3a8a] transition-colors">
              <span className="font-extrabold text-base tracking-tight text-[#14B8A6]">F</span>
              <span className="font-extrabold text-base tracking-tight text-white">X</span>
            </div>
            <div className="flex flex-col">
              <div className="flex items-center gap-1.5">
                <span className="font-bold text-lg text-[#172554] tracking-tight leading-none">FlexAI</span>
                <span className="text-[10px] uppercase font-bold tracking-wider px-1.5 py-0.5 rounded-full bg-blue-50 text-[#2563EB] border border-blue-100/60 leading-none">PRO</span>
              </div>
              <span className="text-[11px] text-slate-500 font-medium leading-tight">Intelligent Fitness</span>
            </div>
          </Link>
        </div>

        {/* Navigation Links */}
        <div className="flex-1 px-3 py-4 space-y-1 overflow-y-auto">
          <div className="px-3 pb-2 text-[11px] font-semibold tracking-wider uppercase text-slate-400">
            Platform Menu
          </div>
          {navItems.map((item, idx) => {
            const Icon = item.icon;
            const active = isNavActive(item);
            return (
              <Link
                key={item.id + idx}
                to={item.path}
                className={cn(
                  "flex items-center gap-3 px-3.5 py-2.5 rounded-lg text-sm font-medium transition-colors duration-150",
                  active
                    ? "bg-[#172554] text-white shadow-xs font-semibold"
                    : "text-slate-600 hover:text-slate-900 hover:bg-slate-50"
                )}
              >
                <Icon className={cn("h-4 w-4 shrink-0", active ? "text-[#14B8A6]" : "text-slate-400")} />
                <span className="truncate">{item.label}</span>
              </Link>
            );
          })}

          <div className="pt-4 px-3 pb-2 text-[11px] font-semibold tracking-wider uppercase text-slate-400">
            Advanced ML
          </div>
          <Link
            to="/ml"
            className={cn(
              "flex items-center gap-3 px-3.5 py-2.5 rounded-lg text-sm font-medium transition-colors duration-150",
              location.pathname === '/ml'
                ? "bg-[#172554] text-white shadow-xs font-semibold"
                : "text-slate-600 hover:text-slate-900 hover:bg-slate-50"
            )}
          >
            <Sparkles className={cn("h-4 w-4 shrink-0", location.pathname === '/ml' ? "text-[#14B8A6]" : "text-teal-600")} />
            <span className="truncate">ML Model Lab</span>
          </Link>
        </div>

        {/* User Card Bottom Sidebar */}
        <div className="p-3 border-t border-slate-100 bg-slate-50/50">
          <div className="flex items-center justify-between p-2 rounded-lg hover:bg-slate-100 transition-colors">
            <Link to="/profile" className="flex items-center gap-3 min-w-0 flex-1">
              <div className="h-8 w-8 rounded-full bg-[#172554] text-white font-semibold text-xs flex items-center justify-center shrink-0 border border-slate-200">
                {userName.charAt(0).toUpperCase()}
              </div>
              <div className="min-w-0 flex-1">
                <p className="text-xs font-semibold text-slate-900 truncate leading-none mb-1">{userName}</p>
                <p className="text-[11px] text-slate-500 truncate leading-none">{userEmail}</p>
              </div>
            </Link>
            <button
              onClick={handleLogout}
              title="Log Out"
              className="p-1.5 text-slate-400 hover:text-red-600 hover:bg-white rounded-md transition-colors"
            >
              <LogOut className="h-4 w-4" />
            </button>
          </div>
        </div>
      </aside>

      {/* ─────────────────────────────────────────────────────────────
          MAIN CONTENT AREA & TOPBAR
         ───────────────────────────────────────────────────────────── */}
      <div className="flex-1 flex flex-col min-w-0 overflow-x-hidden">
        {/* Top Navigation Bar */}
        <header className="h-16 bg-white border-b border-slate-200/80 px-4 md:px-8 flex items-center justify-between sticky top-0 z-20">
          {/* Left: Mobile Toggle & Page Title */}
          <div className="flex items-center gap-4">
            <button
              onClick={() => setMobileMenuOpen(!mobileMenuOpen)}
              className="md:hidden p-2 rounded-lg text-slate-600 hover:text-slate-900 hover:bg-slate-100"
              aria-label="Toggle Navigation"
            >
              {mobileMenuOpen ? <X className="h-5 w-5" /> : <Menu className="h-5 w-5" />}
            </button>

            {/* Mobile Logo Branding */}
            <div className="flex items-center gap-2 md:hidden">
              <div className="h-7 w-7 rounded-md bg-[#172554] flex items-center justify-center text-white text-xs font-black">
                <span className="text-[#14B8A6]">F</span>X
              </div>
              <span className="font-bold text-slate-900 tracking-tight text-base">FlexAI</span>
            </div>

            {/* Desktop Page Title */}
            <div className="hidden md:block">
              <h1 className="text-lg font-semibold text-[#172554] tracking-tight">{getPageTitle()}</h1>
            </div>
          </div>

          {/* Right: Actions, Notifications, Profile Menu */}
          <div className="flex items-center gap-2 md:gap-3">
            {/* Quick action button */}
            <Link
              to="/scanner"
              className="hidden sm:inline-flex items-center gap-2 px-3 py-1.5 text-xs font-medium rounded-lg bg-slate-100 text-slate-700 hover:bg-slate-200 hover:text-slate-900 transition-colors"
            >
              <Camera className="h-3.5 w-3.5 text-teal-600" />
              <span>Quick Scan</span>
            </Link>

            {/* Notifications Dropdown */}
            <div className="relative">
              <button
                onClick={() => setNotificationsOpen(!notificationsOpen)}
                className="relative p-2 rounded-lg text-slate-500 hover:text-slate-800 hover:bg-slate-100 transition-colors"
                title="Notifications"
              >
                <Bell className="h-5 w-5" />
                <span className="absolute top-1.5 right-1.5 h-2 w-2 rounded-full bg-[#14B8A6] ring-2 ring-white" />
              </button>

              {notificationsOpen && (
                <div className="absolute right-0 mt-2 w-80 bg-white rounded-xl shadow-lg border border-slate-200 py-3 z-50">
                  <div className="px-4 pb-2 border-b border-slate-100 flex items-center justify-between">
                    <span className="font-semibold text-xs uppercase tracking-wider text-slate-500">Notifications</span>
                    <span className="text-[11px] text-[#2563EB] font-medium cursor-pointer">Mark read</span>
                  </div>
                  <div className="divide-y divide-slate-100 text-xs">
                    <div className="p-3 hover:bg-slate-50">
                      <p className="font-semibold text-slate-800">Target Reached 🎉</p>
                      <p className="text-slate-500 text-[11px] mt-0.5">Hydration and daily step targets achieved today.</p>
                    </div>
                    <div className="p-3 hover:bg-slate-50">
                      <p className="font-semibold text-slate-800">AI Workout Ready</p>
                      <p className="text-slate-500 text-[11px] mt-0.5">Your personalized weekly regimen has been updated.</p>
                    </div>
                  </div>
                </div>
              )}
            </div>

            {/* Profile Dropdown */}
            <div className="relative">
              <button
                onClick={() => setUserDropdownOpen(!userDropdownOpen)}
                className="flex items-center gap-2 p-1.5 rounded-lg hover:bg-slate-100 transition-colors"
              >
                <div className="h-8 w-8 rounded-full bg-[#172554] text-white font-semibold text-xs flex items-center justify-center">
                  {userName.charAt(0).toUpperCase()}
                </div>
                <div className="hidden lg:block text-left">
                  <span className="text-xs font-semibold text-slate-900 block leading-tight">{userName}</span>
                  <span className="text-[10px] text-slate-400 font-medium block leading-tight">Member</span>
                </div>
                <ChevronDown className="h-3.5 w-3.5 text-slate-400 hidden lg:block" />
              </button>

              {userDropdownOpen && (
                <div className="absolute right-0 mt-2 w-56 bg-white rounded-xl shadow-lg border border-slate-200 py-2 z-50 text-xs">
                  <div className="px-3.5 py-2 border-b border-slate-100">
                    <p className="font-semibold text-slate-900">{userName}</p>
                    <p className="text-slate-500 truncate">{userEmail}</p>
                  </div>
                  <Link
                    to="/profile"
                    onClick={() => setUserDropdownOpen(false)}
                    className="flex items-center gap-2.5 px-3.5 py-2 hover:bg-slate-50 text-slate-700 font-medium"
                  >
                    <User className="h-4 w-4 text-slate-400" />
                    My Profile
                  </Link>
                  <Link
                    to="/tracker"
                    onClick={() => setUserDropdownOpen(false)}
                    className="flex items-center gap-2.5 px-3.5 py-2 hover:bg-slate-50 text-slate-700 font-medium"
                  >
                    <TrendingUp className="h-4 w-4 text-slate-400" />
                    Progress & Stats
                  </Link>
                  <Link
                    to="/chat"
                    onClick={() => setUserDropdownOpen(false)}
                    className="flex items-center gap-2.5 px-3.5 py-2 hover:bg-slate-50 text-slate-700 font-medium"
                  >
                    <MessageSquare className="h-4 w-4 text-slate-400" />
                    AI Coach Chat
                  </Link>
                  <div className="border-t border-slate-100 my-1" />
                  <button
                    onClick={handleLogout}
                    className="w-full flex items-center gap-2.5 px-3.5 py-2 hover:bg-red-50 text-red-600 font-medium text-left"
                  >
                    <LogOut className="h-4 w-4 text-red-500" />
                    Log Out
                  </button>
                </div>
              )}
            </div>
          </div>
        </header>

        {/* ─────────────────────────────────────────────────────────────
            MOBILE NAVIGATION OVERLAY
           ───────────────────────────────────────────────────────────── */}
        {mobileMenuOpen && (
          <div className="md:hidden bg-white border-b border-slate-200 px-4 py-3 space-y-1 shadow-lg z-30">
            {navItems.map((item, idx) => {
              const Icon = item.icon;
              const active = isNavActive(item);
              return (
                <Link
                  key={item.id + idx}
                  to={item.path}
                  onClick={() => setMobileMenuOpen(false)}
                  className={cn(
                    "flex items-center gap-3 px-3 py-2 rounded-lg text-sm font-medium transition-colors",
                    active ? "bg-[#172554] text-white" : "text-slate-600 hover:bg-slate-50"
                  )}
                >
                  <Icon className={cn("h-4 w-4", active ? "text-[#14B8A6]" : "text-slate-400")} />
                  <span>{item.label}</span>
                </Link>
              );
            })}
            <div className="pt-2 border-t border-slate-100">
              <button
                onClick={handleLogout}
                className="w-full flex items-center gap-3 px-3 py-2 rounded-lg text-sm font-medium text-red-600 hover:bg-red-50"
              >
                <LogOut className="h-4 w-4 text-red-500" />
                <span>Log Out</span>
              </button>
            </div>
          </div>
        )}

        {/* ─────────────────────────────────────────────────────────────
            MAIN OUTLET / CHILDREN
           ───────────────────────────────────────────────────────────── */}
        <main className="flex-1 p-4 md:p-8 max-w-7xl w-full mx-auto">
          {children}
        </main>
      </div>
    </div>
  );
}
