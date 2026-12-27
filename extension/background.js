const SERVER = 'http://127.0.0.1:8787/';
const KEYS = { Enter: 13, Backspace: 8, Delete: 46, Tab: 9, Escape: 27, Home: 36, End: 35,
  PageUp: 33, PageDown: 34, ArrowLeft: 37, ArrowUp: 38, ArrowRight: 39, ArrowDown: 40 };
const COMBOS = { a: 'selectAll', z: 'undo', y: 'redo' };

// zone : coordonnées document si anchor = 'page', viewport si anchor = 'screen'
let s = null;
let pressed = null; // dernier point valide tant que le bouton est enfoncé
let queue = Promise.resolve();
let cast = null;       // dernière image du flux { data, meta }
let hidden = false;    // onglet source masqué : le flux s'arrête
let runCtl = null, runP = Promise.resolve(); // exécution Claude en cours
let view = null;       // taille de la dernière image envoyée à Claude
const ready = chrome.storage.session.get('s').then(r => { s = r.s ?? null; });
const save = () => chrome.storage.session.set({ s });

function timeout(p, ms = 5000) {
  let t;
  return Promise.race([p, new Promise((_, no) => { t = setTimeout(() => no(new Error('délai dépassé')), ms); })])
    .finally(() => clearTimeout(t));
}
const cdp = (method, params = {}) => timeout(chrome.debugger.sendCommand({ tabId: s.source }, method, params));
const inPage = (func, args = []) => timeout(
  chrome.scripting.executeScript({ target: { tabId: s.source }, func, args })).then(r => r[0].result);

// Flux continu : contrairement aux captures répétées, il ne redimensionne ni ne redessine la page.
async function startCast() {
  cast = null; hidden = false;
  await cdp('Page.stopScreencast').catch(() => {});
  await cdp('Page.startScreencast', { format: 'jpeg', quality: 90, everyNthFrame: 1 });
}
async function attach() {
  try { await chrome.debugger.attach({ tabId: s.source }, '1.3'); }
  catch (e) {
    const list = await chrome.debugger.getTargets();
    if (!list.some(t => t.tabId === s.source && t.attached)) throw e;
  }
  await cdp('Page.enable');
  await cdp('Emulation.setFocusEmulationEnabled', { enabled: true });
}
const detach = id => chrome.debugger.detach({ tabId: id }).catch(() => {});

async function freeze(reason) {
  if (!s) return;
  s.frozen = reason; pressed = null;
  await save();
}

async function viewport() {
  const v = (await cdp('Page.getLayoutMetrics')).cssVisualViewport;
  return { x: v.pageX, y: v.pageY, w: v.clientWidth, h: v.clientHeight };
}
async function checkZoom() {
  if (Math.abs(await chrome.tabs.getZoom(s.source) - 1) > 0.001)
    throw new Error('remets le zoom de la page source à 100 %');
}

// ---------- cadre sur la page source (hors du rectangle capturé) ----------
function paintFrame(zone, fixed, visible) {
  document.getElementById('__claude_zone_frame')?.remove();
  if (!visible) return;
  const d = document.createElement('div');
  d.id = '__claude_zone_frame';
  d.style.cssText = `all:initial;position:${fixed ? 'fixed' : 'absolute'};left:0;top:0;width:${zone.w}px;height:${zone.h}px;` +
    'outline:2px solid #d97757;outline-offset:8px;pointer-events:none;z-index:2147483647';
  document.documentElement.append(d);
  // corrige un éventuel bloc conteneur décalé
  const r = d.getBoundingClientRect();
  d.style.left = zone.x - r.left - (fixed ? 0 : scrollX) + 'px';
  d.style.top = zone.y - r.top - (fixed ? 0 : scrollY) + 'px';
}
const frame = () => inPage(paintFrame, [s.zone, s.anchor === 'screen', s.showFrame]).catch(() => {});

// ---------- session ----------
async function startPick(tabId) {
  await halt();
  const r = await fetch(SERVER).catch(() => null);
  if (!r?.ok) throw new Error('serveur local éteint : double-clique « demarrer.vbs » dans le dossier de Claude Zone');
  if (Math.abs(await chrome.tabs.getZoom(tabId) - 1) > 0.001) throw new Error('remets le zoom de la page à 100 %');
  await chrome.storage.session.set({ picking: tabId });
  await chrome.scripting.executeScript({ target: { tabId }, files: ['pick.js'] });
  const t = await chrome.tabs.update(tabId, { active: true });
  await chrome.windows.update(t.windowId, { focused: true });
}

async function picked(tabId, m) {
  const old = s;
  if (old) await clearFrame();
  const anchor = old?.anchor ?? 'page', zone = { ...m.zone };
  if (anchor === 'screen') { zone.x -= m.scroll.x; zone.y -= m.scroll.y; }
  s = { source: tabId, zone, anchor, showFrame: old?.showFrame ?? true, frozen: null };
  await save();
  await frame();
}
const clearFrame = () => inPage(paintFrame, [s.zone, false, false]).catch(() => {});

async function stop() {
  await halt();
  if (!s) return;
  await clearFrame();
  s = null;
  await save(); await setRun(null);
}

async function setAnchor(anchor) {
  if (anchor === s.anchor || !['page', 'screen'].includes(anchor)) return;
  const [x, y] = await inPage(() => [scrollX, scrollY]), v = { x, y }, k = anchor === 'page' ? 1 : -1;
  s.zone = { ...s.zone, x: s.zone.x + k * v.x, y: s.zone.y + k * v.y };
  s.anchor = anchor;
  await save(); await frame();
}

// ---------- Claude ----------
async function setRun(run) {
  await chrome.storage.session.set({ run });
  await chrome.action.setBadgeText({ text: !run ? '' : run.busy ? '…' : run.ok ? 'OK' : '!' });
  await chrome.action.setBadgeBackgroundColor({ color: run && !run.busy && !run.ok ? '#b3261e' : '#a34a2c' });
}
async function halt() { runCtl?.abort(); await runP; }
async function launch() {
  await halt();
  if (!s) throw new Error('choisis d\'abord les 2 points');
  runP = runClaude();
}
async function runClaude() {
  const ctl = runCtl = new AbortController(), source = s.source;
  let last = null;
  try {
    await setRun({ busy: true, text: 'Démarrage de Claude…' });
    s.frozen = null; pressed = null; view = null;
    await save();
    await attach();
    let r;
    for (let i = 0; i < 6; i++) { // l'exécution précédente peut mettre un instant à s'arrêter
      r = await fetch(SERVER + 'run', { method: 'POST', signal: ctl.signal });
      if (r.status !== 409) break;
      await sleep(500);
    }
    if (!r.ok) throw new Error('le serveur local a refusé (' + r.status + ')');
    const rd = r.body.pipeThrough(new TextDecoderStream()).getReader();
    let buf = '';
    for (;;) {
      const { value, done } = await rd.read();
      if (done) break;
      const lines = (buf += value).split('\n'); buf = lines.pop();
      for (const l of lines) {
        const m = JSON.parse(l);
        if (m.call) queue = queue.then(() => answer(m, ctl.signal));
        else { last = m; if (!m.done) await setRun({ busy: true, text: m.text }); }
      }
    }
    if (!last?.done) throw new Error('connexion au serveur local coupée');
  } catch (e) { last = { ok: false, text: ctl.signal.aborted ? 'Arrêté.' : e.message }; }
  await queue;
  if (pressed) await cdp('Input.dispatchMouseEvent', { type: 'mouseReleased', x: 0, y: 0, button: 'left', clickCount: 0 }).catch(() => {});
  pressed = null; cast = null;
  await detach(source); // le débogage ne dure que le temps du travail
  runCtl = null;
  await setRun({ busy: false, ok: last.ok, text: last.text });
}

async function answer(m, signal) {
  let out;
  try {
    if (signal.aborted) return;
    const why = await tool(m.name, m.args);
    if (m.name !== 'voir' && m.name !== 'attendre') await sleep(700); // laisse la page réagir
    const r = await capture();
    if (r.frozen) out = { text: 'Zone gelée : ' + r.frozen };
    else {
      view = { w: r.iw, h: r.ih };
      out = { image: r.data, text: (why ? 'Rejeté : ' + why + '. ' : '') + `Image ${r.iw}x${r.ih}.` + (r.partial ? ' La partie grise est hors écran.' : '') };
    }
  } catch (e) { out = { text: 'Erreur : ' + e.message }; }
  await fetch(SERVER + 'reply', { method: 'POST', body: JSON.stringify({ call: m.call, ...out }), signal }).catch(() => {});
}

// Exécute un outil ; renvoie la raison d'un rejet, ou null.
async function tool(name, a) {
  if (name === 'voir') return null;
  if (name === 'attendre') { await sleep(Math.min(5, Math.max(0, +a.secondes || 0)) * 1000); return null; }
  const go = async m => (await act(m)).rejected ?? null;
  if (name === 'ecrire') return go({ t: 'keys', kind: 'text', text: a.texte });
  if (name === 'touche') {
    const combo = /^ctrl\+(.)$/.exec(a.touche);
    for (let i = 0; i < Math.min(50, Math.max(1, a.fois | 0)); i++) {
      const why = await go(combo ? { t: 'keys', kind: 'combo', key: combo[1] } : { t: 'keys', kind: 'key', key: a.touche });
      if (why) return why;
    }
    return null;
  }
  if (!view) return 'regarde d\'abord la zone avec voir';
  const at = (x, y) => ({ x: x * s.zone.w / view.w, y: y * s.zone.h / view.h });
  const mouse = (kind, p, extra) => go({ t: 'mouse', kind, ...p, ...extra });
  if (name === 'scroller') return mouse('wheel', at(a.x, a.y), { dx: 0, dy: a.dy });
  if (name === 'cliquer') {
    const p = at(a.x, a.y);
    await mouse('move', p);
    for (let c = 1; c <= Math.min(3, Math.max(1, a.fois | 0)); c++) {
      const why = await mouse('down', p, { count: c });
      if (why) return why;
      await mouse('up', p, { count: c });
    }
    return null;
  }
  if (name === 'glisser') {
    const p = at(a.x1, a.y1), q = at(a.x2, a.y2);
    if (!inZone(q)) return 'arrivée hors zone';
    await mouse('move', p);
    let why = await mouse('down', p, { count: 1 });
    if (why) return why;
    for (let i = 1; i <= 10; i++) { why ??= await mouse('move', { x: p.x + (q.x - p.x) * i / 10, y: p.y + (q.y - p.y) * i / 10 }); await sleep(20); }
    await mouse('up', q, { count: 1 });
    return why;
  }
  return 'outil inconnu';
}

// ---------- capture ----------
async function capture() {
  if (!s) throw new Error('aucune zone');
  if (s.frozen) return { frozen: s.frozen };
  await checkZoom();
  const cur = s, z = s.zone, anchor = s.anchor;
  // Le flux peut sauter la dernière image : on le relance pour en obtenir une neuve,
  // et on vérifie qu'elle correspond au scroll actuel.
  for (let essai = 0; essai < 4; essai++) {
    await startCast();
    for (let i = 0; i < 40 && !cast && !hidden; i++) await sleep(25);
    if (!cast || hidden) break;
    const v = await viewport();
    if (Math.abs(v.x - cast.meta.scrollOffsetX) < 1.5 && Math.abs(v.y - cast.meta.scrollOffsetY) < 1.5) break;
    cast = null;
    await sleep(60);
  }
  let shot = hidden ? null : cast;
  if (!shot) {
    const v = await viewport();
    const r = await cdp('Page.captureScreenshot', { format: 'jpeg', quality: 90, clip: { x: v.x, y: v.y, width: v.w, height: v.h, scale: 1 } });
    shot = { data: r.data, meta: { offsetTop: 0, deviceWidth: v.w, deviceHeight: v.h, scrollOffsetX: v.x, scrollOffsetY: v.y } };
  }
  await cdp('Page.stopScreencast').catch(() => {});
  const out = await crop(shot, z, anchor);
  // une navigation a pu survenir pendant la capture
  if (s !== cur || s.zone !== z || s.frozen) return { frozen: s?.frozen ?? 'zone modifiée' };
  return out;
}

// Découpe ici, avant tout envoi : le reste de la page ne quitte jamais l'extension.
async function crop({ data, meta }, z, anchor) {
  const img = await createImageBitmap(await (await fetch('data:image/jpeg;base64,' + data)).blob());
  const k = img.width / meta.deviceWidth;
  const x = z.x - (anchor === 'page' ? meta.scrollOffsetX : 0), y = z.y - (anchor === 'page' ? meta.scrollOffsetY : 0) + (meta.offsetTop ?? 0);
  const f = Math.min(1, 1400 / (Math.max(z.w, z.h) * k)); // au-delà, l'image serait réduite et les coordonnées faussées
  const c = new OffscreenCanvas(Math.max(1, Math.round(z.w * k * f)), Math.max(1, Math.round(z.h * k * f))), g = c.getContext('2d');
  g.fillStyle = '#8a877f'; g.fillRect(0, 0, c.width, c.height);
  g.setTransform(f, 0, 0, f, 0, 0);
  g.drawImage(img, -Math.round(x * k), -Math.round(y * k));
  const partial = x < -1 || y < -1 || (x + z.w) * k > img.width + 2 || (y + z.h) * k > img.height + 2;
  img.close();
  const blob = await c.convertToBlob({ type: 'image/jpeg', quality: 0.92 });
  const url = await new Promise((ok, no) => { const f = new FileReader(); f.onload = () => ok(f.result); f.onerror = no; f.readAsDataURL(blob); });
  return { data: url.slice(url.indexOf(',') + 1), partial, iw: c.width, ih: c.height };
}

// ---------- relais d'actions ----------
const sleep = ms => new Promise(ok => setTimeout(ok, ms));
const reject = why => ({ rejected: why });
const inZone = p => p.x >= 0 && p.y >= 0 && p.x < s.zone.w && p.y < s.zone.h;
const num = Number.isFinite;

async function toViewport(x, y, bring) {
  const at = v => s.anchor === 'page' ? { x: s.zone.x + x - v.x, y: s.zone.y + y - v.y } : { x: s.zone.x + x, y: s.zone.y + y };
  const ok = (p, v) => p.x >= 0 && p.y >= 0 && p.x < v.w && p.y < v.h;
  let v = await viewport(), p = at(v);
  if (!ok(p, v) && s.anchor === 'page' && bring) {
    await inPage((l, t) => scrollTo({ left: l - innerWidth / 2, top: t - innerHeight / 2, behavior: 'instant' }), [s.zone.x + x, s.zone.y + y]);
    return null; // jamais de clic sur un endroit que le miroir n'affichait pas
  }
  return ok(p, v) ? p : null;
}

async function mouse(m) {
  const { kind, x, y } = m;
  if (!['down', 'up', 'move', 'wheel'].includes(kind) || !num(x) || !num(y)) return reject('action invalide');
  let pt = { x, y };
  if (x < 0 || y < 0 || x >= s.zone.w || y >= s.zone.h) {
    if (kind === 'up' && !pressed) return { ignored: true };
    if (kind !== 'up') return reject('hors zone');
    pt = pressed; // relâche au dernier point valide
  }
  if (kind === 'up' && !pressed) return { ignored: true }; // l'appui a déjà été rejeté
  const p = await toViewport(pt.x, pt.y, kind === 'down' || kind === 'wheel');
  if (!p) return reject(kind === 'move' ? 'ce point est hors écran' : 'ce point était hors écran, je l\'ai ramené : regarde la nouvelle image');
  const base = { ...p, modifiers: m.shift ? 8 : 0 };
  if (kind === 'wheel') {
    if (!num(m.dx) || !num(m.dy)) return reject('action invalide');
    await cdp('Input.dispatchMouseEvent', { ...base, type: 'mouseWheel', deltaX: m.dx, deltaY: m.dy });
  } else if (kind === 'move') {
    if (pressed) pressed = pt;
    await cdp('Input.dispatchMouseEvent', { ...base, type: 'mouseMoved', button: pressed ? 'left' : 'none', buttons: pressed ? 1 : 0 });
  } else {
    pressed = kind === 'down' ? pt : null;
    await cdp('Input.dispatchMouseEvent', { ...base, type: kind === 'down' ? 'mousePressed' : 'mouseReleased',
      button: 'left', buttons: kind === 'down' ? 1 : 0, clickCount: Math.min(3, Math.max(1, m.count | 0)) });
  }
  return { ok: true };
}

// Le focus doit être sur un élément qui touche la zone, sinon rien n'est tapé.
function focusInZone(zone, fixed, blur) {
  let e = document.activeElement;
  while (e?.shadowRoot?.activeElement) e = e.shadowRoot.activeElement;
  if (!e || e === document.body || e === document.documentElement) return false;
  const r = e.getBoundingClientRect();
  const x = zone.x - (fixed ? 0 : scrollX), y = zone.y - (fixed ? 0 : scrollY);
  const ok = r.right > x && r.bottom > y && r.left < x + zone.w && r.top < y + zone.h;
  if (!ok && blur) e.blur();
  return ok;
}
const focusOk = blur => inPage(focusInZone, [s.zone, s.anchor === 'screen', blur]).catch(() => false);

async function press(p) {
  await cdp('Input.dispatchKeyEvent', { type: p.text ? 'keyDown' : 'rawKeyDown', ...p });
  const { text, commands, ...up } = p;
  await cdp('Input.dispatchKeyEvent', { type: 'keyUp', ...up });
}

async function keyboard(m) {
  if (!await focusOk(false)) return reject('focus hors zone : clique d\'abord un champ de la zone');
  if (m.kind === 'text') {
    if (typeof m.text !== 'string' || !m.text || m.text.length > 20000) return reject('texte invalide');
    if (/^[\x20-\x7e]$/.test(m.text)) {
      const up = m.text.toUpperCase();
      await press({ key: m.text, text: m.text, ...(/[A-Z0-9 ]/.test(up) && { windowsVirtualKeyCode: up.charCodeAt(0) }) });
    } else await cdp('Input.insertText', { text: m.text });
    return { ok: true };
  }
  if (m.kind === 'combo') {
    if (!Object.hasOwn(COMBOS, m.key)) return reject('raccourci bloqué');
    const up = m.key.toUpperCase();
    await press({ key: m.key, code: 'Key' + up, windowsVirtualKeyCode: up.charCodeAt(0), modifiers: 2, commands: [COMBOS[m.key]] });
    return { ok: true };
  }
  if (m.kind !== 'key' || !Object.hasOwn(KEYS, m.key)) return reject('touche bloquée');
  await press({ key: m.key, code: m.key, windowsVirtualKeyCode: KEYS[m.key], modifiers: m.shift ? 8 : 0, ...(m.key === 'Enter' && { text: '\r' }) });
  if (m.key === 'Tab' && !await focusOk(true)) return reject('Tab sortait de la zone : focus retiré');
  return { ok: true };
}

async function act(m) {
  if (!s) return reject('aucune zone');
  if (s.frozen) return reject('gelé : ' + s.frozen);
  await checkZoom();
  return m.t === 'mouse' ? mouse(m) : keyboard(m);
}

// ---------- commandes du popup ----------
async function command(m) {
  if (m.cmd === 'run') await launch();
  else if (m.cmd === 'halt') await halt();
  else if (m.cmd === 'pick') await startPick(m.tabId);
  else if (m.cmd === 'stop') await stop();
  else if (s && m.cmd === 'frame') { s.showFrame = !!m.value; await save(); await frame(); }
  else if (s && m.cmd === 'anchor') { await halt(); await setAnchor(m.value); }
  return { state: s };
}

async function route(m, sender) {
  await ready;
  if (sender.url === chrome.runtime.getURL('popup.html')) return m.t === 'cmd' ? command(m) : { state: s };
  if (m.t === 'picked' || m.t === 'cancel') {
    const { picking } = await chrome.storage.session.get('picking');
    if (sender.tab?.id !== picking || sender.frameId !== 0) return reject('non autorisé');
    await chrome.storage.session.remove('picking');
    if (m.t === 'picked') { await picked(picking, m); await launch(); }
    return { ok: true };
  }
  return reject('message inconnu');
}

chrome.runtime.onMessage.addListener((m, sender, reply) => {
  route(m, sender).then(reply, e => reply({ error: e.message }));
  return true;
});

chrome.debugger.onEvent.addListener(async (src, method, p) => {
  if (method === 'Page.screencastFrame') {
    if (s && src.tabId === s.source) cast = { data: p.data, meta: p.metadata };
    chrome.debugger.sendCommand(src, 'Page.screencastFrameAck', { sessionId: p.sessionId }).catch(() => {});
    return;
  }
  if (method === 'Page.screencastVisibilityChanged') { if (s && src.tabId === s.source) hidden = !p.visible; return; }
  // Changement de document principal : le rectangle ne montre plus ce qui a été validé.
  if (method === 'Page.frameNavigated' && !p.frame.parentId) {
    if (s && src.tabId === s.source) { s.frozen ??= 'la page source a navigué'; pressed = null; cast = null; }
    await ready;
    if (s && src.tabId === s.source) await freeze(s.frozen ?? 'la page source a navigué');
  }
});
chrome.debugger.onDetach.addListener(src => {
  if (s && src.tabId === s.source) runCtl?.abort(); // bandeau fermé par l'utilisateur
});
chrome.tabs.onRemoved.addListener(async id => {
  await ready;
  if (s && id === s.source) await stop();
});
