#!/usr/bin/env node
/*
  CODE GALAXY - the telescope.

  Looks at a folder full of projects and draws them as one galaxy.
  It only reads: it counts lines, notes file names and dates, and asks git for commit
  times. Nothing is uploaded, and nothing inside your projects is changed.
  Hidden files such as .env are never opened.
*/
'use strict';
const fs = require('fs'), path = require('path'), os = require('os'), { execFileSync, spawn } = require('child_process');

const HELP = `
Code Galaxy - see all your projects as one galaxy

  node scan.js "path/to/your/projects"

Options
  --name "Sara"      Call it "Sara's Code Galaxy"
  --hide a,b         Leave these projects out
  --no-names         Leave out file names and folder paths, for putting it online
  --me a@b.c,d@e.f   Other email addresses you commit with
  --out folder       Where to put the result (normally ~/my-galaxy)
  --daily            Update by itself once a day      --no-daily  Stop that
  --no-open          Do not open the browser at the end
  --list             Print a line for every project

Your choices are remembered. Run it without a folder to update the same galaxy.
Give the folder again to start fresh.
`;

// ------------------------------------------------------------ what you asked --
const VALUE = ['name', 'hide', 'me', 'out'], FLAG = ['no-names', 'daily', 'no-daily', 'no-open', 'list', 'auto', 'help'];
const opt = {}; let folder = '';
for (let a = process.argv.slice(2), i = 0; i < a.length; i++) {
  if (a[i] === '-h') { opt.help = true; continue; }
  if (!a[i].startsWith('--')) { if (folder) stop(`There are two folders here: "${folder}" and "${a[i]}". If the path has spaces, put it in quotes.`); folder = a[i]; continue; }
  const [k, ...v] = a[i].slice(2).split('=');
  if (FLAG.includes(k)) opt[k] = true;
  else if (VALUE.includes(k)) { opt[k] = v.length ? v.join('=') : a[++i]; if (opt[k] === undefined) stop(`--${k} needs a value.`); }
  else stop(`I don't know the option --${k}. Try --help.`);
}
if (opt.help) { console.log(HELP); process.exit(0); }

const AUTO = !!opt.auto, HERE = __dirname, OUT = path.resolve(opt.out || path.join(os.homedir(), 'my-galaxy'));
const SETTINGS = path.join(OUT, 'settings.json'), LOG = path.join(OUT, 'scan.log'), TASK = 'Code Galaxy daily update';
const list = (s) => String(s || '').split(',').map((x) => x.trim()).filter(Boolean);
let saved = {}; try { saved = JSON.parse(fs.readFileSync(SETTINGS, 'utf8')); } catch (e) { /* first time */ }
if (opt['no-daily']) { daily(false); process.exit(0); }
const set = folder ? { folder: path.resolve(folder) } : saved;
if (opt.name !== undefined) set.name = opt.name;
if (opt.hide !== undefined) set.hide = list(opt.hide);
if (opt.me !== undefined) set.me = list(opt.me);
if (opt['no-names']) set.noNames = true;
if (!set.folder) { console.log(HELP); process.exit(1); }
const ROOT = set.folder, HIDE = (set.hide || []).map((x) => x.toLowerCase()), PRIVATE = !!set.noNames;

function log(text) {                                                       // the last 60 automatic updates
  if (!AUTO) return;
  let old = []; try { old = fs.readFileSync(LOG, 'utf8').split('\n').filter(Boolean); } catch (e) { /* first time */ }
  try { fs.writeFileSync(LOG, old.slice(-59).concat(new Date().toLocaleString('sv-SE') + '  ' + text).join('\n') + '\n'); } catch (e) { /* not worth failing for */ }
}
function stop(why) { try { log('NOT UPDATED: ' + why); } catch (e) { /* too early to know where the log is */ } console.error('\n' + why + '\n'); process.exit(1); }
process.on('uncaughtException', (e) => stop('Something went wrong, so your galaxy was not changed: ' + e.message));
const GIT = ['-c', 'safe.directory=*', '-c', 'core.fsmonitor=false', '-c', 'core.quotepath=off'];
const git = (dir, ...a) => execFileSync('git', [...GIT, '-C', dir, ...a], { encoding: 'utf8', stdio: ['ignore', 'pipe', 'ignore'], maxBuffer: 2e8 });
try { execFileSync('git', ['--version'], { stdio: 'ignore' }); } catch (e) { stop('Code Galaxy needs git, and I could not find it. Get it from https://git-scm.com and try again.'); }
try { if (!fs.statSync(ROOT).isDirectory()) throw 0; } catch (e) { stop(`I can't find the folder "${ROOT}".`); }

// ------------------------------------------------------------- what is code --
const LANG = {
  JavaScript: ['js', 'jsx', 'mjs', 'cjs'], TypeScript: ['ts', 'tsx', 'mts', 'cts'], Vue: ['vue'], Svelte: ['svelte'], Astro: ['astro'], HTML: ['html', 'htm', 'cshtml', 'razor'], CSS: ['css', 'scss', 'sass', 'less'],
  Python: ['py'], Java: ['java'], Kotlin: ['kt', 'kts'], 'C#': ['cs'], 'F#': ['fs', 'fsx'], 'C++': ['cpp', 'cc', 'cxx', 'hpp', 'hh', 'h'], C: ['c'], Rust: ['rs'], Go: ['go'], Zig: ['zig'], Swift: ['swift'], 'Objective-C': ['m', 'mm'],
  PHP: ['php'], Ruby: ['rb', 'erb'], Dart: ['dart'], Scala: ['scala'], Elixir: ['ex', 'exs'], Haskell: ['hs'], Clojure: ['clj', 'cljs'], Lua: ['lua'], R: ['r'], Julia: ['jl'], Perl: ['pl', 'pm'], GDScript: ['gd'], Solidity: ['sol'],
  SQL: ['sql'], Shell: ['sh', 'bash', 'zsh', 'fish', 'ps1', 'bat'], Shaders: ['glsl', 'vert', 'frag', 'hlsl', 'wgsl', 'shader'],
};
const EXT = {}; for (const [l, xs] of Object.entries(LANG)) for (const x of xs) EXT[x] = l;
const langOf = (n) => (n.includes('.') ? EXT[n.split('.').pop().toLowerCase()] : undefined);
// Other people's code and generated files. The first list is for every project. The second is for
// folders without git, where there is no .gitignore to say what is build output.
const NOT_MINE = /^(node_modules|vendor|vendors|bower_components|jspm_packages|third[-_]?party|site-packages|__pycache__|dist|pods|migrations|font-?awesome.*|bootstrap-\d.*|jquery-ui.*)$/i;
const NO_GIT = /^(build|out|bin|obj|coverage|storage|debug|release|target|venv|env|cache|lib|libs|packages)$/i;
const LIB_IS_MINE = /^(pubspec\.yaml|mix\.exs|gemfile|.+\.gemspec|lerna\.json|pnpm-workspace\.yaml|turbo\.json|nx\.json)$/i;
const SKIP_FILE = /(\.min\.|\.bundle\.|[-.]lock|lock\.json$|jquery[-.\d]*(\.slim)?\.js$|^bootstrap.*\.(js|css)$|^all\.css$|^font-?awesome|^normalize\.css$|^popper|^swiper|^owl\.|^wow\.|^animate\.css$|\.designer\.cs$|\.g\.(cs|dart)$|\.freezed\.dart$|modelsnapshot\.cs$|\.d\.ts$|\.pb\.go$|_pb2\.py$|\.generated\.)/i;
const MANIFEST = /^(package\.json|composer\.json|pubspec\.yaml|cargo\.toml|go\.mod|gemfile|requirements\.txt|pyproject\.toml|pom\.xml|build\.gradle(\.kts)?|mix\.exs|makefile|.+\.(csproj|sln|xcodeproj|uproject)|project\.godot)$/i;
const NPM = [['next', 'Next.js'], ['nuxt', 'Nuxt'], ['react-native', 'React Native'], ['react', 'React'], ['vue', 'Vue'], ['@angular/core', 'Angular'], ['svelte', 'Svelte'], ['astro', 'Astro'], ['solid-js', 'Solid'], ['three', 'Three.js'], ['express', 'Express'], ['@nestjs/core', 'NestJS'], ['fastify', 'Fastify'], ['mongoose', 'MongoDB'], ['prisma', 'Prisma'], ['tailwindcss', 'Tailwind'], ['socket.io', 'Socket.IO'], ['electron', 'Electron'], ['vite', 'Vite'], ['firebase', 'Firebase'], ['pinia', 'Pinia'], ['vuex', 'Vuex'], ['laravel/framework', 'Laravel'], ['symfony/framework-bundle', 'Symfony'], ['livewire/livewire', 'Livewire']];
const TEXT = [[/^(requirements.*\.txt|pyproject\.toml)$/i, [[/\bdjango\b/i, 'Django'], [/\bflask\b/i, 'Flask'], [/\bfastapi\b/i, 'FastAPI'], [/\btorch\b/i, 'PyTorch'], [/\btensorflow\b/i, 'TensorFlow'], [/\bpandas\b/i, 'pandas'], [/\bpygame\b/i, 'Pygame']]], [/^gemfile$/i, [[/['"]rails['"]/, 'Rails'], [/['"]sinatra['"]/, 'Sinatra']]], [/^pubspec\.yaml$/i, [[/\bflutter:/, 'Flutter']]], [/^(pom\.xml|build\.gradle(\.kts)?)$/i, [[/springframework/, 'Spring'], [/com\.android/, 'Android']]], [/^cargo\.toml$/i, [[/\bbevy\b/, 'Bevy'], [/\baxum\b/, 'Axum'], [/\btokio\b/, 'Tokio']]], [/^mix\.exs$/i, [[/:phoenix\b/, 'Phoenix']]], [/^project\.godot$/i, [[/./, 'Godot']]]];

// ------------------------------------------------------ where projects start --
let skipped = 0, copies = 0;
const ls = (d) => { try { return fs.readdirSync(d, { withFileTypes: true }); } catch (e) { skipped++; return []; } };
const folders = (items) => items.filter((e) => e.isDirectory() && !e.name.startsWith('.') && !NOT_MINE.test(e.name));
const gitKind = (items) => { const g = items.find((e) => e.name === '.git'); return !g ? '' : g.isDirectory() ? 'repo' : 'copy'; };   // a .git FILE is a worktree or submodule
const PART = /^(front[-_]?end|back[-_]?end|client|server|api|web|app|mobile|admin|ui|site|docs|infra)$/i, flat = (n) => n.toLowerCase().replace(/[^\p{L}\p{N}]/gu, '');
// "shop/frontend" with "shop/backend", or "chat/chat-app" with "chat/chat-api", are parts of one project.
const oneProject = (names) => names.some((n) => PART.test(n)) || (names.length > 1 && names.every((n) => flat(n).slice(0, 4) === flat(names[0]).slice(0, 4)));
function repoCount(d, depth) { let n = 0; for (const e of folders(ls(d))) { const p = path.join(d, e.name), k = gitKind(ls(p)); if (k) n++; else if (depth > 0) n += repoCount(p, depth - 1); if (n > 1) break; } return n; }
function projectsIn(d, name, depth) {
  const items = ls(d), kind = gitKind(items); if (kind === 'copy') { copies++; return []; }
  if (kind || depth > 3 || items.some((e) => e.isFile() && (MANIFEST.test(e.name) || langOf(e.name)))) return [{ dir: d, name }];
  const subs = folders(items); if (oneProject(subs.filter((e) => gitKind(ls(path.join(d, e.name)))).map((e) => e.name)) || repoCount(d, 2) < 2) return [{ dir: d, name }];
  return subs.flatMap((e) => projectsIn(path.join(d, e.name), name + '/' + e.name, depth + 1));                                  // a folder that only groups other projects
}

// ------------------------------------------------------- reading one project --
function look(dir) {
  const files = [], tech = new Set(), repos = [];
  function take(full, rel) {
    const name = path.basename(full);
    if (/^(package|composer)\.json$/i.test(name)) { try { const j = JSON.parse(fs.readFileSync(full, 'utf8')), dep = Object.assign({}, j.dependencies, j.devDependencies, j.require, j['require-dev']); for (const [k, n] of NPM) if (dep[k]) tech.add(n); } catch (e) { /* broken json */ } return; }
    for (const [re, rules] of TEXT) if (re.test(name)) { try { const t = fs.readFileSync(full, 'utf8'); for (const [r, n] of rules) if (r.test(t)) tech.add(n); } catch (e) { /* gone */ } }
    if (/\.csproj$/i.test(name)) tech.add('.NET');
    const lang = langOf(name); if (!lang || SKIP_FILE.test(name)) return;
    let st; try { st = fs.lstatSync(full); } catch (e) { return; }                                   // deleted, but not committed yet
    if (!st.isFile() || st.size > 400e3 || !st.size) return;
    let text; try { text = fs.readFileSync(full, 'utf8'); } catch (e) { skipped++; return; }
    let lines = 0; for (const l of text.split('\n')) if (l.trim()) lines++;
    if (!lines || text.length / lines > 260) return;                                                  // minified, or data
    files.push({ path: rel, lang, lines, at: st.mtimeMs });
  }
  function walk(d, rel, depth) {
    const items = ls(d), kind = gitKind(items); if (kind === 'copy' && rel) return;
    if (kind) {                                                                                       // git knows best what belongs to a project
      repos.push(d); let t = ''; try { t = git(d, 'ls-files', '-z', '--cached', '--others', '--exclude-standard'); } catch (e) { skipped++; }
      for (const f of new Set(t.split('\0'))) { if (!f) continue; const seg = f.split('/'); if (seg.some((s) => s.startsWith('.')) || seg.slice(0, -1).some((s) => NOT_MINE.test(s))) continue; const r = rel ? rel + '/' + f : f; if (f.endsWith('/')) walk(path.join(d, f), r.slice(0, -1), depth + 1); else take(path.join(d, f), r); }
      return;
    }
    const mine = items.some((e) => LIB_IS_MINE.test(e.name));
    for (const e of items) {
      if (e.name.startsWith('.') || e.isSymbolicLink()) continue; const p = path.join(d, e.name), r = rel ? rel + '/' + e.name : e.name;
      if (!e.isDirectory()) take(p, r); else if (depth < 14 && !NOT_MINE.test(e.name) && (!NO_GIT.test(e.name) || (mine && /^(libs?|packages)$/i.test(e.name)))) walk(p, r, depth + 1);
    }
  }
  walk(dir, '', 0); return { files, tech: [...tech], repos };
}
function commits(repos) {
  const out = [];
  for (const r of repos) { try { for (const l of git(r, 'log', '--all', '--no-merges', '--use-mailmap', '--format=%at%x09%ad%x09%aE%x09%aN', '--date=format:%H').trim().split('\n')) if (l) { const [a, h, mail, name] = l.split('\t'); out.push({ t: +a * 1000, h: +h, mail: mail.toLowerCase(), name: (name || '').toLowerCase().trim() }); } } catch (e) { skipped++; } }
  return out.sort((a, b) => a.t - b.t);
}

// Which commits are yours? The addresses in your git settings, the ones you give with --me,
// and any address that signs with the same name as one of those. Addresses are only compared
// here. They are never written into the galaxy.
function whoAmI(found) {
  const me = new Set((set.me || []).map((x) => x.toLowerCase())), names = new Set(), logs = found.map((f) => f.log), add = (f) => { try { const m = f().trim().toLowerCase(); if (m) me.add(m); } catch (e) { /* not set */ } };
  add(() => execFileSync('git', ['config', '--global', 'user.email'], { encoding: 'utf8', stdio: ['ignore', 'pipe', 'ignore'] }));
  for (const f of found) for (const r of f.repos) add(() => git(r, 'config', '--local', 'user.email'));
  if (!me.size) { const seen = {}; logs.forEach((l) => new Set(l.map((c) => c.mail)).forEach((m) => { seen[m] = (seen[m] || 0) + 1; })); const top = Object.entries(seen).sort((a, b) => b[1] - a[1])[0]; if (top) me.add(top[0]); }
  for (let size = -1; size !== me.size;) {                                  // an old address can lead to an old name, and that to another address
    size = me.size;
    logs.flat().forEach((c) => { if (me.has(c.mail) && c.name.length > 2 && !/^(root|user|admin|unknown|your name|github|ubuntu)$/.test(c.name)) names.add(c.name); });
    logs.flat().forEach((c) => { if (names.has(c.name)) me.add(c.mail); });
  }
  return me;
}

// ------------------------------------------------------------------- the scan --
const top = ls(ROOT); if (gitKind(top) === 'repo' && !folders(top).some((e) => gitKind(ls(path.join(ROOT, e.name))))) stop(`"${path.basename(ROOT)}" is a single project. Point me at the folder that holds all your projects, for example "${path.dirname(ROOT)}".`);
const places = folders(top).filter((e) => path.join(ROOT, e.name) !== OUT).flatMap((e) => projectsIn(path.join(ROOT, e.name), e.name, 0)).filter((p) => !HIDE.includes(p.name.toLowerCase()) && !HIDE.includes(path.basename(p.name).toLowerCase()));
const TTY = process.stdout.isTTY && !AUTO, show = (t) => { if (TTY) process.stdout.write('\r' + t.slice(0, (process.stdout.columns || 80) - 1).padEnd((process.stdout.columns || 80) - 1)); };
const langs = [], li = (l) => { let i = langs.indexOf(l); if (i < 0) i = langs.push(l) - 1; return i; };
const found = [], projects = [], hours = new Array(24).fill(0), months = {}, empty = [];
if (!AUTO) console.log(`\nLooking at ${places.length} folders in ${ROOT}`);
places.forEach((p, i) => { show(`  ${i + 1} of ${places.length}  ${p.name}`); const r = look(p.dir); if (!r.files.length) { empty.push(p.name); return; } found.push(Object.assign(r, { p, log: commits(r.repos) })); }); show(''); if (TTY) process.stdout.write('\r');
if (!found.length) stop(`I found no code in "${ROOT}". Point me at the folder that holds your projects.`);
const me = whoAmI(found), MAX_STARS = 900;
for (const { p, files, tech, log: all } of found) {
  const mine = all.filter((c) => me.has(c.mail)), at = files.map((f) => f.at).sort((a, b) => a - b);
  for (const { t, h } of mine) { hours[h]++; const d = new Date(t), k = d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0'); months[k] = (months[k] || 0) + 1; }
  const by = {}; let lines = 0; for (const f of files) { by[f.lang] = (by[f.lang] || 0) + f.lines; lines += f.lines; }
  const span = mine.length ? mine : all, start = span.length ? span[0].t : at[0], end = span.length ? span[span.length - 1].t : at[at.length - 1];
  files.sort((a, b) => b.lines - a.lines);
  projects.push({ name: p.name, start, end, dated: all.length ? 'git' : 'files', commits: all.length, mine: mine.length, lines, tech, langs: Object.entries(by).sort((a, b) => b[1] - a[1]).map(([l, n]) => [li(l), n]), n: files.length, files: files.slice(0, MAX_STARS).map((f) => (PRIVATE ? [li(f.lang), f.lines] : [li(f.lang), f.lines, f.path])) });
}
projects.sort((a, b) => a.start - b.start);
const data = { made: Date.now(), name: set.name || '', root: PRIVATE ? '' : ROOT.replace(/\\/g, '/'), langs, hours, months, projects };

// ------------------------------------------------------------ writing it down --
const read = (f) => fs.readFileSync(path.join(HERE, f), 'utf8');
function page(mode) {                                                      // the whole page in one file, so it can be moved, shared or used as a wallpaper
  const js = (t) => '<script>\n' + t.replace(/<\/script/gi, '<\\/script') + '\n</script>', json = JSON.stringify(data).replace(/</g, '\\u003c').replace(/\u2028|\u2029/g, ' ');
  return read('index.html').replace(/<link rel="stylesheet" href="style\.css">/, () => '<style>\n' + read('style.css') + '</style>')
    .replace(/<script src="([^"]+)"><\/script>/g, (m, f) => (f.startsWith('demo/') ? js((mode ? `window.GALAXY_MODE = '${mode}';\n` : '') + 'window.GALAXY = ' + json + ';') : js(read(f))));
}
function write(file, body) { const f = path.join(OUT, file), t = f + '.' + process.pid + '.tmp'; fs.writeFileSync(t, body); fs.renameSync(t, f); }
function zip(entries) {                                                     // a plain, uncompressed zip
  const T = new Int32Array(256).map((_, n) => { for (let k = 0; k < 8; k++) n = n & 1 ? (n >>> 1) ^ 0xEDB88320 : n >>> 1; return n; }), crc = (b) => { let c = -1; for (const x of b) c = T[(c ^ x) & 255] ^ (c >>> 8); return (c ^ -1) >>> 0; };
  const parts = [], dir = []; let at = 0;
  for (const [name, body] of entries) { const n = Buffer.from(name), b = Buffer.from(body), h = Buffer.alloc(30), c = Buffer.alloc(46), sum = crc(b); h.writeUInt32LE(0x04034b50, 0); h.writeUInt16LE(20, 4); h.writeUInt16LE(0x5C21, 12); h.writeUInt32LE(sum, 14); h.writeUInt32LE(b.length, 18); h.writeUInt32LE(b.length, 22); h.writeUInt16LE(n.length, 26); c.writeUInt32LE(0x02014b50, 0); c.writeUInt16LE(20, 4); h.copy(c, 6, 4, 30); c.writeUInt32LE(at, 42); parts.push(h, n, b); dir.push(c, n); at += 30 + n.length + b.length; }
  const d = Buffer.concat(dir), e = Buffer.alloc(22); e.writeUInt32LE(0x06054b50, 0); e.writeUInt16LE(entries.length, 8); e.writeUInt16LE(entries.length, 10); e.writeUInt32LE(d.length, 12); e.writeUInt32LE(at, 16); return Buffer.concat([...parts, d, e]);
}
const title = set.name ? `${set.name}'s Code Galaxy` : 'Code Galaxy';
fs.mkdirSync(OUT, { recursive: true });
write('galaxy.html', page()); const wall = page('wallpaper'); write('wallpaper.html', wall);
write('lively-wallpaper.zip', zip([['LivelyInfo.json', JSON.stringify({ AppVersion: '2.0.7.4', Title: title, Thumbnail: 'thumbnail.jpg', Preview: 'thumbnail.jpg', Desc: 'Every project I have made, drawn as a galaxy.', Author: set.name || '', License: '', Contact: '', Type: 1, Arguments: '--pause-event true', FileName: 'index.html' }, null, 2)], ['index.html', wall], ['thumbnail.jpg', fs.readFileSync(path.join(HERE, 'docs', 'thumbnail.jpg'))]]));
write('settings.json', JSON.stringify(set, null, 2) + '\n');

const sum = (f) => projects.reduce((s, p) => s + f(p), 0), num = (n) => n.toLocaleString('en-US');
const line = `${projects.length} projects, ${num(sum((p) => p.n))} files, ${num(sum((p) => p.lines))} lines, ${num(sum((p) => p.commits))} commits (${num(sum((p) => p.mine))} yours)`;
if (opt.list) for (const p of projects) console.log(`  ${new Date(p.start).toISOString().slice(0, 7)}  ${p.name.padEnd(30)} ${num(p.lines).padStart(9)} lines  ${p.langs.slice(0, 3).map((l) => langs[l[0]]).join(', ')}`);
if (!AUTO) {
  console.log(`\n  ${line}`); if (empty.length) console.log(`  No code in: ${empty.slice(0, 8).join(', ')}${empty.length > 8 ? ` and ${empty.length - 8} more` : ''}`); if (copies) console.log(`  Skipped ${copies} git worktree${copies > 1 ? 's' : ''}.`); if (skipped) console.log(`  ${skipped} files or folders could not be read.`);
  const often = {}; found.forEach((f) => f.log.forEach((c) => { if (!me.has(c.mail)) { const o = (often[c.mail] = often[c.mail] || { n: 0, name: c.name, in: new Set() }); o.n++; o.in.add(f); } }));
  const maybe = Object.entries(often).filter(([, o]) => !/\[bot\]/.test(o.name) && o.in.size > 2).sort((a, b) => b[1].n - a[1].n).slice(0, 3);   // only shown here, in your terminal
  if (maybe.length) console.log(`  Is this you too? If so, add it with --me\n${maybe.map(([m, o]) => `    ${m}  (${o.name}, ${num(o.n)} commits in ${o.in.size} projects)`).join('\n')}`);
  if (sum((p) => p.commits) && !sum((p) => p.mine)) console.log('  None of the commits look like yours. Tell me your address with --me you@example.com');
  const [file, how] = { win32: ['lively-wallpaper.zip', 'Drag this file into the free app Lively Wallpaper.'], darwin: ['wallpaper.html', 'Open this file with the app Plash.'] }[process.platform] || ['wallpaper.html', 'For any live wallpaper app that can show a web page.'];
  console.log(`\n  Your galaxy:     ${path.join(OUT, 'galaxy.html')}\n  Live wallpaper:  ${path.join(OUT, file)}\n                   ${how}\n`);
}
log(`${projects.length} projects, ${sum((p) => p.lines)} lines${skipped ? `, ${skipped} could not be read` : ''}`);
if (opt.daily) daily(true);
if (!AUTO && !opt['no-open']) { const f = path.join(OUT, 'galaxy.html'), [cmd, args] = process.platform === 'win32' ? ['explorer.exe', [f]] : process.platform === 'darwin' ? ['open', [f]] : ['xdg-open', [f]]; const c = spawn(cmd, args, { detached: true, stdio: 'ignore' }); c.on('error', () => console.log('  Open that file in your browser.\n')); c.unref(); }

// ----------------------------------------------------------------- every day --
function daily(on) {
  const app = path.join(OUT, 'app');
  if (on) { for (const f of ['scan.js', 'index.html', 'style.css', 'src', 'docs/thumbnail.jpg']) if (path.resolve(HERE) !== path.resolve(app)) fs.cpSync(path.join(HERE, f), path.join(app, f), { recursive: true }); }   // its own copy, so it keeps working if you delete this folder
  if (process.platform !== 'win32') {
    console.log(on ? `  To update once a day, run "crontab -e" and add this line:\n\n  0 12 * * * PATH="${process.env.PATH}" "${process.execPath}" "${path.join(app, 'scan.js')}" --auto --out "${OUT}"\n` : '  Run "crontab -e" and delete the line with my-galaxy in it.\n'); return;
  }
  const ps = on
    ? `$a=New-ScheduledTaskAction -Execute "$env:WINDIR\\System32\\conhost.exe" -Argument ('--headless "'+$env:CG_NODE+'" scan.js --auto --out "'+$env:CG_OUT+'"') -WorkingDirectory $env:CG_APP; $s=New-ScheduledTaskSettingsSet -StartWhenAvailable -AllowStartIfOnBatteries -DontStopIfGoingOnBatteries -ExecutionTimeLimit (New-TimeSpan -Minutes 20); Register-ScheduledTask -Force -TaskName $env:CG_TASK -Action $a -Trigger (New-ScheduledTaskTrigger -Daily -At '12:00') -Settings $s -Description 'Updates your Code Galaxy. Safe to delete.' | Out-Null`
    : 'Unregister-ScheduledTask -TaskName $env:CG_TASK -Confirm:$false';
  try { execFileSync('powershell.exe', ['-NoProfile', '-NonInteractive', '-Command', '$ErrorActionPreference="Stop"; ' + ps], { stdio: ['ignore', 'ignore', 'pipe'], env: Object.assign({}, process.env, { CG_NODE: process.execPath, CG_OUT: OUT, CG_APP: app, CG_TASK: TASK }) }); console.log(on ? '  Your galaxy will now update every day at 12:00, or soon after if the PC was off.\n' : '  The daily update is off.\n'); }
  catch (e) { console.error(on ? '  Windows did not let me set up the daily update.\n' : '  There was no daily update to turn off.\n'); process.exitCode = 1; }
}
