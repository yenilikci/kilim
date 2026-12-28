import { weave, dye, paths, repositoryName, DYES, BORDERS, WIDTH, HEIGHT, BORDER, GROUND, DARK, CREAM } from './weave.js';
import { weaveHeading } from './letters.js';
import { hangCloth, hangTassels } from './wind.js';

const $ = (id) => document.getElementById(id);
const root = document.documentElement;
const still = matchMedia('(prefers-reduced-motion: reduce)');
const RELEASE = '270fe43c3970b004389bcea752830728726f40f2';
const MOTIFS = ['running water', 'wolf’s mouth', 'comb', 'eye', 'hook'];
const NAMES = ['kilim', 'turna', 'tortu', 'git', 'react', 'sqlite', 'curl', 'neovim'];

// The first commits of the three repositories.
const HISTORY = {
  kilim: ['f6ebf5a6310d71823211142e8a49d77e580ab9e6', 'f33daba37e271a6185b110dd135df0b75b416db8', RELEASE],
  turna: ['ac8103201b2792c874835701df0f66cc9c3c2618', '004cc39a4fd70dadd03ab4bcfbfcedd054495fad', 'cbf6129b57440ee603d741a97bd3a83ef9f2d9a5', 'b7a8dc448381b6e927b28727dc5faf26e2067f1a', '690de1b06d116828471f92889d2f7596f3954662', 'd786fe5968d9f021ce5b3cfa6769a0893925daa7'],
  tortu: ['ca0e7cd0baaa744e5e64aa09f592711d7f067aef', '3ade598f4ec22fec9e562866ac6eefd201029b1e', '7cc93d543da9fe7d07f31bb08496d4cd73a1f1f3', 'afcd115372b4fd28e0e2c88d087f065a06ec0345', 'c1921aa4b177f98ccfad5a193f80a9cda1f6553d', '5678dc42311a7dc145c3999a8f7849578d878ea2'],
};

/* Colours */

const channels = (hex) => [1, 3, 5].map((at) => parseInt(hex.slice(at, at + 2), 16));
const toHex = (rgb) => `#${rgb.map((n) => Math.round(n).toString(16).padStart(2, '0')).join('')}`;
const mix = (from, to, part) => toHex(channels(from).map((n, i) => n + (channels(to)[i] - n) * part));
function light(hex) {
  const [r, g, b] = channels(hex).map((n) => (n / 255 <= 0.04045 ? n / 255 / 12.92 : ((n / 255 + 0.055) / 1.055) ** 2.4));
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
}
const contrast = (a, b) => (Math.max(light(a), light(b)) + 0.05) / (Math.min(light(a), light(b)) + 0.05);
// A dye in the shade: only as dark as cream text on it needs.
function shade(dye, cream) {
  let part = 0;
  while (contrast(mix(dye, '#000000', part), cream) < 5) part += 0.02;
  return mix(dye, '#000000', part);
}

/* The cloth */

const picture = (rows, scale = 1) => {
  const [width, height] = [rows[0].length, rows.length];
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${width} ${height}" width="${width * scale}" height="${height * scale}" preserveAspectRatio="none" shape-rendering="crispEdges">${paths(rows)}</svg>`;
};
const url = (svg) => `url("data:image/svg+xml,${encodeURIComponent(svg)}")`;
const colours = (kilim) => kilim.grid.map((row) => row.map((thread) => kilim.palette[thread]));

// The wool on top of flat colours: each thread is two warps wide and three wefts high.
function wool(size) {
  const tile = new OffscreenCanvas(size, size * 2);
  const ctx = tile.getContext('2d');
  const [width, height, gap] = [size / 2, size / 3, Math.max(1, size / 12)];
  for (let row = 0; row < 6; row += 1) {
    ctx.fillStyle = 'rgb(0 0 0 / .24)';
    ctx.fillRect(0, (row + 1) * height - gap, size, gap);
    for (let i = -1; i < 2; i += 1) {
      const x = (i + (row % 2) / 2) * width;
      ctx.fillStyle = 'rgb(0 0 0 / .1)';
      ctx.fillRect(x, row * height, gap, height - gap);
      ctx.fillStyle = 'rgb(255 255 255 / .09)';
      ctx.fillRect(x + gap * 2, row * height + gap / 2, width - gap * 3, gap);
    }
  }
  return tile;
}

function cloth(kilim, size) {
  const canvas = new OffscreenCanvas(WIDTH * size, HEIGHT * size);
  const ctx = canvas.getContext('2d');
  colours(kilim).forEach((row, y) => row.forEach((colour, x) => {
    ctx.fillStyle = colour;
    ctx.fillRect(x * size, y * size, size, size);
  }));
  if (size < 5) return canvas;
  // Abrash: hand-dyed wool is never one even colour. The commit says how uneven.
  for (let y = 0; y < HEIGHT; y += 1) {
    const uneven = parseInt(kilim.commit[Math.floor(y / 2) % 40], 16) / 15 - 0.5;
    ctx.fillStyle = uneven < 0 ? `rgb(0 0 0 / ${-uneven * 0.14})` : `rgb(255 255 255 / ${uneven * 0.1})`;
    ctx.fillRect(0, y * size, canvas.width, size);
  }
  ctx.fillStyle = ctx.createPattern(wool(size), 'repeat');
  ctx.fillRect(0, 0, canvas.width, canvas.height);
  // Where two colours meet, a kilim has a slit.
  ctx.fillStyle = 'rgb(0 0 0 / .4)';
  kilim.grid.forEach((row, y) => row.forEach((thread, x) => {
    if (x > 0 && thread !== row[x - 1]) ctx.fillRect(x * size - size / 16, y * size, size / 8, size);
  }));
  return canvas;
}

/* The loom */

const loom = document.createElement('canvas');
const ctx = loom.getContext('2d');
const FRINGE = 4; // rows of bare warp at each end
let size = 0;
let done = 0; // rows that are woven, from the bottom up
let current = null; // the cloth on the loom
let running = 0;
let hanging = null; // the same cloth, in the wind

function drawLoom(cream) {
  if (hanging) hanging.fresh = true;
  ctx.clearRect(0, 0, loom.width, loom.height);
  const width = Math.max(1, Math.round(size / 7));
  for (let i = 0; i < WIDTH * 2; i += 1) {
    const x = Math.round((i + 0.5) * size / 2 - width / 2);
    ctx.fillStyle = cream;
    ctx.fillRect(x, 0, width, loom.height);
    ctx.fillStyle = 'rgb(0 0 0 / .35)';
    ctx.fillRect(x + width / 2, 0, width / 2, loom.height);
  }
  const rows = Math.floor(done);
  const top = HEIGHT - rows;
  const { width: w } = current;
  if (rows > 0) ctx.drawImage(current, 0, top * size, w, rows * size, 0, (FRINGE + top) * size, w, rows * size);
  if (rows === HEIGHT || done === 0) return;
  // The row at work: the thread goes to the right, and the next one comes back.
  const part = Math.max(size, Math.round((done - rows) * w));
  const x = rows % 2 ? w - part : 0;
  const y = (FRINGE + top - 1) * size;
  ctx.drawImage(current, x, (top - 1) * size, part, size, x, y, part, size);
  ctx.fillStyle = cream;
  ctx.fillRect(rows % 2 ? x - size * 2 : x + part, y, size * 2, size);
}

// Runs `step` with the part of the time that has passed, until another run starts.
function run(time, step) {
  running += 1;
  const mine = running;
  return new Promise((resolve) => {
    const start = performance.now();
    requestAnimationFrame(function frame(now) {
      if (mine !== running) return;
      const part = Math.min(1, Math.max(0, now - start) / time);
      step(part);
      if (part < 1) requestAnimationFrame(frame); else resolve();
    });
  });
}

async function putOnLoom(kilim, change) {
  const next = cloth(kilim, size);
  const cream = kilim.palette[CREAM];
  const before = current;
  current = next;
  const show = () => drawLoom(cream);
  if (still.matches || change === 'size') {
    running += 1;
    done = HEIGHT;
    show();
  } else if (change === 'name' && done === HEIGHT) {
    // The same pattern in other wool: the new colour soaks in.
    await run(600, (part) => {
      show();
      ctx.globalAlpha = 1 - part;
      ctx.drawImage(before, 0, FRINGE * size);
      ctx.globalAlpha = 1;
    });
  } else {
    if (change === 'commit' && done > 0) {
      const rows = done;
      current = before;
      await run(350, (part) => { done = rows * (1 - part); show(); });
      current = next;
    }
    const rows = done;
    await run(2600 * (1 - rows / HEIGHT), (part) => { done = rows + part * (HEIGHT - rows); show(); });
  }
}

function fitLoom() {
  const next = Math.max(1, Math.floor($('warp').clientWidth * devicePixelRatio / WIDTH));
  if (next === size) return false;
  size = next;
  loom.width = WIDTH * size;
  loom.height = (HEIGHT + 2 * FRINGE) * size;
  return true;
}

/* The page */

// The motifs around the page: the four corners and one motif of each side.
function frame({ grid, palette }) {
  const at = (n) => (n < 2 * BORDER ? n : WIDTH - 3 * BORDER + n);
  const down = (n) => (n < 2 * BORDER ? n : HEIGHT - 3 * BORDER + n);
  return url(picture(Array.from({ length: 3 * BORDER }, (_, y) =>
    Array.from({ length: 3 * BORDER }, (_, x) => {
      const thread = grid[down(y)][at(x)];
      return thread === CREAM || thread === GROUND ? palette[thread] : null;
    })), 10));
}

const motifs = (kilim) => BORDERS.map((rows, i) => {
  const [, dark, cream] = kilim.palette;
  const chosen = i === kilim.plan.border;
  const thread = chosen
    ? { c: cream, g: kilim.palette[GROUND], '.': kilim.plan.band === DARK ? null : kilim.palette[kilim.plan.band] }
    : { c: mix(dark, cream, 0.32), g: mix(dark, cream, 0.12), '.': null };
  return url(picture(rows.map((row) => [...row].map((letter) => thread[letter])), 10));
});

function choices({ plan, dyes }) {
  const [ground, first, second] = dyes.map((dye) => DYES[dye].name);
  const names = [ground, 'dark', 'cream', first, second];
  return {
    Border: `${MOTIFS[plan.border]}, on ${names[plan.band]}`,
    Medallion: `${plan.size[0] * 4} threads wide, ${plan.size[1] * 4} high`,
    Rings: plan.rings.map((ring) => names[ring]).join(', '),
    Teeth: plan.teeth === null ? 'none' : names[plan.teeth],
    Corners: plan.corner ? `${names[plan.cornerFill]}, ${plan.corner} steps` : 'none',
    Core: `${names[plan.core[0]]}, ${names[plan.core[1]]}, ${names[plan.core[2]]} and ${names[plan.core[3]]}, step by step`,
  };
}

let kilim;

function setKilim(name, commit, change) {
  kilim = weave(name, commit);
  const { palette, dyes, plan, label } = kilim;
  const [ground, dark, cream, first, second] = palette;
  const [deep, warm] = light(first) < light(second) ? [first, second] : [second, first];
  const look = { ground, dark, cream, first, second, deep: shade(deep, cream), warm: shade(warm, cream), earth: shade(ground, cream), guard: palette[plan.guard], band: palette[plan.band], border: frame(kilim) };
  for (const [key, value] of Object.entries(look)) root.style.setProperty(`--${key}`, value);
  document.querySelector('meta[name="theme-color"]').content = look.deep;

  [...$('stripes').children].forEach((stripe, i) => {
    const role = ['ground', 'accent', 'accent'][dyes.indexOf(i)];
    if (role) stripe.dataset.role = role; else delete stripe.dataset.role;
    stripe.firstElementChild.dataset.as = role ? `${role === 'ground' ? 'the ground' : 'an accent'} of ${name}` : '';
  });
  for (const button of $('names').children) button.setAttribute('aria-pressed', button.textContent === name);

  motifs(kilim).forEach((motif, i) => {
    const strip = $('frieze').children[i];
    strip.style.setProperty('--motif', motif);
    strip.toggleAttribute('data-chosen', i === plan.border);
  });
  const flat = picture(colours(kilim), 10);
  $('cut').innerHTML = flat;
  $('screen').innerHTML = flat;
  $('label').textContent = label;
  $('short').textContent = commit.slice(0, 7);
  $('choices').innerHTML = Object.entries(choices(kilim)).map(([key, value]) => `<div><dt>${key}</dt><dd>${value}</dd></div>`).join('');
  for (const button of document.querySelectorAll('.rope button')) {
    button.setAttribute('aria-pressed', button.dataset.name === name && button.dataset.commit === commit);
  }
  $('warp').setAttribute('aria-label', `The kilim of ${label}: ${DYES[dyes[0]].name} with ${DYES[dyes[1]].name} and ${DYES[dyes[2]].name}, and a border of the motif ${MOTIFS[plan.border]}`);
  putOnLoom(kilim, change);
}

const HINT = $('hint').textContent;
function say(problem) {
  $('hint').textContent = problem || HINT;
  $('commit').setAttribute('aria-invalid', Boolean(problem));
}

function newCommit() {
  const commit = [...crypto.getRandomValues(new Uint8Array(20))].map((byte) => byte.toString(16).padStart(2, '0')).join('');
  $('commit').value = commit;
  say('');
  setKilim(kilim.name, commit, 'commit');
}

function setName(name) {
  if (name && name !== kilim.name) setKilim(name, kilim.commit, 'name');
}

let typing;
$('name').addEventListener('input', () => {
  clearTimeout(typing);
  typing = setTimeout(() => setName(repositoryName($('name').value)), 300);
});
$('commit').addEventListener('input', () => {
  const commit = $('commit').value.trim().toLowerCase();
  if (!/^([0-9a-f]{40}|[0-9a-f]{64})$/.test(commit)) return;
  say('');
  if (commit !== kilim.commit) setKilim(kilim.name, commit, 'commit');
});
$('commit').addEventListener('change', () => {
  const commit = $('commit').value.trim().toLowerCase();
  say(commit === kilim.commit ? '' : 'Write the full hash. git rev-parse HEAD prints it.');
});
$('pattern').addEventListener('submit', (event) => { event.preventDefault(); newCommit(); });
document.querySelector('[data-new]').addEventListener('click', newCommit);

$('names').innerHTML = NAMES.map((name) => {
  const { palette } = dye(name);
  const stops = [palette[0], palette[0], palette[3], palette[4], palette[2]].map((colour, i) => `${colour} ${i * 20}% ${i * 20 + 20}%`);
  return `<button type="button" style="--skein: linear-gradient(90deg, ${stops.join(', ')})">${name}</button>`;
}).join('');
$('names').addEventListener('click', ({ target }) => {
  if (target.localName !== 'button') return;
  $('name').value = target.textContent;
  setName(target.textContent);
});

$('rugs').innerHTML = Object.entries(HISTORY).map(([name, commits]) => `<div class="rope"><h3>${name}</h3><ul>${commits.map((commit) =>
  `<li><button type="button" data-name="${name}" data-commit="${commit}"><canvas aria-hidden="true"></canvas>${commit.slice(0, 7)}</button></li>`).join('')}</ul></div>`).join('');
for (const button of document.querySelectorAll('.rope button')) {
  const rug = cloth(weave(button.dataset.name, button.dataset.commit), 6);
  const canvas = button.firstElementChild;
  [canvas.width, canvas.height] = [rug.width, rug.height];
  canvas.getContext('2d').drawImage(rug, 0, 0);
  button.addEventListener('click', () => {
    $('name').value = button.dataset.name;
    $('commit').value = button.dataset.commit;
    say('');
    setKilim(button.dataset.name, button.dataset.commit, 'commit');
  });
}

for (const button of document.querySelectorAll('[data-copy]')) {
  button.hidden = false;
  button.addEventListener('click', async () => {
    try {
      await navigator.clipboard.writeText(button.dataset.copy);
      button.textContent = 'Copied';
    } catch {
      button.textContent = 'Not copied';
    }
    setTimeout(() => { button.textContent = 'Copy'; }, 1600);
  });
}

hangTassels(document.querySelector('.fringe'), document.querySelector('.rug'), still.matches);

const seen = new IntersectionObserver((entries) => {
  for (const { target, isIntersecting } of entries) {
    if (!isIntersecting) continue;
    target.classList.remove('is-waiting');
    seen.unobserve(target);
  }
}, { threshold: 0.4 });
for (const heading of document.querySelectorAll('[data-woven]')) {
  weaveHeading(heading);
  heading.classList.add('is-woven');
  if (still.matches) continue;
  heading.classList.add('is-waiting');
  seen.observe(heading);
}

for (const element of [$('pattern'), $('names'), document.querySelector('[data-new]')]) element.hidden = false;
$('warp').replaceChildren(loom);
fitLoom();
if (!still.matches) hanging = hangCloth($('warp'), loom, (HEIGHT + FRINGE) / (HEIGHT + 2 * FRINGE), WIDTH * 2);
setKilim('kilim', RELEASE, 'commit');
new ResizeObserver(() => {
  if (fitLoom()) putOnLoom(kilim, 'size');
  hanging?.fit();
}).observe($('warp'));
