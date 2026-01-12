
import { VehicleSpecs, DataPoint, UnitSystem } from '../types';

const GRAVITY = 9.80665;
const ROLLING_RESISTANCE_COEFF = 0.015;

export const convertMass = (val: number, to: UnitSystem): number => {
  return to === UnitSystem.IMPERIAL ? val * 2.20462 : val / 2.20462;
};

export const convertPower = (hp: number, to: UnitSystem): number => {
  return to === UnitSystem.METRIC ? hp * 0.7457 : hp;
};

export const convertTorque = (nm: number, to: UnitSystem): number => {
  return to === UnitSystem.IMPERIAL ? nm * 0.73756 : nm;
};

export const convertSpeed = (ms: number, to: UnitSystem): number => {
  return to === UnitSystem.IMPERIAL ? ms * 2.23694 : ms * 3.6;
};

export const getPowerUnit = (system: UnitSystem) => system === UnitSystem.IMPERIAL ? 'HP' : 'kW';
export const getTorqueUnit = (system: UnitSystem) => system === UnitSystem.IMPERIAL ? 'lb-ft' : 'Nm';
export const getSpeedUnit = (system: UnitSystem) => system === UnitSystem.IMPERIAL ? 'MPH' : 'KM/H';
export const getMassUnit = (system: UnitSystem) => system === UnitSystem.IMPERIAL ? 'lb' : 'kg';

export const calculateInstantaneousMetrics = (
  speedMs: number,
  accelG: number,
  specs: VehicleSpecs,
  unitSystem: UnitSystem,
  weather = { tempC: 25, pressureHpa: 1013 }
): Omit<DataPoint, 'timestamp'> => {
  // Convert mass to kg for standard physics calculations if input was imperial
  const massKg = unitSystem === UnitSystem.IMPERIAL ? specs.weightValue / 2.20462 : specs.weightValue;
  
  // F = m * a (a in m/s^2)
  const fAccel = massKg * (accelG * GRAVITY);
  
  // Aerodynamic Drag: Fd = 0.5 * rho * v^2 * Cd * A
  const rho = weather.pressureHpa / (2.8705 * (weather.tempC + 273.15));
  const fDrag = 0.5 * rho * Math.pow(speedMs, 2) * specs.dragCoefficient * specs.frontalAreaM2;
  
  // Rolling Resistance: Fr = Crr * m * g
  const fRolling = ROLLING_RESISTANCE_COEFF * massKg * GRAVITY;
  
  const fTotal = fAccel + fDrag + fRolling;

  // Power (Watts) = Force * Velocity
  const powerWatts = fTotal * speedMs;
  
  // Adjust for drivetrain loss to get Crank Power
  const crankPowerWatts = powerWatts / (1 - specs.drivetrainLoss);
  
  // Convert to HP (Internal standard is HP for data storage consistency)
  const powerHp = crankPowerWatts / 745.7;

  // RPM Calculation (Tire diameter is always in inches in specs for industry standard)
  const tireCircumferenceM = (specs.tireDiameterInches * 0.0254) * Math.PI;
  const totalRatio = specs.finalDriveRatio * specs.gearRatio;
  const rpm = (speedMs * 60 * totalRatio) / tireCircumferenceM;

  // Torque (Nm) (Internal standard is Nm for data storage consistency)
  const torqueNm = rpm > 0 ? (crankPowerWatts * 60) / (2 * Math.PI * rpm) : 0;

  return {
    speedMs,
    accelerationG: accelG,
    rpm,
    powerHp: Math.max(0, powerHp),
    torqueNm: Math.max(0, torqueNm)
  };
};
