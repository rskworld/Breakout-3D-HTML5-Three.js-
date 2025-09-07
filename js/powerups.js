export const PowerUpType = {
  ENLARGE: 'ENLARGE',
  MULTIBALL: 'MULTIBALL',
  SLOW: 'SLOW',
  SHIELD: 'SHIELD',
  STICKY: 'STICKY',
  LASER: 'LASER',
  EXTRA_LIFE: 'EXTRA_LIFE',
  MAGNET: 'MAGNET',
  GHOST: 'GHOST',
  MULTIPLIER: 'MULTIPLIER',
  AUTO_LASER: 'AUTO_LASER',
};

export function randomPowerUp() {
  const r = Math.random();
  if (r < 0.14) return PowerUpType.ENLARGE;
  if (r < 0.38) return PowerUpType.MULTIBALL;
  if (r < 0.52) return PowerUpType.SLOW;
  if (r < 0.66) return PowerUpType.SHIELD;
  if (r < 0.78) return PowerUpType.STICKY;
  if (r < 0.86) return PowerUpType.LASER;
  if (r < 0.92) return PowerUpType.MAGNET;
  if (r < 0.97) return PowerUpType.MULTIPLIER;
  if (r < 0.995) return PowerUpType.AUTO_LASER;
  return PowerUpType.EXTRA_LIFE;
}

export function powerUpLabel(type) {
  switch (type) {
    case PowerUpType.ENLARGE: return 'Enlarge Paddle';
    case PowerUpType.MULTIBALL: return 'Multiball';
    case PowerUpType.SLOW: return 'Slow Motion';
    case PowerUpType.SHIELD: return 'Shield';
    case PowerUpType.STICKY: return 'Sticky Paddle';
    case PowerUpType.LASER: return 'Laser';
    case PowerUpType.EXTRA_LIFE: return 'Extra Life';
    case PowerUpType.MAGNET: return 'Magnet';
    case PowerUpType.GHOST: return 'Ghost Ball';
    case PowerUpType.MULTIPLIER: return 'x2 Multiplier';
    case PowerUpType.AUTO_LASER: return 'Auto Laser';
    default: return type;
  }
}

export function applyPowerUp(game, type) {
  if (!game) return;
  if (type === PowerUpType.ENLARGE) {
    game.applyEnlargePaddle();
  } else if (type === PowerUpType.MULTIBALL) {
    game.applyMultiball();
  } else if (type === PowerUpType.SLOW) {
    game.applySlowMotion();
  } else if (type === PowerUpType.SHIELD) {
    game.applyShield();
  } else if (type === PowerUpType.STICKY) {
    game.applySticky();
  } else if (type === PowerUpType.LASER) {
    game.applyLaser();
  } else if (type === PowerUpType.EXTRA_LIFE) {
    game.applyExtraLife();
  } else if (type === PowerUpType.MAGNET) {
    game.applyMagnet();
  } else if (type === PowerUpType.GHOST) {
    game.applyGhost();
  } else if (type === PowerUpType.MULTIPLIER) {
    game.applyMultiplier();
  } else if (type === PowerUpType.AUTO_LASER) {
    game.applyAutoLaser();
  }
}
