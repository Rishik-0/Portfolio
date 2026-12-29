import { heroParticles } from './hero-particles';

type Line = readonly [number, number];
type Cubic = readonly [number, number, number, number, number, number];
type Glyph = { width: number; paths: readonly (readonly [Line, ...(Line | Cubic)[]])[] };

// Original centre lines in a 16-unit cap height. The bowls and diagonals
// have their own widths so they retain their counters on a small dot grid.
const glyphs: Record<string, Glyph> = {
  R: {width:11, paths:[[[0,16],[0,0],[6,0],[9.4,0,11,1.7,11,4],
    [11,6.9,8.8,8,6.1,8],[0,8]], [[5.9,8],[11,16]]]},
  I: {width:0, paths:[[[0,0],[0,16]]]},
  S: {width:10.5, paths:[[[10.4,3.4],[10.2,1.2,8.1,0,5.4,0],
    [2.4,0,0,1.5,0,4.2],[0,9,10.5,6.4,10.5,11.6],
    [10.5,14.5,8.2,16,5.2,16],[2.7,16,.3,14.7,0,12.1]]]},
  H: {width:10.6, paths:[[[0,0],[0,16]], [[10.6,0],[10.6,16]], [[0,8],[10.6,8]]]},
  L: {width:9.8, paths:[[[0,0],[0,16],[9.8,16]]]},
  K: {width:10.5, paths:[[[0,0],[0,16]], [[10.5,0],[0,9]], [[4,5.6],[10.5,16]]]},
  A: {width:11.6, paths:[[[0,16],[5.5,0],[6.1,0],[11.6,16]], [[2.4,10.2],[9.2,10.2]]]},
  J: {width:8.8, paths:[[[8.8,0],[8.8,11.1],[8.8,14.1,7.1,16,4.3,16],
    [1.8,16,0,14.6,0,12.3],[0,11.7]]]},
  P: {width:11, paths:[[[0,16],[0,0],[6,0],[9.4,0,11,1.7,11,4],
    [11,6.9,8.8,8,6.1,8],[0,8]]]},
};
const heroGlyphs: Record<string, Glyph> = {
  R: {width:11.2, paths:[[[0,16],[0,0],[6.1,0],[9.2,0,10.9,1.7,10.9,4.15],
    [10.9,6.75,9.05,8.1,6.2,8.1],[0,8.1]], [[6.0,8.1],[11.2,16]]]},
  P: {width:11.1, paths:[[[0,16],[0,0],[6.1,0],[9.55,0,11.1,1.65,11.1,4.2],
    [11.1,6.88,9.23,8.2,6.12,8.2],[0,8.2]]]},
  S: {width:10.7, paths:[[[10.35,3.2],[10.03,1.2,8.3,0,5.42,0],
    [2.35,0,.2,1.34,.2,3.8],[.2,6.13,2.27,7.17,5.55,8.05],
    [8.65,8.88,10.7,9.78,10.7,12.03],[10.7,14.53,8.66,16,5.40,16],
    [2.30,16,.60,14.92,0,12.4]]]},
  A: {width:11.9, paths:[[[0,16],[5.4,0],[6.5,0],[11.9,16]], [[2,10.5],[9.9,10.5]]]},
  K: {width:10.9, paths:[[[0,0],[0,16]], [[10.7,0],[0,9.34]], [[4.1,5.71],[10.9,16]]]},
};
const kerning: Record<string, number> = {RI:-.16, IS:-.12, IK:-.12, RA:-.36, AJ:-.28};
const nameLines = ['RISHIK', 'RAJ P'] as const;
const {grid} = heroParticles;

export function wordmarkSpec(width: number, height: number) {
  const stacked = width < grid.stackBelow;
  const approximateCap = Math.min(width * grid.widthFraction / (stacked ? 3.9 : 7.8),
    height * (stacked ? .26 : grid.heightFraction));
  const [min, max] = grid.pitchRange;
  const pitch = min + (max - min) * Math.max(0, Math.min(1, (width - 390) / 1530));
  const capRows = Math.max(9, Math.min(36, Math.round(approximateCap / pitch)));
  const stroke = Math.min(grid.strokes.find(([start]) => width >= start)?.[1] ?? 2,
    Math.max(2, Math.floor(capRows / 3)));
  return {stacked, capRows, stroke, key: `${Number(stacked)}/${capRows}/${stroke}`};
}

function rasterGlyph(glyph: Glyph, rows: number, stroke: number, widthRatio: number) {
  const span = rows - stroke;
  const padding = (stroke - 1) * .5;
  const columns = Math.round(glyph.width * span / 16 * widthRatio) + stroke;
  const sx = glyph.width ? (columns - stroke) / glyph.width : 0;
  const sy = span / 16;
  const segments: number[][] = [];
  for (const [start, ...path] of glyph.paths) {
    let [ax, ay] = start;
    for (const mark of path) {
      let px = ax, py = ay;
      const steps = mark.length === 2 ? 1 : 12;
      for (let step = 1; step <= steps; step++) {
        const t = step / steps, u = 1 - t;
        const x = mark.length === 2 ? mark[0] : u**3*ax + 3*u*u*t*mark[0] + 3*u*t*t*mark[2] + t**3*mark[4];
        const y = mark.length === 2 ? mark[1] : u**3*ay + 3*u*u*t*mark[1] + 3*u*t*t*mark[3] + t**3*mark[5];
        const dx = (x - px) * sx, dy = (y - py) * sy;
        segments.push([px * sx + padding, py * sy + padding, dx, dy, 1 / Math.max(.0001, dx*dx + dy*dy)]);
        px = x; py = y;
      }
      ax = px; ay = py;
    }
  }
  const dots: Line[] = [];
  const radiusSquared = (stroke * .5 - .035)**2;
  for (let x = 0; x < columns; x++) for (let y = 0; y < rows; y++) {
    for (const [ax, ay, dx, dy, inverse] of segments) {
      const rx = x - ax, ry = y - ay;
      const t = Math.max(0, Math.min(1, (rx*dx + ry*dy) * inverse));
      if ((rx - t*dx)**2 + (ry - t*dy)**2 > radiusSquared) continue;
      dots.push([x, y]);
      break;
    }
  }
  return {columns, dots};
}

export function makeWordmark(spec: ReturnType<typeof wordmarkSpec>, text?:readonly string[]) {
  const {capRows, stroke, stacked} = spec;
  const shapes = new Map(Object.entries(glyphs).map(([letter, glyph]) => [letter, rasterGlyph(text?glyph:heroGlyphs[letter]??glyph, capRows, stroke, text?1:grid.letterWidth)]));
  const gap = Math.max(2, Math.round(capRows * grid.letterGap));
  const wordGap = Math.round(capRows * grid.wordGap);
  const leading = Math.ceil(capRows * grid.lineGap);
  const lines = (text ?? (stacked ? nameLines : [nameLines.join(' ')])).map(text => {
    const dots: Line[] = [];
    let x = 0, previous = '';
    for (const letter of text) {
      if (letter === ' ') {
        x += wordGap - gap;
        previous = '';
        continue;
      }
      const shape = shapes.get(letter)!;
      x += Math.round(gap * (kerning[previous + letter] ?? 0));
      for (const [dx, y] of shape.dots) dots.push([x + dx, y]);
      x += shape.columns + gap;
      previous = letter;
    }
    return {width:x - gap, dots};
  });
  const columns = Math.max(...lines.map(line => line.width)) + 2;
  const rows = lines.length * capRows + (lines.length - 1) * leading + 2;
  const radius = (text ? .62 : grid.diameterRatio) * .5;
  const points = new Float32Array(lines.reduce((n, line) => n + line.dots.length, 0) * 3);
  let index = 0;
  lines.forEach((line, row) => {
    const left = 1.5 + Math.floor((columns - 2 - line.width) / 2);
    const top = 1.5 + row * (capRows + leading);
    for (const [x,y] of line.dots) {
      points[index++] = (x + left) / columns;
      points[index++] = (y + top) / rows;
      points[index++] = radius / columns;
    }
  });
  const first = shapes.get(text?.[0][0]??'R')!;
  const left = 1.5 + Math.floor((columns - 2 - lines[0].width) / 2);
  const top = 1.5;
  const ink = [
    (left - radius) / columns, (top - radius) / rows,
    (first.columns - 1 + radius * 2) / columns, (capRows - 1 + radius * 2) / rows,
  ] as const;
  return {...spec, columns, rows, points, ink, radius, aspect: columns / rows};
}

export type Wordmark = ReturnType<typeof makeWordmark>;

export const skillsWordmark=()=>makeWordmark({stacked:false,capRows:23,stroke:4,key:'skills'},['SKILLS']);

export function wordmarkSvg(mark: Wordmark,fill='#0c0c0c') {
  let circles = '';
  const {points, columns, rows, radius} = mark;
  for (let i = 0; i < points.length; i += 3) {
    circles += `<circle cx="${Math.round(points[i] * columns * 2) / 2}" cy="${Math.round(points[i + 1] * rows * 2) / 2}" r="${radius}"/>`;
  }
  return `<svg xmlns="http://www.w3.org/2000/svg" width="${columns}" height="${rows}" viewBox="0 0 ${columns} ${rows}" fill="${fill}">${circles}</svg>`;
}
