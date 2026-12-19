(() => {
  'use strict';

  // Each letter is one pixel. Lowercase letters are the pieces to find.
  const puzzles = [
    {
      title: '爱心修补师', goal: '用红色点亮 3 个带加号的格子。', tip: '让小勾停在红色上，再点爱心里的加号。',
      fact: '每个小方格都是一个像素。许多像素拼在一起，就能变成一颗爱心！',
      picture: [
        '..LL.LL..',
        '.LHHLLRL.',
        'LH*RRrRRL',
        'LHRRRRRRJ',
        'LRrRRRrRJ',
        '.JRRRRRJ.',
        '..JRRRJ..',
        '...JRJ...',
        '....J....'
      ]
    },
    {
      title: '条纹小鱼', goal: '橙、黄、橙、黄……补好小鱼的条纹。', tip: '从上往下看，同一条花纹里的颜色都一样。',
      fact: '橙色和黄色轮流出现，这叫重复规律。发现规律，就能猜出下一格！',
      picture: [
        '...I....A.',
        'I...OOO...',
        '..YOYOY..B',
        '.OYoYOY.BB',
        'ODYOyOyOBB',
        'OOyOYOYOBB',
        '.OYoYOY.BB',
        '..YOYOY..B',
        '....OOO...',
        '.I......I.'
      ]
    },
    {
      title: '蝴蝶照镜子', goal: '看左边的翅膀，给右边涂上对称的颜色。', tip: '从蝴蝶身体往两边数，离身体一样远的格子颜色相同。',
      fact: '沿着蝴蝶身体对折，两边翅膀刚好重合。这就是轴对称！',
      picture: [
        '...D.D...',
        'BB..D..bb',
        'BGB.D.BgB',
        'BGGBDBgGB',
        '.BBYDyBB.',
        '..BBDBB..',
        '.BYYDYYB.',
        '.BYBDByB.',
        '..B...B..'
      ]
    },
    {
      title: '云朵彩虹桥', goal: '顺着拱形的色带，把彩虹桥接起来。', tip: '从外往里数，四条色带依次是红、黄、绿、蓝。',
      fact: '把小方块排得像楼梯一样，远看就成了弯弯的弧线！',
      picture: [
        '..I.....Y..',
        '....RrR....',
        '..RRYyYRR..',
        '.RYYGGGYyR.',
        '.RYgBBBGYR.',
        'RyGB...bGYr',
        'RYGb...BGYR',
        '.**.....**.',
        '****...****',
        'SSS.....SSS',
        '....Y.I....'
      ]
    },
    {
      title: '火箭升空', goal: '对照小图，补好火箭的窗户、尾翼和火焰。', tip: '先找圆窗周围的蓝色，再找左右两边的紫色。别忘了火箭尖！',
      fact: '从上往下数行，从左往右数列。用行和列就能告诉电脑，把像素画在哪里！',
      picture: [
        '.....R.....',
        '.Y..RrR....',
        '...RoOOR.I.',
        '...SbbBS...',
        '...SBIBS..Y',
        '.I.SBBbS...',
        '..vSSSSSV..',
        '.VVyYRYyVv.',
        '.V..OoO..V.',
        '....YRY....',
        '.....O.....'
      ]
    },
    {
      title: '你好，小机器人', goal: '找出 6 种颜色，唤醒戴围巾的小机器人。', tip: '眼睛是绿色，耳机是紫色。看小图，一行一行地补好围巾。',
      fact: '一张像素画可以存成一行行颜色代码。电脑读出这些代码，就能重画你的作品。',
      picture: [
        '.....R.....',
        '.....D.....',
        '..BbBBBbB..',
        '.BSSSSSSSB.',
        'vBSDDDDDSBV',
        'VBSDgDgDSBv',
        'VBSDDDDDSBV',
        '.BSSSSSSSb.',
        '..ByYYyYB..',
        '...oOOoOYY.',
        '..BBB.BBBrR'
      ]
    }
  ];

  const colors = {
    R: ['红色', '#ff384c'], O: ['橙色', '#ff8a24'], Y: ['黄色', '#ffd537'],
    G: ['绿色', '#29d297'], B: ['蓝色', '#3587ff'], V: ['紫色', '#9861f6'],
    H: ['粉色', '#ff99bd'], I: ['天蓝', '#77defa'], D: ['深蓝', '#20365b'],
    J: ['深红', '#dd234b'], L: ['珊瑚红', '#ff6367'], S: ['浅蓝', '#d8ebff'],
    A: ['浅蓝', '#b7eaff'], '*': ['白色', '#fff'], '.': ['橡皮擦', '#fff']
  };
  const challengeColors = 'ROYGBV';
  const paintColors = challengeColors + 'HID.';
  const paintSize = 12;
  const draftKey = 'zhiyu.kids.pixel.12.v1';
  const studioIntro = {
    title: '自由画板', goal: '选个颜色，点一点或拖动画笔。试试对称画！',
    tip: '打开“对称”后，在一边画画，另一边也会跟着画。点橡皮擦可以擦掉格子。'
  };
  let draft;

  function loadDraft() {
    try {
      const saved = localStorage.getItem(draftKey);
      if (saved?.length === paintSize ** 2 && [...saved].every(c => paintColors.includes(c))) {
        draft = saved.split('');
      }
    } catch { /* Private windows can still use the in-memory sketch. */ }
    return draft || Array(paintSize ** 2).fill('.');
  }

  const svg = (body, view = '0 0 24 24') =>
    '<svg aria-hidden="true" viewBox="' + view + '" fill="none" xmlns="http://www.w3.org/2000/svg">' + body + '</svg>';
  const icon = path => svg('<path d="' + path + '" stroke="currentColor" stroke-linecap="round" stroke-linejoin="round" stroke-width="2.1"/>');
  const icons = {
    undo: icon('M9 5 3 11l6 6M3 11h11a7 7 0 0 1 7 7v1'),
    clear: icon('M4 6h16M9 6V3h6v3M6 6l1 15h10l1-15M10 10v7m4-7v7'),
    export: icon('M12 3v12m-5-5 5 5 5-5M4 15v5h16v-5'),
    back: icon('M11 5 4 12l7 7M4 12h16'),
    mirror: icon('M12 2v3m0 4v6m0 4v3M8 6v12l-6-2v-5zM16 6v12l6-2v-5z'),
    erase: svg('<path fill="#ff91ac" d="m4 15 11-12 6 6-11 12Z"/><path fill="#cee7ff" d="m3 16 5-6 6 7-4 4H8Z"/><path d="M17 4a2 2 0 0 0-3 0L3 15a2 2 0 0 0 0 3l3 3h5l10-11a2 2 0 0 0 0-3zm-8 6 6 6m-4 5h10" stroke="#38476d" stroke-width="1.8" stroke-linejoin="round" stroke-linecap="round"/>'),
    plus: icon('M12 5v14M5 12h14'),
    check: icon('m4 12 5 5L20 6'),
    palette: svg('<path fill="#ce7045" d="M23 5c10 0 19 7 19 17 0 5-4 7-9 6-5-2-8 0-6 5s-1 8-6 8C10 41 3 33 3 23S11 5 23 5"/><path fill="#ffbf65" d="M23 3c10 0 19 7 19 16 0 5-4 8-9 6-6-2-10 1-7 6 2 6-1 8-6 8C10 39 3 31 3 21S11 3 23 3"/><path d="M5 18Q12 0 31 6" stroke="#ffdf86" stroke-width="3" stroke-linecap="round"/><circle cx="12" cy="27" r="4" fill="#7f53ff"/><circle cx="12" cy="16" r="4" fill="#3587ff"/><circle cx="22" cy="11" r="4" fill="#ff415d"/><circle cx="33" cy="15" r="4" fill="#08bf84"/><circle cx="21" cy="23" r="3.3" fill="white"/>','0 0 44 44'),
    brush: svg('<g transform="rotate(40 24 24)"><path d="M21 3Q25-2 28 4L27 26H21Z" fill="#ffbe37"/><path d="M25 2Q28 2 28 6L27 25H25Z" fill="#f98131"/><path d="M22 5V18" stroke="#fff095" stroke-width="2" stroke-linecap="round"/><path d="M19 22H29L30 30H18Z" fill="#cbebff"/><path d="M26 22H29L30 30H26Z" fill="#86a8dc"/><path d="M21 23V29" stroke="white" stroke-width="2"/><path d="M18 30H30C35 42 23 46 15 45C19 40 14 36 18 30" fill="#592a5b"/><path d="M17 35C22 33 23 40 30 36C28 43 21 45 15 45Q18 42 17 35" fill="var(--kp-brush,#ff5161)"/></g>', '0 0 48 48')
  };
  const landscape = svg(
    '<g fill="#fff" opacity=".55"><path d="M0 128q45-42 76 0 34-15 61 14 39 0 50 15H0ZM1056 90q-60-20-85 28-40-4-55 18h140Z"/>' +
    '<path d="M0 356q49-14 65 33 58-2 80 43 119-43 177 26 70-46 159 6 76-26 117 18 77-63 170-16 29-45 90-21 27-76 121-58 31-56 77-41v230H0Z"/></g>' +
    '<path fill="#fff" opacity=".75" d="M0 430q61-27 100 30 69-25 128 28 121-29 185 35 53-39 119 3 85-63 171-17 41-44 105-23 94-77 171-16 34-38 77-32v120H0Z"/>' +
    '<g stroke="#fff" stroke-width="3" stroke-linecap="round" stroke-dasharray="4 11" opacity=".88"><path d="M-14 345Q91 352 70 292C57 255 31 251 34 277S98 293 146 231M881 23Q936 90 991 52T1056 17"/></g>' +
    [[50,95,1.3],[85,192,.7],[32,215,.6],[1014,186,1.2],[990,318,.7],[74,414,1.2],[562,66,.8],[1034,398,.6],[568,454,1.3]].map(([x,y,s]) =>
      '<path transform="translate('+x+' '+y+') scale('+s+')" fill="#ffbf28" stroke="#fff" stroke-width="2" d="M0-15Q2-3 11 0 2 2 0 15-2 2-11 0-2-3 0-15Z"/>').join(''),
    '0 0 1056 526'
  ).replace('<svg ', '<svg preserveAspectRatio="none" ');
  const scenery = '<div class="kp-sky" aria-hidden="true">' + landscape + '<i></i><i></i><i></i></div>';

  function mount(ctx) {
    const {root, signal} = ctx;
    const puzzle = puzzles[ctx.level];
    const target = puzzle.picture.join('');
    const solution = target.toUpperCase();
    const holes = Array.from(target, (piece,i) => piece !== solution[i] ? i : -1).filter(i => i >= 0);
    const progress = [...target].map((c,i) => solution[i] === c ? c : '.');
    const history = [];
    let paint = loadDraft().slice();
    let free = false, mirror = false, won = false, done = 0;
    let puzzleColor = solution[holes[0]], paintColor = 'R';
    let size, grid, cells, tray, note, progressBar, counter;
    let stroke, hintTimer, winTimer;
    const ui = document.createElement('div');
    ui.className = 'kp-wrap';
    root.append(ui);
    const $ = selector => ui.querySelector(selector);
    const current = () => free ? paintColor : puzzleColor;
    const on = (node, type, fn) => node.addEventListener(type, fn, {signal});
    const fx = key => ctx.sound?.(key);

    function render() {
      clearTimeout(hintTimer);
      size = free ? paintSize : puzzle.picture.length;
      const options = free ? paintColors : challengeColors;
      ui.innerHTML = '<div class="kp-scene' + (free ? ' kp-studio' : '') + '">' +
        scenery + '<div class="kp-frame"><div class="kp-grid" role="group" aria-label="' +
        (free ? '自由画板' : puzzle.title) + '，方向键移动，空格涂色，数字键选颜色"></div></div>' +
        '<div class="kp-panel">' +
        (free ? '' : '<div class="kp-top"><div class="kp-sample" role="img" aria-label="完整图案"></div>' +
          '<div class="kp-track"><strong class="kp-counter"></strong><div class="kp-meter"><i></i></div></div></div>') +
        '<div class="kp-colors"><div class="kp-caption">' + icons.palette + '调色盘</div>' +
        '<div class="kp-swatches" role="group" aria-label="调色盘">' +
        [...options].map((c,i) => '<button type="button" data-kp-color="' + c + '" class="kp-swatch" style="--kp-c:' + colors[c][1] +
          '" aria-label="' + colors[c][0] + '" title="' + colors[c][0] + ' (' + (i+1)%10 + ')"><span>' +
          (c === '.' ? icons.erase : icons.check) + '</span><small>' + colors[c][0] + '</small></button>').join('') +
        '</div></div>' +
        '<div class="kp-note" role="status" aria-live="polite"></div>' +
        (free ? '<div class="kp-tools">' +
          [['undo','撤销'],['clear','清空'],['mirror','对称'],['export','保存图片']].map(([key,label]) =>
            '<button type="button" data-kp-tool="' + key + '">' + icons[key] + label + '</button>').join('') +
          '</div>' : '') +
        '<button type="button" class="kp-mode">' + (free ? icons.back + '返回闯关' : icons.brush + '自由画板') +
        '</button></div></div>';
      grid = $('.kp-grid');
      tray = $('.kp-swatches');
      note = $('.kp-note');
      ui.style.setProperty('--kp-n', size);
      const sample = $('.kp-sample');
      if (sample) {
        sample.innerHTML = [...solution].map(c => '<i style="background:' + (c === '.' ? 'transparent' : colors[c][1]) + '"></i>').join('');
        progressBar = $('.kp-meter i');
        counter = $('.kp-counter');
        updateProgress();
      }
      const board = free ? paint : progress;
      cells = board.map((color,i) => {
        const editable = free || (color === '.' && solution[i] !== '.');
        const cell = document.createElement(editable ? 'button' : 'div');
        cell.className = 'kp-cell';
        if (editable) {
          cell.type = 'button';
          cell.tabIndex = -1;
          cell.dataset.kpIndex = i;
          if (!free) {
            cell.classList.add('kp-hole');
            cell.innerHTML = icons.plus;
          }
        } else cell.setAttribute('aria-hidden', 'true');
        grid.append(cell);
        setCell(cell, i, color);
        return cell;
      });
      setFocus(free ? 0 : holes.find(i => progress[i] === '.'));
      chooseColor(current());
      if (free) {
        updateTools();
        feedback(paint.some(c => c !== '.') ? '画稿还在，接着画吧！' : '按住画笔，可以连着涂色');
      } else {
        feedback(won ? '完成啦，真漂亮！' : done ? '对照小图，点加号涂色' : '点加号，填上' + colors[current()][0]);
      }
    }

    function setCell(cell, i, c) {
      cell.classList.toggle('kp-painted', c !== '.');
      cell.style.setProperty('--kp-c', colors[c][1]);
      if (cell.tagName === 'BUTTON') {
        const label = c === '.' ? (free ? '空白' : '待填色') : colors[c][0];
        cell.setAttribute('aria-label', '第' + (Math.floor(i/size)+1) + '行第' + (i%size+1) + '列，' + label);
      }
    }
    function setFocus(i, move = false) {
      if (i == null) return;
      const previous = grid.querySelector('[tabindex="0"]');
      if (previous) previous.tabIndex = -1;
      cells[i].tabIndex = 0;
      if (move) cells[i].focus({preventScroll:true});
    }
    function updateProgress() {
      counter.innerHTML = won ? '完成啦！' : '还差 <b>' + (holes.length - done) + '</b> 格';
      progressBar.style.width = (100*done/holes.length) + '%';
    }
    function feedback(msg, kind = '') {
      note.textContent = msg;
      note.dataset.mood = kind;
    }
    function clearHint() {
      clearTimeout(hintTimer);
      tray.querySelector('.kp-hint')?.classList.remove('kp-hint');
    }
    function chooseColor(c) {
      if (free) paintColor = c;
      else puzzleColor = c;
      clearHint();
      for (const button of tray.children) {
        button.setAttribute('aria-pressed', String(button.dataset.kpColor === c));
      }
      ui.style.setProperty('--kp-brush', colors[c][1]);
    }
    function fill(i, byKeyboard) {
      if (won || progress[i] !== '.') return;
      const cell = cells[i], wanted = solution[i];
      if (wanted !== puzzleColor) {
        clearHint();
        feedback('再看看，试试' + colors[wanted][0] + '吧！', 'try');
        fx('oops');
        tray.querySelector('[data-kp-color="' + wanted + '"]').classList.add('kp-hint');
        hintTimer = setTimeout(clearHint, 3200);
        cell.classList.remove('kp-shake');
        void cell.offsetWidth;
        cell.classList.add('kp-shake');
        return;
      }
      clearHint();
      progress[i] = wanted;
      done++;
      won = done === holes.length;
      cell.classList.remove('kp-hole', 'kp-shake');
      cell.classList.add('kp-grow');
      cell.replaceChildren();
      setCell(cell, i, wanted);
      cell.disabled = true;
      cell.tabIndex = -1;
      updateProgress();
      fx(won ? 'pop' : 'good');
      if (!won) {
        const left = holes.filter(n => progress[n] === '.');
        const next = left.find(n => solution[n] === puzzleColor) ?? left[0];
        setFocus(next, byKeyboard);
        feedback(left.length === 1 ? '加油，最后一格！' : solution[next] === puzzleColor ?
          '对啦，再找一个' + colors[puzzleColor][0] : '真棒！换个颜色试试', 'good');
        return;
      }
      feedback('图案亮起来啦！', 'good');
      grid.classList.add('kp-win');
      $('.kp-mode').disabled = true;
      winTimer = setTimeout(() => {
        if (signal.aborted) return;
        $('.kp-mode').disabled = false;
        ctx.win(puzzle.fact);
      }, window.matchMedia('(prefers-reduced-motion: reduce)').matches ? 180 : 800);
    }

    // One drag is one undo step, even when a stroke crosses the mirror line.
    function updateTools() {
      $('[data-kp-tool=undo]').disabled = !history.length;
      $('[data-kp-tool=mirror]').setAttribute('aria-pressed', String(mirror));
      grid.classList.toggle('kp-mirror', mirror);
      const empty = !paint.some(c => c !== '.');
      $('[data-kp-tool=clear]').disabled = empty;
      $('[data-kp-tool=export]').disabled = empty;
    }
    function saveDraft(message) {
      draft = paint.slice();
      try {
        localStorage.setItem(draftKey, paint.join(''));
        feedback(message || '已在本机保存画稿', 'good');
      } catch {
        feedback('只能临时保留，记得保存图片哦', 'try');
      }
    }
    function remember(before, message) {
      history.push(before);
      if (history.length > 120) history.shift();
      updateTools();
      saveDraft(message);
    }
    function dab(i) {
      if (paint[i] === stroke.color) return;
      paint[i] = stroke.color;
      setCell(cells[i], i, stroke.color);
      if (!stroke.changed) fx('tap');
      stroke.changed = true;
    }
    function dragTo(i) {
      const from = stroke.last ?? i;
      const x = from % size, y = Math.floor(from / size);
      const dx = i % size - x, dy = Math.floor(i / size) - y;
      const steps = Math.max(1, Math.abs(dx), Math.abs(dy));
      for (let k = 1; k <= steps; k++) {
        const col = x + Math.round(dx*k/steps);
        const offset = size * (y + Math.round(dy*k/steps));
        dab(offset + col);
        if (mirror) dab(offset + size - 1 - col);
      }
      stroke.last = i;
    }
    function beginStroke(i, pointerId = null) {
      stroke = {pointerId, before: paint.slice(), color: paintColor, changed: false};
      dragTo(i);
    }
    function finishStroke() {
      if (!stroke) return;
      if (stroke.changed) remember(stroke.before);
      stroke = null;
    }
    function applyPaint(next) {
      paint = next;
      paint.forEach((c,i) => setCell(cells[i], i, c));
      updateTools();
    }
    function exportPNG() {
      const canvas = document.createElement('canvas');
      canvas.width = canvas.height = 1200;
      const pen = canvas.getContext('2d');
      const scale = canvas.width / paintSize;
      paint.forEach((c,i) => {
        pen.fillStyle = colors[c][1];
        pen.fillRect((i%paintSize)*scale, Math.floor(i/paintSize)*scale, scale, scale);
      });
      const link = document.createElement('a');
      link.download = '我的像素画.png';
      link.href = canvas.toDataURL('image/png');
      link.click();
      feedback('图片准备好啦，去下载里看看吧！', 'good');
    }
    function tool(action) {
      if (action === 'undo') {
        if (!history.length) return;
        applyPaint(history.pop());
        saveDraft('已撤销上一步');
      } else if (action === 'clear') {
        const before = paint;
        applyPaint(Array(paint.length).fill('.'));
        remember(before, '画板清空了，点撤销可以恢复');
      } else if (action === 'mirror') {
        mirror = !mirror;
        updateTools();
        feedback(mirror ? '左右一起画！' : '已关掉对称画笔');
      } else if (action === 'export') exportPNG();
      fx('tap');
    }

    on(ui, 'pointerdown', e => {
      const button = e.target.closest('[data-kp-index]');
      if (!free || !button || e.button !== 0 || !e.isPrimary || stroke) return;
      grid.setPointerCapture(e.pointerId);
      const i = Number(button.dataset.kpIndex);
      setFocus(i);
      beginStroke(i, e.pointerId);
    });
    on(ui, 'pointermove', e => {
      if (stroke?.pointerId !== e.pointerId) return;
      const rect = grid.getBoundingClientRect();
      const x = Math.floor((e.clientX-rect.left)*size/rect.width);
      const y = Math.floor((e.clientY-rect.top)*size/rect.height);
      if (x < 0 || x >= size || y < 0 || y >= size) stroke.last = null;
      else if (stroke.last !== y*size+x) dragTo(y*size+x);
    });
    for (const name of ['pointerup','pointercancel','lostpointercapture']) {
      on(ui, name, e => { if (stroke?.pointerId === e.pointerId) finishStroke(); });
    }
    on(ui, 'click', e => {
      const button = e.target.closest('button');
      if (!button || button.disabled || stroke) return;
      const {kpIndex, kpColor, kpTool} = button.dataset;
      if (kpColor) {
        chooseColor(kpColor);
        feedback(kpColor === '.' ? '点一下，擦掉这一格' : '选好了' + colors[kpColor][0] + '！');
        fx('tap');
      } else if (kpIndex != null) {
        if (!free) fill(Number(kpIndex), e.detail === 0);
        else if (!e.detail) {
          beginStroke(Number(kpIndex));
          finishStroke();
        }
      } else if (kpTool && free) tool(kpTool);
      else if (button.classList.contains('kp-mode')) {
        free = !free;
        fx('tap');
        ctx.setIntro(free ? studioIntro : null);
        render();
        $('.kp-mode').focus({preventScroll:true});
      }
    });
    on(ui, 'keydown', e => {
      if (stroke || e.altKey) return;
      if (e.ctrlKey || e.metaKey) {
        if (free && e.key.toLowerCase() === 'z' && !e.shiftKey) {
          e.preventDefault();
          tool('undo');
        }
        return;
      }
      if (/^\d$/.test(e.key)) {
        const swatch = tray.children[(Number(e.key)+9)%10];
        if (swatch) { e.preventDefault(); swatch.click(); }
        return;
      }
      if (!e.target.hasAttribute('data-kp-index')) return;
      const deltas = {ArrowLeft:-1, ArrowRight:1, ArrowUp:-size, ArrowDown:size};
      const step = deltas[e.key];
      if (!step) return;
      e.preventDefault();
      const i = Number(e.target.dataset.kpIndex);
      if (free) {
        const next = i + step;
        if (next < 0 || next >= paint.length || (Math.abs(step) === 1 && Math.floor(next/size) !== Math.floor(i/size))) return;
        setFocus(next, true);
      } else {
        const available = holes.filter(n => progress[n] === '.');
        const order = step > 0 ? available : available.slice().reverse();
        const sameLine = n => Math.abs(step) === 1 ? Math.floor(n/size) === Math.floor(i/size) : n%size === i%size;
        setFocus(order.find(n => (n-i)*step > 0 && sameLine(n)) ?? order.find(n => (n-i)*step > 0) ?? order[0], true);
      }
    });
    signal.addEventListener('abort', () => {
      clearTimeout(winTimer);
      clearTimeout(hintTimer);
      finishStroke();
      ui.remove();
    }, {once:true});
    render();
  }

  (window.ZhiyuGames ||= {}).pixel = {
    levels: puzzles.map(({title,goal,tip}) => ({title,goal,tip})),
    mount
  };
})();
