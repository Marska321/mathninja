import React, { useEffect, useRef, useMemo } from 'react';
import * as THREE from 'three';
import { MathProblem } from '../../lib/game/MathEngine';
import confetti from 'canvas-confetti';

interface GameSceneProps {
  currentProblem: MathProblem | null;
  handPoint: { x: number; y: number } | null;
  onSlice: (value: number) => void;
  isPaused?: boolean;
  gameSpeed?: number;
}

export const GameScene: React.FC<GameSceneProps> = ({ 
  currentProblem, 
  handPoint, 
  onSlice,
  isPaused = false,
  gameSpeed = 1
}) => {
  const containerRef = useRef<HTMLDivElement>(null);
  const sceneRef = useRef<{
    scene: THREE.Scene;
    camera: THREE.PerspectiveCamera;
    renderer: THREE.WebGLRenderer;
    fruits: THREE.Group[];
    trail: THREE.Mesh;
    trailPoints: THREE.Vector3[];
  } | null>(null);

  // Fruit colors
  const colors = ['#FF4D4D', '#4DFF4D', '#4D4DFF', '#FFFF4D', '#FF4DFF', '#4DFFFF'];

  useEffect(() => {
    if (!containerRef.current) return;

    // Scene Setup
    const scene = new THREE.Scene();
    const camera = new THREE.PerspectiveCamera(75, containerRef.current.clientWidth / containerRef.current.clientHeight, 0.1, 1000);
    const renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true });
    renderer.setSize(containerRef.current.clientWidth, containerRef.current.clientHeight);
    renderer.setPixelRatio(window.devicePixelRatio);
    containerRef.current.appendChild(renderer.domElement);

    // Lighting
    const ambientLight = new THREE.AmbientLight(0xffffff, 0.5);
    scene.add(ambientLight);
    const pointLight = new THREE.PointLight(0xffffff, 1);
    pointLight.position.set(5, 5, 5);
    scene.add(pointLight);

    camera.position.z = 5;

    // Trail for slicing
    const trailGeometry = new THREE.BufferGeometry();
    const trailMaterial = new THREE.MeshBasicMaterial({ 
      color: 0x00ffff, 
      transparent: true, 
      opacity: 0.5,
      side: THREE.DoubleSide 
    });
    const trail = new THREE.Mesh(trailGeometry, trailMaterial);
    scene.add(trail);

    sceneRef.current = {
      scene,
      camera,
      renderer,
      fruits: [],
      trail,
      trailPoints: []
    };

    const animate = () => {
      if (isPaused) {
        requestAnimationFrame(animate);
        return;
      }

      const { scene, camera, renderer, fruits, trail, trailPoints } = sceneRef.current!;

      // Update trail
      if (handPoint) {
        const vector = new THREE.Vector3(
          (handPoint.x * 2) - 1,
          -(handPoint.y * 2) + 1,
          0.5
        );
        vector.unproject(camera);
        const dir = vector.sub(camera.position).normalize();
        const distance = -camera.position.z / dir.z;
        const pos = camera.position.clone().add(dir.multiplyScalar(distance));
        
        trailPoints.push(pos);
        if (trailPoints.length > 10) trailPoints.shift();

        if (trailPoints.length > 2) {
          const vertices = [];
          for (let i = 0; i < trailPoints.length - 1; i++) {
            const p1 = trailPoints[i];
            const p2 = trailPoints[i+1];
            const width = 0.05 * (i / trailPoints.length);
            vertices.push(p1.x, p1.y - width, p1.z, p1.x, p1.y + width, p1.z, p2.x, p2.y, p2.z);
          }
          trail.geometry.setAttribute('position', new THREE.Float32BufferAttribute(vertices, 3));
        }

        // Collision detection
        fruits.forEach((fruitGroup, index) => {
          const fruit = fruitGroup.children[0] as THREE.Mesh;
          const distance = pos.distanceTo(fruitGroup.position);
          if (distance < 0.5) {
            const value = fruitGroup.userData.value;
            onSlice(value);
            
            // Visual feedback
            confetti({
              particleCount: 30,
              spread: 70,
              origin: { x: handPoint.x, y: handPoint.y },
              colors: [fruit.material instanceof THREE.MeshStandardMaterial ? fruit.material.color.getStyle() : '#ffffff']
            });

            scene.remove(fruitGroup);
            fruits.splice(index, 1);
          }
        });
      } else {
        trailPoints.length = 0;
        trail.geometry.setAttribute('position', new THREE.Float32BufferAttribute([], 3));
      }

      // Update fruits
      fruits.forEach((fruit, index) => {
        fruit.position.y -= 0.02 * gameSpeed;
        fruit.rotation.x += 0.01 * gameSpeed;
        fruit.rotation.y += 0.01 * gameSpeed;

        if (fruit.position.y < -5) {
          scene.remove(fruit);
          fruits.splice(index, 1);
        }
      });

      renderer.render(scene, camera);
      requestAnimationFrame(animate);
    };

    animate();

    const handleResize = () => {
      if (!containerRef.current) return;
      camera.aspect = containerRef.current.clientWidth / containerRef.current.clientHeight;
      camera.updateProjectionMatrix();
      renderer.setSize(containerRef.current.clientWidth, containerRef.current.clientHeight);
    };

    window.addEventListener('resize', handleResize);

    return () => {
      window.removeEventListener('resize', handleResize);
      if (containerRef.current) {
        containerRef.current.removeChild(renderer.domElement);
      }
    };
  }, [isPaused]);

  // Spawn fruits when problem changes
  useEffect(() => {
    if (!currentProblem || !sceneRef.current || isPaused) return;

    const { scene, fruits } = sceneRef.current;

    // Clear existing fruits
    fruits.forEach(f => scene.remove(f));
    fruits.length = 0;

    // Spawn new fruits for options
    currentProblem.options.forEach((option, i) => {
      const group = new THREE.Group();
      
      // Fruit Mesh
      const geometry = new THREE.IcosahedronGeometry(0.4, 0);
      const material = new THREE.MeshStandardMaterial({ 
        color: colors[i % colors.length],
        flatShading: true 
      });
      const mesh = new THREE.Mesh(geometry, material);
      group.add(mesh);

      // Text Label (using CanvasTexture for simplicity)
      const canvas = document.createElement('canvas');
      canvas.width = 128;
      canvas.height = 128;
      const ctx = canvas.getContext('2d');
      if (ctx) {
        ctx.fillStyle = 'white';
        ctx.font = 'bold 80px Arial';
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillText(option.toString(), 64, 64);
      }
      const texture = new THREE.CanvasTexture(canvas);
      const spriteMaterial = new THREE.SpriteMaterial({ map: texture });
      const sprite = new THREE.Sprite(spriteMaterial);
      sprite.scale.set(0.8, 0.8, 1);
      sprite.position.y = 0.6;
      group.add(sprite);

      group.position.set((i - 1.5) * 2, 4, 0);
      group.userData = { value: option };
      
      scene.add(group);
      fruits.push(group);
    });

  }, [currentProblem, isPaused]);

  return <div ref={containerRef} className="w-full h-full" />;
};
