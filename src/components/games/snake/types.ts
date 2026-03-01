export type Phase = 'intro' | 'playing' | 'gameover';

export type Direction = 'up' | 'down' | 'left' | 'right';

export interface Point {
    x: number;
    y: number;
}

export interface SnakeGameSnapshot {
    // Snake state
    snake: Point[];
    prevSnake: Point[];
    food: Point;
    direction: Direction;

    // Game state
    score: number;
    highScore: number;
    phase: Phase;

    // Grid layout
    cols: number;
    rows: number;
    cellSize: number;

    // Timing (for interpolation)
    lastTickTime: number;
    tickMs: number;
}
