
export enum UnitSystem {
  IMPERIAL = 'IMPERIAL',
  METRIC = 'METRIC'
}

export interface VehicleSpecs {
  id: string;
  name: string;
  weightValue: number; // Stored in the current selected unit (kg or lb)
  dragCoefficient: number;
  frontalAreaM2: number;
  tireDiameterInches: number;
  finalDriveRatio: number;
  gearRatio: number;
  drivetrainLoss: number; // e.g. 0.15 for 15%
}

export interface DataPoint {
  timestamp: number;
  speedMs: number;
  accelerationG: number;
  rpm: number;
  powerHp: number;
  torqueNm: number;
}

export interface DynoRun {
  id: string;
  vehicleId: string;
  timestamp: number;
  data: DataPoint[];
  maxPowerHp: number;
  maxTorqueNm: number;
  zeroToSixty?: number;
  quarterMile?: number;
  weatherInfo?: {
    tempC: number;
    pressureHpa: number;
    humidity: number;
  };
  aiAnalysis?: string;
  unitSystemAtRun: UnitSystem;
}

export enum AppTab {
  DASHBOARD = 'DASHBOARD',
  SPECS = 'SPECS',
  LOGS = 'LOGS',
  TUNER = 'TUNER'
}
