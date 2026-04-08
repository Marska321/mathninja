import React, { useState, useEffect, useCallback, useRef } from 'react';
import { motion, AnimatePresence } from 'motion/react';
import { Sword, Trophy, Timer, Heart, Play, RefreshCw, Settings, Info, MessageSquare, Zap, Shield, ShoppingCart, Coins, Star } from 'lucide-react';
import { HandTracker } from './components/HandTracking/HandTracker';
import { GameScene } from './components/Game/GameScene';
import { generateProblem, MathProblem, Difficulty } from './lib/game/MathEngine';
import { cn } from './lib/utils';
import { GoogleGenAI } from "@google/genai";

type GameState = 'START' | 'PLAYING' | 'GAMEOVER';

const ai = new GoogleGenAI({ apiKey: process.env.GEMINI_API_KEY });

interface PowerUp {
  id: string;
  name: string;
  description: string;
  cost: number;
  icon: React.ReactNode;
}

const POWER_UPS: PowerUp[] = [
  { id: 'time_freeze', name: 'Time Freeze', description: 'Slows down time for 10 seconds.', cost: 50, icon: <Timer className="w-4 h-4" /> },
  { id: 'math_shield', name: 'Math Shield', description: 'Protects your combo from one mistake.', cost: 30, icon: <Shield className="w-4 h-4" /> },
];

export default function App() {
  const [gameState, setGameState] = useState<GameState>('START');
  const [score, setScore] = useState(0);
  const [lives, setLives] = useState(3);
  const [timeLeft, setTimeLeft] = useState(60);
  const [difficulty, setDifficulty] = useState<Difficulty>('easy');
  const [currentProblem, setCurrentProblem] = useState<MathProblem | null>(null);
  const [handPoint, setHandPoint] = useState<{ x: number; y: number } | null>(null);
  const [highScore, setHighScore] = useState(0);
  const [lifetimeScore, setLifetimeScore] = useState(0);
  const [senseiComment, setSenseiComment] = useState("Welcome, young ninja. Prepare your mind.");
  const lastCommentScore = useRef(0);

  // New Game Mechanics
  const [combo, setCombo] = useState(0);
  const [multiplier, setMultiplier] = useState(1);
  const [spiritPoints, setSpiritPoints] = useState(0);
  const [inventory, setInventory] = useState<Record<string, number>>({ time_freeze: 0, math_shield: 0 });
  const [activePowerUps, setActivePowerUps] = useState<Record<string, boolean>>({ time_freeze: false, math_shield: false });
  const [showShop, setShowShop] = useState(false);

  // Narrative Chapters
  const getChapter = (score: number) => {
    if (score < 500) return { title: "Chapter 1: The Awakening", desc: "Learning to sense the chaos in the digital winds." };
    if (score < 2000) return { title: "Chapter 2: The Digital Rift", desc: "The numbers are fracturing. The rift is opening." };
    return { title: "Chapter 3: The Zero Point", desc: "Facing the source of mathematical entropy." };
  };

  // Load persistence
  useEffect(() => {
    const savedScore = localStorage.getItem('math-ninja-highscore');
    if (savedScore) setHighScore(parseInt(savedScore));
    
    const savedLifetime = localStorage.getItem('math-ninja-lifetime-score');
    if (savedLifetime) setLifetimeScore(parseInt(savedLifetime));

    const savedPoints = localStorage.getItem('math-ninja-spirit-points');
    if (savedPoints) setSpiritPoints(parseInt(savedPoints));

    const savedInventory = localStorage.getItem('math-ninja-inventory');
    if (savedInventory) setInventory(JSON.parse(savedInventory));
  }, []);

  // Save persistence
  useEffect(() => {
    localStorage.setItem('math-ninja-spirit-points', spiritPoints.toString());
    localStorage.setItem('math-ninja-inventory', JSON.stringify(inventory));
    localStorage.setItem('math-ninja-lifetime-score', lifetimeScore.toString());
  }, [spiritPoints, inventory, lifetimeScore]);

  // Sensei logic with Narrative
  useEffect(() => {
    if (gameState === 'PLAYING' && score > 0 && score % 50 === 0 && score !== lastCommentScore.current) {
      lastCommentScore.current = score;
      fetchSenseiComment();
    }
  }, [score, gameState]);

  const fetchSenseiComment = async () => {
    const chapter = getChapter(lifetimeScore);
    try {
      const response = await ai.models.generateContent({
        model: "gemini-3-flash-preview",
        contents: `You are a digital math sensei in a cyberpunk dojo. The player is a budding ninja protecting the realm from "Chaotic Numbers". 
        Current Narrative Context: ${chapter.title} - ${chapter.desc}
        Player Score: ${score}, Difficulty: ${difficulty}, Combo: ${combo}. 
        Give a short (max 15 words), encouraging, and mysterious comment that builds on the narrative of fighting chaotic numbers.`,
      });
      if (response.text) setSenseiComment(response.text);
    } catch (error) {
      console.error("Sensei is silent:", error);
    }
  };

  // Timer logic
  useEffect(() => {
    if (gameState === 'PLAYING' && timeLeft > 0) {
      const timer = setInterval(() => setTimeLeft(prev => prev - 1), 1000);
      return () => clearInterval(timer);
    } else if (timeLeft === 0 && gameState === 'PLAYING') {
      setGameState('GAMEOVER');
    }
  }, [gameState, timeLeft]);

  // Start game
  const startGame = () => {
    setScore(0);
    setLives(3);
    setTimeLeft(60);
    setCombo(0);
    setMultiplier(1);
    setActivePowerUps({ time_freeze: false, math_shield: false });
    setGameState('PLAYING');
    setSenseiComment("The path of numbers begins... Beware the chaotic ones.");
    lastCommentScore.current = 0;
    nextProblem('easy');
  };

  const nextProblem = (diff: Difficulty) => {
    setCurrentProblem(generateProblem(diff));
  };

  const activatePowerUp = (id: string) => {
    if (inventory[id] > 0 && !activePowerUps[id]) {
      setInventory(prev => ({ ...prev, [id]: prev[id] - 1 }));
      setActivePowerUps(prev => ({ ...prev, [id]: true }));
      
      if (id === 'time_freeze') {
        setTimeout(() => {
          setActivePowerUps(prev => ({ ...prev, [id]: false }));
        }, 10000);
      }
    }
  };

  const buyPowerUp = (id: string, cost: number) => {
    if (spiritPoints >= cost) {
      setSpiritPoints(prev => prev - cost);
      setInventory(prev => ({ ...prev, [id]: (prev[id] || 0) + 1 }));
    }
  };

  const handleSlice = useCallback((value: number) => {
    if (gameState !== 'PLAYING' || !currentProblem) return;

    if (value === currentProblem.answer) {
      // Correct Answer
      const pointsEarned = 10 * multiplier;
      setScore(prev => prev + pointsEarned);
      setSpiritPoints(prev => prev + Math.floor(pointsEarned / 5));
      
      const newCombo = combo + 1;
      setCombo(newCombo);
      setMultiplier(Math.min(5, 1 + Math.floor(newCombo / 5))); // Max 5x multiplier

      const newDiff: Difficulty = score > 100 ? 'hard' : score > 50 ? 'medium' : 'easy';
      setDifficulty(newDiff);
      nextProblem(newDiff);
    } else {
      // Wrong Answer
      if (activePowerUps.math_shield) {
        setActivePowerUps(prev => ({ ...prev, math_shield: false }));
        setSenseiComment("Shield absorbed the chaos! Stay focused.");
      } else {
        setLives(prev => {
          if (prev <= 1) {
            setGameState('GAMEOVER');
            return 0;
          }
          return prev - 1;
        });
        setCombo(0);
        setMultiplier(1);
      }
      nextProblem(difficulty);
    }
  }, [gameState, currentProblem, score, difficulty, combo, multiplier, activePowerUps]);

  useEffect(() => {
    if (gameState === 'GAMEOVER') {
      setLifetimeScore(prev => prev + score);
      if (score > highScore) {
        setHighScore(score);
        localStorage.setItem('math-ninja-highscore', score.toString());
      }
    }
  }, [gameState, score, highScore]);

  return (
    <div className="relative w-full h-screen bg-[#0a0a0c] text-white overflow-hidden font-sans selection:bg-cyan-500/30">
      {/* Background Ambient Glow */}
      <div className="absolute inset-0 bg-[radial-gradient(circle_at_50%_50%,rgba(0,255,255,0.05),transparent_70%)]" />

      {/* Main Game Area */}
      <div className="relative w-full h-full flex flex-col md:flex-row p-4 gap-4">
        
        {/* Left Panel: Hand Tracking & HUD */}
        <div className="w-full md:w-1/3 flex flex-col gap-4">
          <div className="h-64 md:h-80">
            <HandTracker onTracking={setHandPoint} debug />
          </div>

          {/* HUD */}
          <div className="flex-1 bg-white/5 border border-white/10 rounded-2xl p-6 backdrop-blur-md flex flex-col gap-4">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-3">
                <div className="p-2 bg-cyan-500/20 rounded-lg">
                  <Trophy className="w-5 h-5 text-cyan-400" />
                </div>
                <div>
                  <p className="text-[10px] uppercase tracking-widest text-white/40 font-bold">Score</p>
                  <p className="text-2xl font-mono font-bold">{score}</p>
                </div>
              </div>
              <div className="flex items-center gap-3 text-right">
                <div>
                  <p className="text-[10px] uppercase tracking-widest text-white/40 font-bold">Time</p>
                  <p className={cn("text-2xl font-mono font-bold", timeLeft < 10 ? "text-red-400 animate-pulse" : "text-white")}>
                    {timeLeft}s
                  </p>
                </div>
                <div className="p-2 bg-white/10 rounded-lg">
                  <Timer className="w-5 h-5 text-white/60" />
                </div>
              </div>
            </div>

            <div className="h-px bg-white/10 w-full" />

            {/* Combo & Multiplier */}
            <div className="flex items-center justify-between bg-cyan-500/5 p-3 rounded-xl border border-cyan-500/10">
              <div className="flex items-center gap-2">
                <Zap className="w-4 h-4 text-yellow-400" />
                <span className="text-sm font-bold tracking-widest uppercase text-white/60">Combo</span>
                <span className="text-xl font-mono font-black text-yellow-400">{combo}</span>
              </div>
              <div className="flex items-center gap-2">
                <Star className="w-4 h-4 text-cyan-400" />
                <span className="text-xl font-mono font-black text-cyan-400">x{multiplier}</span>
              </div>
            </div>

            <div className="flex items-center justify-between">
              <div className="flex gap-1">
                {[...Array(3)].map((_, i) => (
                  <Heart 
                    key={i} 
                    className={cn("w-6 h-6 transition-colors duration-300", i < lives ? "text-red-500 fill-red-500" : "text-white/10")} 
                  />
                ))}
              </div>
              <div className="flex items-center gap-2 px-3 py-1 bg-white/10 rounded-full border border-white/10">
                <Coins className="w-3 h-3 text-yellow-500" />
                <p className="text-[10px] uppercase tracking-widest font-bold text-white/60">{spiritPoints}</p>
              </div>
            </div>

            {/* Power-ups Bar */}
            <div className="flex gap-2">
              {(Object.entries(inventory) as [string, number][]).map(([id, count]) => {
                const config = POWER_UPS.find(p => p.id === id);
                const isActive = activePowerUps[id];
                return (
                  <button
                    key={id}
                    onClick={() => activatePowerUp(id)}
                    disabled={count === 0 || isActive || gameState !== 'PLAYING'}
                    className={cn(
                      "flex-1 flex flex-col items-center gap-1 p-2 rounded-xl border transition-all",
                      isActive ? "bg-cyan-500 border-cyan-400 animate-pulse" : 
                      count > 0 ? "bg-white/10 border-white/20 hover:bg-white/20" : "bg-white/5 border-white/5 opacity-50 grayscale"
                    )}
                  >
                    {config?.icon}
                    <span className="text-[10px] font-bold">{count}</span>
                  </button>
                );
              })}
              <button 
                onClick={() => setShowShop(true)}
                className="p-2 bg-white/10 border border-white/20 rounded-xl hover:bg-white/20"
              >
                <ShoppingCart className="w-4 h-4" />
              </button>
            </div>

            {/* Sensei Comment */}
            <div className="p-4 bg-white/5 border border-white/10 rounded-xl flex gap-3 items-start">
              <MessageSquare className="w-4 h-4 text-cyan-400 mt-1 shrink-0" />
              <p className="text-xs italic text-white/70 leading-relaxed">
                "{senseiComment}"
              </p>
            </div>

            {gameState === 'PLAYING' && currentProblem && (
              <motion.div 
                initial={{ opacity: 0, y: 20 }}
                animate={{ opacity: 1, y: 0 }}
                key={currentProblem.question}
                className="mt-auto p-6 bg-cyan-500/10 border border-cyan-500/20 rounded-xl text-center"
              >
                <p className="text-xs uppercase tracking-[0.2em] text-cyan-400/60 font-bold mb-2">Current Equation</p>
                <h2 className="text-5xl font-mono font-black tracking-tighter text-cyan-300">
                  {currentProblem.question} = ?
                </h2>
              </motion.div>
            )}
          </div>
        </div>

        {/* Right Panel: 3D Game Scene */}
        <div className="flex-1 relative bg-white/5 border border-white/10 rounded-2xl overflow-hidden backdrop-blur-sm">
          <GameScene 
            currentProblem={currentProblem} 
            handPoint={handPoint} 
            onSlice={handleSlice}
            isPaused={gameState !== 'PLAYING'}
            gameSpeed={activePowerUps.time_freeze ? 0.3 : 1}
          />

          {/* Overlays */}
          <AnimatePresence>
            {gameState === 'START' && (
              <motion.div 
                initial={{ opacity: 0 }}
                animate={{ opacity: 1 }}
                exit={{ opacity: 0 }}
                className="absolute inset-0 flex items-center justify-center bg-black/80 backdrop-blur-xl z-50"
              >
                <div className="max-w-md w-full p-8 text-center">
                  <motion.div
                    initial={{ scale: 0.8, opacity: 0 }}
                    animate={{ scale: 1, opacity: 1 }}
                    transition={{ delay: 0.2 }}
                  >
                    <div className="mb-6">
                      <p className="text-cyan-400 text-xs font-black tracking-[0.3em] uppercase mb-1">
                        {getChapter(lifetimeScore).title}
                      </p>
                      <p className="text-white/40 text-[10px] italic">
                        {getChapter(lifetimeScore).desc}
                      </p>
                    </div>

                    <div className="w-24 h-24 bg-cyan-500/20 rounded-3xl flex items-center justify-center mx-auto mb-8 border border-cyan-500/30">
                      <Sword className="w-12 h-12 text-cyan-400" />
                    </div>
                    <h1 className="text-6xl font-black tracking-tighter mb-4 italic">
                      MATH<span className="text-cyan-400">NINJA</span>
                    </h1>
                    <p className="text-white/60 mb-12 text-lg leading-relaxed">
                      Protect the realm from chaotic numbers. Master the art of digital zen.
                    </p>
                    <button 
                      onClick={startGame}
                      className="group relative w-full py-5 bg-cyan-500 hover:bg-cyan-400 text-black font-black text-xl rounded-2xl transition-all active:scale-95 overflow-hidden"
                    >
                      <div className="absolute inset-0 bg-white/20 translate-y-full group-hover:translate-y-0 transition-transform duration-300" />
                      <span className="relative flex items-center justify-center gap-3">
                        <Play className="w-6 h-6 fill-current" />
                        ENTER THE DOJO
                      </span>
                    </button>
                    <div className="mt-8 flex items-center justify-center gap-8 text-white/40">
                      <button onClick={() => setShowShop(true)} className="flex items-center gap-2 hover:text-white transition-colors">
                        <ShoppingCart className="w-4 h-4" />
                        <span className="text-xs font-bold tracking-widest uppercase">Dojo Shop</span>
                      </button>
                      <div className="flex items-center gap-2">
                        <Info className="w-4 h-4" />
                        <span className="text-xs font-bold tracking-widest uppercase">How to Play</span>
                      </div>
                    </div>
                  </motion.div>
                </div>
              </motion.div>
            )}

            {showShop && (
              <motion.div 
                initial={{ opacity: 0 }}
                animate={{ opacity: 1 }}
                exit={{ opacity: 0 }}
                className="absolute inset-0 flex items-center justify-center bg-black/90 backdrop-blur-2xl z-[60]"
              >
                <div className="max-w-lg w-full p-8">
                  <div className="flex items-center justify-between mb-8">
                    <h2 className="text-3xl font-black tracking-tighter">DOJO UPGRADES</h2>
                    <div className="flex items-center gap-2 px-4 py-2 bg-yellow-500/20 border border-yellow-500/30 rounded-full">
                      <Coins className="w-4 h-4 text-yellow-500" />
                      <span className="font-mono font-bold">{spiritPoints}</span>
                    </div>
                  </div>

                  <div className="grid gap-4 mb-8">
                    {POWER_UPS.map(pu => (
                      <div key={pu.id} className="p-4 bg-white/5 border border-white/10 rounded-2xl flex items-center justify-between group hover:border-cyan-500/50 transition-colors">
                        <div className="flex items-center gap-4">
                          <div className="p-3 bg-white/10 rounded-xl group-hover:bg-cyan-500/20 transition-colors">
                            {pu.icon}
                          </div>
                          <div>
                            <h3 className="font-bold text-lg">{pu.name}</h3>
                            <p className="text-xs text-white/40">{pu.description}</p>
                          </div>
                        </div>
                        <button 
                          onClick={() => buyPowerUp(pu.id, pu.cost)}
                          disabled={spiritPoints < pu.cost}
                          className="px-6 py-2 bg-white text-black font-black rounded-xl disabled:opacity-50 disabled:grayscale hover:bg-cyan-400 transition-colors"
                        >
                          {pu.cost} SP
                        </button>
                      </div>
                    ))}
                  </div>

                  <button 
                    onClick={() => setShowShop(false)}
                    className="w-full py-4 border border-white/10 rounded-xl font-bold hover:bg-white/5 transition-colors"
                  >
                    RETURN TO DOJO
                  </button>
                </div>
              </motion.div>
            )}

            {gameState === 'GAMEOVER' && (
              <motion.div 
                initial={{ opacity: 0 }}
                animate={{ opacity: 1 }}
                exit={{ opacity: 0 }}
                className="absolute inset-0 flex items-center justify-center bg-black/90 backdrop-blur-2xl z-50"
              >
                <div className="max-w-md w-full p-8 text-center">
                  <h2 className="text-2xl font-bold tracking-widest text-white/40 uppercase mb-2">Session Ended</h2>
                  <h1 className="text-7xl font-black tracking-tighter mb-8">GAME OVER</h1>
                  
                  <div className="grid grid-cols-2 gap-4 mb-12">
                    <div className="p-6 bg-white/5 border border-white/10 rounded-2xl">
                      <p className="text-[10px] uppercase tracking-widest text-white/40 font-bold mb-1">Final Score</p>
                      <p className="text-4xl font-mono font-bold text-cyan-400">{score}</p>
                    </div>
                    <div className="p-6 bg-white/5 border border-white/10 rounded-2xl">
                      <p className="text-[10px] uppercase tracking-widest text-white/40 font-bold mb-1">Best Score</p>
                      <p className="text-4xl font-mono font-bold">{highScore}</p>
                    </div>
                  </div>

                  <button 
                    onClick={startGame}
                    className="w-full py-5 bg-white text-black font-black text-xl rounded-2xl transition-all hover:bg-white/90 active:scale-95 flex items-center justify-center gap-3"
                  >
                    <RefreshCw className="w-6 h-6" />
                    TRY AGAIN
                  </button>
                </div>
              </motion.div>
            )}
          </AnimatePresence>

          {/* Hand Cursor Overlay */}
          {handPoint && gameState === 'PLAYING' && (
            <div 
              className="absolute w-8 h-8 border-2 border-cyan-400 rounded-full pointer-events-none z-10 mix-blend-difference"
              style={{ 
                left: `${handPoint.x * 100}%`, 
                top: `${handPoint.y * 100}%`,
                transform: 'translate(-50%, -50%)'
              }}
            >
              <div className="absolute inset-0 bg-cyan-400/20 rounded-full animate-ping" />
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
