// node tools/assets.mjs [srcDir] : checks that every asset file has a source and licence, writes assets/manifest.json and ASSETS.md
import fs from 'fs'; import path from 'path'; import { fileURLToPath } from 'url';
const src = path.resolve(process.argv[2] || path.join(path.dirname(fileURLToPath(import.meta.url)), '../src')), dir = path.join(src, 'assets');
const OK = ['Own work', 'CC0', 'Public domain', 'MIT', 'Apache-2.0', 'BSD-2-Clause', 'BSD-3-Clause', 'OFL-1.1', 'CC-BY-3.0', 'CC-BY-4.0', 'Zlib'];
const walk = (d, p = '') => fs.readdirSync(path.join(d, p), { withFileTypes: true }).flatMap(e => e.isDirectory() ? walk(d, p + e.name + '/') : [p + e.name]);
const fits = (rule, f) => rule.includes('*') ? new RegExp('^' + rule.split('*').map(s => s.replace(/[.+?^${}()|[\]\\]/g, '\\$&')).join('.*') + '$').test(f) : f === rule || f.startsWith(rule.endsWith('/') ? rule : rule + '/');
const files = {}, credits = [], bad = [];
if (fs.existsSync(dir)) for (const area of fs.readdirSync(dir)) { const at = path.join(dir, area); if (!fs.statSync(at).isDirectory()) continue; const list = walk(at).filter(f => f !== 'credits.json' && !path.basename(f).startsWith('.')), cf = path.join(at, 'credits.json'); let rules = [];
  try { rules = JSON.parse(fs.readFileSync(cf, 'utf8')); } catch (e) { if (list.length) bad.push(`${area}/credits.json: ${e.message}`); }
  for (const r of rules) { if (!OK.includes(r.licence)) bad.push(`${area}: licence "${r.licence}" of ${r.files} is not on the allowed list`); if (!r.author || !(r.url || r.how)) bad.push(`${area}: ${r.files} needs an author and a url or how`); r.n = 0; r.size = 0; }
  for (const f of list) { const r = rules.find(q => fits(q.files, f)), size = fs.statSync(path.join(at, f)).size; if (!r) bad.push(`${area}/${f} has no credit`); else { r.n++; r.size += size; } files[`${area}/${f}`] = size; }
  credits.push(...rules.filter(r => r.n).map(r => ({ area, ...r }))); }
if (bad.length) { console.error('ASSETS NOT OK\n' + bad.slice(0, 40).join('\n')); process.exit(1); }
const total = Object.values(files).reduce((a, b) => a + b, 0); fs.mkdirSync(dir, { recursive: true });
fs.writeFileSync(path.join(dir, 'manifest.json'), JSON.stringify({ files, credits: credits.map(({ title, author, licence, url }) => ({ title, author, licence, url })) }));
const esc = s => String(s || '').replace(/\|/g, '\\|'), mb = n => (n / 1048576).toFixed(2) + ' MB';
fs.writeFileSync(path.join(src, '..', 'ASSETS.md'), `# Assets\n\n${Object.keys(files).length} files, ${mb(total)}. Written by tools/assets.mjs from the credits.json files.\n\n| Files | What | Author | Licence | Source | Size |\n|---|---|---|---|---|---|\n${credits.map(c => `| ${c.area}/${esc(c.files)} (${c.n}) | ${esc(c.title)} | ${esc(c.author)} | ${c.licence} | ${esc([c.url, c.how].filter(Boolean).join('. '))} | ${mb(c.size)} |`).join('\n')}\n`);
console.log(`assets: ${Object.keys(files).length} files, ${mb(total)}`);
