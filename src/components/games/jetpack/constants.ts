// Local-storage key
export const LS_KEY = 'jetpack-high-score';

// Physics
export const GRAVITY = 0.16;
export const THRUST = -0.38;

// Speed
export const BASE_SPEED = 2.2;
export const SPEED_INC = 0.04;

// Obstacles
export const OBSTACLE_GAP_MIN = 0.48;
export const OBSTACLE_GAP_MAX = 0.62;
export const OBSTACLE_W = 10;
export const SPAWN_INTERVAL_MIN = 110;
export const SPAWN_INTERVAL_MAX = 200;
export const OBSTACLE_MIN_HEIGHT_RATIO = 0.12; // min 12% of groundY — always visible

// Coins
export const COIN_RADIUS = 6;
export const COIN_VALUE = 5;
export const COIN_SPAWN_INTERVAL = 120;

// Health
export const MAX_HEALTH = 2;
export const HEALTH_PACK_R = 10;
export const HEALTH_PACK_SPAWN_INTERVAL_MIN = 1200;
export const HEALTH_PACK_SPAWN_INTERVAL_MAX = 2000;
export const INVINCIBLE_MS = 1800;

// Powerups
export const POWERUP_RADIUS = 10;
export const SHIELD_SPAWN_INTERVAL_MIN = 1500;
export const SHIELD_SPAWN_INTERVAL_MAX = 2500;
export const SHIELD_DURATION_MS = 6000;
export const BOOST_SPAWN_INTERVAL_MIN = 3000;
export const BOOST_SPAWN_INTERVAL_MAX = 8000;
export const BOOST_DURATION_MS = 4000;
export const BOOST_SPEED_MULT = 1.7;
export const BOOST_FLY_Y_RATIO = 0.3;
export const BOOST_PLAYER_X_RATIO = 0.75; // target X = 45% of canvas width during boost
export const BOOST_TRANSITION_IN_MS = 600; // smooth transition to boosted position
export const BOOST_TRANSITION_OUT_MS = 1200; // smooth transition back
export const BOOST_POST_INVINCIBLE_MS = 1500; // invincible 1s after returning to base

// Scoring
export const SCORE_DISTANCE_DIVISOR = 30;
