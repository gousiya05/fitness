import React, { useState, useRef, useEffect } from 'react';
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { ScrollArea } from '@/components/ui/scroll-area';
import {
  Send,
  Sparkles,
  Loader2,
  Dumbbell,
  Apple,
  Info,
  Bot,
  User,
  Activity,
  Flame,
  CheckCircle2
} from 'lucide-react';
import { generateContent } from '@/services/geminiService';
import { cn } from '@/lib/utils';
import { Badge } from '@/components/ui/badge';

interface Message {
  role: 'user' | 'assistant';
  content: string;
  type?: 'text' | 'workout' | 'nutrition';
  timestamp?: string;
  toolsUsed?: string[];
  reasoningSteps?: string[];
}

export default function Chatbot() {
  const [messages, setMessages] = useState<Message[]>([
    {
      role: 'assistant',
      content: "Hello! I am your FlexAI Fitness Coach. I can help you design workouts, evaluate your macro targets, suggest meal timing, or optimize recovery protocols. What's on your mind today?",
      type: 'text',
      timestamp: 'Just now'
    }
  ]);
  const [input, setInput] = useState('');
  const [loading, setLoading] = useState(false);
  const scrollRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (scrollRef.current) {
      scrollRef.current.scrollTop = scrollRef.current.scrollHeight;
    }
  }, [messages, loading]);

  const handleSend = async (messageText?: string) => {
    const textToSend = messageText || input;
    if (!textToSend.trim() || loading) return;

    const currentTime = new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
    const userMessage: Message = { role: 'user', content: textToSend, timestamp: currentTime };
    setMessages(prev => [...prev, userMessage]);
    setInput('');
    setLoading(true);

    try {
      // 1. Try the Python Intelligent AI Agent (/api/ml/agent/advise) first
      const storedProfile = localStorage.getItem('userProfile');
      const p = storedProfile ? JSON.parse(storedProfile) : {};
      const agentRes = await fetch('/api/ml/agent/advise', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          query: textToSend,
          age: Number(p.age) || 25,
          gender: p.gender === 'female' ? 'Female' : 'Male',
          weight: Number(p.weight) || 75,
          height: Number(p.height) || 180,
          fitness_goal: p.fitnessGoal || 'maintenance',
          experience_level: p.workoutExperience || 'intermediate',
        }),
      });

      if (agentRes.ok) {
        const agentData = await agentRes.json();
        setMessages(prev => [
          ...prev,
          {
            role: 'assistant',
            content: agentData.content,
            type: agentData.type || 'text',
            timestamp: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
            toolsUsed: agentData.tools_used,
            reasoningSteps: agentData.reasoning_steps,
          }
        ]);
        return;
      }

      // 2. Fallback to Gemini AI Coach if Python Agent backend is unavailable
      const prompt = `User asks: ${textToSend}. Provide a helpful, clean, professional, and scientifically sound fitness/nutrition response. Keep formatting clean with bullet points where appropriate. Return your response strictly as a JSON object with two fields: "content" (the response text) and "type" (one of "text", "workout", "nutrition").`;
      const systemInstruction = "You are FlexAI, a world-class AI Fitness & Performance Coach. You speak professionally, clearly, and concisely.";

      const response = await generateContent(prompt, systemInstruction);
      setMessages(prev => [
        ...prev,
        {
          role: 'assistant',
          content: response.content,
          type: response.type,
          timestamp: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })
        }
      ]);
    } catch (error: any) {
      setMessages(prev => [
        ...prev,
        {
          role: 'assistant',
          content: "I am having difficulty communicating with the neural service right now. Please ensure your Gemini API configuration is active.",
          type: 'text',
          timestamp: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })
        }
      ]);
    } finally {
      setLoading(false);
    }
  };

  const suggestions = [
    { label: "High protein meal ideas", query: "Can you give me 3 high protein meal ideas with calories & macros?", icon: Apple },
    { label: "Optimal rest between sets", query: "What is the optimal rest time between heavy compound sets versus hypertrophy sets?", icon: Dumbbell },
    { label: "How to calculate BMR & TDEE?", query: "How are BMR and TDEE calculated, and how do they determine my surplus or deficit?", icon: Activity },
    { label: "Post-workout recovery protocol", query: "What should I eat and do within the first 2 hours after an intense lifting session?", icon: Flame },
  ];

  return (
    <div className="max-w-4xl mx-auto space-y-4 pb-12">
      {/* Header card */}
      <Card className="border border-slate-200/80 shadow-xs">
        <CardHeader className="py-4 px-6 border-b border-slate-100 flex flex-row items-center justify-between">
          <div className="flex items-center gap-3">
            <div className="h-10 w-10 rounded-xl bg-[#172554] text-white flex items-center justify-center shadow-xs">
              <Bot className="h-5 w-5 text-[#14B8A6]" />
            </div>
            <div>
              <CardTitle className="text-base font-bold text-[#172554] flex items-center gap-2">
                FlexAI Fitness Coach
                <Badge variant="accent" className="text-[10px] py-0 px-2">Online</Badge>
              </CardTitle>
              <CardDescription className="text-xs text-slate-500">
                AI sports science & nutrition consultation
              </CardDescription>
            </div>
          </div>
          <span className="text-[11px] text-slate-400 hidden sm:inline">Powered by Gemini AI</span>
        </CardHeader>

        {/* Message Thread Area */}
        <div className="h-[480px] p-6 overflow-y-auto space-y-4 bg-slate-50/40" ref={scrollRef}>
          {messages.map((msg, index) => (
            <div
              key={index}
              className={cn(
                "flex items-start gap-3 text-sm",
                msg.role === 'user' ? "flex-row-reverse" : "flex-row"
              )}
            >
              {/* Avatar */}
              <div
                className={cn(
                  "h-8 w-8 rounded-full flex items-center justify-center shrink-0 text-xs font-bold",
                  msg.role === 'user'
                    ? "bg-[#2563EB] text-white"
                    : "bg-[#172554] text-[#14B8A6]"
                )}
              >
                {msg.role === 'user' ? <User className="h-4 w-4" /> : <Bot className="h-4 w-4" />}
              </div>

              {/* Message Bubble */}
              <div
                className={cn(
                  "max-w-[80%] rounded-2xl px-4 py-3 shadow-xs space-y-1.5",
                  msg.role === 'user'
                    ? "bg-[#2563EB] text-white rounded-tr-xs"
                    : "bg-white text-slate-800 border border-slate-200/80 rounded-tl-xs"
                )}
              >
                <div className="flex items-center justify-between gap-4 text-[10px]">
                  <span className={cn("font-semibold", msg.role === 'user' ? "text-blue-100" : "text-slate-500")}>
                    {msg.role === 'user' ? 'You' : 'FlexAI Coach'}
                  </span>
                  <span className={cn(msg.role === 'user' ? "text-blue-200" : "text-slate-400")}>
                    {msg.timestamp}
                  </span>
                </div>
                <div className="text-xs sm:text-sm whitespace-pre-wrap leading-relaxed">
                  {msg.content}
                </div>
                {msg.toolsUsed && msg.toolsUsed.length > 0 && (
                  <div className="pt-2 border-t border-slate-100 space-y-1.5">
                    <div className="flex flex-wrap gap-1">
                      {msg.toolsUsed.map((tool) => (
                        <Badge key={tool} variant="outline" className="text-[10px] py-0 px-1.5 bg-slate-50 text-slate-600">
                          {tool}
                        </Badge>
                      ))}
                    </div>
                    {msg.reasoningSteps && msg.reasoningSteps.length > 0 && (
                      <details className="text-[11px] text-slate-500">
                        <summary className="cursor-pointer font-medium text-[#2563EB] hover:underline">
                          Agent Reasoning Trace ({msg.reasoningSteps.length} steps)
                        </summary>
                        <ul className="mt-1 space-y-0.5 list-disc pl-4">
                          {msg.reasoningSteps.map((step, i) => (
                            <li key={i}>{step}</li>
                          ))}
                        </ul>
                      </details>
                    )}
                  </div>
                )}
              </div>
            </div>
          ))}

          {/* Loading Indicator */}
          {loading && (
            <div className="flex items-start gap-3">
              <div className="h-8 w-8 rounded-full bg-[#172554] text-[#14B8A6] flex items-center justify-center shrink-0">
                <Bot className="h-4 w-4" />
              </div>
              <div className="bg-white border border-slate-200 rounded-2xl rounded-tl-xs px-4 py-3 shadow-xs flex items-center gap-2 text-xs text-slate-500">
                <Loader2 className="h-3.5 w-3.5 animate-spin text-[#2563EB]" />
                <span>Coach is thinking...</span>
              </div>
            </div>
          )}
        </div>

        {/* Suggested Questions Pills */}
        <div className="p-3 bg-white border-t border-slate-100">
          <div className="flex items-center gap-2 overflow-x-auto pb-1 scrollbar-none">
            <span className="text-[11px] font-semibold text-slate-400 uppercase tracking-wider shrink-0 pl-1">
              Suggested:
            </span>
            {suggestions.map((s, idx) => {
              const Icon = s.icon;
              return (
                <button
                  key={idx}
                  type="button"
                  onClick={() => handleSend(s.query)}
                  disabled={loading}
                  className="flex items-center gap-1.5 px-3 py-1.5 rounded-full bg-slate-100 hover:bg-slate-200 text-slate-700 text-xs font-medium shrink-0 transition-colors cursor-pointer"
                >
                  <Icon className="h-3 w-3 text-slate-500" />
                  <span>{s.label}</span>
                </button>
              );
            })}
          </div>
        </div>

        {/* Chat Input Bar */}
        <div className="p-4 bg-white border-t border-slate-200/80">
          <form
            onSubmit={(e) => {
              e.preventDefault();
              handleSend();
            }}
            className="flex items-center gap-3"
          >
            <Input
              value={input}
              onChange={(e) => setInput(e.target.value)}
              placeholder="Ask anything about training, diet, or recovery..."
              disabled={loading}
              className="flex-1 text-sm bg-slate-50/50"
            />
            <Button
              type="submit"
              disabled={loading || !input.trim()}
              variant="default"
              size="default"
              className="px-5 font-semibold shrink-0"
            >
              <Send className="h-4 w-4 mr-1.5" />
              Send
            </Button>
          </form>
        </div>
      </Card>
    </div>
  );
}
