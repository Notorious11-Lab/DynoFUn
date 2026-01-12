
import React, { useState, useEffect, useRef, useCallback } from 'react';
import { AppTab, VehicleSpecs, DynoRun, DataPoint, UnitSystem } from './types';
import { Gauge } from './components/Gauge';
import { GMeter } from './components/GMeter';
import { VehicleForm } from './components/VehicleForm';
import { 
  calculateInstantaneousMetrics, 
  convertSpeed, 
  convertPower, 
  convertTorque, 
  getSpeedUnit, 
  getPowerUnit, 
  getTorqueUnit,
  convertMass
} from './services/physicsService';
import { analyzePerformance } from './services/geminiService';
import { LineChart, Line, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer } from 'recharts';
import { 
  Gauge as GaugeIcon,
  Settings, 
  History, 
  Zap, 
  Play, 
  Square, 
  TrendingUp,
  Globe,
  Focus,
  Smartphone,
  Crown,
  Lock,
  Loader2,
  Info,
  ChevronRight,
  Maximize2,
  Activity,
  AlertTriangle,
  ExternalLink,
  ShieldAlert
} from 'lucide-react';

const INITIAL_SPECS: VehicleSpecs = {
  id: 'v1',
  name: 'Grand Tourer 2025',
  weightValue: 1850, 
  dragCoefficient: 0.27,
  frontalAreaM2: 2.2,
  tireDiameterInches: 28,
  finalDriveRatio: 3.42,
  gearRatio: 1.0, 
  drivetrainLoss: 0.12,
};

const RUN_LIMIT_PER_DAY = 2;
const ALPHA = 0.35; 
const LAUNCH_G_THRESHOLD = 0.12; 

const App: React.FC = () => {
  const [activeTab, setActiveTab] = useState<AppTab>(AppTab.DASHBOARD);
  const [unitSystem, setUnitSystem] = useState<UnitSystem>(UnitSystem.METRIC);
  const [specs, setSpecs] = useState<VehicleSpecs>(INITIAL_SPECS);
  const [isRecording, setIsRecording] = useState(false);
  const [isWaitingForLaunch, setIsWaitingForLaunch] = useState(false);
  const [isSimulationMode, setIsSimulationMode] = useState(false);
  const [currentRun, setCurrentRun] = useState<DynoRun | null>(null);
  const [history, setHistory] = useState<DynoRun[]>([]);
  const [hasSensorAccess, setHasSensorAccess] = useState(false);
  const [dailyRunCount, setDailyRunCount] = useState(0);
  const [isWatchingAd, setIsWatchingAd] = useState(false);
  const [unlockedRuns, setUnlockedRuns] = useState(0);
  const [isKeyConfigured, setIsKeyConfigured] = useState(true);

  const [realtimeData, setRealtimeData] = useState<DataPoint>({
    timestamp: Date.now(),
    speedMs: 0,
    accelerationG: 0,
    rpm: 0,
    powerHp: 0,
    torqueNm: 0
  });

  const [latG, setLatG] = useState(0);
  const [peakG, setPeakG] = useState({ long: 0, lat: 0 });

  const recordingIntervalRef = useRef<number | null>(null);
  const speedRef = useRef(0);
  const lastAccelG = useRef(0);
  const lastLatG = useRef(0);
  const calibrationOffset = useRef({ long: 0, lat: 0 });
  const simStartTimeRef = useRef(0);

  const triggerHaptic = (pattern: number | number[]) => {
    if ('vibrate' in navigator) {
      navigator.vibrate(pattern);
    }
  };

  useEffect(() => {
    // Check if the API key is present
    const apiKey = process.env.API_KEY;
    if (!apiKey || apiKey === 'undefined' || apiKey === '') {
      setIsKeyConfigured(false);
    }

    const today = new Date().toISOString().split('T')[0];
    const storedData = localStorage.getItem('dynofun_usage');
    if (storedData) {
      try {
        const { date, count, bonus } = JSON.parse(storedData);
        if (date === today) {
          setDailyRunCount(count);
          setUnlockedRuns(bonus || 0);
        } else {
          localStorage.setItem('dynofun_usage', JSON.stringify({ date: today, count: 0, bonus: 0 }));
        }
      } catch (e) {
        localStorage.setItem('dynofun_usage', JSON.stringify({ date: today, count: 0, bonus: 0 }));
      }
    }
    
    const storedHistory = localStorage.getItem('dynofun_history');
    if (storedHistory) {
      try {
        setHistory(JSON.parse(storedHistory));
      } catch (e) { console.error("History parse error", e); }
    }
  }, []);

  const updateUsage = (count: number, bonus: number) => {
    const today = new Date().toISOString().split('T')[0];
    localStorage.setItem('dynofun_usage', JSON.stringify({ date: today, count, bonus }));
    setDailyRunCount(count);
    setUnlockedRuns(bonus);
  };

  const saveHistory = (newHistory: DynoRun[]) => {
    localStorage.setItem('dynofun_history', JSON.stringify(newHistory));
    setHistory(newHistory);
  };

  const handleMotion = useCallback((event: DeviceMotionEvent) => {
    const accel = event.acceleration;
    if (!accel) return;
    const rawLong = (accel.y || 0) / 9.80665;
    const rawLat = (accel.x || 0) / 9.80665;
    const filteredLong = ALPHA * (rawLong - calibrationOffset.current.long) + (1 - ALPHA) * lastAccelG.current;
    const filteredLat = ALPHA * (rawLat - calibrationOffset.current.lat) + (1 - ALPHA) * lastLatG.current;
    lastAccelG.current = filteredLong;
    lastLatG.current = filteredLat;
    setLatG(filteredLat);
    setPeakG(prev => ({
      long: Math.max(Math.abs(filteredLong), Math.abs(prev.long)) * (filteredLong >= 0 ? 1 : -1),
      lat: Math.max(Math.abs(filteredLat), Math.abs(prev.lat)) * (filteredLat >= 0 ? 1 : -1),
    }));
  }, []);

  const requestSensorAccess = async () => {
    if (typeof (DeviceMotionEvent as any).requestPermission === 'function') {
      try {
        const response = await (DeviceMotionEvent as any).requestPermission();
        if (response === 'granted') {
          window.addEventListener('devicemotion', handleMotion);
          setHasSensorAccess(true);
          triggerHaptic(50);
        }
      } catch (e) { console.error(e); }
    } else {
      window.addEventListener('devicemotion', handleMotion);
      setHasSensorAccess(true);
    }
  };

  const calibrateSensors = () => {
    calibrationOffset.current = { 
      long: lastAccelG.current + calibrationOffset.current.long, 
      lat: lastLatG.current + calibrationOffset.current.lat 
    };
    setPeakG({ long: 0, lat: 0 });
    triggerHaptic([30, 30, 30]);
  };

  const processMotion = useCallback(() => {
    let currentAccelG = lastAccelG.current;

    if (isSimulationMode) {
      const elapsed = (Date.now() - simStartTimeRef.current) / 1000;
      if (isWaitingForLaunch) {
         currentAccelG = 0;
         if (elapsed > 2.0) { 
           setIsWaitingForLaunch(false);
           setIsRecording(true);
           simStartTimeRef.current = Date.now();
           triggerHaptic([100, 50, 100]);
         }
      } else if (isRecording) {
         currentAccelG = elapsed < 6 ? 0.85 * Math.exp(-elapsed / 3.5) + 0.05 : 0;
         if (elapsed > 8) stopRecording();
      }
    } else {
      if (isWaitingForLaunch && currentAccelG > LAUNCH_G_THRESHOLD) {
        setIsWaitingForLaunch(false);
        setIsRecording(true);
        triggerHaptic(150);
      }
    }

    const newSpeed = speedRef.current + (currentAccelG * 9.81 * 0.1);
    speedRef.current = newSpeed;
    const metrics = calculateInstantaneousMetrics(newSpeed, currentAccelG, specs, unitSystem);
    const point: DataPoint = { timestamp: Date.now(), ...metrics };
    setRealtimeData(point);
    
    if (isRecording) {
      setCurrentRun(prev => {
        if (!prev) return null;
        const newData = [...prev.data, point];
        return { 
          ...prev, 
          data: newData, 
          maxPowerHp: Math.max(prev.maxPowerHp, point.powerHp), 
          maxTorqueNm: Math.max(prev.maxTorqueNm, point.torqueNm) 
        };
      });
    }
  }, [isRecording, isWaitingForLaunch, isSimulationMode, specs, unitSystem]);

  useEffect(() => {
    recordingIntervalRef.current = window.setInterval(processMotion, 100);
    return () => { if (recordingIntervalRef.current) clearInterval(recordingIntervalRef.current); };
  }, [processMotion]);

  const canRun = dailyRunCount < (RUN_LIMIT_PER_DAY + unlockedRuns);

  const prepareRun = (isSim: boolean = false) => {
    if (!canRun) return;
    speedRef.current = 0;
    const run: DynoRun = {
      id: `run_${Date.now()}`,
      vehicleId: specs.id,
      timestamp: Date.now(),
      data: [],
      maxPowerHp: 0,
      maxTorqueNm: 0,
      weatherInfo: { tempC: 22, pressureHpa: 1011, humidity: 45 },
      unitSystemAtRun: unitSystem
    };
    setCurrentRun(run);
    setIsSimulationMode(isSim);
    setIsWaitingForLaunch(true);
    simStartTimeRef.current = Date.now();
    setPeakG({ long: 0, lat: 0 });
    triggerHaptic(50);
  };

  const stopRecording = async () => {
    const wasSim = isSimulationMode;
    setIsRecording(false);
    setIsWaitingForLaunch(false);
    setIsSimulationMode(false);
    triggerHaptic([200, 100, 200]);
    
    if (currentRun) {
      const zeroPoint = currentRun.data.find(d => d.speedMs >= 26.8); 
      const startTime = currentRun.data[0]?.timestamp;
      const zeroToSixty = zeroPoint ? (zeroPoint.timestamp - startTime) / 1000 : undefined;
      const finalRun = { ...currentRun, zeroToSixty };
      
      let analysis = "Run completed. No AI Analysis (Key not found).";
      if (isKeyConfigured) {
        analysis = await analyzePerformance(finalRun, specs, history[0]);
      }
      
      const analyzedRun = { ...finalRun, aiAnalysis: analysis };
      const newHistory = [analyzedRun, ...history];
      saveHistory(newHistory);
      setCurrentRun(analyzedRun);
      setActiveTab(AppTab.LOGS);
      
      if (!wasSim) {
        updateUsage(dailyRunCount + 1, unlockedRuns);
      }
    }
  };

  const watchAd = () => {
    setIsWatchingAd(true);
    setTimeout(() => {
      setIsWatchingAd(false);
      updateUsage(dailyRunCount, unlockedRuns + 1);
      triggerHaptic([50, 50, 50]);
    }, 3000);
  };

  const NavItem = ({ tab, icon: Icon, label }: { tab: AppTab, icon: any, label: string }) => (
    <button
      onClick={() => { setActiveTab(tab); triggerHaptic(10); }}
      className={`flex flex-col items-center justify-center space-y-1 w-full py-4 transition-all ${
        activeTab === tab ? 'text-[#d4af37]' : 'text-zinc-600'
      }`}
    >
      <Icon size={18} strokeWidth={activeTab === tab ? 2.5 : 1.5} />
      <span className="text-[8px] font-bold uppercase tracking-[0.2em]">{label}</span>
    </button>
  );

  const dispPower = convertPower(realtimeData.powerHp, unitSystem);
  const dispSpeed = convertSpeed(realtimeData.speedMs, unitSystem);
  const powerUnit = getPowerUnit(unitSystem);
  const speedUnit = getSpeedUnit(unitSystem);

  const chartData = history[0]?.data.map((d, idx) => ({
    ...d,
    time: (idx * 0.1).toFixed(1),
    power: convertPower(d.powerHp, unitSystem),
    torque: convertTorque(d.torqueNm, unitSystem),
    gForce: d.accelerationG
  }));

  const toggleUnits = () => {
    const newSystem = unitSystem === UnitSystem.IMPERIAL ? UnitSystem.METRIC : UnitSystem.IMPERIAL;
    setSpecs(prev => ({
      ...prev,
      weightValue: convertMass(prev.weightValue, newSystem)
    }));
    setUnitSystem(newSystem);
    triggerHaptic(20);
  };

  return (
    <div className="flex flex-col h-screen max-w-md mx-auto bg-[#0c0c0d] text-[#f8f8f8] overflow-hidden relative selection:bg-[#d4af37]/30">
      <header className="px-6 py-5 flex items-center justify-between border-b border-zinc-900 bg-[#0c0c0d]/90 backdrop-blur sticky top-0 z-40">
        <div className="flex items-center space-x-2">
          <Crown className="text-[#d4af37]" size={22} fill="#d4af37" fillOpacity={0.15} />
          <h1 className="font-luxury text-2xl font-bold tracking-tight italic">Dyno<span className="text-[#d4af37]">Fun</span></h1>
        </div>
        <div className="flex items-center space-x-3">
          <div className="flex flex-col items-end mr-1">
             <span className="text-[7px] uppercase tracking-widest text-zinc-500 font-bold">Status</span>
             <span className={`text-[8px] font-bold ${isKeyConfigured ? 'text-green-500' : 'text-zinc-600'} uppercase tracking-widest flex items-center gap-1`}>
               <div className={`w-1 h-1 rounded-full ${isKeyConfigured ? 'bg-green-500' : 'bg-zinc-600'}`}></div>
               {isKeyConfigured ? 'AI Online' : 'Offline'}
             </span>
          </div>
          <button onClick={toggleUnits} className="p-2 glass-card rounded-xl text-[#d4af37] hover:bg-zinc-800 transition-all">
            <Globe size={16} />
          </button>
        </div>
      </header>

      <main className="flex-1 overflow-y-auto px-6 py-8 pb-28">
        {!isKeyConfigured && activeTab === AppTab.DASHBOARD && (
          <div className="mb-6 p-5 glass-card rounded-2xl border-zinc-800/50 bg-zinc-900/30 border-l-4 border-l-amber-600">
            <div className="flex items-start space-x-3 mb-3">
              <ShieldAlert className="text-amber-500 shrink-0" size={20} />
              <div className="flex-1">
                <span className="text-amber-500 font-bold uppercase tracking-widest block text-[10px] mb-1">AI Synthesis Required</span>
                <p className="text-[10px] text-zinc-400 font-medium leading-relaxed">
                  The tuner cannot analyze your runs because no API Key was found in your environment. Add an `API_KEY` to Vercel to unlock expert tuning.
                </p>
              </div>
            </div>
            <a 
              href="https://vercel.com" 
              target="_blank" 
              className="flex items-center justify-center space-x-2 w-full py-2.5 bg-zinc-800/50 rounded-xl text-[9px] font-bold uppercase tracking-widest text-[#d4af37] hover:bg-zinc-800 transition-all border border-zinc-700/50"
            >
              <span>Connect to Vercel Dashboard</span>
              <ExternalLink size={10} />
            </a>
          </div>
        )}

        {activeTab === AppTab.DASHBOARD && (
          <div className="space-y-6 animate-in fade-in slide-in-from-bottom-4 duration-1000">
            {isWaitingForLaunch && (
              <div className="fixed inset-0 z-50 flex flex-col items-center justify-center bg-black/95 backdrop-blur-xl p-10 text-center animate-in fade-in zoom-in duration-300">
                <div className="relative w-32 h-32 mb-10">
                   <div className="absolute inset-0 rounded-full border-4 border-[#d4af37]/10"></div>
                   <div className="absolute inset-0 rounded-full border-t-4 border-[#d4af37] animate-spin"></div>
                   <div className="absolute inset-0 flex items-center justify-center">
                      <Zap size={44} className="text-[#d4af37] animate-pulse" />
                   </div>
                </div>
                <h2 className="text-3xl font-luxury font-bold italic text-white mb-2 tracking-tight">Pre-Launch Logic</h2>
                <p className="text-[#d4af37] font-bold uppercase tracking-[0.4em] text-[10px] mb-8 animate-pulse">Awaiting Throttle Input</p>
                <div className="p-8 glass-card rounded-[2.5rem] border-zinc-800/50 w-full mb-10 shadow-2xl bg-gradient-to-b from-white/5 to-transparent">
                   <div className="flex items-center justify-center space-x-4 mb-5">
                      <div className="w-2 h-2 rounded-full bg-red-600 recording-pulse"></div>
                      <span className="text-[10px] font-bold text-zinc-400 uppercase tracking-widest">Staged and Ready</span>
                   </div>
                   <p className="text-[11px] text-zinc-500 leading-relaxed mb-1 font-light tracking-wide italic">"Position device firmly in cockpit."</p>
                   <p className="text-[11px] text-zinc-500 leading-relaxed font-light tracking-wide italic">"Automatic triggering active."</p>
                </div>
                <button 
                  onClick={() => { setIsWaitingForLaunch(false); setIsSimulationMode(false); }}
                  className="px-12 py-4 glass-card rounded-full text-zinc-500 uppercase text-[10px] font-bold tracking-widest border-zinc-800 hover:text-white transition-all active:scale-95"
                >
                  Abort Protocol
                </button>
              </div>
            )}

            <div className="flex justify-between items-center px-2">
              <div className="flex flex-col">
                <span className="text-[10px] uppercase tracking-[0.2em] text-zinc-600 font-bold mb-1">Standard</span>
                <button 
                  onClick={toggleUnits}
                  className="text-xs font-bold text-white flex items-center space-x-1 group"
                >
                  <span className="group-hover:text-[#d4af37] transition-colors">{unitSystem === UnitSystem.METRIC ? 'Metric (SI)' : 'Imperial (US)'}</span>
                  <ChevronRight size={14} className="text-zinc-700" />
                </button>
              </div>
              <div className="text-right">
                <span className="text-[10px] uppercase tracking-[0.2em] text-zinc-600 font-bold block mb-1">Daily Limit</span>
                <span className="text-[10px] font-bold text-[#d4af37] tabular-nums tracking-widest">{dailyRunCount} / {RUN_LIMIT_PER_DAY + unlockedRuns}</span>
              </div>
            </div>

            <div className="grid grid-cols-2 gap-5">
              <Gauge value={dispPower} max={unitSystem === UnitSystem.IMPERIAL ? 800 : 600} label="Current Output" unit={powerUnit} color="#d4af37" />
              <GMeter longG={lastAccelG.current} latG={latG} peakG={peakG} />
            </div>

            {!hasSensorAccess && !isSimulationMode && (
              <div className="p-8 glass-card rounded-[2.5rem] flex flex-col items-center text-center space-y-4 border-zinc-800 bg-gradient-to-br from-[#d4af37]/10 to-transparent">
                <Smartphone className="text-[#d4af37]" size={32} />
                <h3 className="text-xs font-bold uppercase tracking-[0.3em] text-[#d4af37]">Hardware Initialization</h3>
                <p className="text-[10px] text-zinc-500 leading-relaxed max-w-[220px] font-light italic">Unlock high-fidelity telemetry for precise power and vector measurement.</p>
                <button onClick={requestSensorAccess} className="w-full py-4 bg-[#d4af37] text-black font-bold rounded-2xl text-[10px] uppercase tracking-widest hover:brightness-110 shadow-xl transition-all active:scale-95">Enable Telemetry</button>
              </div>
            )}

            <div className="glass-card rounded-[2.5rem] p-10 flex items-center justify-between border-zinc-800/50 relative overflow-hidden group hover:bg-white/[0.03] transition-all">
               <div className="absolute top-0 right-0 p-4 opacity-5 group-hover:opacity-10 transition-opacity"><Maximize2 size={60} className="text-[#d4af37]" /></div>
              <div>
                <div className="text-[10px] uppercase font-bold text-zinc-600 tracking-[0.4em] mb-2">Velocity</div>
                <div className="text-6xl font-light tracking-tighter tabular-nums">
                  {dispSpeed.toFixed(1)}
                  <span className="text-xs ml-2 text-zinc-700 font-bold tracking-widest uppercase italic">{speedUnit}</span>
                </div>
              </div>
              <div className="text-right">
                <div className="text-[10px] uppercase font-bold text-zinc-600 tracking-[0.4em] mb-2">Internal Reals</div>
                <div className="text-2xl font-medium text-[#d4af37] tabular-nums tracking-tight">
                  {Math.round(realtimeData.rpm)}
                  <span className="text-[10px] ml-1 text-zinc-700 font-bold tracking-widest uppercase">RPM</span>
                </div>
              </div>
            </div>

            <div className="grid grid-cols-1 gap-4">
              {isWatchingAd ? (
                 <div className="w-full py-10 glass-card rounded-[2.5rem] flex flex-col items-center justify-center space-y-4 shadow-inner">
                   <div className="relative">
                      <Loader2 className="animate-spin text-[#d4af37]" size={48} />
                      <div className="absolute inset-0 flex items-center justify-center text-[9px] font-bold text-[#d4af37]">AD</div>
                   </div>
                   <span className="text-[11px] font-bold uppercase tracking-[0.4em] text-zinc-700">Curating Sponsor Content...</span>
                 </div>
              ) : !canRun && !isRecording && !isWaitingForLaunch ? (
                <button onClick={watchAd} className="w-full py-10 glass-card rounded-[2.5rem] flex flex-col items-center justify-center space-y-4 group transition-all hover:border-[#d4af37]/40">
                  <div className="p-4 bg-[#d4af37]/10 rounded-2xl group-hover:scale-110 transition-transform"><Lock className="text-[#d4af37]" size={24} /></div>
                  <div className="text-center">
                    <span className="block text-sm font-bold uppercase tracking-[0.3em] text-[#d4af37]">Bonus Vector Sequence</span>
                    <span className="text-[9px] text-zinc-600 uppercase tracking-widest font-medium italic">Witness sponsored media to unlock</span>
                  </div>
                </button>
              ) : (
                <div className="space-y-4">
                  <div className="grid grid-cols-2 gap-4">
                    <button onClick={calibrateSensors} className="py-7 glass-card rounded-[2rem] flex flex-col items-center justify-center space-y-2 text-zinc-600 hover:text-[#d4af37] transition-all group">
                      <Focus size={20} className="group-hover:rotate-90 transition-transform duration-500" />
                      <span className="text-[8px] font-bold uppercase tracking-[0.4em]">Zero Logic</span>
                    </button>
                    <button
                      onClick={isRecording ? stopRecording : () => prepareRun(false)}
                      className={`w-full py-7 rounded-[2rem] flex flex-col items-center justify-center space-y-2 transition-all active:scale-95 shadow-2xl ${
                        isRecording ? 'bg-red-600/10 border border-red-600/40 text-red-500' : 'bg-white text-black'
                      }`}
                    >
                      {isRecording ? <Square size={22} fill="currentColor" /> : <Play size={22} fill="currentColor" />}
                      <span className="text-[8px] font-bold uppercase tracking-[0.4em]">{isRecording ? 'End Pull' : 'Prepare Run'}</span>
                    </button>
                  </div>
                  {!isRecording && !isWaitingForLaunch && (
                    <button onClick={() => prepareRun(true)} className="w-full py-4 border border-dashed border-zinc-800 rounded-[1.5rem] flex items-center justify-center space-x-3 text-zinc-700 hover:text-[#d4af37] transition-all">
                      <Info size={14} />
                      <span className="text-[10px] font-bold uppercase tracking-[0.2em] italic">Launch Virtual Demo Sequence</span>
                    </button>
                  )}
                </div>
              )}
            </div>
          </div>
        )}

        {activeTab === AppTab.SPECS && (
          <div className="space-y-8 animate-in fade-in duration-500 px-1">
            <div className="flex items-center space-x-4 mb-2">
              <div className="p-4 bg-[#d4af37]/10 rounded-2xl"><Settings className="text-[#d4af37]" size={24} /></div>
              <div>
                <h2 className="text-2xl font-luxury font-bold italic">Engineering</h2>
                <p className="text-[10px] text-zinc-600 font-bold uppercase tracking-widest">Technical Spec Portfolio</p>
              </div>
            </div>
            <VehicleForm specs={specs} onUpdate={setSpecs} unitSystem={unitSystem} />
          </div>
        )}

        {activeTab === AppTab.LOGS && (
          <div className="space-y-8 animate-in fade-in duration-500 px-1">
            <div className="flex items-center space-x-4 mb-2">
              <div className="p-4 bg-[#d4af37]/10 rounded-2xl"><History className="text-[#d4af37]" size={24} /></div>
              <div>
                <h2 className="text-2xl font-luxury font-bold italic">Archives</h2>
                <p className="text-[10px] text-zinc-600 font-bold uppercase tracking-widest">Historical Vector Logs</p>
              </div>
            </div>
            {history.length === 0 ? (
              <div className="flex flex-col items-center justify-center py-40 text-zinc-800 space-y-4">
                <Activity size={36} className="opacity-20" />
                <p className="text-[11px] font-bold uppercase tracking-[0.5em] opacity-30 italic">No telemetry data staged</p>
              </div>
            ) : (
              <div className="space-y-6">
                {history.map(run => (
                  <div key={run.id} className="glass-card rounded-[2.5rem] p-8 border-l-2 border-l-[#d4af37] group hover:bg-white/[0.04] transition-all duration-700">
                    <div className="flex justify-between items-start mb-6">
                      <div>
                        <div className="text-[10px] font-bold text-zinc-600 uppercase tracking-[0.2em] mb-1">{new Date(run.timestamp).toLocaleDateString()}</div>
                        <div className="text-4xl font-light tracking-tighter tabular-nums">
                          {convertPower(run.maxPowerHp, unitSystem).toFixed(0)} 
                          <span className="text-xs text-zinc-500 uppercase font-bold ml-2 italic">{powerUnit}</span>
                        </div>
                      </div>
                      <div className="text-right">
                        <div className="text-[10px] font-bold text-zinc-600 uppercase tracking-[0.2em] mb-1 italic">Peak Pull</div>
                        <div className="text-4xl font-light text-[#d4af37] tracking-tighter tabular-nums">
                          {convertTorque(run.maxTorqueNm, unitSystem).toFixed(0)} 
                          <span className="text-xs text-zinc-700 uppercase font-bold ml-2 italic">{getTorqueUnit(unitSystem)}</span>
                        </div>
                      </div>
                    </div>
                    {run.aiAnalysis && (
                      <div className="mt-8 p-7 bg-white/[0.02] rounded-[1.8rem] border border-white/[0.05] relative overflow-hidden">
                        <div className="absolute top-0 right-0 p-4 opacity-5"><Crown size={48} className="text-[#d4af37]" /></div>
                        <div className="flex items-center space-x-2 mb-4">
                           <span className="text-[10px] font-bold uppercase tracking-[0.4em] text-[#d4af37] bg-[#d4af37]/10 px-4 py-1.5 rounded-full">Expert Synthesis</span>
                        </div>
                        <p className="text-[13px] text-zinc-400 leading-relaxed italic font-light">"{run.aiAnalysis}"</p>
                      </div>
                    )}
                  </div>
                ))}
              </div>
            )}
          </div>
        )}

        {activeTab === AppTab.TUNER && (
          <div className="space-y-8 animate-in fade-in duration-500 px-1">
             <div className="flex items-center space-x-4 mb-2">
              <div className="p-4 bg-[#d4af37]/10 rounded-2xl"><TrendingUp className="text-[#d4af37]" size={24} /></div>
              <div>
                <h2 className="text-2xl font-luxury font-bold italic">Visualizer</h2>
                <p className="text-[10px] text-zinc-600 font-bold uppercase tracking-widest">Vector Gradient Suite</p>
              </div>
            </div>
            {history.length > 0 ? (
              <div className="space-y-8">
                <div className="glass-card rounded-[3rem] p-12 h-[420px] relative overflow-hidden bg-gradient-to-b from-white/[0.02] to-transparent">
                   <div className="flex justify-between items-center mb-10">
                      <div className="text-[11px] uppercase font-bold text-zinc-600 tracking-[0.4em] italic">Engine Topology</div>
                      <div className="flex space-x-6">
                         <div className="flex items-center space-x-2"><div className="w-2.5 h-2.5 rounded-full bg-[#d4af37]"></div><span className="text-[9px] font-bold uppercase text-zinc-500">{powerUnit}</span></div>
                      </div>
                   </div>
                   <ResponsiveContainer width="100%" height="80%">
                    <LineChart data={chartData}>
                      <CartesianGrid strokeDasharray="1 10" stroke="#222" vertical={false} />
                      <XAxis dataKey="rpm" stroke="#333" fontSize={10} tickFormatter={(v) => Math.round(v).toString()} axisLine={false} tickLine={false} />
                      <YAxis stroke="#333" fontSize={10} axisLine={false} tickLine={false} />
                      <Tooltip contentStyle={{ backgroundColor: '#0c0c0d', border: '1px solid #222', borderRadius: '20px' }} />
                      <Line type="monotone" dataKey="power" stroke="#d4af37" strokeWidth={4} dot={false} animationDuration={2500} strokeLinecap="round" />
                    </LineChart>
                  </ResponsiveContainer>
                </div>
              </div>
            ) : (
              <div className="flex flex-col items-center justify-center py-40 text-zinc-800 space-y-4">
                <TrendingUp size={36} className="opacity-20" />
                <p className="text-[11px] font-bold uppercase tracking-[0.5em] opacity-30 italic text-center">Charts wait for telemetry sequence</p>
              </div>
            )}
          </div>
        )}
      </main>

      <nav className="fixed bottom-0 left-0 right-0 max-w-md mx-auto glass-card border-t border-zinc-900/40 flex justify-around items-center px-8 z-50 rounded-t-[3.5rem] h-28 shadow-[0_-15px_60px_rgba(0,0,0,0.5)]">
        <NavItem tab={AppTab.DASHBOARD} icon={GaugeIcon} label="Dashboard" />
        <NavItem tab={AppTab.TUNER} icon={TrendingUp} label="Telemetry" />
        <NavItem tab={AppTab.LOGS} icon={History} label="History" />
        <NavItem tab={AppTab.SPECS} icon={Settings} label="Engine" />
      </nav>
    </div>
  );
};

export default App;
