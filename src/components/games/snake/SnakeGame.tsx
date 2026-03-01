'use client';

import React from 'react';
import { useSnakeGame } from './useSnakeGame';
import { SnakeGameCanvas } from './SnakeGameCanvas';
import { SnakeGameOverlays } from './SnakeGameOverlays';

interface SnakeGameProps {
  onPhaseChange?: (phase: string) => void;
  onScoreChange?: (score: number) => void;
}

const SnakeGame: React.FC<SnakeGameProps> = ({
  onPhaseChange,
  onScoreChange,
}) => {
  const {
    phase,
    score,
    highScore,
    snapshotRef,
    startGame,
    closeGame,
    containerRef,
    canvasRef,
  } = useSnakeGame({ onPhaseChange, onScoreChange });

  return (
    <div
      ref={containerRef}
      className="relative flex h-full w-full items-center justify-center overflow-hidden rounded-2xl border border-border bg-gray-200/50 backdrop-blur-md dark:bg-black/50 dark:backdrop-blur-md"
    >
      <SnakeGameCanvas
        snapshotRef={snapshotRef}
        canvasRef={canvasRef}
        phase={phase}
      />

      <SnakeGameOverlays
        phase={phase}
        score={score}
        highScore={highScore}
        onStart={startGame}
        onClose={closeGame}
      />
    </div>
  );
};

export default SnakeGame;
