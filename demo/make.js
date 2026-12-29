/* Writes demo/galaxy-data.js: thirty invented projects by an invented developer called Nova. */
'use strict';
const fs = require('fs'), path = require('path');
let a = 20260; const rnd = () => { a = (a + 0x6D2B79F5) | 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
const pick = (l) => l[Math.floor(rnd() * l.length)];

//        name, start, months, files, lines, languages, built with, commits, share of them by Nova
const T = [
  ['hello-web', '2018-02', 2, 5, 420, { HTML: 6, CSS: 4 }, [], 0, 1],
  ['pong', '2018-05', 1, 4, 610, { JavaScript: 8, HTML: 1, CSS: 1 }, [], 7, 1],
  ['homework-helper', '2018-09', 5, 14, 1350, { Python: 1 }, [], 21, 1],
  ['band-page', '2019-01', 2, 9, 1720, { CSS: 5, HTML: 3, JavaScript: 2 }, [], 12, 1],
  ['weather-now', '2019-04', 1, 11, 980, { JavaScript: 7, CSS: 3 }, [], 18, 1],
  ['chat-bot', '2019-08', 4, 23, 2650, { Python: 1 }, ['Flask'], 46, 1],
  ['recipe-box', '2020-01', 5, 48, 5200, { JavaScript: 8, CSS: 2 }, ['React'], 88, 1],
  ['game-jam-20', '2020-04', 1, 31, 3900, { 'C#': 9, Shaders: 1 }, [], 64, 0.55],
  ['stay-home-club', '2020-05', 4, 57, 6100, { Vue: 7, JavaScript: 3 }, ['Vue', 'Firebase'], 120, 1],
  ['dotfiles', '2020-09', 60, 16, 890, { Shell: 7, Lua: 3 }, [], 74, 1],
  ['tiny-compiler', '2020-11', 5, 27, 4800, { Rust: 1 }, [], 93, 1],
  ['bookshop-api', '2021-02', 6, 92, 11800, { TypeScript: 9, SQL: 1 }, ['Express', 'Prisma'], 210, 0.7],
  ['pixel-garden', '2021-06', 2, 34, 4100, { TypeScript: 6, Shaders: 3, CSS: 1 }, ['Three.js'], 77, 1],
  ['thesis', '2021-09', 8, 38, 6900, { Python: 8, 'C++': 2 }, ['PyTorch', 'pandas'], 132, 1],
  ['portfolio-v2', '2022-03', 1, 26, 2300, { TypeScript: 6, CSS: 4 }, ['Next.js', 'React', 'Tailwind'], 41, 1],
  ['bike-routes', '2022-05', 4, 71, 8800, { Dart: 1 }, ['Flutter'], 156, 1],
  ['clinic-portal', '2022-08', 14, 318, 41200, { TypeScript: 8, CSS: 1, SQL: 1 }, ['React', 'NestJS'], 1240, 0.28],
  ['night-radio', '2022-12', 2, 19, 2700, { Go: 1 }, [], 52, 1],
  ['ray-marcher', '2023-02', 2, 17, 3300, { 'C++': 6, Shaders: 4 }, [], 48, 1],
  ['budget-buddy', '2023-05', 5, 83, 9700, { Kotlin: 1 }, ['Android'], 171, 1],
  ['plant-sensor', '2023-09', 3, 12, 1600, { C: 7, Python: 3 }, [], 33, 1],
  ['museum-guide', '2023-11', 7, 140, 17600, { Swift: 1 }, [], 288, 0.6],
  ['search-engine', '2024-03', 6, 66, 12400, { Rust: 9, Python: 1 }, ['Tokio'], 243, 1],
  ['dungeon-cards', '2024-07', 9, 158, 19800, { GDScript: 9, Shaders: 1 }, ['Godot'], 402, 1],
  ['ticket-rush', '2024-10', 5, 121, 14900, { Go: 6, TypeScript: 4 }, ['Next.js'], 266, 0.45],
  ['voice-notes', '2025-02', 3, 45, 5600, { TypeScript: 7, Python: 3 }, ['Electron', 'FastAPI'], 118, 1],
  ['open-atlas', '2025-05', 13, 264, 33500, { TypeScript: 7, Rust: 2, Shaders: 1 }, ['Svelte', 'Three.js'], 690, 0.82],
  ['habit-tracker', '2025-09', 2, 39, 4300, { Svelte: 7, TypeScript: 3 }, ['Svelte', 'Tailwind'], 84, 1],
  ['paper-planes', '2026-01', 4, 88, 10900, { 'C#': 8, Shaders: 2 }, [], 197, 1],
  ['code-galaxy', '2026-05', 1, 9, 1400, { JavaScript: 9, CSS: 1 }, [], 26, 1],
];
const EXT = { JavaScript: 'js', TypeScript: 'ts', HTML: 'html', CSS: 'css', Python: 'py', 'C#': 'cs', Shaders: 'glsl', Vue: 'vue', Shell: 'sh', Lua: 'lua', Rust: 'rs', SQL: 'sql', 'C++': 'cpp', Dart: 'dart', Go: 'go', Kotlin: 'kt', C: 'c', Swift: 'swift', GDScript: 'gd', Svelte: 'svelte' };
const WORD = 'app main index player store router theme scene board cart login profile search list card menu config worker cache parser lexer engine camera sound input network user order report chart map layout modal button table form session queue logger schema model helper timer score level enemy inventory settings export import preview editor grid token stream index_page loader'.split(' ');
const DIR = ['src', 'src/core', 'src/ui', 'src/api', 'src/lib', 'src/pages', 'tests'];

const langs = [], li = (l) => { let i = langs.indexOf(l); if (i < 0) i = langs.push(l) - 1; return i; }, months = {}, hours = new Array(24).fill(0);
const NIGHT = [9, 7, 4, 1, 0.3, 0.1, 0.1, 0.3, 1, 2, 3, 3, 2, 2.5, 3, 3, 3, 2.5, 2, 3, 5, 8, 10, 11], total = NIGHT.reduce((x, y) => x + y);
const projects = T.map(([name, from, len, n, lines, mix, tech, commits, share]) => {
  const [y, m] = from.split('-').map(Number), start = Date.UTC(y, m - 1, 2 + Math.floor(rnd() * 20), 20), end = Math.min(Date.UTC(2026, 5, 20), Date.UTC(y, m - 1 + len, 1 + Math.floor(rnd() * 20), 21)), mine = Math.round(commits * share);
  for (let i = 0; i < mine; i++) { const d = new Date(start + (end - start) * rnd()), k = d.getUTCFullYear() + '-' + String(d.getUTCMonth() + 1).padStart(2, '0'); months[k] = (months[k] || 0) + 1; let r = rnd() * total, h = 0; while ((r -= NIGHT[h]) > 0) h++; hours[h]++; }
  const all = Object.values(mix).reduce((x, q) => x + q), files = [], used = new Set();
  for (const [l, w] of Object.entries(mix)) {
    const c = Math.max(1, Math.round(n * w / all)), sizes = Array.from({ length: c }, () => 0.15 + Math.pow(rnd(), 3) * 3), s = sizes.reduce((x, q) => x + q);
    sizes.forEach((z) => { let f, t = 0; do { f = `${n < 8 ? '' : pick(DIR) + '/'}${pick(WORD)}${t++ > 6 ? '_' + t : ''}.${EXT[l]}`; } while (used.has(f)); used.add(f); files.push([li(l), Math.max(3, Math.round(lines * w / all * z / s)), f]); });
  }
  files.sort((p, q) => q[1] - p[1]); const by = {}; let sum = 0; for (const [l, c] of files) { by[l] = (by[l] || 0) + c; sum += c; }
  return { name, start, end, dated: commits ? 'git' : 'files', commits, mine, lines: sum, tech, langs: Object.entries(by).map(([l, c]) => [+l, c]).sort((p, q) => q[1] - p[1]), n: files.length, files };
}).sort((p, q) => p.start - q.start);
fs.writeFileSync(path.join(__dirname, 'galaxy-data.js'), '// Invented projects, made by demo/make.js\nwindow.GALAXY = ' + JSON.stringify({ made: Date.UTC(2026, 5, 20), name: 'Nova', demo: true, root: '', langs, hours, months, projects }) + ';\n');
console.log(projects.length, 'invented projects,', projects.reduce((s, p) => s + p.n, 0), 'files,', langs.length, 'languages');
