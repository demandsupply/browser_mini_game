/** In-page bot for level 1 (shared by the e2e specs): runs right and jumps before gaps, steps and Blobbos. */
export const BOT = `((maxTicks, map) => {
  const T = window.__STILL_HERE_TEST__;
  // Top row of the contiguous solid column (18 = hole).
  const top = (col) => {
    let r = 18;
    while (r > 0 && '#=?'.includes(map[r - 1][col] ?? '.')) r--;
    return r;
  };
  // Bunny-hop zones where the Blobbos walk towards Pip.
  const zones = [[17.5, 24.5], [44, 50.5], [60, 68]];
  let n = 0;
  let air = false;
  while (n < maxTicks) {
    const p = T.player();
    if (!p) break;
    if (T.events().some((e) => e.startsWith('dialogue:l01.twist') || e === 'flag')) break;
    const cur = Math.floor(p.x / 16);
    const dist = (cur + 1) * 16 - p.x;
    const next = top(cur + 1);
    let jump = (next === 18 && dist < 11) || (next < top(cur) && dist < 12);
    const col = p.x / 16;
    for (const [a, b] of zones) if (col > a && col < b) jump = true;
    T.release();
    if (jump && p.onGround) air = true;
    else if (p.onGround) air = false;
    T.hold(air ? ['right', 'jump'] : ['right']);
    T.step(1);
    n++;
  }
  T.release();
  return n;
})`;
