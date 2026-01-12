# 🏎️ DynoFun - Setup Guide

This app uses **Local Storage** (data stays on your phone!) and **Google Gemini** for the AI Tuner.

## 🚀 How to Deploy to Vercel

1. **GitHub**: Upload these files to a new GitHub repository.
2. **Vercel**: Go to [vercel.com](https://vercel.com) and click **"Add New"** > **"Project"**.
3. **⚠️ Crucial: Project Name**:
   - Vercel might give an error if the project name has spaces or capital letters.
   - **Constraint**: Up to 100 lowercase letters, digits, and the characters `.`, `_`, and `-`.
   - **Good**: `dynofun-v1`, `my.dyno.app`, `dyno_run_100`
   - **Bad**: `My Dyno App` (no spaces!), `Dyno!App` (no symbols!)
4. **Environment Variables (The "Database")**:
   - Before clicking Deploy, find the **Environment Variables** section.
   - Add:
     - **Key**: `API_KEY`
     - **Value**: (Paste your Gemini API Key from Google AI Studio)
5. **Deploy**: Click the "Deploy" button.

## 📱 Mobile Setup
1. Open your Vercel URL on your smartphone.
2. iOS: Tap **Share** -> **Add to Home Screen**.
3. Android: Tap **Menu** -> **Add to Home Screen**.
4. Launch the app from your home screen and **Allow Motion/Sensor** access.

## 🛠️ Troubleshooting
- **Build Failed?**: Ensure `package.json` includes `@vitejs/plugin-react` and `@types/node`.
- **Sensors Not Moving?**: Make sure you are using `https://` (Vercel does this by default) and have granted permission.
- **AI Synthesis bypass**: Double-check your `API_KEY` is correctly spelled in Vercel Project Settings.
