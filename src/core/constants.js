// World rules every slice agrees on.
export const GRAVITY = 25;
export const EYE = 1.68;
export const PLAYER_R = 0.4;
export const PLAYER_H = 1.85;
export const STEP = 0.56; // stairs use 0.5m risers or smooth ramps
export const WAVES_PER_SECTOR = 7;
export const SECTOR_COUNT = 5;
export const FINAL_WAVE = WAVES_PER_SECTOR * SECTOR_COUNT;
export const MAX_ENEMIES = 96; // rows in the robot bone texture (alive + falling apart)

export const clamp = (v, a, b) => (v < a ? a : v > b ? b : v);
export const lerp = (a, b, t) => a + (b - a) * t;
export const rand = (a, b) => a + Math.random() * (b - a);
export const pick = (a) => a[(Math.random() * a.length) | 0];
export const damp = (rate, dt) => 1 - Math.exp(-rate * dt); // framerate-independent lerp factor
export const angDiff = (a, b) => {
  const d = (a - b) % (Math.PI * 2);
  return d > Math.PI ? d - Math.PI * 2 : d < -Math.PI ? d + Math.PI * 2 : d;
};
