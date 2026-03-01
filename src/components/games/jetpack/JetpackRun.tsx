'use client';

import React from 'react';
import { useJetpackRunGame } from './useJetpackRunGame';
import { JetpackRunCanvas } from './JetpackRunCanvas';
import { JetpackRunOverlays } from './JetpackRunOverlays';

interface JetpackRunProps {
  onPhaseChange?: (phase: string) => void;
  onScoreChange?: (score: number) => void;
}

const JetpackRun: React.FC<JetpackRunProps> = ({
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
  } = useJetpackRunGame({ onPhaseChange, onScoreChange });

  return (
    <div
      ref={containerRef}
      className="relative flex h-full w-full items-center justify-center overflow-hidden rounded-2xl border border-border bg-gray-200/50 backdrop-blur-md dark:bg-black/50 dark:backdrop-blur-md"
    >
      <JetpackRunCanvas
        snapshotRef={snapshotRef}
        canvasRef={canvasRef}
        phase={phase}
      />

      <JetpackRunOverlays
        phase={phase}
        score={score}
        highScore={highScore}
        onStart={startGame}
        onClose={closeGame}
      />
    </div>
  );
};

export default JetpackRun;
