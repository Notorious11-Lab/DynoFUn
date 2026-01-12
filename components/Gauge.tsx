
import React from 'react';

interface GaugeProps {
  value: number;
  max: number;
  label: string;
  unit: string;
  color: string;
}

export const Gauge: React.FC<GaugeProps> = ({ value, max, label, unit, color }) => {
  const percentage = Math.min(100, (value / max) * 100);
  const circumference = 2 * Math.PI * 40;
  const offset = circumference - (percentage / 100) * circumference;

  return (
    <div className="flex flex-col items-center justify-center p-4 glass-card rounded-3xl w-full aspect-square relative overflow-hidden group">
      <div className="absolute inset-0 bg-gradient-to-br from-white/5 to-transparent pointer-events-none"></div>
      <svg className="w-full h-full transform -rotate-90">
        <circle
          cx="50%"
          cy="50%"
          r="40"
          className="stroke-zinc-800"
          strokeWidth="4"
          fill="transparent"
        />
        <circle
          cx="50%"
          cy="50%"
          r="40"
          stroke={color || "#d4af37"}
          strokeWidth="4"
          fill="transparent"
          strokeDasharray={circumference}
          strokeDashoffset={offset}
          strokeLinecap="round"
          className="transition-all duration-700 ease-out"
        />
      </svg>
      <div className="absolute inset-0 flex flex-col items-center justify-center pt-2">
        <span className="text-3xl font-light tracking-tight">{value.toFixed(0)}</span>
        <span className="text-[9px] uppercase tracking-[0.2em] opacity-40 font-semibold">{unit}</span>
      </div>
      <div className="absolute bottom-4 text-[9px] font-bold uppercase tracking-[0.3em] text-zinc-500">{label}</div>
    </div>
  );
};
