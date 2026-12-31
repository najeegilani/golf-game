// node tools/ktx.mjs in.(png|webp|jpg) out.ktx2 [--srgb] [--normal] [--uastc] [--size 2048] [--q 200]
// Small by default (ETC1S). --uastc is sharper and about six times larger: use it for normal maps, faces and anything seen close up.
// Needs: npm i ktx2-encoder sharp
import fs from 'fs'; import sharp from 'sharp'; import { encodeToKTX2 } from 'ktx2-encoder';
const a = process.argv.slice(2), flag = k => { const i = a.indexOf('--' + k); return i >= 0 && !!a.splice(i, 1); }, opt = (k, d) => { const i = a.indexOf('--' + k); return i < 0 ? d : a.splice(i, 2)[1]; };
const srgb = flag('srgb'), normal = flag('normal'), uastc = flag('uastc') || normal, size = +opt('size', 0), q = +opt('q', 200), [src, out] = a;
let im = sharp(src).ensureAlpha(); if (size) im = im.resize(size, size, { fit: 'fill', kernel: 'lanczos3' }); const { data, info } = await im.raw().toBuffer({ resolveWithObject: true });
const pot = n => (n & (n - 1)) === 0; if (!pot(info.width) || !pot(info.height)) { console.error('sides must be powers of two:', info.width, info.height); process.exit(1); }
const log = console.log; console.log = () => {}; const k = await encodeToKTX2(new Uint8Array(1), { isUASTC: uastc, generateMipmap: true, needSupercompression: uastc, enableRDO: uastc, rdoQualityLevel: normal ? 0.6 : 1, qualityLevel: q, isPerceptual: srgb, isSetKTX2SRGBTransferFunc: srgb, isNormalMap: normal, enableDebug: false, imageDecoder: async () => ({ data: new Uint8Array(data), width: info.width, height: info.height }) }); console.log = log;
fs.writeFileSync(out, k); console.log(out, info.width + 'x' + info.height, (k.length / 1024 | 0) + ' kB');
