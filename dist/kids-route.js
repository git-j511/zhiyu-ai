(() => {
  'use strict';

  // Each grass square is a legal stop. Dots and the outer edge are water.
  const maps = [
    ['.oo.', 'Soo*', '.oo.'],
    ['.oo*', '.o..', 'So..'],
    ['..*.', '.oo.', 'Sooo', '..*.'],
    ['*.ooS', 'o.o.o', 'oo*oo', '.o...'],
    ['oo*oo', 'o...o', '*oS.o', 'o...o', 'oooo*'],
    ['*ooo.*', '.o.o.o', 'So.ooo', 'o...o.', 'oo*oo.']
  ];
  const levels = [
    {
      title: '第一颗星',
      goal: '让小屿沿草地直走，摘到第一颗星。',
      tip: '连点三次向右的箭头，再点「出发」。'
    }, {
      title: '转弯小道',
      goal: '拐两个弯，去右上角摘星星。',
      tip: '先向右走一格，再向上走两格。接下来该往哪走呢？'
    }, {
      title: '两颗星的约定',
      goal: '上下各有一颗星，把它们都摘回来。',
      tip: '走到分岔口，先去下面摘一颗，再沿着原路向上走。'
    }, {
      title: '绕过小海湾',
      goal: '绕开海水，摘到中间和左上角的星星。',
      tip: '从右边向下走两格。这一排草地能一直走到最左边。'
    }, {
      title: '环岛旅行',
      goal: '从岛中央出发，沿环形小路摘齐三颗星。',
      tip: '先向左走两格，再沿着小岛顺时针走。'
    }, {
      title: '星光大探险',
      goal: '三颗星藏在不同的岔路，想想先去哪儿。',
      tip: '先摘左上角的星，沿原路回到起点，再顺着下面的草地往右走。'
    }
  ];
  const discoveries = [
    '一个箭头就是一条指令。按顺序排好指令，就写出了一个小程序！',
    '同样的箭头，换个顺序，小屿走的路线也会变。',
    '先摘一颗，再摘另一颗。把大任务拆成小任务，编程就容易多了！',
    '让程序一步步跑，就能看出哪一步需要修改。这叫调试。',
    '连续向同一个方向走几格，就能用「重复」来描述这些动作。',
    '同一个任务可以有好几种走法。试试用更少的指令完成它吧！'
  ];
  const moves = {
    U: { x: 0, y: -1, label: '上', angle: 0 },
    D: { x: 0, y: 1, label: '下', angle: 180 },
    L: { x: -1, y: 0, label: '左', angle: -90 },
    R: { x: 1, y: 0, label: '右', angle: 90 }
  };
  const shortcuts = { ArrowUp: 'U', ArrowDown: 'D', ArrowLeft: 'L', ArrowRight: 'R' };
  const pictograms = {
    undo: '<path d="M9 5 3 11l6 6M4 11h9c5.5 0 8 2 8 8"/>',
    clear: '<path d="M3 6h18M9 6V3h6v3M5 6l1 13q0 2 2 2h8q2 0 2-2l1-13M10 10v7m4-7v7"/>',
    route: '<circle cx="5" cy="17" r="3"/><circle cx="19" cy="6" r="3"/><path d="M8 17h10a2.5 2.5 0 0 0 0-5H6a3 3 0 0 1 0-6h9"/>',
    play: '<path d="M6 4Q6 2 8 3L21 11Q22 12 21 13L8 21Q6 22 6 20Z" fill="currentColor" stroke="none"/>',
    pause: '<path d="M8 5v14M16 5v14" stroke-width="5"/>'
  };
  function icon(name) {
    const shape = moves[name]
      ? `<path d="M12 20V4m-7 7 7-7 7 7" stroke-width="4.3" transform="rotate(${moves[name].angle} 12 12)"/>`
      : pictograms[name];
    return `<svg class="kr-icon" aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-linecap="round" stroke-linejoin="round" stroke-width="2.1">${shape}</svg>`;
  }

  // Hand-drawn sprite sheet, shared by the board, the counter and the scenery.
  const art = `
    <defs>
      <linearGradient id="kr-shell" x1=".2" y1=".1" x2=".7" y2="1">
        <stop stop-color="#fff"/><stop offset=".58" stop-color="#f9fdff"/><stop offset=".85" stop-color="#cbe4ff"/><stop offset="1" stop-color="#8ea9d6"/>
      </linearGradient>
      <radialGradient id="kr-glass" cx=".4" cy=".75" r=".75">
        <stop stop-color="#164f7d"/><stop offset=".6" stop-color="#102d58"/><stop offset="1" stop-color="#051c46"/>
      </radialGradient>
      <linearGradient id="kr-enamel" x1=".25" y1="0" x2=".6" y2="1">
        <stop stop-color="#38c3ff"/><stop offset=".42" stop-color="#0583ff"/><stop offset="1" stop-color="#0b3fbc"/>
      </linearGradient>
      <linearGradient id="kr-silk" x1="0" y1="0" x2=".2" y2="1">
        <stop stop-color="#fff456"/><stop offset=".46" stop-color="#ffd316"/><stop offset="1" stop-color="#fd9806"/>
      </linearGradient>
      <linearGradient id="kr-star-shine" x1=".1" y1=".1" x2=".9" y2=".9">
        <stop stop-color="#fff897"/><stop offset=".52" stop-color="#ffdf23"/><stop offset="1" stop-color="#ffac08"/>
      </linearGradient>
      <radialGradient id="kr-halo">
        <stop stop-color="#fffb8d" stop-opacity=".9"/><stop offset="1" stop-color="#fff276" stop-opacity="0"/>
      </radialGradient>
      <linearGradient id="kr-sand" x1="0" y1="0" x2=".1" y2="1">
        <stop stop-color="#db7e40"/><stop offset=".81" stop-color="#e39847"/><stop offset=".87" stop-color="#ffdb7e"/><stop offset="1" stop-color="#ffbb66"/>
      </linearGradient>
      <linearGradient id="kr-grass" x1=".3" y1="0" x2=".52" y2="1">
        <stop stop-color="#c4f667"/><stop offset=".57" stop-color="#9fea55"/><stop offset="1" stop-color="#76d64a"/>
      </linearGradient>
      <linearGradient id="kr-leaf" x1=".27" y1="0" x2=".54" y2="1">
        <stop stop-color="#b5f868"/><stop offset=".38" stop-color="#63d953"/><stop offset="1" stop-color="#099d69"/>
      </linearGradient>
      <linearGradient id="kr-cloud" x1="0" y1=".3" x2=".15" y2="1">
        <stop stop-color="#fff"/><stop offset=".73" stop-color="#d4f7ff"/><stop offset="1" stop-color="#99dffb"/>
      </linearGradient>
      <path id="kr-shimmer" d="M0-12Q1-1 10 0Q1 1 0 12Q-1 1-10 0Q-1-1 0-12" fill="#fff"/>
      <g id="kr-daisy">
        <g fill="#fff" stroke="#e7fffa" stroke-width=".5">
          <circle r="2.1" cy="-3"/><circle r="2.1" cx="2.9" cy="-.9"/><circle r="2.1" cx="1.7" cy="2.2"/>
          <circle r="2.1" cx="-1.6" cy="2.2"/><circle r="2.1" cx="-2.8" cy="-.9"/>
        </g>
        <circle r="2.2" fill="#ffc528"/>
      </g>
      <g id="kr-tuft">
        <path d="M-6 1q-1-3-5-6 6 0 8 4-1-3 1-9 3 4 3 8 1-3 7-5L4 1Z" fill="#61c344"/>
        <path d="M-6 1q3-1 9 0" fill="none" stroke="#cefb70" stroke-width="2" stroke-linecap="round"/>
      </g>
      <g id="kr-land">
        <rect x="-49" y="-22" width="98" height="78" rx="17" fill="#d48343"/>
        <rect x="-49" y="-26" width="98" height="80" rx="17" fill="url(#kr-sand)"/>
        <path d="M-42 43q5 7 16 7h3m8 0h3m37 0h4" stroke="#ffe197" fill="none" stroke-linecap="round" stroke-width="2.6"/>
        <rect x="-49" y="-32" width="98" height="76" rx="16" fill="#289f56"/>
        <path d="M-49 12v13q0 15 15 15 5 0 6 4t7 2q3-1 4-5l13-1q3 0 5 2t6 0q2-2 3-2h12q2 5 6 5t6-5q15-3 15-17V12Z" fill="#47bc46"/>
        <rect x="-49" y="-39" width="98" height="76" rx="16.5" fill="url(#kr-grass)"/>
        <path d="M-47 1v-23q0-15 16-15h60q12 0 15 9" stroke="#e9ff9b" fill="none" stroke-linecap="round" stroke-width="3"/>
        <path d="M-41-23q1-6 8-7h9m5 0h4" fill="none" stroke="#fcffbc" stroke-width="2.5" stroke-linecap="round" opacity=".75"/>
        <path d="M-29 32h45q25 1 28-11" stroke="#a7ef62" fill="none" stroke-linecap="round" stroke-width="2.5"/>
        <ellipse rx="5.5" ry="4.2" cy="1.4" fill="#65c447"/>
        <ellipse rx="5" ry="3.5" cy="2.8" fill="#b6f267"/>
      </g>
      <path id="kr-star-path" d="M-5-26Q0-35 5-26L11-15Q12-13 14-13L27-11Q36-10 30-3L20 7Q18 9 19 12L21 24Q23 33 14 29L2 23Q0 22-2 23L-14 29Q-23 33-21 24L-19 12Q-18 9-20 7L-30-3Q-36-10-27-11L-14-13Q-12-13-11-15Z"/>
      <g id="kr-star" stroke-linejoin="round">
        <use href="#kr-star-path" y="2" fill="#f78300" stroke="#fffddc" stroke-width="6.5"/>
        <use href="#kr-star-path" y="2.5" fill="#fa8a00" stroke="#df7802" stroke-width="2.4"/>
        <use href="#kr-star-path" fill="url(#kr-star-shine)" stroke="#ffab00" stroke-width="2.5"/>
        <path d="M0-28V1L-11-12ZM0 1 18 8 30-7ZM0 1-19 27-2 21Z" fill="#fff56a" opacity=".8"/>
        <path d="M0 1 0 21 18 28ZM0 1-28-7-17 6Z" fill="#ffab09" opacity=".48"/>
        <path d="M-25-6-13-8Q-10-8-8-12L-2-22" stroke="#fffbd3" stroke-width="4" fill="none" stroke-linecap="round"/>
        <circle cx="17" cy="-7" r="2" fill="#fff"/>
      </g>
      <g id="kr-bot" stroke-linecap="round" stroke-linejoin="round">
        <path d="M34 80C17 72 11 92-6 78L0 90-5 95Q13 103 20 94L37 87" fill="url(#kr-silk)" stroke="#e99500" stroke-width="1.4"/>
        <path d="M1 87Q8 94 22 85" fill="none" stroke="#fff782" stroke-width="2.6"/>
        <path d="M41 105v10m28-11v10" fill="none" stroke-width="10" stroke="#315ba9"/>
        <path d="M34 84Q26 81 21 93L19 101Q19 108 25 109T37 100L40 89Z" fill="url(#kr-shell)" stroke="#6591c1" stroke-width="1.5"/>
        <path d="M23 91Q18 95 19 101T25 108Q31 108 33 101L33 97" fill="url(#kr-enamel)" stroke="#1757ac" stroke-width="1.3"/>
        <path d="M75 86Q88 78 94 92L96 100Q96 108 90 108T78 98Z" fill="url(#kr-shell)" stroke="#6891c6" stroke-width="1.5"/>
        <path d="M82 98Q89 98 94 93 101 104 92 108T82 98" fill="url(#kr-enamel)" stroke="#1757ac" stroke-width="1.4"/>
        <path d="M40 72H72Q84 78 81 102Q79 112 57 112T34 103Q30 80 40 72" fill="url(#kr-shell)" stroke="#5b91c0" stroke-width="1.7"/>
        <path d="M38 105q19 6 40-1" stroke="#86afd5" stroke-width="2" fill="none"/>
        <rect x="53" y="93" width="16" height="10" rx="5" fill="#1665d6"/>
        <circle cx="61" cy="98" r="3" fill="#69ffff"/>
        <path d="M28 120Q26 111 41 111T51 123L29 124Z" fill="url(#kr-shell)" stroke="#285995" stroke-width="1.5"/>
        <path d="M61 123Q59 112 74 111T85 122L84 124Z" fill="url(#kr-shell)" stroke="#285995" stroke-width="1.5"/>
        <path d="M29 122q11 2 21 0m13 0q11 2 21 0" stroke="#1259c8" stroke-width="5" fill="none"/>
        <path d="M35 74Q26 78 33 85 65 98 84 84L80 75Z" fill="url(#kr-silk)" stroke="#ec9800" stroke-width="1.5"/>
        <path d="M42 84q17 5 30 2" stroke="#fff780" stroke-width="3" fill="none"/>
        <g transform="rotate(-5 57 56)">
          <path d="M59 25 64 8" stroke="#426399" stroke-width="5.5"/>
          <path d="M58 24 63 9" stroke="#ddecff" stroke-width="2"/>
          <circle cx="64" cy="8" r="6.3" fill="url(#kr-enamel)" stroke="#1856ac" stroke-width="1.4"/>
          <ellipse cx="62" cy="5" rx="2.7" ry="1.7" fill="#e9ffff" transform="rotate(-22 62 5)"/>
          <path d="M49 24Q58 14 68 24" fill="#799ac6" stroke="#577aa6" stroke-width="1.3"/>
          <ellipse cx="99" cy="55" rx="11.5" ry="17.4" fill="url(#kr-enamel)" stroke="#235691" stroke-width="1.8"/>
          <path d="M13 56C13 28 32 20 58 20S102 32 102 54Q102 83 61 83C28 83 13 77 13 56" fill="url(#kr-shell)" stroke="#608ac5" stroke-width="1.9"/>
          <path d="M24 40Q35 19 70 24" stroke="#fff" stroke-width="4" fill="none"/>
          <path d="M32 55Q32 30 64 30T96 55Q96 76 64 76T32 55" fill="#fff" stroke="#c6d6eb" stroke-width="2"/>
          <path d="M33 55Q33 31 64 31T95 55Q95 74 64 74T33 55" fill="url(#kr-glass)" stroke="#071f4b" stroke-width="1.2"/>
          <path d="M37 50Q41 31 75 34Q47 36 37 54" fill="#4681b6" opacity=".7"/>
          <ellipse cx="47" cy="38" rx="5" ry="1.7" fill="#fff" opacity=".95" transform="rotate(-25 47 38)"/>
          <g class="kr-eyes">
            <g fill="#32ebff" opacity=".24">
              <ellipse cx="51" cy="53" rx="7.6" ry="10.4"/><ellipse cx="79" cy="53" rx="7.6" ry="10.4"/>
            </g>
            <g fill="#56ffff">
              <ellipse cx="51" cy="53" rx="4.5" ry="7.5"/><ellipse cx="79" cy="53" rx="4.5" ry="7.5"/>
            </g>
          </g>
          <path d="M60 62Q65 68 71 62" stroke="#54ffff" stroke-width="3.2" fill="none"/>
          <ellipse cx="17" cy="56" rx="12.1" ry="17.6" fill="url(#kr-enamel)" stroke="#1252a6" stroke-width="1.9"/>
          <ellipse cx="14" cy="56" rx="7" ry="11.5" fill="#1263d8" stroke="#58dfff" stroke-width="2.4"/>
          <path d="M10 43Q13 39 18 40" fill="none" stroke="#bbf6ff" stroke-width="2"/>
        </g>
      </g>
      <g id="kr-palm">
        <path d="M-8 0Q4-21-1-47H8Q12-22 4 0" fill="#bb6c3c"/>
        <path d="M-7-1Q5-21 0-47H6Q8-22 0-1" fill="#f8ae58"/>
        <path d="M1-14 7-13M4-27l3 1" stroke="#b16c37" stroke-width="2"/>
        <g fill="url(#kr-leaf)" stroke="#1db673" stroke-width="1">
          <path d="M3-38Q-20-69-45-39L-32-42-34-39-25-42-26-39Q-11-43 3-38Z"/>
          <path d="M3-40Q24-73 48-39L36-43V-39L28-43V-40Q13-42 3-40Z"/>
          <path d="M3-42Q-25-49-31-15L-22-22-20-19-16-26-14-23Q-8-34 3-42Z"/>
          <path d="M2-41Q26-51 32-17L24-24 23-20 19-27 17-24Q9-37 2-41Z"/>
          <path d="M2-41Q-5-67 25-71L19-66 23-65 17-61 19-60Q9-54 2-41Z"/>
          <path d="M3-40Q13-66-20-69L-13-64-16-61-10-59-12-57Q-1-50 3-40Z"/>
        </g>
        <circle cx="-.5" cy="-40" r="5.4" fill="#b26a3d"/><circle cx="6" cy="-39" r="4.6" fill="#ffb44a"/>
      </g>
      <g id="kr-atoll">
        <ellipse cy="6" rx="77" ry="19" fill="#fff" opacity=".34"/>
        <ellipse cy="7" rx="68" ry="15" stroke="#fff" fill="#26bdcf" stroke-width="2.5"/>
        <ellipse rx="61" ry="18" fill="#e2a860"/>
        <ellipse cy="-4" rx="61" ry="18" fill="#ffdf84"/>
        <ellipse cy="-7" rx="48" ry="13" fill="#fff5ad"/>
        <ellipse cy="-10" rx="34" ry="10" fill="#61ca6a"/>
        <use href="#kr-palm" transform="translate(-15 -7) rotate(-14)"/>
        <use href="#kr-palm" transform="translate(10 -9) rotate(21) scale(.73)"/>
        <use href="#kr-tuft" x="1" y="-5"/>
        <use href="#kr-daisy" x="-24" y="-4"/>
        <use href="#kr-daisy" x="24" y="-12"/>
      </g>
      <g id="kr-fluff">
        <path d="M0 12C-28 12-26-22 2-19C-3-38 24-52 39-34C42-79 116-77 118-28C146-36 169 11 135 12Z" fill="url(#kr-cloud)" stroke="#fff" stroke-width="2"/>
        <path d="M5-16q10-9 21 2m19-20q14-31 43-24" stroke="#fff" stroke-width="5" fill="none" stroke-linecap="round"/>
      </g>
      <g id="kr-sail">
        <ellipse cy="4" rx="38" ry="9" fill="#169db2" opacity=".36"/>
        <path d="M-34 4q16 8 60 3M-21 13q18 2 32 0" fill="none" stroke="#ccffff" stroke-width="2.5" stroke-linecap="round"/>
        <path d="M0 0v-56" stroke="#345f98" stroke-width="2.6"/>
        <path d="M-2-56-18-51-2-47Z" fill="#ff7145"/>
        <path d="M-4-46Q-18-34-26-10L-4-14Z" fill="#fff4de"/>
        <path d="M3-50 27-12H3Z" fill="#fff"/>
        <path d="M3-29 14-32 20-23 3-21Z" fill="#4394f9"/>
        <path d="M-31-7H33L21 4H-21Z" fill="#f86b39"/>
        <path d="M-31-7H33L29-3H-27Z" fill="#fff"/>
      </g>
    </defs>`;

  function sea(wide) {
    const waves = Array.from({ length: 69 }, (_, i) => {
      const x = (i * 179 + i % 3 * 39) % 660;
      const y = (i * 71 + (1 + i % 4) * 37) % 520;
      const size = .45 + (i % 7) * .11;
      const kind = i % 5;
      const shape = kind === 0
        ? '<use href="#kr-shimmer" transform="scale(.72)"/>'
        : kind === 1
          ? '<path d="M-13 0q7 5 13 0 7 5 13 0" stroke="white" stroke-width="3" fill="none" stroke-linecap="round"/>'
          : '<path d="M-18 0H4m6 0h3" stroke="white" stroke-width="3.2" opacity=".42" stroke-linecap="round"/>';
      return `<g transform="translate(${x} ${y}) scale(${size})" opacity="${.42 + kind * .08}"><g class="kr-twinkle" style="animation-delay:-${(i % 23) * .16}s">${shape}</g></g>`;
    }).join('');
    return `<svg class="kr-sea" viewBox="0 0 660 520" preserveAspectRatio="none" aria-hidden="true">
      ${art}
      <path d="M0 0H660V80Q530 141 418 108T210 167 0 239Z" fill="#fff" opacity=".11"/>
      <path d="M0 278Q114 275 199 170T475 142 660 147V196Q524 151 425 162T187 226 0 326Z" fill="#f4ffff" opacity=".07"/>
      <path d="M0 500Q175 342 357 411T660 280V520H0Z" fill="#24efa4" opacity=".17"/>
      <path d="M-30 446Q178 336 287 397T696 219" fill="none" stroke="#fff" stroke-width="9" opacity=".1"/>
      <path d="M0 44 29 0H187L0 257ZM0 375 258 0H302L0 422Z" fill="white" opacity=".07"/>
      ${waves}
      <g class="kr-drift">
        <use href="#kr-fluff" transform="translate(122 9) scale(.75)"/>
        <use href="#kr-fluff" transform="translate(527 33) scale(.94)"/>
        <use href="#kr-fluff" transform="translate(-99 160) scale(.82)"/>
        <use href="#kr-fluff" transform="translate(637 486) scale(1.13)"/>
      </g>
      <use href="#kr-atoll" transform="${wide ? 'translate(635 71) scale(.61)' : 'translate(603 105) scale(.85)'}"/>
      <use href="#kr-atoll" transform="${wide ? 'translate(22 496) scale(.68)' : 'translate(58 483) scale(1.08)'}"/>
      <g transform="translate(577 446) scale(.85)"><use class="kr-boat" href="#kr-sail"/></g>
      <path d="M135 87q13-8 23 4 4-13 18-13m2-27q9-4 16 4 3-9 13-9" fill="none" stroke="#fff" stroke-width="4.5" stroke-linecap="round" stroke-linejoin="round"/>
      <path d="M55 205c-25-22-65 26-33 34s37-22 26-26M45 252q-21 4-33-3" stroke="#fff" opacity=".26" fill="none" stroke-width="3" stroke-linecap="round"/>
    </svg>`;
  }

  function readMap(rows) {
    const tiles = [], stars = [];
    const index = rows.map((row, y) => Array.from(row, (mark, x) => {
      if (mark === '.') return null;
      const tile = { mark, x, y, cx: x * 100, cy: y * 80 };
      tiles.push(tile);
      if (mark === '*') stars.push(tile);
      return tile;
    }));
    const start = tiles.find(tile => tile.mark === 'S');
    const step = (from, dir) => index[from.y + moves[dir].y]?.[from.x + moves[dir].x];
    const width = rows[0].length;
    const height = rows.length;
    const scale = Math.min(5.54 / width, 4.48 / height, 1.34);
    const transform = `translate(330 270) scale(${scale}) translate(${(1 - width) * 50} ${(1 - height) * 40})`;
    const symbols = { '.': '水', o: '草', S: '起点', '*': '星星' };
    const description = rows.map((row, n) => `第${n + 1}行，${Array.from(row, m => symbols[m]).join('，')}`).join('。');
    return { tiles, stars, start, step, transform, description };
  }

  function island(map) {
    const foam = map.tiles.map(t =>
      `<rect x="${t.cx - 50}" y="${t.cy - 39}" width="100" height="97" rx="18"/>`
    ).join('');
    const land = map.tiles.map(({ x, y, cx, cy }, i) => {
      const side = (x + y) % 2 ? -1 : 1;
      const grass = (i % 3 === 2)
        ? '<use href="#kr-tuft" x="29" y="-18"/><use href="#kr-daisy" x="33" y="-22"/>'
        : '<use href="#kr-tuft" transform="translate(-28 23) scale(.8)"/>';
      return `<g transform="translate(${cx} ${cy})">
        <use href="#kr-land"/>
        <g transform="scale(${side} 1)">
          ${grass}
          ${i % 4 === 0 ? '<use href="#kr-daisy" x="19" y="23"/><use href="#kr-daisy" transform="translate(29 18) scale(.7)"/>' : ''}
          <circle cx="-31" cy="-17" r="2.1" fill="#d4f96c"/><circle cx="24" cy="9" r="2.6" fill="#77d952"/>
          <circle cx="30" cy="6" r="1.5" fill="#74d24c"/><circle cx="-24" cy="-19" r="1.5" fill="#dcfe80"/>
        </g>
      </g>`;
    }).join('');
    const stars = map.stars.map(({ cx, cy }, i) =>
      `<g class="kr-gem" transform="translate(${cx} ${cy - 9})">
        <ellipse cy="22" rx="22" ry="6.5" fill="#4a9509" opacity=".45"/>
        <circle r="51" fill="url(#kr-halo)"/>
        <g class="kr-float" style="animation-delay:-${i * .45}s">
          <use href="#kr-star" transform="scale(.93)"/>
          <use href="#kr-shimmer" class="kr-spark" transform="translate(-27 -24) scale(.68)"/>
          <use href="#kr-shimmer" class="kr-spark" transform="translate(29 12) scale(.58)" style="animation-delay:-.74s"/>
          <use href="#kr-shimmer" class="kr-spark" transform="translate(20 -26) scale(.4)" style="animation-delay:-1.1s"/>
        </g>
      </g>`
    ).join('');
    return `<svg class="kr-board" viewBox="0 0 660 520" role="img" aria-label="寻星地图。${map.description}">
      <g transform="${map.transform}">
        <g fill="#0094ad" stroke="#0094ad" opacity=".35" stroke-width="15" transform="translate(0 8)">${foam}</g>
        <g fill="#a2fff3" stroke="#9effee" opacity=".72" stroke-width="17">${foam}</g>
        <g fill="#207e64" stroke="#ebffff" stroke-width="8">${foam}</g>
        ${land}
        <g class="kr-lines" stroke-linejoin="round" stroke-linecap="round" fill="none"></g>
        <g class="kr-stars">${stars}</g>
        <g class="kr-robot">
          <ellipse cy="21" rx="30" ry="9" fill="#277f49" opacity=".38"/>
          <g class="kr-jump"><g class="kr-face">
            <g transform="scale(.8) translate(-56 -96)"><g class="kr-character"><use href="#kr-bot"/></g></g>
          </g></g>
        </g>
        <g class="kr-fx"></g>
        <g class="kr-warning"></g>
        <g class="kr-targets" fill="transparent"></g>
      </g>
    </svg>`;
  }

  function controls() {
    const pad = ['L', 'U', 'D', 'R'].map(dir =>
      `<button type="button" data-kr-dir="${dir}" aria-label="向${moves[dir].label}走一格" title="向${moves[dir].label}">${icon(dir)}</button>`
    ).join('');
    return `<div class="kr-panel">
      <div class="kr-label">${icon('route')}我的指令<span class="kr-count" aria-live="polite">0 步</span></div>
      <div class="kr-plan" role="group" aria-label="指令顺序，点一下可以删除这一步" data-kr-empty="点箭头排路线，再点「出发」"></div>
      <div class="kr-edit">
        <button type="button" data-kr-action="undo" title="撤回最后一步（退格键）">${icon('undo')}撤回</button>
        <button type="button" data-kr-action="clear">${icon('clear')}清空</button>
      </div>
      <div class="kr-pad" role="group" aria-label="添加方向指令">${pad}</div>
      <button type="button" class="kr-run" data-kr-action="run" title="出发或暂停（回车键）"></button>
    </div>`;
  }

  function mount(ctx) {
    const { root, signal } = ctx;
    if (signal.aborted) return;
    const map = readMap(maps[ctx.level]);
    const starCount = map.stars.length;
    const motion = window.matchMedia('(prefers-reduced-motion: reduce)');
    root.innerHTML = `<div class="kr-layout"><div class="kr-game">
      <div class="kr-world">
        ${sea(ctx.level >= 3)}
        ${island(map)}
        <div class="kr-score" role="status">
          <svg aria-hidden="true" viewBox="-37 -37 74 74"><use href="#kr-star"/></svg>
          <span class="kr-total">0</span><span class="kr-slash">/</span>${starCount}
        </div>
        <div class="kr-status" role="status"></div>
      </div>
      ${controls()}
    </div></div>`;

    const el = selector => root.querySelector(selector);
    const game = el('.kr-game');
    const score = el('.kr-score');
    const status = el('.kr-status');
    const plan = el('.kr-plan');
    const pad = [...game.querySelectorAll('.kr-pad button')];
    const edit = [...game.querySelectorAll('.kr-edit button')];
    const run = el('.kr-run');
    const gems = [...game.querySelectorAll('.kr-gem')];
    const robot = el('.kr-robot');
    const jumper = el('.kr-jump');
    const face = el('.kr-face');
    const fx = el('.kr-fx');
    const warning = el('.kr-warning');
    const targets = el('.kr-targets');
    const queue = [];
    let path = [map.start];
    let cursor = 0;
    let running = false;
    let pause = false;
    let won = false;
    let blocked = false;
    let timer;
    signal.addEventListener('abort', () => clearTimeout(timer), { once: true });
    function later(callback, ms) {
      timer = setTimeout(() => {
        if (!signal.aborted) callback();
      }, ms);
    }
    function tell(text, warn = false) {
      status.textContent = text;
      status.classList.toggle('kr-alert', warn);
      if (text) ctx.say?.(text);
    }
    function popAnimation(node, name) {
      node.classList.remove(name);
      node.getBoundingClientRect();
      node.classList.add(name);
    }

    // The preview stops at water. Only the executed prefix affects the robot or stars.
    function trace() {
      path = [map.start];
      for (const dir of queue) {
        const next = map.step(path[path.length - 1], dir);
        if (!next) break;
        path.push(next);
      }
    }
    function trail() {
      function line(points, color, dash) {
        if (points.length < 2) return '';
        const d = points.map(t => `${t.cx},${t.cy}`).join(' ');
        return `<polyline points="${d}" stroke="white" stroke-width="10" opacity=".7"/>
          <polyline points="${d}" stroke="${color}" stroke-width="5.5" stroke-dasharray="${dash}"/>`;
      }
      const end = path[path.length - 1];
      let marks = line(path.slice(0, cursor + 1), '#0da88b', '2 13');
      marks += line(path.slice(cursor), '#286bf1', '7 10');
      if (path.length > cursor + 1 && end.mark !== '*') {
        marks += `<g transform="translate(${end.cx} ${end.cy})">
          <circle r="13" stroke="#fff" stroke-width="4" fill="#1765f8"/>
          <circle r="5" fill="white"/>
        </g>`;
      }
      warning.replaceChildren();
      if (blocked) {
        const { x, y } = moves[queue[cursor]];
        warning.innerHTML = `<g transform="translate(${end.cx + x * 62} ${end.cy + (y === -1 ? -84 : y * 52)})">
          <circle r="18" fill="#ff7136" stroke="#fff" stroke-width="4"/>
          <path d="M-6-6 6 6M-6 6 6-6" stroke="white" stroke-width="5" stroke-linecap="round"/>
        </g>`;
      }
      el('.kr-lines').innerHTML = marks;
      // Tapping the next neighbouring square adds the same instruction as its arrow.
      targets.innerHTML = running || won || (!blocked && path.length < queue.length + 1) ? '' :
        Object.keys(moves).map(dir => {
          const t = map.step(end, dir);
          return t ? `<rect class="kr-target" x="${t.cx - 49}" y="${t.cy - 39}" width="98" height="78" rx="15" data-kr-tile="${dir}"/>` : '';
        }).join('');
    }
    function position(tile, ms) {
      score.classList.toggle('kr-other-side', tile.x === 0 && tile.y === 0);
      robot.style.transition = ms ? `transform ${ms}ms ease-in-out` : 'none';
      robot.style.transform = `translate(${tile.cx}px,${tile.cy}px)`;
    }
    function updateStars() {
      const taken = new Set(path.slice(0, cursor + 1));
      let total = 0;
      gems.forEach((g, i) => {
        const found = taken.has(map.stars[i]);
        g.style.display = found ? 'none' : '';
        if (found) total++;
      });
      el('.kr-total').textContent = total;
      score.setAttribute('aria-label', `已摘到${total}颗星，共${starCount}颗`);
      return total;
    }
    function celebrate(tile) {
      ctx.sound('good');
      popAnimation(score, 'kr-pulse');
      const sparks = Array.from({ length: 8 }, (_, n) =>
        `<g transform="rotate(${45 * n}) translate(0 -46)"><use href="#kr-shimmer" transform="scale(.8)"/></g>`
      ).join('');
      fx.innerHTML = `<g transform="translate(${tile.cx} ${tile.cy - 18})">
        <g class="kr-poof">${sparks}</g>
        <g class="kr-collect"><use href="#kr-star" transform="scale(.75)"/></g>
      </g>`;
    }
    function reveal(index) {
      const node = plan.children[index];
      if (!node) return;
      const outer = plan.getBoundingClientRect();
      const box = node.getBoundingClientRect();
      if (box.left < outer.left || box.right > outer.right) {
        plan.scrollLeft += box.left - outer.left + (box.width - outer.width) / 2;
      }
      if (box.top < outer.top || box.bottom > outer.bottom) {
        plan.scrollTop += box.top - outer.top + (box.height - outer.height) / 2;
      }
    }
    function refresh() {
      game.dataset.krState = won ? 'won' : blocked ? 'blocked' : running ? 'running' : 'ready';
      edit.forEach(button => { button.disabled = running || won || !queue.length; });
      pad.forEach(button => { button.disabled = running || won; });
      const label = won ? '摘齐啦' : pause ? '停一下' : running ? '暂停' : cursor < queue.length && cursor ? '继续出发' : '出发';
      run.innerHTML = icon(running ? 'pause' : 'play') + label;
      run.disabled = won || pause;
      el('.kr-count').textContent = running || blocked ? `${Math.min(cursor + 1, queue.length)} / ${queue.length} 步` : `${queue.length} 步`;
      plan.classList.toggle('kr-long', queue.length > 12);
      Array.from(plan.children).forEach((node, n) => {
        node.disabled = running || won;
        node.classList.toggle('kr-done', n < cursor);
        node.classList.toggle('kr-current', n === cursor && running);
        node.classList.toggle('kr-bad', n === cursor && blocked);
      });
      trail();
    }
    function editPlan(index, dir) {
      if (running || won || index < 0) return;
      if (dir) queue[index] = dir;
      else queue.splice(index, 1);
      cursor = Math.min(index, cursor);
      blocked = false;
      fx.replaceChildren();
      tell('');
      trace();
      position(path[cursor], 0);
      face.setAttribute('transform', queue[cursor - 1] === 'L' ? 'scale(-1 1)' : 'scale(1)');
      updateStars();
      plan.innerHTML = queue.map((name, n) =>
        `<button type="button" class="kr-step${dir && n === index ? ' kr-added' : ''}" data-kr-index="${n}" aria-label="删除第${n + 1}步，向${moves[name].label}" title="删掉这一步">${icon(name)}</button>`
      ).join('');
      refresh();
      reveal(Math.min(index, queue.length - 1));
      ctx.sound(dir ? 'tap' : 'pop');
    }
    function add(dir) {
      editPlan(blocked ? cursor : queue.length, dir);
    }
    function advance() {
      if (pause || cursor === queue.length) {
        running = false;
        tell(pause ? '已停好，可以改指令啦！' : '还有星星，接着排箭头吧！');
        pause = false;
        refresh();
        return;
      }
      refresh();
      reveal(cursor);
      const next = path[cursor + 1];
      if (!next) {
        running = false;
        blocked = true;
        ctx.sound('oops');
        tell(`第 ${cursor + 1} 步是海水，点新箭头换掉它！`, true);
        popAnimation(jumper, 'kr-shake');
        refresh();
        return;
      }
      const dir = queue[cursor];
      const ms = motion.matches ? 0 : 360;
      face.setAttribute('transform', dir === 'L' ? 'scale(-1 1)' : 'scale(1)');
      jumper.classList.remove('kr-shake');
      jumper.style.setProperty('--kr-duration', ms + 'ms');
      popAnimation(jumper, 'kr-hop');
      position(next, ms);
      ctx.sound('move');
      later(() => {
        const fresh = next.mark === '*' && !path.slice(0, cursor + 1).includes(next);
        cursor++;
        const total = updateStars();
        if (fresh) celebrate(next);
        if (total === starCount) {
          won = true;
          running = false;
          pause = false;
          jumper.classList.remove('kr-hop');
          popAnimation(jumper, 'kr-won');
          refresh();
          later(() => ctx.win(discoveries[ctx.level]), motion.matches ? 150 : 590);
        } else {
          later(advance, motion.matches ? 36 : fresh ? 285 : 80);
        }
      }, motion.matches ? 78 : ms);
    }
    function start() {
      if (won) return;
      if (running) {
        pause = true;
        refresh();
        return;
      }
      if (!queue.length || cursor === queue.length) {
        tell(cursor ? '再点几下箭头，接着走吧！' : '先点箭头排好路线，再点「出发」。');
        return;
      }
      tell('');
      blocked = false;
      running = true;
      advance();
    }
    function action(name) {
      if (name === 'run') start();
      else if (name === 'undo') editPlan(queue.length - 1);
      else if (name === 'clear' && !running && !won && queue.length) {
        queue.length = 0;
        editPlan(0);
      }
    }

    game.addEventListener('click', event => {
      const button = event.target.closest('button,[data-kr-tile]');
      if (!button || button.disabled || won) return;
      const { krDir, krTile, krIndex, krAction } = button.dataset;
      if (krDir || krTile) add(krDir || krTile);
      else if (krIndex !== undefined) editPlan(Number(krIndex));
      else action(krAction);
    }, { signal });
    document.addEventListener('keydown', event => {
      const target = event.target instanceof Element ? event.target : document.body;
      if (won || event.defaultPrevented || event.ctrlKey || event.metaKey || event.altKey ||
          target.isContentEditable || target.closest('input,textarea,select,[role="dialog"],dialog') ||
          document.querySelector('dialog[open],[aria-modal="true"]:not([hidden])') ||
          (!game.contains(target) && target.closest('button,a,[role="button"]'))) return;
      const dir = shortcuts[event.key];
      if (dir) {
        event.preventDefault();
        if (!event.repeat) add(dir);
      } else if (event.key === 'Backspace') {
        event.preventDefault();
        action('undo');
      } else if (event.key === 'Enter' && !target.closest('button')) {
        event.preventDefault();
        if (!event.repeat) start();
      }
    }, { signal });

    position(map.start, 0);
    updateStars();
    refresh();
  }

  (window.ZhiyuGames ||= {}).route = { levels, mount };
})();
