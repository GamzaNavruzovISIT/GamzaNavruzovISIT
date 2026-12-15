import crypto from 'node:crypto';
import fs from 'node:fs/promises';
import path from 'node:path';
import sharp from 'sharp';
import * as simpleIcons from 'simple-icons';
import subsetFont from 'subset-font';

const ROOT = path.resolve(import.meta.dirname, '..');
const CONFIG_PATH = path.join(ROOT, 'profile', 'config.json');
const DATA_PATH = path.join(ROOT, 'profile', 'data', 'github.json');
const CARDS_DIR = path.join(ROOT, 'profile', 'cards');
const PREVIEW_PATH = path.join(ROOT, 'profile', 'preview.html');
const README_PATH = path.join(ROOT, 'README.md');

const FONT_400_PATH = path.join(
  ROOT,
  'node_modules',
  '@fontsource',
  'jetbrains-mono',
  'files',
  'jetbrains-mono-latin-400-normal.woff2'
);
const FONT_700_PATH = path.join(
  ROOT,
  'node_modules',
  '@fontsource',
  'jetbrains-mono',
  'files',
  'jetbrains-mono-latin-700-normal.woff2'
);

// 5x7 pixel font for the header contribution-graph name
const PIXEL_FONT = {
  A: ['01110', '10001', '10001', '11111', '10001', '10001', '10001'],
  B: ['11110', '10001', '10001', '11110', '10001', '10001', '11110'],
  C: ['01111', '10000', '10000', '10000', '10000', '10000', '01111'],
  D: ['11110', '10001', '10001', '10001', '10001', '10001', '11110'],
  E: ['11111', '10000', '10000', '11110', '10000', '10000', '11111'],
  F: ['11111', '10000', '10000', '11110', '10000', '10000', '10000'],
  G: ['01111', '10000', '10000', '10111', '10001', '10001', '01110'],
  H: ['10001', '10001', '10001', '11111', '10001', '10001', '10001'],
  I: ['01110', '00100', '00100', '00100', '00100', '00100', '01110'],
  J: ['00111', '00010', '00010', '00010', '10010', '10010', '01100'],
  K: ['10001', '10010', '10100', '11000', '10100', '10010', '10001'],
  L: ['10000', '10000', '10000', '10000', '10000', '10000', '11111'],
  M: ['10001', '11011', '10101', '10101', '10001', '10001', '10001'],
  N: ['10001', '11001', '10101', '10011', '10001', '10001', '10001'],
  O: ['01110', '10001', '10001', '10001', '10001', '10001', '01110'],
  P: ['11110', '10001', '10001', '11110', '10000', '10000', '10000'],
  Q: ['01110', '10001', '10001', '10001', '10101', '10010', '01101'],
  R: ['11110', '10001', '10001', '11110', '10100', '10010', '10001'],
  S: ['01111', '10000', '10000', '01110', '00001', '00001', '11110'],
  T: ['11111', '00100', '00100', '00100', '00100', '00100', '00100'],
  U: ['10001', '10001', '10001', '10001', '10001', '10001', '01110'],
  V: ['10001', '10001', '10001', '10001', '10001', '01010', '00100'],
  W: ['10001', '10001', '10001', '10101', '10101', '11011', '10001'],
  X: ['10001', '10001', '01010', '00100', '01010', '10001', '10001'],
  Y: ['10001', '10001', '01010', '00100', '00100', '00100', '00100'],
  Z: ['11111', '00001', '00010', '00100', '01000', '10000', '11111'],
  '0': ['01110', '10001', '10011', '10101', '11001', '10001', '01110'],
  '1': ['00100', '01100', '00100', '00100', '00100', '00100', '01110'],
  '2': ['01110', '10001', '00001', '00110', '01000', '10000', '11111'],
  '3': ['11110', '00001', '00001', '01110', '00001', '00001', '11110'],
  '4': ['10001', '10001', '10001', '11111', '00001', '00001', '00001'],
  '5': ['11111', '10000', '11110', '00001', '00001', '10001', '01110'],
  '6': ['01110', '10000', '10000', '11110', '10001', '10001', '01110'],
  '7': ['11111', '00001', '00010', '00100', '01000', '01000', '01000'],
  '8': ['01110', '10001', '10001', '01110', '10001', '10001', '01110'],
  '9': ['01110', '10001', '10001', '01111', '00001', '00001', '01110'],
  '-': ['00000', '00000', '00000', '11111', '00000', '00000', '00000'],
  '_': ['00000', '00000', '00000', '00000', '00000', '00000', '11111'],
  '.': ['00000', '00000', '00000', '00000', '00000', '01100', '01100'],
  ' ': ['00000', '00000', '00000', '00000', '00000', '00000', '00000']
};

function esc(str) {
  return String(str)
    .replaceAll('&', '&amp;')
    .replaceAll('<', '&lt;')
    .replaceAll('>', '&gt;')
    .replaceAll('"', '&quot;')
    .replaceAll("'", '&#39;');
}

function shortHash(text) {
  return crypto.createHash('sha1').update(text).digest('hex').slice(0, 7);
}

function seededRand(seed) {
  let x = (seed >>> 0) || 1;
  return () => {
    x ^= x << 13;
    x ^= x >>> 17;
    x ^= x << 5;
    return (x >>> 0) / 4294967296;
  };
}

function wrapLines(text, maxChars, maxLines = 2) {
  const words = text.trim().split(/\s+/);
  const lines = [];
  let current = '';

  for (const word of words) {
    const candidate = current ? `${current} ${word}` : word;
    if (candidate.length <= maxChars) {
      current = candidate;
    } else {
      if (current) lines.push(current);
      current = word;
      if (lines.length === maxLines - 1) {
        // Fit remainder into final line
        const rest = [current, ...words.slice(words.indexOf(word) + 1)].join(' ');
        current = rest.length > maxChars ? `${rest.slice(0, maxChars - 3).trimEnd()}...` : rest;
        break;
      }
    }
  }
  if (current && lines.length < maxLines) {
    lines.push(current);
  }
  return lines;
}

function buildSampleData() {
  const weeks = [];
  const rand = seededRand(42026);
  const end = new Date('2026-12-15T00:00:00Z');
  const start = new Date(end);
  start.setUTCDate(start.getUTCDate() - 52 * 7 - start.getUTCDay());

  for (let w = 0; w < 53; w++) {
    const week = [];
    for (let d = 0; d < 7; d++) {
      const cur = new Date(start);
      cur.setUTCDate(start.getUTCDate() + w * 7 + d);
      const date = cur.toISOString().slice(0, 10);
      if (cur > end) {
        week.push({ date, count: 0 });
        continue;
      }
      // Realistic activity pattern with a clear sample longest streak around weeks 30-31
      let count = 0;
      if (w >= 28 && w <= 29 && (w === 28 ? d >= 3 : d <= 5)) {
        count = 2 + Math.floor(rand() * 5);
      } else if (rand() < 0.24) {
        count = 1 + Math.floor(rand() * 4);
      }
      week.push({ date, count });
    }
    weeks.push(week);
  }

  return {
    isSample: true,
    stats: {
      commits: 64,
      prs: 6,
      issues: 3,
      stars: 4,
      repos: 10,
      followers: 1
    },
    languages: [
      { name: 'TypeScript', color: '#3178C6', percent: 36 },
      { name: 'C#', color: '#178600', percent: 26 },
      { name: 'Python', color: '#3572A5', percent: 18 },
      { name: 'Shell', color: '#89E051', percent: 12 },
      { name: 'JavaScript', color: '#F1E05A', percent: 8 }
    ],
    calendar: {
      totalContributions: 128,
      weeks
    },
    streaks: {
      current: 4,
      currentStart: '2026-12-12',
      currentEnd: '2026-12-15',
      longest: 10,
      longestStart: '2026-06-24',
      longestEnd: '2026-07-03'
    }
  };
}

async function loadGithubData() {
  try {
    const raw = await fs.readFile(DATA_PATH, 'utf8');
    const parsed = JSON.parse(raw);
    if (parsed && parsed.stats && parsed.calendar?.weeks?.length) {
      return { ...parsed, isSample: false };
    }
  } catch {
    // Missing or unreadable github.json falls back to sample data.
  }
  return buildSampleData();
}

async function buildPortraitGrid(avatarPath) {
  const img = sharp(avatarPath);
  const meta = await img.metadata();
  const w = meta.width || 460;
  const h = meta.height || 460;

  // Tight crop focused on face/cap/shoulders
  const cropSize = Math.round(Math.min(w, h) * 0.72);
  const left = Math.max(0, Math.min(w - cropSize, Math.round(w * 0.16)));
  const top = Math.max(0, Math.min(h - cropSize, Math.round(h * 0.14)));

  const raw = await img
    .extract({ left, top, width: cropSize, height: cropSize })
    .resize(40, 40, { fit: 'cover' })
    .grayscale()
    .normalise()
    .raw()
    .toBuffer();

  const grid = [];
  for (let row = 0; row < 40; row++) {
    const line = [];
    for (let col = 0; col < 40; col++) {
      // Elliptical head+shoulders mask so outdoor background renders as clean empty squares
      const nx = (col - 19.5) / (row > 29 ? 19.0 : 14.5);
      const ny = (row - 21.0) / 18.0;
      const dist = nx * nx + ny * ny;
      const val = raw[row * 40 + col];

      if (dist > 1.08) {
        line.push(-1); // empty square
      } else {
        // Soft edge fade near boundary
        const edgeFactor = dist > 0.85 ? (1.08 - dist) / 0.23 : 1;
        const norm = Math.max(0, Math.min(1, (val / 255) * (0.4 + 0.6 * edgeFactor)));
        // Quantize to 0..6
        const level = Math.min(6, Math.floor(norm * 6.999));
        line.push(level);
      }
    }
    grid.push(line);
  }
  return grid;
}

function getIconSvgContent(iconKey, size, fill) {
  if (iconKey === 'csharp') {
    // Clean geometric C# badge icon (simple-icons doesn't ship siCsharp)
    return `
      <g transform="translate(0,0)" fill="none" stroke="${fill}" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round">
        <path d="M12 2.5L20.2 7.25v9.5L12 21.5l-8.2-4.75v-9.5L12 2.5z" />
        <path d="M10.5 9.2a3.3 3.3 0 1 0 0 5.6" />
        <path d="M14.2 10.5v3M16.6 10.5v3M13.3 11.4h4.2M13.3 12.8h4.2" stroke-width="1.4" />
      </g>
    `;
  }
  if (iconKey === 'globe') {
    return `
      <g fill="none" stroke="${fill}" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round">
        <circle cx="12" cy="12" r="9.5" />
        <ellipse cx="12" cy="12" rx="4.2" ry="9.5" />
        <path d="M2.8 9.2h18.4M2.8 14.8h18.4" />
      </g>
    `;
  }
  const icon = simpleIcons[iconKey];
  if (!icon) {
    return `<rect x="4" y="4" width="16" height="16" rx="3" fill="none" stroke="${fill}" stroke-width="1.8" />`;
  }
  return `<path d="${icon.path}" fill="${fill}" />`;
}

function collectCharsFromSvg(body) {
  // Extract visible text content from <text ...>...</text> (ignoring tags)
  const stripped = body.replace(/<style[\s\S]*?<\/style>/g, '');
  const matches = [...stripped.matchAll(/<text\b[^>]*>([\s\S]*?)<\/text>/g)];
  const chars = new Set([' ', '0', '1', '2', '3', '4', '5', '6', '7', '8', '9']);
  for (const m of matches) {
    const plain = m[1]
      .replace(/<[^>]+>/g, '')
      .replaceAll('&amp;', '&')
      .replaceAll('&lt;', '<')
      .replaceAll('&gt;', '>')
      .replaceAll('&quot;', '"')
      .replaceAll('&#39;', "'");
    for (const ch of plain) {
      chars.add(ch);
    }
  }
  return [...chars].join('');
}

async function wrapSvg({ width, height, title, palette, extraCss, body, font400, font700 }) {
  const chars = collectCharsFromSvg(body);
  const [sub400, sub700] = await Promise.all([
    subsetFont(font400, chars, { targetFormat: 'woff2' }),
    subsetFont(font700, chars, { targetFormat: 'woff2' })
  ]);

  const b64_400 = sub400.toString('base64');
  const b64_700 = sub700.toString('base64');

  const cardFill = !palette.bg || palette.bg === 'transparent' ? 'none' : palette.bg;

  return `<svg xmlns="http://www.w3.org/2000/svg" width="${width}" height="${height}" viewBox="0 0 ${width} ${height}" role="img" aria-label="${esc(title)}">
  <title>${esc(title)}</title>
  <style>
    @font-face {
      font-family: 'JBMono';
      font-style: normal;
      font-weight: 400;
      src: url(data:font/woff2;base64,${b64_400}) format('woff2');
    }
    @font-face {
      font-family: 'JBMono';
      font-style: normal;
      font-weight: 700;
      src: url(data:font/woff2;base64,${b64_700}) format('woff2');
    }
    text {
      font-family: 'JBMono', ui-monospace, SFMono-Regular, Menlo, Monaco, Consolas, monospace;
    }
    .sq {
      opacity: 1;
      transform-box: fill-box;
      transform-origin: center;
      animation: sq-cycle 12s cubic-bezier(0.22, 1, 0.36, 1) infinite;
      animation-fill-mode: both;
    }
    @keyframes sq-cycle {
      0% { opacity: 0; transform: scale(0.35); }
      6% { opacity: 1; transform: scale(1); }
      82% { opacity: 1; transform: scale(1); }
      90% { opacity: 0; transform: scale(0.35); }
      100% { opacity: 0; transform: scale(0.35); }
    }
    ${extraCss || ''}
    @media (prefers-reduced-motion: reduce) {
      *, *::before, *::after {
        animation: none !important;
        transition: none !important;
        opacity: 1 !important;
        transform: none !important;
        stroke-dashoffset: 0 !important;
      }
    }
  </style>
  <rect x="1" y="1" width="${width - 2}" height="${height - 2}" rx="16" fill="${cardFill}" stroke="${palette.border}" stroke-width="2" />
  ${body}
</svg>
`;
}

function cardHeaderBar(palette, label, rightText, width, sampleBadge = false) {
  const samplePill = sampleBadge
    ? `
    <g transform="translate(${width - 28 - rightText.length * 8.6 - 114}, 24)">
      <rect x="0" y="0" width="98" height="22" rx="6" fill="${palette.surface}" stroke="${palette.border}" stroke-width="1" />
      <text x="49" y="15" text-anchor="middle" font-size="11" font-weight="400" fill="${palette.secondary}">Sample data</text>
    </g>`
    : '';

  return `
    <rect x="28" y="28" width="12" height="12" rx="3" fill="${palette.accent}" />
    <text x="48" y="39" font-size="15" font-weight="700" fill="${palette.text}">${esc(label)}</text>
    ${samplePill}
    <text x="${width - 28}" y="39" text-anchor="end" font-size="13" font-weight="400" fill="${palette.secondary}">${esc(rightText)}</text>
    <line x1="28" y1="56" x2="${width - 28}" y2="56" stroke="${palette.border}" stroke-width="1.5" />
  `;
}

function renderHeaderCard(config, palette, mode, portraitGrid) {
  const isLight = mode === 'light';
  const rand = seededRand(isLight ? 101 : 202);

  // Left 40x40 portrait grid
  const pX = 46;
  const pY = 46;
  const cell = 7;
  const step = 8.2;
  const portraitRects = [];

  for (let r = 0; r < 40; r++) {
    for (let c = 0; c < 40; c++) {
      const lvl = portraitGrid[r][c];
      const x = (pX + c * step).toFixed(1);
      const y = (pY + r * step).toFixed(1);
      if (lvl < 0) {
        continue;
      }
      // Light mode: dark shadows = darkest accent (index 6), bright = lightest (index 0)
      // Dark mode: bright highlights = brightest accent (index 6), dark = darkest (index 0)
      const shadeIdx = isLight ? 6 - lvl : lvl;
      if (shadeIdx === 0 && rand() < 0.45) {
        continue;
      }
      const fill = palette.portrait[shadeIdx];
      const delay = (((c + r) / 78) * 1.45 + rand() * 0.25).toFixed(2);
      portraitRects.push(
        `<rect class="sq" x="${x}" y="${y}" width="${cell}" height="${cell}" rx="2" fill="${fill}" style="animation-delay:${delay}s" />`
      );
    }
  }

  // Right 5x7 pixel name on contribution grid
  const name = (config.shortName || 'USER').toUpperCase().slice(0, 8);
  const letterW = 5;
  const gapCols = 2;
  const padCols = 2;
  const textCols = name.length * letterW + Math.max(0, name.length - 1) * gapCols;
  const gridCols = textCols + padCols * 2;
  const gridRows = 9;

  const rightX = 420;
  const maxRightW = 804;
  const pitch = Math.min(20, Math.floor(maxRightW / gridCols));
  const sqSize = Math.max(10, pitch - 3);
  const gridStartY = 84;

  // Compute lit pixels
  const litSet = new Set();
  for (let i = 0; i < name.length; i++) {
    const glyph = PIXEL_FONT[name[i]] || PIXEL_FONT[' '];
    const startCol = padCols + i * (letterW + gapCols);
    for (let gy = 0; gy < 7; gy++) {
      for (let gx = 0; gx < 5; gx++) {
        if (glyph[gy][gx] === '1') {
          litSet.add(`${startCol + gx},${1 + gy}`);
        }
      }
    }
  }

  const nameSquares = [];
  for (let r = 0; r < gridRows; r++) {
    for (let c = 0; c < gridCols; c++) {
      const x = rightX + c * pitch;
      const y = gridStartY + r * pitch;
      const isLit = litSet.has(`${c},${r}`);
      const bgLevel = rand() < 0.16 ? 1 : 0;
      const bgFill = palette.squares[bgLevel];
      const baseDelay = ((c / gridCols) * 1.2 + rand() * 0.18).toFixed(2);

      // Ambient contribution square underneath
      nameSquares.push(
        `<rect x="${x}" y="${y}" width="${sqSize}" height="${sqSize}" rx="3" fill="${bgFill}" opacity="${bgLevel === 0 ? '0.65' : '0.85'}" />`
      );

      if (isLit) {
        const litFill = isLight ? palette.squares[3] : palette.squares[4];
        const sweepDelay = (0.35 + (c / gridCols) * 1.35).toFixed(2);
        nameSquares.push(
          `<rect class="name-sq" x="${x}" y="${y}" width="${sqSize}" height="${sqSize}" rx="3" fill="${litFill}" style="animation-delay:${sweepDelay}s" />`
        );
      } else if (rand() < 0.25) {
        const twinkleFill = palette.squares[1];
        nameSquares.push(
          `<rect class="sq" x="${x}" y="${y}" width="${sqSize}" height="${sqSize}" rx="3" fill="${twinkleFill}" style="animation-delay:${baseDelay}s" />`
        );
      }
    }
  }

  const infoY = gridStartY + gridRows * pitch + 52;
  const extraCss = `
    .name-sq {
      opacity: 1;
      transform-box: fill-box;
      transform-origin: center;
      animation: name-cycle 12s cubic-bezier(0.22, 1, 0.36, 1) infinite;
      animation-fill-mode: both;
    }
    @keyframes name-cycle {
      0% { opacity: 0; transform: scale(0.4); }
      7% { opacity: 1; transform: scale(1); }
      32% { opacity: 1; filter: brightness(1); }
      38% { opacity: 1; filter: brightness(1.32); }
      46% { opacity: 1; filter: brightness(1); }
      82% { opacity: 1; transform: scale(1); }
      90% { opacity: 0; transform: scale(0.4); }
      100% { opacity: 0; transform: scale(0.4); }
    }
  `;

  const body = `
    <rect x="34" y="34" width="350" height="350" rx="14" fill="${palette.surface}" stroke="${palette.border}" stroke-width="1.5" />
    ${portraitRects.join('\n    ')}
    <g transform="translate(${rightX}, 38)">
      <rect x="0" y="0" width="12" height="12" rx="3" fill="${palette.accent}" />
      <text x="20" y="11" font-size="13" font-weight="700" fill="${palette.secondary}">~/${esc(config.username)}</text>
    </g>
    ${nameSquares.join('\n    ')}
    <text x="${rightX}" y="${infoY}" font-size="20" font-weight="700" fill="${palette.text}">${esc(config.role)}</text>
    <g transform="translate(${rightX}, ${infoY + 26})">
      <circle cx="6" cy="5" r="4.5" fill="${palette.accent}" />
      <text x="18" y="10" font-size="15" font-weight="400" fill="${palette.secondary}">${esc(config.location)}   |   @${esc(config.username)}</text>
    </g>
  `;

  return { width: 1280, height: 420, title: `${config.shortName} GitHub Profile Header`, extraCss, body };
}

function renderAboutCard(config, palette) {
  const width = 1280;
  const rows = config.about;
  const rowH = 54;
  const startY = 98;
  const height = startY + rows.length * rowH + 22;
  const lineEnd = startY + (rows.length - 1) * rowH;
  const lineLen = Math.max(10, lineEnd - startY);

  const segLen = Math.max(4, rowH - 16);
  const segments = rows.slice(0, -1).map((_, i) => {
    const y1 = startY + i * rowH + 8;
    const y2 = startY + (i + 1) * rowH - 8;
    const delay = (i * 0.2).toFixed(2);
    return `<line class="branch-line" x1="56" y1="${y1}" x2="56" y2="${y2}" stroke="${palette.accent}" stroke-width="3" stroke-linecap="round" style="animation-delay:${delay}s" />`;
  });

  const items = rows.map((item, i) => {
    const y = startY + i * rowH;
    const hash = shortHash(`${item.message}:${item.date}`);
    const delay = (0.2 + i * 0.32).toFixed(2);
    const isHead = i === 0;
    const msgX = isHead ? 286 : 162;

    return `
      <g class="commit-row" style="animation-delay:${delay}s">
        <circle cx="56" cy="${y}" r="7" fill="${isHead ? palette.accent : 'none'}" stroke="${palette.accent}" stroke-width="3" />
        <text x="82" y="${y + 5}" font-size="14" font-weight="700" fill="${palette.accent}">${hash}</text>
        ${
          isHead
            ? `<rect x="156" y="${y - 14}" width="118" height="24" rx="6" fill="${palette.surface}" stroke="${palette.accent}" stroke-width="1.2" />
               <text x="215" y="${y + 3}" text-anchor="middle" font-size="12" font-weight="700" fill="${palette.accent}">HEAD -&gt; main</text>`
            : ''
        }
        <text x="${msgX}" y="${y + 5}" font-size="15" font-weight="400" fill="${palette.text}">${esc(item.message)}</text>
        <text x="${width - 34}" y="${y + 5}" text-anchor="end" font-size="13" font-weight="400" fill="${palette.secondary}">${esc(item.date)}</text>
      </g>
    `;
  });

  const extraCss = `
    .commit-row {
      opacity: 1;
      animation: row-fade 12s cubic-bezier(0.22, 1, 0.36, 1) infinite;
      animation-fill-mode: both;
    }
    @keyframes row-fade {
      0% { opacity: 0; transform: translateX(-10px); }
      7% { opacity: 1; transform: translateX(0); }
      82% { opacity: 1; transform: translateX(0); }
      90% { opacity: 0; transform: translateX(-10px); }
      100% { opacity: 0; transform: translateX(-10px); }
    }
    .branch-line {
      stroke-dasharray: ${segLen};
      stroke-dashoffset: 0;
      animation: draw-line 12s cubic-bezier(0.22, 1, 0.36, 1) infinite;
      animation-fill-mode: both;
    }
    @keyframes draw-line {
      0% { stroke-dashoffset: ${segLen}; opacity: 0.2; }
      10% { stroke-dashoffset: 0; opacity: 1; }
      82% { stroke-dashoffset: 0; opacity: 1; }
      90% { stroke-dashoffset: ${segLen}; opacity: 0; }
      100% { stroke-dashoffset: ${segLen}; opacity: 0; }
    }
  `;

  const body = `
    ${cardHeaderBar(palette, 'about', 'git log --graph --oneline', width)}
    ${segments.join('\n    ')}
    ${items.join('\n    ')}
  `;

  return { width, height, title: 'About git log', extraCss, body };
}

function renderStackCard(config, palette) {
  const width = 1280;
  const tools = config.stack.slice(0, 16);
  const cols = 8;
  const rows = Math.ceil(tools.length / cols);
  const tileW = 140;
  const tileH = 104;
  const gapX = 14;
  const gapY = 14;
  const startX = 28;
  const startY = 78;
  const height = startY + rows * tileH + (rows - 1) * gapY + 28;

  const tiles = tools.map((tool, i) => {
    const col = i % cols;
    const row = Math.floor(i / cols);
    const x = startX + col * (tileW + gapX);
    const y = startY + row * (tileH + gapY);
    const delay = (0.08 + i * 0.08).toFixed(2);
    const iconContent = getIconSvgContent(tool.icon, 32, palette.text);

    return `
      <g transform="translate(${x}, ${y})">
        <g class="flip-tile" style="animation-delay:${delay}s">
          <rect x="0" y="0" width="${tileW}" height="${tileH}" rx="12" fill="${palette.surface}" stroke="${palette.border}" stroke-width="1.5" />
          <g transform="translate(${(tileW - 34) / 2}, 20) scale(1.42)">
            ${iconContent}
          </g>
          <text x="${tileW / 2}" y="86" text-anchor="middle" font-size="13" font-weight="700" fill="${palette.text}">${esc(tool.name)}</text>
        </g>
      </g>
    `;
  });

  const extraCss = `
    .flip-tile {
      opacity: 1;
      transform-box: fill-box;
      transform-origin: center;
      animation: tile-flip 12s cubic-bezier(0.22, 1, 0.36, 1) infinite;
      animation-fill-mode: both;
    }
    @keyframes tile-flip {
      0% { opacity: 0; transform: scaleY(0.15) scaleX(0.9); }
      7% { opacity: 1; transform: scaleY(1) scaleX(1); }
      82% { opacity: 1; transform: scaleY(1) scaleX(1); }
      90% { opacity: 0; transform: scaleY(0.15) scaleX(0.9); }
      100% { opacity: 0; transform: scaleY(0.15) scaleX(0.9); }
    }
  `;

  const body = `
    ${cardHeaderBar(palette, 'stack', `ls ~/stack | wc -l  ${tools.length}`, width)}
    ${tiles.join('\n    ')}
  `;

  return { width, height, title: 'Tech Stack', extraCss, body };
}

function renderStatsCard(data, palette) {
  const width = 630;
  const height = 340;
  const metrics = [
    { label: 'Commits', value: data.stats.commits },
    { label: 'PRs', value: data.stats.prs },
    { label: 'Issues', value: data.stats.issues },
    { label: 'Stars', value: data.stats.stars },
    { label: 'Repos', value: data.stats.repos }
  ];

  const maxBlocks = 9;
  const colW = 104;
  const startX = 48;
  const baseY = 278;
  const blockW = 46;
  const blockH = 14;
  const blockGap = 4;

  const towers = metrics.map((m, colIdx) => {
    const cx = startX + colIdx * colW + colW / 2;
    const rawCount = m.value > 0 ? Math.max(1, Math.round(Math.log10(m.value + 1) * 4.2)) : 1;
    const count = Math.min(maxBlocks, rawCount);
    const blocks = [];

    for (let b = 0; b < count; b++) {
      const y = baseY - (b + 1) * (blockH + blockGap);
      const shadeIdx = Math.min(4, 1 + Math.floor((b / Math.max(1, maxBlocks - 1)) * 3.9));
      const fill = m.value === 0 ? palette.squares[0] : palette.squares[shadeIdx];
      const delay = (0.1 + colIdx * 0.14 + b * 0.06).toFixed(2);
      blocks.push(
        `<rect class="drop-sq" x="${cx - blockW / 2}" y="${y}" width="${blockW}" height="${blockH}" rx="4" fill="${fill}" style="animation-delay:${delay}s" />`
      );
    }

    const topY = baseY - count * (blockH + blockGap) - 12;
    const labelDelay = (0.15 + colIdx * 0.14 + count * 0.06).toFixed(2);

    return `
      ${blocks.join('\n      ')}
      <text class="sq" x="${cx}" y="${topY}" text-anchor="middle" font-size="16" font-weight="700" fill="${palette.text}" style="animation-delay:${labelDelay}s">${m.value}</text>
      <text x="${cx}" y="${baseY + 24}" text-anchor="middle" font-size="13" font-weight="400" fill="${palette.secondary}">${m.label}</text>
    `;
  });

  const extraCss = `
    .drop-sq {
      opacity: 1;
      transform-box: fill-box;
      transform-origin: center;
      animation: drop-in 12s cubic-bezier(0.22, 1, 0.36, 1) infinite;
      animation-fill-mode: both;
    }
    @keyframes drop-in {
      0% { opacity: 0; transform: translateY(-28px) scale(0.8); }
      7% { opacity: 1; transform: translateY(0) scale(1); }
      82% { opacity: 1; transform: translateY(0) scale(1); }
      90% { opacity: 0; transform: translateY(10px) scale(0.85); }
      100% { opacity: 0; transform: translateY(-28px) scale(0.8); }
    }
  `;

  const body = `
    ${cardHeaderBar(palette, 'stats', `${data.stats.followers} followers`, width, data.isSample)}
    ${towers.join('\n    ')}
  `;

  return { width, height, title: 'GitHub Stats', extraCss, body };
}

function renderLanguagesCard(data, palette) {
  const width = 630;
  const height = 340;
  const topLangs = (data.languages || []).slice(0, 5);
  const sumTop = topLangs.reduce((s, l) => s + l.percent, 0);
  const items = [...topLangs];
  if (sumTop < 99.5 && items.length > 0) {
    items.push({ name: 'Other', color: palette.secondary, percent: Number((100 - sumTop).toFixed(1)) });
  }

  // Allocate exact 100 squares proportionally
  const rawCounts = items.map((l) => (l.percent / Math.max(1, items.reduce((s, x) => s + x.percent, 0))) * 100);
  const counts = rawCounts.map((v) => Math.floor(v));
  let remainder = 100 - counts.reduce((s, v) => s + v, 0);
  const order = rawCounts
    .map((v, idx) => ({ idx, frac: v - counts[idx] }))
    .sort((a, b) => b.frac - a.frac);
  for (let i = 0; i < remainder && i < order.length; i++) {
    counts[order[i].idx] += 1;
  }

  // Assign red-family shades for cohesive square look (while preserving language dot colors in legend or unified shades)
  const langShades = [
    palette.squares[4],
    palette.squares[3],
    palette.squares[2],
    palette.squares[1],
    palette.secondary,
    palette.squares[0]
  ];

  const flatColors = [];
  counts.forEach((cnt, idx) => {
    const shade = langShades[idx % langShades.length];
    for (let k = 0; k < cnt; k++) flatColors.push(shade);
  });
  while (flatColors.length < 100) flatColors.push(palette.squares[0]);

  const gridX = 36;
  const gridY = 82;
  const sq = 18;
  const gap = 4;
  const gridSquares = [];

  for (let i = 0; i < 100; i++) {
    const row = Math.floor(i / 10);
    const col = i % 10;
    const x = gridX + col * (sq + gap);
    const y = gridY + row * (sq + gap);
    const delay = (0.04 + i * 0.015).toFixed(2);
    gridSquares.push(
      `<rect class="sq" x="${x}" y="${y}" width="${sq}" height="${sq}" rx="4" fill="${flatColors[i]}" style="animation-delay:${delay}s" />`
    );
  }

  const legendX = 290;
  const legendY = 94;
  const legendRows = items.map((item, idx) => {
    const y = legendY + idx * 36;
    const shade = langShades[idx % langShades.length];
    const delay = (0.25 + idx * 0.12).toFixed(2);
    return `
      <g transform="translate(${legendX}, ${y})">
        <g class="sq" style="animation-delay:${delay}s">
          <rect x="0" y="0" width="14" height="14" rx="4" fill="${shade}" />
          <text x="24" y="12" font-size="14" font-weight="700" fill="${palette.text}">${esc(item.name)}</text>
          <text x="${width - legendX - 34}" y="12" text-anchor="end" font-size="14" font-weight="400" fill="${palette.secondary}">${item.percent}%</text>
        </g>
      </g>
    `;
  });

  const body = `
    ${cardHeaderBar(palette, 'languages', '1 sq = 1%', width, data.isSample)}
    ${gridSquares.join('\n    ')}
    ${legendRows.join('\n    ')}
  `;

  return { width, height, title: 'Languages Breakdown', extraCss: '', body };
}

function renderStreakCard(data, palette) {
  const width = 1280;
  const height = 322;
  const weeks = data.calendar.weeks.slice(-53);
  const streaks = data.streaks;

  const maxCount = Math.max(
    1,
    ...weeks.flatMap((w) => w.map((d) => d.count))
  );

  const gridX = 33;
  const gridY = 78;
  const sq = 18;
  const gap = 5;

  const squares = [];
  for (let w = 0; w < weeks.length; w++) {
    const week = weeks[w];
    for (let d = 0; d < week.length; d++) {
      const day = week[d];
      const x = gridX + w * (sq + gap);
      const y = gridY + d * (sq + gap);
      const inLongest =
        streaks.longestStart &&
        streaks.longestEnd &&
        day.date >= streaks.longestStart &&
        day.date <= streaks.longestEnd;

      let lvl = 0;
      if (day.count > 0) {
        const ratio = day.count / maxCount;
        lvl = ratio > 0.75 ? 4 : ratio > 0.45 ? 3 : ratio > 0.2 ? 2 : 1;
      }

      const baseFill = palette.squares[lvl];
      const baseDelay = ((w / weeks.length) * 0.9).toFixed(2);
      squares.push(
        `<rect class="sq" x="${x}" y="${y}" width="${sq}" height="${sq}" rx="4" fill="${baseFill}" style="animation-delay:${baseDelay}s" />`
      );

      if (inLongest) {
        const streakDelay = (0.95 + (w * 0.025 + d * 0.03)).toFixed(2);
        squares.push(
          `<rect class="streak-sq" x="${x}" y="${y}" width="${sq}" height="${sq}" rx="4" fill="${palette.accent}" stroke="${palette.text}" stroke-width="1" style="animation-delay:${streakDelay}s" />`
        );
      }
    }
  }

  const statY = 268;
  const fmtRange = (a, b) => (a && b ? `${a} .. ${b}` : 'no active streak');
  const fmtDays = (n) => `${n} ${n === 1 ? 'day' : 'days'}`;
  const cards = [
    {
      title: 'Total Contributions',
      value: `${data.calendar.totalContributions}`,
      sub: 'Past 52 weeks'
    },
    {
      title: 'Current Streak',
      value: fmtDays(streaks.current),
      sub: fmtRange(streaks.currentStart, streaks.currentEnd)
    },
    {
      title: 'Longest Streak',
      value: fmtDays(streaks.longest),
      sub: fmtRange(streaks.longestStart, streaks.longestEnd)
    }
  ];

  const boxW = 390;
  const boxGap = 21;
  const boxes = cards.map((c, idx) => {
    const bx = 34 + idx * (boxW + boxGap);
    return `
      <g transform="translate(${bx}, ${statY - 4})">
        <rect x="0" y="-12" width="${boxW}" height="52" rx="10" fill="${palette.surface}" stroke="${palette.border}" stroke-width="1.2" />
        <text x="16" y="10" font-size="12" font-weight="400" fill="${palette.secondary}">${esc(c.title)}</text>
        <text x="16" y="30" font-size="15" font-weight="700" fill="${palette.text}">${esc(c.value)}</text>
        <text x="${boxW - 16}" y="29" text-anchor="end" font-size="11" font-weight="400" fill="${palette.secondary}">${esc(c.sub)}</text>
      </g>
    `;
  });

  const extraCss = `
    .streak-sq {
      opacity: 1;
      transform-box: fill-box;
      transform-origin: center;
      animation: streak-glow 12s cubic-bezier(0.22, 1, 0.36, 1) infinite;
      animation-fill-mode: both;
    }
    @keyframes streak-glow {
      0% { opacity: 0; transform: scale(0.3); }
      8% { opacity: 1; transform: scale(1.12); }
      14% { opacity: 1; transform: scale(1); }
      82% { opacity: 1; transform: scale(1); }
      90% { opacity: 0; transform: scale(0.3); }
      100% { opacity: 0; transform: scale(0.3); }
    }
  `;

  const body = `
    ${cardHeaderBar(palette, 'streak', 'contributions & longest run', width, data.isSample)}
    ${squares.join('\n    ')}
    ${boxes.join('\n    ')}
  `;

  return { width, height, title: 'Contribution Streak', extraCss, body };
}

function renderProjectsHeading(config, palette) {
  const width = 1280;
  const height = 68;
  const body = `
    <rect x="28" y="28" width="12" height="12" rx="3" fill="${palette.accent}" />
    <text x="48" y="39" font-size="15" font-weight="700" fill="${palette.text}">projects</text>
    <text x="${width - 28}" y="39" text-anchor="end" font-size="13" font-weight="400" fill="${palette.secondary}">${config.projects.length} featured repositories</text>
  `;
  return { width, height, title: 'Featured Projects', extraCss: '', body };
}

function renderProjectCard(project, index, palette) {
  const width = 630;
  const height = 205;
  const lines = wrapLines(project.description, 52, 2);

  const squares = Array.from({ length: 4 }, (_, k) => {
    const fill = palette.squares[k + 1];
    const delay = (0.1 + index * 0.14 + k * 0.08).toFixed(2);
    return `<rect class="sq" x="${width - 28 - (4 - k) * 14}" y="28" width="10" height="10" rx="2" fill="${fill}" style="animation-delay:${delay}s" />`;
  });

  // Compute tag pills right-aligned cleanly
  let cursorX = width - 28;
  const tagNodes = [];
  for (let i = project.tags.length - 1; i >= 0; i--) {
    const tag = project.tags[i];
    const pillW = Math.max(46, tag.length * 8 + 20);
    cursorX -= pillW;
    const delay = (0.2 + index * 0.12 + i * 0.06).toFixed(2);
    tagNodes.push(`
      <g transform="translate(${cursorX}, 150)">
        <g class="sq" style="animation-delay:${delay}s">
          <rect x="0" y="0" width="${pillW}" height="24" rx="6" fill="${palette.surface}" stroke="${palette.border}" stroke-width="1.2" />
          <text x="${pillW / 2}" y="16" text-anchor="middle" font-size="11" font-weight="400" fill="${palette.secondary}">${esc(tag)}</text>
        </g>
      </g>
    `);
    cursorX -= 8;
  }

  const body = `
    <g transform="translate(28, 26)">
      <path d="M3 2.5A1.5 1.5 0 0 1 4.5 1h9A1.5 1.5 0 0 1 15 2.5v13a.5.5 0 0 1-.8.4L9 12l-5.2 3.9a.5.5 0 0 1-.8-.4v-13z" fill="none" stroke="${palette.accent}" stroke-width="1.6" />
    </g>
    <text x="54" y="40" font-size="18" font-weight="700" fill="${palette.text}">${esc(project.name)}</text>
    ${squares.join('\n    ')}
    <line x1="28" y1="60" x2="${width - 28}" y2="60" stroke="${palette.border}" stroke-width="1.2" />
    ${lines
      .map(
        (ln, li) =>
          `<text x="28" y="${94 + li * 25}" font-size="14" font-weight="400" fill="${palette.secondary}">${esc(ln)}</text>`
      )
      .join('\n    ')}
    <circle cx="35" cy="162" r="6" fill="${project.languageColor || palette.accent}" />
    <text x="50" y="167" font-size="13" font-weight="700" fill="${palette.text}">${esc(project.language)}</text>
    ${tagNodes.join('\n    ')}
  `;

  return { width, height, title: `${project.name} repository`, extraCss: '', body };
}

function renderLinkCard(link, index, palette) {
  const width = 306;
  const height = 84;
  const delay = (0.1 + index * 0.14).toFixed(2);
  const iconContent = getIconSvgContent(link.icon, 24, palette.accent);

  const body = `
    <g class="sq" style="animation-delay:${delay}s">
      <rect x="18" y="18" width="48" height="48" rx="12" fill="${palette.surface}" stroke="${palette.border}" stroke-width="1.2" />
      <g transform="translate(30, 30)">
        ${iconContent}
      </g>
      <text x="80" y="38" font-size="16" font-weight="700" fill="${palette.text}">${esc(link.name)}</text>
      <text x="80" y="59" font-size="12" font-weight="400" fill="${palette.secondary}">${esc(link.handle)}</text>
    </g>
  `;

  return { width, height, title: `${link.name} link`, extraCss: '', body };
}

function renderFooterCard(config, palette) {
  const width = 1280;
  const height = 104;
  const totalSquares = 26;
  const barX = 330;
  const barY = 42;
  const sq = 18;
  const gap = 6;

  const progress = Array.from({ length: totalSquares }, (_, i) => {
    const x = barX + i * (sq + gap);
    const shadeIdx = i > 20 ? 4 : i > 12 ? 3 : i > 5 ? 2 : 1;
    const delay = (0.1 + i * 0.07).toFixed(2);
    return `
      <rect x="${x}" y="${barY}" width="${sq}" height="${sq}" rx="4" fill="${palette.squares[0]}" />
      <rect class="sq" x="${x}" y="${barY}" width="${sq}" height="${sq}" rx="4" fill="${palette.squares[shadeIdx]}" style="animation-delay:${delay}s" />
    `;
  });

  const body = `
    <rect x="28" y="45" width="12" height="12" rx="3" fill="${palette.accent}" />
    <text x="48" y="56" font-size="15" font-weight="700" fill="${palette.text}">$ git push origin main</text>
    ${progress.join('\n    ')}
    <text class="done-text" x="${width - 28}" y="56" text-anchor="end" font-size="15" font-weight="700" fill="${palette.accent}">Everything up-to-date</text>
  `;

  const extraCss = `
    .done-text {
      opacity: 1;
      animation: done-fade 12s ease-in-out infinite;
      animation-fill-mode: both;
    }
    @keyframes done-fade {
      0%, 14% { opacity: 0; }
      20%, 82% { opacity: 1; }
      90%, 100% { opacity: 0; }
    }
  `;

  return { width, height, title: 'git push origin main footer', extraCss, body };
}

function buildReadme(config) {
  const pic = (name, alt, width = '100%') =>
    `<picture><source media="(prefers-color-scheme: dark)" srcset="profile/cards/${name}-dark.svg"><source media="(prefers-color-scheme: light)" srcset="profile/cards/${name}-light.svg"><img src="profile/cards/${name}-dark.svg" width="${width}" alt="${esc(alt)}" /></picture>`;

  const p = config.projects;
  const projectPair = (a, b) =>
    `<p align="center">\n  <a href="${esc(a.url)}">${pic(`project-${a._idx}`, `${a.name} — ${a.description}`, '49%')}</a>\n  <a href="${esc(b.url)}">${pic(`project-${b._idx}`, `${b.name} — ${b.description}`, '49%')}</a>\n</p>`;

  const linkRow = config.links
    .map(
      (l, i) =>
        `  <a href="${esc(l.url)}">${pic(`link-${i + 1}`, `${l.name}: ${l.handle}`, '23%')}</a>`
    )
    .join('\n');

  p.forEach((item, idx) => {
    item._idx = idx + 1;
  });

  return `<div align="center">
  ${pic('header', `${config.shortName} — ${config.role}`)}
</div>

<div align="center">
  ${pic('about', `About ${config.username} — git log`)}
</div>

<div align="center">
  ${pic('stack', `${config.username} tech stack`)}
</div>

<p align="center">
  ${pic('stats', `${config.username} GitHub statistics`, '49%')}
  ${pic('languages', `${config.username} language breakdown`, '49%')}
</p>

<div align="center">
  ${pic('streak', `${config.username} contribution streak`)}
</div>

<div align="center">
  ${pic('projects-heading', 'Featured projects')}
</div>

${projectPair(p[0], p[1])}

${projectPair(p[2], p[3])}

<p align="center">
${linkRow}
</p>

<div align="center">
  ${pic('footer', 'git push origin main — Everything up-to-date')}
</div>
`;
}

function buildPreviewHtml(config) {
  const renderSection = (mode) => `
    <section class="theme-panel ${mode}">
      <div class="theme-badge">${mode.toUpperCase()} MODE</div>
      <div class="readme-frame">
        <div class="row"><img src="cards/header-${mode}.svg" alt="Header" /></div>
        <div class="row"><img src="cards/about-${mode}.svg" alt="About" /></div>
        <div class="row"><img src="cards/stack-${mode}.svg" alt="Stack" /></div>
        <div class="row pair">
          <img src="cards/stats-${mode}.svg" alt="Stats" />
          <img src="cards/languages-${mode}.svg" alt="Languages" />
        </div>
        <div class="row"><img src="cards/streak-${mode}.svg" alt="Streak" /></div>
        <div class="row"><img src="cards/projects-heading-${mode}.svg" alt="Projects" /></div>
        <div class="row pair">
          <a href="${esc(config.projects[0].url)}"><img src="cards/project-1-${mode}.svg" alt="Project 1" /></a>
          <a href="${esc(config.projects[1].url)}"><img src="cards/project-2-${mode}.svg" alt="Project 2" /></a>
        </div>
        <div class="row pair">
          <a href="${esc(config.projects[2].url)}"><img src="cards/project-3-${mode}.svg" alt="Project 3" /></a>
          <a href="${esc(config.projects[3].url)}"><img src="cards/project-4-${mode}.svg" alt="Project 4" /></a>
        </div>
        <div class="row links">
          ${config.links
            .map(
              (l, i) =>
                `<a href="${esc(l.url)}"><img src="cards/link-${i + 1}-${mode}.svg" alt="${esc(l.name)}" /></a>`
            )
            .join('\n          ')}
        </div>
        <div class="row"><img src="cards/footer-${mode}.svg" alt="Footer" /></div>
      </div>
    </section>
  `;

  return `<!doctype html>
<html lang="en">
<head>
  <meta charset="utf-8" />
  <title>${esc(config.username)} — Profile Cards Preview</title>
  <style>
    * { box-sizing: border-box; }
    body {
      margin: 0;
      font-family: ui-sans-serif, system-ui, sans-serif;
      background: #0d1117;
      color: #e6edf3;
    }
    .grid {
      display: grid;
      grid-template-columns: 1fr;
      gap: 32px;
      padding: 28px;
      max-width: 960px;
      margin: 0 auto;
    }
    .theme-panel {
      padding: 24px;
      border-radius: 16px;
      border: 1px solid #30363d;
    }
    .theme-panel.dark { background: #000000; color: #f0f6fc; }
    .theme-panel.light { background: #ffffff; color: #1f2328; }
    .theme-badge {
      font-size: 12px;
      font-weight: 700;
      letter-spacing: 0.08em;
      margin-bottom: 14px;
      opacity: 0.75;
    }
    .readme-frame {
      width: 100%;
      max-width: 896px;
      margin: 0 auto;
      display: flex;
      flex-direction: column;
      gap: 10px;
    }
    .row img { width: 100%; display: block; height: auto; }
    .row.pair {
      display: grid;
      grid-template-columns: 1fr 1fr;
      gap: 12px;
    }
    .row.links {
      display: grid;
      grid-template-columns: repeat(4, 1fr);
      gap: 12px;
    }
    a { text-decoration: none; }
  </style>
</head>
<body>
  <div class="grid">
    ${renderSection('dark')}
    ${renderSection('light')}
  </div>
</body>
</html>
`;
}

function validateSvg(name, svg) {
  if (!svg.startsWith('<svg ') || !svg.trimEnd().endsWith('</svg>')) {
    throw new Error(`Invalid SVG root in ${name}`);
  }
  if (/<script\b/i.test(svg)) {
    throw new Error(`Disallowed <script> tag found in ${name}`);
  }
  if (/https?:\/\/(?!www\.w3\.org)/i.test(svg)) {
    throw new Error(`External URL found in ${name}`);
  }
}

async function main() {
  const [config, data, font400, font700] = await Promise.all([
    fs.readFile(CONFIG_PATH, 'utf8').then(JSON.parse),
    loadGithubData(),
    fs.readFile(FONT_400_PATH),
    fs.readFile(FONT_700_PATH)
  ]);

  const avatarFullPath = path.resolve(ROOT, config.avatar);
  const portraitGrid = await buildPortraitGrid(avatarFullPath);

  await fs.mkdir(CARDS_DIR, { recursive: true });

  const cardSpecs = [
    ['header', (p, m) => renderHeaderCard(config, p, m, portraitGrid)],
    ['about', (p) => renderAboutCard(config, p)],
    ['stack', (p) => renderStackCard(config, p)],
    ['stats', (p) => renderStatsCard(data, p)],
    ['languages', (p) => renderLanguagesCard(data, p)],
    ['streak', (p) => renderStreakCard(data, p)],
    ['projects-heading', (p) => renderProjectsHeading(config, p)],
    ...config.projects.map((proj, idx) => [
      `project-${idx + 1}`,
      (p) => renderProjectCard(proj, idx, p)
    ]),
    ...config.links.map((lnk, idx) => [`link-${idx + 1}`, (p) => renderLinkCard(lnk, idx, p)]),
    ['footer', (p) => renderFooterCard(config, p)]
  ];

  const generated = [];
  for (const mode of ['light', 'dark']) {
    const palette = config.colors[mode];
    for (const [name, builder] of cardSpecs) {
      const spec = builder(palette, mode);
      const svg = await wrapSvg({ ...spec, palette, font400, font700 });
      const fileName = `${name}-${mode}.svg`;
      validateSvg(fileName, svg);
      await fs.writeFile(path.join(CARDS_DIR, fileName), svg, 'utf8');
      generated.push(fileName);
    }
  }

  await fs.writeFile(README_PATH, buildReadme(config), 'utf8');
  await fs.writeFile(PREVIEW_PATH, buildPreviewHtml(config), 'utf8');

  console.log(
    `Rendered ${generated.length} SVG cards (${data.isSample ? 'sample data' : 'live GitHub data'}) and updated README.md`
  );
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
