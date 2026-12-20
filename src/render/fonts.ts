/** Font faces (GDD 4.4): only the latin and latin-ext subsets are imported. */
import '@fontsource/press-start-2p/latin-400.css';
import '@fontsource/press-start-2p/latin-ext-400.css';
import '@fontsource/vt323/latin-400.css';
import '@fontsource/vt323/latin-ext-400.css';

export const FONT_TITLE = '"Press Start 2P"';
export const FONT_TEXT = 'VT323';

/** Resolves once both fonts are usable; must run before any Phaser text is created. */
export async function loadFonts(): Promise<void> {
  await Promise.all([
    document.fonts.load(`16px ${FONT_TITLE}`, 'Àè'),
    document.fonts.load(`22px ${FONT_TEXT}`, 'Àè'),
  ]);
}
