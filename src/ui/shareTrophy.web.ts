// Trophäe teilen im Browser: ein Bild 1080 × 1350 (passt für Status/Story) mit Habivale-Logo, Trophäe, Name und Datum –
// damit man sofort sieht, woher die Trophäe kommt. Ohne Namen des Kindes (Datenschutz). Teilen-Menü, sonst Download.
// @ts-expect-error – interne Hilfe von react-native-web (Bild-Adresse aus require())
import { getAssetByID } from 'react-native-web/dist/modules/AssetRegistry';
import { C } from './theme';

export interface ShareTrophy {
  name: string;
  text: string;
  date: string;
  img: number;
}

// eslint-disable-next-line @typescript-eslint/no-require-imports
const LOGO = require('../../assets/icon.png');

function uriOf(src: number | string | { uri: string }): string {
  if (typeof src === 'string') return src;
  if (typeof src === 'object' && src && 'uri' in src) return src.uri;
  const a = getAssetByID(src);
  if (!a) return '';
  return `${a.httpServerLocation}/${a.name}.${a.type}`;
}

function load(src: number): Promise<HTMLImageElement> {
  return new Promise((res, rej) => {
    const im = new window.Image();
    im.onload = () => res(im);
    im.onerror = rej;
    im.src = uriOf(src);
  });
}

function wrap(ctx: CanvasRenderingContext2D, text: string, maxW: number): string[] {
  const out: string[] = [];
  let line = '';
  for (const w of text.split(/\s+/)) {
    const t = line ? line + ' ' + w : w;
    if (ctx.measureText(t).width > maxW && line) { out.push(line); line = w; } else line = t;
  }
  if (line) out.push(line);
  return out;
}

export async function trophyImage(t: ShareTrophy): Promise<Blob> {
  const W = 1080, H = 1350;
  const cv = document.createElement('canvas');
  cv.width = W; cv.height = H;
  const ctx = cv.getContext('2d')!;
  if (document.fonts) await document.fonts.ready.catch(() => {});
  // Nachthimmel mit sanftem Goldschein in der Mitte
  ctx.fillStyle = C.bg; ctx.fillRect(0, 0, W, H);
  const g = ctx.createRadialGradient(W / 2, 600, 40, W / 2, 600, 520);
  g.addColorStop(0, 'rgba(226,188,102,0.16)'); g.addColorStop(1, 'rgba(226,188,102,0)');
  ctx.fillStyle = g; ctx.fillRect(0, 0, W, H);
  // Goldrahmen
  ctx.strokeStyle = C.gold; ctx.lineWidth = 6; ctx.strokeRect(40, 40, W - 80, H - 80);
  ctx.lineWidth = 2; ctx.strokeRect(58, 58, W - 116, H - 116);
  // Kopf: Logo + HABIVALE
  const [logo, pic] = await Promise.all([load(LOGO), load(t.img)]);
  ctx.save(); ctx.beginPath(); ctx.arc(W / 2 - 190, 165, 62, 0, Math.PI * 2); ctx.clip(); ctx.drawImage(logo, W / 2 - 252, 103, 124, 124); ctx.restore();
  ctx.fillStyle = C.gold; ctx.textBaseline = 'middle'; ctx.textAlign = 'left';
  ctx.font = '600 84px Cinzel, Georgia, serif'; ctx.fillText('Habivale', W / 2 - 108, 170);
  ctx.textAlign = 'center';
  ctx.fillStyle = C.dim; ctx.font = '30px Atkinson, Arial, sans-serif'; ctx.fillText('Kleine Schritte. Große Abenteuer.', W / 2, 262);
  // Trophäe
  const s = Math.min(560 / pic.width, 560 / pic.height);
  ctx.drawImage(pic, (W - pic.width * s) / 2, 320 + (560 - pic.height * s) / 2, pic.width * s, pic.height * s);
  // Name, Text, Datum
  ctx.fillStyle = C.gold; ctx.font = '600 62px Cinzel, Georgia, serif';
  let y = 960;
  for (const l of wrap(ctx, t.name, W - 200).slice(0, 2)) { ctx.fillText(l, W / 2, y); y += 70; }
  ctx.fillStyle = C.text; ctx.font = '36px Atkinson, Arial, sans-serif';
  y += 10;
  for (const l of wrap(ctx, t.text, W - 220).slice(0, 3)) { ctx.fillText(l, W / 2, y); y += 48; }
  ctx.fillStyle = C.dim; ctx.font = '30px Atkinson, Arial, sans-serif';
  ctx.fillText(`Verdient am ${t.date} in der Habivale-App`, W / 2, H - 120);
  return new Promise((res, rej) => cv.toBlob((b) => (b ? res(b) : rej(new Error('Bild nicht erstellt'))), 'image/png'));
}

export async function shareTrophy(t: ShareTrophy): Promise<'shared' | 'saved' | 'cancel'> {
  const blob = await trophyImage(t);
  const file = new File([blob], `Habivale – ${t.name}.png`.replace(/[\\/:*?"<>|]/g, ''), { type: 'image/png' });
  const nav = navigator as Navigator & { canShare?: (d: unknown) => boolean };
  if (nav.share && nav.canShare?.({ files: [file] })) {
    try {
      await nav.share({ files: [file], title: t.name, text: `Meine Trophäe in der Habivale-App: ${t.name}` });
      return 'shared';
    } catch (e) {
      if ((e as Error)?.name === 'AbortError') return 'cancel';
    }
  }
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url; a.download = file.name;
  document.body.appendChild(a); a.click(); a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 3000);
  return 'saved';
}
