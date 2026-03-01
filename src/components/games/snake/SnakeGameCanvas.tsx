'use client';

import React, { useEffect, useRef } from 'react';
import type { SnakeGameSnapshot, Point } from './types';

interface SnakeGameCanvasProps {
  snapshotRef: React.RefObject<SnakeGameSnapshot | null>;
  canvasRef: React.RefObject<HTMLCanvasElement | null>;
  phase: string;
}

export const SnakeGameCanvas: React.FC<SnakeGameCanvasProps> = ({
  snapshotRef,
  canvasRef,
  phase,
}) => {
  const rafRef = useRef(0);

  useEffect(() => {
    if (phase !== 'playing' && phase !== 'gameover') return;

    const render = () => {
      const canvas = canvasRef.current;
      const snap = snapshotRef.current;
      if (!canvas || !snap) {
        rafRef.current = requestAnimationFrame(render);
        return;
      }
      const ctx = canvas.getContext('2d');
      if (!ctx) return;

      drawFrame(ctx, snap);
      rafRef.current = requestAnimationFrame(render);
    };

    rafRef.current = requestAnimationFrame(render);
    return () => cancelAnimationFrame(rafRef.current);
  }, [phase, canvasRef, snapshotRef]);

  return (
    <canvas
      ref={canvasRef}
      className={`block${phase === 'playing' || phase === 'gameover' ? '' : ' hidden'}`}
    />
  );
};

// ---- Drawing ----

function drawFrame(ctx: CanvasRenderingContext2D, snap: SnakeGameSnapshot) {
  const { cols, rows, cellSize } = snap;
  const w = cols * cellSize;
  const h = rows * cellSize;
  const now = performance.now();
  const dark = document.documentElement.classList.contains('dark');

  // Interpolation factor
  const elapsed = now - snap.lastTickTime;
  const t = Math.min(1, elapsed / snap.tickMs);

  // Background
  ctx.clearRect(0, 0, w, h);
  ctx.fillStyle = dark ? 'rgba(10, 5, 20, 0.9)' : 'rgba(235, 235, 240, 0.9)';
  ctx.fillRect(0, 0, w, h);

  // Grid lines
  ctx.strokeStyle = dark ? 'rgba(255,255,255,0.05)' : 'rgba(0,0,0,0.05)';
  ctx.lineWidth = 0.5;
  for (let x = 0; x <= cols; x++) {
    ctx.beginPath();
    ctx.moveTo(x * cellSize, 0);
    ctx.lineTo(x * cellSize, h);
    ctx.stroke();
  }
  for (let y = 0; y <= rows; y++) {
    ctx.beginPath();
    ctx.moveTo(0, y * cellSize);
    ctx.lineTo(w, y * cellSize);
    ctx.stroke();
  }

  // Food with breathing animation
  const food = snap.food;
  const fx = food.x * cellSize + cellSize / 2;
  const fy = food.y * cellSize + cellSize / 2;
  const breathe = 1 + 0.25 * Math.sin(now / 250);
  const foodRadius = cellSize * 0.3 * breathe;

  ctx.save();
  ctx.shadowColor = '#ef4444';
  ctx.shadowBlur = cellSize * 0.8 * breathe;
  ctx.fillStyle = '#ef4444';
  ctx.beginPath();
  ctx.arc(fx, fy, foodRadius, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();

  // Snake with smooth interpolation
  const curr = snap.snake;
  const prev = snap.prevSnake;
  if (curr.length === 0) return;

  const bodyColor = dark ? '#8b5cf6' : '#6d28d9';
  const headColor = dark ? '#a78bfa' : '#7c3aed';
  const bodyWidth = cellSize * 0.65;

  // Compute interpolated pixel centers
  const centers = curr.map((seg, i) => {
    const p = prev[i];
    if (!p) {
      return {
        x: seg.x * cellSize + cellSize / 2,
        y: seg.y * cellSize + cellSize / 2,
      };
    }

    const dx = seg.x - p.x;
    const dy = seg.y - p.y;

    // Skip interpolation for wrap-around jumps
    if (Math.abs(dx) > 1 || Math.abs(dy) > 1) {
      return {
        x: seg.x * cellSize + cellSize / 2,
        y: seg.y * cellSize + cellSize / 2,
      };
    }

    return {
      x: (p.x + dx * t) * cellSize + cellSize / 2,
      y: (p.y + dy * t) * cellSize + cellSize / 2,
    };
  });

  // Body: thick rounded path with clean corners
  if (centers.length > 1) {
    ctx.strokeStyle = bodyColor;
    ctx.lineWidth = bodyWidth;
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';

    ctx.beginPath();
    ctx.moveTo(centers[0].x, centers[0].y);

    for (let i = 1; i < centers.length; i++) {
      const a = centers[i - 1];
      const b = centers[i];
      const adx = Math.abs(b.x - a.x);
      const ady = Math.abs(b.y - a.y);

      if (adx > cellSize * 1.5 || ady > cellSize * 1.5) {
        ctx.stroke();
        ctx.beginPath();
        ctx.moveTo(b.x, b.y);
        continue;
      }

      // Corner waypoint for axis-aligned turns
      if (adx > 0.5 && ady > 0.5) {
        const segDy = curr[i - 1].y - (prev[i - 1]?.y ?? curr[i - 1].y);
        if (segDy !== 0) {
          ctx.lineTo(a.x, b.y);
        } else {
          ctx.lineTo(b.x, a.y);
        }
      }

      ctx.lineTo(b.x, b.y);
    }
    ctx.stroke();
  }

  // Head circle
  const hc = centers[0];
  const headRadius = cellSize * 0.42;

  ctx.fillStyle = headColor;
  ctx.beginPath();
  ctx.arc(hc.x, hc.y, headRadius, 0, Math.PI * 2);
  ctx.fill();

  // Eyes
  const dir = snap.direction;
  const eyeOff = headRadius * 0.38;
  const eyeR = headRadius * 0.22;
  const pupilR = eyeR * 0.55;

  let e1: Point;
  let e2: Point;
  switch (dir) {
    case 'right':
      e1 = { x: hc.x + eyeOff * 0.7, y: hc.y - eyeOff };
      e2 = { x: hc.x + eyeOff * 0.7, y: hc.y + eyeOff };
      break;
    case 'left':
      e1 = { x: hc.x - eyeOff * 0.7, y: hc.y - eyeOff };
      e2 = { x: hc.x - eyeOff * 0.7, y: hc.y + eyeOff };
      break;
    case 'up':
      e1 = { x: hc.x - eyeOff, y: hc.y - eyeOff * 0.7 };
      e2 = { x: hc.x + eyeOff, y: hc.y - eyeOff * 0.7 };
      break;
    default:
      e1 = { x: hc.x - eyeOff, y: hc.y + eyeOff * 0.7 };
      e2 = { x: hc.x + eyeOff, y: hc.y + eyeOff * 0.7 };
      break;
  }

  // Eye whites
  ctx.fillStyle = 'white';
  ctx.beginPath();
  ctx.arc(e1.x, e1.y, eyeR, 0, Math.PI * 2);
  ctx.fill();
  ctx.beginPath();
  ctx.arc(e2.x, e2.y, eyeR, 0, Math.PI * 2);
  ctx.fill();

  // Pupils
  const ps = eyeR * 0.3;
  const px = dir === 'right' ? ps : dir === 'left' ? -ps : 0;
  const py = dir === 'down' ? ps : dir === 'up' ? -ps : 0;

  ctx.fillStyle = '#1e1b4b';
  ctx.beginPath();
  ctx.arc(e1.x + px, e1.y + py, pupilR, 0, Math.PI * 2);
  ctx.fill();
  ctx.beginPath();
  ctx.arc(e2.x + px, e2.y + py, pupilR, 0, Math.PI * 2);
  ctx.fill();
}
