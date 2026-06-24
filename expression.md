You are an expert Frontend Engineer and Creative Technologist. Write a fully functioning, high-performance, single-file Next.js (App Router, TypeScript) component named `ExpressionPrism.tsx` that implements an interactive generative art project combining client-side computer vision with dynamic visual rendering.

the project will be routed on a /expression page, leave the home page as i will be using it to link to other possible demos we might build in the future

### 🌐 Architectural Overview

We are building an "Expression Prism"—a digital art installation where a user's facial geometry and emotion data drive an abstract, moving fluid shape (or dynamic CSS/SVG canvas blob) in real-time. Everything must run entirely client-side to ensure 60fps performance and zero backend latency.

### 🛠️ Core Tech Stack Requirements

1. Framework: Next.js Client Component (`"use client"`).
2. Machine Learning: TensorFlow.js (`@tensorflow/tfjs-core`, `@tensorflow/tfjs-converter`) or Google MediaPipe Tasks-Vision (`@mediapipe/tasks-vision`) loaded dynamically via client-side `useEffect` CDN script ingestion or npm packages to prevent SSR build issues.
3. UI & Styling: Tailwind CSS for application shell, layout, and raw canvas overlay.
4. Animation & Mechanics: Use HTML5 `<canvas>` or high-performance SVGs with CSS custom properties driven by animation frames (`requestAnimationFrame`).

### ⚙️ Deep-Dive Functionality & Features

1. **Dynamic Model & Camera Ingestion:**
   - Initialize a hidden or minimalist pinned webcam preview stream (320x240 px, rounded, in a subtle corner widget) utilizing `navigator.mediaDevices.getUserMedia`.
   - Load the Face Mesh landmark model. Loop the tracking inference continuously using `requestAnimationFrame`.

2. **Real-time Vector Extractor & Emotion Classification:**
   - Track key facial coordinate anchor points: Lips (outer contour), Eyes (blink ratio), and Eyebrows (height relative to eye centers).
   - Compute real-time heuristics to infer simple numerical emotion thresholds (from 0.0 to 1.0):
     - `smile_intensity`: Calculated using the distance between the left and right mouth corners vs resting mouth width.
     - `surprise_intensity`: Calculated based on vertical distance between eyelids and eyebrows.
     - `focus_intensity`: Calculated based on resting neutral symmetry and tight bounding box dimensions.

3. **The "Artistic Expression" Render Loop:**
   - On the main screen, render a large, beautiful fluid blob or particle field.
   - Map the extracted emotion coefficients to visual parameters instantly:
     - High `smile_intensity` should shift the UI/Canvas color palette toward vibrant, warm gradients (e.g., gold `#F59E0B`, neon pink `#EC4899`, and coral `#F43F5E`) and speed up the shape's oscillation frequency.
     - High `surprise_intensity` should dramatically increase the amplitude/scale of the shape distortion and fragment the paths (making it sharp and kinetic).
     - High `focus_intensity` should transition the visual field into calm, slow-moving, deeply saturated cool gradients (e.g., indigo `#4F46E5` and deep violet `#7C3AED`).
   - Use smooth linear interpolation (lerp) to transition between values so the colors and shapes do not jump or jitter violently when tracking drops momentarily.

### ⚠️ Edge-Cases, State Handlers, & Optimization Guardrails

- **SSR Safety:** Ensure all webcam, window, and navigator API calls are wrapped in `useEffect` hooks or checked against `typeof window !== 'undefined'` to guarantee the Next.js build never breaks on the Vercel server.
- **Asynchronous Asset Hydration:** Show a clean, dark-themed, sleek loading state (e.g., _"Calibrating Prism Lens... Loading ML Models"_ with a beautiful Tailwind spinning gradient) while TensorFlow/MediaPipe models are initializing.
- **Graceful Failures:** If the user denies camera permissions, smoothly switch the canvas render loop to follow mouse movement vectors (`onMouseMove`) as a fallback interactant, outputting a notification banner: _"Camera access offline. Interacting via desktop cursor inputs."_
- **Memory Optimization:** Properly tear down the camera stream track, clear the animation frame loops, and dispose of the TensorFlow tensors when the component unmounts to prevent severe browser thread leaks.

Generate the completely structured, clean TypeScript file, incorporating inline documentation explaining the vector interpolation logic.

wite must me mobile responsive
