// The weaving of src/weave.rs, so that this page shows what the program shows.
// A change there needs the same change here.

export const WIDTH = 48;
export const HEIGHT = 56;
export const BORDER = 8;

export const DYES = [
  { name: 'madder', colour: '#9e2b25' },
  { name: 'brick', colour: '#c4572b' },
  { name: 'saffron', colour: '#d19a2e' },
  { name: 'olive', colour: '#6b7638' },
  { name: 'teal', colour: '#2f736b' },
  { name: 'indigo', colour: '#27406b' },
  { name: 'aubergine', colour: '#5e2b4a' },
  { name: 'walnut', colour: '#6e452a' },
];
const CREAMS = ['#efe3c8', '#e8d5ab', '#f3ecde'];
const DARKS = ['#241a1a', '#1b1f2e', '#2e2018'];

// A thread is its place in the palette.
export const [GROUND, DARK, CREAM, FIRST, SECOND] = [0, 1, 2, 3, 4];

// `c` is cream, `g` is the ground colour, `.` is the band.
export const BORDERS = [
  ['cc....cc', 'gcc..ccg', 'g.cccc.g', '...cc...', '........'],
  ['cccccccc', '.cccccc.', '..cggc..', '...cc...', '........'],
  ['........', '.ccccccc', '.c.c.c.c', '.c.c.c.c', '........'],
  ['...cc...', '..cggc..', '.cggggc.', '..cggc..', '...cc...'],
  ['ccccc...', 'c...c...', 'c.c.c.cc', 'c.ccc.c.', 'c.....cc'],
];
const RINGS = ['cd1', 'c1d', 'd1c', 'c12', 'dc2', 'c2d'];
const RING = { c: CREAM, d: DARK, 1: FIRST, 2: SECOND };

const u64 = (n) => BigInt.asUintN(64, n);

// FNV-1a for the seed, then splitmix64.
function random(text) {
  let state = 0xcbf29ce484222325n;
  for (const byte of new TextEncoder().encode(text)) state = u64((state ^ BigInt(byte)) * 0x100000001b3n);
  const next = () => {
    state = u64(state + 0x9e3779b97f4a7c15n);
    let z = state;
    z = u64((z ^ (z >> 30n)) * 0xbf58476d1ce4e5b9n);
    z = u64((z ^ (z >> 27n)) * 0x94d049bb133111ebn);
    return z ^ (z >> 31n);
  };
  const below = (end) => Number((next() >> 32n) % BigInt(end));
  return { next, below, pick: (items) => items[below(items.length)] };
}

export function dye(name) {
  const rng = random(name);
  const ground = rng.below(8);
  const accents = [(ground + 2 + rng.below(2)) % 8, (ground + 5 + rng.below(2)) % 8];
  if (rng.below(2) === 0) accents.reverse();
  const dyes = [ground, ...accents];
  const [base, first, second] = dyes.map((dye) => DYES[dye].colour);
  return { dyes, palette: [base, rng.pick(DARKS), rng.pick(CREAMS), first, second] };
}

function design(commit) {
  const rng = random(commit);
  const [guard, band] = rng.pick([[FIRST, SECOND], [SECOND, FIRST], [FIRST, DARK], [SECOND, DARK]]);
  return {
    guard,
    band,
    border: rng.below(BORDERS.length),
    corner: rng.pick([0, 3, 4, 5]),
    cornerFill: rng.pick([FIRST, SECOND]),
    size: [rng.pick([7, 8]), rng.pick([8, 9, 10])],
    rings: [...rng.pick(RINGS)].map((ring) => RING[ring]),
    teeth: rng.pick([null, CREAM, DARK]),
    core: rng.pick([[GROUND, CREAM, DARK, FIRST], [FIRST, CREAM, DARK, SECOND], [SECOND, CREAM, DARK, FIRST]]),
    bits: rng.next(),
  };
}

const half = (n) => Math.floor(n / 2);

// How many steps inside a stepped diamond a thread is, or -1 outside it.
function level(cx, cy, [width, height]) {
  const inside = width * height - (half(cx) * height + half(cy) * width + 1);
  return inside < 0 ? -1 : Math.floor(inside / height);
}

function thread(plan, x, y) {
  const cx = WIDTH / 2 - 1 - x;
  const cy = HEIGHT / 2 - 1 - y;
  const depth = Math.min(x, y);
  if (depth === 0 || depth === 7) return DARK;
  if (depth === 1) return plan.guard;
  if (x < BORDER && y < BORDER) {
    const away = Math.abs(x - 4) + Math.abs(y - 4);
    return away === 0 ? GROUND : away <= 2 ? CREAM : plan.band;
  }
  if (depth < BORDER) {
    const along = y < x ? cx : cy + 4;
    return { c: CREAM, g: GROUND, '.': plan.band }[BORDERS[plan.border][depth - 2][along % 8]];
  }
  const step = level(cx, cy, plan.size);
  if (step >= 0) {
    return plan.rings[step] ?? plan.core[Number((plan.bits >> BigInt(2 * (half(cy) * 5 + half(cx)))) & 3n)];
  }
  const corner = half(x - BORDER) + half(y - BORDER);
  if (corner < plan.corner) return plan.cornerFill;
  if (corner === plan.corner && plan.corner > 0) return CREAM;
  const toothed = plan.teeth !== null && half(cy) % 2 === 0;
  return toothed && level(cx, cy, plan.size.map((n) => n + 1)) >= 0 ? plan.teeth : GROUND;
}

export function weave(name, commit) {
  const plan = design(commit);
  const grid = Array.from({ length: HEIGHT }, (_, y) =>
    Array.from({ length: WIDTH }, (_, x) => thread(plan, Math.min(x, WIDTH - 1 - x), Math.min(y, HEIGHT - 1 - y))));
  return { name, commit, label: `${name} · ${commit.slice(0, 7)}`, plan, grid, ...dye(name) };
}

// The name that the program takes from an address: its last part, in lower case.
export function repositoryName(address) {
  const parts = address.trim().split(/[/\\:]/).filter((part) => !['', '.', '.git'].includes(part));
  return (parts.at(-1) ?? '').replace(/\.git$/, '').toLowerCase();
}

// Rows of colours as SVG paths, one for each colour. No colour leaves a gap.
export function paths(rows) {
  const byColour = new Map();
  rows.forEach((row, y) => {
    for (let x = 0; x < row.length;) {
      let end = x + 1;
      while (end < row.length && row[end] === row[x]) end += 1;
      if (row[x]) byColour.set(row[x], `${byColour.get(row[x]) ?? ''}M${x} ${y}h${end - x}v1h-${end - x}z`);
      x = end;
    }
  });
  return [...byColour].map(([colour, d]) => `<path fill="${colour}" d="${d}"/>`).join('');
}
