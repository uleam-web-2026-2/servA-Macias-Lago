import { useEffect, useRef } from 'react';

function shadeHex(hex, factor) {
  const clean = (hex || '#6e4730').replace('#', '');
  const n = parseInt(clean, 16);
  if (Number.isNaN(n)) return hex;
  const r = Math.max(0, Math.min(255, Math.round(((n >> 16) & 255) * factor)));
  const g = Math.max(0, Math.min(255, Math.round(((n >> 8) & 255) * factor)));
  const b = Math.max(0, Math.min(255, Math.round((n & 255) * factor)));
  return `rgb(${r}, ${g}, ${b})`;
}

export default function ChibiAvatarCanvas({
  character,
  equipped = {},
  width = 96,
  height = 96,
  className = '',
  style = {}
}) {
  const canvasRef = useRef(null);
  const charRef = useRef(character);
  const eqRef = useRef(equipped);
  charRef.current = character;
  eqRef.current = equipped;

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const g = canvas.getContext('2d');
    const s = 4;
    let tick = 0;
    let rafId = 0;

    const box = (x, y, w, h, col) => {
      g.fillStyle = col;
      g.fillRect(Math.round(x * s), Math.round(y * s), Math.round(w * s), Math.round(h * s));
    };

    const draw = () => {
      tick++;
      g.imageSmoothingEnabled = false;
      g.clearRect(0, 0, canvas.width, canvas.height);

      const c = charRef.current || {};
      const eq = eqRef.current || {};
      const breathOffset = Math.sin(tick * 0.065) > 0.25 ? 0 : 0.45;
      const blinkCycle = tick % 130;
      const isBlinking = blinkCycle >= 124 && blinkCycle <= 128;

      const skin = c.skin || '#ffe5cc';
      const hair = c.hairColor || '#6e4730';
      const hairHigh = shadeHex(hair, 1.24);
      const hairShade = shadeHex(hair, 0.76);
      const eye = c.eyeColor || '#5c3a21';
      const isGirl = c.gender === 'girl';

      box(7, 21.5, 10, 1.8, 'rgba(34, 38, 61, 0.18)');

      if (c.hairStyle === 'girl_twintails') {
        box(4.5, 7 + breathOffset * 0.4, 2.5, 9, hair);
        box(17, 7 + breathOffset * 0.4, 2.5, 9, hair);
        box(5, 15 + breathOffset * 0.4, 2, 2.5, '#ff8fab');
        box(17, 15 + breathOffset * 0.4, 2, 2.5, '#ff8fab');
      } else if (c.hairStyle === 'girl_highponytail') {
        box(10, 2.2 + breathOffset * 0.3, 5, 3, hairHigh);
        box(15, 3 + breathOffset * 0.4, 3.5, 6, hair);
        box(14.5, 4.5 + breathOffset * 0.3, 2, 2, '#ff8fab');
      } else if (c.hairStyle === 'girl_halfup') {
        box(6.5, 6 + breathOffset * 0.4, 2, 9.5, hairShade);
        box(15.5, 6 + breathOffset * 0.4, 2, 9.5, hairShade);
        box(10.5, 3.5 + breathOffset * 0.3, 3, 2, '#ff8fab');
      } else if (c.hairStyle === 'girl_wavy') {
        box(5.5, 6 + breathOffset * 0.4, 2.5, 10.5, hair);
        box(16, 6 + breathOffset * 0.4, 2.5, 10.5, hair);
        box(5, 10 + breathOffset * 0.4, 2, 3, hairShade);
        box(17, 13 + breathOffset * 0.4, 2, 3, hairShade);
      }

      box(8.2, 17.5, 2.6, 3.6, '#3d486b');
      box(13.2, 17.5, 2.6, 3.6, '#3d486b');
      box(8, 20.4, 3, 1.4, '#272b45');
      box(13, 20.4, 3, 1.4, '#272b45');

      const bodyY = 13.5 + breathOffset * 0.6;
      if (isGirl) {
        box(8.2, bodyY, 7.6, 2.5, '#fff5f7');
        box(7.2, bodyY + 2.2, 9.6, 2.3, '#ff9ebb');
      } else {
        box(8, bodyY, 8, 4.2, '#7b6cf6');
        box(11.3, bodyY + 0.5, 1.4, 3.2, '#a8e6cf');
      }

      box(6.2, bodyY + 0.4, 1.8, 2.4, isGirl ? '#ff9ebb' : '#7b6cf6');
      box(16, bodyY + 0.4, 1.8, 2.4, isGirl ? '#ff9ebb' : '#7b6cf6');
      box(6.4, bodyY + 2.6, 1.6, 1.5, skin);
      box(16, bodyY + 2.6, 1.6, 1.5, skin);

      const headY = 4.2 + breathOffset;
      box(7, headY, 10, 8.8, skin);

      box(7.8, headY + 5.5, 1.8, 1.1, 'rgba(255, 138, 155, 0.52)');
      box(14.4, headY + 5.5, 1.8, 1.1, 'rgba(255, 138, 155, 0.52)');

      if (isBlinking) {
        box(8.8, headY + 4.5, 2.4, 0.8, eye);
        box(12.8, headY + 4.5, 2.4, 0.8, eye);
      } else {
        box(8.6, headY + 3.5, 2.6, 3.0, eye);
        box(12.8, headY + 3.5, 2.6, 3.0, eye);
        box(8.9, headY + 3.8, 1.1, 1.1, '#ffffff');
        box(13.1, headY + 3.8, 1.1, 1.1, '#ffffff');
        box(10.1, headY + 5.3, 0.8, 0.8, hairHigh);
        box(14.3, headY + 5.3, 0.8, 0.8, hairHigh);
      }

      box(11.4, headY + 6.5, 1.2, 0.7, '#d16d82');
      box(7, headY - 1.4, 10, 2.4, hair);
      box(8.5, headY - 1.2, 6, 0.9, hairHigh);

      if (c.hairStyle === 'boy_classic') {
        box(6.4, headY - 0.6, 1.6, 4.2, hair);
        box(16, headY - 0.6, 1.6, 4.2, hair);
        box(7.5, headY + 0.8, 9, 1.4, hair);
      } else if (c.hairStyle === 'boy_soft') {
        box(6.2, headY - 0.8, 2.0, 5.2, hair);
        box(15.8, headY - 0.8, 2.0, 5.2, hair);
        box(7.5, headY + 0.8, 4.2, 1.8, hair);
        box(12.3, headY + 0.8, 4.2, 1.8, hair);
      } else if (c.hairStyle === 'boy_fringed') {
        box(6.5, headY - 0.6, 1.5, 3.5, hair);
        box(16, headY - 0.6, 1.5, 3.5, hair);
        box(7.5, headY + 0.8, 2.2, 1.9, hair);
        box(10.2, headY + 0.8, 2.4, 1.4, hair);
        box(13.1, headY + 0.8, 3.4, 2.1, hair);
      } else if (c.hairStyle === 'boy_curly') {
        box(6, headY - 1.8, 2.4, 2.4, hairHigh);
        box(9.5, headY - 2.2, 2.6, 2.2, hairHigh);
        box(13, headY - 2.0, 2.5, 2.2, hairHigh);
        box(15.8, headY - 1.4, 2.4, 2.4, hair);
        box(6.2, headY + 0.4, 1.8, 3.6, hair);
        box(16, headY + 0.4, 1.8, 3.6, hair);
      } else if (c.hairStyle === 'girl_twintails' || c.hairStyle === 'girl_highponytail') {
        box(6.5, headY - 0.4, 1.5, 3.2, hair);
        box(16, headY - 0.4, 1.5, 3.2, hair);
        box(7.5, headY + 0.8, 9, 1.4, hair);
      } else if (c.hairStyle === 'girl_halfup') {
        box(6.5, headY - 0.4, 1.5, 3.4, hair);
        box(16, headY - 0.4, 1.5, 3.4, hair);
        box(7.5, headY + 0.8, 4, 1.5, hair);
        box(12.5, headY + 0.8, 4, 1.5, hair);
      } else if (c.hairStyle === 'girl_wavy') {
        box(6.2, headY - 0.5, 1.8, 4.2, hair);
        box(16, headY - 0.5, 1.8, 4.2, hair);
        box(7.5, headY + 0.8, 9, 1.5, hair);
      }

      if (c.accessory === 'glasses') {
        box(8.1, headY + 3.1, 3.5, 3.6, '#2b2f48');
        box(8.6, headY + 3.6, 2.5, 2.6, 'rgba(216, 243, 255, 0.35)');
        box(12.4, headY + 3.1, 3.5, 3.6, '#2b2f48');
        box(12.9, headY + 3.6, 2.5, 2.6, 'rgba(216, 243, 255, 0.35)');
        box(11.6, headY + 4.3, 0.8, 0.9, '#2b2f48');
      } else if (c.accessory === 'star_hat') {
        box(7.5, headY - 2.6, 9, 1.4, '#6c5ce7');
        box(9, headY - 5.2, 6, 2.8, '#8b7cf6');
        box(11.4, headY - 4.3, 1.2, 1.2, '#ffd166');
      } else if (c.accessory === 'headband') {
        box(7.2, headY - 0.4, 9.6, 1.2, '#ff758f');
        box(14.5, headY - 1.6, 2.2, 1.8, '#ff758f');
      } else if (c.accessory === 'scarf') {
        box(7.8, bodyY - 0.5, 8.4, 1.6, '#ff9f43');
        box(13.8, bodyY + 1.0, 1.8, 2.6, '#ff9f43');
      }

      if (eq.head === 'cat_hat') {
        box(7.4, headY - 2.2, 9.2, 1.8, '#ffd6e0');
        box(7.4, headY - 4.2, 2.2, 2.0, '#ffd6e0');
        box(14.4, headY - 4.2, 2.2, 2.0, '#ffd6e0');
      }
      if (eq.body === 'pastel_armor') {
        box(7.6, bodyY, 8.8, 4.3, '#cdb4db');
        box(11.2, bodyY + 0.4, 1.6, 3.5, '#bde0fe');
      }
      if (eq.weapon === 'star_wand') {
        box(18.2, bodyY - 1.5, 0.9, 6.2, '#f6c96b');
        box(17.5, bodyY - 2.8, 2.3, 2.0, '#ffe082');
      }
      if (eq.acc === 'cozy_scarf_item') {
        box(7.8, bodyY - 0.4, 8.4, 1.5, '#ff8fab');
      }

      rafId = requestAnimationFrame(draw);
    };

    rafId = requestAnimationFrame(draw);
    return () => cancelAnimationFrame(rafId);
  }, []);

  return <canvas ref={canvasRef} width={width} height={height} className={className} style={style} />;
}