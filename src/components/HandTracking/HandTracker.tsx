import React, { useEffect, useRef, useState } from 'react';
import { Hands, Results } from '@mediapipe/hands';
import { Camera } from '@mediapipe/camera_utils';

interface HandTrackerProps {
  onTracking: (point: { x: number; y: number } | null) => void;
  debug?: boolean;
}

// Match the version in package.json exactly to avoid asset mapping errors
const MEDIAPIPE_HANDS_VERSION = '0.4.1675469240';

export const HandTracker: React.FC<HandTrackerProps> = ({ onTracking, debug = false }) => {
  const videoRef = useRef<HTMLVideoElement>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const [isLoaded, setIsLoaded] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let hands: Hands | null = null;
    let camera: Camera | null = null;
    let isMounted = true;

    const setupMediaPipe = async () => {
      try {
        console.log(`Initializing Hands v${MEDIAPIPE_HANDS_VERSION}...`);
        hands = new Hands({
          locateFile: (file) => {
            // Pinning the version here is CRITICAL to fix the "undefined" property error
            return `https://cdn.jsdelivr.net/npm/@mediapipe/hands@${MEDIAPIPE_HANDS_VERSION}/${file}`;
          },
        });

        hands.setOptions({
          maxNumHands: 1,
          modelComplexity: 1,
          minDetectionConfidence: 0.5,
          minTrackingConfidence: 0.5,
        });

        hands.onResults((results: Results) => {
          if (!isMounted) return;
          
          if (results.multiHandLandmarks && results.multiHandLandmarks.length > 0) {
            const landmarks = results.multiHandLandmarks[0];
            const indexTip = landmarks[8];
            onTracking({ x: 1 - indexTip.x, y: indexTip.y });

            if (debug && canvasRef.current) {
              const ctx = canvasRef.current.getContext('2d');
              if (ctx) {
                ctx.clearRect(0, 0, canvasRef.current.width, canvasRef.current.height);
                ctx.fillStyle = '#00FF00';
                ctx.shadowBlur = 10;
                ctx.shadowColor = '#00FF00';
                ctx.beginPath();
                ctx.arc(indexTip.x * canvasRef.current.width, indexTip.y * canvasRef.current.height, 8, 0, Math.PI * 2);
                ctx.fill();
              }
            }
          } else {
            onTracking(null);
            if (debug && canvasRef.current) {
              const ctx = canvasRef.current.getContext('2d');
              if (ctx) ctx.clearRect(0, 0, canvasRef.current.width, canvasRef.current.height);
            }
          }
        });

        // Wait for the hands object to be fully initialized before starting the camera
        // This helps prevent the "Cannot read properties of undefined (reading 'buffer')" error
        await hands.initialize();

        if (videoRef.current) {
          console.log("Starting Camera...");
          camera = new Camera(videoRef.current, {
            onFrame: async () => {
              if (hands && videoRef.current && isMounted) {
                try {
                  await hands.send({ image: videoRef.current });
                } catch (e) {
                  // Ignore frame processing errors during initialization
                }
              }
            },
            width: 640,
            height: 480,
          });

          await camera.start();
          console.log("Camera Active.");
          if (isMounted) setIsLoaded(true);
        }
      } catch (err) {
        console.error("MediaPipe Setup Error:", err);
        if (isMounted) setError("Tracking initialization failed. Please check your connection.");
      }
    };

    setupMediaPipe();

    return () => {
      isMounted = false;
      if (camera) camera.stop();
      if (hands) hands.close();
    };
  }, []);

  return (
    <div className="relative w-full h-full overflow-hidden rounded-xl border-2 border-white/10 bg-black/20 backdrop-blur-sm">
      <video
        ref={videoRef}
        className="absolute inset-0 w-full h-full object-cover scale-x-[-1]"
        playsInline
        muted
      />
      {debug && (
        <canvas
          ref={canvasRef}
          className="absolute inset-0 w-full h-full pointer-events-none scale-x-[-1]"
          width={640}
          height={480}
        />
      )}
      {!isLoaded && !error && (
        <div className="absolute inset-0 flex items-center justify-center bg-black/50 text-white font-mono text-sm">
          INITIALIZING SENSEI TRACKING...
        </div>
      )}
      {error && (
        <div className="absolute inset-0 flex items-center justify-center bg-red-500/20 backdrop-blur-md text-white font-mono text-xs p-4 text-center">
          {error}
        </div>
      )}
    </div>
  );
};
