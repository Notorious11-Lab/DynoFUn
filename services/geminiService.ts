
import { GoogleGenAI } from "@google/genai";
import { DynoRun, VehicleSpecs } from "../types";

export const analyzePerformance = async (
  run: DynoRun,
  specs: VehicleSpecs,
  previousRun?: DynoRun
): Promise<string> => {
  // Always use a fresh instance to ensure correct API key usage
  const ai = new GoogleGenAI({ apiKey: process.env.API_KEY });
  
  const prompt = `
    Act as a professional automotive performance engineer and tuner.
    Analyze this dyno run data for a ${specs.name}.
    
    Current Stats:
    - Max Power: ${run.maxPowerHp.toFixed(1)} HP
    - Max Torque: ${run.maxTorqueNm.toFixed(1)} Nm
    - 0-60 mph: ${run.zeroToSixty?.toFixed(2) || 'N/A'} s
    - 1/4 Mile: ${run.quarterMile?.toFixed(2) || 'N/A'} s
    
    ${previousRun ? `
    Comparison to previous run:
    - Delta HP: ${(run.maxPowerHp - previousRun.maxPowerHp).toFixed(1)}
    - Delta Torque: ${(run.maxTorqueNm - previousRun.maxTorqueNm).toFixed(1)}
    ` : 'No previous run data for comparison.'}

    Provide a concise technical summary (3-4 sentences) on:
    1. The power delivery characteristics.
    2. Potential areas for improvement (e.g., ignition timing, boost control, intake).
    3. How the ambient weather (Temp: ${run.weatherInfo?.tempC}°C) might have affected the result.
    Keep it professional and high-octane.
  `;

  try {
    // Using gemini-3-pro-preview for complex reasoning and technical analysis tasks
    const response = await ai.models.generateContent({
      model: 'gemini-3-pro-preview',
      contents: prompt,
    });
    // Extract text directly from property .text as per guidelines
    return response.text || "Analysis unavailable.";
  } catch (error) {
    console.error("Gemini Analysis Error:", error);
    return "Error generating AI analysis.";
  }
};
