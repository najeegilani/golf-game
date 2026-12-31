// node android/probe.mjs <app id>: which ways of filling a compressed texture array work in this phone's web view
import { execFileSync } from "node:child_process"; const adb = (...a) => execFileSync("adb", a, { encoding: "utf8" }), app = process.argv[2];
const pid = adb("shell", "pidof", app).trim().split(" ")[0]; adb("forward", "tcp:9333", `localabstract:webview_devtools_remote_${pid}`);
const page = (await (await fetch("http://127.0.0.1:9333/json")).json()).find((t) => t.type === "page"), ws = new WebSocket(page.webSocketDebuggerUrl); await new Promise((r, j) => { ws.onopen = r; ws.onerror = j; });
const js = `(()=>{const g=document.createElement('canvas').getContext('webgl2');const out={renderer:g.getParameter(g.VERSION),ext:g.getSupportedExtensions().filter(n=>/compress/.test(n)).map(n=>(g.getExtension(n),n))};
const F={astc:[0x93B0,16],astcSRGB:[0x93D0,16],etc2:[0x9274,8],etc2a:[0x9278,16],etc2aSRGB:[0x9279,16]},T=g.TEXTURE_2D_ARRAY,N=8,S=64;
const fill=(f,s)=>new Uint8Array(S/4*S/4*s*N);
for(const [n,[f,s]] of Object.entries(F)){const run=(name,fn)=>{const t=g.createTexture();g.bindTexture(T,t);while(g.getError());let e=[];try{fn(e)}catch(x){e.push(String(x))}out[n+' '+name]=e.join();};
run('storage+all',e=>{g.texStorage3D(T,1,f,S,S,N);e.push(g.getError());g.compressedTexSubImage3D(T,0,0,0,0,S,S,N,f,fill(f,s));e.push(g.getError())});
run('storage+layer',e=>{g.texStorage3D(T,1,f,S,S,N);e.push(g.getError());for(let i=0;i<N;i++)g.compressedTexSubImage3D(T,0,0,0,i,S,S,1,f,fill(f,s).subarray(0,S*S/16*s));e.push(g.getError())});
run('storage+one layer worth for all',e=>{g.texStorage3D(T,1,f,S,S,N);e.push(g.getError());g.compressedTexSubImage3D(T,0,0,0,0,S,S,N,f,fill(f,s).subarray(0,S*S/16*s));e.push(g.getError())});
run('image+all',e=>{g.compressedTexImage3D(T,0,f,S,S,N,0,fill(f,s));e.push(g.getError())});
run('image+layer',e=>{g.compressedTexImage3D(T,0,f,S,S,N,0,fill(f,s));g.getError();for(let i=0;i<N;i++)g.compressedTexSubImage3D(T,0,0,0,i,S,S,1,f,fill(f,s).subarray(0,S*S/16*s));e.push(g.getError())});}
return out})()`;
ws.send(JSON.stringify({ id: 1, method: "Runtime.evaluate", params: { expression: js, returnByValue: true } })); const m = await new Promise((r) => (ws.onmessage = (e) => { const d = JSON.parse(e.data); if (d.id === 1) r(d); })); console.log(JSON.stringify(m.result.result.value ?? m, null, 1)); process.exit(0);
