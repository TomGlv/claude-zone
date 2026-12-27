const $ = id => document.getElementById(id);
let state = null, run = null;
function render() {
  $('on').hidden = !state;
  $('log').hidden = !run; $('log').textContent = run?.text ?? '';
  $('halt').hidden = !run?.busy; $('run').hidden = !state || !!run?.busy;
  $('pick').textContent = state ? 'Recalibrer les 2 points' : 'Choisir les 2 points';
  if (!state) { $('info').textContent = 'Aucune zone active.'; return; }
  const z = state.zone, n = Math.round;
  $('info').textContent = `(${n(z.x)}, ${n(z.y)}) → (${n(z.x + z.w)}, ${n(z.y + z.h)})` + (state.frozen ? ` · ${state.frozen}` : '');
  $('frame').checked = state.showFrame;
  $('anchor').value = state.anchor;
}
async function cmd(cmd, extra = {}) {
  $('err').textContent = '';
  const r = await chrome.runtime.sendMessage({ t: 'cmd', cmd, ...extra });
  if (r.error) { $('err').textContent = r.error; r.state = (await chrome.runtime.sendMessage({ t: 'state' })).state; }
  state = r.state; render();
  return !r.error;
}
$('pick').onclick = async () => {
  const [tab] = await chrome.tabs.query({ active: true, currentWindow: true });
  if (await cmd('pick', { tabId: tab.id })) close();
};
$('run').onclick = () => cmd('run');
$('halt').onclick = () => cmd('halt');
chrome.storage.session.onChanged.addListener(c => { if (c.run) { run = c.run.newValue ?? null; render(); } });
$('stop').onclick = () => cmd('stop');
$('frame').onchange = e => cmd('frame', { value: e.target.checked });
$('anchor').onchange = e => cmd('anchor', { value: e.target.value });
Promise.all([chrome.runtime.sendMessage({ t: 'state' }), chrome.storage.session.get('run')]).then(([r, st]) => {
  state = r.state; run = st.run ?? null; render();
});
