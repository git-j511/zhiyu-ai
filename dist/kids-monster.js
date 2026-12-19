(() => {
  'use strict';

  const levels = [
    {title: '小怪兽回家', goal: '看看屋里的小伙伴，点小屋送怪兽回家。', tip: '太阳屋里有小角，月亮屋里有绿芽。也能把怪兽拖进小屋！'},
    {title: '换了新外套', goal: '毛色变啦！教 AI 看头顶找家。', tip: '只看头顶。长小角的去太阳屋，长绿芽的去月亮屋。'},
    {title: '眨眨大眼睛', goal: '数一数眼睛，给小怪兽找同伴。', tip: '一只眼睛住太阳屋，两只眼睛住月亮屋。'},
    {title: '肚皮上的秘密', goal: '比一比肚皮上的图案，教 AI 分两家。', tip: '找肚皮上的小图案。星星住太阳屋，爱心住月亮屋。'},
    {title: '教 AI 改错', goal: '这次按肚皮图案分家，帮 AI 检查它的猜想。', tip: '两个家的图案换啦！爱心住太阳屋，星星住月亮屋。AI 可能看错线索哦。'},
    {title: '两条小暗号', goal: '有小角又有两只眼，才能住进太阳屋。', tip: '先找小角，再数眼睛。少一条就去月亮屋。'}
  ];
  const names = ['太阳屋','月亮屋'];
  const colors = ['橙色','紫色','蓝色','粉色','绿色'];
  const coat = [
    ['#ffe683','#ffae37','#fa751e','#d74619','#ffe98a'],
    ['#f7d8ff','#c596ff','#8e61ed','#5534af','#eddcff'],
    ['#ccfbff','#70e0ff','#299df4','#1560bd','#b7f4ff'],
    ['#ffdeef','#ff9dc3','#f65d90','#c3326d','#ffddeb'],
    ['#f6ffad','#bce95d','#53c569','#118068','#eaffad']
  ];
  const m = (fur,head,eyes=2,mark=0,mood=0) => ({fur,head,eyes,mark,mood});
  const rounds = [
    {
      examples: [[m(0,0)],[m(1,1,2,0,1)]],
      visitors: [m(0,0,2,0,1),m(1,1,2,0,2),m(1,1),m(0,0,2,0,3)],
      check: m(1,1,2,0,3), label: x=>x.head,
      invite: '谁和我长得像？', clues: ['小角住太阳屋','绿芽住月亮屋'],
      lesson: '告诉 AI 每只怪兽住哪儿，就是给例子贴标签。'
    },
    {
      examples: [[m(0,0)],[m(1,1,2,0,2)]],
      visitors: [m(0,1,2,0,1),m(1,0,2,0,3),m(2,0),m(3,1,2,0,1)],
      check: m(4,0,2,0,1), label: x=>x.head,
      invite: '换了颜色，还认识我吗？', clues: ['看头顶，我有小角','看头顶，我有绿芽'],
      lesson: '同样的颜色也能住不同的家。多看几种例子，AI 才能找对线索。'
    },
    {
      examples: [[m(3,1,1),m(2,0,1,0,1)],[m(3,0),m(2,1,2,0,1)]],
      visitors: [m(4,0,2,0,1),m(0,1,1,0,1),m(1,0,1,0,2),m(0,0),m(3,1,2,0,3)],
      check: m(4,1,1), label: x=>x.eyes-1,
      invite: '数数我的大眼睛', clues: ['一只眼，找太阳屋','两只眼，找月亮屋'],
      lesson: '眼睛的数量是一种特征，AI 可以用它来分类。'
    },
    {
      examples: [[m(1,1,1,1),m(2,0,2,1,1)],[m(1,0,2,2,1),m(2,1,1,2)]],
      visitors: [m(0,1,2,1,1),m(4,1,1,2),m(3,0,2,1,3),m(0,0,2,2,2),m(2,1,2,1)],
      check: m(1,1,2,2,1), label: x=>x.mark-1,
      invite: '我的肚皮上藏着什么？', clues: ['小星星住太阳屋','小爱心住月亮屋'],
      lesson: '有些特征对分家没用。只看图案，就能分清这两家。'
    },
    {
      examples: [[m(0,1,2,2),m(0,0,1,2,1)],[m(1,0,1,1,1),m(1,1,2,1)]],
      visitors: [m(1,0,2,2,2),m(0,1,2,1),m(2,0,1,1,3),m(4,1,2,2,1),m(3,1,1,1)],
      check: m(2,0,2,2,3), label: x=>2-x.mark,
      clues: ['爱心住太阳屋哦','星星住月亮屋哦'],
      lesson: '一只带爱心的紫怪兽，帮 AI 发现看颜色会猜错。这样的例子叫反例。'
    },
    {
      examples: [[m(0,0,2,0,1),m(1,0)],[m(0,1,2),m(1,0,1,0,1)]],
      visitors: [m(1,1,2,0,1),m(4,0,2,0,3),m(2,0,1),m(0,1,1,0,1),m(3,0,2)],
      check: m(2,0,2,0,1), label: x=>Number(x.head!==0 || x.eyes!==2),
      invite: '小角、两只眼，都有吗？', clues: ['两条都齐啦，去太阳屋','少一条也要去月亮屋'],
      lesson: '一条线索不够时，AI 可以接着看下一条，再决定分到哪一组。'
    }
  ];

  // A small categorical decision tree. Split on the feature with the
  // lowest weighted Gini impurity. Equal scores keep the first candidate.
  const features = ['head','eyes','fur','mark'];
  const featureWords = {fur:'毛色',head:'头顶',eyes:'眼睛',mark:'肚皮'};
  function train(rows, keys=features) {
    const count = rows.reduce((n,r)=>n+r.home,0);
    const node = {home: Number(2*count>rows.length)};
    if (!count || count===rows.length || !keys.length) return node;
    let best = Infinity;
    for (const key of keys) {
      const parts = new Map();
      for (const r of rows) {
        const v = r.monster[key];
        if (!parts.has(v)) parts.set(v,[]);
        parts.get(v).push(r);
      }
      if (parts.size<2) continue;
      let score = 0;
      for (const group of parts.values()) {
        const n = group.reduce((s,r)=>s+r.home,0);
        score += 2*n*(group.length-n)/group.length;
      }
      if (score<best) {
        node.key = key;
        node.parts = parts;
        best = score;
      }
    }
    if (node.parts) {
      for (const [value,group] of node.parts) {
        node.parts.set(value,train(group,keys.filter(k=>k!==node.key)));
      }
    }
    return node;
  }
  function guess(tree, monster) {
    const path = [];
    while (tree.parts && tree.parts.has(monster[tree.key])) {
      path.push(tree.key);
      tree = tree.parts.get(monster[tree.key]);
    }
    return {home:tree.home, path};
  }

  const svg = (box,art,extra='')=>`<svg xmlns="http://www.w3.org/2000/svg" viewBox="${box}" aria-hidden="true" focusable="false" ${extra}>${art}</svg>`;
  const sym = piece=>piece+`<g transform="translate(240 0) scale(-1 1)">${piece}</g>`;
  let serial = 0;
  function gradients(id,defs) {
    return '<defs>'+Object.entries(defs).map(([name,[mode,...inks]])=>{
      const kind = mode==='r'?'radialGradient':'linearGradient';
      const pos = mode==='r'?'cx=".4" cy=".24" r=".78"':mode==='d'?'x2="1" y2="1"':'x2="0" y2="1"';
      return `<${kind} id="${id}-${name}" ${pos}>${inks.map((ink,n)=>`<stop offset="${n/(inks.length-1)}" stop-color="${ink}"/>`).join('')}</${kind}>`;
    }).join('')+'</defs>';
  }
  const paint = id=>name=>`url(#${id}-${name})`;
  const description = a=>colors[a.fur]+(a.head?'、头顶绿芽':'、头顶小角')+(a.eyes===1?'、一只眼睛':'、两只眼睛')+['','、星星肚皮','、爱心肚皮'][a.mark];
  function monster(a) {
    const id = 'km-f'+(++serial), p = paint(id);
    const [light,middle,edge,dark,belly] = coat[a.fur];
    const defs = gradients(id,{
      fur:['r',light,middle,edge,dark], foot:['r',middle,edge,dark],
      tummy:['v','#fff8df',belly], horn:['d','#fff','#fffad0','#edbc7a'],
      leaf:['d','#ecff79','#8ee333','#25b24d','#107943'],
      eye:['v','#392745','#1d1737','#31254d','#705187'],
      star:['v','#fff794','#ffd233','#ff950c'],heart:['v','#ff7694','#ed2461']
    });
    const top = a.head ? `
      <path d="M120 63Q120 32 130 23" fill="none" stroke="#287d49" stroke-width="8" stroke-linecap="round"/>
      <g fill="${p('leaf')}" stroke="#25874d" stroke-linejoin="round" stroke-width="2.3">
        <path d="M122 37Q97 49 79 13Q119 6 122 37Z"/>
        <path d="M123 34Q122 2 171 5Q162 40 123 34Z"/>
      </g>
      <path d="M123 36Q110 22 93 19M126 33Q137 20 155 13" fill="none" stroke="#f7ffb7" stroke-width="3" opacity=".68" stroke-linecap="round"/>`
      : sym(`<g transform="rotate(-13 63 54)">
          <path d="M47 71Q36 52 52 18Q56 10 61 18Q65 37 86 50Q88 68 47 71Z" fill="${p('horn')}" stroke="#c28a50" stroke-width="2.3"/>
          <path d="M50 40Q59 41 66 33M46 56Q66 57 76 43" fill="none" stroke="#e2ae60" stroke-width="3" opacity=".58"/>
        </g>`);
    const arm = `<path d="M40 134C23 117 5 120 6 133Q8 154 42 163Z" fill="${p('foot')}" stroke="${dark}" stroke-width="2.3"/>`;
    const feet = sym(`<ellipse cx="76" cy="214" rx="24" ry="17" transform="rotate(-11 76 214)" stroke="${dark}" stroke-width="2.3" fill="${p('foot')}"/>`);
    const fur = `
      <path d="M120 45Q100 35 98 43L102 46Q67 40 46 73L39 70Q40 80 34 87Q22 100 27 122L18 119Q18 136 26 144Q18 166 38 185L32 188Q44 203 60 201Q68 216 100 213Q112 220 127 216Q153 222 175 204Q199 205 208 187L202 187Q221 167 214 148Q224 139 222 124L214 127Q221 107 208 89L210 77L202 81Q186 46 146 46L155 39Q134 35 120 45Z"
        fill="${p('fur')}" stroke="${dark}" stroke-width="2.5" stroke-linejoin="round"/>
      <path d="M44 97Q55 61 92 59L87 63Q103 63 114 58M127 53L140 48" stroke="#fffbe9" opacity=".45" fill="none" stroke-width="6" stroke-linecap="round"/>
      <path d="M48 172Q61 201 90 201L86 196Q120 213 153 197L150 201Q182 199 194 170Q174 212 119 211Q69 211 48 172Z" fill="${edge}"/>
      <ellipse cx="120" cy="183" rx="${a.mark?52:45}" ry="${a.mark?31:29}" fill="${p('tummy')}" opacity="${a.mark?1:.77}"/>
      ${sym(`<ellipse cx="58" cy="138" rx="15" ry="8.5" fill="#ff6080" opacity=".67"/>
        <path d="M52 136L50 139M59 136L57 139" stroke="#fff" opacity=".65" stroke-linecap="round" stroke-width="2.7"/>`)}`;
    const eye = (x,y,s)=>`
      <g transform="translate(${x} ${y}) scale(${s})">
        <ellipse rx="26" ry="29" cy="1" fill="${dark}" opacity=".52"/>
        <ellipse rx="25" ry="28" fill="#fff"/>
        <ellipse rx="20.3" ry="23.7" cx="${x<120?3:x>120?-3:0}" fill="${p('eye')}"/>
        <circle r="7.4" cx="-6" cy="-10" fill="#fff"/><circle r="3.1" cx="7.5" cy="7" fill="#fff"/>
      </g>`;
    const eyes = a.eyes===1?eye(120,103,1.37):eye(83,108,1)+eye(157,108,1);
    const mouth = [
      '<path d="M108 141Q120 159 132 141" fill="none" stroke="#44203c" stroke-linecap="round" stroke-width="5"/>',
      '<path d="M105 138Q120 141 135 138Q132 159 120 159Q108 159 105 138" fill="#4e2137" stroke="#441938" stroke-width="3" stroke-linejoin="round"/><path d="M111 152Q120 144 129 152Q120 163 111 152" fill="#ff7385"/><path d="M110 139L116 140L113 146Z" fill="#fff"/>',
      '<ellipse cx="120" cy="147" rx="7" ry="8" fill="#471e38"/><ellipse cx="120" cy="151" rx="4.2" ry="2.6" fill="#ff8b99"/>',
      '<path d="M102 142Q110 153 120 142Q130 153 138 142" stroke="#4a2041" stroke-width="4.6" stroke-linejoin="round" stroke-linecap="round" fill="none"/>'
    ][a.mood];
    const mark = !a.mark?'':a.mark===1?
      `<path d="M120 159L129 174L147 177L134 190L136 207L120 199L104 207L106 190L93 177L111 174Z" fill="${p('star')}" stroke="#ab5708" stroke-linejoin="round" stroke-width="3.6"/>`:
      `<path d="M120 171C101 151 78 179 120 206C162 179 139 151 120 171Z" fill="${p('heart')}" stroke="#bd284c" stroke-width="3.6"/><path d="M105 176Q107 171 112 172" stroke="#ffd8eb" fill="none" stroke-linecap="round" stroke-width="3.6"/>`;
    return svg('0 0 240 240',defs+top+feet+`<g transform="rotate(${[0,24,-24,10][a.mood]} 37 145)">${arm}</g>
      <g transform="translate(240 0) scale(-1 1) rotate(${[9,-21,20,26][a.mood]} 37 145)">${arm}</g>`+fur+eyes+mouth+mark,'class="km-friend"');
  }

  const flower = (x,y,r=1,c='#fff')=>`<g transform="translate(${x} ${y}) scale(${r})">
    ${[0,72,144,216,288].map(a=>`<ellipse cy="-5" rx="3.6" ry="5.4" fill="${c}" transform="rotate(${a})"/>`).join('')}
    <circle r="4" fill="#ffa925"/><circle cx="-.9" cy="-.9" r="2.6" fill="#ffea68"/></g>`;
  const star = (x,y,r)=>`<path transform="translate(${x} ${y}) scale(${r})" d="M0 -13Q2 -2 10 0Q2 2 0 13Q-2 2 -10 0Q-2 -2 0 -13" fill="#fffdeb"/>`;
  function cottage(i) {
    const id = 'km-h'+(++serial),p=paint(id);
    const roof = i?['#a2ebff','#65afff','#4272ee','#4853bf']:['#fff79c','#ffca45','#ff9830','#ed672c'];
    const stroke = i?'#364f9e':'#b75a30';
    const marker = i?
      '<path d="M124 27A19 19 0 1 0 140 54Q110 56 124 27Z" fill="#fff790" stroke="#fff" stroke-linejoin="round" stroke-width="1.8"/>'+star(133,37,.61):
      '<g stroke="#fff" stroke-width="4.4" stroke-linecap="round">'+Array.from({length:8},(_,j)=>`<path d="M120 26V30" transform="rotate(${j*45} 120 46)"/>`).join('')+'</g><circle cx="120" cy="46" r="12" fill="#fff874" stroke="#fff" stroke-width="3"/>';
    const defs=gradients(id,{
      cap:['r',...roof],wall:['v','#fff1b9','#fffbdc','#ffd7a5'],
      room:['v',...(i?['#344184','#788ac4','#bfc9fa']:['#85402b','#dc8950','#ffda8e'])],
      bush:['v','#cef45a','#50c866','#219559']
    });
    return svg('0 0 240 238',defs+`
      <ellipse cx="120" cy="217" rx="117" ry="17" fill="#438853" opacity=".25"/>
      <path d="M29 75Q15 144 25 209Q117 232 215 209Q225 144 211 75Z" fill="${p('wall')}" stroke="#ce8756" stroke-width="2.6"/>
      <path d="M24 80L216 80L217 119Q204 128 182 116Q166 131 144 120Q120 133 95 120Q75 131 56 116Q35 130 23 120Z" fill="#e3ab62" opacity=".6"/>
      <path d="M37 211V158Q41 99 120 99Q199 99 203 158V211Z" fill="${p('room')}" stroke="#d58346" stroke-width="5"/>
      <path d="M40 183V156Q44 101 120 101Q196 101 200 156V183" fill="none" stroke="#fff9ce" stroke-width="4"/>
      <path d="M8 86Q29 48 75 33Q118 17 165 33Q211 48 232 86L231 101Q217 119 193 106Q177 122 151 109Q120 122 89 109Q63 122 47 106Q23 119 9 101Z" fill="${stroke}"/>
      <path d="M8 85Q18 48 72 28Q120 10 168 28Q222 48 232 85C240 106 208 113 194 95C190 107 163 112 151 96C146 111 95 111 89 96C77 112 50 107 46 95C32 113 0 106 8 85Z" fill="${p('cap')}" stroke="${stroke}" stroke-width="2.6" stroke-linejoin="round"/>
      <path d="M23 78Q33 60 59 48M64 45L71 42" stroke="#fff" stroke-opacity=".7" stroke-width="5" fill="none" stroke-linecap="round"/>
      ${sym(`<path d="M46 95Q46 67 84 39M89 96L95 69" fill="none" opacity=".35" stroke="${stroke}" stroke-width="2.8" stroke-linecap="round"/>
        <ellipse fill="#fff" opacity=".36" cx="67" cy="76" rx="10" ry="7" transform="rotate(-30 67 76)"/>`)}
      <circle cx="120" cy="49" r="32" fill="${stroke}" opacity=".65"/>
      <circle cx="120" cy="46" r="31" fill="${i?'#4654bc':'#ff9325'}" stroke="#fff3c6" stroke-width="6"/>
      ${marker}
      ${sym(`<path d="M51 213C22 218 -4 214 4 191Q7 181 16 183Q21 154 41 174Q58 168 59 191Z" fill="${p('bush')}"/>`)}
      ${flower(19,192,.86)}${flower(31,179,.65,'#fff470')}${flower(218,185,1,'#ff96ad')}${flower(224,200,.6)}`);
  }

  function garden() {
    const id = 'km-g'+(++serial),p=paint(id);
    const defs=gradients(id,{
      sky:['r','#fffede','#dcffda','#94ead2','#59cec2'],
      trail:['v','#f8ffc5','#e1ff9a','#afe474'],
      tuft:['d','#c1f675','#57ce75','#14a771'], tree:['d','#62d99d','#2ebd91','#1ba28a'],
      near:['d','#2ac186','#009477','#006a66'],leaf:['d','#f7ff99','#a7ef4f','#32ba68']
    });
    const grove = `
      <path d="M-10 376Q80 211 35 -20H171Q101 186 129 224L217 40L257 19Q150 243 215 340" fill="#339977" opacity=".18"/>
      <path d="M174 349Q239 169 306 -10H341L278 126L431 -12H449Q266 144 271 322" fill="#59be96" opacity=".16"/>
      <path d="M-10 330V224Q31 165 92 191Q153 133 216 216Q264 174 304 241Q411 205 444 337" fill="#68cf9b" opacity=".52"/>
      <path d="M-10 355V162Q33 112 66 195Q128 190 131 246Q208 207 237 279Q274 245 326 292Q407 264 446 352" fill="${p('tuft')}" opacity=".77"/>
      <path d="M-10 193Q36 194 54 105Q125 121 168 44Q205 73 222 29Q288 59 317 -10H-10" fill="${p('tree')}" opacity=".62"/>
      <path d="M-10 157Q36 120 26 67Q94 88 109 17Q142 34 203 -12H-10" fill="${p('near')}" opacity=".7"/>
      ${[[132,128,4],[34,138,7],[224,115,9],[358,195,10],[157,91,4],[417,42,13],[338,112,6],[69,212,13],[297,45,6]].map(([x,y,r])=>`<circle cx="${x}" cy="${y}" r="${r}" fill="#fbffdb" opacity=".56"/>`).join('')}`;
    const bush = (x,y,s,a,k)=>`<g transform="translate(${x} ${y}) rotate(${a}) scale(${s})">
      <path d="M0 4C-35 -10 -25 -54 9 -75C32 -33 21 -5 0 4Z" fill="${p(k)}"/>
      <path d="M0 4Q-5 -20 7 -59" fill="none" stroke="#ffffbc" stroke-opacity=".46" stroke-width="2.6" stroke-linecap="round"/></g>`;
    const front = `
      <path d="M-12 522V415Q35 409 77 457Q137 429 153 487Q177 463 217 501Q282 492 290 522" fill="${p('tuft')}"/>
      ${bush(17,486,1.63,20,'near')}${bush(105,508,1.18,50,'tuft')}${bush(123,517,.9,26,'leaf')}${bush(25,483,1.1,53,'leaf')}${bush(78,506,1,-8,'tuft')}
      ${bush(45,97,1.11,155,'tuft')}${bush(87,27,1.6,123,'leaf')}${bush(28,34,1.35,142,'near')}${bush(149,9,.92,111,'tuft')}
      ${bush(22,524,1.3,-8,'near')}${bush(40,530,1.1,36,'tuft')}${bush(101,522,.95,-33,'near')}
      ${flower(93,475,1.3)}${flower(45,493,.9,'#ffe654')}${flower(68,461,.74,'#ff88a5')}${flower(196,490,.88)}
      ${star(280,100,1)}${star(133,185,1.32)}${star(395,150,.72)}${star(62,240,.66)}${star(207,46,.7)}`;
    const sides = part=>part+`<g transform="translate(1040 0) scale(-1 1)">${part}</g>`;
    return svg('0 0 1040 518',defs+`
      <path fill="${p('sky')}" d="M0 0H1040V518H0Z"/>
      ${sides(grove)}
      <path d="M0 347Q180 277 483 311Q730 262 1040 313V518H0Z" fill="#8adc7d"/>
      <path d="M0 367Q244 296 513 322Q761 286 1040 369V518H0Z" fill="${p('trail')}"/>
      <path d="M353 0L211 349L296 345L392 0ZM416 0L357 297H381L436 0ZM665 0L522 322H633L715 0" fill="white" opacity=".17"/>
      ${sides(front)}
      ${Array.from({length:69},(_,j)=>{
        const x = j*383%1035, y = 339+j*263%174;
        return j%6===0?flower(x,y,.46+j%5*.06,j%4?'#fff':'#fff488'):`<path d="M${x} ${y}l10 -5l-2 5l14 -3l-10 7Z" fill="${j%3?'#68bf58':'#fffecd'}" opacity=".5"/>`;
      }).join('')}`, 'preserveAspectRatio="none" class="km-garden"');
  }
  const stone = svg('0 0 280 79',`
    <ellipse cx="140" cy="45" rx="138" ry="31" fill="#397d4d" opacity=".24"/>
    <ellipse cx="140" cy="39" rx="128" ry="30" fill="#549c41"/>
    <ellipse cx="140" cy="32" rx="131" ry="30" fill="#c0e352" stroke="#fffdd4" stroke-width="3"/>
    <ellipse cx="140" cy="29" rx="113" ry="22" fill="#e1fb80"/>
    <ellipse cx="140" cy="29" rx="75" ry="14" fill="#599244" opacity=".37"/>
    ${flower(33,37,.72)}${flower(229,47,.6,'#fff')}${flower(244,39,.88,'#ff90ac')}`, 'class="km-stone"');
  const bot = svg('0 0 54 54',`
    <path d="M27 18V7" stroke="#1266da" stroke-width="3"/><circle cx="27" cy="7" r="5" fill="#4184ff"/>
    <rect x="1" y="23" width="52" height="16" rx="7" fill="#2570e7"/>
    <rect x="6" y="13" width="42" height="34" rx="16" fill="#eef9ff" stroke="#498fff" stroke-width="2"/>
    <rect x="10" y="18" width="34" height="24" rx="11" fill="#123563"/>
    <path d="M19 26V30M35 26V30M24 34Q27 37 30 34" fill="none" stroke="#63edff" stroke-width="3.5" stroke-linecap="round"/>`, 'class="km-bot"');
  const paw = svg('0 0 32 32',`<g fill="currentColor"><ellipse cx="5" cy="13" rx="3.6" ry="4.7" transform="rotate(-22 5 13)"/>
    <ellipse cx="11.5" cy="6.5" rx="3.6" ry="4.7"/><ellipse cx="20.5" cy="6.5" rx="3.6" ry="4.7"/>
    <ellipse cx="27" cy="13" rx="3.6" ry="4.7" transform="rotate(22 27 13)"/>
    <path d="M16 13C20 13 28 22 26 26Q24 31 19 29Q16 28 13 29Q8 31 6 26C4 22 12 13 16 13Z"/></g>`);

  function mount(ctx) {
    const {root,level,signal} = ctx;
    if (signal.aborted) return;
    const round = rounds[level];
    const examples = round.examples.map(group=>group.slice());
    const rows = examples.flatMap((group,home)=>group.map(monster=>({monster,home})));
    const total = round.visitors.length;
    const timers = new Set();
    const reduced = window.matchMedia('(prefers-reduced-motion: reduce)');
    let count = 0, drag = null, ended = false;
    const sound = key=>ctx.sound?.(key);
    const later = (ms,fn)=>{
      const id = setTimeout(()=>{
        timers.delete(id);
        if (!signal.aborted) fn();
      },ms);
      timers.add(id);
    };
    root.innerHTML = `<section class="km-board" aria-label="怪兽花园">
      <div class="km-scene">
        ${garden()}
        <div class="km-bubble" role="status" aria-atomic="true">${bot}<span></span></div>
        <div class="km-score">${paw}<span>0</span> / ${total}</div>
        <div class="km-patch">${stone}<div class="km-guest" role="img"></div></div>
        ${names.map((name,i)=>`<button type="button" class="km-home" data-house="${i}">
          ${cottage(i)}<span class="km-room"></span><span class="km-sign">${name}</span>
          <span class="km-burst" aria-hidden="true">${svg('0 0 240 220',star(29,72,1.65)+star(209,43,1.2)+star(189,23,.9)+star(194,156,1.5)+star(53,157,1.2))}</span>
        </button>`).join('')}
        <div class="km-how">拖动怪兽，或点一下小屋</div>
      </div>
    </section>`;
    const board = root.querySelector('.km-board');
    const guest = board.querySelector('.km-guest');
    const bubble = board.querySelector('.km-bubble');
    const score = board.querySelector('.km-score span');
    const how = board.querySelector('.km-how');
    const homes = Array.from(board.querySelectorAll('.km-home'));
    const ready = ()=>board.dataset.ready==='yes' && !signal.aborted;
    function allowChoice(value) {
      board.dataset.ready = value?'yes':'no';
      homes.forEach(h=>h.setAttribute('aria-disabled',String(!value)));
    }
    function residents(home) {
      const group = examples[home];
      homes[home].querySelector('.km-room').innerHTML = group.map(monster).join('');
      homes[home].setAttribute('aria-label',names[home]+'，住着'+group.map(description).join('和'));
    }
    function message(text,mode='',speak=false) {
      bubble.className = 'km-bubble '+mode;
      bubble.querySelector('span').textContent = text;
      if (speak) ctx.say?.(text);
    }
    function show(a) {
      guest.className = 'km-guest';
      guest.style.transform = '';
      guest.style.removeProperty('--km-start');
      guest.innerHTML = monster(a);
      guest.setAttribute('aria-label','等你帮忙的小怪兽，'+description(a));
      homes.forEach(h=>h.classList.remove('km-welcome','km-oops'));
    }
    function next() {
      const a = round.visitors[count];
      show(a);
      if (level===4) {
        const answer = guess(train(rows),a);
        message(`看${featureWords[answer.path[0]]}，我猜${names[answer.home]}！`,'km-thinking');
        how.textContent = 'AI 猜对了吗？点正确的小屋';
      } else {
        message(round.invite);
      }
      allowChoice(true);
    }
    function land(a,home,auto) {
      const target = homes[home];
      const from = guest.parentNode.getBoundingClientRect();
      const to = target.getBoundingClientRect();
      guest.style.setProperty('--km-x',(to.left+to.width/2-from.left-from.width/2)+'px');
      guest.style.setProperty('--km-y',(to.top+to.height*.63-from.top-from.height/2)+'px');
      guest.className = 'km-guest km-flying';
      const ms = reduced.matches?80:470;
      later(ms,()=>{
        target.classList.add('km-welcome');
        const group = examples[home];
        group[1] = a;
        residents(home);
        sound('pop');
        if (auto) {
          how.textContent = 'AI 也送对啦！';
          later(760,()=>{
            if (!ended) {
              ended=true;
              ctx.win(round.lesson);
            }
          });
        } else {
          count++;
          score.textContent = count;
          later(level===4 && count===1?850:290,()=>count===total?testAI():next());
        }
      });
    }
    function testAI() {
      // An unseen visitor is routed solely by the tree trained on the
      // examples and the child's confirmed labels.
      const a = round.check;
      const answer = guess(train(rows),a);
      show(a);
      const clue = answer.path.map(k=>featureWords[k]).join('和');
      how.textContent = '轮到 AI 自己试一试';
      message(`看${clue}，去${names[answer.home]}！`,'km-thinking',true);
      later(1450,()=>land(a,answer.home,true));
    }
    function choose(home) {
      if (!ready() || drag) return;
      const a = round.visitors[count];
      const correct = round.label(a);
      if (home!==correct) {
        sound('oops');
        message(round.clues[correct],'km-reminder',true);
        const bad = homes[home];
        bad.classList.remove('km-oops');
        void bad.offsetWidth;
        bad.classList.add('km-oops');
        return;
      }
      allowChoice(false);
      rows.push({monster:a,home});
      sound('good');
      if (level===4 && !count) {
        message('你说得对！要看肚皮','km-thinking',true);
      } else {
        message(['找到家啦！','谢谢你！','和伙伴团聚啦！','好眼力！','太棒啦！'][count],'km-happy');
      }
      land(a,home,false);
    }
    function targetAt(e) {
      return homes.findIndex(h=>{
        const r = h.getBoundingClientRect();
        return e.clientX>=r.left && e.clientX<=r.right && e.clientY>=r.top && e.clientY<=r.bottom;
      });
    }
    function release() {
      if (!drag) return;
      if (guest.hasPointerCapture(drag.id)) guest.releasePointerCapture(drag.id);
      drag = null;
      guest.classList.remove('km-dragging');
      guest.style.transform = '';
      homes.forEach(h=>h.classList.remove('km-over'));
    }
    homes.forEach((h,i)=>{
      residents(i);
      h.addEventListener('click',()=>choose(i),{signal});
    });
    guest.addEventListener('pointerdown',e=>{
      if (!ready() || drag || !e.isPrimary || e.button!==0) return;
      drag = {x:e.clientX,y:e.clientY,id:e.pointerId};
      guest.setPointerCapture(e.pointerId);
      guest.classList.add('km-dragging');
      sound('tap');
    },{signal});
    guest.addEventListener('pointermove',e=>{
      if (!drag || e.pointerId!==drag.id) return;
      const x = e.clientX-drag.x, y = e.clientY-drag.y;
      guest.style.transform=`translate(${x}px,${y}px) scale(.83)`;
      const home = targetAt(e);
      homes.forEach((h,i)=>h.classList.toggle('km-over',i===home));
    },{signal});
    guest.addEventListener('pointerup',e=>{
      if (!drag || e.pointerId!==drag.id) return;
      const home = targetAt(e);
      const x = e.clientX-drag.x, y = e.clientY-drag.y;
      release();
      if (home!==-1) {
        if (home===round.label(round.visitors[count])) {
          guest.style.setProperty('--km-start',`translate(${x}px,${y}px) scale(.83)`);
        }
        choose(home);
      } else if (Math.hypot(x,y)<10) {
        message(round.clues[round.label(round.visitors[count])],'km-reminder',true);
      }
    },{signal});
    guest.addEventListener('pointercancel',release,{signal});
    guest.addEventListener('lostpointercapture',release,{signal});
    signal.addEventListener('abort',()=>{
      timers.forEach(id=>clearTimeout(id));
      timers.clear();
      release();
    },{once:true});
    next();
  }
  (window.ZhiyuGames ||= {}).monster = {levels,mount};
})();
