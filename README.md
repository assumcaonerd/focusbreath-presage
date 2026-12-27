# FocusBreath

A bio-reactive breathing companion for the desktop. FocusBreath uses a webcam and the [Presage SmartSpectra SDK](https://github.com/Presage-Security/SmartSpectra) to read breathing and pulse rate without wearables, and turns them into a simple visual cue: a blue orb for a calm rhythm, a larger pink orb when breathing speeds up.

Built for the **Presage SmartSpectra SDK Challenge: Round Two**, category *Best Accessibility or Wellbeing Use*.

> **Wellbeing support only.** FocusBreath is not a medical device and does not diagnose, treat, or monitor any condition. FocusBreath has not been cleared or approved by the FDA. Do not use the readings for medical decisions.

## How it works

| Signal | What the app does |
| --- | --- |
| Breathing up to 18 RPM | Blue orb, "Calm rhythm" |
| Breathing above 18 RPM | Larger pink orb, "Faster rhythm", and a prompt to inhale slowly |
| Pulse | Shown in BPM next to breathing |

The 18 RPM threshold is a design choice for visual feedback, not a clinical cutoff.

The app never invents a reading. Each vital is in one of these states:

- **Sensing**: no usable signal yet. Pulse needs about 12 seconds of good signal and breathing about 30.
- **`~72 BPM`, "Estimate"**: the SDK returned a value below its own accuracy threshold.
- **`72 BPM`, "Live"**: the SDK marked the reading as stable.

If a signal disappears for 10 seconds, the old number is removed.

### Accessibility

- Hands-free during a session, with no wearable needed.
- Every state is written in text, so color is never the only cue.
- Status messages are announced to screen readers.
- Orb animation is turned off when the system asks for reduced motion.

## Setup

Requirements: Node.js 20 or later, a webcam, and a Presage API key from [physiology.presagetech.com](https://physiology.presagetech.com/auth/login). The SDK supports Windows x64, macOS Apple Silicon, and Linux x64/ARM64. FocusBreath was developed on Windows 11.

```bash
npm install
```

Create a `.env` file in the project root:

```
PRESAGE_API_KEY=your_key_here
```

Then run:

```bash
npm start
```

`.env` is listed in `.gitignore`. Never commit your key.

### Getting a good reading

- Put even light on your face, and avoid a bright window behind you.
- Keep one face centered, with your upper chest visible.
- Keep the camera and your body still, and avoid talking.

## Privacy and consent

- The camera stays off until you tick the consent box and press **Start Session**.
- **Stop Camera** ends the session and releases the camera.
- FocusBreath does not save video or biometric readings to disk. Readings are kept in memory only during the session.
- SDK telemetry is disabled (`enableTelemetry: false`).
- The SDK needs an internet connection to authenticate the API key with Presage. It may cache its own technical files locally.

## SmartSpectra integration

| File | Role |
| --- | --- |
| `main.js` | Creates the window and loads the API key from `.env` |
| `preload.js` | Runs the SDK, requests metrics, and decodes readings |
| `renderer.js` | Consent flow, vital states, and orb feedback |

Pulse has to be requested explicitly, because `defaultSupportedMetrics` covers breathing only:

```js
requestedMetrics: [...breathingMetrics, MetricType.PULSE_RATE]
```
