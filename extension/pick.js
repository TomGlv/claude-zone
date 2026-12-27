(() => {
  document.getElementById('__claude_zone_pick')?.remove();
  const host = document.createElement('div');
  host.id = '__claude_zone_pick';
  host.style.cssText = 'all:initial;position:fixed;inset:0;z-index:2147483647;cursor:crosshair;background:rgba(0,0,0,.15)';
  const root = host.attachShadow({ mode: 'closed' });
  root.innerHTML = `<style>
    p{position:fixed;top:12px;left:50%;transform:translateX(-50%);margin:0;padding:8px 14px;border-radius:6px;
      background:#1f1e1d;color:#fff;font:14px system-ui;pointer-events:none}
    i{position:fixed;display:none;box-sizing:border-box;border:2px solid #d97757;background:rgba(217,119,87,.15);pointer-events:none}
  </style><p></p><i></i>`;
  const label = root.querySelector('p'), box = root.querySelector('i');
  let a = null;
  const say = t => { label.textContent = t + ' · Échap pour annuler'; };
  say('Clique le point 1 (x1, y1)');
  const rect = e => ({ x: Math.min(a.x, e.pageX), y: Math.min(a.y, e.pageY), w: Math.abs(a.x - e.pageX), h: Math.abs(a.y - e.pageY) });
  const end = m => { host.remove(); removeEventListener('keydown', key, true); chrome.runtime.sendMessage(m); };
  const key = e => { if (e.key === 'Escape') { e.preventDefault(); e.stopImmediatePropagation(); end({ t: 'cancel' }); } };
  addEventListener('keydown', key, true);
  for (const t of ['mousedown', 'mouseup', 'pointerdown', 'pointerup']) host.addEventListener(t, e => { e.preventDefault(); e.stopPropagation(); });
  host.addEventListener('mousemove', e => {
    if (!a) return;
    const r = rect(e);
    box.style.cssText = `display:block;left:${r.x - scrollX}px;top:${r.y - scrollY}px;width:${r.w}px;height:${r.h}px`;
    say(`Point 2 : (${a.x}, ${a.y}) → (${e.pageX}, ${e.pageY})`);
  });
  host.addEventListener('click', e => {
    e.preventDefault(); e.stopPropagation();
    if (!e.isTrusted) return;
    if (!a) { a = { x: e.pageX, y: e.pageY }; say(`Point 1 : (${a.x}, ${a.y}). Clique le point 2`); return; }
    const zone = rect(e);
    if (zone.w < 20 || zone.h < 20) return say('Zone trop petite (20 px min). Clique le point 2');
    end({ t: 'picked', zone, scroll: { x: scrollX, y: scrollY } });
  });
  document.documentElement.append(host);
})();
