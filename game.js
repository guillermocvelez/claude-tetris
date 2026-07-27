'use strict';

const COLS = 10;
const ROWS = 20;
const BLOCK = 30;

const COLORS = [
  null,
  '#4dd0e1', // I - cyan
  '#ffd54f', // O - yellow
  '#ba68c8', // T - purple
  '#81c784', // S - green
  '#e57373', // Z - red
  '#82b1ff', // J - pale blue
  '#ffb74d', // L - orange
  '#f06292', // + pentomino - pink
  '#4db6ac', // U pentomino - teal
  '#dce775', // Y pentomino - lime
  '#fff176', // 1x1 Tetris reward - gold
  '#90a4ae', // 3x3 hollow challenge piece - blue grey
];

const PIECES = [
  null,
  [[0,0,0,0],[1,1,1,1],[0,0,0,0],[0,0,0,0]], // I
  [[2,2],[2,2]],                               // O
  [[0,3,0],[3,3,3],[0,0,0]],                  // T
  [[0,4,4],[4,4,0],[0,0,0]],                  // S
  [[5,5,0],[0,5,5],[0,0,0]],                  // Z
  [[6,0,0],[6,6,6],[0,0,0]],                  // J
  [[0,0,7],[7,7,7],[0,0,0]],                  // L
  [[0,8,0],[8,8,8],[0,8,0]],                  // + pentomino
  [[9,0,9],[9,9,9],[0,0,0]],                  // U pentomino
  [[0,10],[10,10],[0,10],[0,10]],             // Y pentomino
  [[11]],                                      // 1x1 Tetris reward
  [[12,12,12],[12,0,12],[12,12,12]],          // 3x3 hollow challenge piece
];

const SPECIAL_TYPES = [8, 9, 10, 12];
const SPECIAL_PIECE_CHANCE = 0.10;
const TETRIS_REWARD_TYPE = 11;

const LINE_SCORES = [0, 100, 300, 500, 800];
const TSPIN_SCORES = [100, 800, 1200, 1600];
const TSPIN_LABELS = ['', 'SINGLE', 'DOUBLE', 'TRIPLE'];
const PERFECT_CLEAR_SCORES = [0, 800, 1200, 1800, 2000];

const FEATURES = {
  hold: true,
  combo: true,
  specialPieces: true,
};

const canvas = document.getElementById('board');
const ctx = canvas.getContext('2d');
const nextCanvas = document.getElementById('next-canvas');
const nextCtx = nextCanvas.getContext('2d');
const holdCanvas = document.getElementById('hold-canvas');
const holdCtx = holdCanvas.getContext('2d');
const holdPanel = document.getElementById('hold-panel');
const scoreEl = document.getElementById('score');
const linesEl = document.getElementById('lines');
const levelEl = document.getElementById('level');
const overlay = document.getElementById('overlay');
const overlayTitle = document.getElementById('overlay-title');
const overlayScore = document.getElementById('overlay-score');
const restartBtn = document.getElementById('restart-btn');
const themeSwitch = document.getElementById('theme-switch');
const skinSelect = document.getElementById('skin-select');

const THEME_KEY = 'tetris-theme';
let gridLineColor = '#334155';

function applyTheme(theme) {
  document.documentElement.setAttribute('data-theme', theme);
  themeSwitch.checked = theme === 'light';
  localStorage.setItem(THEME_KEY, theme);
  gridLineColor = getComputedStyle(document.documentElement).getPropertyValue('--grid-line').trim();
}

function initTheme() {
  const saved = localStorage.getItem(THEME_KEY);
  applyTheme(saved === 'light' ? 'light' : 'dark');
}

themeSwitch.addEventListener('change', () => {
  applyTheme(themeSwitch.checked ? 'light' : 'dark');
});

// ==========================
// Visual skins
// ==========================

function shadeColor(hex, percent) {
  const num = parseInt(hex.replace('#', ''), 16);
  let r = (num >> 16) + Math.round(2.55 * percent);
  let g = ((num >> 8) & 0x00ff) + Math.round(2.55 * percent);
  let b = (num & 0x0000ff) + Math.round(2.55 * percent);
  r = Math.max(0, Math.min(255, r));
  g = Math.max(0, Math.min(255, g));
  b = Math.max(0, Math.min(255, b));
  return `rgb(${r}, ${g}, ${b})`;
}

function fillRoundedRect(context, px, py, s, w, h, radius) {
  context.beginPath();
  if (typeof context.roundRect === 'function') {
    context.roundRect(px, py, w, h, radius);
  } else {
    const r = Math.min(radius, w / 2, h / 2);
    context.moveTo(px + r, py);
    context.arcTo(px + w, py, px + w, py + h, r);
    context.arcTo(px + w, py + h, px, py + h, r);
    context.arcTo(px, py + h, px, py, r);
    context.arcTo(px, py, px + w, py, r);
    context.closePath();
  }
  context.fill();
}

const SKINS = {
  retro: {
    boardBg: null,
    palette: COLORS,
    drawBlock(context, x, y, colorIndex, size, alpha) {
      if (!colorIndex) return;
      const color = SKINS.retro.palette[colorIndex];
      context.save();
      context.globalAlpha = alpha ?? 1;
      context.fillStyle = color;
      context.fillRect(x * size + 1, y * size + 1, size - 2, size - 2);
      context.fillStyle = 'rgba(255,255,255,0.12)';
      context.fillRect(x * size + 1, y * size + 1, size - 2, 4);
      context.restore();
    },
  },
  neon: {
    boardBg: '#020204',
    palette: [
      null,
      '#00fff2', // I - cyan neon
      '#fff700', // O - yellow neon
      '#e100ff', // T - purple neon
      '#00ff6a', // S - green neon
      '#ff1744', // Z - red neon
      '#2979ff', // J - blue neon
      '#ff9100', // L - orange neon
      '#ff2ec4', // + pentomino - pink neon
      '#1de9b6', // U pentomino - teal neon
      '#c6ff00', // Y pentomino - lime neon
      '#ffea00', // 1x1 reward - gold neon
      '#b0bec5', // 3x3 hollow - silver neon
    ],
    drawBlock(context, x, y, colorIndex, size, alpha) {
      if (!colorIndex) return;
      const color = SKINS.neon.palette[colorIndex];
      const px = x * size + 2;
      const py = y * size + 2;
      const s = size - 4;
      context.save();
      context.globalAlpha = alpha ?? 1;
      context.shadowBlur = 14;
      context.shadowColor = color;
      context.fillStyle = color;
      context.fillRect(px, py, s, s);
      context.shadowBlur = 0;
      context.fillStyle = 'rgba(255,255,255,0.35)';
      context.fillRect(px, py, s, 3);
      context.restore();
    },
  },
  pastel: {
    boardBg: null,
    palette: [
      null,
      '#a8dadc', // I
      '#ffe8a3', // O
      '#d8bfd8', // T
      '#b5e8b0', // S
      '#f4a6a6', // Z
      '#a8c8f0', // J
      '#ffcc99', // L
      '#f6b8d0', // + pentomino
      '#a3d9d3', // U pentomino
      '#e3f0a3', // Y pentomino
      '#fff2b0', // 1x1 reward
      '#c3ccd1', // 3x3 hollow
    ],
    drawBlock(context, x, y, colorIndex, size, alpha) {
      if (!colorIndex) return;
      const color = SKINS.pastel.palette[colorIndex];
      const px = x * size + 2;
      const py = y * size + 2;
      const s = size - 4;
      const radius = Math.min(6, s / 2);
      context.save();
      context.globalAlpha = alpha ?? 1;
      context.fillStyle = color;
      fillRoundedRect(context, px, py, s, s, s, radius);
      context.fillStyle = 'rgba(255,255,255,0.3)';
      fillRoundedRect(context, px, py, s, s, Math.max(3, s * 0.3), radius);
      context.restore();
    },
  },
  pixel: {
    boardBg: null,
    palette: COLORS,
    drawBlock(context, x, y, colorIndex, size, alpha) {
      if (!colorIndex) return;
      const color = SKINS.pixel.palette[colorIndex];
      const px = x * size + 1;
      const py = y * size + 1;
      const s = size - 2;
      const dark = shadeColor(color, -25);
      context.save();
      context.globalAlpha = alpha ?? 1;
      context.fillStyle = color;
      context.fillRect(px, py, s, s);
      const sub = s / 3;
      context.fillStyle = dark;
      for (let i = 0; i < 3; i++) {
        for (let j = 0; j < 3; j++) {
          if ((i + j) % 2 === 0) continue;
          context.fillRect(px + i * sub, py + j * sub, sub, sub);
        }
      }
      context.strokeStyle = dark;
      context.lineWidth = 1;
      context.strokeRect(px + 0.5, py + 0.5, s - 1, s - 1);
      context.restore();
    },
  },
};

const SKIN_KEY = 'tetris-skin';
let currentSkin = 'retro';

function applySkin(skin) {
  currentSkin = SKINS[skin] ? skin : 'retro';
  if (skinSelect) skinSelect.value = currentSkin;
  localStorage.setItem(SKIN_KEY, currentSkin);
  if (typeof board !== 'undefined' && board) {
    draw();
    drawNext();
    drawHold();
  }
}

function initSkin() {
  const saved = localStorage.getItem(SKIN_KEY);
  applySkin(SKINS[saved] ? saved : 'retro');
}

skinSelect.addEventListener('change', () => {
  applySkin(skinSelect.value);
});

let board, current, next, score, lines, level, paused, gameOver, lastTime, dropAccum, dropInterval, animId;
let held, holdLocked;
let lastActionRotate, comboCount, b2bActive, effects, audioCtx;

function createBoard() {
  return Array.from({ length: ROWS }, () => new Array(COLS).fill(0));
}

function freshPieceOf(type) {
  const shape = PIECES[type].map(row => [...row]);
  return { type, shape, x: Math.floor(COLS / 2) - Math.floor(shape[0].length / 2), y: 0 };
}

function randomPiece() {
  if (FEATURES.specialPieces && Math.random() < SPECIAL_PIECE_CHANCE) {
    const type = SPECIAL_TYPES[Math.floor(Math.random() * SPECIAL_TYPES.length)];
    return freshPieceOf(type);
  }
  const type = Math.floor(Math.random() * 7) + 1;
  return freshPieceOf(type);
}

function collide(shape, ox, oy) {
  for (let r = 0; r < shape.length; r++) {
    for (let c = 0; c < shape[r].length; c++) {
      if (!shape[r][c]) continue;
      const nx = ox + c;
      const ny = oy + r;
      if (nx < 0 || nx >= COLS || ny >= ROWS) return true;
      if (ny >= 0 && board[ny][nx]) return true;
    }
  }
  return false;
}

function rotateCW(shape) {
  const rows = shape.length, cols = shape[0].length;
  const result = Array.from({ length: cols }, () => new Array(rows).fill(0));
  for (let r = 0; r < rows; r++)
    for (let c = 0; c < cols; c++)
      result[c][rows - 1 - r] = shape[r][c];
  return result;
}

function tryRotate() {
  const rotated = rotateCW(current.shape);
  const kicks = [0, -1, 1, -2, 2];
  for (const kick of kicks) {
    if (!collide(rotated, current.x + kick, current.y)) {
      current.shape = rotated;
      current.x += kick;
      lastActionRotate = true;
      return;
    }
  }
}

function isTSpin() {
  const corners = [[0, 0], [0, 2], [2, 0], [2, 2]];
  let filled = 0;
  for (const [r, c] of corners) {
    const nx = current.x + c;
    const ny = current.y + r;
    if (nx < 0 || nx >= COLS || ny >= ROWS || (ny >= 0 && board[ny][nx])) filled++;
  }
  return filled >= 3;
}

function merge() {
  for (let r = 0; r < current.shape.length; r++)
    for (let c = 0; c < current.shape[r].length; c++)
      if (current.shape[r][c])
        board[current.y + r][current.x + c] = current.shape[r][c];
}

function clearLines(tSpin) {
  let cleared = 0;
  for (let r = ROWS - 1; r >= 0; r--) {
    if (board[r].every(v => v !== 0)) {
      board.splice(r, 1);
      board.unshift(new Array(COLS).fill(0));
      cleared++;
      r++;
    }
  }

  if (!FEATURES.combo) {
    if (cleared) {
      lines += cleared;
      score += (LINE_SCORES[cleared] || 0) * level;
      level = Math.floor(lines / 10) + 1;
      dropInterval = Math.max(100, 1000 - (level - 1) * 90);
      updateHUD();
    }
    return;
  }

  let gained = 0;
  const messages = [];

  if (tSpin) {
    gained += TSPIN_SCORES[cleared] * level;
    messages.push(cleared > 0 ? `T-SPIN ${TSPIN_LABELS[cleared]}!` : 'T-SPIN!');
  } else if (cleared) {
    gained += LINE_SCORES[cleared] * level;
    if (cleared === 4) messages.push('TETRIS!');
  }

  if (FEATURES.specialPieces && cleared === 4) {
    next = freshPieceOf(TETRIS_REWARD_TYPE);
    messages.push('PIEZA BONUS 1x1!');
  }

  if (cleared) {
    comboCount++;
    if (comboCount >= 2) {
      gained += 50 * (comboCount - 1) * level;
      messages.push(`COMBO x${comboCount}`);
    }
  } else {
    comboCount = 0;
  }

  if (cleared) {
    const isDifficult = cleared === 4 || tSpin;
    if (isDifficult) {
      if (b2bActive) {
        gained += Math.round(gained * 0.5);
        messages.push('BACK-TO-BACK!');
      }
      b2bActive = true;
    } else {
      b2bActive = false;
    }
  }

  if (cleared && board.every(row => row.every(v => v === 0))) {
    gained += PERFECT_CLEAR_SCORES[cleared] * level;
    messages.push('PERFECT CLEAR!');
  }

  if (gained) score += gained;
  if (cleared) {
    lines += cleared;
    level = Math.floor(lines / 10) + 1;
    dropInterval = Math.max(100, 1000 - (level - 1) * 90);
  }
  if (messages.length) {
    showEffect(messages);
    playComboSound(messages);
  }
  if (gained || cleared) updateHUD();
}

function ghostY() {
  let gy = current.y;
  while (!collide(current.shape, current.x, gy + 1)) gy++;
  return gy;
}

function hardDrop() {
  const gy = ghostY();
  score += (gy - current.y) * 2;
  current.y = gy;
  lockPiece();
}

function softDrop() {
  if (!collide(current.shape, current.x, current.y + 1)) {
    current.y++;
    lastActionRotate = false;
    score += 1;
    updateHUD();
  } else {
    lockPiece();
  }
}

function lockPiece() {
  const tSpin = FEATURES.combo && current.type === 3 && lastActionRotate && isTSpin();
  merge();
  clearLines(tSpin);
  holdLocked = false;
  holdPanel.classList.remove('locked');
  spawn();
}

function holdPiece() {
  if (!FEATURES.hold || holdLocked || paused || gameOver) return;
  if (held === null) {
    held = current.type;
    current = next;
    next = randomPiece();
    drawNext();
  } else {
    const swapType = held;
    held = current.type;
    current = freshPieceOf(swapType);
  }
  holdLocked = true;
  holdPanel.classList.add('locked');
  drawHold();
  if (collide(current.shape, current.x, current.y)) {
    endGame();
  }
}

function spawn() {
  current = next;
  next = randomPiece();
  lastActionRotate = false;
  if (collide(current.shape, current.x, current.y)) {
    endGame();
  }
  drawNext();
}

function updateHUD() {
  scoreEl.textContent = score.toLocaleString();
  linesEl.textContent = lines;
  levelEl.textContent = level;
}

function drawBlock(context, x, y, colorIndex, size, alpha) {
  SKINS[currentSkin].drawBlock(context, x, y, colorIndex, size, alpha);
}

function showEffect(messages) {
  effects.push({ text: messages.join('   '), start: performance.now(), duration: 1100 });
}

function drawEffects() {
  const now = performance.now();
  effects = effects.filter(e => now - e.start < e.duration);
  ctx.textAlign = 'center';
  ctx.font = 'bold 18px system-ui, sans-serif';
  effects.forEach((e, i) => {
    const t = (now - e.start) / e.duration;
    ctx.globalAlpha = 1 - t;
    ctx.fillStyle = '#ffd54f';
    ctx.fillText(e.text, canvas.width / 2, canvas.height / 2 - 40 - i * 24 - t * 16);
  });
  ctx.globalAlpha = 1;
  ctx.textAlign = 'start';
}

function ensureAudio() {
  if (!audioCtx) audioCtx = new (window.AudioContext || window.webkitAudioContext)();
  if (audioCtx.state === 'suspended') audioCtx.resume();
}

function playTone(freq, duration, type) {
  ensureAudio();
  const osc = audioCtx.createOscillator();
  const gain = audioCtx.createGain();
  osc.type = type || 'sine';
  osc.frequency.value = freq;
  gain.gain.setValueAtTime(0.15, audioCtx.currentTime);
  gain.gain.exponentialRampToValueAtTime(0.001, audioCtx.currentTime + duration);
  osc.connect(gain).connect(audioCtx.destination);
  osc.start();
  osc.stop(audioCtx.currentTime + duration);
}

function playComboSound(messages) {
  if (messages.some(m => m.includes('PERFECT'))) {
    playTone(1200, 0.35);
    setTimeout(() => playTone(1600, 0.4), 100);
    return;
  }
  if (messages.some(m => m.includes('BACK-TO-BACK'))) { playTone(880, 0.25, 'square'); return; }
  if (messages.some(m => m.startsWith('T-SPIN'))) { playTone(660, 0.2, 'triangle'); return; }
  if (messages.some(m => m.startsWith('COMBO'))) { playTone(440 + comboCount * 40, 0.15); return; }
}

function drawGrid() {
  ctx.strokeStyle = gridLineColor;
  ctx.lineWidth = 0.5;
  for (let c = 1; c < COLS; c++) {
    ctx.beginPath();
    ctx.moveTo(c * BLOCK, 0);
    ctx.lineTo(c * BLOCK, ROWS * BLOCK);
    ctx.stroke();
  }
  for (let r = 1; r < ROWS; r++) {
    ctx.beginPath();
    ctx.moveTo(0, r * BLOCK);
    ctx.lineTo(COLS * BLOCK, r * BLOCK);
    ctx.stroke();
  }
}

function draw() {
  ctx.clearRect(0, 0, canvas.width, canvas.height);
  const boardBg = SKINS[currentSkin].boardBg;
  if (boardBg) {
    ctx.fillStyle = boardBg;
    ctx.fillRect(0, 0, canvas.width, canvas.height);
  }
  drawGrid();

  // board
  for (let r = 0; r < ROWS; r++)
    for (let c = 0; c < COLS; c++)
      drawBlock(ctx, c, r, board[r][c], BLOCK);

  // ghost
  const gy = ghostY();
  for (let r = 0; r < current.shape.length; r++)
    for (let c = 0; c < current.shape[r].length; c++)
      if (current.shape[r][c])
        drawBlock(ctx, current.x + c, gy + r, current.shape[r][c], BLOCK, 0.2);

  // current piece
  for (let r = 0; r < current.shape.length; r++)
    for (let c = 0; c < current.shape[r].length; c++)
      drawBlock(ctx, current.x + c, current.y + r, current.shape[r][c], BLOCK);

  if (FEATURES.combo) drawEffects();
}

function drawNext() {
  const NB = 30;
  nextCtx.clearRect(0, 0, nextCanvas.width, nextCanvas.height);
  const boardBg = SKINS[currentSkin].boardBg;
  if (boardBg) {
    nextCtx.fillStyle = boardBg;
    nextCtx.fillRect(0, 0, nextCanvas.width, nextCanvas.height);
  }
  const shape = next.shape;
  const offX = Math.floor((4 - shape[0].length) / 2);
  const offY = Math.floor((4 - shape.length) / 2);
  for (let r = 0; r < shape.length; r++)
    for (let c = 0; c < shape[r].length; c++)
      drawBlock(nextCtx, offX + c, offY + r, shape[r][c], NB);
}

function drawHold() {
  const NB = 30;
  holdCtx.clearRect(0, 0, holdCanvas.width, holdCanvas.height);
  const boardBg = SKINS[currentSkin].boardBg;
  if (boardBg) {
    holdCtx.fillStyle = boardBg;
    holdCtx.fillRect(0, 0, holdCanvas.width, holdCanvas.height);
  }
  if (held === null) return;
  const shape = PIECES[held];
  const offX = Math.floor((4 - shape[0].length) / 2);
  const offY = Math.floor((4 - shape.length) / 2);
  for (let r = 0; r < shape.length; r++)
    for (let c = 0; c < shape[r].length; c++)
      drawBlock(holdCtx, offX + c, offY + r, shape[r][c], NB);
}

function endGame() {
  gameOver = true;
  cancelAnimationFrame(animId);
  overlayTitle.textContent = 'GAME OVER';
  overlayScore.textContent = `Puntuación: ${score.toLocaleString()}`;
  overlay.classList.remove('hidden');
}

function togglePause() {
  if (gameOver) return;
  paused = !paused;
  if (!paused) {
    lastTime = performance.now();
    loop(lastTime);
  } else {
    cancelAnimationFrame(animId);
    overlayTitle.textContent = 'PAUSA';
    overlayScore.textContent = '';
    overlay.classList.remove('hidden');
  }
}

function loop(ts) {
  const dt = ts - lastTime;
  lastTime = ts;
  dropAccum += dt;
  if (dropAccum >= dropInterval) {
    dropAccum = 0;
    if (!collide(current.shape, current.x, current.y + 1)) {
      current.y++;
      lastActionRotate = false;
    } else {
      lockPiece();
    }
  }
  if (gameOver) return;
  draw();
  animId = requestAnimationFrame(loop);
}

function init() {
  board = createBoard();
  score = 0;
  lines = 0;
  level = 1;
  paused = false;
  gameOver = false;
  dropInterval = 1000;
  dropAccum = 0;
  held = null;
  holdLocked = false;
  holdPanel.classList.remove('locked');
  lastActionRotate = false;
  comboCount = 0;
  b2bActive = false;
  effects = [];
  lastTime = performance.now();
  next = randomPiece();
  spawn();
  drawHold();
  updateHUD();
  overlay.classList.add('hidden');
  cancelAnimationFrame(animId);
  animId = requestAnimationFrame(loop);
}

document.addEventListener('keydown', e => {
  if (e.code === 'KeyP') { togglePause(); return; }
  if (paused || gameOver) return;
  switch (e.code) {
    case 'ArrowLeft':
      if (!collide(current.shape, current.x - 1, current.y)) { current.x--; lastActionRotate = false; }
      break;
    case 'ArrowRight':
      if (!collide(current.shape, current.x + 1, current.y)) { current.x++; lastActionRotate = false; }
      break;
    case 'ArrowDown':
      softDrop();
      break;
    case 'ArrowUp':
    case 'KeyX':
      tryRotate();
      break;
    case 'Space':
      e.preventDefault();
      hardDrop();
      break;
    case 'KeyC':
    case 'ShiftLeft':
    case 'ShiftRight':
      holdPiece();
      break;
  }
  updateHUD();
});

restartBtn.addEventListener('click', init);

initTheme();
initSkin();
init();
