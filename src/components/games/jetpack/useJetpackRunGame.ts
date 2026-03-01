'use client';

import { useRef, useEffect, useState, useCallback } from 'react';
import type { Phase, Obstacle, ObstacleType, Coin, HealthPack, PowerUp, JetpackRunEvent, JetpackRunSnapshot } from './types';
import {
    LS_KEY,
    GRAVITY, THRUST,
    BASE_SPEED, SPEED_INC,
    OBSTACLE_GAP_MIN, OBSTACLE_GAP_MAX, OBSTACLE_W,
    SPAWN_INTERVAL_MIN, SPAWN_INTERVAL_MAX,
    OBSTACLE_MIN_HEIGHT_RATIO,
    COIN_RADIUS, COIN_VALUE, COIN_SPAWN_INTERVAL,
    MAX_HEALTH, HEALTH_PACK_R,
    HEALTH_PACK_SPAWN_INTERVAL_MIN, HEALTH_PACK_SPAWN_INTERVAL_MAX,
    INVINCIBLE_MS,
    POWERUP_RADIUS,
    SHIELD_SPAWN_INTERVAL_MIN, SHIELD_SPAWN_INTERVAL_MAX,
    SHIELD_DURATION_MS,
    BOOST_SPAWN_INTERVAL_MIN, BOOST_SPAWN_INTERVAL_MAX,
    BOOST_DURATION_MS, BOOST_SPEED_MULT,
    BOOST_FLY_Y_RATIO, BOOST_PLAYER_X_RATIO,
    BOOST_TRANSITION_IN_MS, BOOST_TRANSITION_OUT_MS,
    BOOST_POST_INVINCIBLE_MS,
    SCORE_DISTANCE_DIVISOR,
} from './constants';

interface UseJetpackRunGameOptions {
    onPhaseChange?: (phase: string) => void;
    onScoreChange?: (score: number) => void;
    onEvent?: (event: JetpackRunEvent) => void;
}

function randRange(min: number, max: number) {
    return min + Math.random() * (max - min);
}

function randomObstacleType(): ObstacleType {
    const r = Math.random();
    if (r < 0.30) return 'gap';
    if (r < 0.50) return 'top';
    if (r < 0.70) return 'bottom';
    return 'middle';
}

/** Ease in-out for smooth transitions */
function easeInOutCubic(t: number): number {
    return t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2;
}

export function useJetpackRunGame({
    onPhaseChange,
    onScoreChange,
    onEvent,
}: UseJetpackRunGameOptions) {
    const containerRef = useRef<HTMLDivElement>(null);
    const canvasRef = useRef<HTMLCanvasElement>(null);

    const [phase, setPhase] = useState<Phase>('intro');
    const [score, setScore] = useState(0);
    const [highScore, setHighScore] = useState(0);

    // ---- refs ----
    const phaseRef = useRef<Phase>('intro');
    const loopRef = useRef<number>(0);
    const playerRef = useRef({ y: 0, vy: 0 });
    const thrustRef = useRef(false);
    const obstaclesRef = useRef<Obstacle[]>([]);
    const coinsRef = useRef<Coin[]>([]);
    const healthPacksRef = useRef<HealthPack[]>([]);
    const powerUpsRef = useRef<PowerUp[]>([]);
    const distRef = useRef(0);
    const bonusScoreRef = useRef(0);
    const totalScoreRef = useRef(0);
    const nextSpawnRef = useRef(0);
    const nextCoinSpawnRef = useRef(0);
    const nextHealthPackSpawnRef = useRef(0);
    const nextShieldSpawnRef = useRef(0);
    const nextBoostSpawnRef = useRef(0);
    const lastFrameRef = useRef(0);
    const sizeRef = useRef({ w: 0, h: 0, groundY: 0, playerX: 0, playerSize: 0 });
    const legPhaseRef = useRef(0);
    const healthRef = useRef(MAX_HEALTH);
    const invincibleUntilRef = useRef(0);

    // Shield: timer + break on hit
    const shieldActiveRef = useRef(false);
    const activeShieldUntilRef = useRef(0);

    // Boost: timer + smooth transitions
    const activeBoostUntilRef = useRef(0);
    const boostStartTimeRef = useRef(0);

    // Snapshot published each frame for the canvas
    const snapshotRef = useRef<JetpackRunSnapshot | null>(null);

    // Stable callback refs
    const onPhaseChangeRef = useRef(onPhaseChange);
    const onScoreChangeRef = useRef(onScoreChange);
    const onEventRef = useRef(onEvent);
    useEffect(() => { onPhaseChangeRef.current = onPhaseChange; }, [onPhaseChange]);
    useEffect(() => { onScoreChangeRef.current = onScoreChange; }, [onScoreChange]);
    useEffect(() => { onEventRef.current = onEvent; }, [onEvent]);

    // Load high score
    useEffect(() => {
        try {
            const stored = localStorage.getItem(LS_KEY);
            if (stored) setHighScore(Number(stored));
        } catch { /* noop */ }
    }, []);

    useEffect(() => {
        phaseRef.current = phase;
        onPhaseChangeRef.current?.(phase);
    }, [phase]);

    useEffect(() => {
        onScoreChangeRef.current?.(score);
    }, [score]);

    const computeSize = useCallback(() => {
        if (!containerRef.current) return;
        const { clientWidth: w, clientHeight: h } = containerRef.current;
        if (w === 0 || h === 0) return;
        const groundY = h - 6;
        const playerSize = Math.max(12, Math.min(w, h) * 0.18);
        const playerX = w * 0.18;
        sizeRef.current = { w, h, groundY, playerX, playerSize };
        if (canvasRef.current) {
            canvasRef.current.width = w;
            canvasRef.current.height = h;
        }
    }, []);

    useEffect(() => {
        if (!containerRef.current) return;
        const el = containerRef.current;
        const ro = new ResizeObserver(() => computeSize());
        ro.observe(el);
        computeSize();
        return () => ro.disconnect();
    }, [computeSize]);

    const startGame = useCallback(() => {
        computeSize();
        const { groundY, playerSize } = sizeRef.current;
        playerRef.current = { y: groundY - playerSize, vy: 0 };
        thrustRef.current = false;
        obstaclesRef.current = [];
        coinsRef.current = [];
        healthPacksRef.current = [];
        powerUpsRef.current = [];
        distRef.current = 0;
        bonusScoreRef.current = 0;
        totalScoreRef.current = 0;
        nextSpawnRef.current = SPAWN_INTERVAL_MAX;
        nextCoinSpawnRef.current = COIN_SPAWN_INTERVAL;
        nextHealthPackSpawnRef.current = randRange(HEALTH_PACK_SPAWN_INTERVAL_MIN, HEALTH_PACK_SPAWN_INTERVAL_MAX);
        nextShieldSpawnRef.current = randRange(SHIELD_SPAWN_INTERVAL_MIN, SHIELD_SPAWN_INTERVAL_MAX);
        nextBoostSpawnRef.current = randRange(BOOST_SPAWN_INTERVAL_MIN, BOOST_SPAWN_INTERVAL_MAX);
        lastFrameRef.current = performance.now();
        legPhaseRef.current = 0;
        healthRef.current = MAX_HEALTH;
        invincibleUntilRef.current = 0;
        shieldActiveRef.current = false;
        activeShieldUntilRef.current = 0;
        activeBoostUntilRef.current = 0;
        boostStartTimeRef.current = 0;
        setScore(0);
        setPhase('playing');
        onEventRef.current?.('start');
    }, [computeSize]);

    const closeGame = useCallback(() => {
        onPhaseChangeRef.current?.('closed');
    }, []);

    // ---- Game loop ----
    useEffect(() => {
        if (phase !== 'playing') return;

        const endGame = () => {
            const finalScore = totalScoreRef.current;
            const hs = Math.max(finalScore, Number(localStorage.getItem(LS_KEY) || '0'));
            setHighScore(hs);
            try { localStorage.setItem(LS_KEY, String(hs)); } catch { /* noop */ }
            setPhase('gameover');
            onEventRef.current?.('game_over');
        };

        const tick = (now: number) => {
            if (phaseRef.current !== 'playing') return;
            const dt = Math.min(now - lastFrameRef.current, 32) / 16;
            lastFrameRef.current = now;

            const { w, groundY, playerSize, playerX: basePx } = sizeRef.current;
            const player = playerRef.current;

            // ---- Boost state machine ----
            const boostEndTime = activeBoostUntilRef.current;
            const boostStartTime = boostStartTimeRef.current;
            const boostActivePhase = boostEndTime > now; // speed/auto-fly active
            const boostTransitionOutEnd = boostEndTime + BOOST_TRANSITION_OUT_MS;
            const boostTransitioningOut = !boostActivePhase && boostEndTime > 0 && now < boostTransitionOutEnd;
            const boostPostInvincibleEnd = boostTransitionOutEnd + BOOST_POST_INVINCIBLE_MS;
            const boostPostInvincible = !boostActivePhase && !boostTransitioningOut && boostEndTime > 0 && now < boostPostInvincibleEnd;

            // Speed (boost multiplier only during active phase)
            const baseSpeed = BASE_SPEED + Math.floor(totalScoreRef.current / 10) * SPEED_INC;
            const speed = boostActivePhase ? baseSpeed * BOOST_SPEED_MULT : baseSpeed;

            // ---- Player X with smooth transitions ----
            const boostedX = w * BOOST_PLAYER_X_RATIO;
            let px = basePx;
            if (boostActivePhase) {
                // Transition IN: smooth lerp over BOOST_TRANSITION_IN_MS
                const elapsed = now - boostStartTime;
                const t = Math.min(1, elapsed / BOOST_TRANSITION_IN_MS);
                px = basePx + (boostedX - basePx) * easeInOutCubic(t);
            } else if (boostTransitioningOut) {
                // Transition OUT: smooth lerp back
                const elapsed = now - boostEndTime;
                const t = Math.min(1, elapsed / BOOST_TRANSITION_OUT_MS);
                px = boostedX + (basePx - boostedX) * easeInOutCubic(t);
            }

            // ---- Physics ----
            if (boostActivePhase) {
                // Auto-fly during boost
                const targetY = groundY * BOOST_FLY_Y_RATIO;
                const diff = targetY - player.y;
                player.vy = diff * 0.08;
                player.y += player.vy * dt;
            } else {
                if (thrustRef.current) {
                    player.vy += THRUST * dt;
                } else {
                    player.vy += GRAVITY * dt;
                }
                player.y += player.vy * dt;
            }

            // Floor
            if (player.y >= groundY - playerSize) {
                player.y = groundY - playerSize;
                player.vy = 0;
                legPhaseRef.current += speed * dt * 0.5;
            }

            // Ceiling
            if (player.y < 0) {
                player.y = 0;
                player.vy = 0;
            }

            // ---- Scroll entities ----
            const obstacles = obstaclesRef.current;
            for (let i = obstacles.length - 1; i >= 0; i--) {
                obstacles[i].x -= speed * dt;
                if (obstacles[i].x + obstacles[i].w < 0) obstacles.splice(i, 1);
            }

            const coins = coinsRef.current;
            for (let i = coins.length - 1; i >= 0; i--) {
                coins[i].x -= speed * dt;
                if (coins[i].x + COIN_RADIUS < 0) coins.splice(i, 1);
            }

            const healthPacks = healthPacksRef.current;
            for (let i = healthPacks.length - 1; i >= 0; i--) {
                healthPacks[i].x -= speed * dt;
                if (healthPacks[i].x + HEALTH_PACK_R < 0) healthPacks.splice(i, 1);
            }

            const powerUps = powerUpsRef.current;
            for (let i = powerUps.length - 1; i >= 0; i--) {
                powerUps[i].x -= speed * dt;
                if (powerUps[i].x + POWERUP_RADIUS < 0) powerUps.splice(i, 1);
            }

            // Accumulate distance
            distRef.current += speed * dt;

            // ---- Spawn obstacles ----
            const minH = groundY * OBSTACLE_MIN_HEIGHT_RATIO;
            nextSpawnRef.current -= speed * dt;
            if (nextSpawnRef.current <= 0) {
                const obsType = randomObstacleType();
                let gapY = 0;
                let gapH = 0;

                switch (obsType) {
                    case 'gap': {
                        gapH = groundY * (OBSTACLE_GAP_MIN + Math.random() * (OBSTACLE_GAP_MAX - OBSTACLE_GAP_MIN));
                        const maxGapY = groundY - gapH - 4;
                        gapY = Math.max(minH, Math.random() * maxGapY);
                        // Ensure bottom block is also at least minH
                        if (groundY - (gapY + gapH) < minH) {
                            gapY = groundY - gapH - minH;
                        }
                        break;
                    }
                    case 'top': {
                        const blockH = Math.max(minH, groundY * (0.2 + Math.random() * 0.25));
                        gapY = 0;
                        gapH = blockH;
                        break;
                    }
                    case 'bottom': {
                        const blockH = Math.max(minH, groundY * (0.2 + Math.random() * 0.25));
                        gapY = groundY - blockH;
                        gapH = blockH;
                        break;
                    }
                    case 'middle': {
                        const blockH = Math.max(minH, groundY * (0.15 + Math.random() * 0.2));
                        const minY = groundY * 0.2;
                        const maxY = groundY * 0.6;
                        gapY = minY + Math.random() * (maxY - minY);
                        gapH = blockH;
                        break;
                    }
                }

                obstacles.push({ x: w + 4, w: OBSTACLE_W, type: obsType, gapY, gapH });
                nextSpawnRef.current = SPAWN_INTERVAL_MIN + Math.random() * (SPAWN_INTERVAL_MAX - SPAWN_INTERVAL_MIN);
            }

            // Spawn coins
            nextCoinSpawnRef.current -= speed * dt;
            if (nextCoinSpawnRef.current <= 0) {
                const cy = 20 + Math.random() * (groundY - 40);
                coins.push({ x: w + COIN_RADIUS * 2, y: cy });
                nextCoinSpawnRef.current = COIN_SPAWN_INTERVAL;
            }

            // Spawn health packs
            nextHealthPackSpawnRef.current -= speed * dt;
            if (nextHealthPackSpawnRef.current <= 0) {
                if (healthRef.current < MAX_HEALTH) {
                    const hy = 24 + Math.random() * (groundY - 48);
                    healthPacks.push({ x: w + HEALTH_PACK_R * 2, y: hy });
                }
                nextHealthPackSpawnRef.current = randRange(HEALTH_PACK_SPAWN_INTERVAL_MIN, HEALTH_PACK_SPAWN_INTERVAL_MAX);
            }

            // Spawn shield
            nextShieldSpawnRef.current -= speed * dt;
            if (nextShieldSpawnRef.current <= 0) {
                const sy = 24 + Math.random() * (groundY - 48);
                powerUps.push({ x: w + POWERUP_RADIUS * 2, y: sy, kind: 'shield' });
                nextShieldSpawnRef.current = randRange(SHIELD_SPAWN_INTERVAL_MIN, SHIELD_SPAWN_INTERVAL_MAX);
            }

            // Spawn boost
            nextBoostSpawnRef.current -= speed * dt;
            if (nextBoostSpawnRef.current <= 0) {
                const by = 24 + Math.random() * (groundY - 48);
                powerUps.push({ x: w + POWERUP_RADIUS * 2, y: by, kind: 'boost' });
                nextBoostSpawnRef.current = randRange(BOOST_SPAWN_INTERVAL_MIN, BOOST_SPAWN_INTERVAL_MAX);
            }

            // ---- Shield timer expiry ----
            if (shieldActiveRef.current && activeShieldUntilRef.current <= now) {
                shieldActiveRef.current = false;
            }

            // ---- Collision detection ----
            const pLeft = px - playerSize * 0.25;
            const pRight = px + playerSize * 0.25;
            const pTop = player.y + playerSize * 0.05;
            const pBottom = player.y + playerSize * 0.85;
            const pCx = (pLeft + pRight) / 2;
            const pCy = (pTop + pBottom) / 2;

            // Invincibility: hit-invincible OR boost (active + transition out + post) OR shield
            const hitInvincible = invincibleUntilRef.current > now;
            const shieldUp = shieldActiveRef.current;
            const boostInvincible = boostActivePhase || boostTransitioningOut || boostPostInvincible;
            const isInvincible = hitInvincible || shieldUp || boostInvincible;

            // Coin collision
            for (let i = coins.length - 1; i >= 0; i--) {
                const c = coins[i];
                const dx = pCx - c.x;
                const dy = pCy - c.y;
                if (dx * dx + dy * dy < (playerSize * 0.35 + COIN_RADIUS) ** 2) {
                    bonusScoreRef.current += COIN_VALUE;
                    coins.splice(i, 1);
                    onEventRef.current?.('coin');
                }
            }

            // Health pack collision
            for (let i = healthPacks.length - 1; i >= 0; i--) {
                const hp = healthPacks[i];
                const dx = pCx - hp.x;
                const dy = pCy - hp.y;
                if (dx * dx + dy * dy < (playerSize * 0.35 + HEALTH_PACK_R) ** 2) {
                    healthRef.current = Math.min(MAX_HEALTH, healthRef.current + 1);
                    healthPacks.splice(i, 1);
                    onEventRef.current?.('health_pickup');
                }
            }

            // Powerup collision
            for (let i = powerUps.length - 1; i >= 0; i--) {
                const pu = powerUps[i];
                const dx = pCx - pu.x;
                const dy = pCy - pu.y;
                if (dx * dx + dy * dy < (playerSize * 0.35 + POWERUP_RADIUS) ** 2) {
                    if (pu.kind === 'shield') {
                        shieldActiveRef.current = true;
                        activeShieldUntilRef.current = now + SHIELD_DURATION_MS;
                        onEventRef.current?.('powerup_shield');
                    } else {
                        activeBoostUntilRef.current = now + BOOST_DURATION_MS;
                        boostStartTimeRef.current = now;
                        onEventRef.current?.('powerup_boost');
                    }
                    powerUps.splice(i, 1);
                }
            }

            // Obstacle collision
            const collides = checkObstacleCollision(obstacles, pLeft, pRight, pTop, pBottom, groundY);
            if (collides) {
                if (shieldUp && !boostInvincible) {
                    // Shield absorbs hit and breaks
                    shieldActiveRef.current = false;
                    activeShieldUntilRef.current = 0;
                    invincibleUntilRef.current = now + INVINCIBLE_MS;
                    onEventRef.current?.('shield_break');
                } else if (!isInvincible) {
                    healthRef.current--;
                    invincibleUntilRef.current = now + INVINCIBLE_MS;
                    onEventRef.current?.('hit');
                    if (healthRef.current <= 0) {
                        const baseScore = Math.floor(distRef.current / SCORE_DISTANCE_DIVISOR);
                        totalScoreRef.current = baseScore + bonusScoreRef.current;
                        setScore(totalScoreRef.current);
                        endGame();
                        return;
                    }
                }
            }

            // Update score
            const baseScore = Math.floor(distRef.current / SCORE_DISTANCE_DIVISOR);
            const newTotal = baseScore + bonusScoreRef.current;
            if (newTotal !== totalScoreRef.current) {
                totalScoreRef.current = newTotal;
                setScore(newTotal);
            }

            // Build snapshot
            snapshotRef.current = {
                playerY: player.y,
                playerVY: player.vy,
                thrustActive: thrustRef.current,
                legPhase: legPhaseRef.current,
                obstacles: [...obstacles],
                coins: [...coins],
                healthPacks: [...healthPacks],
                powerUps: [...powerUps],
                health: healthRef.current,
                score: newTotal,
                highScore,
                phase: phaseRef.current,
                invincibleUntil: invincibleUntilRef.current,
                shieldActive: shieldActiveRef.current,
                activeShieldUntil: activeShieldUntilRef.current,
                activeBoostUntil: activeBoostUntilRef.current,
                boostStartTime: boostStartTimeRef.current,
                w,
                h: sizeRef.current.h,
                groundY,
                playerX: px,
                playerSize,
            };

            loopRef.current = requestAnimationFrame(tick);
        };

        loopRef.current = requestAnimationFrame(tick);
        return () => cancelAnimationFrame(loopRef.current);
    }, [phase, highScore]);

    // ---- Input: keyboard ----
    useEffect(() => {
        const onDown = (e: KeyboardEvent) => {
            if (e.key === ' ' || e.code === 'Space') {
                const p = phaseRef.current;
                if (p === 'playing' || p === 'gameover') e.preventDefault();
                if (p === 'playing') thrustRef.current = true;
            }
        };
        const onUp = (e: KeyboardEvent) => {
            if (e.key === ' ' || e.code === 'Space') thrustRef.current = false;
        };
        window.addEventListener('keydown', onDown);
        window.addEventListener('keyup', onUp);
        return () => {
            window.removeEventListener('keydown', onDown);
            window.removeEventListener('keyup', onUp);
        };
    }, []);

    // ---- Input: pointer ----
    useEffect(() => {
        const el = containerRef.current;
        if (!el) return;
        const onDown = () => {
            if (phaseRef.current === 'playing') thrustRef.current = true;
        };
        const onUp = () => { thrustRef.current = false; };
        el.addEventListener('pointerdown', onDown);
        window.addEventListener('pointerup', onUp);
        return () => {
            el.removeEventListener('pointerdown', onDown);
            window.removeEventListener('pointerup', onUp);
        };
    }, []);

    return {
        phase, score, highScore,
        snapshotRef, startGame, closeGame,
        containerRef, canvasRef,
    };
}

// ---- Obstacle collision (no diagonal) ----
function checkObstacleCollision(
    obstacles: Obstacle[],
    pLeft: number, pRight: number,
    pTop: number, pBottom: number,
    groundY: number,
): boolean {
    for (const ob of obstacles) {
        if (pRight <= ob.x || pLeft >= ob.x + ob.w) continue;
        switch (ob.type) {
            case 'gap':
                if (pTop < ob.gapY || pBottom > ob.gapY + ob.gapH) return true;
                break;
            case 'top':
                if (pTop < ob.gapH) return true;
                break;
            case 'bottom':
                if (pBottom > ob.gapY) return true;
                break;
            case 'middle':
                if (pBottom > ob.gapY && pTop < ob.gapY + ob.gapH) return true;
                break;
        }
    }
    void groundY;
    return false;
}
