import { readdirSync, readFileSync } from 'node:fs';
import { expect, test } from '@playwright/test';
import { analysePng, deltaE76, hexToNumber } from './helpers/color';
import { collectErrors, open, step } from './helpers/app';

interface Sample {
  name: string;
  level: number;
  x: number;
  y: number;
  palette: string;
  measured: string;
}

const SAMPLES = (JSON.parse(readFileSync('e2e/visual-samples.json', 'utf8')) as { samples: Sample[] })
  .samples;
const DIR = 'e2e/__screenshots__';
const CANVAS = '[data-testid="canvas-host"] canvas';
/** Screenshots that are not part of the key moments of the GDD and are allowed to be uniform. */
const NOT_UNIFORM_EXEMPT = new Set<string>();

test.use({ viewport: { width: 1280, height: 800 } });
test.skip(({ browserName }) => browserName !== 'chromium', 'visual references are Chromium only (PIANO 4)');

for (const s of SAMPLES) {
  test(`${s.name}: background sample within dE76 10 of the palette, not uniform, matches the reference`, async ({
    page,
  }) => {
    const errors = collectErrors(page);
    await open(page, `?level=${String(s.level)}&seed=1&manual=1&nofx=1`);
    await step(page, 30);
    const canvas = page.locator(CANVAS);
    const png = await canvas.screenshot({ path: `${DIR}/${s.name}-nofx.png` });
    const stats = await analysePng(page, png, [{ x: s.x, y: s.y }]);
    const measured = stats.pixels[0] ?? 0;
    expect(deltaE76(measured, hexToNumber(s.palette))).toBeLessThanOrEqual(10);
    expect(deltaE76(measured, hexToNumber(s.measured))).toBeLessThanOrEqual(10);
    expect(stats.lumaStd).toBeGreaterThan(5);
    expect(errors).toEqual([]);

    // Reference (effects as in the game): same moment without `nofx`.
    await open(page, `?level=${String(s.level)}&seed=1&manual=1`);
    await step(page, 30);
    await expect(page.locator(CANVAS)).toHaveScreenshot(`${s.name}.png`, { maxDiffPixelRatio: 0.02 });
  });
}

test('no screenshot of the folder is uniform (luminance deviation > 5)', async ({ page }) => {
  await page.goto('about:blank');
  const files = readdirSync(DIR).filter((f) => f.endsWith('.png') && !NOT_UNIFORM_EXEMPT.has(f));
  expect(files.length).toBeGreaterThan(0);
  const flat: string[] = [];
  for (const f of files) {
    const stats = await analysePng(page, readFileSync(`${DIR}/${f}`), []);
    if (stats.lumaStd <= 5) flat.push(`${f} (${stats.lumaStd.toFixed(2)})`);
  }
  expect(flat).toEqual([]);
});
