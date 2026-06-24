# Expression Prism

> **Where your face becomes the canvas.**

An interactive generative art installation that transforms your facial expressions into a living, breathing 3D visual in real time — running entirely in the browser, with no data ever leaving your device.

---

## How It Works

```
Your Face
   │
   ▼
┌─────────────────────────────┐
│  1. Camera Capture          │  Raw video stream via browser MediaDevices API
└─────────────────────────────┘
   │
   ▼
┌─────────────────────────────┐
│  2. ML Face Analysis        │  Google MediaPipe FaceLandmarker (runs on GPU, in-browser)
│     478 facial landmarks    │  + 52 facial blendshape scores
└─────────────────────────────┘
   │
   ▼
┌─────────────────────────────┐
│  3. Emotion Extraction      │  Custom heuristics map blendshapes → emotion values
│     Smile / Sad+Angry /     │  (Dead-zone filtered, lerp-smoothed)
│     Neutral                 │
└─────────────────────────────┘
   │
   ▼
┌─────────────────────────────┐
│  4. GLSL Shader Uniforms    │  Emotion values injected into GPU shader at 60fps
│     (time, smile,           │  without React re-renders
│      sadAngry)              │
└─────────────────────────────┘
   │
   ▼
┌─────────────────────────────┐
│  5. 3D Visual Output        │  React Three Fiber scene renders a displaced sphere
│     Iridescent Aura         │  with custom vertex + fragment GLSL shaders
└─────────────────────────────┘
```

---

## Stage 1 — Camera Capture

The browser's `MediaDevices.getUserMedia()` API requests camera access. The raw video stream is piped into a hidden `<video>` element. **No video is recorded or transmitted** — it is consumed frame-by-frame, entirely in local memory.

---

## Stage 2 — Machine Learning Face Analysis

Each video frame is processed by **Google MediaPipe FaceLandmarker**, a state-of-the-art facial geometry model running on the device's GPU via WebAssembly.

It produces two types of output per frame:

| Output | What it is |
|---|---|
| **478 Face Landmarks** | 3D coordinate positions of specific points across the face (eyes, lips, nose, chin, brows, etc.) |
| **52 Blendshape Scores** | Floating-point values (0.0–1.0) for named micro-expressions, e.g. `mouthSmileLeft`, `browDownRight`, `mouthFrownLeft` |

The blendshape scores are the core input for emotion detection — they represent what the neural network "sees" on your face.

---

## Stage 3 — Emotion Extraction

A custom heuristic maps the raw blendshape scores onto three emotion axes:

### 😊 Smile
```
smileScore = average(mouthSmileLeft, mouthSmileRight)
rawSmile   = max(0, smileScore − 0.10) × 3.5
```
A **dead zone** of `0.10` filters out resting-face noise before amplification.

### 😡 Sad / Angry
```
rawSadAngry =
  max(0, browDown   − 0.25) × 4.0   ← furrowed brows
  max(0, frown      − 0.10) × 6.0   ← pulled-down mouth corners
  max(0, mouthPress − 0.12) × 3.0   ← pressed/tight lips
```
Each signal has its own dead-zone threshold tuned to the typical noise floor of a resting face, preventing a natural expression from triggering the angry state.

### 😐 Neutral
```
neutral = 1.0 − smile − sadAngry
```

### Mutual Suppression
If `sadAngry > smile`, smile is zeroed (and vice versa), preventing contradictory simultaneous states.

### Temporal Smoothing
Values are linearly interpolated (lerped) each frame toward the target, so transitions are gradual:

| Emotion | Lerp Factor | Feel |
|---|---|---|
| Smile | `0.05` | Very slow, soft, warm fade |
| Sad/Angry | `0.10` | Faster onset for dramatic chaos effect |

---

## Stage 4 — GPU Shader Uniforms

Three uniform variables are passed into the GLSL shader on every frame:

| Uniform | Type | Description |
|---|---|---|
| `time` | `float` | Elapsed seconds since load — drives continuous animation |
| `smile` | `float` (0–1) | Current interpolated smile intensity |
| `sadAngry` | `float` (0–1) | Current interpolated sad/angry intensity |

This happens inside a React Three Fiber `useFrame` hook, bypassing React's virtual DOM entirely so the GPU is updated at 60fps with zero rendering overhead.

---

## Stage 5 — The Visual (GLSL Shaders)

The visual is a high-resolution sphere (128×128 segments) rendered with a fully custom GLSL material.

### Vertex Shader — Physical Deformation

The geometry is physically displaced using **3D Simplex Noise** — an algorithm that produces smooth, organic random motion. Each vertex is pushed outward along its normal vector by a noise value that changes according to the current emotional state:

| Expression | Noise Speed | Noise Scale | Displacement |
|---|---|---|---|
| **Neutral** | Slow (`×0.2`) | Medium | Moderate (`×0.2`) — calm, flowing |
| **Smile** | Gentle (`×0.1`) | Low (soft blobs) | Wide range (`×0.6`) — expansive, buoyant |
| **Sad/Angry** | Fast (`×1.5`) | High (chaotic) | Sharp spikes (`×0.4`) — erratic, unstable |

### Fragment Shader — Colour & Iridescence

A **Fresnel effect** computes the angle between each surface point and the camera. Surfaces facing away from the camera receive a glowing rim light, creating the holographic, glass-like appearance.

| Expression | Base Colours | Edge / Rim |
|---|---|---|
| **Neutral** | Deep blues, mint greens | Soft sky blue |
| **Smile** | Warm whites, peach, pale gold | Bright warm white |
| **Sad/Angry** | Near-black, deep violet | Dark crimson red |

---

## Tech Stack

| Layer | Technology |
|---|---|
| Framework | [Next.js](https://nextjs.org) (Client Component) |
| ML Model | [Google MediaPipe FaceLandmarker](https://ai.google.dev/edge/mediapipe/solutions/vision/face_landmarker) |
| 3D Rendering | [React Three Fiber](https://docs.pmnd.rs/react-three-fiber) + [Three.js](https://threejs.org) |
| Shader Language | GLSL (OpenGL Shading Language) |
| Language | TypeScript |
| Styling | Tailwind CSS |
| Package Manager | pnpm |

---

## Getting Started

```bash
# Install dependencies
pnpm install

# Run the development server
pnpm dev
```

Open [http://localhost:3000/expression](http://localhost:3000/expression) in your browser.

When prompted, **allow camera access**. The ML models will load from CDN (first load takes ~5 seconds), then the aura will appear and begin reacting to your face.

> **Tip:** Click the debug button (top right) to see the live face mesh and telemetry panel showing exactly what emotion scores are being detected.

---

## Privacy

All processing occurs **entirely on-device**. The camera feed is never encoded, stored, or transmitted anywhere. The ML model runs as a compiled WebAssembly binary inside the browser sandbox. Closing the tab immediately releases the camera.

---

*Expression Prism — by [Adeka Stanley](https://github.com/adekastanley)*
