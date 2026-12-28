// Letters in whole threads, eight rows high, for the woven headings.
const LETTERS = {
  a: '..XX../.XXXX./XX..XX/XX..XX/XXXXXX/XXXXXX/XX..XX/XX..XX',
  c: '.XXXXX/XXXXXX/XX..../XX..../XX..../XX..../XXXXXX/.XXXXX',
  d: 'XXXX../XXXXX./XX..XX/XX..XX/XX..XX/XX..XX/XXXXX./XXXX..',
  e: 'XXXXXX/XXXXXX/XX..../XXXXX./XXXXX./XX..../XXXXXX/XXXXXX',
  h: 'XX..XX/XX..XX/XX..XX/XXXXXX/XXXXXX/XX..XX/XX..XX/XX..XX',
  i: 'XX/XX/XX/XX/XX/XX/XX/XX',
  k: 'XX..XX/XX.XXX/XXXXX./XXXX../XXXX../XXXXX./XX.XXX/XX..XX',
  l: 'XX..../XX..../XX..../XX..../XX..../XX..../XXXXXX/XXXXXX',
  m: 'XX....XX/XXX..XXX/XXXXXXXX/XXXXXXXX/XX.XX.XX/XX....XX/XX....XX/XX....XX',
  n: 'XX...XX/XXX..XX/XXXX.XX/XXXXXXX/XX.XXXX/XX..XXX/XX...XX/XX...XX',
  o: '.XXXX./XXXXXX/XX..XX/XX..XX/XX..XX/XX..XX/XXXXXX/.XXXX.',
  p: 'XXXXX./XXXXXX/XX..XX/XX..XX/XXXXXX/XXXXX./XX..../XX....',
  r: 'XXXXX./XXXXXX/XX..XX/XXXXXX/XXXXX./XX.XX./XX..XX/XX..XX',
  s: '.XXXXX/XXXXXX/XX..../XXXXX./.XXXXX/....XX/XXXXXX/XXXXX.',
  t: 'XXXXXX/XXXXXX/..XX../..XX../..XX../..XX../..XX../..XX..',
  u: 'XX..XX/XX..XX/XX..XX/XX..XX/XX..XX/XX..XX/XXXXXX/.XXXX.',
  v: 'XX..XX/XX..XX/XX..XX/XX..XX/XX..XX/.XXXX./.XXXX./..XX..',
  w: 'XX....XX/XX....XX/XX....XX/XX.XX.XX/XXXXXXXX/XXXXXXXX/XXX..XXX/XX....XX',
  y: 'XX..XX/XX..XX/XX..XX/.XXXX./..XX../..XX../..XX../..XX..',
  ',': '../../../../../XX/XX/X.',
};

// Turns a heading into one drawing for each word. The text stays for readers.
export function weaveHeading(heading) {
  const text = heading.textContent;
  const words = text.toLowerCase().split(' ').map((word) => {
    const rows = Array.from({ length: 8 }, (_, y) => [...word].map((letter) => LETTERS[letter].split('/')[y]).join('.'));
    const d = rows.map((row, y) => [...row.matchAll(/X+/g)].map(({ 0: run, index }) => `M${index} ${y}h${run.length}v1h-${run.length}z`).join('')).join('');
    return `<svg viewBox="0 0 ${rows[0].length} 8" style="--w: ${rows[0].length}" aria-hidden="true"><path class="contour" d="${d}"/><path d="${d}"/><path fill="url(#wool)" d="${d}"/></svg>`;
  });
  heading.innerHTML = `<span class="text">${text}</span>${words.join('')}`;
}
