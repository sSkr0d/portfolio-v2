'use client';

import { useRef, useEffect, useState, useCallback } from 'react';
import type { Phase, Direction, Point, SnakeGameSnapshot } from './types';
import { LS_KEY, DIRECTION_MAP, OPPOSITE, getTickMs } from './constants';

interface UseSnakeGameOptions {
    onPhaseChange?: (phase: string) => void;
    onScoreChange?: (score: number) => void;
}

export function useSnakeGame({
    onPhaseChange,
    onScoreChange,
}: UseSnakeGameOptions) {
    const containerRef = useRef<HTMLDivElement>(null);
    const canvasRef = useRef<HTMLCanvasElement>(null);

    const [phase, setPhase] = useState<Phase>('intro');
    const [score, setScore] = useState(0);
    const [highScore, setHighScore] = useState(0);

    // ---- refs ----
    const snakeRef = useRef<Point[]>([]);
    const prevSnakeRef = useRef<Point[]>([]);
    const foodRef = useRef<Point>({ x: 0, y: 0 });
    const dirRef = useRef<Direction>('right');
    const nextDirRef = useRef<Direction>('right');
    const gridRef = useRef({ cols: 14, rows: 9, cellSize: 10 });
    const scoreRef = useRef(0);
    const loopRef = useRef<number>(0);
    const lastTickRef = useRef(0);
    const phaseRef = useRef<Phase>('intro');

    // Snapshot published each frame
    const snapshotRef = useRef<SnakeGameSnapshot | null>(null);

    // Stable callback refs
    const onPhaseChangeRef = useRef(onPhaseChange);
    const onScoreChangeRef = useRef(onScoreChange);
    useEffect(() => { onPhaseChangeRef.current = onPhaseChange; }, [onPhaseChange]);
    useEffect(() => { onScoreChangeRef.current = onScoreChange; }, [onScoreChange]);

    // Load high score
    useEffect(() => {
        try {
            const stored = localStorage.getItem(LS_KEY);
            if (stored) setHighScore(Number(stored));
        } catch { /* noop */ }
    }, []);

    // Sync phase
    useEffect(() => {
        phaseRef.current = phase;
        onPhaseChangeRef.current?.(phase);
    }, [phase]);

    // Sync score
    useEffect(() => {
        onScoreChangeRef.current?.(score);
    }, [score]);

    // Compute grid from container
    const computeGrid = useCallback(() => {
        if (!containerRef.current) return;
        const { clientWidth: w, clientHeight: h } = containerRef.current;
        if (w === 0 || h === 0) return;
        const cellSize = Math.max(8, Math.floor(Math.min(w, h) / 10));
        const cols = Math.max(4, Math.floor(w / cellSize));
        const rows = Math.max(4, Math.floor(h / cellSize));
        gridRef.current = { cols, rows, cellSize };
        if (canvasRef.current) {
            canvasRef.current.width = cols * cellSize;
            canvasRef.current.height = rows * cellSize;
        }
    }, []);

    // ResizeObserver
    useEffect(() => {
        if (!containerRef.current) return;
        const el = containerRef.current;
        const ro = new ResizeObserver(() => computeGrid());
        ro.observe(el);
        computeGrid();
        return () => ro.disconnect();
    }, [computeGrid]);

    // Spawn food in empty cell
    const spawnFood = useCallback(() => {
        const { cols, rows } = gridRef.current;
        const snake = snakeRef.current;
        let p: Point;
        let attempts = 0;
        do {
            p = {
                x: Math.floor(Math.random() * cols),
                y: Math.floor(Math.random() * rows),
            };
            attempts++;
        } while (
            snake.some((s) => s.x === p.x && s.y === p.y) &&
            attempts < 1000
        );
        foodRef.current = p;
    }, []);

    // Start game
    const startGame = useCallback(() => {
        computeGrid();
        const { cols, rows } = gridRef.current;
        const midY = Math.floor(rows / 2);
        const startX = Math.floor(cols / 4);
        const initial = [
            { x: startX, y: midY },
            { x: startX - 1, y: midY },
            { x: startX - 2, y: midY },
        ];
        snakeRef.current = initial.map((s) => ({ ...s }));
        prevSnakeRef.current = initial.map((s) => ({ ...s }));
        dirRef.current = 'right';
        nextDirRef.current = 'right';
        scoreRef.current = 0;
        setScore(0);
        spawnFood();
        lastTickRef.current = performance.now();
        setPhase('playing');
    }, [computeGrid, spawnFood]);

    // Close game
    const closeGame = useCallback(() => {
        onPhaseChangeRef.current?.('closed');
    }, []);

    // ---- Game loop ----
    useEffect(() => {
        if (phase !== 'playing') return;

        const endGame = () => {
            const hs = Math.max(scoreRef.current, Number(localStorage.getItem(LS_KEY) || '0'));
            setHighScore(hs);
            try { localStorage.setItem(LS_KEY, String(hs)); } catch { /* noop */ }
            setPhase('gameover');
        };

        const tick = (now: number) => {
            if (phaseRef.current !== 'playing') return;

            const tickMs = getTickMs(scoreRef.current);

            if (now - lastTickRef.current >= tickMs) {
                lastTickRef.current = now;

                // Snapshot positions before mutation for smooth interpolation
                prevSnakeRef.current = snakeRef.current.map((s) => ({ ...s }));

                const { cols, rows } = gridRef.current;
                const snake = snakeRef.current;
                const dir = nextDirRef.current;
                dirRef.current = dir;

                const head = { ...snake[0] };
                switch (dir) {
                    case 'up': head.y--; break;
                    case 'down': head.y++; break;
                    case 'left': head.x--; break;
                    case 'right': head.x++; break;
                }

                // Wrap around
                head.x = ((head.x % cols) + cols) % cols;
                head.y = ((head.y % rows) + rows) % rows;

                // Self collision
                if (snake.some((s) => s.x === head.x && s.y === head.y)) {
                    endGame();
                    return;
                }

                snake.unshift(head);

                // Eat food
                if (head.x === foodRef.current.x && head.y === foodRef.current.y) {
                    scoreRef.current++;
                    setScore(scoreRef.current);
                    spawnFood();
                } else {
                    snake.pop();
                }
            }

            // Build snapshot
            const { cols, rows, cellSize } = gridRef.current;
            snapshotRef.current = {
                snake: snakeRef.current.map((s) => ({ ...s })),
                prevSnake: prevSnakeRef.current.map((s) => ({ ...s })),
                food: { ...foodRef.current },
                direction: dirRef.current,
                score: scoreRef.current,
                highScore,
                phase: phaseRef.current,
                cols,
                rows,
                cellSize,
                lastTickTime: lastTickRef.current,
                tickMs: getTickMs(scoreRef.current),
            };

            loopRef.current = requestAnimationFrame(tick);
        };

        loopRef.current = requestAnimationFrame(tick);
        return () => cancelAnimationFrame(loopRef.current);
    }, [phase, highScore, spawnFood]);

    // ---- Input: keyboard ----
    useEffect(() => {
        const handler = (e: KeyboardEvent) => {
            if (phaseRef.current !== 'playing') return;
            const dir = DIRECTION_MAP[e.key];
            if (!dir) return;
            if (e.key.startsWith('Arrow')) e.preventDefault();
            if (dir !== OPPOSITE[dirRef.current]) {
                nextDirRef.current = dir;
            }
        };
        window.addEventListener('keydown', handler);
        return () => window.removeEventListener('keydown', handler);
    }, []);

    return {
        phase,
        score,
        highScore,
        snapshotRef,
        startGame,
        closeGame,
        containerRef,
        canvasRef,
    };
}
