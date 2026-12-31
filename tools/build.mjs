// node tools/build.mjs [srcDir] [outDir] : bundles the game into one classic script. Needs esbuild (npm i esbuild).
import { build } from 'esbuild'; import fs from 'fs'; import path from 'path'; import { fileURLToPath } from 'url'; import { execFileSync } from 'child_process';
const here = path.dirname(fileURLToPath(import.meta.url)), src = path.resolve(process.argv[2] || path.join(here, '../src')), out = path.resolve(process.argv[3] || path.join(here, '../dist'));
fs.rmSync(out, { recursive: true, force: true }); fs.mkdirSync(out, { recursive: true });
const three = { name: 'three', setup(b) { b.onResolve({ filter: /^three$/ }, () => ({ path: path.join(src, 'vendor/three.module.js') })); b.onResolve({ filter: /^three\/addons\// }, a => ({ path: path.join(src, 'vendor/addons', a.path.slice(13)) })); } };
await build({ entryPoints: [path.join(src, 'main.js')], bundle: true, minify: true, format: 'iife', target: 'chrome87', outfile: path.join(out, 'game.js'), plugins: [three], legalComments: 'none', charset: 'utf8' });
let h = fs.readFileSync(path.join(src, 'index.html'), 'utf8').replace(/<script type="importmap">[\s\S]*?<\/script>\n?/, '').replace('<script type="module" src="main.js"></script>', '<script src="game.js"></script>');
fs.writeFileSync(path.join(out, 'index.html'), h); for (const f of fs.readdirSync(src)) if (f.endsWith('.css') && !f.startsWith('gfxtest')) fs.copyFileSync(path.join(src, f), path.join(out, f));
if (fs.existsSync(path.join(src, 'fonts'))) fs.cpSync(path.join(src, 'fonts'), path.join(out, 'fonts'), { recursive: true });
// asset files: the credit check stops the build when a file has no source and licence
execFileSync(process.execPath, [path.join(here, 'assets.mjs'), src], { stdio: 'inherit' });
if (fs.existsSync(path.join(src, 'assets'))) { fs.cpSync(path.join(src, 'assets'), path.join(out, 'assets'), { recursive: true, dereference: true, filter: f => !path.basename(f).startsWith('.') && path.basename(f) !== 'credits.json' }); fs.copyFileSync(path.join(src, '../ASSETS.md'), path.join(out, 'ASSETS.md')); }
fs.copyFileSync(path.join(src, 'vendor/THREE-LICENSE.txt'), path.join(out, 'THREE-LICENSE.txt')); console.log('built', out, (fs.statSync(path.join(out, 'game.js')).size / 1024 | 0) + ' kB');
