import { useState, useEffect, useCallback, useRef } from 'react';
import { motion, AnimatePresence } from 'motion/react';
import { 
  Trophy, 
  RotateCcw, 
  Play, 
  Pause, 
  Clock, 
  Settings2,
  ChevronLeft,
  Gamepad2,
  AlertCircle,
  Zap
} from 'lucide-react';
import confetti from 'canvas-confetti';
import { clsx, type ClassValue } from 'clsx';
import { twMerge } from 'tailwind-merge';

/**
 * Utility for Tailwind class merging
 */
function cn(...inputs: ClassValue[]) {
  return twMerge(clsx(inputs));
}

// --- Constants ---
const COLS = 6;
const ROWS = 10;
const INITIAL_ROWS = 4;
const TARGET_MIN = 10;
const TARGET_MAX = 25;
const TIME_MODE_SECONDS = 10;

type GameMode = 'classic' | 'time';
type GameState = 'menu' | 'playing' | 'paused' | 'gameover';

interface Block {
  id: string;
  value: number;
}

export default function App() {
  const [mode, setMode] = useState<GameMode>('classic');
  const [gameState, setGameState] = useState<GameState>('menu');
  const [grid, setGrid] = useState<(Block | null)[]>(Array(COLS * ROWS).fill(null));
  const [selectedIndices, setSelectedIndices] = useState<number[]>([]);
  const [targetSum, setTargetSum] = useState<number>(0);
  const [score, setScore] = useState(0);
  const [highScore, setHighScore] = useState(0);
  const [timeLeft, setTimeLeft] = useState(TIME_MODE_SECONDS);
  const [isNewRowWarning, setIsNewRowWarning] = useState(false);

  const timerRef = useRef<NodeJS.Timeout | null>(null);

  // --- Initialization ---
  const generateTarget = useCallback(() => {
    return Math.floor(Math.random() * (TARGET_MAX - TARGET_MIN + 1)) + TARGET_MIN;
  }, []);

  const createBlock = (val?: number): Block => ({
    id: Math.random().toString(36).substring(2, 9),
    value: val ?? Math.floor(Math.random() * 9) + 1,
  });

  const initGame = (selectedMode: GameMode) => {
    const newGrid = Array(COLS * ROWS).fill(null);
    // Fill bottom rows
    for (let r = ROWS - 1; r >= ROWS - INITIAL_ROWS; r--) {
      for (let c = 0; c < COLS; c++) {
        newGrid[r * COLS + c] = createBlock();
      }
    }
    setGrid(newGrid);
    setMode(selectedMode);
    setTargetSum(generateTarget());
    setScore(0);
    setGameState('playing');
    setSelectedIndices([]);
    setTimeLeft(TIME_MODE_SECONDS);
  };

  // --- Game Actions ---
  const addNewRow = useCallback(() => {
    setGrid(prev => {
      // Check for game over: if top row has any block
      const hasTopRow = prev.slice(0, COLS).some(cell => cell !== null);
      if (hasTopRow) {
        setGameState('gameover');
        return prev;
      }

      const nextGrid = [...prev];
      // Shift everything up
      for (let r = 0; r < ROWS - 1; r++) {
        for (let c = 0; c < COLS; c++) {
          nextGrid[r * COLS + c] = nextGrid[(r + 1) * COLS + c];
        }
      }
      // Add new row at bottom
      for (let c = 0; c < COLS; c++) {
        nextGrid[(ROWS - 1) * COLS + c] = createBlock();
      }
      return nextGrid;
    });
    
    // Reset timer for time mode
    if (mode === 'time') {
      setTimeLeft(TIME_MODE_SECONDS);
    }
  }, [mode]);

  const applyGravity = (currentGrid: (Block | null)[]) => {
    const nextGrid = [...currentGrid];
    for (let c = 0; c < COLS; c++) {
      let emptyRow = ROWS - 1;
      for (let r = ROWS - 1; r >= 0; r--) {
        if (nextGrid[r * COLS + c] !== null) {
          const block = nextGrid[r * COLS + c];
          nextGrid[r * COLS + c] = null;
          nextGrid[emptyRow * COLS + c] = block;
          emptyRow--;
        }
      }
    }
    return nextGrid;
  };

  const handleBlockClick = (index: number) => {
    if (gameState !== 'playing' || grid[index] === null) return;

    setSelectedIndices(prev => {
      if (prev.includes(index)) {
        return prev.filter(i => i !== index);
      }
      return [...prev, index];
    });
  };

  // --- Effects ---
  // Check sum
  useEffect(() => {
    if (selectedIndices.length === 0) return;

    const currentSum = selectedIndices.reduce((acc, idx) => acc + (grid[idx]?.value || 0), 0);

    if (currentSum === targetSum) {
      // Success!
      const clearedCount = selectedIndices.length;
      setScore(s => s + clearedCount * 10);
      
      // Update grid
      setGrid(prev => {
        const next = [...prev];
        selectedIndices.forEach(idx => {
          next[idx] = null;
        });
        return applyGravity(next);
      });

      setSelectedIndices([]);
      setTargetSum(generateTarget());

      // Classic mode: add row after success
      if (mode === 'classic') {
        setTimeout(addNewRow, 300);
      }

      // Visual feedback
      if (clearedCount >= 4) {
        confetti({
          particleCount: 40,
          spread: 70,
          origin: { y: 0.6 },
          colors: ['#10b981', '#3b82f6', '#f59e0b']
        });
      }
    } else if (currentSum > targetSum) {
      // Over the limit - clear selection
      const timer = setTimeout(() => setSelectedIndices([]), 300);
      return () => clearTimeout(timer);
    }
  }, [selectedIndices, targetSum, grid, mode, addNewRow, generateTarget]);

  // Timer for Time Mode
  useEffect(() => {
    if (gameState === 'playing' && mode === 'time') {
      timerRef.current = setInterval(() => {
        setTimeLeft(prev => {
          if (prev <= 1) {
            addNewRow();
            return TIME_MODE_SECONDS;
          }
          return prev - 1;
        });
      }, 1000);
    } else {
      if (timerRef.current) clearInterval(timerRef.current);
    }
    return () => {
      if (timerRef.current) clearInterval(timerRef.current);
    };
  }, [gameState, mode, addNewRow]);

  // High score
  useEffect(() => {
    if (score > highScore) setHighScore(score);
  }, [score, highScore]);

  // --- Render Helpers ---
  const currentSum = selectedIndices.reduce((acc, idx) => acc + (grid[idx]?.value || 0), 0);

  return (
    <div className="min-h-screen bg-[#0a0a0c] text-white font-sans selection:bg-emerald-500/30 overflow-hidden flex flex-col items-center justify-center p-4">
      {/* Background Glow */}
      <div className="fixed inset-0 overflow-hidden pointer-events-none">
        <div className="absolute top-[-10%] left-[-10%] w-[40%] h-[40%] bg-emerald-500/10 blur-[120px] rounded-full" />
        <div className="absolute bottom-[-10%] right-[-10%] w-[40%] h-[40%] bg-blue-500/10 blur-[120px] rounded-full" />
      </div>

      <AnimatePresence mode="wait">
        {gameState === 'menu' && (
          <motion.div 
            key="menu"
            initial={{ opacity: 0, scale: 0.9 }}
            animate={{ opacity: 1, scale: 1 }}
            exit={{ opacity: 0, scale: 1.1 }}
            className="z-10 w-full max-w-md bg-[#151619] border border-white/10 rounded-3xl p-8 shadow-2xl backdrop-blur-xl"
          >
            <div className="flex flex-col items-center text-center space-y-8">
              <div className="relative">
                <div className="absolute -inset-4 bg-emerald-500/20 blur-2xl rounded-full" />
                <Gamepad2 size={64} className="text-emerald-400 relative" />
              </div>
              
              <div>
                <h1 className="text-4xl font-bold tracking-tight mb-2 bg-gradient-to-br from-white to-white/60 bg-clip-text text-transparent">
                  Max数字爆破
                </h1>
                <p className="text-white/50 text-sm">组合数字以达到目标值</p>
              </div>

              <div className="grid grid-cols-1 gap-4 w-full">
                <button 
                  onClick={() => initGame('classic')}
                  className="group relative flex items-center justify-between p-6 bg-white/5 hover:bg-white/10 border border-white/5 rounded-2xl transition-all duration-300 overflow-hidden"
                >
                  <div className="absolute inset-0 bg-gradient-to-r from-emerald-500/0 via-emerald-500/5 to-emerald-500/0 translate-x-[-100%] group-hover:translate-x-[100%] transition-transform duration-1000" />
                  <div className="text-left">
                    <h3 className="font-semibold text-lg">经典模式</h3>
                    <p className="text-xs text-white/40">成功消除后新增一行。努力生存！</p>
                  </div>
                  <Zap className="text-emerald-400 group-hover:scale-110 transition-transform" />
                </button>

                <button 
                  onClick={() => initGame('time')}
                  className="group relative flex items-center justify-between p-6 bg-white/5 hover:bg-white/10 border border-white/5 rounded-2xl transition-all duration-300 overflow-hidden"
                >
                  <div className="absolute inset-0 bg-gradient-to-r from-blue-500/0 via-blue-500/5 to-blue-500/0 translate-x-[-100%] group-hover:translate-x-[100%] transition-transform duration-1000" />
                  <div className="text-left">
                    <h3 className="font-semibold text-lg">计时模式</h3>
                    <p className="text-xs text-white/40">在倒计时结束前完成。考验手速！</p>
                  </div>
                  <Clock className="text-blue-400 group-hover:scale-110 transition-transform" />
                </button>
              </div>

              {highScore > 0 && (
                <div className="flex items-center gap-2 text-white/40 text-sm bg-white/5 px-4 py-2 rounded-full">
                  <Trophy size={14} />
                  <span>最高分: {highScore}</span>
                </div>
              )}
            </div>
          </motion.div>
        )}

        {gameState !== 'menu' && (
          <motion.div 
            key="game"
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            className="z-10 w-full max-w-[420px] flex flex-col gap-4"
          >
            {/* Header Stats */}
            <div className="grid grid-cols-3 gap-3">
              <div className="bg-[#151619] border border-white/10 rounded-2xl p-3 flex flex-col items-center justify-center">
                <span className="text-[10px] uppercase tracking-widest text-white/40 font-bold mb-1">目标</span>
                <span className="text-3xl font-black text-emerald-400">{targetSum}</span>
              </div>
              <div className="bg-[#151619] border border-white/10 rounded-2xl p-3 flex flex-col items-center justify-center">
                <span className="text-[10px] uppercase tracking-widest text-white/40 font-bold mb-1">当前和</span>
                <span className={cn(
                  "text-3xl font-black transition-colors duration-200",
                  currentSum === targetSum ? "text-emerald-400" : 
                  currentSum > targetSum ? "text-red-400" : "text-white"
                )}>
                  {currentSum}
                </span>
              </div>
              <div className="bg-[#151619] border border-white/10 rounded-2xl p-3 flex flex-col items-center justify-center">
                <span className="text-[10px] uppercase tracking-widest text-white/40 font-bold mb-1">得分</span>
                <span className="text-3xl font-black text-blue-400">{score}</span>
              </div>
            </div>

            {/* Game Board Container */}
            <div className="relative bg-[#151619] border border-white/10 rounded-[32px] p-4 shadow-2xl overflow-hidden">
              {/* Grid Background Lines */}
              <div className="absolute inset-0 grid grid-cols-6 pointer-events-none opacity-5">
                {Array(6).fill(0).map((_, i) => (
                  <div key={i} className="border-r border-white" />
                ))}
              </div>

              {/* Time Bar (Time Mode) */}
              {mode === 'time' && (
                <div className="absolute top-0 left-0 w-full h-1 bg-white/5">
                  <motion.div 
                    className="h-full bg-blue-500"
                    initial={{ width: '100%' }}
                    animate={{ width: `${(timeLeft / TIME_MODE_SECONDS) * 100}%` }}
                    transition={{ duration: 1, ease: "linear" }}
                  />
                </div>
              )}

              {/* The Grid */}
              <div 
                className="grid grid-cols-6 gap-2 relative z-10"
                style={{ gridTemplateRows: `repeat(${ROWS}, 1fr)` }}
              >
                {grid.map((block, idx) => (
                  <div 
                    key={block?.id || `empty-${idx}`}
                    className="aspect-square relative"
                  >
                    <AnimatePresence>
                      {block && (
                        <motion.button
                          layoutId={block.id}
                          initial={{ scale: 0.8, opacity: 0 }}
                          animate={{ scale: 1, opacity: 1 }}
                          exit={{ scale: 1.2, opacity: 0 }}
                          onClick={() => handleBlockClick(idx)}
                          className={cn(
                            "w-full h-full rounded-xl flex items-center justify-center text-xl font-bold transition-all duration-200",
                            selectedIndices.includes(idx) 
                              ? "bg-emerald-500 text-black shadow-[0_0_20px_rgba(16,185,129,0.4)] scale-95" 
                              : "bg-white/5 hover:bg-white/10 text-white/80 border border-white/5"
                          )}
                        >
                          {block.value}
                        </motion.button>
                      )}
                    </AnimatePresence>
                  </div>
                ))}
              </div>

              {/* Game Over Overlay */}
              <AnimatePresence>
                {gameState === 'gameover' && (
                  <motion.div 
                    initial={{ opacity: 0 }}
                    animate={{ opacity: 1 }}
                    className="absolute inset-0 z-50 bg-black/80 backdrop-blur-sm flex flex-col items-center justify-center p-8 text-center"
                  >
                    <AlertCircle size={48} className="text-red-500 mb-4" />
                    <h2 className="text-3xl font-bold mb-2">游戏结束</h2>
                    <p className="text-white/60 mb-8">方块堆积到顶了！</p>
                    
                    <div className="flex flex-col gap-3 w-full">
                      <button 
                        onClick={() => initGame(mode)}
                        className="w-full py-4 bg-emerald-500 hover:bg-emerald-400 text-black font-bold rounded-2xl transition-colors flex items-center justify-center gap-2"
                      >
                        <RotateCcw size={20} />
                        再试一次
                      </button>
                      <button 
                        onClick={() => setGameState('menu')}
                        className="w-full py-4 bg-white/5 hover:bg-white/10 text-white font-bold rounded-2xl transition-colors"
                      >
                        返回主菜单
                      </button>
                    </div>
                  </motion.div>
                )}
              </AnimatePresence>

              {/* Pause Overlay */}
              <AnimatePresence>
                {gameState === 'paused' && (
                  <motion.div 
                    initial={{ opacity: 0 }}
                    animate={{ opacity: 1 }}
                    className="absolute inset-0 z-50 bg-black/60 backdrop-blur-sm flex flex-col items-center justify-center"
                  >
                    <button 
                      onClick={() => setGameState('playing')}
                      className="w-20 h-20 bg-emerald-500 rounded-full flex items-center justify-center text-black hover:scale-110 transition-transform"
                    >
                      <Play size={32} fill="currentColor" />
                    </button>
                    <span className="mt-4 font-bold tracking-widest uppercase text-sm">已暂停</span>
                  </motion.div>
                )}
              </AnimatePresence>
            </div>

            {/* Footer Controls */}
            <div className="flex items-center justify-between px-2">
              <button 
                onClick={() => setGameState('menu')}
                className="p-3 bg-white/5 hover:bg-white/10 rounded-2xl transition-colors text-white/60"
              >
                <ChevronLeft size={20} />
              </button>
              
              <div className="flex gap-2">
                <button 
                  onClick={() => setGameState(gameState === 'paused' ? 'playing' : 'paused')}
                  className="p-3 bg-white/5 hover:bg-white/10 rounded-2xl transition-colors text-white/60"
                >
                  {gameState === 'paused' ? <Play size={20} /> : <Pause size={20} />}
                </button>
                <button 
                  onClick={() => initGame(mode)}
                  className="p-3 bg-white/5 hover:bg-white/10 rounded-2xl transition-colors text-white/60"
                >
                  <RotateCcw size={20} />
                </button>
              </div>
            </div>
          </motion.div>
        )}
      </AnimatePresence>

      {/* Mobile Instructions Overlay (Optional) */}
      <div className="fixed bottom-4 text-[10px] text-white/20 uppercase tracking-[0.2em] font-medium pointer-events-none">
        点击数字使其相加等于目标值
      </div>
    </div>
  );
}
