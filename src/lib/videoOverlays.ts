export interface ActiveCommitOverlayInfo {
  date?: string;
  shortSha?: string;
  authorName?: string;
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
  const title = options.projectTitle || 'Node Grove';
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
  ctx.drawImage(webglCanvas, 0, 0, width, height);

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
