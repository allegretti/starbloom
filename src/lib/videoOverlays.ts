import {
  DEFAULT_HUD_BG_BLUR,
  DEFAULT_HUD_BG_OPACITY,
  HUD_HEADER_HEIGHT,
  HUD_PAD_X,
  HUD_PAD_Y,
  HUD_ROW_HEIGHT,
  clampStageRect,
  computeHudTopCount,
  type HudStageLayer,
  type LogoStageLayer,
  type TechStackEntry,
  type TextStageLayer,
  type VideoStageLayer,
  type VideoStudioContributor,
} from '@/lib/videoStudioTypes';

let blurScratchCanvas: HTMLCanvasElement | null = null;

export interface ActiveCommitOverlayInfo {
  date?: string;
  shortSha?: string;
  authorName?: string;
  message?: string;
  actionTotals?: { added: number; modified: number; removed: number };
}

export interface StageHudLabels {
  dateCommit?: string;
  topContributors?: string;
  topTechStack?: string;
  liveStage?: string;
  timelineReplay?: string;
  topCountPrefix?: string;
}

export interface StageCompositeContext {
  surfaceMode?: 'dark' | 'light';
  activeCommit?: ActiveCommitOverlayInfo | null;
  contributors?: VideoStudioContributor[];
  techStack?: TechStackEntry[];
  logoImages?: Record<string, HTMLImageElement>;
  locale?: string;
  timeFormat?: 'auto' | '12h' | '24h';
  hudLabels?: StageHudLabels;
}

/**
 * Formats an ISO commit date (with time when present) using the active locale
 * and 12h/24h time format preference. Date-only strings omit time so midnight
 * UTC is never fabricated as a commit timestamp.
 */
export function formatCommitDateTime(
  isoDate: string | undefined,
  locale?: string,
  timeFormat: 'auto' | '12h' | '24h' = 'auto',
): string {
  if (!isoDate) return '';
  const trimmed = isoDate.trim();
  if (!trimmed) return '';
  const parsed = new Date(trimmed);
  if (Number.isNaN(parsed.getTime())) return trimmed.slice(0, 10);

  const isDateOnly = /^\d{4}-\d{2}-\d{2}$/.test(trimmed);
  const options: Intl.DateTimeFormatOptions = isDateOnly
    ? { year: 'numeric', month: '2-digit', day: '2-digit' }
    : {
        year: 'numeric',
        month: '2-digit',
        day: '2-digit',
        hour: '2-digit',
        minute: '2-digit',
        ...(timeFormat === '12h' ? { hour12: true } : timeFormat === '24h' ? { hour12: false } : {}),
      };

  try {
    return new Intl.DateTimeFormat(locale || undefined, options).format(parsed);
  } catch {
    return trimmed.slice(0, 10);
  }
}

export interface AuthorLeaderboardItem {
  name: string;
  count: number;
}

export interface VideoOverlayRenderOptions {
  isIntroActive?: boolean;
  showTitleCard?: boolean;
  projectTitle?: string;
  projectSubtitle?: string;
  customLogoImg?: HTMLImageElement | null;
  commitsCount?: number;
  dateRange?: string;

  showDate?: boolean;
  activeCommit?: ActiveCommitOverlayInfo | null;

  showAuthors?: boolean;
  topAuthors?: AuthorLeaderboardItem[];

  showWatermark?: boolean;
}

/**
 * Draws a rounded rectangle path on a 2D canvas context.
 */
export function drawRoundedRect(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  width: number,
  height: number,
  radius: number,
) {
  const r = Math.min(radius, width / 2, height / 2);
  ctx.beginPath();
  if (typeof ctx.roundRect === 'function') {
    ctx.roundRect(x, y, width, height, r);
  } else {
    ctx.moveTo(x + r, y);
    ctx.lineTo(x + width - r, y);
    ctx.quadraticCurveTo(x + width, y, x + width, y + r);
    ctx.lineTo(x + width, y + height - r);
    ctx.quadraticCurveTo(x + width, y + height, x + width - r, y + height);
    ctx.lineTo(x + r, y + height);
    ctx.quadraticCurveTo(x, y + height, x, y + height - r);
    ctx.lineTo(x, y + r);
    ctx.quadraticCurveTo(x, y, x + r, y);
    ctx.closePath();
  }
}

/**
 * Draws the cinematic opening title card on the composite canvas.
 */
export function drawIntroTitleCard(
  ctx: CanvasRenderingContext2D,
  width: number,
  height: number,
  options: VideoOverlayRenderOptions,
) {
  const scale = Math.max(0.65, height / 1080);
  const cardWidth = Math.min(width * 0.85, 700 * scale);
  const cardHeight = 220 * scale;
  const x = (width - cardWidth) / 2;
  const y = (height - cardHeight) / 2;

  ctx.save();

  // Dark glass backdrop
  drawRoundedRect(ctx, x, y, cardWidth, cardHeight, 18 * scale);
  ctx.fillStyle = 'rgba(10, 14, 26, 0.88)';
  ctx.fill();
  ctx.strokeStyle = 'rgba(255, 255, 255, 0.14)';
  ctx.lineWidth = 1.5 * scale;
  ctx.stroke();

  let textStartX = x + 36 * scale;
  const textCenterY = y + cardHeight / 2;

  // Custom Logo if present
  if (options.customLogoImg && options.customLogoImg.complete && options.customLogoImg.naturalWidth > 0) {
    const logoSize = 72 * scale;
    const logoX = x + 32 * scale;
    const logoY = textCenterY - logoSize / 2;

    drawRoundedRect(
      ctx,
      logoX - 6 * scale,
      logoY - 6 * scale,
      logoSize + 12 * scale,
      logoSize + 12 * scale,
      12 * scale,
    );
    ctx.fillStyle = 'rgba(255, 255, 255, 0.08)';
    ctx.fill();

    ctx.drawImage(options.customLogoImg, logoX, logoY, logoSize, logoSize);
    textStartX = logoX + logoSize + 28 * scale;
  }

  // Project Title
  const title = options.projectTitle || 'StarBloom';
  ctx.font = `bold ${Math.round(28 * scale)}px -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif`;
  ctx.fillStyle = '#FFFFFF';
  ctx.fillText(title, textStartX, textCenterY - 24 * scale);

  // Subtitle
  const subtitle = options.projectSubtitle || 'Living 3D Universe • Codebase Evolution';
  ctx.font = `${Math.round(15 * scale)}px -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif`;
  ctx.fillStyle = '#CBD5E1';
  ctx.fillText(subtitle, textStartX, textCenterY + 4 * scale);

  // Stats / Date range
  const stats: string[] = [];
  if (options.commitsCount !== undefined && options.commitsCount > 0) {
    stats.push(`${options.commitsCount} commits`);
  }
  if (options.dateRange) {
    stats.push(options.dateRange);
  }
  if (stats.length > 0) {
    ctx.font = `${Math.round(12.5 * scale)}px monospace`;
    ctx.fillStyle = '#94A3B8';
    ctx.fillText(stats.join(' • '), textStartX, textCenterY + 32 * scale);
  }

  ctx.restore();
}

/**
 * Draws the persistent custom company or project logo in the corner.
 */
export function drawPersistentLogo(
  ctx: CanvasRenderingContext2D,
  width: number,
  height: number,
  logoImg?: HTMLImageElement | null,
) {
  if (!logoImg || !logoImg.complete || logoImg.naturalWidth <= 0) return;

  const scale = Math.max(0.65, height / 1080);
  const logoSize = Math.round(52 * scale);
  const margin = Math.round(28 * scale);
  const x = width - margin - logoSize;
  const y = margin;

  ctx.save();
  // Glass backing
  drawRoundedRect(ctx, x - 6 * scale, y - 6 * scale, logoSize + 12 * scale, logoSize + 12 * scale, 12 * scale);
  ctx.fillStyle = 'rgba(15, 23, 42, 0.75)';
  ctx.fill();
  ctx.strokeStyle = 'rgba(255, 255, 255, 0.12)';
  ctx.lineWidth = 1 * scale;
  ctx.stroke();

  ctx.drawImage(logoImg, x, y, logoSize, logoSize);
  ctx.restore();
}

/**
 * Draws the active commit date and author stamp pill at top-center.
 */
export function drawDateStamp(
  ctx: CanvasRenderingContext2D,
  width: number,
  height: number,
  activeCommit?: ActiveCommitOverlayInfo | null,
) {
  if (!activeCommit || (!activeCommit.date && !activeCommit.shortSha)) return;

  const scale = Math.max(0.65, height / 1080);
  const parts: string[] = [];
  if (activeCommit.date) parts.push(activeCommit.date.slice(0, 10));
  if (activeCommit.shortSha) parts.push(activeCommit.shortSha);
  if (activeCommit.authorName) parts.push(activeCommit.authorName);

  const text = parts.join('  •  ');
  ctx.save();
  ctx.font = `600 ${Math.round(13 * scale)}px monospace`;
  const textWidth = ctx.measureText(text).width;
  const pillWidth = textWidth + 48 * scale;
  const pillHeight = 34 * scale;
  const x = (width - pillWidth) / 2;
  const y = 28 * scale;

  // Background pill
  drawRoundedRect(ctx, x, y, pillWidth, pillHeight, pillHeight / 2);
  ctx.fillStyle = 'rgba(0, 0, 0, 0.72)';
  ctx.fill();
  ctx.strokeStyle = 'rgba(255, 255, 255, 0.16)';
  ctx.lineWidth = 1 * scale;
  ctx.stroke();

  // Green pulsing dot
  ctx.beginPath();
  ctx.arc(x + 18 * scale, y + pillHeight / 2, 4 * scale, 0, Math.PI * 2);
  ctx.fillStyle = '#34d399';
  ctx.fill();

  // Text
  ctx.fillStyle = '#F8FAFC';
  ctx.fillText(text, x + 30 * scale, y + pillHeight / 2 + 4.5 * scale);
  ctx.restore();
}

/**
 * Draws the author contributors leaderboard card at bottom-right.
 */
export function drawAuthorLeaderboard(
  ctx: CanvasRenderingContext2D,
  width: number,
  height: number,
  topAuthors?: AuthorLeaderboardItem[],
) {
  if (!topAuthors || topAuthors.length === 0) return;

  const scale = Math.max(0.65, height / 1080);
  const authors = topAuthors.slice(0, 3);
  const cardWidth = Math.min(width * 0.35, 240 * scale);
  const rowHeight = 20 * scale;
  const cardHeight = (42 + authors.length * rowHeight) * scale;
  const margin = 24 * scale;
  const x = width - margin - cardWidth;
  const y = height - margin - cardHeight;

  ctx.save();
  drawRoundedRect(ctx, x, y, cardWidth, cardHeight, 14 * scale);
  ctx.fillStyle = 'rgba(10, 14, 26, 0.78)';
  ctx.fill();
  ctx.strokeStyle = 'rgba(255, 255, 255, 0.1)';
  ctx.lineWidth = 1 * scale;
  ctx.stroke();

  // Header
  ctx.font = `bold ${Math.round(10.5 * scale)}px monospace`;
  ctx.fillStyle = '#94A3B8';
  ctx.fillText('TOP CONTRIBUTORS', x + 16 * scale, y + 22 * scale);

  // Author rows
  authors.forEach((author, i) => {
    const rowY = y + (42 + i * rowHeight) * scale;
    ctx.font = `${Math.round(12 * scale)}px -apple-system, BlinkMacSystemFont, "Segoe UI", sans-serif`;
    ctx.fillStyle = '#E2E8F0';

    // Truncate author name if too long
    const maxNameWidth = cardWidth - 64 * scale;
    let displayName = author.name;
    if (ctx.measureText(displayName).width > maxNameWidth) {
      while (displayName.length > 3 && ctx.measureText(displayName + '...').width > maxNameWidth) {
        displayName = displayName.slice(0, -1);
      }
      displayName += '...';
    }

    ctx.fillText(displayName, x + 16 * scale, rowY);

    // Count badge
    ctx.font = `bold ${Math.round(11 * scale)}px monospace`;
    ctx.fillStyle = '#F472B6';
    const countText = String(author.count);
    const countWidth = ctx.measureText(countText).width;
    ctx.fillText(countText, x + cardWidth - 16 * scale - countWidth, rowY);
  });

  ctx.restore();
}

/**
 * Composites a full video frame onto the target 2D context by drawing
 * the WebGL canvas first and layering title cards, logos, and overlays.
 */
export function compositeVideoFrame(
  ctx: CanvasRenderingContext2D,
  webglCanvas: HTMLCanvasElement,
  options: VideoOverlayRenderOptions,
) {
  const width = ctx.canvas.width;
  const height = ctx.canvas.height;

  // 1. Draw the underlying 3D WebGL scene
  const srcW = webglCanvas.width;
  const srcH = webglCanvas.height;
  if (srcW > 0 && srcH > 0) {
    const srcAspect = srcW / srcH;
    const dstAspect = width / Math.max(1, height);
    if (Math.abs(srcAspect - dstAspect) < 0.015) {
      ctx.drawImage(webglCanvas, 0, 0, width, height);
    } else if (srcAspect > dstAspect) {
      const cropW = srcH * dstAspect;
      const sx = (srcW - cropW) / 2;
      ctx.drawImage(webglCanvas, sx, 0, cropW, srcH, 0, 0, width, height);
    } else {
      const cropH = srcW / dstAspect;
      const sy = (srcH - cropH) / 2;
      ctx.drawImage(webglCanvas, 0, sy, srcW, cropH, 0, 0, width, height);
    }
  } else {
    ctx.drawImage(webglCanvas, 0, 0, width, height);
  }

  // 2. Draw overlays
  if (options.isIntroActive && options.showTitleCard !== false) {
    drawIntroTitleCard(ctx, width, height, options);
  } else {
    if (options.customLogoImg) {
      drawPersistentLogo(ctx, width, height, options.customLogoImg);
    }
    if (options.showDate && options.activeCommit) {
      drawDateStamp(ctx, width, height, options.activeCommit);
    }
    if (options.showAuthors && options.topAuthors && options.topAuthors.length > 0) {
      drawAuthorLeaderboard(ctx, width, height, options.topAuthors);
    }
  }
}

function wrapTextLines(ctx: CanvasRenderingContext2D, text: string, maxWidth: number): string[] {
  const paragraphs = text.split('\n');
  const lines: string[] = [];
  for (const para of paragraphs) {
    const words = para.split(/\s+/).filter(Boolean);
    if (words.length === 0) {
      lines.push('');
      continue;
    }
    let current = words[0] ?? '';
    for (let i = 1; i < words.length; i += 1) {
      const candidate = `${current} ${words[i]}`;
      if (ctx.measureText(candidate).width <= maxWidth) {
        current = candidate;
      } else {
        lines.push(current);
        current = words[i] ?? '';
      }
    }
    lines.push(current);
  }
  return lines;
}

function drawTextLayer(
  ctx: CanvasRenderingContext2D,
  layer: TextStageLayer,
  x: number,
  y: number,
  w: number,
  scaleFactor: number,
) {
  const baseFontSize = Number.isFinite(layer.fontSize) && layer.fontSize > 0 ? layer.fontSize : 22;
  const fontSize = Math.max(10, Math.round(baseFontSize * scaleFactor));
  const weight = layer.bold ? '700' : '400';
  const style = layer.italic ? 'italic' : 'normal';
  ctx.font = `${style} ${weight} ${fontSize}px ${layer.fontFamily || 'Inter, sans-serif'}`;
  ctx.fillStyle = layer.color || '#f8fafc';
  ctx.textBaseline = 'top';

  const align = layer.textAlign === 'justify' ? 'left' : layer.textAlign;
  ctx.textAlign = align;

  const anchorX = align === 'center' ? x + w / 2 : align === 'right' ? x + w : x;
  const lineHeight = Math.round(fontSize * 1.28);
  const lines = wrapTextLines(ctx, layer.text, Math.max(20, w));

  lines.forEach((line, idx) => {
    const lineY = y + idx * lineHeight;
    ctx.fillText(line, anchorX, lineY);
    if (layer.underline && line.length > 0) {
      const lw = ctx.measureText(line).width;
      const ux = align === 'center' ? anchorX - lw / 2 : align === 'right' ? anchorX - lw : anchorX;
      ctx.fillRect(
        ux,
        lineY + fontSize + Math.max(1, Math.round(scaleFactor)),
        lw,
        Math.max(1, Math.round(scaleFactor)),
      );
    }
  });
}

function drawBoxlessLogoLayer(
  ctx: CanvasRenderingContext2D,
  layer: LogoStageLayer,
  x: number,
  y: number,
  w: number,
  h: number,
  context: StageCompositeContext,
) {
  const img = context.logoImages?.[layer.id];
  if (img && img.complete && img.naturalWidth > 0 && img.naturalHeight > 0) {
    const ratio = Math.min(w / img.naturalWidth, h / img.naturalHeight);
    const drawW = img.naturalWidth * ratio;
    const drawH = img.naturalHeight * ratio;
    const drawX = x + (w - drawW) / 2;
    const drawY = y + (h - drawH) / 2;
    ctx.drawImage(img, drawX, drawY, drawW, drawH);
    return;
  }

  // Vector StarBloom mark + wordmark scaled cleanly inside box (no card wrapper)
  const markR = Math.min(h * 0.34, w * 0.16);
  const cx = x + markR * 1.35;
  const cy = y + h / 2;

  ctx.save();
  ctx.strokeStyle = layer.color || '#ec4899';
  ctx.lineWidth = Math.max(1.5, markR * 0.14);
  for (const angleDeg of [28, -28, 90]) {
    ctx.save();
    ctx.translate(cx, cy);
    ctx.rotate((angleDeg * Math.PI) / 180);
    ctx.beginPath();
    ctx.ellipse(0, 0, markR, markR * 0.4, 0, 0, Math.PI * 2);
    ctx.stroke();
    ctx.restore();
  }
  ctx.fillStyle = layer.color || '#ec4899';
  ctx.beginPath();
  ctx.arc(cx, cy, Math.max(2, markR * 0.22), 0, Math.PI * 2);
  ctx.fill();

  const label = layer.label || 'StarBloom';
  let textSize = Math.max(12, Math.round(h * 0.52));
  ctx.font = `700 ${textSize}px -apple-system, BlinkMacSystemFont, Inter, sans-serif`;
  const availTextW = Math.max(20, x + w - (cx + markR * 1.45));
  const measuredW = ctx.measureText(label).width;
  if (measuredW > availTextW && measuredW > 0) {
    textSize = Math.max(8, Math.floor(textSize * (availTextW / measuredW)));
    ctx.font = `700 ${textSize}px -apple-system, BlinkMacSystemFont, Inter, sans-serif`;
  }
  ctx.fillStyle = context.surfaceMode === 'light' ? '#0f172a' : '#f8fafc';
  ctx.textAlign = 'left';
  ctx.textBaseline = 'middle';
  ctx.fillText(label, cx + markR * 1.45, cy);
  ctx.restore();
}

/**
 * Fits single-line canvas text within `maxWidth`, truncating with a trailing ellipsis (`…`).
 */
export function fitTextWithEllipsis(ctx: CanvasRenderingContext2D, text: string, maxWidth: number): string {
  if (maxWidth <= 0) return '';
  if (ctx.measureText(text).width <= maxWidth) return text;
  if (ctx.measureText('…').width > maxWidth) return '';

  let trimmed = text;
  while (trimmed.length > 0 && ctx.measureText(`${trimmed}…`).width > maxWidth) {
    trimmed = trimmed.slice(0, -1);
  }
  const clean = trimmed.trimEnd();
  return clean.length > 0 ? `${clean}…` : '…';
}

function drawStageHudLayer(
  ctx: CanvasRenderingContext2D,
  layer: HudStageLayer,
  x: number,
  y: number,
  w: number,
  h: number,
  scaleFactor: number,
  context: StageCompositeContext,
) {
  const isLight = context.surfaceMode === 'light';
  const bgAlpha = Math.max(0, Math.min(100, layer.bgOpacity ?? DEFAULT_HUD_BG_OPACITY)) / 100;
  const blurPx = Math.max(0, Math.min(24, layer.bgBlur ?? DEFAULT_HUD_BG_BLUR));
  const borderAlpha =
    bgAlpha > 0 || blurPx > 0 ? Math.max(0.06, Math.min(0.18, bgAlpha * 0.18 + (blurPx > 0 ? 0.08 : 0))) : 0;

  const bg = isLight ? `rgba(255, 255, 255, ${bgAlpha})` : `rgba(10, 14, 26, ${bgAlpha})`;
  const border = isLight ? `rgba(15, 23, 42, ${borderAlpha})` : `rgba(255, 255, 255, ${borderAlpha})`;
  const titleColor = layer.color || '#ec4899';
  const primaryText = isLight ? '#0f172a' : '#f1f5f9';
  const secondaryText = isLight ? '#475569' : '#94a3b8';
  const radius = 10 * scaleFactor;

  ctx.save();

  if (blurPx > 0 && typeof document !== 'undefined' && ctx.canvas) {
    try {
      const scaledBlur = blurPx * scaleFactor;
      const pad = Math.ceil(scaledBlur * 2);
      const canvasW = ctx.canvas.width;
      const canvasH = ctx.canvas.height;
      const sx = Math.max(0, Math.floor(x - pad));
      const sy = Math.max(0, Math.floor(y - pad));
      const sw = Math.min(canvasW - sx, Math.ceil(x + w + pad) - sx);
      const sh = Math.min(canvasH - sy, Math.ceil(y + h + pad) - sy);
      if (sw > 0 && sh > 0) {
        if (!blurScratchCanvas) {
          blurScratchCanvas = document.createElement('canvas');
        }
        if (blurScratchCanvas.width < sw || blurScratchCanvas.height < sh) {
          blurScratchCanvas.width = Math.max(blurScratchCanvas.width, sw);
          blurScratchCanvas.height = Math.max(blurScratchCanvas.height, sh);
        }
        const scratchCtx = blurScratchCanvas.getContext('2d');
        if (scratchCtx) {
          scratchCtx.clearRect(0, 0, sw, sh);
          scratchCtx.drawImage(ctx.canvas, sx, sy, sw, sh, 0, 0, sw, sh);
          ctx.save();
          try {
            drawRoundedRect(ctx, x, y, w, h, radius);
            ctx.clip();
            ctx.filter = `blur(${scaledBlur.toFixed(1)}px)`;
            ctx.drawImage(blurScratchCanvas, 0, 0, sw, sh, sx, sy, sw, sh);
          } finally {
            ctx.restore();
          }
        }
      }
    } catch {
      // Ignore backdrop blur failures in mocked or headless test contexts
    }
  }

  if (bgAlpha > 0) {
    drawRoundedRect(ctx, x, y, w, h, radius);
    ctx.fillStyle = bg;
    ctx.fill();
  }
  if (borderAlpha > 0) {
    drawRoundedRect(ctx, x, y, w, h, radius);
    ctx.strokeStyle = border;
    ctx.lineWidth = Math.max(1, scaleFactor);
    ctx.stroke();
  }

  ctx.beginPath();
  drawRoundedRect(ctx, x, y, w, h, radius);
  ctx.clip();

  const padX = HUD_PAD_X * scaleFactor;
  const padY = HUD_PAD_Y * scaleFactor;

  if (layer.hudType === 'date') {
    const commit = context.activeCommit;
    let shaWidth = 0;
    if (commit?.shortSha) {
      ctx.font = `600 ${Math.round(10.5 * scaleFactor)}px monospace`;
      shaWidth = ctx.measureText(commit.shortSha).width;
      ctx.fillStyle = secondaryText;
      ctx.textBaseline = 'top';
      ctx.textAlign = 'right';
      ctx.fillText(commit.shortSha, x + w - padX, y + padY);
    }

    ctx.font = `700 ${Math.round(10 * scaleFactor)}px monospace`;
    ctx.fillStyle = titleColor;
    ctx.textBaseline = 'top';
    ctx.textAlign = 'left';
    const titleMaxW = w - padX * 2 - shaWidth - 8 * scaleFactor;
    const dateCommitHeading = (context.hudLabels?.dateCommit ?? 'Date & Commit').toLocaleUpperCase(context.locale);
    ctx.fillText(fitTextWithEllipsis(ctx, dateCommitHeading, titleMaxW), x + padX, y + padY);

    ctx.textAlign = 'left';
    ctx.font = `600 ${Math.round(Math.max(11, layer.fontSize) * scaleFactor)}px Inter, sans-serif`;
    ctx.fillStyle = primaryText;
    const msgMaxW = w - padX * 2;
    const rawMsg = commit?.message || commit?.authorName || context.hudLabels?.timelineReplay || 'Timeline Replay';
    ctx.fillText(fitTextWithEllipsis(ctx, rawMsg, msgMaxW), x + padX, y + padY + 18 * scaleFactor);

    ctx.font = `${Math.round(10.5 * scaleFactor)}px monospace`;
    const dateStr = formatCommitDateTime(commit?.date, context.locale, context.timeFormat);
    const sub = [dateStr, commit?.authorName].filter(Boolean).join(' • ') || context.hudLabels?.liveStage || '—';
    const totals = commit?.actionTotals;
    const hasTotals = Boolean(totals && totals.added + totals.modified + totals.removed > 0);
    let actionsReservedW = 0;
    if (hasTotals && totals) {
      const parts = [
        { text: `+${totals.added}`, color: isLight ? '#059669' : '#34d399' },
        { text: `~${totals.modified}`, color: isLight ? '#d97706' : '#fbbf24' },
        { text: `−${totals.removed}`, color: isLight ? '#e11d48' : '#fb7185' },
      ];
      ctx.font = `600 ${Math.round(10 * scaleFactor)}px monospace`;
      ctx.textAlign = 'right';
      const gap = 6 * scaleFactor;
      let cursorX = x + w - padX;
      for (let i = parts.length - 1; i >= 0; i -= 1) {
        const part = parts[i]!;
        ctx.fillStyle = part.color;
        ctx.fillText(part.text, cursorX, y + padY + 38 * scaleFactor);
        cursorX -= ctx.measureText(part.text).width + gap;
      }
      actionsReservedW = x + w - padX - cursorX + 4 * scaleFactor;
      ctx.textAlign = 'left';
      ctx.font = `${Math.round(10.5 * scaleFactor)}px monospace`;
    }
    ctx.fillStyle = secondaryText;
    const subMaxW = Math.max(0, msgMaxW - actionsReservedW);
    ctx.fillText(fitTextWithEllipsis(ctx, sub, subMaxW), x + padX, y + padY + 38 * scaleFactor);
    ctx.restore();
    return;
  }

  const logicalHeightPx = h / scaleFactor;
  const topCount = computeHudTopCount(logicalHeightPx);
  const heading = (
    layer.hudType === 'contrib'
      ? (context.hudLabels?.topContributors ?? 'Top Contributors')
      : (context.hudLabels?.topTechStack ?? 'Top Tech Stack')
  ).toLocaleUpperCase(context.locale);

  ctx.font = `700 ${Math.round(10 * scaleFactor)}px monospace`;
  ctx.fillStyle = titleColor;
  ctx.textBaseline = 'top';
  ctx.textAlign = 'left';
  ctx.fillText(heading, x + padX, y + padY);

  ctx.font = `500 ${Math.round(10 * scaleFactor)}px monospace`;
  ctx.fillStyle = secondaryText;
  ctx.textAlign = 'right';
  const topPrefix = context.hudLabels?.topCountPrefix ?? 'Top';
  ctx.fillText(`${topPrefix} ${topCount}`, x + w - padX, y + padY);

  const rowHeight = HUD_ROW_HEIGHT * scaleFactor;
  const startY = y + padY + HUD_HEADER_HEIGHT * scaleFactor;

  if (layer.hudType === 'contrib') {
    const rows = (context.contributors ?? []).slice(0, topCount);
    for (let idx = 0; idx < rows.length; idx += 1) {
      const item = rows[idx];
      if (!item) continue;
      const rowY = startY + idx * rowHeight;
      if (rowY + rowHeight * 0.5 > y + h - padY * 0.25) break;
      const countText = String(item.count);
      ctx.textAlign = 'right';
      ctx.font = `600 ${Math.round(10.5 * scaleFactor)}px monospace`;
      const countWidth = ctx.measureText(countText).width;
      ctx.fillStyle = titleColor;
      ctx.fillText(countText, x + w - padX, rowY);

      ctx.textAlign = 'left';
      ctx.font = `500 ${Math.round(Math.max(10.5, layer.fontSize * 0.92) * scaleFactor)}px Inter, sans-serif`;
      ctx.fillStyle = primaryText;
      const nameMaxW = w - padX * 2 - countWidth - 8 * scaleFactor;
      ctx.fillText(fitTextWithEllipsis(ctx, item.name, nameMaxW), x + padX, rowY);
    }
  } else {
    const rows = (context.techStack ?? []).slice(0, topCount);
    for (let idx = 0; idx < rows.length; idx += 1) {
      const item = rows[idx];
      if (!item) continue;
      const rowY = startY + idx * rowHeight;
      if (rowY + rowHeight * 0.5 > y + h - padY * 0.25) break;
      ctx.fillStyle = item.color || titleColor;
      ctx.beginPath();
      ctx.arc(x + padX + 4 * scaleFactor, rowY + 6 * scaleFactor, 3.5 * scaleFactor, 0, Math.PI * 2);
      ctx.fill();

      const pctText = `${item.pct}%`;
      ctx.textAlign = 'right';
      ctx.font = `600 ${Math.round(10.5 * scaleFactor)}px monospace`;
      const pctWidth = ctx.measureText(pctText).width;
      ctx.fillStyle = secondaryText;
      ctx.fillText(pctText, x + w - padX, rowY);

      ctx.textAlign = 'left';
      ctx.font = `500 ${Math.round(Math.max(10.5, layer.fontSize * 0.92) * scaleFactor)}px Inter, sans-serif`;
      ctx.fillStyle = primaryText;
      const nameMaxW = w - padX * 2 - 14 * scaleFactor - pctWidth - 8 * scaleFactor;
      ctx.fillText(fitTextWithEllipsis(ctx, item.name, nameMaxW), x + padX + 14 * scaleFactor, rowY);
    }
  }

  ctx.restore();
}

/**
 * Composites WYSIWYG stage layers onto the export canvas using normalized bounds (`0..100%`).
 */
export function compositeStageLayers(
  ctx: CanvasRenderingContext2D,
  webglCanvas: HTMLCanvasElement,
  layers: VideoStageLayer[],
  context: StageCompositeContext = {},
) {
  const width = ctx.canvas.width;
  const height = ctx.canvas.height;
  const scaleFactor = Math.max(0.65, height / 720);

  const srcW = webglCanvas.width;
  const srcH = webglCanvas.height;
  if (srcW > 0 && srcH > 0) {
    const srcAspect = srcW / srcH;
    const dstAspect = width / Math.max(1, height);
    if (Math.abs(srcAspect - dstAspect) < 0.015) {
      ctx.drawImage(webglCanvas, 0, 0, width, height);
    } else if (srcAspect > dstAspect) {
      const cropW = srcH * dstAspect;
      const sx = (srcW - cropW) / 2;
      ctx.drawImage(webglCanvas, sx, 0, cropW, srcH, 0, 0, width, height);
    } else {
      const cropH = srcW / dstAspect;
      const sy = (srcH - cropH) / 2;
      ctx.drawImage(webglCanvas, 0, sy, srcW, cropH, 0, 0, width, height);
    }
  } else {
    ctx.drawImage(webglCanvas, 0, 0, width, height);
  }

  for (const layer of layers) {
    if (!layer.visible) continue;
    const clamped = clampStageRect(layer, 4, 4);
    const px = (clamped.x / 100) * width;
    const py = (clamped.y / 100) * height;
    const pw = (clamped.width / 100) * width;
    const ph = (clamped.height / 100) * height;

    ctx.save();
    const safeOpacity = Number.isFinite(layer.opacity) ? layer.opacity : 100;
    ctx.globalAlpha = Math.max(0.05, Math.min(1, safeOpacity / 100));

    if (layer.kind === 'text') {
      drawTextLayer(ctx, layer, px, py, pw, scaleFactor);
    } else if (layer.kind === 'logo') {
      drawBoxlessLogoLayer(ctx, layer, px, py, pw, ph, context);
    } else {
      drawStageHudLayer(ctx, layer, px, py, pw, ph, scaleFactor, context);
    }

    ctx.restore();
  }
}
