export const FLIGHT_CARD_WIDTH = 1200;
export const FLIGHT_CARD_HEIGHT = 675;

export type FlightCardStatusTone = 'live' | 'ground' | 'simulated';

export interface FlightCardData {
  callsign: string;
  icao24: string;
  originCountry: string;
  aircraftTitle: string | null;
  registration: string | null;
  operator: string | null;
  statusLabel: string;
  statusTone: FlightCardStatusTone;
  altitudeText: string;
  speedText: string;
  headingText: string;
  squawkText: string;
  locationText: string;
  generatedLabel: string;
  attributionText: string;
}

const STATUS_COLORS: Record<FlightCardStatusTone, { bg: string; fg: string }> = {
  live: { bg: 'rgba(18,184,134,0.18)', fg: '#4ce6b8' },
  ground: { bg: 'rgba(147,166,194,0.18)', fg: '#c7d3e5' },
  simulated: { bg: 'rgba(240,173,78,0.18)', fg: '#f3bd6a' },
};

function roundRectPath(ctx: CanvasRenderingContext2D, x: number, y: number, w: number, h: number, r: number): void {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}

/** Resolves a next/font CSS variable to the real, loaded font-family string next/font generated. */
function cssFontStack(variableName: string, fallback: string): string {
  if (typeof document === 'undefined') return fallback;
  const value = getComputedStyle(document.documentElement).getPropertyValue(variableName).trim();
  return value !== '' ? `${value}, ${fallback}` : fallback;
}

/**
 * Draws a shareable "spotter card" for one aircraft onto a canvas: a fixed,
 * always-dark design (independent of the site's light/dark toggle) so the
 * exported image reads consistently wherever it ends up.
 */
export async function renderFlightCard(canvas: HTMLCanvasElement, data: FlightCardData): Promise<void> {
  canvas.width = FLIGHT_CARD_WIDTH;
  canvas.height = FLIGHT_CARD_HEIGHT;
  const ctx = canvas.getContext('2d');
  if (ctx === null) return;

  if (typeof document !== 'undefined' && 'fonts' in document) {
    try {
      await document.fonts.ready;
    } catch {
      // Draw with fallback fonts rather than fail the export.
    }
  }

  const sans = cssFontStack('--font-jakarta', 'system-ui, sans-serif');
  const display = cssFontStack('--font-fraunces', 'Georgia, serif');
  const mono = cssFontStack('--font-b612-mono', 'ui-monospace, monospace');

  const W = FLIGHT_CARD_WIDTH;
  const H = FLIGHT_CARD_HEIGHT;

  const bg = ctx.createLinearGradient(0, 0, W, H);
  bg.addColorStop(0, '#0d1826');
  bg.addColorStop(1, '#05090f');
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, W, H);

  const glowA = ctx.createRadialGradient(W - 140, 90, 10, W - 140, 90, 460);
  glowA.addColorStop(0, 'rgba(76,139,255,0.30)');
  glowA.addColorStop(1, 'rgba(76,139,255,0)');
  ctx.fillStyle = glowA;
  ctx.fillRect(0, 0, W, H);

  const glowB = ctx.createRadialGradient(90, H - 70, 10, 90, H - 70, 360);
  glowB.addColorStop(0, 'rgba(34,211,238,0.14)');
  glowB.addColorStop(1, 'rgba(34,211,238,0)');
  ctx.fillStyle = glowB;
  ctx.fillRect(0, 0, W, H);

  ctx.strokeStyle = 'rgba(124,160,220,0.10)';
  ctx.lineWidth = 1;
  for (const r of [110, 170, 230]) {
    ctx.beginPath();
    ctx.arc(W - 170, H / 2 + 10, r, 0, Math.PI * 2);
    ctx.stroke();
  }

  ctx.strokeStyle = 'rgba(53,73,107,0.9)';
  ctx.lineWidth = 2;
  roundRectPath(ctx, 20, 20, W - 40, H - 40, 28);
  ctx.stroke();

  // Brand mark: a small paper-plane glyph + wordmark.
  ctx.fillStyle = '#4c8bff';
  ctx.save();
  ctx.translate(64, 66);
  ctx.beginPath();
  ctx.moveTo(0, -15);
  ctx.lineTo(13, 15);
  ctx.lineTo(0, 7);
  ctx.lineTo(-13, 15);
  ctx.closePath();
  ctx.fill();
  ctx.restore();

  ctx.fillStyle = '#eef3fb';
  ctx.textBaseline = 'middle';
  ctx.font = `700 24px ${sans}`;
  ctx.fillText('ARCTIC GLASS', 92, 66);

  ctx.font = `500 20px ${mono}`;
  ctx.fillStyle = '#7d93b8';
  ctx.textAlign = 'right';
  ctx.fillText(data.generatedLabel, W - 64, 66);
  ctx.textAlign = 'left';

  // Callsign
  ctx.font = `700 96px ${display}`;
  ctx.fillStyle = '#f5f8fd';
  ctx.textBaseline = 'alphabetic';
  ctx.fillText(data.callsign, 64, 232);

  // Status chip
  const chip = STATUS_COLORS[data.statusTone];
  const chipLabel = data.statusLabel.toUpperCase();
  ctx.font = `700 20px ${sans}`;
  const chipTextWidth = ctx.measureText(chipLabel).width;
  const chipPadX = 18;
  const chipWidth = chipTextWidth + chipPadX * 2;
  const chipHeight = 40;
  const chipX = W - 64 - chipWidth;
  const chipY = 108;
  ctx.fillStyle = chip.bg;
  roundRectPath(ctx, chipX, chipY, chipWidth, chipHeight, chipHeight / 2);
  ctx.fill();
  ctx.fillStyle = chip.fg;
  ctx.textBaseline = 'middle';
  ctx.textAlign = 'center';
  ctx.fillText(chipLabel, chipX + chipWidth / 2, chipY + chipHeight / 2 + 1);
  ctx.textAlign = 'left';
  ctx.textBaseline = 'alphabetic';

  // Subtitle: aircraft type / operator / registration, or a fallback line.
  const subtitleParts = [data.aircraftTitle, data.operator, data.registration].filter(
    (part): part is string => part !== null && part !== '',
  );
  ctx.font = `500 26px ${sans}`;
  ctx.fillStyle = '#9fb2cf';
  ctx.fillText(subtitleParts.length > 0 ? subtitleParts.join('   ·   ') : `Registered in ${data.originCountry}`, 64, 272);

  // Glass stat panel
  const panelX = 64;
  const panelY = 322;
  const panelW = W - 128;
  const panelH = 190;
  ctx.fillStyle = 'rgba(19,31,48,0.65)';
  roundRectPath(ctx, panelX, panelY, panelW, panelH, 20);
  ctx.fill();
  ctx.strokeStyle = 'rgba(53,73,107,0.7)';
  ctx.lineWidth = 1.5;
  roundRectPath(ctx, panelX, panelY, panelW, panelH, 20);
  ctx.stroke();

  const stats: Array<{ label: string; value: string }> = [
    { label: 'ALTITUDE', value: data.altitudeText },
    { label: 'GROUND SPEED', value: data.speedText },
    { label: 'HEADING', value: data.headingText },
    { label: 'SQUAWK', value: data.squawkText },
  ];
  const colW = panelW / stats.length;
  ctx.textAlign = 'center';
  stats.forEach((stat, index) => {
    const cx = panelX + colW * index + colW / 2;
    ctx.font = `700 19px ${mono}`;
    ctx.fillStyle = '#6f87ac';
    ctx.fillText(stat.label, cx, panelY + 58);
    ctx.font = `700 42px ${sans}`;
    ctx.fillStyle = '#eef3fb';
    ctx.fillText(stat.value, cx, panelY + 116);
    if (index > 0) {
      ctx.strokeStyle = 'rgba(53,73,107,0.6)';
      ctx.beginPath();
      ctx.moveTo(panelX + colW * index, panelY + 30);
      ctx.lineTo(panelX + colW * index, panelY + panelH - 30);
      ctx.stroke();
    }
  });
  ctx.textAlign = 'left';

  // Location
  ctx.font = `500 24px ${sans}`;
  ctx.fillStyle = '#c7d3e5';
  ctx.fillText(data.locationText, 64, panelY + panelH + 54);

  // Footer
  const footerY = H - 56;
  ctx.strokeStyle = 'rgba(53,73,107,0.6)';
  ctx.beginPath();
  ctx.moveTo(64, footerY - 26);
  ctx.lineTo(W - 64, footerY - 26);
  ctx.stroke();

  ctx.font = `500 20px ${mono}`;
  ctx.fillStyle = '#7d93b8';
  ctx.fillText(data.icao24.toUpperCase(), 64, footerY);

  ctx.textAlign = 'right';
  ctx.fillText(data.attributionText.toUpperCase(), W - 64, footerY);
  ctx.textAlign = 'left';
}
