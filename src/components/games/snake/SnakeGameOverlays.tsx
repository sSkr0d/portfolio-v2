'use client';

import React from 'react';
import type { Phase } from './types';

interface SnakeGameOverlaysProps {
  phase: Phase;
  score: number;
  highScore: number;
  onStart: () => void;
  onClose: () => void;
}

export const SnakeGameOverlays: React.FC<SnakeGameOverlaysProps> = ({
  phase,
  score,
  highScore,
  onStart,
  onClose,
}) => {
  if (phase === 'intro') {
    return (
      <div className="flex flex-col items-center justify-center gap-2 p-3">
        <h3 className="text-sm font-bold uppercase tracking-wider text-foreground">
          Snake
        </h3>
        <p className="text-center text-[10px] leading-tight text-muted-foreground">
          Arrow keys or WASD to move.
          <br />
          Walls wrap around. Don&apos;t hit yourself.
        </p>
        <button
          onClick={onStart}
          className="mt-1 rounded-lg bg-primary px-4 py-1 text-xs font-semibold text-primary-foreground transition-opacity hover:opacity-90"
        >
          Start
        </button>
      </div>
    );
  }

  if (phase === 'gameover') {
    return (
      <div className="absolute inset-0 z-10 flex flex-col items-center justify-center gap-1 bg-black/60 dark:bg-black/70">
        <span className="text-sm font-bold uppercase tracking-wider text-white">
          Game Over
        </span>
        <span className="text-xs text-white/80">Score: {score}</span>
        <span className="text-[10px] text-white/60">Best: {highScore}</span>
        <div className="mt-1 flex gap-2">
          <button
            onClick={onStart}
            className="rounded-lg bg-primary px-3 py-1 text-[10px] font-semibold text-primary-foreground transition-opacity hover:opacity-90"
          >
            Restart
          </button>
          <button
            onClick={onClose}
            className="rounded-lg border border-white/30 px-3 py-1 text-[10px] font-semibold text-white transition-opacity hover:bg-white/10"
          >
            Close
          </button>
        </div>
      </div>
    );
  }

  return null;
};
