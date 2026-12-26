/* Original vector illustrations. Each SVG is self-contained for PNG export. */
const Art = (() => {
  let seq = 0;
  const yarn = [
    ['#ff8870', '#f63742', '#a91340', '#690f35'],
    ['#63fff1', '#05b9bb', '#016080', '#123963'],
    ['#e1acff', '#a16af4', '#6536bc', '#3c287f'],
    ['#ffe973', '#ffad23', '#e76a16', '#a93324'],
    ['#78daff', '#388aff', '#3442b5', '#1e246a'],
    ['#ffb8eb', '#ff69bb', '#bf348e', '#7c2569'],
    ['#7285ad', '#2d426a', '#17284c', '#111d3a'],
  ];
  const colors = yarn.map((c) => c[1]);
  const times = (n, fn) => Array.from({ length: n }, (_, i) => fn(i)).join('');
  const paint = (c) => (c[0] === '@' ? `url(#${c.slice(1)})` : c);
  const e = (x, y, rx, ry, c, op = 1) =>
    `<ellipse cx="${x}" cy="${y}" rx="${rx}" ry="${ry}" fill="${paint(c)}" opacity="${op}"/>`;
  const dot = (x, y, r, c, op) => e(x, y, r, r, c, op);
  const p = (d, c, op = 1) => `<path d="${d}" fill="${paint(c)}" opacity="${op}"/>`;
  // SVG objectBoundingBox gradients disappear on perfectly horizontal or vertical paths.
  const l = (d, c, w, op = 1) =>
    `<path d="${d}${c[0] === '@' ? 'l.01 .01' : ''}" fill="none" stroke="${paint(c)}" stroke-width="${w}" opacity="${op}"/>`;
  const g = (transform, html, cls = '') => `<g transform="${transform}" class="${cls}">${html}</g>`;
  const pos = (x, y, rot = 0, s = 1) => `translate(${x} ${y}) rotate(${rot}) scale(${s})`;
  function grad(id, list, focus = '') {
    const tag = focus ? 'radialGradient' : 'linearGradient';
    return (
      `<${tag} id="${id}" ${focus || 'x1="0" x2="0.25" y1="0" y2="1"'}>` +
      list.map((c, i) => `<stop offset="${i / (list.length - 1)}" stop-color="${c}"/>`).join('') +
      `</${tag}>`
    );
  }
  const soft = 'cx=".32" cy=".2" r=".82"';
  const base = [
    grad(
      'ice',
      ['#fffdf3', '#fcfeff', '#ecf8ff', '#d7ecff', '#a7c7fd', '#839fe0', '#bddafa'],
      'cx=".34" cy=".18" r=".89"'
    ),
    grad('shade', ['#e2edff', '#819ad5']),
    grad('ink', ['#5d6482', '#2a324f', '#111b38', '#0e193d'], soft),
    grad('blush', ['#ff848ee6', '#ff9399aa', '#ff879000'], 'cx=".5" cy=".5" r=".5"'),
    grad('carrot', ['#ffcf55', '#ff8e1c', '#ff631a', '#d9431b']),
    grad('amber', ['#fffcca', '#ffe24b', '#ffaf23', '#ef6413'], soft),
    grad('wood', ['#d58041', '#97422f', '#50223b']),
    grad('pine', ['#218891', '#0b5767', '#083453']),
    grad('aura', ['#ffdb68', '#ffb84277', '#ff962200'], 'cx=".5" cy=".5" r=".5"'),
  ].join('');
  function defs(q) {
    return (
      base +
      ['y', 'w']
        .map((id, i) => {
          const pal = yarn[i ? q.wool : q.color];
          return grad(id, pal, soft) + grad(id + 'b', pal.slice(0, 3)) + grad(id + 'd', pal.slice(1));
        })
        .join('')
    );
  }
  const white = '#fffdf6',
    ink = '#1c2441',
    branch = '#633335';
  const gleam = (x, y, r) =>
    g(pos(x, y, 0, r), p('M0 -1Q.1 -.1 .85 0Q.1 .1 0 1Q-.1 .1 -.85 0Q-.1 -.1 0 -1', white));
  const flake = (x, y, s, color = white) =>
    g(
      pos(x, y, 0, s),
      times(6, (i) => g('rotate(' + i * 60 + ')', l('M0 0V-10M-3 -8L0 -5L3 -8', color, 1.9)))
    );
  const bead = (x, y, r, fill = '@ink') =>
    dot(x, y + 1.5, r + 1, '#23499c', 0.16) +
    dot(x, y, r, fill) +
    dot(x - r * 0.28, y - r * 0.38, r * 0.24, '#fff', 0.87);
  const pom = (x, y, r = 17) =>
    g(
      pos(x, y, 0, r / 16),
      dot(0, 0, 15, '@ice') +
        times(12, (i) => g(`rotate(${i * 30})`, dot(0, -12, 4.2 + (i % 3), '@ice'))) +
        dot(0, 0, 14, '@ice') +
        gleam(-5, -6, 4)
    );
  function hat(q) {
    const [light, mid, dark, deep] = yarn[q.wool];
    switch (q.hat) {
      case 0:
        return g(
          'rotate(-6 0 72)',
          p('M-54 74Q-56 26 -18 21Q7 17 20 24Q52 32 54 74Z', '@w') +
            times(7, (i) =>
              l(`M${(i - 3) * 6 - 10} 25 Q${(i - 3) * 14} 34 ${(i - 3) * 15.7} 66`, deep, 1.4, 0.22)
            ) +
            l('M-44 47Q-3 32 44 47', white, 2, 0.75) +
            times(7, (i) =>
              g(
                pos((i - 3) * 14, 51 + Math.pow(i - 3, 2) * 0.74, (i - 3) * 6, 0.63),
                i % 2 ? flake(0, 0, 1.1) : p('M0 -6L4 0L0 6L-4 0Z', white)
              )
            ) +
            p('M-56 70 Q-4 49 55 71L54 89 Q0 73 -54 88Z', '#34417a', 0.26) +
            p(
              'M-59 70Q-59 63 -50 61Q-4 48 52 62Q61 64 60 72L59 81Q58 88 50 85Q-3 73 -51 86Q-60 87 -59 78Z',
              '@wb'
            ) +
            times(19, (i) => l(`M${(i - 9) * 6} ${58 + (i - 9) ** 2 * 0.097}l-1 16`, deep, 1.9, 0.27)) +
            l('M-49 64Q-15 54 23 58', light, 2.4, 0.86) +
            pom(-12, 18, 17)
        );
      case 1:
        return (
          l('M-54 103C-66 16 62 12 55 104', '@wd', 10) +
          l('M-54 85C-51 26 42 21 54 84', light, 3) +
          [-1, 1]
            .map((a) =>
              g(
                pos(54 * a, 104, -6 * a),
                e(0, 1, 16, 24, '@wd') + e(3 * a, -1, 15, 22, '@w') + flake(4 * a, -1, 0.91)
              )
            )
            .join('')
        );
      case 2:
        return g(
          'rotate(-10 0 73)',
          e(0, 77, 69, 11, '#233c76', 0.26) +
            p('M-39 74L-47 20Q-47 12 0 12Q46 12 46 20L40 74Z', '@w') +
            e(0, 19, 46, 7, deep) +
            e(-2, 17, 40, 4, dark) +
            l('M-36 25L-32 58', light, 4, 0.43) +
            p('M-41 47Q0 56 41 47L40 66Q0 77 -39 65Z', '@yb') +
            e(0, 70, 72, 10, '@wd') +
            l('M-68 70 Q-6 79 65 70', light, 2, 0.67) +
            p(
              'M24 64 Q20 50 28 40Q29 46 36 42Q31 54 41 49Q41 58 24 64M29 63Q43 48 56 54L50 58L54 64Z',
              '#199759'
            ) +
            bead(30, 60, 5, '@carrot') +
            dot(25, 63, 5, '#ee2145') +
            dot(34, 65, 4, '#ff3142')
        );
      case 3:
        return (
          p('M-51 72Q-44 19 4 14Q63 7 76 65L62 69L32 44L54 71Z', '@w') +
          p('M36 29L57 53L40 45Z', dark, 0.6) +
          pom(71, 67, 16) +
          l('M-52 76Q0 55 53 73', '@shade', 23) +
          l('M-52 73Q0 52 53 70', '@ice', 22) +
          times(14, (i) => dot(i * 8 - 52, 71 + (i - 7) ** 2 * 0.17 - 8, 10, '@ice'))
        );
      case 4:
        return g(
          'rotate(10 0 73)',
          p('M-53 72L-37 25H35L52 72Z', '@wb') +
            e(0, 25, 36, 6, '@wd') +
            l('M-51 71Q-13 65 53 71', deep, 8) +
            l('M-51 69Q-13 63 53 69', light, 4) +
            l('M-31 34L-38 59', white, 4, 0.51) +
            l('M-40 51Q-2 77 41 51', '#b7d3fa', 3) +
            bead(-39, 51, 4) +
            bead(40, 51, 4) +
            flake(0, 45, 1.1)
        );
      default:
        return '';
    }
  }
  function face(q) {
    const eye = (a) => {
      const closed = q.face === 1 || (q.face === 2 && a > 0);
      return g(
        pos(a * 21 + 3, 101),
        closed
          ? l('M-7 2Q-1 -9 7 2', ink, 4.3)
          : e(0, 0, 5.4, 7, '@ink') + dot(-1.6, -2.5, 2, '#fff') + dot(1.7, 2.8, 0.85, '#d7eaff'),
        'eye'
      );
    };
    return (
      e(-31, 115, 16, 10, '@blush') +
      e(36, 114, 15, 10, '@blush') +
      eye(-1) +
      eye(1) +
      (q.face === 3
        ? e(5, 130, 5, 6, '@ink')
        : q.face === 1
          ? p('M-8 124Q4 128 18 123Q17 139 5 139Q-5 138 -8 124', '@ink') +
            p('M-2 134Q6 128 14 135Q6 143 -2 134', '#ff8089')
          : l('M-10 124Q4 139 20 123', ink, 3.8) + dot(-11, 124, 2.3, ink) + dot(20, 123, 2.3, ink)) +
      p('M2 116Q8 124 32 116L7 108Z', '#7e4c65', 0.21) +
      p('M3 105 Q8 104 31 113Q37 116 30 117L6 120C-5 120 -5 108 3 105', '@carrot') +
      l('M4 109L13 110.5', '#ffe78a', 2.2) +
      l('M12 118L13 115M21 117L22 115', '#d65015', 1.4) +
      dot(-35, 112, 1.6, white) +
      dot(-30, 110, 1, white) +
      dot(37, 111, 1.3, white)
    );
  }
  function head(q) {
    return e(0, 102, 56, 48, '@ice') + l('M-45 87 Q-53 102 -47 111', white, 2.4, 0.67) + face(q) + hat(q);
  }
  function mitten() {
    return (
      p('M-13 3Q-22 -13 -14 -26C-8 -36 14 -33 15 -18L14 -10Q23 -21 26 -12Q28 -5 11 8Z', '@y') +
      l('M-12 -17Q-12 -26 -4 -26', white, 2.4, 0.47) +
      flake(-1, -12, 0.82) +
      l('M-11 6L11 7', '@yd', 10) +
      l('M-12 4L11 5', '@yb', 8)
    );
  }
  function arm(q, a) {
    if (q.arm === 3) return '';
    const wave = q.arm === 2 && a === 1;
    const stick =
      l('M-5 1L-30 -9L-54 -34', branch, 7) +
      l('M-7 -1L-29 -11L-53 -35', '#ad6947', 2.7) +
      (q.arm === 1
        ? l('M-53 -34L-60 -50M-51 -31L-70 -32M-56 -38L-49 -48', branch, 5)
        : g(pos(-55, -35, -29), mitten()));
    return g(
      `translate(${a * 49} 185) scale(${-a} 1) rotate(${wave ? 32 : q.arm === 0 ? -14 : 4})`,
      g('', stick, wave ? 'wave' : '')
    );
  }
  function scarf(q) {
    const [light, mid, dark, deep] = yarn[q.color];
    return (
      p('M-52 138Q0 161 51 142Q45 173 0 172Q-46 171 -52 138', '#4468b1', 0.33) +
      g(
        'rotate(10 -34 150)',
        l('M-36 152Q-26 174 -42 196', '@yd', 22) +
          l('M-42 154Q-22 184 -32 211', deep, 27, 0.21) +
          times(5, (i) => l(`M${i * 5 - 43} 208l-2 12`, mid, 3.8)) +
          p('M-52 146Q-35 177 -47 207Q-44 216 -20 214Q-9 163 -30 148Z', '@yb') +
          l('M-43 201L-20 206', white, 4, 0.8) +
          l('M-41 194L-19 199', white, 2, 0.85) +
          flake(-29, 179, 0.9)
      ) +
      p('M-50 133Q-54 143 -45 151Q-10 174 44 154Q56 150 52 134Q44 127 36 132Q2 147 -39 131Z', '@yd') +
      p('M-50 129Q-58 134 -53 143 Q-28 167 47 149Q60 145 52 130Q49 125 43 128Q0 150 -43 127Z', '@yb') +
      l('M-48 131Q-22 148 15 142', light, 2.8, 0.77) +
      l('M-47 145 Q-23 157 6 153', deep, 2.4, 0.25) +
      l('M34 134Q38 140 37 151M42 131Q47 140 45 148', white, 3.6, 0.76)
    );
  }
  function snowman(q) {
    return (
      arm(q, -1) +
      arm(q, 1) +
      p('M-73 190C-73 113 73 107 73 190C73 239 47 249 0 249C-47 249 -73 240 -73 190', '@ice') +
      p(
        'M-66 242Q-51 235 -38 241Q-21 239 -11 247Q0 245 18 248Q36 241 51 243Q60 240 65 245Q50 251 31 251Q4 255 -27 252Q-58 251 -66 242',
        '#d0e3ff',
        0.91
      ) +
      l('M-62 241Q-51 236 -37 242Q-27 240 -17 245M24 247Q35 241 48 244', white, 2.1, 0.85) +
      l('M-66 187Q-66 170 -50 158', white, 3, 0.8) +
      [
        [6, 177],
        [9, 201],
        [8, 225],
      ]
        .map(([x, y]) => bead(x, y, 6.1))
        .join('') +
      dot(-47, 211, 2.1, white) +
      dot(-53, 206, 1, white) +
      dot(38, 223, 2.5, white, 0.63) +
      g('rotate(' + [-4, 7, -6, 0][q.face] + ' 0 138)', g('', head(q), 'nod')) +
      scarf(q)
    );
  }
  function friend(q) {
    const bunny = q.type === 1,
      bird = q.type === 3;
    if (bird)
      return g(
        '',
        l('M-14 66L-20 79H-10M12 66L8 79H18', branch, 4) +
          p('M-29 30L-65 61L-20 58Z', '@ink') +
          e(0, 37, 42, 37, '@ink') +
          e(5, 45, 36, 29, '@ice') +
          e(11, 42, 31, 26, '@yb') +
          e(17, 19, 23, 20, '@ink') +
          p('M37 18L56 25L37 29Z', '@carrot') +
          bead(24, 16, 5) +
          g('rotate(-27)', e(-36, 24, 28, 13, '@ink') + l('M-53 20L-35 22', '#bed7ff', 4)),
        'nod'
      );
    const feet = [-1, 1]
      .map((a) => g(pos(22 * a, 126, a * 10), e(0, 0, 19, 11, bunny ? '@ice' : '@carrot')))
      .join('');
    const ear = (a) => g(pos(18 * a, 45, a * 14), e(0, -29, 13, 38, '@ice') + e(0, -32, 7, 26, '#ffb1b8'));
    return (
      (bunny ? dot(-39, 108, 14, '@ice') : '') +
      feet +
      e(0, 94, 43, 39, bunny ? '@ice' : '@ink') +
      e(4, 98, 33, 33, '@ice') +
      [-1, 1]
        .map((a) => g(pos(38 * a, 98, a * (bunny ? 24 : -27)), e(0, 0, 10, 22, bunny ? '@ice' : '@ink')))
        .join('') +
      l('M-22 81L-30 110', '@yd', 15) +
      l('M-35 78Q-5 96 34 79', '@yb', 16) +
      g(
        '',
        (bunny ? ear(-1) + ear(1) : '') +
          e(0, 51, 46, 36, bunny ? '@ice' : '@ink') +
          (!bunny ? e(-12, 56, 25, 25, '@ice') + e(17, 56, 25, 25, '@ice') : '') +
          e(-24, 62, 11, 7, '@blush') +
          e(30, 62, 11, 7, '@blush') +
          g('', bead(-13, 51, 4.4) + bead(20, 51, 4.4), 'eye') +
          (bunny
            ? l('M-3 65Q2 70 4 63Q8 70 12 65', ink, 2.1) + p('M-2 59Q4 54 10 59Q5 69 -2 59', '#ad555f')
            : p('M-9 58Q5 48 19 58Q5 75 -9 58', '@carrot')),
        'nod'
      )
    );
  }
  function tree(q) {
    let a = l('M0 185V230', '@wood', 20);
    for (let i = 0; i < 4; i++) {
      a += g(
        pos(0, 216 - i * 40, 0, 1.08 - i * 0.164),
        p(
          'M0 -139Q-34 -73 -81 -21Q-91 -10 -67 -9 Q-57 7 -39 -1Q-18 17 2 3Q19 14 36 4Q65 7 70 -12Q96 -8 78 -24Q24 -91 0 -139',
          '@pine'
        ) +
          p(
            'M-1 -147Q-29 -90 -82 -32Q-95 -15 -73 -18L-54 -23Q-42 -8 -29 -15Q-7 -26 -4 -16Q17 5 31 -17Q42 -11 60 -27Q96 -15 76 -40Q34 -92 -1 -147',
            '@ice'
          ) +
          l('M-67 -38Q-55 -41 -41 -62', white, 5, 0.9)
      );
      if (q.type === 4) {
        const w = 74 - 13 * i,
          y = 193 - i * 40;
        a += l(`M${-w} ${y - 3}q${w} 32 ${2 * w} 0`, '#874528', 1.8);
        for (let j = 0; j <= 8; j++) {
          const x = w * (j - 4) * 0.243,
            h = y - 2 + 16 * (1 - ((j - 4) / 4) ** 2);
          a += g(pos(x, h), dot(0, 0, 14, '@aura') + dot(0, 0, 3.4, '#ffffb1'), j % 3 ? '' : 'twinkle');
          if (j % 3 === 1 && i < 3)
            a += bead(x + 4, h - 16, 6.7, ['@yb', '@amber', '#e63453'][(j + i * 2) % 3]);
        }
      }
    }
    return (
      a +
      (q.type === 4
        ? g(
            pos(0, 21),
            dot(0, 0, 42, '@aura') +
              p(
                'M-3 -19Q0 -24 3 -19L8 -8L21 -6Q24 -5 21 -1L12 7L13 19Q13 24 9 21L0 15L-12 21Q-16 23 -15 17L-13 6L-23 -4Q-26 -7 -20 -8L-8 -9Z',
                '@amber'
              ) +
              gleam(-5, -6, 9)
          )
        : '')
    );
  }
  function decor(q) {
    switch (q.type) {
      case 4:
      case 10:
        return tree(q);
      case 5:
        return (
          p('M-42 35H42V93Q42 98 37 98H-37Q-42 98 -42 93Z', '@yd') +
          p('M-42 36H28V97H-42Z', '@yb') +
          l('M-6 34V96', '@amber', 14) +
          l('M-40 41H40', '#5a1238', 9, 0.5) +
          p('M-46 22H46V43H-46Z', '@y') +
          p('M-15 22H2V43H-15Z', '@amber') +
          l('M-6 21C-31 18 -37 -11 -6 15C11 -10 32 12 -6 21', '@amber', 9) +
          bead(-6, 19, 8, '@amber') +
          flake(14, 72, 1.1)
        );
      case 6:
        return (
          l('M0 92V235', '@ink', 13) +
          l('M0 201V233', '@ink', 21) +
          l('M-13 241H13', '@ink', 13) +
          p('M-34 46L-21 111H21L34 46Z', '@ink') +
          p('M-25 52L-16 100H16L25 52Z', '@amber') +
          e(0, 76, 15, 21, '#fffec1') +
          l('M0 53V103', '#9f5931', 4) +
          dot(0, 78, 94, '@aura') +
          p('M-43 50Q-14 26 0 7Q19 33 43 50Z', '@ink') +
          dot(0, 9, 8, '@ink') +
          p('M-43 43Q-1 -4 10 13L44 43Q32 51 24 43Q20 57 10 39Q-18 31 -30 47Q-44 53 -43 43', '@ice')
        );
      case 7:
        return (
          l('M-59 54H48Q75 54 69 36M-70 74H42Q72 74 77 51', '#b72136', 7) +
          l('M-45 40V73M36 40V73M-30 20V54M50 20V54', '#ec4742', 7) +
          times(4, (i) => l(`M${-49 - i * 5} ${11 + 9 * i}h115`, '@wood', 9))
        );
      case 8:
        return [
          [0, 27],
          [-23, 38],
          [22, 40],
          [0, 9],
          [3, 40],
        ]
          .map(([x, y]) => dot(x, y, 16, '@ice'))
          .join('');
      case 9:
        return (
          l('M-21 166V41C-21 -12 47 -7 35 44', '@ice', 24) +
          times(5, (i) => l(`M-26 ${43 + i * 25}l10 9`, '#e93644', 13)) +
          l('M-21 21l14 7M7 6l-2 12M41 25l-12 4', '#ec4950', 12)
        );
    }
  }
  // [width, height, physical height relative to a snowman, top]
  function holidayGoose() {
    return (
      l('M-16 108v25h-12M6 105v28H-5', '#f6992c', 9) +
      e(5, 94, 41, 26, '@ice') +
      p('M-34 95Q-25 79 -31 46L-14 40Q-11 71 1 86Z', '@ice') +
      e(-25, 40, 18, 19, '@ice') +
      p('M-39 40Q-70 46 -53 51H-37Z', '@carrot') +
      bead(-31, 37, 3.8) +
      p('M-41 27Q-22 -8 3 19L-4 23Q-6 19 -9 30Z', '@y') +
      l('M-40 27Q-20 23 -10 31', white, 7) +
      dot(1, 21, 5, white) +
      l('M-32 64L-9 61M-26 64L-21 88', '@y', 11) +
      p('M0 71V41H39V71Z', '#ce1036') +
      l('M19 41V71M0 47H39', '#f8c23c', 5) +
      l('M19 41Q0 21 5 38L19 41Q40 20 33 37Z', '#f8c23c', 5) +
      e(13, 91, 25, 15, '@ice')
    );
  }
  const dims = [
    [278, 269, 1, 0],
    [129, 174, 0.37, -29],
    [132, 145, 0.36, 0],
    [138, 90, 0.22, -4],
    [218, 271, 1.1, -28],
    [112, 112, 0.25, -7],
    [102, 258, 0.97, -4],
    [180, 91, 0.31, -4],
    [104, 70, 0.15, -10],
    [96, 184, 0.48, -4],
    [218, 271, 1.1, -28],
    [124, 149, 0.42, 0],
    [102, 122, 0.41, 0],
  ];
  function svg(q, part = 'full') {
    const id = 'art' + ++seq + '-';
    const [w, h, , t] = dims[q.type];
    const box =
      { avatar: '-73 -3 146 159', hat: '-78 -3 156 112', face: '-62 49 124 105', scarf: '-65 117 130 106' }[
        part
      ] || [-w / 2, t, w, h].join(' ');
    let body;
    if (q.type === Space.bauble)
      body =
        l('M-6 15 Q-12 -1 0 2 Q12 0 6 15', '#cc831c', 4) +
        p('M-13 12H13V31H-13Z', '#ffba27') +
        dot(0, 68, 46, colors[q.color]) +
        dot(-19, 44, 9, 'white', 0.52) +
        p('M0 39L6 61L27 68L6 75L0 97L-6 75L-27 68L-6 61Z', '#fff2ab');
    else if (part === 'avatar') body = head(q);
    else if (part === 'hat') body = q.hat === 5 ? head(q) : hat(q);
    else if (part === 'face') body = head({ ...q, hat: 5 });
    else if (part === 'scarf') body = scarf(q);
    else
      body = !q.type
        ? snowman(q)
        : q.type === Space.goose
          ? holidayGoose()
          : Space.isResident(q.type)
            ? friend(q)
            : decor(q);
    return `<svg xmlns="http://www.w3.org/2000/svg" aria-hidden="true" viewBox="${box}" stroke-linecap="round" stroke-linejoin="round"><defs>${defs(q)}</defs>${g(q.flip ? 'scale(-1 1)' : '', body)}</svg>`
      .replaceAll('id="', 'id="' + id)
      .replaceAll('url(#', 'url(#' + id);
  }
  return { svg, dims, colors };
})();
