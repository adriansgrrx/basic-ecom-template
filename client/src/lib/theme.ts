import type { StoreConfig } from '@shared/types';

function hexToHslTuple(hex: string): string {
  const clean = hex.replace('#', '').trim();
  const full =
    clean.length === 3
      ? clean
          .split('')
          .map((c) => c + c)
          .join('')
      : clean;

  if (full.length !== 6) return '0 0% 0%';

  const r = parseInt(full.slice(0, 2), 16) / 255;
  const g = parseInt(full.slice(2, 4), 16) / 255;
  const b = parseInt(full.slice(4, 6), 16) / 255;

  const max = Math.max(r, g, b);
  const min = Math.min(r, g, b);
  let h = 0;
  let s = 0;
  const l = (max + min) / 2;

  if (max !== min) {
    const d = max - min;
    s = l > 0.5 ? d / (2 - max - min) : d / (max + min);
    switch (max) {
      case r:
        h = (g - b) / d + (g < b ? 6 : 0);
        break;
      case g:
        h = (b - r) / d + 2;
        break;
      case b:
        h = (r - g) / d + 4;
        break;
    }
    h /= 6;
  }

  return `${Math.round(h * 360)} ${Math.round(s * 1000) / 10}% ${Math.round(l * 1000) / 10}%`;
}

export function applyStoreTheme(config: StoreConfig): void {
  const root = document.documentElement;
  const { colors } = config.theme;

  root.style.setProperty('--font-sans', config.theme.fontFamily);
  root.style.setProperty('--background', hexToHslTuple(colors.background));
  root.style.setProperty('--foreground', hexToHslTuple(colors.foreground));
  root.style.setProperty('--card', hexToHslTuple(colors.card));
  root.style.setProperty('--card-foreground', hexToHslTuple(colors.cardForeground));
  root.style.setProperty('--popover', hexToHslTuple(colors.card));
  root.style.setProperty('--popover-foreground', hexToHslTuple(colors.cardForeground));
  root.style.setProperty('--primary', hexToHslTuple(colors.primary));
  root.style.setProperty('--primary-foreground', hexToHslTuple(colors.primaryForeground));
  root.style.setProperty('--secondary', hexToHslTuple(colors.secondary));
  root.style.setProperty('--secondary-foreground', hexToHslTuple(colors.secondaryForeground));
  root.style.setProperty('--muted', hexToHslTuple(colors.muted));
  root.style.setProperty('--muted-foreground', hexToHslTuple(colors.mutedForeground));
  root.style.setProperty('--accent', hexToHslTuple(colors.accent));
  root.style.setProperty('--accent-foreground', hexToHslTuple(colors.accentForeground));
  root.style.setProperty('--border', hexToHslTuple(colors.border));
  root.style.setProperty('--input', hexToHslTuple(colors.border));
  root.style.setProperty('--ring', hexToHslTuple(colors.primary));
  root.style.setProperty('--radius', colors.radius);
  root.style.setProperty('--announcement-bg', colors.announcementBg);
  root.style.setProperty('--footer-bg', colors.footerBg);
  root.style.setProperty('--footer-fg', colors.footerForeground);

  document.title = config.meta.brandName;
}
