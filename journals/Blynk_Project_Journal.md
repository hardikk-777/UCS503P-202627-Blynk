# Blynk Project Journal

**Project:** Blynk, a privacy-first eye strain monitor that runs entirely in the browser
**Course:** UCS503P Software Engineering, TIET Patiala
**Developer:** Hardik (solo project), Roll No. 1024030442
**Duration:** 16 weeks (Aug 03, 2026 to Nov 20, 2026)

| Week | Dates | Focus |
|---|---|---|
| 1 | Aug 03 to Aug 09 | Problem Definition and Eye Strain Research |
| 2 | Aug 10 to Aug 16 | Requirements Gathering |
| 3 | Aug 17 to Aug 23 | Feature Scoping and Repository |
| 4 | Aug 24 to Aug 30 | Technology Evaluation |
| 5 | Aug 31 to Sep 06 | Proposal and Pitch Deck |
| 6 | Sep 07 to Sep 13 | Requirements Specification and UML |
| 7 | Sep 14 to Sep 20 | Data Flow Diagrams and Specification |
| 8 | Sep 21 to Sep 27 | Storage Design and Wireframes |
| 9 | Sep 28 to Oct 04 | Camera Capture and Face Landmarks |
| 10 | Oct 05 to Oct 11 | Blink Detection and Distance Estimation |
| 11 | Oct 12 to Oct 18 | Strain Score and Dashboard |
| 12 | Oct 19 to Oct 25 | Dashboard, Ambient Visual and Mid-Evaluation |
| 13 | Oct 26 to Nov 01 | Break Scheduler and Locked Exercise |
| 14 | Nov 02 to Nov 08 | Gaze Verification, History and Alerts |
| 15 | Nov 09 to Nov 15 | Profiles, Sessions and Testing |
| 16 | Nov 16 to Nov 20 | Real-Camera Testing, Report and Viva |

## Week 1: Problem Definition and Eye Strain Research
*Aug 03, 2026 to Aug 09, 2026*

**Work done**
- Looked into digital eye strain: why blinking drops while staring at a screen, why sitting too close hurts, and the 20-20-20 rule.
- Shortlisted a few project ideas and picked a browser-based eye strain monitor.

**Problems and learnings**
- Hard to separate solid advice from blog noise. Stuck to a few reliable sources.
- Unsure at first whether a webcam can measure anything useful. Needs a quick test.

**Next week:** Write down what the tool should actually do.

## Week 2: Requirements Gathering
*Aug 10, 2026 to Aug 16, 2026*

**Work done**
- Listed what Blynk should do: blink rate, screen distance, an enforced eye break, and local history.
- Decided early that everything runs in the browser and no video or face data leaves the device.

**Problems and learnings**
- Had to keep the scope small enough for one person and one semester.

**Next week:** Scope the features and set up the repository.

## Week 3: Feature Scoping and Repository
*Aug 17, 2026 to Aug 23, 2026*

**Work done**
- Fixed the feature list and dropped extras that did not fit the timeline.
- Forked the course template repository and pushed the first files into the project-proposal folder.

**Problems and learnings**
- Git workflow was new, so I spent time understanding forks, branches and pushing to the right folder.

**Next week:** Compare tech options and start the learning plan.

## Week 4: Technology Evaluation
*Aug 24, 2026 to Aug 30, 2026*

**Work done**
- Compared ways to do face tracking in the browser and chose MediaPipe Face Landmarker because it runs locally and gives eye and iris landmarks.
- Chose React with Vite for the app and IndexedDB for local storage.
- Started the just-in-time learning plan using the web development course, covering only what the project needs next.

**Problems and learnings**
- Followed the 20-minute rule: try a problem on my own for 20 minutes before asking for help.

**Next week:** Scaffold the app and write the proposal.

## Week 5: Proposal and Pitch Deck
*Aug 31, 2026 to Sep 06, 2026*

**Work done**
- Scaffolded the React and Vite project.
- Wrote the project proposal and built the pitch slide deck.

**Problems and learnings**
- Explaining a privacy-first design clearly in one slide took a few rewrites.

**Next week:** Begin the software requirements specification.

## Week 6: Requirements Specification and UML
*Sep 07, 2026 to Sep 13, 2026*

**Work done**
- Started the specification: actors, functional and non-functional requirements, modules.
- Drew the use case diagram and started the class diagram.

**Problems and learnings**
- Keeping module names consistent across the spec and the diagrams. Fixed by using one fixed list of names.

**Next week:** Finish the specification and draw the data flow diagrams.

## Week 7: Data Flow Diagrams and Specification
*Sep 14, 2026 to Sep 20, 2026*

**Work done**
- Drew data flow diagrams at Level 0, 1 and 2.
- Completed the full 17-section specification.

**Problems and learnings**
- Level 2 diagrams needed the processes broken down in more detail than I first wrote.

**Next week:** Design storage and wireframes.

## Week 8: Storage Design and Wireframes
*Sep 21, 2026 to Sep 27, 2026*

**Work done**
- Designed the IndexedDB structure: seven stores for settings, calibration, sessions, snapshots, breaks and daily and weekly summaries.
- Sketched the dashboard, break screen and history screens and picked a visual style.

**Problems and learnings**
- Learned that IndexedDB cannot use a boolean as an index key, so the active flag has to be stored as 1 or 0.

**Next week:** Get the camera and face landmarks working.

## Week 9: Camera Capture and Face Landmarks
*Sep 28, 2026 to Oct 04, 2026*

**Work done**
- Built camera capture with getUserMedia and the permission and error states.
- Integrated the MediaPipe Face Landmarker and drew the landmarks on a preview canvas.

**Problems and learnings**
- Model files load from a CDN, so I added a clear failure state when they cannot load.

**Next week:** Start blink and distance detection.

## Week 10: Blink Detection and Distance Estimation
*Oct 05, 2026 to Oct 11, 2026*

**Work done**
- Implemented blink detection using the eye aspect ratio with a small state machine so one blink counts once.
- Added distance estimation from eye span compared with a calibrated baseline, plus a short calibration step.
- Decided to postpone posture detection until the main features are demo-ready.

**Problems and learnings**
- Got the distance ratio backwards at first. Correct form is current eye span divided by baseline eye span, where above 1 means closer.

**Next week:** Combine the signals into a strain score.

## Week 11: Strain Score and Dashboard
*Oct 12, 2026 to Oct 18, 2026*

**Work done**
- Built the strain score from blink rate, distance and time, with Low, Moderate and High levels.
- Started the dashboard with live gauges.

**Problems and learnings**
- Blinks were undercounted on a slow laptop because frames arrive far apart. Needed a rule for low frame rates.

**Next week:** Finish the dashboard and the ambient visual.

## Week 12: Dashboard, Ambient Visual and Mid-Evaluation
*Oct 19, 2026 to Oct 25, 2026*

**Work done**
- Finished the dashboard with the live camera preview and an ambient visual that reacts to strain.
- Integrated the pieces into a working prototype and prepared for the mid-evaluation.

**Problems and learnings**
- The first ambient visual was far too large and distracting. Reduced it and tied it to the strain level.

**Next week:** Build break enforcement.

## Week 13: Break Scheduler and Locked Exercise
*Oct 26, 2026 to Nov 01, 2026*

**Work done**
- Built the break scheduler with a short notice, a locked full-screen break and a moving target to follow.
- Started on checking that the user actually follows the target with their eyes.

**Problems and learnings**
- Breaks should only trigger at a sensible moment, so the rules combine the time since the last break with the strain level.

**Next week:** Finish gaze verification and add history.

## Week 14: Gaze Verification, History and Alerts
*Nov 02, 2026 to Nov 08, 2026*

**Work done**
- Worked on gaze verification using iris landmarks.
- Added history and trends saved in IndexedDB, with daily and weekly charts.
- Added background alerts and a small floating widget so breaks are not missed on another tab.

**Problems and learnings**
- Browsers pause background tabs, so the break was only noticed after returning to the tab. A background timer and notification fixed this.

**Next week:** Add profiles and session tracking, then test.

## Week 15: Profiles, Sessions and Testing
*Nov 09, 2026 to Nov 15, 2026*

**Work done**
- Added local profiles so people sharing a laptop keep separate data.
- Added named sessions and a Today view with focus time, breaks and a daily goal.
- Wrote unit tests and end-to-end tests with a simulated camera.

**Problems and learnings**
- A real login needs a backend and would break the privacy goal, so profiles stay local and are not a security feature.

**Next week:** Test with a real camera and fix problems.

## Week 16: Real-Camera Testing, Report and Viva
*Nov 16, 2026 to Nov 20, 2026*

**Work done**
- Tested on a real laptop and fixed what I found: the break test was too hard to pass, skipping a break did not restart the interval, and the break started the moment I returned to the tab.
- Wrote the final project report, built the viva deck and prepared the demo.

**Problems and learnings**
- The gaze check still needs more testing with different faces and lighting. The settings let it be made stricter or looser.

**Next week:** Final submission and viva.
