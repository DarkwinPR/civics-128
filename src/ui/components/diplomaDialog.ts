import { appUrl } from '../../config';
import { locale, t } from '../../i18n';
import { closeDialogSmoothly, enhanceModalDialog } from '../../services/dialogHelper';
import { escapeHtml } from '../dom';
import { lineIcon } from '../icons';
import { mascotSvg } from '../mascot';

export interface DiplomaInfo {
  questions: number;
  units: number;
  version: string;
  completedAt: string;
}

const NAME_KEY = 'civics128:diplomaName:v1';
const W = 1080;
const H = 1350;

function savedName(): string {
  try {
    return localStorage.getItem(NAME_KEY) ?? '';
  } catch {
    return '';
  }
}

function saveName(name: string): void {
  try {
    localStorage.setItem(NAME_KEY, name);
  } catch {
    /* private mode: keep it for this session only */
  }
}

function wrap(ctx: CanvasRenderingContext2D, text: string, maxWidth: number): string[] {
  const lines: string[] = [];
  let line = '';
  for (const word of text.split(/\s+/)) {
    const next = line ? `${line} ${word}` : word;
    if (ctx.measureText(next).width > maxWidth && line) {
      lines.push(line);
      line = word;
    } else line = next;
  }
  if (line) lines.push(line);
  return lines;
}

function loadSvg(svg: string): Promise<HTMLImageElement | null> {
  const withNs = svg.includes('xmlns=') ? svg : svg.replace('<svg', '<svg xmlns="http://www.w3.org/2000/svg"');
  return new Promise((resolve) => {
    const img = new Image();
    img.onload = () => resolve(img);
    img.onerror = () => resolve(null);
    img.src = `data:image/svg+xml;charset=utf-8,${encodeURIComponent(withNs)}`;
  });
}

/** Draws the diploma and returns a PNG blob (or null where canvas is unavailable). */
export async function drawDiploma(info: DiplomaInfo, name: string): Promise<Blob | null> {
  const canvas = document.createElement('canvas');
  canvas.width = W;
  canvas.height = H;
  const ctx = canvas.getContext('2d');
  if (!ctx) return null;
  const sans = "-apple-system, BlinkMacSystemFont, 'Segoe UI', Inter, Roboto, Arial, sans-serif";
  const serif = "Georgia, 'Times New Roman', serif";
  const navy = '#1c2b4a';
  const muted = '#6e6e73';

  ctx.fillStyle = '#fbfaf7';
  ctx.fillRect(0, 0, W, H);
  ctx.strokeStyle = navy;
  ctx.lineWidth = 4;
  ctx.strokeRect(48, 48, W - 96, H - 96);
  ctx.strokeStyle = '#b08d57';
  ctx.lineWidth = 1.5;
  ctx.strokeRect(64, 64, W - 128, H - 128);

  const eagle = await loadSvg(mascotSvg('flag', 220));
  if (eagle) ctx.drawImage(eagle, W / 2 - 110, 120, 220, 220);

  ctx.textAlign = 'center';
  ctx.textBaseline = 'alphabetic';
  ctx.fillStyle = '#0066cc';
  ctx.font = `600 30px ${sans}`;
  ctx.fillText('CIVICS 128', W / 2, 400);

  ctx.fillStyle = navy;
  ctx.font = `700 76px ${serif}`;
  ctx.fillText(t('diploma.heading'), W / 2, 500);

  ctx.fillStyle = '#b08d57';
  ctx.fillRect(W / 2 - 80, 540, 160, 3);

  let y = 630;
  const clean = name.trim().slice(0, 60);
  if (clean) {
    ctx.fillStyle = muted;
    ctx.font = `500 32px ${sans}`;
    ctx.fillText(t('diploma.awardedTo'), W / 2, y);
    y += 90;
    ctx.fillStyle = '#000';
    ctx.font = `italic 700 64px ${serif}`;
    for (const l of wrap(ctx, clean, W - 260)) {
      ctx.fillText(l, W / 2, y);
      y += 76;
    }
    y += 20;
  }

  ctx.fillStyle = '#1d1d1f';
  ctx.font = `400 36px ${sans}`;
  const body = t('diploma.body', { n: info.questions, version: info.version, units: info.units });
  for (const l of wrap(ctx, body, W - 260)) {
    ctx.fillText(l, W / 2, y);
    y += 52;
  }

  const date = new Date(info.completedAt);
  const dateText = Number.isNaN(date.getTime())
    ? ''
    : t('diploma.date', { date: date.toLocaleDateString(locale(), { day: 'numeric', month: 'long', year: 'numeric' }) });
  ctx.fillStyle = navy;
  ctx.font = `600 32px ${sans}`;
  if (dateText) ctx.fillText(dateText, W / 2, Math.max(y + 50, 1080));

  ctx.fillStyle = muted;
  ctx.font = `400 24px ${sans}`;
  let fy = 1180;
  for (const l of wrap(ctx, t('diploma.disclaimer'), W - 260)) {
    ctx.fillText(l, W / 2, fy);
    fy += 34;
  }
  ctx.fillStyle = '#0066cc';
  ctx.font = `500 24px ${sans}`;
  ctx.fillText(appUrl().replace(/^https?:\/\//, '').replace(/\/$/, ''), W / 2, fy + 10);

  return new Promise((resolve) => canvas.toBlob((b) => resolve(b), 'image/png'));
}

export function openDiplomaDialog(info: DiplomaInfo): void {
  const dialog = document.createElement('dialog');
  dialog.className = 'modal-dialog diploma-dialog';
  dialog.setAttribute('aria-labelledby', 'diploma-title');
  document.body.append(dialog);
  enhanceModalDialog(dialog);

  let url = '';
  let blob: Blob | null = null;
  let token = 0;
  const shareText = t('diploma.shareText', { url: appUrl() });
  const canShareFiles = (b: Blob) => {
    try {
      const file = new File([b], 'diploma-civics-128.png', { type: 'image/png' });
      return Boolean(navigator.canShare?.({ files: [file] }));
    } catch {
      return false;
    }
  };

  dialog.innerHTML = `
    <div class="diploma-head">
      <h2 id="diploma-title">${escapeHtml(t('diploma.title'))}</h2>
      <button type="button" class="close-btn" data-d="close" aria-label="${escapeHtml(t('diploma.close'))}">${lineIcon('close', 18, 2.4)}</button>
    </div>
    <label class="field-label" for="diploma-name">${escapeHtml(t('diploma.nameLabel'))}</label>
    <input id="diploma-name" class="text-input" type="text" maxlength="60" autocomplete="name" placeholder="${escapeHtml(t('diploma.namePlaceholder'))}" value="${escapeHtml(savedName())}" />
    <div class="diploma-preview"><img alt="${escapeHtml(t('diploma.imageAlt'))}" hidden /></div>
    <div class="diploma-actions">
      <button type="button" class="btn btn--primary btn--block" data-d="share" hidden>${lineIcon('share', 18)} ${escapeHtml(t('diploma.share'))}</button>
      <a class="btn btn--secondary btn--block" data-d="download" download="diploma-civics-128.png" href="#">${escapeHtml(t('diploma.download'))}</a>
      <a class="btn btn--secondary btn--block" href="https://wa.me/?text=${encodeURIComponent(shareText)}" target="_blank" rel="noopener noreferrer">${escapeHtml(t('share.whatsapp'))}</a>
    </div>`;

  const img = dialog.querySelector('img')!;
  const input = dialog.querySelector<HTMLInputElement>('#diploma-name')!;
  const shareBtn = dialog.querySelector<HTMLButtonElement>('[data-d="share"]')!;
  const download = dialog.querySelector<HTMLAnchorElement>('[data-d="download"]')!;

  const render = async () => {
    const mine = ++token;
    const next = await drawDiploma(info, input.value);
    if (mine !== token || !next) return;
    if (url) URL.revokeObjectURL(url);
    blob = next;
    url = URL.createObjectURL(next);
    img.src = url;
    img.hidden = false;
    download.href = url;
    shareBtn.hidden = !canShareFiles(next);
  };

  let timer = 0;
  input.addEventListener('input', () => {
    saveName(input.value.trim());
    window.clearTimeout(timer);
    timer = window.setTimeout(() => void render(), 250);
  });

  dialog.addEventListener('click', (event) => {
    const target = event.target as HTMLElement;
    const action = target.closest<HTMLElement>('[data-d]')?.dataset.d;
    if (action === 'close' || target === dialog) void closeDialogSmoothly(dialog);
    if (action === 'share' && blob) {
      const file = new File([blob], 'diploma-civics-128.png', { type: 'image/png' });
      void navigator.share({ files: [file], text: shareText }).catch(() => undefined);
    }
  });
  dialog.addEventListener('close', () => {
    if (url) URL.revokeObjectURL(url);
    dialog.remove();
  });

  dialog.showModal();
  void render();
}
