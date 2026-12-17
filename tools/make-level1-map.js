#!/usr/bin/env node
// Draws the first camp's map, assets/camp_level1.svg, and the house you can
// walk into from it, assets/inside_house.svg, in the same marker style as the
// other camps' maps and the `scene` rooms (wobbly ink, streaky colour, emoji
// stickers): it borrows the game's own pen (scenePen in src/world/scene.js).
//
//   node tools/make-level1-map.js
//
// Both follow Louisa's hand drawings (assets/game_design.jpg and
// assets/inside_house.jpg), which the magic crayon easter egg swaps back in
// (docs/hand-drawn.md). They are drawn at the drawings' exact sizes, so the
// hotspots in assets/game_design.json and assets/inside_house.json fit both:
// move them together if you move something here.
//
// The camp: an evening sky over a wavy hill with a trail along the top (the
// red house, the flying lunchbox, the moon, the big tree, the little tent on
// the peak, the rain house, the bathroom), the big road across the middle
// (the creek, the treehouse stairs and slide, the stove, the kitchen, the
// purple zigzag stairs, the suitcases), and along the bottom the house you
// can go into, the flying car, the ball cart, the baseball game and the two
// tents. The bank and the Blob's cave (top right) are drawn by the game.
// No words on the map.
'use strict';
const fs = require('fs');
const path = require('path');
const vm = require('vm');

const ROOT = path.resolve(__dirname, '..');
const ctx = vm.createContext({ console });
vm.runInContext(fs.readFileSync(path.join(ROOT, 'src/world/scene.js'), 'utf8'), ctx);
const { scenePen, SCENE_INK, drawSceneWall, drawSceneFloor } =
  vm.runInContext('({ scenePen, SCENE_INK, drawSceneWall, drawSceneFloor })', ctx);

// Tiny seeded random, so the maps come out the same every time
let seed = 11;
const rnd = () => (seed = (seed * 9301 + 49297) % 233280) / 233280;

// A smooth curve through points (Catmull-Rom as cubic Béziers)
function smooth(pts) {
  let d = `M ${pts[0][0].toFixed(1)} ${pts[0][1].toFixed(1)}`;
  for (let i = 0; i < pts.length - 1; i++) {
    const p0 = pts[i - 1] || pts[i], p1 = pts[i], p2 = pts[i + 1], p3 = pts[i + 2] || p2;
    const c1 = [p1[0] + (p2[0] - p0[0]) / 6, p1[1] + (p2[1] - p0[1]) / 6];
    const c2 = [p2[0] - (p3[0] - p1[0]) / 6, p2[1] - (p3[1] - p1[1]) / 6];
    d += ` C ${c1.map(v => v.toFixed(1)).join(' ')} ${c2.map(v => v.toFixed(1)).join(' ')} ${p2.map(v => v.toFixed(1)).join(' ')}`;
  }
  return d;
}
// Where a curve through fraction points is at fraction x (near enough)
function curveY(pts, fx) {
  for (let i = 0; i < pts.length - 1; i++) {
    const [x0, y0] = pts[i], [x1, y1] = pts[i + 1];
    if (fx >= x0 && fx <= x1) return y0 + (y1 - y0) * (fx - x0) / (x1 - x0);
  }
  return pts[pts.length - 1][1];
}

// `under`: an optional pen drawn first, ink and all (the ground, the walls),
// so its outlines don't show through the things drawn on it
function writeSvg(file, W, H, p, under) {
  const S = p.S;
  const defs = `<defs>
  <filter id="wobFill" x="-2%" y="-2%" width="104%" height="104%">
    <feTurbulence type="fractalNoise" baseFrequency="${(0.011 / S).toFixed(5)}" numOctaves="2" seed="6"/>
    <feDisplacementMap in="SourceGraphic" scale="${(10 * S).toFixed(2)}" xChannelSelector="R" yChannelSelector="G"/>
  </filter>
  <filter id="wobInk" x="-2%" y="-2%" width="104%" height="104%">
    <feTurbulence type="fractalNoise" baseFrequency="${(0.018 / S).toFixed(5)}" numOctaves="2" seed="27"/>
    <feDisplacementMap in="SourceGraphic" scale="${(6 * S).toFixed(2)}" xChannelSelector="R" yChannelSelector="G"/>
  </filter>
  <pattern id="streaks" width="${18 * S}" height="${18 * S}" patternUnits="userSpaceOnUse" patternTransform="rotate(32)">
    <rect width="${7 * S}" height="${18 * S}" fill="#fff" opacity="0.14"/>
  </pattern>
</defs>`;
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="${W}" height="${H}" viewBox="0 0 ${W} ${H}">\n${defs}\n` +
    `<rect width="${W}" height="${H}" fill="#fbfaf4"/>\n` +
    (under ? `<g filter="url(#wobFill)">${under.fill.join('\n')}</g>\n<g filter="url(#wobInk)">${under.ink.join('\n')}</g>\n` : '') +
    `<g filter="url(#wobFill)">${p.fill.join('\n')}</g>\n` +
    `<rect width="${W}" height="${H}" fill="url(#streaks)"/>\n` +
    `<g filter="url(#wobInk)">${p.ink.join('\n')}</g>\n` +
    `<g>${p.top.join('\n')}</g>\n` +
    `<rect x="${4 * S}" y="${4 * S}" width="${W - 8 * S}" height="${H - 8 * S}" fill="none" stroke="${SCENE_INK}" stroke-width="${10 * S}"/>\n` +
    '</svg>\n';
  fs.writeFileSync(path.join(ROOT, file), svg);
  console.log(`wrote ${file} (${(svg.length / 1024).toFixed(0)} KB)`);
}

// A purple zigzag staircase (like the ones in the drawing) from (x0, y0) down to (x1, y1)
function zigzag(p, x0, y0, x1, y1, n, th, color = '#7e57c2') {
  const dx = (x1 - x0) / n, dy = (y1 - y0) / n;
  const top = [];
  for (let i = 0; i < n; i++) {
    top.push([x0 + i * dx, y0 + i * dy], [x0 + (i + 1) * dx, y0 + i * dy]);
  }
  top.push([x1, y1]);
  const back = top.slice().reverse().map(([x, y]) => [x - Math.sign(dx) * th * 0.5, y + th]);
  p.poly([...top, ...back], color, { sw: 0.9 });
  for (let i = 0; i < n; i++) {
    const y = y0 + i * dy;
    p.line(x0 + i * dx + 6 * p.S * Math.sign(dx), y + th * 0.35, x0 + (i + 1) * dx - 6 * p.S * Math.sign(dx), y + th * 0.35,
      { sw: 0.4, stroke: 'rgba(255,255,255,0.7)', layer: 'fill' });
  }
}

// An A-frame tent with a doorway, a lantern and a pillow inside
function tent(p, x, y, w, h, color, dark) {
  const S = p.S;
  p.poly([[x + w / 2, y], [x + w, y + h], [x, y + h]], color, { sw: 1.2 });
  p.poly([[x + w / 2, y + h * 0.3], [x + w * 0.72, y + h], [x + w * 0.28, y + h]], dark, { sw: 0.9 });
  p.ellipse(x + w / 2, y + h * 0.93, w * 0.16, h * 0.05, '#f8bbd0', { sw: 0.5 });
  p.emoji(x + w / 2, y + h * 0.72, '🏮', 54 * S);
  p.line(x + w / 2, y - 30 * S, x + w / 2, y + 6 * S, { sw: 0.8 });
  p.poly([[x + w / 2, y - 30 * S], [x + w / 2 + 50 * S, y - 18 * S], [x + w / 2, y - 6 * S]], dark, { sw: 0.6 });
  for (const f of [0.08, 0.92]) p.line(x + w * f, y + h, x + w * f + (f < 0.5 ? -24 : 24) * S, y + h + 8 * S, { sw: 0.6 });
}

// ======================================================================= the camp
{
  const W = 3443, H = 2344;
  const S = W / 2400;
  const p = scenePen(S);
  const g = scenePen(S);   // the ground: sky, hills, trails, roads, the creek
  const X = f => f * W, Y = f => f * H;
  const cfg = JSON.parse(fs.readFileSync(path.join(ROOT, 'assets/game_design.json'), 'utf8'));
  const hs = id => cfg.hotspots.find(h => h.id === id);
  const box = id => { const h = hs(id); return { x: X(h.px), y: Y(h.py), w: X(h.pw), h: Y(h.ph), d: h.door }; };
  const at = pts => pts.map(([x, y]) => [X(x), Y(y)]);

  // ---------------------------------------------------------------- the evening sky, the cave's rocky hill, the grassy hill
  g.rect(0, 0, W, H, '#bcd7f2', { ink: false });
  for (let i = 0; i < 7; i++) g.ellipse(X(0.05 + i * 0.15), Y(0.04 + (i % 3) * 0.08), 160 * S, 40 * S, 'rgba(255,255,255,0.45)', { ink: false });
  g.poly(at([[0.79, 0.4], [0.84, 0.15], [0.88, 0.06], [0.91, 0], [1, 0], [1, 0.4]]), '#9e8c80', { sw: 1.1 });
  for (const [fx, fy] of [[0.86, 0.22], [0.92, 0.25], [0.97, 0.21], [0.89, 0.3]]) g.ellipse(X(fx), Y(fy), 40 * S, 22 * S, '#bcaaa4', { sw: 0.6 });

  const RIDGE = [[0, 0.385], [0.1, 0.41], [0.19, 0.46], [0.3, 0.465], [0.38, 0.37], [0.43, 0.29], [0.48, 0.37],
    [0.56, 0.49], [0.66, 0.45], [0.76, 0.385], [0.86, 0.32], [0.95, 0.325], [1, 0.35]];
  const ridge = smooth(at(RIDGE));
  g.path(`${ridge} L ${W} ${H} L 0 ${H} Z`, '#b5d98a', { ink: false });
  g.path(ridge, null, { sw: 1.1 });
  for (let i = 0; i < 30; i++) {
    const x = rnd() * W, y = Y(curveY(RIDGE, x / W) + 0.06) + rnd() * (H - Y(curveY(RIDGE, x / W) + 0.06));
    g.ellipse(x, y, (110 + rnd() * 170) * S, (45 + rnd() * 70) * S, i % 2 ? 'rgba(124, 179, 66, 0.35)' : 'rgba(220, 237, 200, 0.5)', { ink: false });
  }

  // ---------------------------------------------------------------- the stars and the moon
  for (const [fx, fy, r] of [[0.535, 0.1, 90], [0.66, 0.075, 100], [0.775, 0.17, 95], [0.62, 0.225, 75], [0.71, 0.3, 60]]) {
    p.star(X(fx), Y(fy), r * S, '#ffa726', { sw: 1, stroke: '#6a1b9a' });
  }
  for (const [fx, fy] of [[0.04, 0.05], [0.13, 0.12], [0.24, 0.05], [0.47, 0.22], [0.83, 0.05], [0.5, 0.3]]) {
    p.star(X(fx), Y(fy), 26 * S, '#fff59d', { sw: 0.5 });
  }
  {
    const m = box('moon');
    p.crescent(m.x + m.w * 0.55, m.y + m.h * 0.5, m.h * 0.42, '#7986cb', { sw: 1.1 });
    p.crescent(m.x + m.w * 0.5, m.y + m.h * 0.5, m.h * 0.3, 'rgba(255,255,255,0.35)', { ink: false });
  }

  // ---------------------------------------------------------------- the big tree (behind the hill trail) and the little tent on the peak
  {
    const t = box('tree');
    const cx = t.x + t.w * 0.5, baseY = Y(curveY(RIDGE, (t.x + t.w * 0.5) / W) + 0.02);
    p.poly([[cx - 50 * S, baseY], [cx - 30 * S, t.y + t.h * 0.5], [cx + 30 * S, t.y + t.h * 0.5], [cx + 55 * S, baseY]], '#6d4c41', { sw: 1.1 });
    p.line(cx - 10 * S, t.y + t.h * 0.75, cx - 170 * S, t.y + t.h * 0.62, { sw: 2.6, stroke: '#5d4037' });
    p.line(cx + 10 * S, t.y + t.h * 0.85, cx + 110 * S, t.y + t.h * 0.66, { sw: 2.6, stroke: '#5d4037' });
    for (const [fx, fy, r, c] of [[0.5, 0.3, 0.3, '#43a047'], [0.2, 0.4, 0.2, '#66bb6a'], [0.8, 0.4, 0.21, '#4caf50'],
      [0.35, 0.18, 0.2, '#81c784'], [0.68, 0.17, 0.2, '#66bb6a']]) {
      p.circle(t.x + t.w * fx, t.y + t.h * fy, t.w * r, c, { sw: 1 });
    }
    for (const [fx, fy] of [[0.3, 0.35], [0.62, 0.42], [0.5, 0.15], [0.78, 0.3]]) p.emoji(t.x + t.w * fx, t.y + t.h * fy, '🍃', 40 * S);
    p.emoji(t.x + t.w * 0.9, t.y + t.h * 0.62, '🐿️', 46 * S);
    // a little brown tent on the very top of the hill
    tent(p, X(0.405), Y(0.205), X(0.055), Y(0.09), '#8d6e63', '#4e342e');
  }

  // ---------------------------------------------------------------- the trail along the hill
  {
    const d = smooth(at(RIDGE.map(([x, y]) => [x, y + 0.03])));
    g.fill.push(`<path d="${d}" fill="none" stroke="#8b5a2b" stroke-width="${60 * S}" stroke-linecap="round"/>`);
    g.fill.push(`<path d="${d}" fill="none" stroke="#d7b27a" stroke-width="${46 * S}" stroke-linecap="round"/>`);
  }

  // ---------------------------------------------------------------- the big road across the middle, and the trail down to the car
  const ROAD = [[-0.02, 0.52], [0.08, 0.6], [0.18, 0.66], [0.3, 0.665], [0.4, 0.635], [0.5, 0.645], [0.6, 0.72],
    [0.7, 0.755], [0.8, 0.73], [0.9, 0.67], [1.02, 0.61]];
  function road(d, wide) {
    g.fill.push(`<path d="${d}" fill="none" stroke="#6d4320" stroke-width="${(wide + 18) * S}" stroke-linecap="round" stroke-linejoin="round"/>`);
    g.fill.push(`<path d="${d}" fill="none" stroke="#a9744a" stroke-width="${wide * S}" stroke-linecap="round" stroke-linejoin="round"/>`);
  }
  road(smooth(at([[0.335, 0.66], [0.315, 0.78], [0.285, 0.9], [0.2, 0.985]])), 90);
  road(smooth(at(ROAD)), 150);
  for (let i = 0; i < 50; i++) {
    const fx = rnd();
    g.circle(X(fx) + rnd() * 30 * S, Y(curveY(ROAD, fx)) + (rnd() - 0.5) * 80 * S, (4 + rnd() * 5) * S, '#5d3a1a', { ink: false, opacity: 0.35 });
  }

  // ---------------------------------------------------------------- the creek (top left, under the hill)
  {
    const d = smooth(at([[0.02, 0.47], [0.07, 0.49], [0.12, 0.515], [0.17, 0.54], [0.22, 0.555], [0.27, 0.585]]));
    g.fill.push(`<path d="${d}" fill="none" stroke="#7e57c2" stroke-width="${78 * S}" stroke-linecap="round"/>`);
    g.fill.push(`<path d="${d}" fill="none" stroke="#26a69a" stroke-width="${60 * S}" stroke-linecap="round"/>`);
    g.fill.push(`<path d="${d}" fill="none" stroke="#80cbc4" stroke-width="${10 * S}" stroke-linecap="round" stroke-dasharray="${40 * S} ${70 * S}"/>`);
    g.emoji(X(0.09), Y(0.5), '🐟', 34 * S);
    g.emoji(X(0.2), Y(0.548), '🦆', 40 * S);
  }

  // ---------------------------------------------------------------- the red house (top left), with its door (the game swings it open)
  {
    const b = box('red_house'), d = b.d;
    const dx = X(d.px), dy = Y(d.py), dw = X(d.pw), dh = Y(d.ph);
    const wallY = b.y + b.h * 0.32;
    p.rect(b.x + b.w * 0.03, wallY, b.w * 0.94, b.y + b.h - wallY, '#e53935', { sw: 1.1 });
    p.poly([[b.x - b.w * 0.05, wallY], [b.x + b.w * 0.5, b.y - b.h * 0.05], [b.x + b.w * 1.05, wallY]], '#90a4ae', { sw: 1.1 });
    p.rect(b.x + b.w * 0.7, b.y - b.h * 0.02, b.w * 0.14, b.h * 0.18, '#8d6e63', { sw: 0.8 });
    p.emoji(b.x + b.w * 0.77, b.y - b.h * 0.12, '💨', 40 * S);
    p.rect(dx, dy, dw, dh, d.color, { sw: 0.9 });
    p.circle(dx + dw * 0.8, dy + dh * 0.55, 5 * S, '#ffca28', { sw: 0.4 });
  }

  // ---------------------------------------------------------------- the flying lunchbox: a table with wings and a lunchbox on top
  {
    const b = box('lunchbox');
    const ty = b.y + b.h * 0.62;
    for (const [fx, flip] of [[0.15, -1], [0.85, 1]]) {
      for (let i = 0; i < 3; i++) {
        p.ellipse(b.x + b.w * fx + flip * i * 22 * S, b.y + b.h * (0.25 + i * 0.1), b.w * 0.2, b.h * 0.09, '#b0bec5', { sw: 0.8 });
      }
    }
    p.rect(b.x + b.w * 0.15, ty, b.w * 0.7, b.h * 0.07, '#6d4c41', { sw: 0.9 });
    for (const fx of [0.2, 0.75]) p.rect(b.x + b.w * fx, ty + b.h * 0.07, b.w * 0.06, b.h * 0.3, '#6d4c41', { sw: 0.8 });
    p.rect(b.x + b.w * 0.3, b.y + b.h * 0.33, b.w * 0.4, b.h * 0.29, '#e57373', { sw: 1, r: 10 * S });
    p.path(`M ${b.x + b.w * 0.4} ${b.y + b.h * 0.33} Q ${b.x + b.w * 0.5} ${b.y + b.h * 0.22} ${b.x + b.w * 0.6} ${b.y + b.h * 0.33}`, null, { sw: 0.9 });
    for (const fx of [0.42, 0.58]) p.circle(b.x + b.w * fx, b.y + b.h * 0.45, 11 * S, '#ffffff', { sw: 0.6 });
    for (const fx of [0.42, 0.58]) p.circle(b.x + b.w * fx, b.y + b.h * 0.46, 5 * S, SCENE_INK, { ink: false });
    p.path(`M ${b.x + b.w * 0.42} ${b.y + b.h * 0.54} Q ${b.x + b.w * 0.5} ${b.y + b.h * 0.59} ${b.x + b.w * 0.58} ${b.y + b.h * 0.54}`, null, { sw: 0.6 });
    p.emoji(b.x + b.w * 0.82, b.y + b.h * 0.56, '🥪', 40 * S);
    for (const fx of [0.05, 0.95]) p.line(b.x + b.w * fx, b.y + b.h * 0.78, b.x + b.w * fx, b.y + b.h * 0.95, { sw: 0.5, dash: `${10 * S} ${14 * S}` });
  }

  // ---------------------------------------------------------------- the rain house (the big brown A-frame on the hill)
  {
    const b = box('house');
    const ax = b.x + b.w * 0.5, ay = b.y + b.h * 0.04, by = b.y + b.h * 0.97;
    p.poly([[ax, ay], [b.x + b.w * 1.0, by], [b.x, by]], '#6d4c41', { sw: 1.3 });
    p.poly([[ax, ay + b.h * 0.22], [b.x + b.w * 0.8, by], [b.x + b.w * 0.2, by]], '#fff3e0', { sw: 1 });
    p.rect(b.x + b.w * 0.36, b.y + b.h * 0.72, b.w * 0.28, b.h * 0.2, '#5e35b1', { sw: 0.8, r: 8 * S });
    p.rect(b.x + b.w * 0.38, b.y + b.h * 0.66, b.w * 0.24, b.h * 0.08, '#ef9a9a', { sw: 0.6, r: 8 * S });
    p.emoji(ax, b.y + b.h * 0.47, '💡', 46 * S);
    p.emoji(b.x + b.w * 0.12, b.y + b.h * 0.42, '🌧️', 50 * S);
  }

  // ---------------------------------------------------------------- the zigzag stairs: down the hill on the right, and the big purple ones in the middle
  zigzag(p, X(0.84), Y(0.37), X(0.7), Y(0.66), 6, 46 * S);
  {
    const b = box('stairs_center');
    zigzag(p, b.x + b.w * 0.05, b.y + b.h * 0.02, b.x + b.w * 0.85, b.y + b.h * 0.8, 6, 52 * S);
  }

  // ---------------------------------------------------------------- the treehouse stairs and the purple slide
  {
    const b = box('stairs_left');
    const px = b.x + b.w * 0.92, topY = b.y - b.h * 0.6;
    p.rect(px - 10 * S, topY, 20 * S, b.y + b.h - topY, '#6d4c41', { sw: 0.8 });
    p.rect(px - 60 * S, topY - 8 * S, 120 * S, 22 * S, '#8d6e63', { sw: 0.8 });
    const n = 5;
    const steps = [];
    for (let i = 0; i <= n; i++) steps.push([b.x + b.w * 0.05 + (px - b.x - b.w * 0.05) * i / n, b.y + b.h - (b.y + b.h - topY) * i / n]);
    for (let i = 0; i < n; i++) {
      const [x0, y0] = steps[i], [x1, y1] = steps[i + 1];
      p.rect(x0, y1, x1 - x0 + 6 * S, y0 - y1, '#8d6e63', { sw: 0.7 });
    }
    const sl = `M ${px + 40 * S} ${topY + 8 * S} C ${px + 120 * S} ${topY + 20 * S} ${X(0.2)} ${Y(0.6)} ${X(0.245)} ${Y(0.605)}`;
    p.fill.push(`<path d="${sl}" fill="none" stroke="#6a1b9a" stroke-width="${44 * S}" stroke-linecap="round"/>`);
    p.fill.push(`<path d="${sl}" fill="none" stroke="#ab47bc" stroke-width="${30 * S}" stroke-linecap="round"/>`);
  }

  // ---------------------------------------------------------------- the camp stove
  {
    const b = box('stove');
    p.rect(b.x + b.w * 0.1, b.y + b.h * 0.45, b.w * 0.8, b.h * 0.5, '#9e9e9e', { sw: 1, r: 6 * S });
    for (const fx of [0.3, 0.7]) p.circle(b.x + b.w * fx, b.y + b.h * 0.7, b.w * 0.1, '#424242', { sw: 0.5 });
    p.rect(b.x + b.w * 0.25, b.y + b.h * 0.15, b.w * 0.5, b.h * 0.3, '#616161', { sw: 0.9, r: 6 * S });
    p.emoji(b.x + b.w * 0.5, b.y + b.h * 0.42, '🔥', 34 * S);
    p.emoji(b.x + b.w * 0.85, b.y + b.h * 0.1, '♨️', 30 * S);
  }

  // ---------------------------------------------------------------- the kitchen: a blue building with the sink on top (the game swings its door open)
  {
    const k = box('kitchen'), s = box('sink'), d = k.d;
    const x0 = X(0.41), x1 = X(0.535), y0 = s.y + s.h * 0.35, y1 = k.y + k.h * 0.95;
    p.rect(x0, y0, x1 - x0, y1 - y0, '#29b6f6', { sw: 1.2 });
    p.rect(x0 - 12 * S, y0 - 20 * S, x1 - x0 + 24 * S, 34 * S, '#7e57c2', { sw: 1 });
    // the sink on the counter: basin, tap and a dish rack
    p.rect(s.x + s.w * 0.1, s.y + s.h * 0.28, s.w * 0.72, s.h * 0.3, '#bdbdbd', { sw: 1, r: 8 * S });
    p.rect(s.x + s.w * 0.2, s.y + s.h * 0.34, s.w * 0.52, s.h * 0.15, '#90a4ae', { sw: 0.6, r: 6 * S });
    p.path(`M ${s.x + s.w * 0.38} ${s.y + s.h * 0.3} L ${s.x + s.w * 0.38} ${s.y + s.h * 0.05} Q ${s.x + s.w * 0.5} ${s.y - s.h * 0.04} ${s.x + s.w * 0.56} ${s.y + s.h * 0.1}`,
      null, { sw: 1.6 });
    p.emoji(s.x + s.w * 0.56, s.y + s.h * 0.2, '💧', 26 * S);
    p.emoji(s.x + s.w * 0.86, s.y + s.h * 0.18, '🍽️', 40 * S);
    // a window with a pan in it, and the door
    p.rect(x0 + (x1 - x0) * 0.68, k.y - k.h * 0.1, (x1 - x0) * 0.22, k.h * 0.32, '#e1f5fe', { sw: 0.8 });
    p.emoji(x0 + (x1 - x0) * 0.79, k.y + k.h * 0.06, '🥘', 32 * S);
    const dx = X(d.px), dy = Y(d.py), dw = X(d.pw), dh = Y(d.ph);
    p.rect(dx, dy, dw, dh, d.color, { sw: 0.9 });
    p.circle(dx + dw * 0.8, dy + dh * 0.55, 5 * S, '#ffca28', { sw: 0.4 });
    p.emoji(dx + dw / 2, dy - 30 * S, '🍳', 34 * S);
  }

  // ---------------------------------------------------------------- the lantern post, the painting easel and the suitcases by the road
  {
    const x = X(0.553);
    p.rect(x - 16 * S, Y(0.56), 32 * S, Y(0.15), '#5d4037', { sw: 1 });
    p.emoji(x, Y(0.545), '🏮', 50 * S);
    p.emoji(X(0.625), Y(0.62), '🎨', 60 * S);
    p.emoji(X(0.6), Y(0.58), '🦋', 34 * S);
    for (const [fx, fy, s] of [[0.665, 0.715, 56], [0.735, 0.705, 64], [0.79, 0.665, 58], [0.81, 0.64, 46]]) p.emoji(X(fx), Y(fy), '🧳', s * S);
  }

  // ---------------------------------------------------------------- the bathroom (right): green, with a striped roof and four round-window doors
  {
    const b = box('bathroom');
    const x0 = b.x, x1 = Math.min(W - 10 * S, b.x + b.w * 1.04), y0 = b.y + b.h * 0.02, y1 = b.y + b.h;
    p.rect(x0, y0, x1 - x0, y1 - y0, '#c0ca33', { sw: 1.2 });
    const roof = [[x0 - 20 * S, y0], [x0 + (x1 - x0) * 0.2, y0 - b.h * 0.55], [x1, y0 - b.h * 0.62], [x1 + 10 * S, y0]];
    p.poly(roof, '#8d6e63', { sw: 1.1 });
    for (let i = 1; i < 8; i++) {
      const f = i / 8;
      p.line(x0 - 20 * S + (x1 - x0 + 30 * S) * f, y0, x0 + (x1 - x0) * 0.2 + (x1 - x0) * 0.8 * f, y0 - b.h * (0.55 + 0.07 * f), { sw: 0.4, stroke: '#4e342e' });
    }
    const dw = (x1 - x0) / 4;
    for (let i = 0; i < 4; i++) {
      const dx = x0 + dw * i + dw * 0.14;
      p.rect(dx, y0 + b.h * 0.14, dw * 0.72, b.h * 0.84, '#9ccc65', { sw: 0.8, r: 10 * S });
      p.circle(dx + dw * 0.36, y0 + b.h * 0.36, dw * 0.22, '#4dd0e1', { sw: 0.7 });
      p.emoji(dx + dw * 0.36, y0 + b.h * 0.36, i % 2 ? '🚺' : '🚹', 30 * S);
    }
    p.emoji(x0 - 30 * S, y1 - 30 * S, '🧻', 40 * S);
  }

  // ---------------------------------------------------------------- the house you can go into (bottom left)
  {
    const b = box('inside_house');
    const wallY = b.y + b.h * 0.25;
    p.rect(b.x + b.w * 0.05, wallY, b.w * 0.9, b.y + b.h * 0.98 - wallY, '#fffde7', { sw: 1.2 });
    p.poly([[b.x - b.w * 0.08, wallY], [b.x + b.w * 0.5, b.y + b.h * 0.02], [b.x + b.w * 1.08, wallY]], '#424242', { sw: 1.2 });
    p.rect(b.x + b.w * 0.28, b.y + b.h * 0.5, b.w * 0.44, b.h * 0.48, '#212121', { sw: 1, r: 14 * S });
    p.circle(b.x + b.w * 0.63, b.y + b.h * 0.75, 6 * S, '#ffca28', { sw: 0.4 });
    p.rect(b.x + b.w * 0.36, b.y + b.h * 0.3, b.w * 0.28, b.h * 0.14, '#ffe082', { sw: 0.8 });
    p.line(b.x + b.w * 0.5, b.y + b.h * 0.3, b.x + b.w * 0.5, b.y + b.h * 0.44, { sw: 0.5 });
    p.emoji(b.x + b.w * 0.96, b.y + b.h * 0.92, '🌷', 40 * S);
  }

  // ---------------------------------------------------------------- the flying car: a bubbly car with great big feathery wings
  {
    const b = box('car_wings');
    const cx = b.x + b.w * 0.55;
    // two wings of grey feathers, fanning up from the roof
    for (const side of [-1, 1]) {
      const bx = cx + side * b.w * 0.14, by = b.y + b.h * 0.7;
      for (let i = 0; i < 5; i++) {
        const deg = -90 + side * (12 + i * 17), a = deg * Math.PI / 180;
        const len = b.h * (0.44 - i * 0.045);
        const fx = bx + Math.cos(a) * len * 0.5, fy = by + Math.sin(a) * len * 0.5;
        p.group(`rotate(${deg.toFixed(1)} ${fx.toFixed(1)} ${fy.toFixed(1)})`, () => {
          p.ellipse(fx, fy, len * 0.5, b.w * 0.075, i % 2 ? '#b0bec5' : '#90a4ae', { sw: 0.8 });
        });
      }
    }
    p.path(`M ${b.x + b.w * 0.18} ${b.y + b.h * 0.9} Q ${b.x + b.w * 0.2} ${b.y + b.h * 0.66} ${cx} ${b.y + b.h * 0.66} ` +
      `Q ${b.x + b.w * 0.92} ${b.y + b.h * 0.66} ${b.x + b.w * 0.94} ${b.y + b.h * 0.9} Z`, '#eceff1', { sw: 1.2 });
    for (const fx of [0.4, 0.68]) p.rect(b.x + b.w * (fx - 0.09), b.y + b.h * 0.72, b.w * 0.18, b.h * 0.09, '#b3e5fc', { sw: 0.7, r: 6 * S });
    for (const fx of [0.32, 0.8]) p.circle(b.x + b.w * fx, b.y + b.h * 0.92, b.w * 0.07, '#212121', { sw: 0.8 });
    p.emoji(b.x + b.w * 0.08, b.y + b.h * 0.8, '💨', 40 * S);
  }

  // ---------------------------------------------------------------- the ball cart
  {
    const b = box('ball_cart');
    p.rect(b.x + b.w * 0.05, b.y + b.h * 0.05, b.w * 0.9, b.h * 0.66, '#fafafa', { sw: 1.1, r: 8 * S });
    p.line(b.x + b.w * 0.05, b.y + b.h * 0.38, b.x + b.w * 0.95, b.y + b.h * 0.38, { sw: 0.8 });
    for (const [fx, fy, e] of [[0.3, 0.22, '⚽'], [0.7, 0.22, '🏀'], [0.3, 0.55, '🏐'], [0.7, 0.55, '🎾']]) p.emoji(b.x + b.w * fx, b.y + b.h * fy, e, 44 * S);
    for (const fx of [0.27, 0.73]) p.circle(b.x + b.w * fx, b.y + b.h * 0.84, b.w * 0.18, '#212121', { sw: 0.8 });
    for (const fx of [0.27, 0.73]) p.circle(b.x + b.w * fx, b.y + b.h * 0.84, b.w * 0.06, '#9e9e9e', { ink: false });
  }

  // ---------------------------------------------------------------- the baseball game: a little sandy diamond
  {
    const b = box('baseball');
    const cx = b.x + b.w * 0.5, cy = b.y + b.h * 0.55, r = Math.min(b.w, b.h) * 0.4;
    p.poly([[cx, cy - r], [cx + r * 1.2, cy], [cx, cy + r], [cx - r * 1.2, cy]], '#e0b97a', { sw: 1 });
    p.circle(cx, cy, r * 0.18, '#c69c6d', { sw: 0.5 });
    for (const [x, y] of [[cx, cy - r], [cx + r * 1.2, cy], [cx - r * 1.2, cy]]) p.rect(x - 14 * S, y - 14 * S, 28 * S, 28 * S, '#ffffff', { sw: 0.6 });
    p.poly([[cx, cy + r - 16 * S], [cx + 16 * S, cy + r], [cx, cy + r + 14 * S], [cx - 16 * S, cy + r]], '#ffffff', { sw: 0.6 });
    p.line(cx - 40 * S, cy + r * 0.85, cx - 110 * S, cy + r * 0.45, { sw: 2.4, stroke: '#8d6e63' });
    p.emoji(cx + 30 * S, cy - r * 0.4, '⚾', 40 * S);
    p.emoji(cx + r * 1.05, cy + r * 0.7, '🧢', 44 * S);
    p.emoji(cx - r * 1.05, cy - r * 0.6, '🧤', 40 * S);
  }

  // ---------------------------------------------------------------- the red tent and the blue tent, with little blue stars by them
  {
    const r = box('tent_red'), b = box('tent_blue');
    tent(p, r.x + r.w * 0.06, r.y + r.h * 0.08, r.w * 0.88, r.h * 0.88, '#e53935', '#8e1b1b');
    tent(p, b.x + b.w * 0.05, b.y + b.h * 0.08, b.w * 0.9, b.h * 0.88, '#1e88e5', '#0d3c78');
    for (const [fx, fy] of [[0.83, 0.75], [0.89, 0.79], [0.95, 0.74], [0.82, 0.85], [0.98, 0.83]]) {
      p.star(X(fx), Y(fy), 24 * S, null, { sw: 0.6, stroke: '#5c6bc0' });
    }
  }

  // ---------------------------------------------------------------- grass, flowers and rocks in the empty bits
  const BUILT = [[0, 0.62, 0.3, 1], [0.34, 0.42, 0.56, 0.72], [0.35, 0.76, 0.6, 1], [0.62, 0.77, 1, 1], [0.83, 0.36, 1, 0.64],
    [0.53, 0.33, 0.72, 0.56], [0.09, 0.45, 0.27, 0.62], [0.28, 0.5, 0.42, 0.75], [0.69, 0.37, 0.86, 0.68]];
  const free = (x, y) => y > Y(curveY(RIDGE, x / W) + 0.05) && Math.abs(y - Y(curveY(ROAD, x / W))) > 110 * S &&
    !BUILT.some(([x0, y0, x1, y1]) => x > X(x0) && x < X(x1) && y > Y(y0) && y < Y(y1));
  for (let i = 0; i < 260; i++) {
    const x = rnd() * W, y = rnd() * H;
    if (!free(x, y)) continue;
    for (const d of [-1, 0, 1]) p.line(x, y, x + d * 7 * S, y - (14 + (d ? 0 : 6)) * S, { sw: 0.3, stroke: '#558b2f' });
  }
  for (let i = 0, n = 0; i < 400 && n < 26; i++) {
    const x = rnd() * W, y = rnd() * H;
    if (!free(x, y)) continue;
    n++;
    p.emoji(x, y, ['🌼', '🌷', '🍄', '🪨', '🌸'][n % 5], (26 + rnd() * 14) * S);
  }
  // the orange flowers under the moon (they're in the drawing too)
  for (let i = 0; i < 7; i++) p.emoji(X(0.27 + i * 0.012), Y(0.445 + (i % 2) * 0.012), i % 2 ? '🌼' : '🌻', 34 * S);

  writeSvg('assets/camp_level1.svg', W, H, p, g);
}

// ======================================================================= inside the house
{
  const W = 3442, H = 2733;
  const S = W / 2400;
  const p = scenePen(S);
  const cfg = JSON.parse(fs.readFileSync(path.join(ROOT, 'assets/inside_house.json'), 'utf8'));
  const box = id => {
    const h = cfg.hotspots.find(o => o.id === id);
    return { x: h.px * W, y: h.py * H, w: h.pw * W, h: h.ph * H };
  };
  const WALL = 0.3;

  const g = scenePen(S);   // the walls and the floor
  drawSceneWall(g, 0, W, H * WALL, { pattern: 'stripes', color: '#ffe0b2', stripe: 'rgba(255,255,255,0.45)', dot: 'rgba(233,30,99,0.3)' });
  drawSceneFloor(g, H * WALL, W, H * (1 - WALL), { pattern: 'planks', color: '#d7a86e', skirting: '#8b5a2b' });

  // ---------------------------------------------------------------- a round rug under the craft table
  {
    const b = box('craft_table');
    ['#f48fb1', '#fff59d', '#80deea'].forEach((c, i) => {
      p.ellipse(b.x + b.w * 0.5, b.y + b.h * 0.55, b.w * (0.62 - i * 0.12), b.h * (0.62 - i * 0.12), c, { sw: 0.6 });
    });
  }

  // ---------------------------------------------------------------- the camp painting (the way out): a sunset over the camp's hill, with the tents
  {
    const b = box('camp_painting');
    const x = b.x + b.w * 0.08, y = b.y + b.h * 0.08, w = b.w * 0.84, h = b.h * 0.84;
    p.rect(x - 22 * S, y - 22 * S, w + 44 * S, h + 44 * S, '#212121', { sw: 1.2, r: 10 * S });
    ['#fff176', '#ffb74d', '#ef5350'].forEach((c, i) => p.rect(x, y + h * i / 3, w, h / 3, c, { ink: false }));
    p.circle(x + w * 0.45, y + h * 0.58, h * 0.16, '#fdd835', { sw: 0.6 });
    p.path(`M ${x} ${y + h} Q ${x + w * 0.45} ${y + h * 0.35} ${x + w} ${y + h} Z`, '#2e7d32', { sw: 0.8 });
    p.poly([[x + w * 0.32, y + h * 0.74], [x + w * 0.4, y + h * 0.92], [x + w * 0.24, y + h * 0.92]], '#e53935', { sw: 0.5 });
    p.poly([[x + w * 0.62, y + h * 0.76], [x + w * 0.7, y + h * 0.92], [x + w * 0.54, y + h * 0.92]], '#1e88e5', { sw: 0.5 });
    p.star(x + w * 0.85, y + h * 0.15, 20 * S, '#ffffff', { sw: 0.4 });
  }

  // ---------------------------------------------------------------- the comfy armchair (blue back, grey seat, a little bow)
  {
    const b = box('armchair');
    p.rect(b.x + b.w * 0.42, b.y + b.h * 0.02, b.w * 0.3, b.h * 0.48, '#1e88e5', { sw: 1.1, r: 16 * S });
    p.rect(b.x + b.w * 0.04, b.y + b.h * 0.48, b.w * 0.92, b.h * 0.2, '#cfd8dc', { sw: 1.1, r: 22 * S });
    for (const fx of [0.04, 0.8]) p.rect(b.x + b.w * fx, b.y + b.h * 0.48, b.w * 0.16, b.h * 0.48, '#cfd8dc', { sw: 1.1, r: 18 * S });
    p.emoji(b.x + b.w * 0.42, b.y + b.h * 0.58, '🎀', 46 * S);
  }

  // ---------------------------------------------------------------- the big wardrobe (one door shut, one open, with a shirt and boots inside)
  {
    const b = box('wardrobe');
    p.rect(b.x + b.w * 0.04, b.y + b.h * 0.02, b.w * 0.92, b.h * 0.94, '#6d4c41', { sw: 1.3, r: 8 * S });
    p.rect(b.x + b.w * 0.1, b.y + b.h * 0.07, b.w * 0.4, b.h * 0.84, '#4e342e', { sw: 1 });
    p.rect(b.x + b.w * 0.5, b.y + b.h * 0.07, b.w * 0.4, b.h * 0.84, '#fff8e1', { sw: 1 });
    p.circle(b.x + b.w * 0.45, b.y + b.h * 0.5, 8 * S, '#ffca28', { sw: 0.5 });
    p.line(b.x + b.w * 0.52, b.y + b.h * 0.2, b.x + b.w * 0.88, b.y + b.h * 0.2, { sw: 0.8 });
    p.emoji(b.x + b.w * 0.7, b.y + b.h * 0.36, '👕', 110 * S);
    p.emoji(b.x + b.w * 0.6, b.y + b.h * 0.8, '👢', 70 * S);
    p.emoji(b.x + b.w * 0.8, b.y + b.h * 0.8, '🧣', 60 * S);
  }

  // ---------------------------------------------------------------- the dining table (black) with two brown chairs
  {
    const b = box('dining_table');
    const ty = b.y + b.h * 0.3;
    for (const fx of [0.22, 0.65]) {
      p.rect(b.x + b.w * fx, b.y + b.h * 0.04, b.w * 0.2, b.h * 0.46, '#795548', { sw: 1, r: 10 * S });
      p.rect(b.x + b.w * (fx - 0.02), b.y + b.h * 0.6, b.w * 0.24, b.h * 0.1, '#795548', { sw: 1 });
      for (const lx of [0, 0.19]) p.rect(b.x + b.w * (fx + lx), b.y + b.h * 0.7, b.w * 0.03, b.h * 0.26, '#5d4037', { sw: 0.7 });
    }
    p.rect(b.x + b.w * 0.03, ty, b.w * 0.94, b.h * 0.1, '#263238', { sw: 1.1 });
    for (const fx of [0.05, 0.92]) p.rect(b.x + b.w * fx, ty + b.h * 0.1, b.w * 0.03, b.h * 0.55, '#263238', { sw: 0.9 });
    p.emoji(b.x + b.w * 0.15, ty - 40 * S, '🕯️', 60 * S);
    p.emoji(b.x + b.w * 0.5, ty - 36 * S, '🍎', 54 * S);
  }

  // ---------------------------------------------------------------- the tea corner: a little round table with the pink teapot
  {
    const b = box('tea_corner');
    p.ellipse(b.x + b.w * 0.5, b.y + b.h * 0.85, b.w * 0.46, b.h * 0.13, '#a1887f', { sw: 0.9 });
    p.ellipse(b.x + b.w * 0.5, b.y + b.h * 0.5, b.w * 0.26, b.h * 0.32, '#f06292', { sw: 1 });
    for (const flip of [-1, 1]) {
      p.ellipse(b.x + b.w * (0.5 + flip * 0.3), b.y + b.h * 0.46, b.w * 0.1, b.h * 0.14, null, { sw: 0.9, stroke: '#ec407a' });
    }
    p.rect(b.x + b.w * 0.44, b.y + b.h * 0.38, b.w * 0.12, b.h * 0.24, '#fce4ec', { sw: 0.7 });
    p.emoji(b.x + b.w * 0.88, b.y + b.h * 0.72, '🍵', 40 * S);
  }

  // ---------------------------------------------------------------- the craft table: an oval table seen from above, with six chairs and crafts on it
  {
    const b = box('craft_table');
    const cx = b.x + b.w * 0.5, cy = b.y + b.h * 0.53, rx = b.w * 0.3, ry = b.h * 0.3;
    for (let i = 0; i < 6; i++) {
      const a = (i / 6) * Math.PI * 2 + Math.PI / 6;
      const x = cx + Math.cos(a) * rx * 1.35, y = cy + Math.sin(a) * ry * 1.4;
      p.group(`rotate(${(a * 180 / Math.PI + 90).toFixed(1)} ${x.toFixed(1)} ${y.toFixed(1)})`, () => {
        p.rect(x - 60 * S, y - 45 * S, 120 * S, 90 * S, '#795548', { sw: 1, r: 8 * S });
        p.rect(x - 60 * S, y + 30 * S, 120 * S, 22 * S, '#5d4037', { sw: 0.8 });
      });
    }
    p.ellipse(cx, cy, rx, ry, '#bcaaa4', { sw: 1.2 });
    for (const [fx, fy] of [[-0.55, 0], [0, -0.55], [0.55, 0.05], [0, 0.55]]) {
      p.circle(cx + rx * fx, cy + ry * fy, ry * 0.26, '#fffde7', { sw: 0.8 });
    }
    for (const [fx, fy, e] of [[-0.55, 0, '✂️'], [0, -0.55, '🧶'], [0.55, 0.05, '🖌️'], [0, 0.55, '📎'], [-0.2, 0.05, '🎨'], [0.25, -0.1, '🧩']]) {
      p.emoji(cx + rx * fx, cy + ry * fy, e, 50 * S);
    }
  }

  // ---------------------------------------------------------------- the kitchen sink: brown cupboards, a tall grey tap, soap and a plant
  {
    const b = box('kitchen_sink');
    const top = b.y + b.h * 0.42;
    p.rect(b.x + 10 * S, top, b.w * 0.94, b.y + b.h - top - 10 * S, '#8d6e63', { sw: 1.2 });
    p.rect(b.x + 10 * S, top - 20 * S, b.w * 0.96, 30 * S, '#a1887f', { sw: 1 });
    for (const fx of [0.25, 0.7]) {
      p.rect(b.x + b.w * (fx - 0.2), top + b.h * 0.08, b.w * 0.38, b.h * 0.44, '#795548', { sw: 0.8 });
      p.ellipse(b.x + b.w * fx, top + b.h * 0.3, 12 * S, 40 * S, '#eceff1', { sw: 0.6 });
    }
    p.path(`M ${b.x + b.w * 0.36} ${top - 20 * S} L ${b.x + b.w * 0.36} ${b.y + b.h * 0.08} Q ${b.x + b.w * 0.36} ${b.y + b.h * 0.0} ` +
      `${b.x + b.w * 0.25} ${b.y + b.h * 0.02} L ${b.x + b.w * 0.22} ${b.y + b.h * 0.12}`, null, { sw: 2.4, stroke: '#78909c' });
    p.emoji(b.x + b.w * 0.22, b.y + b.h * 0.18, '💧', 40 * S);
    p.emoji(b.x + b.w * 0.08, top - 50 * S, '🍎', 46 * S);
    p.emoji(b.x + b.w * 0.55, top - 50 * S, '🧼', 46 * S);
    p.emoji(b.x + b.w * 0.86, top - 70 * S, '🪴', 76 * S);
  }

  // ---------------------------------------------------------------- the fireplace (bottom middle)
  {
    const x = W * 0.32, y = H * 0.79, w = W * 0.22, h = H * 0.21;
    p.rect(x, y, w, h, '#a1887f', { sw: 1.2 });
    p.rect(x - 20 * S, y - 10 * S, w + 40 * S, 36 * S, '#6d4c41', { sw: 1 });
    p.rect(x + w * 0.18, y + h * 0.3, w * 0.64, h * 0.7, '#3e2723', { sw: 1, r: 30 * S });
    p.emoji(x + w * 0.5, y + h * 0.72, '🔥', 110 * S);
    p.emoji(x + w * 0.2, y - 46 * S, '🕰️', 50 * S);
    p.emoji(x + w * 0.8, y - 46 * S, '🧦', 50 * S);
  }

  // ---------------------------------------------------------------- the aquarium (bottom right)
  {
    const b = box('aquarium');
    p.rect(b.x + b.w * 0.08, b.y + b.h * 0.06, b.w * 0.84, b.h * 0.6, 'rgba(129, 212, 250, 0.8)', { sw: 1.2, r: 10 * S });
    p.rect(b.x + b.w * 0.08, b.y + b.h * 0.06, b.w * 0.84, b.h * 0.1, '#5c6bc0', { sw: 1 });
    p.rect(b.x + b.w * 0.04, b.y + b.h * 0.66, b.w * 0.92, b.h * 0.3, '#5c6bc0', { sw: 1.1 });
    p.path(`M ${b.x + b.w * 0.1} ${b.y + b.h * 0.64} Q ${b.x + b.w * 0.3} ${b.y + b.h * 0.56} ${b.x + b.w * 0.5} ${b.y + b.h * 0.64} ` +
      `T ${b.x + b.w * 0.9} ${b.y + b.h * 0.64}`, '#ffe082', { sw: 0.5 });
    for (const [fx, fy, e, s] of [[0.3, 0.32, '🐠', 60], [0.66, 0.42, '🐟', 54], [0.5, 0.25, '🫧', 36], [0.8, 0.56, '🌿', 50], [0.2, 0.56, '🐚', 40]]) {
      p.emoji(b.x + b.w * fx, b.y + b.h * fy, e, s * S);
    }
  }

  // ---------------------------------------------------------------- a cat and a plant in the corners
  p.emoji(W * 0.62, H * 0.33, '🪴', 90 * S);
  p.emoji(W * 0.3, H * 0.95, '🐈', 70 * S);

  writeSvg('assets/inside_house.svg', W, H, p, g);
}
