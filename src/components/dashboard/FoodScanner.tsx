import React, { useState, useRef, useEffect } from 'react';
import {
  Camera,
  Upload,
  Loader2,
  Apple,
  Zap,
  AlertCircle,
  CheckCircle2,
  X,
  History,
  TrendingUp,
  Scan,
  CameraOff,
  KeyRound,
  Sparkles,
  Info
} from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from '@/components/ui/card';
import { toast } from 'sonner';
import { Badge } from '@/components/ui/badge';
import { cn } from '@/lib/utils';

interface FoodScanResult {
  foodItems: Array<{
    name: string;
    calories: number;
    protein: string;
    carbs: string;
    fat: string;
    fiber: string;
    sugar: string;
    portion: string;
  }>;
  totalCalories: number;
  recommendation: string;
  isHealthy: boolean;
  disclaimer?: string;
  confidence?: string;
}

export default function FoodScanner() {
  const [image, setImage] = useState<string | null>(null);
  const [isScanning, setIsScanning] = useState(false);
  const [result, setResult] = useState<FoodScanResult | null>(null);
  const [isLive, setIsLive] = useState(false);
  const [stream, setStream] = useState<MediaStream | null>(null);
  const [geminiRequired, setGeminiRequired] = useState<boolean | null>(null);
  const [scanHistory, setScanHistory] = useState<Array<{ name: string; calories: number; date: string }>>([]);

  const videoRef = useRef<HTMLVideoElement>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    // Load food scan history
    const history = localStorage.getItem('foodScanHistory');
    if (history) {
      try {
        setScanHistory(JSON.parse(history));
      } catch (e) {
        console.error(e);
      }
    }
  }, []);

  useEffect(() => {
    if (isLive) {
      startCamera();
    } else {
      stopCamera();
    }
    return () => stopCamera();
  }, [isLive]);

  const startCamera = async () => {
    try {
      const mediaStream = await navigator.mediaDevices.getUserMedia({
        video: { facingMode: 'environment' },
        audio: false
      });
      setStream(mediaStream);
      if (videoRef.current) {
        videoRef.current.srcObject = mediaStream;
      }
    } catch (err) {
      toast.error("Failed to access camera. Please allow camera permissions.");
      setIsLive(false);
    }
  };

  const stopCamera = () => {
    if (stream) {
      stream.getTracks().forEach(track => track.stop());
      setStream(null);
    }
  };

  const captureFrame = () => {
    if (videoRef.current && canvasRef.current) {
      const video = videoRef.current;
      const canvas = canvasRef.current;
      canvas.width = video.videoWidth;
      canvas.height = video.videoHeight;
      const ctx = canvas.getContext('2d');
      if (ctx) {
        ctx.drawImage(video, 0, 0, canvas.width, canvas.height);
        const dataUrl = canvas.toDataURL('image/jpeg');
        setImage(dataUrl);
        setIsLive(false);
        analyzeImage(dataUrl);
      }
    }
  };

  const handleFileUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (file) {
      const reader = new FileReader();
      reader.onloadend = () => {
        const dataUrl = reader.result as string;
        setImage(dataUrl);
        analyzeImage(dataUrl);
      };
      reader.readAsDataURL(file);
    }
  };

  const analyzeImage = async (base64Image: string) => {
    setIsScanning(true);
    setResult(null);
    try {
      const res = await fetch(base64Image);
      const blob = await res.blob();
      const formData = new FormData();
      formData.append('image', blob, 'food.jpg');

      const token = localStorage.getItem('token');
      const response = await fetch('/api/food/scan', {
        method: 'POST',
        headers: {
          'Authorization': `Bearer ${token}`
        },
        body: formData
      });

      const data = await response.json();

      if (response.status === 503 && data.gemini_required) {
        setGeminiRequired(true);
        toast.error("Gemini API key required for live food recognition");
        return;
      }

      if (!response.ok) throw new Error(data.error || "Analysis failed");

      setGeminiRequired(false);
      setResult(data);

      // Save to food scan history
      const itemName = data.foodItems?.[0]?.name || 'Scanned Meal';
      const newEntry = {
        name: itemName,
        calories: data.totalCalories || 0,
        date: new Date().toLocaleDateString('en-US', { month: 'short', day: 'numeric', hour: '2-digit', minute: '2-digit' })
      };
      const updatedHistory = [newEntry, ...scanHistory].slice(0, 10);
      setScanHistory(updatedHistory);
      localStorage.setItem('foodScanHistory', JSON.stringify(updatedHistory));

      toast.success("Food items detected successfully!");
    } catch (err: any) {
      console.error(err);
      toast.error(err.message || "Failed to scan food item.");
    } finally {
      setIsScanning(false);
    }
  };

  return (
    <div className="space-y-6 pb-12">
      {/* Page Header */}
      <Card className="border border-slate-200/80 shadow-xs">
        <CardHeader className="pb-4">
          <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
            <div>
              <CardTitle className="text-xl font-bold text-[#172554] flex items-center gap-2">
                <Camera className="h-5 w-5 text-[#2563EB]" />
                Food & Nutrition Scanner
              </CardTitle>
              <CardDescription className="text-sm text-slate-500 mt-1">
                Upload or capture a photo of your meal. FlexAI computer vision identifies ingredients and estimates macronutrients.
              </CardDescription>
            </div>
            <div className="flex items-center gap-2">
              <Button
                variant={isLive ? 'destructive' : 'primary'}
                size="sm"
                onClick={() => setIsLive(!isLive)}
                className="text-xs font-semibold"
              >
                {isLive ? <CameraOff className="h-3.5 w-3.5 mr-1.5" /> : <Camera className="h-3.5 w-3.5 mr-1.5" />}
                {isLive ? 'Stop Camera' : 'Use Camera'}
              </Button>
              <Button
                variant="outline"
                size="sm"
                onClick={() => fileInputRef.current?.click()}
                className="text-xs font-semibold"
              >
                <Upload className="h-3.5 w-3.5 mr-1.5 text-slate-600" />
                Upload Image
              </Button>
              <input
                ref={fileInputRef}
                type="file"
                accept="image/*"
                className="hidden"
                onChange={handleFileUpload}
              />
            </div>
          </div>
        </CardHeader>
      </Card>

      {/* Gemini Required Notice if applicable */}
      {geminiRequired && (
        <div className="p-4 rounded-xl border border-amber-200 bg-amber-50 text-amber-800 text-xs flex items-center gap-3">
          <KeyRound className="h-5 w-5 shrink-0 text-amber-600" />
          <div>
            <span className="font-bold">Gemini API Key Needed:</span> To perform visual AI food recognition, please ensure a valid GEMINI_API_KEY is supplied in the backend configuration.
          </div>
        </div>
      )}

      {/* Scanner Workspace */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        {/* Left 2 Cols: Live Camera or Upload Preview */}
        <div className="lg:col-span-2 space-y-4">
          <Card className="overflow-hidden border border-slate-200">
            <div className="relative min-h-[360px] bg-slate-900 flex items-center justify-center">
              {isLive ? (
                <div className="relative w-full h-[400px]">
                  <video
                    ref={videoRef}
                    autoPlay
                    playsInline
                    className="w-full h-full object-cover"
                  />
                  <div className="absolute inset-0 border-2 border-[#14B8A6]/40 pointer-events-none flex items-center justify-center">
                    <div className="w-64 h-64 border-2 border-dashed border-[#14B8A6] rounded-2xl" />
                  </div>
                  <div className="absolute bottom-4 left-0 right-0 flex justify-center">
                    <Button
                      onClick={captureFrame}
                      variant="accent"
                      size="lg"
                      className="rounded-full shadow-lg font-bold px-6"
                    >
                      <Scan className="h-5 w-5 mr-2" />
                      Capture Frame
                    </Button>
                  </div>
                </div>
              ) : image ? (
                <div className="relative w-full h-[400px] bg-slate-950 flex items-center justify-center">
                  <img
                    src={image}
                    alt="Scanned Food"
                    className="max-h-full max-w-full object-contain"
                  />
                  <button
                    onClick={() => { setImage(null); setResult(null); }}
                    className="absolute top-4 right-4 p-2 rounded-full bg-slate-900/80 text-white hover:bg-slate-900 transition-colors"
                  >
                    <X className="h-4 w-4" />
                  </button>
                </div>
              ) : (
                <div className="p-12 text-center flex flex-col items-center justify-center text-slate-400">
                  <div className="h-16 w-16 rounded-2xl bg-slate-800 flex items-center justify-center text-slate-300 mb-4">
                    <Camera className="h-8 w-8" />
                  </div>
                  <h4 className="text-base font-semibold text-slate-200">No Image Selected</h4>
                  <p className="text-xs text-slate-400 max-w-xs mt-1 mb-4">
                    Start your camera or upload a photo to immediately detect food and macros.
                  </p>
                  <Button
                    onClick={() => fileInputRef.current?.click()}
                    variant="primary"
                    size="sm"
                    className="text-xs font-semibold"
                  >
                    Select Food Photo
                  </Button>
                </div>
              )}

              <canvas ref={canvasRef} className="hidden" />

              {/* Scanning Overlay */}
              {isScanning && (
                <div className="absolute inset-0 bg-slate-900/80 backdrop-blur-xs flex flex-col items-center justify-center gap-3 text-white">
                  <Loader2 className="h-8 w-8 text-[#14B8A6] animate-spin" />
                  <p className="text-sm font-semibold tracking-wide">Analyzing Nutritional Profile...</p>
                </div>
              )}
            </div>
          </Card>

          {/* Results Display */}
          {result && (
            <Card className="border border-slate-200">
              <CardHeader className="border-b border-slate-100 pb-4">
                <div className="flex items-center justify-between">
                  <div>
                    <CardTitle className="text-lg font-bold text-[#172554]">Identified Food & Nutrition</CardTitle>
                    <CardDescription className="text-xs text-slate-500">
                      Nutritional estimation based on visual recognition
                    </CardDescription>
                  </div>
                  <Badge variant={result.isHealthy ? 'success' : 'warning'} className="text-xs">
                    {result.isHealthy ? 'Nutritious Choice' : 'Calorie Dense'}
                  </Badge>
                </div>
              </CardHeader>
              <CardContent className="p-6 space-y-6">
                {/* Macronutrient Metric Grid */}
                <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
                  <div className="p-3.5 rounded-xl bg-slate-50 border border-slate-100 text-center">
                    <span className="text-[11px] font-semibold text-slate-500 uppercase tracking-wider block">Total Calories</span>
                    <span className="text-2xl font-extrabold text-[#172554] block mt-1">{result.totalCalories}</span>
                    <span className="text-[10px] text-slate-400">kcal</span>
                  </div>

                  <div className="p-3.5 rounded-xl bg-blue-50/50 border border-blue-100 text-center">
                    <span className="text-[11px] font-semibold text-blue-700 uppercase tracking-wider block">Protein</span>
                    <span className="text-2xl font-extrabold text-[#2563EB] block mt-1">{result.foodItems?.[0]?.protein || '0g'}</span>
                    <span className="text-[10px] text-blue-500">Muscle recovery</span>
                  </div>

                  <div className="p-3.5 rounded-xl bg-amber-50/50 border border-amber-100 text-center">
                    <span className="text-[11px] font-semibold text-amber-700 uppercase tracking-wider block">Carbs</span>
                    <span className="text-2xl font-extrabold text-amber-600 block mt-1">{result.foodItems?.[0]?.carbs || '0g'}</span>
                    <span className="text-[10px] text-amber-500">Energy source</span>
                  </div>

                  <div className="p-3.5 rounded-xl bg-teal-50/50 border border-teal-100 text-center">
                    <span className="text-[11px] font-semibold text-teal-700 uppercase tracking-wider block">Fat</span>
                    <span className="text-2xl font-extrabold text-[#14B8A6] block mt-1">{result.foodItems?.[0]?.fat || '0g'}</span>
                    <span className="text-[10px] text-teal-600">Essential lipids</span>
                  </div>
                </div>

                {/* Detected Items List */}
                <div className="space-y-3">
                  <h4 className="text-xs font-bold text-slate-700 uppercase tracking-wider">Detected Ingredients</h4>
                  <div className="divide-y divide-slate-100 border border-slate-200 rounded-xl overflow-hidden">
                    {result.foodItems?.map((item, idx) => (
                      <div key={idx} className="p-3.5 bg-white flex items-center justify-between text-xs">
                        <div>
                          <span className="font-bold text-slate-800 text-sm block">{item.name}</span>
                          <span className="text-slate-400 text-[11px]">Portion: {item.portion}</span>
                        </div>
                        <div className="text-right">
                          <span className="font-bold text-slate-900 block">{item.calories} kcal</span>
                          <span className="text-slate-500 text-[11px]">P: {item.protein} | C: {item.carbs} | F: {item.fat}</span>
                        </div>
                      </div>
                    ))}
                  </div>
                </div>

                {/* Dietary Recommendation */}
                {result.recommendation && (
                  <div className="p-4 rounded-xl bg-slate-50 border border-slate-200 text-xs text-slate-600 flex items-start gap-3">
                    <Info className="h-4 w-4 text-[#2563EB] shrink-0 mt-0.5" />
                    <div>
                      <strong className="text-slate-800 block mb-0.5">Dietary Guidance</strong>
                      {result.recommendation}
                    </div>
                  </div>
                )}
              </CardContent>
            </Card>
          )}
        </div>

        {/* Right Col: Scan History & Guidelines */}
        <div className="space-y-6">
          <Card className="border border-slate-200">
            <CardHeader className="pb-3 border-b border-slate-100">
              <CardTitle className="text-base font-bold text-[#172554] flex items-center gap-2">
                <History className="h-4 w-4 text-[#2563EB]" />
                Food Log History
              </CardTitle>
            </CardHeader>
            <CardContent className="p-0">
              {scanHistory.length > 0 ? (
                <div className="divide-y divide-slate-100 text-xs">
                  {scanHistory.map((h, i) => (
                    <div key={i} className="p-3.5 px-4 flex items-center justify-between hover:bg-slate-50">
                      <div>
                        <span className="font-semibold text-slate-800 block">{h.name}</span>
                        <span className="text-[11px] text-slate-400">{h.date}</span>
                      </div>
                      <span className="font-bold text-slate-700">{h.calories} kcal</span>
                    </div>
                  ))}
                </div>
              ) : (
                <div className="p-6 text-center text-xs text-slate-400">
                  No previous food scans recorded.
                </div>
              )}
            </CardContent>
          </Card>

          <Card className="bg-slate-50/70 border-slate-200">
            <CardHeader className="pb-2">
              <CardTitle className="text-sm font-bold text-[#172554]">Best Scanning Practices</CardTitle>
            </CardHeader>
            <CardContent>
              <ul className="space-y-2.5 text-xs text-slate-600">
                <li className="flex items-start gap-2">
                  <CheckCircle2 className="h-3.5 w-3.5 text-emerald-600 mt-0.5 shrink-0" />
                  <span>Ensure good lighting without harsh glare on the plate.</span>
                </li>
                <li className="flex items-start gap-2">
                  <CheckCircle2 className="h-3.5 w-3.5 text-emerald-600 mt-0.5 shrink-0" />
                  <span>Capture the full meal from an overhead 45° angle.</span>
                </li>
                <li className="flex items-start gap-2">
                  <CheckCircle2 className="h-3.5 w-3.5 text-emerald-600 mt-0.5 shrink-0" />
                  <span>Nutritional values are calculated estimates for tracking.</span>
                </li>
              </ul>
            </CardContent>
          </Card>
        </div>
      </div>
    </div>
  );
}
