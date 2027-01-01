// "A new version is out": once per start, the app reads one small file on the game's GitHub page and, when it names a
// newer version, shows a card on the start screen that opens the download in the browser. Only inside the Android app
// (window.GolfApp); in a browser, offline, or on any error it stays silent.
const FEED = 'https://raw.githubusercontent.com/najeegilani/golf-game/main/downloads/latest.json';
const esc = s => String(s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));

export async function checkForUpdate(root, { isMenu = () => true } = {}) {
  const app = globalThis.GolfApp; if (!app || !app.code || !root) return null;
  let have = 0; try { have = +app.code(); } catch (e) { return null; }
  let f; try { const c = new AbortController(), t = setTimeout(() => c.abort(), 8000); const r = await fetch(FEED + '?t=' + Date.now(), { cache: 'no-store', signal: c.signal }); clearTimeout(t); if (!r.ok) return null; f = await r.json(); } catch (e) { return null; }
  if (!f || !(+f.code > have) || typeof f.url !== 'string') return null;
  const show = () => {
    if (!isMenu()) return setTimeout(show, 4000);
    const n = document.createElement('div'); n.className = 'upd'; n.setAttribute('role', 'dialog'); n.setAttribute('aria-label', 'New version');
    n.innerHTML = `<div class="upd-in"><b>Version ${esc(f.name || f.code)} is out</b>${f.notes ? `<p>${esc(f.notes)}</p>` : ''}${f.fresh ? '<p class="upd-warn">Remove the old app first, then install this one. It starts fresh.</p>' : ''}<div class="upd-row"><button class="go upd-get">Get it</button><button class="glass pill upd-later">Later</button></div></div>`;
    root.append(n); n.style.pointerEvents = 'auto';
    const close = () => { clearInterval(watch); n.classList.add('bye'); setTimeout(() => n.remove(), 300); };
    // the card belongs to the start screen only: as soon as a round begins it goes
    const watch = setInterval(() => { if (!isMenu()) close(); }, 300);
    n.querySelector('.upd-get').addEventListener('click', () => { try { app.open(f.url); } catch (e) { /* nothing to open */ } close(); });
    n.querySelector('.upd-later').addEventListener('click', close); // asks again next time the app starts
  };
  setTimeout(show, 1500); return f;
}
