'use client';

import React, { useEffect, useRef } from 'react';
import type { JetpackRunSnapshot } from './types';
import {
  COIN_RADIUS,
  HEALTH_PACK_R,
  MAX_HEALTH,
  POWERUP_RADIUS,
  SHIELD_DURATION_MS,
  BOOST_DURATION_MS,
} from './constants';

interface JetpackRunCanvasProps {
  snapshotRef: React.RefObject<JetpackRunSnapshot | null>;
  canvasRef: React.RefObject<HTMLCanvasElement | null>;
  phase: string;
}

export const JetpackRunCanvas: React.FC<JetpackRunCanvasProps> = ({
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

function drawFrame(ctx: CanvasRenderingContext2D, snap: JetpackRunSnapshot) {
  const { w, h, groundY, playerX, playerSize } = snap;
  const now = performance.now();
  const dark = document.documentElement.classList.contains('dark');

  ctx.clearRect(0, 0, w, h);
  ctx.fillStyle = dark ? 'rgba(10, 5, 20, 0.95)' : 'rgba(235, 235, 240, 0.95)';
  ctx.fillRect(0, 0, w, h);

  // Ground line
  ctx.strokeStyle = dark ? 'rgba(255,255,255,0.15)' : 'rgba(0,0,0,0.12)';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(0, groundY);
  ctx.lineTo(w, groundY);
  ctx.stroke();

  // ---- Obstacles ----
  const obstColor = dark ? '#ef4444' : '#dc2626';
  ctx.fillStyle = obstColor;
  for (const ob of snap.obstacles) {
    switch (ob.type) {
      case 'gap':
        ctx.fillRect(ob.x, 0, ob.w, ob.gapY);
        ctx.fillRect(ob.x, ob.gapY + ob.gapH, ob.w, groundY - ob.gapY - ob.gapH);
        break;
      case 'top':
        ctx.fillRect(ob.x, 0, ob.w, ob.gapH);
        break;
      case 'bottom':
        ctx.fillRect(ob.x, ob.gapY, ob.w, groundY - ob.gapY);
        break;
      case 'middle':
        ctx.fillRect(ob.x, ob.gapY, ob.w, ob.gapH);
        break;
    }
  }

  // Coins
  ctx.fillStyle = '#eab308';
  ctx.strokeStyle = dark ? '#a16207' : '#ca8a04';
  ctx.lineWidth = 1;
  for (const c of snap.coins) {
    ctx.beginPath();
    ctx.arc(c.x, c.y, COIN_RADIUS, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
  }

  // Health packs
  ctx.fillStyle = '#22c55e';
  ctx.strokeStyle = dark ? '#15803d' : '#16a34a';
  ctx.lineWidth = 1.5;
  for (const hp of snap.healthPacks) {
    ctx.beginPath();
    ctx.arc(hp.x, hp.y, HEALTH_PACK_R, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = '#fff';
    ctx.font = `bold ${HEALTH_PACK_R}px system-ui`;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText('+', hp.x, hp.y);
    ctx.fillStyle = '#22c55e';
  }

  // Powerup pickups
  for (const pu of snap.powerUps) {
    if (pu.kind === 'shield') {
      ctx.fillStyle = 'rgba(34, 211, 238, 0.85)';
      ctx.strokeStyle = '#06b6d4';
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      ctx.arc(pu.x, pu.y, POWERUP_RADIUS, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = '#fff';
      ctx.font = `bold ${POWERUP_RADIUS * 0.9}px system-ui`;
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText('🛡', pu.x, pu.y);
    } else {
      ctx.fillStyle = 'rgba(251, 146, 60, 0.85)';
      ctx.strokeStyle = '#ea580c';
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      ctx.arc(pu.x, pu.y, POWERUP_RADIUS, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = '#fff';
      ctx.font = `bold ${POWERUP_RADIUS * 0.9}px system-ui`;
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText('⚡', pu.x, pu.y);
    }
  }

  // Boost state
  const boostActive = snap.activeBoostUntil > now;

  // Boost trail (afterimage)
  if (boostActive) {
    const trailCount = 5;
    for (let t = trailCount; t >= 1; t--) {
      const alpha = 0.06 * (trailCount - t + 1);
      const offsetX = t * playerSize * 0.22;
      ctx.globalAlpha = alpha;
      ctx.fillStyle = dark ? '#fb923c' : '#f97316';
      const bw = playerSize * 0.5;
      const bh = playerSize * 0.75;
      ctx.beginPath();
      ctx.roundRect(playerX - bw / 2 - offsetX, snap.playerY + playerSize * 0.1, bw, bh, playerSize * 0.15);
      ctx.fill();
    }
    ctx.globalAlpha = 1;
  }

  // Player flash (hit-invincible only, not during shield/boost)
  const hitInvincible = snap.invincibleUntil > now;
  const shieldActive = snap.shieldActive;
  const flash = hitInvincible && !shieldActive && !boostActive && Math.floor(now / 80) % 2 === 0;
  if (flash) ctx.globalAlpha = 0.5;

  // Player body
  const py = snap.playerY;
  const onGround = py >= groundY - playerSize - 0.5;
  const ps = playerSize;
  const px = playerX;
  const bodyW = ps * 0.5;
  const bodyH = ps * 0.75;
  const bodyX = px - bodyW / 2;
  const bodyY = py + ps * 0.1;
  const headR = ps * 0.22;
  const headCx = px;
  const headCy = py + ps * 0.05;

  // Jetpack
  const jpW = ps * 0.16;
  const jpH = bodyH * 0.55;
  const jpX = bodyX - jpW + 1;
  const jpY = bodyY + bodyH * 0.2;
  ctx.fillStyle = dark ? '#64748b' : '#475569';
  ctx.beginPath();
  ctx.roundRect(jpX, jpY, jpW, jpH, 2);
  ctx.fill();

  // Body
  ctx.fillStyle = dark ? '#a78bfa' : '#7c3aed';
  ctx.beginPath();
  ctx.roundRect(bodyX, bodyY, bodyW, bodyH, ps * 0.15);
  ctx.fill();

  // Head
  ctx.fillStyle = dark ? '#c4b5fd' : '#8b5cf6';
  ctx.beginPath();
  ctx.arc(headCx, headCy, headR, 0, Math.PI * 2);
  ctx.fill();

  // Visor
  ctx.fillStyle = dark ? '#312e81' : '#1e1b4b';
  ctx.beginPath();
  ctx.arc(headCx + headR * 0.2, headCy - headR * 0.05, headR * 0.45, 0, Math.PI * 2);
  ctx.fill();

  // Legs
  const legLen = ps * 0.22;
  const legW = ps * 0.1;
  const legBaseY = bodyY + bodyH;
  if (onGround && !boostActive) {
    const lp = snap.legPhase;
    const leg1Off = Math.sin(lp) * ps * 0.12;
    const leg2Off = Math.sin(lp + Math.PI) * ps * 0.12;
    ctx.fillStyle = dark ? '#7c3aed' : '#5b21b6';
    ctx.fillRect(px - bodyW * 0.25 + leg1Off, legBaseY, legW, legLen);
    ctx.fillRect(px + bodyW * 0.05 + leg2Off, legBaseY, legW, legLen);
  } else {
    ctx.fillStyle = dark ? '#7c3aed' : '#5b21b6';
    ctx.fillRect(px - bodyW * 0.25, legBaseY, legW, legLen * 0.7);
    ctx.fillRect(px + bodyW * 0.05, legBaseY, legW, legLen * 0.7);
  }

  // ---- Flames ----
  if (boostActive) {
    // Boost: horizontal fire shooting LEFT (behind)
    const flameLen = ps * 0.5 + Math.random() * ps * 0.25;
    const flameCy = bodyY + bodyH * 0.5;
    const flameRight = jpX;
    const flameLeft = flameRight - flameLen;

    const grad = ctx.createLinearGradient(flameRight, flameCy, flameLeft, flameCy);
    grad.addColorStop(0, '#fbbf24');
    grad.addColorStop(0.4, '#f97316');
    grad.addColorStop(1, 'rgba(239,68,68,0)');
    ctx.fillStyle = grad;

    const flameHalfH = jpH * 0.45;
    ctx.beginPath();
    ctx.moveTo(flameRight, flameCy - flameHalfH);
    ctx.quadraticCurveTo(flameLeft, flameCy, flameRight, flameCy + flameHalfH);
    ctx.fill();

    // Secondary smaller flame
    const flame2Len = ps * 0.3 + Math.random() * ps * 0.15;
    const flame2Left = flameRight - flame2Len;
    const grad2 = ctx.createLinearGradient(flameRight, flameCy, flame2Left, flameCy);
    grad2.addColorStop(0, 'rgba(251,191,36,0.6)');
    grad2.addColorStop(1, 'rgba(249,115,22,0)');
    ctx.fillStyle = grad2;
    ctx.beginPath();
    ctx.moveTo(flameRight, flameCy - flameHalfH * 0.6);
    ctx.quadraticCurveTo(flame2Left, flameCy + flameHalfH * 0.3, flameRight, flameCy + flameHalfH * 0.6);
    ctx.fill();
  } else if (snap.thrustActive && !onGround) {
    const flameH = ps * 0.3 + Math.random() * ps * 0.15;
    const flameCx = jpX + jpW / 2;
    const flameTop = jpY + jpH;
    const grad = ctx.createLinearGradient(flameCx, flameTop, flameCx, flameTop + flameH);
    grad.addColorStop(0, '#fbbf24');
    grad.addColorStop(0.5, '#f97316');
    grad.addColorStop(1, 'rgba(239,68,68,0)');
    ctx.fillStyle = grad;
    ctx.beginPath();
    ctx.moveTo(flameCx - jpW * 0.6, flameTop);
    ctx.quadraticCurveTo(flameCx, flameTop + flameH, flameCx + jpW * 0.6, flameTop);
    ctx.fill();
  } else if (snap.thrustActive && onGround) {
    const flameCx = jpX + jpW / 2;
    const flameH = ps * 0.2 + Math.random() * ps * 0.1;
    const flameTop = jpY + jpH;
    const grad = ctx.createLinearGradient(flameCx, flameTop, flameCx, flameTop + flameH);
    grad.addColorStop(0, '#fbbf24');
    grad.addColorStop(1, 'rgba(239,68,68,0)');
    ctx.fillStyle = grad;
    ctx.beginPath();
    ctx.moveTo(flameCx - jpW * 0.5, flameTop);
    ctx.quadraticCurveTo(flameCx, flameTop + flameH, flameCx + jpW * 0.5, flameTop);
    ctx.fill();
  }

  if (flash) ctx.globalAlpha = 1;

  // Shield aura
  if (shieldActive) {
    const auraR = ps * 0.6;
    const auraCx = px;
    const auraCy = py + ps * 0.45;
    ctx.strokeStyle = 'rgba(34, 211, 238, 0.7)';
    ctx.lineWidth = 2.5;
    ctx.beginPath();
    ctx.arc(auraCx, auraCy, auraR, 0, Math.PI * 2);
    ctx.stroke();
    ctx.strokeStyle = 'rgba(34, 211, 238, 0.25)';
    ctx.lineWidth = 6;
    ctx.beginPath();
    ctx.arc(auraCx, auraCy, auraR + 2, 0, Math.PI * 2);
    ctx.stroke();
  }

  // Health hearts (top-left)
  const hearts = snap.health;
  const heartX = 14;
  const heartY = 14;
  const heartR = 5;
  for (let i = 0; i < MAX_HEALTH; i++) {
    ctx.fillStyle = i < hearts ? '#ef4444' : (dark ? 'rgba(255,255,255,0.2)' : 'rgba(0,0,0,0.15)');
    ctx.beginPath();
    ctx.arc(heartX + i * (heartR * 2.4), heartY, heartR, 0, Math.PI * 2);
    ctx.fill();
  }

  // ---- Powerup HUD (top-right) ----
  const hudX = w - 14;
  const hudY = 12;
  let hudOffset = 0;

  // Shield timer bar
  if (shieldActive) {
    const remaining = Math.max(0, snap.activeShieldUntil - now);
    const pct = remaining / SHIELD_DURATION_MS;
    ctx.fillStyle = 'rgba(34, 211, 238, 0.3)';
    ctx.beginPath();
    ctx.roundRect(hudX - 44 - hudOffset, hudY - 6, 44, 16, 4);
    ctx.fill();
    ctx.fillStyle = 'rgba(34, 211, 238, 0.8)';
    ctx.beginPath();
    ctx.roundRect(hudX - 42 - hudOffset, hudY - 4, 40 * pct, 12, 3);
    ctx.fill();
    ctx.fillStyle = '#fff';
    ctx.font = 'bold 8px system-ui';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText('🛡', hudX - 22 - hudOffset, hudY + 2);
    hudOffset += 50;
  }

  // Boost timer bar
  if (boostActive) {
    const remaining = Math.max(0, snap.activeBoostUntil - now);
    const pct = remaining / BOOST_DURATION_MS;
    ctx.fillStyle = 'rgba(251, 146, 60, 0.3)';
    ctx.beginPath();
    ctx.roundRect(hudX - 44 - hudOffset, hudY - 6, 44, 16, 4);
    ctx.fill();
    ctx.fillStyle = 'rgba(251, 146, 60, 0.8)';
    ctx.beginPath();
    ctx.roundRect(hudX - 42 - hudOffset, hudY - 4, 40 * pct, 12, 3);
    ctx.fill();
    ctx.fillStyle = '#fff';
    ctx.font = 'bold 8px system-ui';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText('⚡', hudX - 22 - hudOffset, hudY + 2);
  }

  void h;
}
