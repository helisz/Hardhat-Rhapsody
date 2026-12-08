export type IconName =
  | 'hammer'
  | 'wrench'
  | 'trophy'
  | 'chart'
  | 'gamepad'
  | 'uppercut'
  | 'skill'
  | 'pause'
  | 'gear'
  | 'dev'
  | 'shield'
  | 'sound'
  | 'reset'
  | 'globe';

const iconCache = new Map<IconName, string>();

function drawIcon(ctx: CanvasRenderingContext2D, name: IconName): void {
  ctx.lineJoin = 'miter';
  ctx.lineCap = 'square';

  switch (name) {
    case 'hammer': {
      // Heavy industrial sledgehammer
      ctx.strokeStyle = '#090d16';
      ctx.lineWidth = 4;
      ctx.fillStyle = '#92400e';
      ctx.beginPath();
      ctx.moveTo(10, 38);
      ctx.lineTo(30, 18);
      ctx.lineWidth = 6;
      ctx.strokeStyle = '#78350f';
      ctx.stroke();
      ctx.fillStyle = '#e2e8f0';
      ctx.strokeStyle = '#090d16';
      ctx.lineWidth = 2.5;
      ctx.save();
      ctx.translate(29, 17);
      ctx.rotate(Math.PI / 4);
      ctx.fillRect(-13, -7, 26, 14);
      ctx.strokeRect(-13, -7, 26, 14);
      ctx.fillStyle = '#f59e0b';
      ctx.fillRect(-13, -7, 5, 14);
      ctx.fillRect(8, -7, 5, 14);
      ctx.restore();
      break;
    }
    case 'wrench': {
      ctx.strokeStyle = '#cbd5e1';
      ctx.lineWidth = 6;
      ctx.beginPath();
      ctx.moveTo(11, 37);
      ctx.lineTo(31, 17);
      ctx.stroke();
      ctx.fillStyle = '#f59e0b';
      ctx.strokeStyle = '#090d16';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.arc(33, 15, 9, 0.7, Math.PI * 2 - 0.3);
      ctx.lineTo(33, 15);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
      break;
    }
    case 'trophy': {
      ctx.fillStyle = '#facc15';
      ctx.strokeStyle = '#090d16';
      ctx.lineWidth = 2.5;
      ctx.beginPath();
      ctx.moveTo(12, 9);
      ctx.lineTo(36, 9);
      ctx.lineTo(32, 24);
      ctx.lineTo(16, 24);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
      ctx.fillRect(21, 24, 6, 9);
      ctx.strokeRect(21, 24, 6, 9);
      ctx.fillStyle = '#d97706';
      ctx.fillRect(14, 33, 20, 6);
      ctx.strokeRect(14, 33, 20, 6);
      break;
    }
    case 'chart': {
      ctx.strokeStyle = '#090d16';
      ctx.lineWidth = 2;
      const bars = [
        { x: 8, h: 14, c: '#38bdf8' },
        { x: 19, h: 24, c: '#f59e0b' },
        { x: 30, h: 31, c: '#22c55e' },
      ];
      for (const b of bars) {
        ctx.fillStyle = b.c;
        ctx.fillRect(b.x, 40 - b.h, 9, b.h);
        ctx.strokeRect(b.x, 40 - b.h, 9, b.h);
      }
      break;
    }
    case 'gamepad': {
      ctx.fillStyle = '#cbd5e1';
      ctx.strokeStyle = '#090d16';
      ctx.lineWidth = 2.5;
      ctx.fillRect(7, 14, 34, 20);
      ctx.strokeRect(7, 14, 34, 20);
      ctx.fillStyle = '#090d16';
      ctx.fillRect(14, 19, 3, 10);
      ctx.fillRect(10.5, 22.5, 10, 3);
      ctx.fillStyle = '#f59e0b';
      ctx.fillRect(30, 19, 4, 4);
      ctx.fillStyle = '#38bdf8';
      ctx.fillRect(35, 24, 4, 4);
      break;
    }
    case 'uppercut': {
      // Bold upward steel chevron + impact bar
      ctx.fillStyle = '#fef08a';
      ctx.strokeStyle = '#090d16';
      ctx.lineWidth = 2.5;
      ctx.beginPath();
      ctx.moveTo(24, 7);
      ctx.lineTo(40, 23);
      ctx.lineTo(31, 23);
      ctx.lineTo(31, 35);
      ctx.lineTo(17, 35);
      ctx.lineTo(17, 23);
      ctx.lineTo(8, 23);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = '#f97316';
      ctx.fillRect(10, 38, 28, 4);
      break;
    }
    case 'skill': {
      // Sharp industrial lightning bolt
      ctx.fillStyle = '#38bdf8';
      ctx.strokeStyle = '#090d16';
      ctx.lineWidth = 2.5;
      ctx.beginPath();
      ctx.moveTo(28, 6);
      ctx.lineTo(11, 26);
      ctx.lineTo(23, 26);
      ctx.lineTo(19, 42);
      ctx.lineTo(37, 21);
      ctx.lineTo(25, 21);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
      break;
    }
    case 'pause': {
      ctx.fillStyle = '#e2e8f0';
      ctx.fillRect(12, 10, 8, 28);
      ctx.fillRect(28, 10, 8, 28);
      break;
    }
    case 'gear': {
      // Crisp 8-tooth industrial steel gear
      ctx.save();
      ctx.translate(24, 24);
      ctx.fillStyle = '#e2e8f0';
      ctx.strokeStyle = '#090d16';
      ctx.lineWidth = 2.2;
      for (let i = 0; i < 8; i++) {
        ctx.save();
        ctx.rotate((i * Math.PI) / 4);
        ctx.fillRect(-4, -20, 8, 8);
        ctx.strokeRect(-4, -20, 8, 8);
        ctx.restore();
      }
      ctx.beginPath();
      ctx.arc(0, 0, 14, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = '#0f172a';
      ctx.beginPath();
      ctx.arc(0, 0, 6.5, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = '#f59e0b';
      ctx.lineWidth = 2;
      ctx.stroke();
      ctx.restore();
      break;
    }
    case 'dev': {
      ctx.strokeStyle = '#fde047';
      ctx.lineWidth = 4;
      ctx.beginPath();
      ctx.moveTo(16, 13);
      ctx.lineTo(7, 24);
      ctx.lineTo(16, 35);
      ctx.moveTo(32, 13);
      ctx.lineTo(41, 24);
      ctx.lineTo(32, 35);
      ctx.moveTo(27, 10);
      ctx.lineTo(21, 38);
      ctx.stroke();
      break;
    }
    case 'shield': {
      ctx.fillStyle = '#38bdf8';
      ctx.strokeStyle = '#090d16';
      ctx.lineWidth = 2.5;
      ctx.beginPath();
      ctx.moveTo(24, 6);
      ctx.lineTo(39, 12);
      ctx.lineTo(36, 30);
      ctx.lineTo(24, 41);
      ctx.lineTo(12, 30);
      ctx.lineTo(9, 12);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
      break;
    }
    case 'sound': {
      ctx.fillStyle = '#e2e8f0';
      ctx.beginPath();
      ctx.moveTo(8, 18);
      ctx.lineTo(17, 18);
      ctx.lineTo(27, 9);
      ctx.lineTo(27, 39);
      ctx.lineTo(17, 30);
      ctx.lineTo(8, 30);
      ctx.closePath();
      ctx.fill();
      ctx.strokeStyle = '#38bdf8';
      ctx.lineWidth = 3.5;
      ctx.beginPath();
      ctx.arc(27, 24, 8, -0.7, 0.7);
      ctx.stroke();
      ctx.beginPath();
      ctx.arc(27, 24, 14, -0.7, 0.7);
      ctx.stroke();
      break;
    }
    case 'reset': {
      ctx.strokeStyle = '#fca5a5';
      ctx.lineWidth = 4.5;
      ctx.beginPath();
      ctx.arc(24, 24, 13, 0.6, Math.PI * 1.9);
      ctx.stroke();
      ctx.fillStyle = '#fca5a5';
      ctx.beginPath();
      ctx.moveTo(37, 8);
      ctx.lineTo(39, 20);
      ctx.lineTo(27, 18);
      ctx.closePath();
      ctx.fill();
      break;
    }
    case 'globe': {
      ctx.strokeStyle = '#fef08a';
      ctx.lineWidth = 2.8;
      ctx.beginPath();
      ctx.arc(24, 24, 15, 0, Math.PI * 2);
      ctx.stroke();
      ctx.beginPath();
      ctx.ellipse(24, 24, 7, 15, 0, 0, Math.PI * 2);
      ctx.stroke();
      ctx.beginPath();
      ctx.moveTo(9, 24);
      ctx.lineTo(39, 24);
      ctx.stroke();
      break;
    }
  }
}

export function getIconDataUrl(name: IconName): string {
  const cached = iconCache.get(name);
  if (cached) return cached;
  const canvas = document.createElement('canvas');
  canvas.width = 48;
  canvas.height = 48;
  const ctx = canvas.getContext('2d');
  if (ctx) drawIcon(ctx, name);
  const url = canvas.toDataURL('image/png');
  iconCache.set(name, url);
  return url;
}

export function iconImg(name: IconName, sizePx = 16): string {
  return `<img class="ui-canvas-icon" src="${getIconDataUrl(name)}" width="${sizePx}" height="${sizePx}" alt="" />`;
}
