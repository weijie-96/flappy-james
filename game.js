const canvas = document.getElementById("game");
const ctx = canvas.getContext("2d");
const scoreEl = document.getElementById("score");
const overlay = document.getElementById("overlay");
const overlayText = document.getElementById("overlayText");
const startButton = document.getElementById("startButton");
const soundToggle = document.getElementById("soundToggle");
const soundIcon = document.getElementById("soundIcon");

const sprite = new Image();
sprite.src = "./bird.png";
sprite.onerror = () => {
  sprite.src = "./bird.svg";
};

const W = canvas.width;
const H = canvas.height;
const groundH = 92;
const bird = {
  x: 104,
  y: H * 0.42,
  r: 25,
  velocity: 0,
  rotation: 0,
};

let pipes = [];
let score = 0;
let best = Number(localStorage.getItem("flappy-face-best") || 0);
let frame = 0;
let state = "ready";
let muted = false;
let lastTime = 0;
let audioCtx = null;

function reset() {
  pipes = [];
  score = 0;
  frame = 0;
  bird.y = H * 0.42;
  bird.velocity = 0;
  bird.rotation = 0;
  scoreEl.textContent = "0";
}

function start() {
  reset();
  state = "playing";
  overlay.classList.add("hidden");
  flap();
}

function endGame() {
  state = "ended";
  best = Math.max(best, score);
  localStorage.setItem("flappy-face-best", String(best));
  overlayText.textContent = `Score ${score}. Best ${best}. Tap, click, or press Space to try again.`;
  startButton.textContent = "Restart";
  overlay.classList.remove("hidden");
  beep(130, 0.12, "sawtooth");
}

function flap() {
  if (state === "ready") {
    start();
    return;
  }
  if (state === "ended") {
    start();
    return;
  }
  bird.velocity = -8.4;
  beep(520, 0.045, "triangle");
}

function spawnPipe() {
  const gap = 172;
  const topMin = 78;
  const topMax = H - groundH - gap - 130;
  const top = topMin + Math.random() * (topMax - topMin);
  pipes.push({
    x: W + 28,
    width: 76,
    top,
    bottom: top + gap,
    scored: false,
  });
}

function update(delta) {
  if (state !== "playing") return;

  frame += delta;
  if (frame > 92) {
    frame = 0;
    spawnPipe();
  }

  bird.velocity += 0.44 * delta;
  bird.y += bird.velocity * delta;
  bird.rotation = Math.max(-0.45, Math.min(0.95, bird.velocity / 12));

  for (const pipe of pipes) {
    pipe.x -= 3.25 * delta;
    if (!pipe.scored && pipe.x + pipe.width < bird.x - bird.r) {
      pipe.scored = true;
      score += 1;
      scoreEl.textContent = String(score);
      beep(740, 0.035, "sine");
    }
  }

  pipes = pipes.filter((pipe) => pipe.x + pipe.width > -20);

  if (bird.y + bird.r > H - groundH || bird.y - bird.r < 0 || hitsPipe()) {
    endGame();
  }
}

function hitsPipe() {
  for (const pipe of pipes) {
    const closestX = clamp(bird.x, pipe.x, pipe.x + pipe.width);
    const hitTopY = clamp(bird.y, 0, pipe.top);
    const hitBottomY = clamp(bird.y, pipe.bottom, H - groundH);
    const topDist = distance(bird.x, bird.y, closestX, hitTopY);
    const bottomDist = distance(bird.x, bird.y, closestX, hitBottomY);
    if (topDist < bird.r * 0.72 || bottomDist < bird.r * 0.72) return true;
  }
  return false;
}

function draw() {
  drawSky();
  drawPipes();
  drawGround();
  drawBird();
  if (state === "ready") drawPrompt();
}

function drawSky() {
  const gradient = ctx.createLinearGradient(0, 0, 0, H);
  gradient.addColorStop(0, "#73d7ff");
  gradient.addColorStop(0.65, "#bdf5ff");
  gradient.addColorStop(1, "#fff0a6");
  ctx.fillStyle = gradient;
  ctx.fillRect(0, 0, W, H);

  ctx.fillStyle = "rgba(255,255,255,0.76)";
  drawCloud(78, 112, 1);
  drawCloud(330, 206, 0.72);
  drawCloud(214, 352, 0.56);
}

function drawCloud(x, y, scale) {
  ctx.beginPath();
  ctx.ellipse(x, y, 34 * scale, 18 * scale, 0, 0, Math.PI * 2);
  ctx.ellipse(x + 26 * scale, y - 8 * scale, 28 * scale, 22 * scale, 0, 0, Math.PI * 2);
  ctx.ellipse(x + 56 * scale, y, 36 * scale, 17 * scale, 0, 0, Math.PI * 2);
  ctx.fill();
}

function drawPipes() {
  for (const pipe of pipes) {
    drawPipe(pipe.x, 0, pipe.width, pipe.top, true);
    drawPipe(pipe.x, pipe.bottom, pipe.width, H - groundH - pipe.bottom, false);
  }
}

function drawPipe(x, y, width, height, flipped) {
  const lipH = 28;
  const lipY = flipped ? y + height - lipH : y;
  const shaftY = flipped ? y : y + lipH;
  const shaftH = height - lipH;

  ctx.fillStyle = "#16895d";
  ctx.fillRect(x + 8, shaftY, width - 16, shaftH);
  ctx.fillStyle = "#2fc77f";
  ctx.fillRect(x + 15, shaftY, 13, shaftH);
  ctx.fillStyle = "#0f5b41";
  ctx.fillRect(x + width - 21, shaftY, 9, shaftH);

  ctx.fillStyle = "#119163";
  ctx.fillRect(x, lipY, width, lipH);
  ctx.fillStyle = "#34d486";
  ctx.fillRect(x + 8, lipY + 5, width - 22, 6);
  ctx.strokeStyle = "#0b4a38";
  ctx.lineWidth = 4;
  ctx.strokeRect(x, lipY, width, lipH);
}

function drawGround() {
  ctx.fillStyle = "#eec45c";
  ctx.fillRect(0, H - groundH, W, groundH);
  ctx.fillStyle = "#ca873a";
  for (let x = -40; x < W + 40; x += 48) {
    ctx.fillRect(x - ((performance.now() / 24) % 48), H - groundH + 16, 30, 8);
  }
  ctx.fillStyle = "#65bf5a";
  ctx.fillRect(0, H - groundH, W, 18);
}

function drawBird() {
  ctx.save();
  ctx.translate(bird.x, bird.y);
  ctx.rotate(bird.rotation);
  const size = bird.r * 2.35;
  if (sprite.complete) {
    const aspect = sprite.naturalWidth / sprite.naturalHeight || 1;
    const drawW = size * aspect;
    ctx.drawImage(sprite, -drawW / 2, -size / 2, drawW, size);
  } else {
    ctx.fillStyle = "#f6c349";
    ctx.beginPath();
    ctx.arc(0, 0, bird.r, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.restore();
}

function drawPrompt() {
  ctx.save();
  ctx.fillStyle = "rgba(24, 33, 47, 0.68)";
  ctx.font = "700 18px system-ui, sans-serif";
  ctx.textAlign = "center";
  ctx.fillText("Tap or press Space", W / 2, H * 0.67);
  ctx.restore();
}

function loop(time) {
  const delta = Math.min((time - lastTime) / 16.67 || 1, 2);
  lastTime = time;
  update(delta);
  draw();
  requestAnimationFrame(loop);
}

function beep(freq, duration, type) {
  if (muted) return;
  audioCtx ||= new (window.AudioContext || window.webkitAudioContext)();
  const oscillator = audioCtx.createOscillator();
  const gain = audioCtx.createGain();
  oscillator.type = type;
  oscillator.frequency.value = freq;
  gain.gain.setValueAtTime(0.04, audioCtx.currentTime);
  gain.gain.exponentialRampToValueAtTime(0.001, audioCtx.currentTime + duration);
  oscillator.connect(gain);
  gain.connect(audioCtx.destination);
  oscillator.start();
  oscillator.stop(audioCtx.currentTime + duration);
}

function clamp(value, min, max) {
  return Math.max(min, Math.min(max, value));
}

function distance(x1, y1, x2, y2) {
  return Math.hypot(x1 - x2, y1 - y2);
}

window.addEventListener("keydown", (event) => {
  if (event.code === "Space" || event.code === "ArrowUp") {
    event.preventDefault();
    flap();
  }
});

canvas.addEventListener("pointerdown", flap);
startButton.addEventListener("click", start);
soundToggle.addEventListener("click", () => {
  muted = !muted;
  soundIcon.textContent = muted ? "×" : "♪";
});

reset();
requestAnimationFrame(loop);
