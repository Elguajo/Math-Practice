# Math Practice Kids

> A colorful cross-platform math trainer for children, built with Expo, React Native, and TypeScript.

[![Expo](https://img.shields.io/badge/Expo-56-000020?logo=expo&logoColor=white)](https://expo.dev/)
[![React Native](https://img.shields.io/badge/React%20Native-0.85-61dafb?logo=react&logoColor=111)](https://reactnative.dev/)
[![TypeScript](https://img.shields.io/badge/TypeScript-6-3178c6?logo=typescript&logoColor=white)](https://www.typescriptlang.org/)
[![Tests](https://img.shields.io/badge/Vitest-10%20passing-6e9f18?logo=vitest&logoColor=white)](https://vitest.dev/)
[![Platforms](https://img.shields.io/badge/platforms-iOS%20%7C%20Android%20%7C%20Web-2777ff)](#getting-started)

Math Practice Kids turns arithmetic drills into short, friendly practice sessions. It runs on iOS, Android, and the web, keeps progress on the device, and uses a tested platform-independent math engine under the UI.

## Highlights

- Kid-friendly practice flow with instant feedback and simple explanations.
- Addition, subtraction, multiplication tables, division tables, and mixed foundation practice.
- Local progress tracking for attempts, accuracy, streaks, and mastery per skill.
- Cross-platform Expo app targeting iOS, Android, and web from the same codebase.
- Strict TypeScript core with Vitest coverage for exercise generation, scoring, skips, and corrupted profile recovery.

## Tech Stack

- Expo 56
- React 19
- React Native 0.85
- TypeScript 6
- Vitest
- AsyncStorage

## Getting Started

Install dependencies:

```bash
npm install
```

Run the web app:

```bash
npm run web
```

Run on mobile targets:

```bash
npm run ios
npm run android
```

## Quality Checks

Run the full local verification suite:

```bash
npm run verify
```

Optional Expo checks:

```bash
npx expo install --check
npx expo export --platform web
```

## Project Structure

```text
.
├── App.tsx                                # Cross-platform practice UI
├── src/core/mathPracticeEngine.ts         # Pure math/session/progress engine
├── src/core/__tests__/                    # Vitest coverage for the engine
├── src/storage/profileStore.ts            # Device-local profile persistence
└── src/ui/cartoonTheme.ts                 # Shared visual theme tokens
```

## Learning Model

The app rotates through active skills, tracks mastery per skill, and keeps recent skill history so practice does not feel repetitive. Incorrect answers show an explanation before moving on, while correct answers advance quickly to keep sessions lightweight.

## License

No license has been selected yet.
