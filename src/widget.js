(async () => {
  const id = new URLSearchParams(location.search).get('id');
  const card = document.getElementById('card'), wc = card.querySelector('.wc');
  let S, W, lastKey = null, lastHtml = '', timer = null;

  function draw() {
    if (!W || document.hidden) return;                 // وقتی ویجت دیده نمی‌شود، کاری نکن
    const key = +Cal.today();
    const showsSeconds = W.type === 'clock';
    if (!showsSeconds && key === lastKey) return;
    // ساعت کلاسیک: فقط عددها عوض می‌شوند، نه کل ساختار صفحه
    const t = showsSeconds && key === lastKey ? wc.querySelector('.time') : null;
    if (t && t.childNodes.length === 4 && W.layout !== 'stack' && W.layout !== 'line') {
      const c = WR.clock();
      t.childNodes[0].nodeValue = Cal.N(c.hh); t.childNodes[2].nodeValue = Cal.N(c.mm); t.childNodes[3].textContent = Cal.N(c.ss);
      return;
    }
    lastKey = key;
    const h = WR.html(W, S);
    if (h !== lastHtml) { wc.innerHTML = h; lastHtml = h; }
  }
  // فقط وقتی لازم است بیدار می‌شود: هر ثانیه برای ساعتِ طرح کلاسیک (چون ثانیه دارد)، وگرنه هر دقیقه
  function schedule() {
    clearTimeout(timer);
    const step = W && W.type === 'clock' && (W.layout || 'classic') === 'classic' ? 1000 : 60000;
    timer = setTimeout(() => { draw(); schedule(); }, step - (Date.now() % step) + 15);
  }
  function apply(s) {
    S = s; W = S.widgets.find((x) => x.id === id); Cal.digits = S.digits;
    if (!W) return;
    lastKey = null; lastHtml = ''; WR.style(card, W); draw(); schedule();
  }

  // جابه‌جایی: حرکت‌ها جمع می‌شوند و حداکثر یک بار در هر فریم به برنامه‌ی اصلی می‌رسند
  let last = null, pdx = 0, pdy = 0, raf = 0;
  const flush = () => { raf = 0; if (pdx || pdy) { api.widgetDrag(id, pdx, pdy); pdx = 0; pdy = 0; } };
  document.addEventListener('mousedown', (e) => { if (e.button === 0 && W && !W.locked) last = { x: e.screenX, y: e.screenY }; });
  document.addEventListener('mousemove', (e) => {
    if (!last) return;
    if (!(e.buttons & 1)) { last = null; return; }
    pdx += e.screenX - last.x; pdy += e.screenY - last.y; last = { x: e.screenX, y: e.screenY };
    if (!raf) raf = requestAnimationFrame(flush);
  });
  document.addEventListener('mouseup', () => { last = null; if (pdx || pdy) flush(); });
  document.addEventListener('contextmenu', (e) => { e.preventDefault(); api.widgetMenu(id); });
  document.addEventListener('visibilitychange', () => { if (!document.hidden) { draw(); schedule(); } });

  apply(await api.getSettings());
  api.onSettings(apply);
})();
