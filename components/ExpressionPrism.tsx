'use client';

import React, { useEffect, useRef, useState } from 'react';
import { FaceLandmarker, FilesetResolver, DrawingUtils } from '@mediapipe/tasks-vision';
import { Canvas, extend, useFrame } from '@react-three/fiber';
import { AuraShaderMaterial } from './AuraShaderMaterial';
import * as THREE from 'three';

// Extend R3F to recognize the custom shader material
extend({ AuraShaderMaterial });

// Global reference for emotions so the 3D canvas can access them without React re-renders
const currentEmotion = { smile: 0, sadAngry: 0 };
const targetEmotion = { smile: 0, sadAngry: 0 };

function Aura() {
  const materialRef = useRef<any>(null);
  
  useFrame((state, delta) => {
    if (!materialRef.current) return;
    
    // Smooth interpolation for emotions
    currentEmotion.smile += (targetEmotion.smile - currentEmotion.smile) * 0.05; // Softer/slower
    currentEmotion.sadAngry += (targetEmotion.sadAngry - currentEmotion.sadAngry) * 0.1; // Faster for chaos

    // Update uniforms
    materialRef.current.time = state.clock.elapsedTime;
    materialRef.current.smile = currentEmotion.smile;
    materialRef.current.sadAngry = currentEmotion.sadAngry;
  });

  return (
    <mesh>
      {/* High-segment sphere to allow detailed noise displacement */}
      <sphereGeometry args={[2, 128, 128]} />
      {/* @ts-ignore - R3F custom element type issue workaround */}
      <auraShaderMaterial ref={materialRef} transparent side={THREE.DoubleSide} />
    </mesh>
  );
}

export default function ExpressionPrism() {
  const videoRef = useRef<HTMLVideoElement>(null);
  const debugCanvasRef = useRef<HTMLCanvasElement>(null);
  const debugTelemetryRef = useRef<HTMLDivElement>(null);

  const [isLoading, setIsLoading] = useState(true);
  const [cameraError, setCameraError] = useState(false);
  const [debugMode, setDebugMode] = useState(false);
  
  // References to keep track of state across animation frames without triggering re-renders
  const debugModeRef = useRef(false);
  
  // Sync debugMode state to ref for the requestAnimationFrame closure
  useEffect(() => {
    debugModeRef.current = debugMode;
  }, [debugMode]);

  const faceLandmarkerRef = useRef<FaceLandmarker | null>(null);
  const animationFrameRef = useRef<number>(0);
  const lastVideoTimeRef = useRef<number>(-1);

  // Mouse fallback state
  const windowSizeRef = useRef({ w: 0, h: 0 });

  // 1. Initialize MediaPipe & Camera
  useEffect(() => {
    let active = true;

    async function initializeVision() {
      try {
        // Load WASM files from CDN
        const vision = await FilesetResolver.forVisionTasks(
          'https://cdn.jsdelivr.net/npm/@mediapipe/tasks-vision@0.10.3/wasm'
        );

        if (!active) return;

        // Create Face Landmarker
        const faceLandmarker = await FaceLandmarker.createFromOptions(vision, {
          baseOptions: {
            modelAssetPath:
              'https://storage.googleapis.com/mediapipe-models/face_landmarker/face_landmarker/float16/1/face_landmarker.task',
            delegate: 'GPU',
          },
          outputFaceBlendshapes: true,
          runningMode: 'VIDEO',
          numFaces: 1,
        });

        faceLandmarkerRef.current = faceLandmarker;

        // Request Camera Access
        if (navigator.mediaDevices && navigator.mediaDevices.getUserMedia) {
          const stream = await navigator.mediaDevices.getUserMedia({
            video: { width: 640, height: 480, facingMode: 'user' },
          });

          if (videoRef.current && active) {
            videoRef.current.srcObject = stream;
            videoRef.current.addEventListener('loadeddata', () => {
              if (active) {
                setIsLoading(false);
                startTrackingLoop();
              }
            });
          }
        }
      } catch (err) {
        console.warn('Camera access denied or MediaPipe failed to load:', err);
        if (active) {
          setCameraError(true);
          setIsLoading(false);
        }
      }
    }

    if (typeof window !== 'undefined') {
      windowSizeRef.current = { w: window.innerWidth, h: window.innerHeight };
      window.addEventListener('resize', handleResize);
      window.addEventListener('mousemove', handleMouseMove);
      initializeVision();
    }

    return () => {
      active = false;
      window.removeEventListener('resize', handleResize);
      window.removeEventListener('mousemove', handleMouseMove);
      if (animationFrameRef.current) {
        cancelAnimationFrame(animationFrameRef.current);
      }
      if (videoRef.current?.srcObject) {
        const stream = videoRef.current.srcObject as MediaStream;
        stream.getTracks().forEach((track) => track.stop());
      }
      if (faceLandmarkerRef.current) {
        faceLandmarkerRef.current.close();
      }
    };
  }, []);

  const handleResize = () => {
    windowSizeRef.current = { w: window.innerWidth, h: window.innerHeight };
  };

  const handleMouseMove = (e: MouseEvent) => {
    if (cameraError) {
      // Fallback: Map mouse position to emotions
      const { w, h } = windowSizeRef.current;
      targetEmotion.smile = Math.max(0, (e.clientX / w) * 1.5 - 0.25); // Left/Right = smile
      targetEmotion.sadAngry = Math.max(0, 1 - (e.clientY / h) * 1.5); // Top = sad/angry
    }
  };

  // 2. Extractor Loop
  const startTrackingLoop = () => {
    const loop = (timestamp: number) => {
      processFrame(timestamp);
      animationFrameRef.current = requestAnimationFrame(loop);
    };
    animationFrameRef.current = requestAnimationFrame(loop);
  };

  const processFrame = (timestamp: number) => {
    if (!faceLandmarkerRef.current || !videoRef.current || cameraError) return;

    const video = videoRef.current;
    if (video.readyState >= 2 && video.currentTime !== lastVideoTimeRef.current) {
      lastVideoTimeRef.current = video.currentTime;
      
      try {
        const results = faceLandmarkerRef.current.detectForVideo(video, performance.now());
        
        // Draw debug mesh if enabled
        if (debugModeRef.current && debugCanvasRef.current && videoRef.current) {
          const canvas = debugCanvasRef.current;
          const video = videoRef.current;
          
          // Ensure canvas internal resolution matches actual video frame to align landmarks perfectly
          if (video.videoWidth > 0 && (canvas.width !== video.videoWidth || canvas.height !== video.videoHeight)) {
            canvas.width = video.videoWidth;
            canvas.height = video.videoHeight;
          }

          const ctx = canvas.getContext('2d');
          if (ctx) {
            ctx.clearRect(0, 0, canvas.width, canvas.height);
            const drawingUtils = new DrawingUtils(ctx);
            for (const landmarks of results.faceLandmarks) {
              // Draw the detailed face mesh
              drawingUtils.drawConnectors(landmarks, FaceLandmarker.FACE_LANDMARKS_TESSELATION, {
                color: '#C0C0C070',
                lineWidth: 1,
              });
              drawingUtils.drawConnectors(landmarks, FaceLandmarker.FACE_LANDMARKS_RIGHT_EYE, {
                color: '#FF3030',
                lineWidth: 2,
              });
              drawingUtils.drawConnectors(landmarks, FaceLandmarker.FACE_LANDMARKS_LEFT_EYE, {
                color: '#30FF30',
                lineWidth: 2,
              });
              drawingUtils.drawConnectors(landmarks, FaceLandmarker.FACE_LANDMARKS_FACE_OVAL, {
                color: '#E0E0E0',
                lineWidth: 2,
              });
              drawingUtils.drawConnectors(landmarks, FaceLandmarker.FACE_LANDMARKS_LIPS, {
                color: '#FF3030',
                lineWidth: 2,
              });
              
              // Also draw the raw tracking points to ensure visibility
              drawingUtils.drawLandmarks(landmarks, {
                color: '#30FF30',
                lineWidth: 1,
                radius: 1,
              });
            }
          }
        } else if (!debugModeRef.current && debugCanvasRef.current) {
           const ctx = debugCanvasRef.current.getContext('2d');
           if (ctx) ctx.clearRect(0, 0, debugCanvasRef.current.width, debugCanvasRef.current.height);
        }

        // Calculate emotion heuristics
        if (results.faceBlendshapes && results.faceBlendshapes.length > 0) {
          const blendshapes = results.faceBlendshapes[0].categories;
          
          // Helper to get blendshape score by name
          const getScore = (name: string) => {
            const shape = blendshapes.find(b => b.categoryName === name);
            return shape ? shape.score : 0;
          };

          // 1. SMILE: Average of left and right mouth smile blendshapes
          const smileScore = (getScore('mouthSmileLeft') + getScore('mouthSmileRight')) / 2;
          // Dead zone: ignore scores below 0.10 (resting-face noise), then amplify the remainder
          const SMILE_THRESHOLD = 0.10;
          const rawSmile = Math.max(0, smileScore - SMILE_THRESHOLD) * 3.5;

          // 2. SAD/ANGRY:
          const browDown = (getScore('browDownLeft') + getScore('browDownRight')) / 2;
          const frown = (getScore('mouthFrownLeft') + getScore('mouthFrownRight')) / 2;
          const mouthPress = (getScore('mouthPressLeft') + getScore('mouthPressRight')) / 2;

          // Dead zone: only count signals that clearly exceed resting baseline before amplifying.
          // This prevents the resting face from constantly reading as angry.
          const SAD_BROW_THRESHOLD = 0.25;   // brows need to be visibly pulled down
          const SAD_FROWN_THRESHOLD = 0.10;  // frown corners
          const SAD_PRESS_THRESHOLD = 0.12;  // mouth press

          const rawSadAngry =
            (Math.max(0, browDown - SAD_BROW_THRESHOLD) * 4.0) +
            (Math.max(0, frown - SAD_FROWN_THRESHOLD) * 6.0) +
            (Math.max(0, mouthPress - SAD_PRESS_THRESHOLD) * 3.0);

          targetEmotion.smile = Math.min(1, Math.max(0, rawSmile));
          targetEmotion.sadAngry = Math.min(1, Math.max(0, rawSadAngry));
          
          // Prevent overlap - anger/sadness suppresses smile logic and vice versa
          if (targetEmotion.sadAngry > targetEmotion.smile) {
              targetEmotion.smile = 0;
          } else {
              targetEmotion.sadAngry = 0;
          }

          // Update debug UI without triggering React re-renders
          if (debugModeRef.current && debugTelemetryRef.current) {
             const detected = targetEmotion.sadAngry > 0.3 ? "SAD / ANGRY 😡" : targetEmotion.smile > 0.3 ? "SMILING 😊" : "NEUTRAL 😐";
             
             // Find top 3 active blendshapes (ignoring eye gaze and blinks)
             const topShapes = [...blendshapes]
               .filter(b => !b.categoryName.includes('eyeLook') && !b.categoryName.includes('eyeBlink'))
               .sort((a, b) => b.score - a.score)
               .slice(0, 3);
               
             const topShapesHtml = topShapes.map(s => 
               `<div class="flex justify-between gap-4 text-[10px] text-slate-400"><span>${s.categoryName}:</span> <span>${s.score.toFixed(3)}</span></div>`
             ).join('');

             debugTelemetryRef.current.innerHTML = `
                <div class="font-bold text-white text-sm mb-1 border-b border-slate-700 pb-1">
                  DETECTED: ${detected}
                </div>
                <div class="flex justify-between gap-4"><span>Smile:</span> <span>${targetEmotion.smile.toFixed(2)}</span></div>
                <div class="flex justify-between gap-4"><span>Sad/Angry:</span> <span>${targetEmotion.sadAngry.toFixed(2)}</span></div>
                <div class="flex justify-between gap-4"><span>Neutral:</span> <span>${Math.max(0, 1 - targetEmotion.smile - targetEmotion.sadAngry).toFixed(2)}</span></div>
                <div class="mt-2 pt-1 border-t border-slate-700">
                  <div class="text-[10px] text-slate-500 mb-1">RAW ML TOP SIGNALS:</div>
                  ${topShapesHtml}
                </div>
             `;
          }

        } else {
            // Decay to neutral if no face found
            targetEmotion.smile = 0;
            targetEmotion.sadAngry = 0;
        }
      } catch (e) {
         console.warn("Detection error", e);
      }
    }
  };

  return (
    <div className="relative w-full h-screen overflow-hidden bg-[#0A0A0A] font-sans">
      {/* Loading Overlay */}
      {isLoading && (
        <div className="absolute inset-0 bg-[#0A0A0A] flex flex-col items-center justify-center text-white z-50">
          <div className="relative flex items-center justify-center mb-8">
            <div className="w-16 h-16 border-4 border-indigo-500 border-t-transparent rounded-full animate-spin"></div>
            <div className="absolute w-10 h-10 border-4 border-pink-500 border-b-transparent rounded-full animate-spin [animation-direction:reverse]"></div>
          </div>
          <h1 className="text-xl tracking-widest font-light text-slate-300">CALIBRATING PRISM LENS</h1>
          <p className="text-sm text-slate-500 mt-2 animate-pulse">Loading ML Models...</p>
        </div>
      )}

      {/* Fallback Banner */}
      {cameraError && (
        <div className="absolute top-4 left-0 w-full flex justify-center z-50">
            <div className="bg-rose-500/20 text-rose-200 px-6 py-2 rounded-full border border-rose-500/50 backdrop-blur-md text-sm shadow-xl">
                Camera access offline. Interacting via desktop cursor inputs.
            </div>
        </div>
      )}

      {/* 3D Render Canvas */}
      <div className="absolute inset-0 w-full h-full z-10">
        <Canvas camera={{ position: [0, 0, 5], fov: 60 }}>
          <ambientLight intensity={1} />
          <Aura />
        </Canvas>
      </div>

      {/* Debug & Camera Widget */}
      <div 
        className={`absolute bottom-6 right-6 z-40 transition-all duration-500 ${
            debugMode ? 'w-64 h-48 bg-black/50 border-slate-700' : 'w-32 h-24 bg-black/0 border-transparent'
        } border rounded-2xl overflow-hidden shadow-2xl backdrop-blur-sm`}
      >
        <video 
            ref={videoRef} 
            autoPlay 
            playsInline 
            muted 
            // We use object-cover but it's important both video and canvas share the same CSS
            className={`absolute inset-0 w-full h-full object-cover transition-opacity duration-300 ${debugMode ? 'opacity-50' : 'opacity-0'}`}
        />
        <canvas 
            ref={debugCanvasRef} 
            className={`absolute inset-0 z-10 w-full h-full object-cover transition-opacity duration-300 ${debugMode ? 'opacity-100' : 'opacity-0'}`}
        />
      </div>

      {/* Debug Controls */}
      <div className="absolute top-6 right-6 z-50 flex gap-4">
        {debugMode && !cameraError && (
            <div 
              ref={debugTelemetryRef}
              className="bg-black/70 text-slate-300 px-5 py-3 rounded-xl backdrop-blur-md border border-slate-800 text-xs font-mono flex flex-col justify-center gap-2 min-w-[200px]"
            >
                {/* Content injected via ref in processFrame to avoid 60fps re-renders */}
                <div className="font-bold text-white text-sm mb-1 border-b border-slate-700 pb-1">
                  DETECTED: NEUTRAL 😐
                </div>
                <div className="flex justify-between gap-4"><span>Smile:</span> <span>0.00</span></div>
                <div className="flex justify-between gap-4"><span>Sad/Angry:</span> <span>0.00</span></div>
                <div className="flex justify-between gap-4"><span>Neutral:</span> <span>1.00</span></div>
            </div>
        )}
        <button 
            onClick={() => setDebugMode(!debugMode)}
            className="w-12 h-12 bg-slate-900/80 hover:bg-slate-800 text-white rounded-xl border border-slate-700 shadow-xl backdrop-blur-md flex items-center justify-center transition-all active:scale-95"
            title="Toggle Debug Mode"
        >
            <svg xmlns="http://www.w3.org/2000/svg" width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="M14.5 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V7.5L14.5 2z"/><polyline points="14 2 14 8 20 8"/><path d="m9 15-2 2 2 2"/><path d="m15 15 2 2-2 2"/></svg>
        </button>
      </div>

    </div>
  );
}
