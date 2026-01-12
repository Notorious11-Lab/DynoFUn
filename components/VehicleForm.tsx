
import React from 'react';
import { VehicleSpecs, UnitSystem } from '../types';
import { getMassUnit } from '../services/physicsService';

interface Props {
  specs: VehicleSpecs;
  onUpdate: (specs: VehicleSpecs) => void;
  unitSystem: UnitSystem;
}

export const VehicleForm: React.FC<Props> = ({ specs, onUpdate, unitSystem }) => {
  const handleChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const { name, value } = e.target;
    onUpdate({
      ...specs,
      [name]: name === 'name' ? value : parseFloat(value) || 0,
    });
  };

  const fields = [
    { name: 'name', label: 'Model Designation', type: 'text' },
    { name: 'weightValue', label: `Unladen Weight (${getMassUnit(unitSystem)})`, type: 'number' },
    { name: 'dragCoefficient', label: 'Coefficient of Drag (Cd)', type: 'number', step: '0.01' },
    { name: 'frontalAreaM2', label: 'Frontal Aspect (m²)', type: 'number', step: '0.1' },
    { name: 'tireDiameterInches', label: 'Rolling Diameter (in)', type: 'number' },
    { name: 'finalDriveRatio', label: 'Final Drive Ratio', type: 'number', step: '0.01' },
    { name: 'gearRatio', label: 'Test Gear Ratio', type: 'number', step: '0.01' },
    { name: 'drivetrainLoss', label: 'Transmission Loss (%)', type: 'number', step: '0.01' },
  ];

  return (
    <div className="space-y-6 animate-in fade-in duration-700">
      <div className="grid grid-cols-1 gap-6">
        {fields.map((field) => (
          <div key={field.name} className="flex flex-col space-y-2 group">
            <label className="text-[10px] font-bold text-zinc-500 uppercase tracking-[0.2em] group-focus-within:text-[#d4af37] transition-colors">{field.label}</label>
            <input
              type={field.type}
              name={field.name}
              value={field.name === 'drivetrainLoss' ? (specs[field.name as keyof VehicleSpecs] as number) * 100 : specs[field.name as keyof VehicleSpecs] as string | number}
              onChange={(e) => {
                if (field.name === 'drivetrainLoss') {
                  onUpdate({ ...specs, drivetrainLoss: parseFloat(e.target.value) / 100 });
                } else {
                  handleChange(e);
                }
              }}
              step={field.step}
              className="bg-zinc-900/50 border border-zinc-800 rounded-2xl p-4 text-white focus:border-[#d4af37] focus:bg-zinc-900 outline-none transition-all placeholder:text-zinc-700 text-sm font-light tracking-wide"
            />
          </div>
        ))}
      </div>
      <div className="p-6 glass-card rounded-3xl border-zinc-800/50 bg-gradient-to-r from-[#d4af37]/5 to-transparent">
        <p className="text-[10px] text-zinc-500 leading-relaxed">
          <span className="text-[#d4af37] font-bold uppercase tracking-widest mr-2">Note:</span>
          For optimal telemetry accuracy, utilize a gear with a 1:1 ratio (typically 4th or 5th) and ensure device is mounted firmly.
        </p>
      </div>
    </div>
  );
};
