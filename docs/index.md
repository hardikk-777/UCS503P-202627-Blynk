# Blynk: Browser-Based Eye Strain Monitor

*Privacy-first, on-device wellness tracking · UCS503P Software Engineering*

[Repository](https://github.com/hardikk-777/UCS503P-202627-Blynk)

---

## 👤 Academic & project profile

| Contribution area | Team member | Roll No |
| --- | --- | --- |
| Full-stack development (solo project) | Hardik Chandna | 1024030442 |

## 📌 Executive overview

Long screen sessions quietly reduce blink rate and make people sit too close to the screen, leading to digital eye strain over time. Existing break-reminder tools are passive timers with no way to verify that a user actually rested their eyes. Blynk addresses this with real-time, on-device blink and screen-distance tracking, and an eye-exercise break that only unlocks once it is genuinely completed. No video frame or facial image ever leaves the user's device or is stored.

## ✨ Key capabilities

**Live blink and distance tracking**: on-device facial landmark detection calculates blink rate and estimated screen distance from the webcam feed, using MediaPipe's Face Landmarker model running entirely in the browser via WebAssembly. A short calibration sets the user's own distance baseline.

**Strain score**: blink rate, screen distance and time since the last break are combined into a live Low, Moderate or High strain level.

**Verified break enforcement**: a locked break screen shows a moving target that the user must follow with their eyes. Live gaze tracking from iris landmarks confirms it before the screen unlocks.

**Sessions and daily focus tracking**: users start named sessions, and a Today view shows focus time against a daily goal, breaks verified, average strain and a day streak.

**Break alerts**: a browser notification, a soft chime and a flashing tab title tell the user a break is due while they are on another tab, plus an optional small floating widget with strain, blink rate and the break timer.

**Local history and profiles**: daily and weekly trends are stored in the browser's own IndexedDB. Separate local profiles keep each person's history, settings and calibration apart on a shared computer.

**Dashboard and ambient visual**: a Framer Motion dashboard with live gauges, and a Three.js ambient visual that reacts to the current strain level.

## 🏗️ System architecture

```
Browser webcam (getUserMedia)
        ↓
MediaPipe Face Landmarker (WASM, on-device)
        ↓
Blink Detector · Distance Estimator · Strain Analyzer · Break Controller · Gaze Verification
        ↓
Dashboard (React + Framer Motion) · Ambient visual (Three.js) · History (IndexedDB + D3.js)
```

No backend server is used for any feature. All inference and storage happen on the user's own device, and only derived metrics such as blink rate and strain scores are saved locally.

## 🚀 Final implementation

The finished application includes:

1. Live webcam feed processed in the browser with MediaPipe's pretrained Face Landmarker (478 landmarks including the iris).
2. Blink detection using the eye aspect ratio, and screen distance estimation against a calibrated baseline.
3. Strain score, dashboard and ambient visual.
4. Locked eye-exercise breaks with gaze verification, and background break alerts.
5. Session tracking, local history and trends, local profiles and a floating widget.
6. Unit tests and automated end-to-end tests using a simulated camera.

**To run locally:**
```
cd code/blynk-app
npm install
npm run dev
```
Open `http://localhost:5173` and allow camera access.

## 📐 Formal engineering deliverables

| Deliverable | Description | Access |
| --- | --- | --- |
| Project proposal | Problem definition, scope, and methodology | [View PDF](https://github.com/hardikk-777/UCS503P-202627-Blynk/blob/master/project-proposal/blynk_final_proposal.pdf) |
| UML use case diagram | Actor and use case modelling with include/extend relationships | [View diagram](https://github.com/hardikk-777/UCS503P-202627-Blynk/blob/master/docs/diagrams/Use%20Case%20Diagram/Use%20Case%20Diagram.pdf) |
| Data flow diagrams | Context, Level 1, and Level 2 process decomposition | [Combined](https://github.com/hardikk-777/UCS503P-202627-Blynk/blob/master/docs/diagrams/DFD%20Diagrams/DFD%20Diagrams%20Combined.pdf) · [Level 0](https://github.com/hardikk-777/UCS503P-202627-Blynk/blob/master/docs/diagrams/DFD%20Diagrams/DFD%20Level%200.pdf) · [Level 1](https://github.com/hardikk-777/UCS503P-202627-Blynk/blob/master/docs/diagrams/DFD%20Diagrams/DFD%20level%201.pdf) · [Level 2](https://github.com/hardikk-777/UCS503P-202627-Blynk/blob/master/docs/diagrams/DFD%20Diagrams/DFD%20Level%202.pdf) |
| Entity-relationship diagram | Local data model for metrics, break events, and history | [View diagram](https://github.com/hardikk-777/UCS503P-202627-Blynk/blob/master/docs/diagrams/ER%20Diagram/ER%20Diagram.pdf) |
| Activity / swimlane diagram | User and System workflow through detection, break, and verification | [View diagram](https://github.com/hardikk-777/UCS503P-202627-Blynk/blob/master/docs/diagrams/Activity%20Diagram/activity%20diagram%20overall%20.pdf) |
| Class diagram | Classes, attributes, methods and relationships of the core modules | [View diagram](https://github.com/hardikk-777/UCS503P-202627-Blynk/blob/master/docs/diagrams/Class%20Diagram/class%20diagram.pdf) |
| Sequence diagram | Message flow between the user, modules and storage | [View diagram](https://github.com/hardikk-777/UCS503P-202627-Blynk/blob/master/docs/diagrams/Sequence%20Diagram/Sequence%20Diagram.pdf) |
| Collaboration diagram | Object interactions for the main workflows | [View diagram](https://github.com/hardikk-777/UCS503P-202627-Blynk/blob/master/docs/diagrams/Collaboration%20Diagram/collaboration%20diagram%20.pdf) |
| Deployment diagram | Browser, static hosting and CDN-loaded model components | [View diagram](https://github.com/hardikk-777/UCS503P-202627-Blynk/blob/master/docs/diagrams/Deployment%20Diagram/deployment%20diagram.pdf) |
| Gantt chart | 16-week development schedule | [View chart](https://github.com/hardikk-777/UCS503P-202627-Blynk/blob/master/docs/Blynk_Gantt_Chart_16_Weeks.pdf) |
| Project journal | Week-by-week progress log for all 16 weeks | [View journal](https://github.com/hardikk-777/UCS503P-202627-Blynk/blob/master/docs/Blynk_Project_Journal.md) |
| Progress presentation | Introduction, background, methodology, and current results | [View PDF](diagrams/BlynkPresentation.pdf) |
| Mid-semester report | Full prototype-stage evaluation report | [View PDF](https://github.com/hardikk-777/UCS503P-202627-Blynk/blob/master/project-report-prototype-stage/blynk_midsem_report.pdf) |

## 📅 Project roadmap

| Stage | Scope | Status |
| --- | --- | --- |
| Requirements & modelling | Proposal, UML, DFD, ER, activity, class, sequence, collaboration and deployment diagrams, Gantt chart | Completed |
| Core detection pipeline | Webcam feed, landmark tracking, blink detection, distance estimation and calibration | Completed |
| Prototype implementation | Strain score, dashboard, ambient visual, break enforcement, gaze verification, history | Completed |
| Final delivery | Alerts, floating widget, profiles, session tracking, testing, final report | Completed |

## 🔭 Future work

- Posture detection, postponed to keep the core features reliable.
- A browser extension version for always-on background monitoring.
- Optional accounts and cloud sync, which would need a backend and would change the privacy model.

---

**Blynk** · Software Engineering Project · Academic Year 2026–27
Thapar Institute of Engineering and Technology, Patiala
