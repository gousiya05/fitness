import React, { useEffect, useRef, useState, useCallback } from 'react';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from '@/components/ui/card';
import {
  CameraOff,
  Scan,
  Activity,
  Target,
  AlertCircle,
  RefreshCw,
  CheckCircle2,
  Play,
  Square,
  Clock,
  Dumbbell,
  Info
} from 'lucide-react';
import { toast } from 'sonner';
import { cn } from '@/lib/utils';

// ─────────────────────────────────────────────────────────
// Angle helper — calculates the angle at point B given A-B-C
// ─────────────────────────────────────────────────────────
function calcAngle(
  A: { x: number; y: number },
  B: { x: number; y: number },
  C: { x: number; y: number }
): number {
  const radians =
    Math.atan2(C.y - B.y, C.x - B.x) - Math.atan2(A.y - B.y, A.x - B.x);
  let angle = Math.abs((radians * 180.0) / Math.PI);
  if (angle > 180) angle = 360 - angle;
  return angle;
}

type CameraError = 'denied' | 'not-found' | 'in-use' | 'unknown' | null;

export default function PoseDetector() {
  const videoRef = useRef<HTMLVideoElement>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const poseRef = useRef<any>(null);
  const cameraRef = useRef<any>(null);
  const stateRef = useRef({ stage: 'up' as 'up' | 'down', repCount: 0 });
  const animFrameRef = useRef<number>(0);

  const [isLive, setIsLive] = useState(false);
  const [repCount, setRepCount] = useState(0);
  const [stage, setStage] = useState<'up' | 'down'>('up');
  const [poseScore, setPoseScore] = useState<number | null>(null);
  const [kneeAngle, setKneeAngle] = useState<number | null>(null);
  const [cameraError, setCameraError] = useState<CameraError>(null);
  const [loading, setLoading] = useState(false);
  const [feedback, setFeedback] = useState('Stand in front of the camera with your full body visible.');
  const [durationSeconds, setDurationSeconds] = useState(0);

  // Timer while active
  useEffect(() => {
    let interval: any = null;
    if (isLive) {
      interval = setInterval(() => {
        setDurationSeconds(prev => prev + 1);
      }, 1000);
    } else {
      clearInterval(interval);
    }
    return () => clearInterval(interval);
  }, [isLive]);

  const formatDuration = (sec: number) => {
    const mins = Math.floor(sec / 60);
    const s = sec % 60;
    return `${mins}:${s < 10 ? '0' : ''}${s}`;
  };

  // ── Draw landmarks on canvas ─────────────────────────────
  const onResults = useCallback((results: any) => {
    const canvas = canvasRef.current;
    const video = videoRef.current;
    if (!canvas || !video) return;

    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    canvas.width = video.videoWidth || 1280;
    canvas.height = video.videoHeight || 720;

    ctx.save();
    ctx.clearRect(0, 0, canvas.width, canvas.height);
    ctx.drawImage(results.image, 0, 0, canvas.width, canvas.height);

    if (results.poseLandmarks) {
      const lm = results.poseLandmarks;
      const W = canvas.width;
      const H = canvas.height;

      // Draw skeleton lines (Deep navy & Teal)
      const connections = [
        [11, 13], [13, 15], [12, 14], [14, 16], // arms
        [11, 12], [11, 23], [12, 24], [23, 24],  // torso
        [23, 25], [25, 27], [27, 31],             // left leg
        [24, 26], [26, 28], [28, 32],             // right leg
      ];
      ctx.strokeStyle = '#14B8A6'; // Soft teal
      ctx.lineWidth = 3;
      connections.forEach(([a, b]) => {
        if (lm[a] && lm[b] && lm[a].visibility > 0.3 && lm[b].visibility > 0.3) {
          ctx.beginPath();
          ctx.moveTo(lm[a].x * W, lm[a].y * H);
          ctx.lineTo(lm[b].x * W, lm[b].y * H);
          ctx.stroke();
        }
      });

      // Draw landmark dots
      lm.forEach((pt: any) => {
        if (pt.visibility > 0.3) {
          ctx.beginPath();
          ctx.arc(pt.x * W, pt.y * H, 4, 0, 2 * Math.PI);
          ctx.fillStyle = '#2563EB'; // Blue
          ctx.fill();
        }
      });

      // ── Squat Detection Logic ──────────────────────────────
      const hip = lm[24];
      const knee = lm[26];
      const ankle = lm[28];

      if (hip && knee && ankle && hip.visibility > 0.4 && knee.visibility > 0.4) {
        const angle = calcAngle(
          { x: hip.x, y: hip.y },
          { x: knee.x, knee: knee.y } as any,
          { x: ankle.x, y: ankle.y }
        );
        const roundedAngle = Math.round(angle);
        setKneeAngle(roundedAngle);

        if (angle > 160) {
          if (stateRef.current.stage === 'down') {
            stateRef.current.repCount += 1;
            setRepCount(stateRef.current.repCount);
            setFeedback('Good rep! Lower down smoothly for the next.');
          }
          stateRef.current.stage = 'up';
          setStage('up');
        } else if (angle < 95) {
          stateRef.current.stage = 'down';
          setStage('down');
          setFeedback('Deep depth achieved. Drive back up through heels.');
        } else if (angle < 130) {
          setFeedback('Descend further to parallel (knee angle ~90°).');
        }

        const score = Math.min(100, Math.max(60, Math.round(100 - Math.abs(angle - 90) * 0.4)));
        setPoseScore(score);
      }
    }
    ctx.restore();
  }, []);

  // ── Start camera with MediaPipe Pose ─────────────────────
  const startCamera = async () => {
    setLoading(true);
    setCameraError(null);

    try {
      const stream = await navigator.mediaDevices.getUserMedia({
        video: { width: { ideal: 1280 }, height: { ideal: 720 }, facingMode: 'user' },
        audio: false,
      });

      streamRef.current = stream;
      if (videoRef.current) {
        videoRef.current.srcObject = stream;
        await videoRef.current.play();
      }

      // Initialize MediaPipe Pose via dynamic import
      const { Pose } = await import('@mediapipe/pose');
      const pose = new Pose({
        locateFile: (file: string) => `https://cdn.jsdelivr.net/npm/@mediapipe/pose@0.5.1675469404/${file}`,
      });

      pose.setOptions({
        modelComplexity: 1,
        smoothLandmarks: true,
        enableSegmentation: false,
        minDetectionConfidence: 0.5,
        minTrackingConfidence: 0.5,
      });

      pose.onResults(onResults);
      poseRef.current = pose;

      // Detection loop via requestAnimationFrame
      const processFrame = async () => {
        if (videoRef.current && videoRef.current.readyState >= 2 && poseRef.current) {
          await poseRef.current.send({ image: videoRef.current });
        }
        if (streamRef.current?.active) {
          animFrameRef.current = requestAnimationFrame(processFrame);
        }
      };
      animFrameRef.current = requestAnimationFrame(processFrame);

      setIsLive(true);
      setLoading(false);
      toast.success('Live Pose Tracking Connected');
    } catch (err: any) {
      setLoading(false);
      setIsLive(false);
      if (err.name === 'NotAllowedError' || err.name === 'PermissionDeniedError') {
        setCameraError('denied');
        toast.error('Camera permission was denied. Please allow camera access in browser settings.');
      } else if (err.name === 'NotFoundError') {
        setCameraError('not-found');
        toast.error('No video capture hardware detected on your device.');
      } else {
        setCameraError('unknown');
        toast.error(`Unable to start camera: ${err.message}`);
      }
    }
  };

  // ── Stop camera ──────────────────────────────────────────
  const stopCamera = () => {
    if (animFrameRef.current) cancelAnimationFrame(animFrameRef.current);
    if (streamRef.current) {
      streamRef.current.getTracks().forEach((t) => t.stop());
      streamRef.current = null;
    }
    if (videoRef.current) videoRef.current.srcObject = null;
    if (poseRef.current) {
      poseRef.current.close?.();
      poseRef.current = null;
    }
    setIsLive(false);
    stateRef.current = { stage: 'up', repCount: 0 };
    setKneeAngle(null);
    setPoseScore(null);
    setFeedback('Stand in front of the camera with your full body visible.');
  };

  const resetReps = () => {
    stateRef.current.repCount = 0;
    setRepCount(0);
    setDurationSeconds(0);
    toast.info('Rep counter and session timer reset');
  };

  useEffect(() => {
    return () => {
      stopCamera();
    };
  }, []);

  return (
    <div className="space-y-6 pb-12">
      {/* Header */}
      <Card className="border border-slate-200/80 shadow-xs">
        <CardHeader className="pb-4">
          <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
            <div>
              <CardTitle className="text-xl font-bold text-[#172554] flex items-center gap-2">
                <Activity className="h-5 w-5 text-[#2563EB]" />
                Exercise Scanner & Pose Detection
              </CardTitle>
              <CardDescription className="text-sm text-slate-500 mt-1">
                Real-time computer vision pose analysis using MediaPipe. Automatically tracks squat repetitions, joint angles, and execution form.
              </CardDescription>
            </div>
            <div className="flex items-center gap-2">
              {isLive ? (
                <>
                  <Button
                    variant="outline"
                    size="sm"
                    onClick={resetReps}
                    className="text-xs font-semibold"
                  >
                    <RefreshCw className="h-3.5 w-3.5 mr-1.5" />
                    Reset Reps
                  </Button>
                  <Button
                    variant="destructive"
                    size="sm"
                    onClick={stopCamera}
                    className="text-xs font-semibold"
                  >
                    <Square className="h-3.5 w-3.5 mr-1.5" />
                    End Session
                  </Button>
                </>
              ) : (
                <Button
                  variant="primary"
                  size="sm"
                  onClick={startCamera}
                  disabled={loading}
                  className="text-xs font-semibold px-4"
                >
                  <Play className="h-3.5 w-3.5 mr-1.5" />
                  {loading ? 'Starting Sensor...' : 'Start Camera'}
                </Button>
              )}
            </div>
          </div>
        </CardHeader>
      </Card>

      {/* Camera permission error banner */}
      {cameraError && (
        <div className="p-4 rounded-xl border border-rose-200 bg-rose-50 text-rose-800 text-xs flex items-center justify-between">
          <div className="flex items-center gap-3">
            <AlertCircle className="h-5 w-5 text-rose-600 shrink-0" />
            <span>
              {cameraError === 'denied'
                ? 'Camera access denied. Please click the lock icon in your browser URL bar to allow camera access.'
                : cameraError === 'not-found'
                ? 'No web camera was detected on this device.'
                : 'Could not initialize camera feed. Please check hardware permissions.'}
            </span>
          </div>
          <Button variant="outline" size="sm" onClick={startCamera} className="text-xs h-7">
            Retry
          </Button>
        </div>
      )}

      {/* Main Workspace */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        {/* Left 2 Cols: Video / Canvas Feed */}
        <div className="lg:col-span-2 space-y-4">
          <Card className="overflow-hidden border border-slate-200 relative bg-slate-950">
            {/* Raw hidden video */}
            <video ref={videoRef} playsInline muted className="hidden" />

            {/* Output Canvas where landmarks are drawn */}
            <div className="relative min-h-[440px] flex items-center justify-center">
              <canvas
                ref={canvasRef}
                className={cn(
                  "w-full h-auto max-h-[520px] object-contain",
                  !isLive && "hidden"
                )}
              />

              {!isLive && (
                <div className="p-12 text-center flex flex-col items-center justify-center text-slate-400">
                  <div className="h-16 w-16 rounded-2xl bg-slate-800 flex items-center justify-center text-slate-300 mb-4">
                    <Scan className="h-8 w-8 text-[#14B8A6]" />
                  </div>
                  <h4 className="text-base font-semibold text-slate-200">Camera Feed Inactive</h4>
                  <p className="text-xs text-slate-400 max-w-sm mt-1 mb-5">
                    Click "Start Camera" to initialize the MediaPipe pose tracking engine for real-time rep counts.
                  </p>
                  <Button
                    onClick={startCamera}
                    disabled={loading}
                    variant="primary"
                    size="sm"
                    className="text-xs font-semibold"
                  >
                    <Play className="h-3.5 w-3.5 mr-1.5" />
                    Launch Live Form Analysis
                  </Button>
                </div>
              )}

              {/* Floating Overlays when live */}
              {isLive && (
                <div className="absolute top-4 left-4 right-4 flex items-center justify-between pointer-events-none">
                  <Badge variant="success" className="text-xs shadow-md">
                    <div className="h-2 w-2 rounded-full bg-emerald-500 animate-pulse mr-1.5" />
                    Tracking Active
                  </Badge>

                  <div className="px-3 py-1.5 rounded-lg bg-slate-900/80 backdrop-blur-xs text-white text-xs font-mono font-semibold flex items-center gap-1.5">
                    <Clock className="h-3.5 w-3.5 text-[#14B8A6]" />
                    {formatDuration(durationSeconds)}
                  </div>
                </div>
              )}
            </div>

            {/* Live Real-time Feedback Banner */}
            {isLive && (
              <div className="p-3.5 bg-slate-900 border-t border-slate-800 text-xs text-slate-300 flex items-center justify-between">
                <div className="flex items-center gap-2">
                  <Info className="h-4 w-4 text-[#14B8A6] shrink-0" />
                  <span className="font-medium text-white">{feedback}</span>
                </div>
                <span className="text-[11px] uppercase font-bold text-slate-400">
                  Stage: <strong className={stage === 'down' ? 'text-emerald-400' : 'text-slate-200'}>{stage.toUpperCase()}</strong>
                </span>
              </div>
            )}
          </Card>
        </div>

        {/* Right Col: Rep Counter & Form Telemetry Cards */}
        <div className="space-y-4">
          {/* Big Rep Counter */}
          <Card className="border border-slate-200 text-center p-6 bg-white">
            <span className="text-xs font-semibold text-slate-500 uppercase tracking-wider block">
              Repetition Counter
            </span>
            <div className="my-3">
              <span className="text-6xl font-black text-[#172554] tracking-tight">{repCount}</span>
              <span className="text-xs text-slate-400 block mt-1">Completed Squat Reps</span>
            </div>
            <div className="flex items-center justify-center gap-2 mt-4">
              <Badge variant={stage === 'down' ? 'accent' : 'outline'} className="text-xs">
                {stage === 'down' ? 'In Depth (Down)' : 'Standing (Up)'}
              </Badge>
            </div>
          </Card>

          {/* Form Score & Knee Angle */}
          <Card className="border border-slate-200 p-5 space-y-4 bg-white">
            <h4 className="text-xs font-bold text-slate-700 uppercase tracking-wider">
              Real-Time Biometrics
            </h4>

            <div className="flex items-center justify-between p-3 rounded-lg bg-slate-50 border border-slate-100">
              <span className="text-xs text-slate-600 font-medium">Knee Joint Angle</span>
              <span className="text-sm font-bold text-[#172554]">
                {kneeAngle !== null ? `${kneeAngle}°` : '—'}
              </span>
            </div>

            <div className="flex items-center justify-between p-3 rounded-lg bg-slate-50 border border-slate-100">
              <span className="text-xs text-slate-600 font-medium">Kinematic Form Score</span>
              <span className="text-sm font-bold text-[#2563EB]">
                {poseScore !== null ? `${poseScore}%` : '—'}
              </span>
            </div>

            <div className="flex items-center justify-between p-3 rounded-lg bg-slate-50 border border-slate-100">
              <span className="text-xs text-slate-600 font-medium">Active Session Time</span>
              <span className="text-sm font-bold text-slate-800">
                {formatDuration(durationSeconds)}
              </span>
            </div>
          </Card>

          {/* Exercise Instructions */}
          <Card className="bg-slate-50/70 border-slate-200 p-5">
            <h4 className="text-xs font-bold text-[#172554] uppercase tracking-wider mb-2.5">
              Squat Execution Guidelines
            </h4>
            <ul className="space-y-2 text-xs text-slate-600">
              <li className="flex items-start gap-2">
                <CheckCircle2 className="h-3.5 w-3.5 text-emerald-600 mt-0.5 shrink-0" />
                <span>Keep feet shoulder-width apart, toes flared slightly out.</span>
              </li>
              <li className="flex items-start gap-2">
                <CheckCircle2 className="h-3.5 w-3.5 text-emerald-600 mt-0.5 shrink-0" />
                <span>Lower until thighs reach parallel with the ground (~90° knee angle).</span>
              </li>
              <li className="flex items-start gap-2">
                <CheckCircle2 className="h-3.5 w-3.5 text-emerald-600 mt-0.5 shrink-0" />
                <span>Push through your mid-foot and heels to return upright.</span>
              </li>
            </ul>
          </Card>
        </div>
      </div>
    </div>
  );
}
