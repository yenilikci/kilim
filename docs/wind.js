// The wool moves in the wind, under the pointer and when the page scrolls.

const pointer = { x: -1e4, y: -1e4, dx: 0, dy: 0 };
let time = 0;
let stir = 0; // how much the page has just moved
let lastScroll = scrollY;

addEventListener('pointermove', ({ clientX: x, clientY: y }) => {
  if (pointer.x > -1e4) { pointer.dx += x - pointer.x; pointer.dy += y - pointer.y; }
  Object.assign(pointer, { x, y });
}, { passive: true });
document.documentElement.addEventListener('pointerleave', () => Object.assign(pointer, { x: -1e4, y: -1e4, dx: 0, dy: 0 }));
addEventListener('scroll', () => {
  stir = Math.max(-2.5, Math.min(2.5, stir + (scrollY - lastScroll) / 90));
  lastScroll = scrollY;
}, { passive: true });

// Gusts go from left to right. `x` is a place across the page, from 0 to 1.
const wind = (x) => Math.sin(time * 1.9 - x * 7) * 0.55 + Math.sin(time * 0.7 - x * 3) * 0.75 + Math.sin(time * 4.3 - x * 19) * 0.2 + stir * Math.sin(time * 9 - x * 11);

/* One clock moves everything that is on the screen, in steps of 1/60 s. */
const moving = new Set();
let ticking = false;
let last = 0;
let rest = 0;
function tick(now) {
  if (moving.size === 0) { ticking = false; return; }
  rest = Math.min(rest + (now - last) / 1000 * 60, 4);
  last = now;
  for (; rest >= 1; rest -= 1) {
    time += 1 / 60;
    stir *= 0.95;
    for (const thing of moving) thing.step();
    pointer.dx *= 0.7;
    pointer.dy *= 0.7;
  }
  for (const thing of moving) thing.draw();
  requestAnimationFrame(tick);
}
function moveWhenSeen(element, thing) {
  new IntersectionObserver(([{ isIntersecting }]) => {
    if (!isIntersecting) { moving.delete(thing); return; }
    moving.add(thing);
    if (!ticking) { ticking = true; last = performance.now(); requestAnimationFrame(tick); }
  }, { rootMargin: '80px' }).observe(element);
}

/* Threads that hang from their first knot */

const KNOTS = 7;
class Threads {
  // Each root: x, y, length, and `lean`, the side that the thread falls to.
  constructor(roots) {
    this.roots = roots;
    this.now = new Float32Array(roots.length * KNOTS * 2);
    roots.forEach(({ x, y, length }, i) => {
      for (let k = 0; k < KNOTS; k += 1) this.now.set([x, y + length * k / (KNOTS - 1)], (i * KNOTS + k) * 2);
    });
    this.before = this.now.slice();
  }

  // `left` and `top` say where the canvas is on the screen.
  step(left, top, force) {
    const { now, before, roots } = this;
    const [px, py] = [pointer.x - left, pointer.y - top];
    for (let i = 0; i < roots.length; i += 1) {
      const { x, y, length, lean } = roots[i];
      const from = i * KNOTS * 2;
      const blow = wind((left + x) / innerWidth) * force + lean;
      now[from] = x;
      now[from + 1] = y;
      for (let k = 1; k < KNOTS; k += 1) {
        const at = from + k * 2;
        let vx = (now[at] - before[at]) * 0.965 + blow * k / KNOTS;
        let vy = (now[at + 1] - before[at + 1]) * 0.965 + 0.32;
        const near = 1 - Math.hypot(now[at] - px, now[at + 1] - py) / 80;
        if (near > 0) {
          vx += near * Math.max(-9, Math.min(9, pointer.dx * 0.16));
          vy += near * Math.max(-6, Math.min(6, pointer.dy * 0.12));
        }
        before[at] = now[at];
        before[at + 1] = now[at + 1];
        now[at] += vx;
        now[at + 1] += vy;
      }
      const part = length / (KNOTS - 1);
      for (let turn = 0; turn < 4; turn += 1) {
        for (let k = 1; k < KNOTS; k += 1) {
          const at = from + k * 2;
          const [dx, dy] = [now[at] - now[at - 2], now[at + 1] - now[at - 1]];
          const pull = (Math.hypot(dx, dy) || 1) / part;
          const share = (1 - 1 / pull) * (k === 1 ? 1 : 0.5);
          now[at] -= dx * share;
          now[at + 1] -= dy * share;
          if (k > 1) { now[at - 2] += dx * share; now[at - 1] += dy * share; }
        }
      }
    }
  }

  // Adds every `every`th thread to the path, as one smooth line.
  trace(ctx, first = 0, every = 1) {
    const { now, roots } = this;
    for (let i = first; i < roots.length; i += every) {
      const from = i * KNOTS * 2;
      ctx.moveTo(now[from], now[from + 1]);
      for (let k = 1; k < KNOTS - 1; k += 1) {
        const at = from + k * 2;
        ctx.quadraticCurveTo(now[at], now[at + 1], (now[at] + now[at + 2]) / 2, (now[at + 1] + now[at + 3]) / 2);
      }
      ctx.lineTo(now[from + KNOTS * 2 - 2], now[from + KNOTS * 2 - 1]);
    }
  }
}

function fit(canvas) {
  const [width, height] = [canvas.clientWidth, canvas.clientHeight];
  canvas.width = Math.round(width * devicePixelRatio);
  canvas.height = Math.round(height * devicePixelRatio);
  return [width, height];
}
const creamOf = (element) => getComputedStyle(element).getPropertyValue('--cream');

/* The tassels at the end of the page */

const STRANDS = 7;
export function hangTassels(fringe, rug, still) {
  const canvas = document.createElement('canvas');
  const ctx = canvas.getContext('2d');
  let ties = [];
  let threads;
  const thing = {
    step() {
      const { left, top } = canvas.getBoundingClientRect();
      threads.step(left, top, 0.3);
    },
    draw() {
      const cream = creamOf(fringe);
      ctx.setTransform(devicePixelRatio, 0, 0, devicePixelRatio, 0, 0);
      ctx.clearRect(0, 0, canvas.width, canvas.height);
      ctx.lineCap = 'round';
      ctx.strokeStyle = cream;
      ctx.lineWidth = 1.7;
      // Each third thread is in the shade, so that a tassel has depth.
      for (const [first, alpha] of [[0, 0.5], [1, 0.75], [2, 1]]) {
        ctx.globalAlpha = alpha;
        ctx.beginPath();
        threads.trace(ctx, first, 3);
        ctx.stroke();
      }
      ctx.beginPath();
      for (const x of ties) {
        for (const side of [-1, 1]) {
          ctx.moveTo(x + side * 13, 0); ctx.quadraticCurveTo(x + side * 12, 9, x + side * 2, 15);
          ctx.moveTo(x + side * 6, 0); ctx.quadraticCurveTo(x + side * 5, 8, x + side, 15);
        }
      }
      ctx.stroke();
      ctx.fillStyle = cream;
      for (const x of ties) ctx.fillRect(x - 4, 14, 8, 9);
    },
  };
  fringe.replaceChildren(canvas);
  new ResizeObserver(() => {
    const [width] = fit(canvas);
    // The tassels are as wide as the kilim, and the canvas gives them room at the sides.
    const span = rug.clientWidth;
    const count = Math.max(1, Math.floor(span / 32));
    ties = Array.from({ length: count }, (_, i) => (width - span) / 2 + (i + 0.5) * span / count);
    threads = new Threads(ties.flatMap((x, tie) => Array.from({ length: STRANDS }, (_, i) => {
      const side = i - (STRANDS - 1) / 2;
      return { x: x + side, y: 22, length: 56 + (tie * 5 + i * 3) % 7 - Math.abs(side) * 1.5, lean: side * 0.022 };
    })));
    if (still) for (let i = 0; i < 60; i += 1) threads.step(-1e5, -1e5, 0);
    thing.draw();
  }).observe(canvas);
  if (!still) moveWhenSeen(fringe, thing);
}

/* The kilim on the loom: a sheet of wool that hangs from its warp */

const ACROSS = 24;
const DOWN = 30;
const VERTEX = `#version 300 es
in vec4 place; in float light; uniform vec2 size; uniform vec2 shift; out vec2 at; out float lit;
void main() { at = place.zw; lit = light; vec2 p = (place.xy + shift) / size * 2. - 1.; gl_Position = vec4(p.x, -p.y, 0, 1); }`;
const FRAGMENT = `#version 300 es
precision mediump float;
in vec2 at; in float lit; uniform sampler2D wool; uniform float shadow; uniform float warp; out vec4 colour;
void main() {
  vec4 thread = texture(wool, at);
  if (shadow > 0.) {
    vec2 edge = smoothstep(0., .07, at) * smoothstep(0., .07, vec2(1. - at.x, warp - at.y)) * smoothstep(0., .1, at.y);
    colour = vec4(0, 0, 0, shadow * thread.a * edge.x * edge.y); return;
  }
  colour = vec4(thread.rgb * lit, thread.a);
}`;

// Draws `loom`, a flat canvas, as cloth inside `frame`. `share` is the part of the
// canvas above the lower fringe. Returns nothing if the browser cannot do it.
export function hangCloth(frame, loom, share, warps) {
  const sheet = document.createElement('canvas');
  const gl = sheet.getContext('webgl2', { antialias: true });
  if (!gl) return null;
  const program = gl.createProgram();
  for (const [type, source] of [[gl.VERTEX_SHADER, VERTEX], [gl.FRAGMENT_SHADER, FRAGMENT]]) {
    const shader = gl.createShader(type);
    gl.shaderSource(shader, source);
    gl.compileShader(shader);
    gl.attachShader(program, shader);
  }
  gl.linkProgram(program);
  if (!gl.getProgramParameter(program, gl.LINK_STATUS)) return null;
  gl.useProgram(program);
  const uniform = (name) => gl.getUniformLocation(program, name);
  const [sizeAt, shiftAt, shadowAt] = ['size', 'shift', 'shadow'].map(uniform);
  gl.uniform1f(uniform('warp'), share);

  const line = ACROSS + 1;
  const points = line * (DOWN + 1);
  const depth = new Float32Array(points); // how far the wool is from the wall
  const speed = new Float32Array(points);
  const vertices = new Float32Array(points * 5);
  const corners = [];
  for (let y = 0; y < DOWN; y += 1) for (let x = 0; x < ACROSS; x += 1) {
    const i = y * line + x;
    corners.push(i, i + 1, i + line, i + 1, i + line + 1, i + line);
  }
  gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, gl.createBuffer());
  gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, new Uint16Array(corners), gl.STATIC_DRAW);
  gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer());
  gl.bufferData(gl.ARRAY_BUFFER, vertices.byteLength, gl.DYNAMIC_DRAW);
  for (const [name, count, from] of [['place', 4, 0], ['light', 1, 16]]) {
    const at = gl.getAttribLocation(program, name);
    gl.enableVertexAttribArray(at);
    gl.vertexAttribPointer(at, count, gl.FLOAT, false, 20, from);
  }
  gl.bindTexture(gl.TEXTURE_2D, gl.createTexture());
  for (const [key, value] of [[gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE], [gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE], [gl.TEXTURE_MIN_FILTER, gl.LINEAR]]) gl.texParameteri(gl.TEXTURE_2D, key, value);
  gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, true);
  gl.enable(gl.BLEND);
  gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA);

  const front = document.createElement('canvas');
  const ctx = front.getContext('2d');
  let [width, height, edge, threads] = [0, 0, 0, null];
  let sway = 0;
  let swaying = 0;

  const place = (i) => vertices.subarray(i * 5, i * 5 + 2);
  function shape() {
    for (let y = 0; y <= DOWN; y += 1) for (let x = 0; x <= ACROSS; x += 1) {
      const i = y * line + x;
      const z = depth[i];
      const near = 1 + z / 900;
      const slopeX = depth[y * line + Math.min(ACROSS, x + 1)] - depth[y * line + Math.max(0, x - 1)];
      const slopeY = depth[Math.min(DOWN, y + 1) * line + x] - depth[Math.max(0, y - 1) * line + x];
      vertices.set([
        edge + width / 2 + (x / ACROSS - 0.5) * width * near + z * 0.22 + sway * (y / DOWN) ** 1.5,
        edge + y / DOWN * height * share - Math.abs(z) * 0.12 * y / DOWN,
        x / ACROSS, y / DOWN * share,
        Math.max(0.45, Math.min(1.45, 1 + slopeX * 0.075 - slopeY * 0.05)),
      ], i * 5);
    }
  }
  function root(i) {
    const across = (i + 0.5) / warps * ACROSS;
    const x = Math.min(ACROSS - 1, Math.floor(across));
    const [a, b] = [place(DOWN * line + x), place(DOWN * line + x + 1)];
    return [a[0] + (b[0] - a[0]) * (across - x), a[1] + (b[1] - a[1]) * (across - x)];
  }

  const thing = {
    fresh: true, // the flat canvas has changed
    step() {
      const { left, top } = sheet.getBoundingClientRect();
      const [px, py] = [pointer.x - left - edge, pointer.y - top - edge];
      const touch = Math.min(1, Math.hypot(pointer.dx, pointer.dy) / 40);
      const over = px > 0 && px < width && py > 0 && py < height;
      swaying = (swaying + wind(left / innerWidth) * 0.05 + (over ? pointer.dx * 0.004 : 0) - sway * 0.004) * 0.985;
      sway += swaying;
      for (let y = 1; y <= DOWN; y += 1) for (let x = 0; x <= ACROSS; x += 1) {
        const i = y * line + x;
        const around = depth[i - line] + depth[y < DOWN ? i + line : i] + depth[x > 0 ? i - 1 : i] + depth[x < ACROSS ? i + 1 : i];
        const gust = Math.sin(time * 1.7 - x * 0.42 + y * 0.12) + Math.sin(time * 1.1 - x * 0.2 - y * 0.2 + 2) + stir * Math.sin(time * 6 - y * 0.4);
        speed[i] += (around - 4 * depth[i]) * 0.16 - depth[i] * 0.004 + gust * 0.1 * y / DOWN;
        if (touch > 0.02) {
          const near = 1 - Math.hypot(x / ACROSS * width - px, y / DOWN * height * share - py) / 95;
          if (near > 0) speed[i] -= near * near * touch * 3.6;
        }
        speed[i] *= 0.982;
      }
      for (let i = line; i < points; i += 1) depth[i] += speed[i];
      shape();
      threads.roots.forEach((thread, i) => { [thread.x, thread.y] = root(i); });
      threads.step(left, top, 0.2);
    },
    draw() {
      if (thing.fresh) gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, loom);
      thing.fresh = false;
      gl.bufferSubData(gl.ARRAY_BUFFER, 0, vertices);
      gl.clear(gl.COLOR_BUFFER_BIT);
      for (const [shadow, x, y] of [[0.55, 20, 26], [0, 0, 0]]) {
        gl.uniform1f(shadowAt, shadow);
        gl.uniform2f(shiftAt, x, y);
        gl.drawElements(gl.TRIANGLES, corners.length, gl.UNSIGNED_SHORT, 0);
      }
      ctx.setTransform(devicePixelRatio, 0, 0, devicePixelRatio, 0, 0);
      ctx.clearRect(0, 0, front.width, front.height);
      ctx.strokeStyle = creamOf(frame);
      ctx.lineWidth = Math.max(1, width / 330);
      for (const [first, alpha] of [[0, 0.7], [1, 1]]) {
        ctx.globalAlpha = alpha;
        ctx.beginPath();
        threads.trace(ctx, first, 2);
        ctx.stroke();
      }
    },
    fit() {
      [width, height] = [loom.clientWidth, loom.clientHeight];
      const [full] = fit(sheet);
      fit(front);
      edge = (full - width) / 2;
      gl.viewport(0, 0, sheet.width, sheet.height);
      gl.uniform2f(sizeAt, full, sheet.clientHeight);
      shape();
      threads = new Threads(Array.from({ length: warps }, (_, i) => {
        const [x, y] = root(i);
        return { x, y, length: height * (1 - share), lean: 0 };
      }));
      thing.fresh = true;
      thing.draw();
    },
  };
  sheet.addEventListener('webglcontextlost', () => { sheet.remove(); front.remove(); frame.classList.remove('is-hanging'); });
  frame.append(sheet, front);
  frame.classList.add('is-hanging');
  moveWhenSeen(frame, thing);
  return thing;
}
