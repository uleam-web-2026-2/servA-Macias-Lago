import { useEffect, useRef } from 'react';
import { TIME_PALETTES, getTimeSlotFromHour } from '../data/gameData';

function toRgb(col) {
  if (col.startsWith('rgb')) {
    const parts = col.match(/\d+/g).map(Number);
    return { r: parts[0], g: parts[1], b: parts[2] };
  }
  const n = parseInt(col.replace('#', ''), 16);
  return { r: (n >> 16) & 255, g: (n >> 8) & 255, b: n & 255 };
}

function mixColor(aCol, bCol, t) {
  const a = toRgb(aCol);
  const b = toRgb(bCol);
  const r = Math.round(a.r + (b.r - a.r) * t);
  const g = Math.round(a.g + (b.g - a.g) * t);
  const bl = Math.round(a.b + (b.b - a.b) * t);
  return `rgb(${r}, ${g}, ${bl})`;
}

export default function SkyWorldCanvas({ isBoardActive }) {
  const canvasRef = useRef(null);
  const boardActiveRef = useRef(isBoardActive);
  boardActiveRef.current = isBoardActive;

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    const PIXEL_W = 320;
    let PIXEL_H = 180;

    const fitCanvas = () => {
      const ratio = window.innerHeight / Math.max(window.innerWidth, 1);
      PIXEL_H = Math.max(150, Math.min(220, Math.round(PIXEL_W * ratio)));
      canvas.width = PIXEL_W;
      canvas.height = PIXEL_H;
      ctx.imageSmoothingEnabled = false;
    };

    fitCanvas();
    window.addEventListener('resize', fitCanvas);

    const initialSlot = getTimeSlotFromHour(new Date().getHours());
    const scene = {
      sky: [...TIME_PALETTES[initialSlot].sky],
      orbColor: TIME_PALETTES[initialSlot].orbColor,
      orbX: TIME_PALETTES[initialSlot].orbX,
      orbY: TIME_PALETTES[initialSlot].orbY,
      isMoon: TIME_PALETTES[initialSlot].isMoon,
      starAlpha: TIME_PALETTES[initialSlot].starAlpha,
      cloudLight: TIME_PALETTES[initialSlot].cloudLight,
      cloudShade: TIME_PALETTES[initialSlot].cloudShade,
      hillFar: TIME_PALETTES[initialSlot].hillFar,
      hillNear: TIME_PALETTES[initialSlot].hillNear,
      grass: TIME_PALETTES[initialSlot].grass,
      houseWall: TIME_PALETTES[initialSlot].houseWall,
      houseRoof: TIME_PALETTES[initialSlot].houseRoof,
      litWindow: TIME_PALETTES[initialSlot].litWindow
    };

    const clouds = [
      { x: 24, y: 20, w: 38, vx: 0.05 },
      { x: 112, y: 32, w: 48, vx: 0.035 },
      { x: 210, y: 16, w: 34, vx: 0.06 },
      { x: 274, y: 36, w: 42, vx: 0.04 }
    ];

    const stars = Array.from({ length: 34 }, (_, idx) => ({
      x: (idx * 53 + 11) % PIXEL_W,
      y: (idx * 17 + 6) % 64,
      phase: idx * 0.8
    }));

    const worms = [
      { x: 54, yRatio: 0.34, len: 5, c1: '#e5989b', c2: '#b56576', speed: 0.08, seed: 0.4 },
      { x: 164, yRatio: 0.56, len: 6, c1: '#f4a261', c2: '#c46f2f', speed: -0.07, seed: 2.1 },
      { x: 252, yRatio: 0.78, len: 5, c1: '#e5989b', c2: '#b56576', speed: 0.075, seed: 3.8 }
    ];

    const skulls = [
      { x: 46, yRatio: 0.42 },
      { x: 186, yRatio: 0.7 },
      { x: 278, yRatio: 0.34 }
    ];

    const px = (x, y, w, h, color) => {
      ctx.fillStyle = color;
      ctx.fillRect(Math.round(x), Math.round(y), Math.round(w), Math.round(h));
    };

    const getEarthMix = () => {
      if (boardActiveRef.current) return 0;
      const sec = document.getElementById('earthGuideSection');
      if (!sec || sec.classList.contains('hidden')) return 0;
      const rect = sec.getBoundingClientRect();
      const vh = Math.max(window.innerHeight, 1);
      return Math.max(0, Math.min(1, (vh * 0.88 - rect.top) / Math.max(vh * 0.58, 1)));
    };

    let skyTick = 0;
    let earthTick = 0;
    let rafId = 0;

    const frame = () => {
      const slot = TIME_PALETTES[getTimeSlotFromHour(new Date().getHours())];
      const mix = getEarthMix();
      const freezeUpper = !boardActiveRef.current && mix > 0.14;

      if (!freezeUpper) {
        skyTick++;
        const ease = 0.08;
        const count = Math.max(scene.sky.length, slot.sky.length);
        const nextSky = [];
        for (let i = 0; i < count; i++) {
          const s1 = scene.sky[Math.min(i, scene.sky.length - 1)];
          const s2 = slot.sky[Math.min(i, slot.sky.length - 1)];
          nextSky.push(mixColor(s1, s2, ease));
        }
        scene.sky = nextSky;
        ['orbColor', 'cloudLight', 'cloudShade', 'hillFar', 'hillNear', 'grass', 'houseWall', 'houseRoof'].forEach((k) => {
          scene[k] = mixColor(scene[k], slot[k], ease);
        });
        scene.orbX += (slot.orbX - scene.orbX) * ease;
        scene.orbY += (slot.orbY - scene.orbY) * ease;
        scene.starAlpha += (slot.starAlpha - scene.starAlpha) * ease;
        scene.isMoon = slot.isMoon;
        scene.litWindow = slot.litWindow;
      }
      if (mix > 0.02) earthTick++;

      const skyLimit = Math.round(PIXEL_H * 0.72);
      const step = Math.ceil(skyLimit / scene.sky.length);
      for (let i = 0; i < scene.sky.length; i++) {
        const nxt = scene.sky[Math.min(i + 1, scene.sky.length - 1)];
        px(0, i * step, PIXEL_W, Math.ceil(step * 0.65) + 1, scene.sky[i]);
        px(0, i * step + Math.ceil(step * 0.65), PIXEL_W, Math.ceil(step * 0.35) + 1, mixColor(scene.sky[i], nxt, 0.35));
      }

      if (scene.starAlpha > 0.02) {
        stars.forEach((st) => {
          const twinkle = 0.45 + 0.55 * Math.sin(skyTick * 0.06 + st.phase);
          ctx.fillStyle = `rgba(255, 250, 224, ${Math.min(1, scene.starAlpha * twinkle).toFixed(2)})`;
          ctx.fillRect(st.x, st.y, 2, 2);
        });
      }

      const cx = Math.round(PIXEL_W * scene.orbX);
      const cy = Math.round(PIXEL_H * scene.orbY);
      ctx.fillStyle = scene.isMoon ? 'rgba(255, 248, 214, 0.14)' : 'rgba(255, 166, 92, 0.25)';
      ctx.fillRect(cx - 18, cy - 18, 36, 36);
      px(cx - 8, cy - 6, 16, 12, scene.orbColor);
      px(cx - 6, cy - 8, 12, 16, scene.orbColor);

      clouds.forEach((cl) => {
        if (!freezeUpper) {
          cl.x += cl.vx;
          if (cl.x - cl.w > PIXEL_W) cl.x = -cl.w;
        }
        const x = Math.round(cl.x);
        const y = Math.round(cl.y);
        px(x + 2, y + 5, cl.w - 4, 4, scene.cloudShade);
        px(x + 4, y + 1, cl.w - 8, 5, scene.cloudLight);
        px(x + 9, y - 2, Math.round(cl.w * 0.44), 4, scene.cloudLight);
      });

      const groundY = Math.round(PIXEL_H * 0.68);
      for (let x = 0; x < PIXEL_W; x += 4) {
        const h1 = Math.round(17 + Math.sin(x * 0.02 + 0.5) * 8 + Math.cos(x * 0.012) * 4);
        px(x, groundY - h1, 4, h1 + 2, scene.hillFar);
      }
      for (let x = 0; x < PIXEL_W; x += 4) {
        const h2 = Math.round(9 + Math.cos(x * 0.028 + 1.6) * 5);
        px(x, groundY - h2, 4, h2 + 2, scene.hillNear);
      }
      px(0, groundY, PIXEL_W, 5, scene.grass);
      px(0, groundY + 5, PIXEL_W, PIXEL_H - groundY, '#261a14');

      // Casita con techo a dos aguas bien orientado (estrecho arriba, ancho abajo)
      const hx = 36;
      const hy = groundY - 22;
      px(hx + 19, hy - 13, 5, 11, scene.houseRoof);
      px(hx, hy, 26, 20, scene.houseWall);
      for (let r = 0; r < 9; r++) {
        const roofW = 8 + r * 2;
        const roofX = hx + 13 - Math.floor(roofW / 2);
        px(roofX, hy - 9 + r, roofW, 2, scene.houseRoof);
      }
      px(hx + 5, hy + 9, 6, 11, '#7a5c52');
      px(hx + 14, hy + 5, 8, 8, scene.litWindow ? '#ffd166' : '#c9e8f8');
      px(hx + 17, hy + 5, 2, 8, '#6d4c41');
      px(hx + 14, hy + 8, 8, 2, '#6d4c41');

      if (mix > 0.01) {
        const topY = Math.round(PIXEL_H * (1 - mix * 0.98));
        const spanH = Math.max(24, PIXEL_H - topY);
        px(0, topY, PIXEL_W, spanH + 4, '#4a3222');
        px(0, topY + Math.round(spanH * 0.32), PIXEL_W, Math.max(8, Math.round(spanH * 0.34)), '#372318');
        px(0, topY + Math.round(spanH * 0.66), PIXEL_W, spanH + 4, '#241610');

        // Calaveras pixel-art con frente, ojos, nariz y dientes
        skulls.forEach((sk) => {
          const sx = Math.round(sk.x);
          const sy = topY + Math.round(spanH * sk.yRatio);
          // Cráneo superior
          px(sx + 2, sy, 6, 2, '#f5ebd6');
          px(sx + 1, sy + 2, 8, 3, '#efe2c8');
          // Ojos y nariz
          px(sx + 2, sy + 3, 2, 2, '#1d130f');
          px(sx + 6, sy + 3, 2, 2, '#1d130f');
          px(sx + 4, sy + 5, 2, 1, '#1d130f');
          // Mandíbula y dientes
          px(sx + 2, sy + 6, 6, 2, '#e3d2b4');
          px(sx + 3, sy + 7, 1, 1, '#1d130f');
          px(sx + 5, sy + 7, 1, 1, '#1d130f');
          px(sx + 7, sy + 7, 1, 1, '#1d130f');
        });

        worms.forEach((w) => {
          w.x += w.speed;
          if (w.x > PIXEL_W + 14) w.x = -14;
          if (w.x < -14) w.x = PIXEL_W + 14;
          const baseY = topY + Math.round(spanH * w.yRatio);
          const dir = Math.sign(w.speed || 1);
          for (let i = 0; i < w.len; i++) {
            const sx = Math.round(w.x - dir * i * 3);
            const wave = Math.round(Math.sin(earthTick * 0.13 + w.seed - i * 0.85) * 2);
            px(sx, baseY + wave, i === 0 ? 3 : 2, i === 0 ? 3 : 2, i % 2 === 0 ? w.c1 : w.c2);
          }
        });

        ctx.fillStyle = `rgba(14, 10, 8, ${(0.34 + mix * 0.16).toFixed(2)})`;
        ctx.fillRect(0, topY, PIXEL_W, spanH + 4);
      }

      rafId = requestAnimationFrame(frame);
    };

    rafId = requestAnimationFrame(frame);
    return () => {
      cancelAnimationFrame(rafId);
      window.removeEventListener('resize', fitCanvas);
    };
  }, []);

  return (
    <div className="canvas-backdrop" aria-hidden="true">
      <canvas ref={canvasRef} id="skyWorldCanvas" />
    </div>
  );
}