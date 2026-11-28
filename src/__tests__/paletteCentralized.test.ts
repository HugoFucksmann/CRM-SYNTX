import { describe, it, expect } from 'vitest';
import fs from 'node:fs';
import path from 'node:path';

const SRC = path.resolve(__dirname, '..');

function listComponentFiles(dir: string, out: string[] = []): string[] {
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) {
      if (entry.name === '__tests__') continue;
      listComponentFiles(full, out);
    } else if (entry.name.endsWith('.tsx')) {
      out.push(full);
    }
  }
  return out;
}

const files = listComponentFiles(SRC);
const css = fs.readFileSync(path.join(SRC, 'index.css'), 'utf8');

const TOKENS = [
  'page',
  'surface',
  'inset',
  'raised',
  'surface-hover',
  'line',
  'line-strong',
  'muted',
  'faint',
];

describe('Paleta de colores centralizada', () => {
  it('index.css define cada token para dark (:root) y light (html.light) y lo expone a Tailwind', () => {
    const root = css.slice(css.indexOf(':root {'), css.indexOf('html.light {'));
    const light = css.slice(css.indexOf('html.light {'), css.indexOf('@theme inline'));
    const theme = css.slice(css.indexOf('@theme inline'), css.indexOf('@theme {'));
    for (const t of TOKENS) {
      expect(root, `dark: --c-${t}`).toContain(`--c-${t}:`);
      expect(light, `light: --c-${t}`).toContain(`--c-${t}:`);
      expect(theme, `tailwind: --color-${t}`).toContain(`--color-${t}: var(--c-${t})`);
    }
  });

  it('el modo claro no usa blanco puro como superficie', () => {
    const light = css.slice(css.indexOf('html.light {'), css.indexOf('@theme inline'));
    const values = [...light.matchAll(/--c-(page|surface|inset|raised):\s*(#[0-9a-fA-F]{6})/g)];
    expect(values).toHaveLength(4);
    for (const [, name, hex] of values) {
      expect(hex.toLowerCase(), `--c-${name}`).not.toBe('#ffffff');
    }
  });

  it('los componentes no usan hex sueltos grises/oscuros ni bg-white/slate de superficie', () => {
    const offenders: string[] = [];
    const hexClass = /(?<![\w-])((?:[a-z-]+:)*)(bg|border|divide)-\[(#[0-9a-fA-F]{6})\]/g;
    const lightClass =
      /(?<![\w:-])(bg-white(?![\w/-])|bg-slate-(50|100|200)(?![\w-])|border-slate-(100|200|300)(?![\w-]))/g;

    for (const file of files) {
      const rel = path.relative(SRC, file);
      const text = fs.readFileSync(file, 'utf8');
      for (const m of text.matchAll(hexClass)) {
        const n = parseInt(m[3].slice(1), 16);
        const r = (n >> 16) & 255;
        const g = (n >> 8) & 255;
        const b = n & 255;
        const isAccent = Math.max(r, g, b) - Math.min(r, g, b) > 24 && r === Math.max(r, g, b);
        const luma = 0.299 * r + 0.587 * g + 0.114 * b;
        if (!isAccent && luma < 70) offenders.push(`${rel}: ${m[0]}`);
      }
      for (const m of text.matchAll(lightClass)) offenders.push(`${rel}: ${m[0]}`);
    }
    expect(offenders).toEqual([]);
  });

  it('expone la escala de naranja principal (accent) y secundario durazno (success / emerald)', () => {
    expect(css).toContain('--color-accent-500: #f97316;');
    expect(css).toContain('--color-accent-400: #fb923c;');
    expect(css).toContain('--color-accent-300: #fdba74;');
    expect(css).toContain('--color-success-500: #e3a672;');
    expect(css).toContain('--color-success-400: #efbe92;');
    expect(css).toContain('--color-success-300: #f6d2b0;');
    expect(css).toContain('--color-emerald-500: #e3a672;');
    expect(css).toContain('--color-emerald-400: #efbe92;');
    expect(css).toContain('--color-emerald-300: #f6d2b0;');
  });
});
