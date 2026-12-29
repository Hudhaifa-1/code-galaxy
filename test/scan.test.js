/* Builds a folder full of tricky projects, scans it and checks the galaxy. Run with: npm test */
'use strict';
const { test, before, after } = require('node:test'), assert = require('node:assert'), fs = require('fs'), os = require('os'), path = require('path'), crypto = require('crypto'), { spawnSync } = require('child_process');
const TMP = fs.mkdtempSync(path.join(os.tmpdir(), 'galaxy-test-')), ROOT = path.join(TMP, 'my projects'), OUT = path.join(TMP, 'out'), SCAN = path.join(__dirname, '..', 'scan.js');
const env = Object.assign({}, process.env, { GIT_CONFIG_GLOBAL: path.join(TMP, 'gitconfig'), GIT_CONFIG_NOSYSTEM: '1' });
const put = (f, text) => { const p = path.join(ROOT, f); fs.mkdirSync(path.dirname(p), { recursive: true }); fs.writeFileSync(p, text === undefined ? 'let a = 1;\nlet b = 2;\n\nlet c = 3;\n' : text); };
const git = (dir, args, who, date) => { const r = spawnSync('git', ['-C', path.join(ROOT, dir), ...args], { encoding: 'utf8', env: Object.assign({}, env, who && { GIT_AUTHOR_NAME: who[0], GIT_AUTHOR_EMAIL: who[1], GIT_COMMITTER_NAME: who[0], GIT_COMMITTER_EMAIL: who[1], GIT_AUTHOR_DATE: date, GIT_COMMITTER_DATE: date }) }); assert.equal(r.status, 0, r.stderr); };
const NOVA = ['Nova Reed', 'nova@example.com'], WEB = ['Nova Reed', '123+nova@users.noreply.example.com'], SAM = ['Sam Hill', 'sam@example.com'];
const repo = (dir, list) => { git(dir, ['init', '-q']); list.forEach(([who, date], i) => { put(dir + '/log' + i + '.txt', String(i)); git(dir, ['add', '-A'], who, date); git(dir, ['commit', '-q', '-m', 'step ' + i], who, date); }); };
const scan = (...a) => spawnSync(process.execPath, [SCAN, ...a, '--out', OUT, '--no-open'], { encoding: 'utf8', env });
const html = (f) => fs.readFileSync(path.join(OUT, f || 'galaxy.html'), 'utf8');
const data = () => JSON.parse(html().match(/window\.GALAXY = (\{.*\});/)[1]);
const find = (n) => data().projects.find((p) => p.name === n);
const stamp = () => { const h = crypto.createHash('sha1'); (function go(d) { for (const e of fs.readdirSync(d, { withFileTypes: true }).sort((a, b) => (a.name < b.name ? -1 : 1))) { const p = path.join(d, e.name); if (e.isDirectory()) go(p); else h.update(p).update(fs.readFileSync(p)); } })(ROOT); return h.digest('hex'); };
let first;

before(() => {
  fs.mkdirSync(ROOT, { recursive: true }); fs.writeFileSync(env.GIT_CONFIG_GLOBAL, '[user]\n\tname = Nova Reed\n\temail = nova@example.com\n');
  put('alpha/index.js'); put('alpha/lib/core.rb', 'a\nb\n'); put('alpha/.env', 'SECRET_MARKER=1'); put('alpha/.gitignore', 'build/\nnode_modules/\n'); put('alpha/build/out.js'); put('alpha/node_modules/x/index.js'); put('alpha/vendor/y.js'); put('alpha/package.json', '{"dependencies":{"react":"1"}}');
  repo('alpha', [[NOVA, '2020-03-01T23:00:00'], [WEB, '2020-03-02T23:30:00'], [SAM, '2020-04-01T10:00:00']]);
  put('beta/main.py', 'x = 1\n'); put('beta/requirements.txt', 'flask==3\n'); repo('beta', [[SAM, '2021-01-01T10:00:00'], [NOVA, '2021-02-01T22:00:00']]);
  put('gamma/main.go', 'package main\n'); repo('gamma', [[SAM, '2021-05-01T10:00:00']]);
  put('oldest/a.js'); repo('oldest', [[['Nova Reed', 'nova@old.test'], '2015-01-01T10:00:00'], [['nova99', 'nova@old.test'], '2015-01-02T10:00:00'], [['nova99', 'n99@older.test'], '2015-01-03T10:00:00']]);
  put('clients/acme/a.ts'); repo('clients/acme', [[NOVA, '2022-01-01T10:00:00']]); put('clients/zeta/z.ts'); repo('clients/zeta', [[NOVA, '2022-02-01T10:00:00']]);
  put('shop/frontend/a.vue', '<b/>\n'); repo('shop/frontend', [[NOVA, '2022-03-01T10:00:00']]); put('shop/backend/b.php', '<?php\n'); repo('shop/backend', [[NOVA, '2022-04-01T10:00:00']]);
  put('talk/talk-app/a.js'); repo('talk/talk-app', [[NOVA, '2022-05-01T10:00:00']]); put('talk/talk_api/b.js'); repo('talk/talk_api', [[NOVA, '2022-06-01T10:00:00']]);
  put("odd & 'names' ünï #1/hello wörld.js"); put('flutter-app/pubspec.yaml', 'dependencies:\n  flutter:\n    sdk: flutter\n'); put('flutter-app/lib/main.dart', 'void main() {}\n'); put('flutter-app/build/junk.dart', 'x\n');
  put('only-notes/readme.txt', 'hello'); git('alpha', ['worktree', 'add', '-q', path.join(ROOT, 'alpha-copy')], NOVA, '2020-05-01T10:00:00');
  first = { before: stamp(), run: scan(ROOT, '--name', '</script><script>alert(1)</script>') }; first.after = stamp();
});
after(() => fs.rmSync(TMP, { recursive: true, force: true }));

test('finds every project, and nothing in them changes', () => {
  assert.equal(first.run.status, 0, first.run.stderr); assert.equal(first.before, first.after);
  assert.deepEqual(data().projects.map((p) => p.name).sort(), ['alpha', 'beta', 'gamma', 'oldest', 'clients/acme', 'clients/zeta', 'shop', 'talk', "odd & 'names' ünï #1", 'flutter-app'].sort());
  assert.match(first.run.stdout, process.platform === 'win32' ? /Live wallpaper: .*lively-wallpaper\.zip\n.*Lively Wallpaper/ : /Live wallpaper: .*wallpaper\.html/);
  assert.match(first.run.stdout, /No code in: only-notes/); assert.match(first.run.stdout, /Skipped 1 git worktree/);
});
test('counts your files, not libraries or build output', () => {
  assert.deepEqual(find('alpha').files.map((f) => f[2]).sort(), ['index.js', 'lib/core.rb']); assert.equal(find('alpha').lines, 5);
  assert.deepEqual(find('flutter-app').files.map((f) => f[2]), ['lib/main.dart']); assert.equal(find('shop').n, 2);
  assert.deepEqual(find('alpha').tech, ['React']); assert.deepEqual(find('beta').tech, ['Flask']); assert.deepEqual(find('flutter-app').tech, ['Flutter']);
});
test('tells your commits from a teammate who is in many projects', () => {
  const c = (n) => [find(n).mine, find(n).commits]; assert.deepEqual([c('alpha'), c('beta'), c('gamma'), c('shop'), c('oldest')], [[2, 3], [1, 2], [0, 1], [2, 2], [3, 3]]);
});
test('never writes secrets or email addresses', () => {
  for (const f of ['galaxy.html', 'wallpaper.html', 'lively-wallpaper.zip']) { const t = html(f); assert.ok(!t.includes('SECRET_MARKER')); assert.ok(!/@(users\.noreply\.)?example\.com/.test(t.replace(/you@example\.com/g, ''))); }
});
test('a strange name cannot break out of the page', () => {
  assert.ok(!html().includes('<script>alert(1)')); assert.equal(data().name, '</script><script>alert(1)</script>'); assert.ok(!/src="(src|demo)\//.test(html()));
});
test('--no-names hides files and folders, and is remembered', () => {
  assert.equal(scan(ROOT, '--no-names', '--hide', 'gamma,acme').status, 0); const ok = () => { const d = data(); assert.equal(d.root, ''); assert.ok(d.projects.every((p) => p.files.every((f) => f.length === 2))); assert.ok(!html().includes('core.rb')); assert.ok(!find('gamma') && !find('clients/acme') && find('clients/zeta')); };
  ok(); assert.equal(scan().status, 0); ok(); assert.equal(scan('--auto').status, 0); ok(); assert.match(html('scan.log'), /8 projects/);
  assert.equal(scan(ROOT).status, 0); assert.ok(find('gamma')); assert.ok(data().root);
});
test('says what is wrong, and keeps the old galaxy', () => {
  const old = html(), bad = (re, ...a) => { const r = scan(...a); assert.equal(r.status, 1); assert.match(r.stderr, re); };
  bad(/can't find the folder/, path.join(TMP, 'nope')); bad(/single project/, path.join(ROOT, 'alpha')); bad(/no code/, path.join(ROOT, 'only-notes')); bad(/two folders/, ROOT, 'x'); bad(/don't know the option/, ROOT, '--fast'); assert.equal(html(), old);
});
