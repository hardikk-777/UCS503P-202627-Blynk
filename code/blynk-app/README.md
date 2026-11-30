# Blynk — privacy-first eye strain monitor

Runs entirely in the browser. Webcam frames are analysed on your device with MediaPipe Face Landmarker (WebAssembly) and are never stored or sent anywhere.

## Run it
```bash
npm install
npm run dev        # http://localhost:5173  (use Chrome)
npm test           # unit tests for the engine and the IndexedDB layer
npm run build      # static files in dist/ (works on GitHub Pages, Netlify, Vercel)
```
The first load downloads the MediaPipe runtime (jsDelivr) and the face model (Google storage). After that the browser caches them.

## Where things are (matches the specification)
| Spec module | File |
|---|---|
| Camera Capture Module | `src/core/CameraCapture.js` |
| Model Loader | `src/core/ModelLoader.js` |
| Face Landmark Detector | `src/core/FaceLandmarkDetector.js` |
| Blink Detector | `src/core/BlinkDetector.js` |
| Distance Estimator | `src/core/DistanceEstimator.js` |
| Strain Analyzer | `src/core/StrainAnalyzer.js` |
| Break Controller | `src/core/BreakController.js` |
| Gaze Verification Module | `src/core/GazeVerifier.js` |
| Local Storage Service | `src/services/LocalStorageService.js` |
| MonitoringSessionContext, App | `src/context/MonitoringSessionContext.jsx`, `src/App.jsx` |
| Dashboard / Ambient Visual / History and Trends / Calibration / Settings | `src/components/*.jsx` |

All thresholds, weights and URLs live in `src/config.js`.

## Notes
- Distance is `currentEyeSpan / baselineEyeSpan`. Above 1 means closer than at calibration.
- Gaze verification is an initial design and has not been tuned with real faces. If breaks fail too often, raise "Gaze tolerance" in Settings. After 3 failed attempts a "Skip this break" button appears (saved as unverified, 5 minute snooze) so nobody is ever locked out.
- "Preview break" on the dashboard starts the break flow on demand, for demos.
- Calibration finishes at 90 samples, or at 10 s with at least 30 samples (slow computers).
- `tests/e2e.cjs` is a browser test using a fake camera and a stub landmarker (`window.__BLYNK_LANDMARKER_FACTORY__`).
