
import React from 'react';

interface GMeterProps {
  longG: number; 
  latG: number;  
  peakG: { long: number; lat: number };
}

export const GMeter: React.FC<GMeterProps> = ({ longG, latG, peakG }) => {
  const scale = 30;
  const centerX = 60;
  const centerY = 60;

  // Real-time dot position logic
  const dotX = centerX + latG * scale;
  const dotY = centerY - longG * scale;

  // Peak history markers
  const peakX = centerX + peakG.lat * scale;
  const peakY = centerY - peakG.long * scale;

  const totalG = Math.sqrt(longG * longG + latG * latG);

  // Sub-pixel rotation parallax for luxury feel
  const tiltX = (latG * 6).toFixed(1);
  const tiltY = (longG * 6).toFixed(1);

  return (
    <div className="flex flex-col items-center justify-center p-6 glass-card rounded-[2.5rem] w-full aspect-square relative overflow-hidden group shadow-2xl bg-gradient-to-tr from-white/[0.01] to-transparent border-zinc-800/50">
      <div className="absolute inset-0 bg-gradient-to-br from-[#d4af37]/5 to-transparent pointer-events-none opacity-50"></div>
      
      <div className="text-[8px] uppercase font-bold text-zinc-600 tracking-[0.4em] absolute top-6 left-8 flex items-center gap-2 italic">
        <div className="w-1.5 h-1.5 rounded-full bg-[#d4af37] animate-pulse shadow-[0_0_10px_rgba(212,175,55,0.4)]"></div>
        Vector Matrix
      </div>
      
      <div 
        className="relative transition-transform duration-300 ease-out"
        style={{ transform: `perspective(600px) rotateX(${tiltY}deg) rotateY(${tiltX}deg)` }}
      >
        <svg width="120" height="120" viewBox="0 0 120 120" className="opacity-100">
          {/* Circular Grids with High Precision */}
          <circle cx="60" cy="60" r="15" fill="none" stroke="#1a1a1c" strokeWidth="0.5" strokeDasharray="3 6" />
          <circle cx="60" cy="60" r="30" fill="none" stroke="#222" strokeWidth="0.5" />
          <circle cx="60" cy="60" r="45" fill="none" stroke="#1a1a1c" strokeWidth="0.5" strokeDasharray="3 6" />
          <circle cx="60" cy="60" r="60" fill="none" stroke="#333" strokeWidth="1.2" className="opacity-40" />
          
          <line x1="0" y1="60" x2="120" y2="60" stroke="#151517" strokeWidth="0.6" />
          <line x1="60" y1="0" x2="60" y2="120" stroke="#151517" strokeWidth="0.6" />
          
          {/* Axis Markings */}
          <text x="62" y="32" fontSize="5" fill="#555" fontWeight="bold" tracking-widest>1.0G</text>
          <text x="92" y="58" fontSize="5" fill="#555" fontWeight="bold" textAnchor="middle" tracking-widest>1.0G</text>

          {/* Peak Persistence Shadow */}
          <circle
            cx={peakX}
            cy={peakY}
            r="3"
            fill="rgba(212, 175, 55, 0.1)"
            className="transition-all duration-1000 ease-out"
            style={{ filter: 'blur(1px)' }}
          />

          {/* High Intensity Active Vector */}
          <circle
            cx={dotX}
            cy={dotY}
            r="5"
            className="fill-[#d4af37]"
            style={{ 
              transition: 'all 0.08s linear', 
              filter: 'drop-shadow(0 0 12px rgba(212,175,55,1))' 
            }}
          />
          
          <line 
            x1="60" y1="60" x2={dotX} y2={dotY} 
            stroke="rgba(212, 175, 55, 0.3)" 
            strokeWidth="2" 
            strokeLinecap="round"
            className="transition-all duration-150 ease-out"
          />
        </svg>
      </div>

      <div className="absolute bottom-6 flex w-full px-8 justify-between items-end">
        <div className="flex flex-col">
          <span className="text-[7px] text-zinc-700 font-bold uppercase tracking-[0.3em] mb-1 italic">Magnitude</span>
          <span className="text-base font-light text-white tabular-nums tracking-tighter">{totalG.toFixed(2)}</span>
        </div>
        <div className="flex space-x-6 text-[10px] font-bold">
          <div className="flex flex-col items-center">
             <span className="text-[#d4af37] tabular-nums tracking-tighter">{(longG >= 0 ? '+' : '')}{longG.toFixed(2)}</span>
             <span className="text-[6px] text-zinc-800 uppercase tracking-widest font-bold">Long</span>
          </div>
          <div className="flex flex-col items-center">
             <span className="text-zinc-300 tabular-nums tracking-tighter">{(latG >= 0 ? '+' : '')}{latG.toFixed(2)}</span>
             <span className="text-[6px] text-zinc-800 uppercase tracking-widest font-bold">Lat</span>
          </div>
        </div>
      </div>
    </div>
  );
};
