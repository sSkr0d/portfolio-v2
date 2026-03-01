// Local-storage key
export const LS_KEY = 'snake-high-score';

// Tick speed (ms) — decreases as score increases
export const TICK_MS_BASE = 180;
export const TICK_MS_MIN = 55;
export const TICK_MS_DEC_PER_10 = 12;

// Direction mapping
export const DIRECTION_MAP: Record<string, 'up' | 'down' | 'left' | 'right'> = {
    ArrowUp: 'up',
    ArrowDown: 'down',
    ArrowLeft: 'left',
    ArrowRight: 'right',
    w: 'up',
    s: 'down',
    a: 'left',
    d: 'right',
    W: 'up',
    S: 'down',
    A: 'left',
    D: 'right',
};

export const OPPOSITE: Record<'up' | 'down' | 'left' | 'right', 'up' | 'down' | 'left' | 'right'> = {
    up: 'down',
    down: 'up',
    left: 'right',
    right: 'left',
};

/** Compute tick interval in ms based on current score */
export function getTickMs(score: number): number {
    return Math.max(TICK_MS_MIN, TICK_MS_BASE - Math.floor(score / 10) * TICK_MS_DEC_PER_10);
}
