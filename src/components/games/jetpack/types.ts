export type Phase = 'intro' | 'playing' | 'gameover';

export type ObstacleType = 'gap' | 'top' | 'bottom' | 'middle';

export interface Obstacle {
    x: number;
    w: number;
    type: ObstacleType;
    // For 'gap': gapY/gapH define the opening
    // For 'top': solid block from ceiling down, height = gapH
    // For 'bottom': solid block from gapY to groundY
    // For 'middle': floating block between gapY and gapY+gapH
    gapY: number;
    gapH: number;
}

export interface Coin {
    x: number;
    y: number;
}

export interface HealthPack {
    x: number;
    y: number;
}

export type PowerUpType = 'shield' | 'boost';

export interface PowerUp {
    x: number;
    y: number;
    kind: PowerUpType;
}

export type JetpackRunEvent =
    | 'start'
    | 'coin'
    | 'hit'
    | 'shield_break'
    | 'powerup_shield'
    | 'powerup_boost'
    | 'health_pickup'
    | 'game_over';

export interface JetpackRunSnapshot {
    // Player
    playerY: number;
    playerVY: number;
    thrustActive: boolean;
    legPhase: number;

    // World entities
    obstacles: Obstacle[];
    coins: Coin[];
    healthPacks: HealthPack[];
    powerUps: PowerUp[];

    // State
    health: number;
    score: number;
    highScore: number;
    phase: Phase;

    // Invincibility / powerup state
    invincibleUntil: number;
    shieldActive: boolean;
    activeShieldUntil: number;
    activeBoostUntil: number;
    boostStartTime: number;

    // Layout (playerX already accounts for boost offset)
    w: number;
    h: number;
    groundY: number;
    playerX: number;
    playerSize: number;
}
