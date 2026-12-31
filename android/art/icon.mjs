// node android/art/icon.mjs [size] [samples] [out.png]
import { createRequire } from "node:module"; import fs from "node:fs"; import path from "node:path";
const pw = createRequire("/opt/node22/lib/node_modules/")("playwright"); const [n = 1296, s = 64, out = "/tmp/icon.png"] = process.argv.slice(2);
const b = await pw.chromium.launch({ args: ["--use-gl=angle", "--use-angle=swiftshader", "--enable-unsafe-swiftshader", "--ignore-gpu-blocklist"] });
const p = await b.newPage({ viewport: { width: 400, height: 400 } }); p.on("console", (m) => console.log(m.text()));
await p.goto("file://" + path.join(import.meta.dirname, "icon.html") + `?n=${n}&s=${s}`); await p.waitForFunction("window.done", null, { timeout: 3e6 });
fs.writeFileSync(out, Buffer.from((await p.evaluate(() => c.toDataURL("image/png"))).split(",")[1], "base64")); await b.close();
