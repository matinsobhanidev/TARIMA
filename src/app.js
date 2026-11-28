(async () => {
  const $ = (s) => document.querySelector(s);
  const N = (n) => Cal.N(n);
  const TYPES = { date: 'تاریخ امروز', clock: 'ساعت و تاریخ', next: 'مناسبت بعدی', month: 'تقویم ماهانه' };
  const PRESETS = {
    'شب': { textColor: '#e8ecf6', accent: '#3fd0c9', bgMode: 'solid', bg1: '#0f1420', bg2: '#1a2136', opacity: 90, decor: 'none' },
    'خط قرمز': { textColor: '#ffffff', accent: '#ff4d5a', bgMode: 'solid', bg1: '#14161b', bg2: '#14161b', opacity: 78, decor: 'side' },
    'فیروزه‌ای': { textColor: '#eafffd', accent: '#ffd479', bgMode: 'gradient', bg1: '#0b6b73', bg2: '#123a5c', opacity: 92, decor: 'bottom' },
    'بنفش': { textColor: '#f3ecff', accent: '#ffb86b', bgMode: 'gradient', bg1: '#4b2c8f', bg2: '#1c1240', opacity: 92, decor: 'none' },
    'شیشه‌ای': { textColor: '#ffffff', accent: '#7de3ff', bgMode: 'solid', bg1: '#000000', bg2: '#000000', opacity: 35, decor: 'frame' },
    'روشن': { textColor: '#1b2233', accent: '#0e8f8a', bgMode: 'solid', bg1: '#f4f6fb', bg2: '#dfe5f3', opacity: 95, decor: 'none' },
  };

  let S = await api.getSettings();
  Cal.digits = S.digits;
  let todayD = Cal.today();
  const tj = Cal.toJ(todayD);
  let view = { y: tj.y, m: tj.m }, sel = todayD;

  let saveT;
  const save = () => { clearTimeout(saveT); saveT = setTimeout(() => api.saveSettings(S), 80); };

  /* ---------- reminders ---------- */
  let R = await api.remList();
  let draft = { title: '', h: 9, m: 0, repeat: 'none' };
  const pad = (n) => String(n).padStart(2, '0');
  const iso = (dt) => dt.toISOString().slice(0, 10);
  const fromIso = (s) => new Date(s + 'T00:00:00Z');
  const esc = (s) => s.replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const isPastRem = (r) => r.done || (r.fired && r.repeat === 'none');
  const cmp = (a, b) => (a.date + a.time).localeCompare(b.date + b.time);
  function nowTeh() {
    const p = {};
    for (const x of new Intl.DateTimeFormat('en-CA', { timeZone: 'Asia/Tehran', year: 'numeric', month: '2-digit', day: '2-digit', hour: '2-digit', minute: '2-digit', hourCycle: 'h23' }).formatToParts(new Date())) p[x.type] = x.value;
    return { date: `${p.year}-${p.month}-${p.day}`, h: +p.hour, m: +p.minute };
  }
  const isPastTime = (date, h, m) => { const n = nowTeh(); return date < n.date || (date === n.date && (h < n.h || (h === n.h && m <= n.m))); };
  const dateTxt = (date) => { const dt = fromIso(date), j = Cal.toJ(dt); return `${Cal.WD[Cal.wdi(dt)]} ${N(j.d)} ${Cal.JM[j.m - 1]}`; };
  const rd = (n) => (n === 0 ? 'امروز' : n === 1 ? 'فردا' : n === -1 ? 'دیروز' : n > 0 ? `${N(n)} روز دیگر` : `${N(-n)} روز پیش`);

  function remRow(r, withDate) {
    const rep = r.repeat === 'daily' ? '، هر روز' : r.repeat === 'weekly' ? '، هر هفته' : '';
    const when = withDate ? `${dateTxt(r.date)}، ` : '';
    const rel = withDate ? `، ${rd(Math.round((fromIso(r.date) - todayD) / Cal.DAY))}` : '';
    return `<div class="rem ${isPastRem(r) ? 'past' : ''} ${r.done ? 'done' : ''}" ${withDate ? `data-date="${r.date}"` : ''}>
      <input type="checkbox" class="ck" data-rdone="${r.id}" ${r.done ? 'checked' : ''} title="انجام شد">
      <div class="rt"><b>${esc(r.title)}</b><small>${when}ساعت ${N(r.time)}${rep}${rel}</small></div>
      <button class="x" data-rdel="${r.id}" title="حذف" aria-label="حذف">×</button></div>`;
  }
  /* ---------- پنجره‌ی یادآور ---------- */
  let tmode = 'h';
  const rm = $('#rm'), rmBody = rm.querySelector('.rmbody');
  const REPS = { none: 'فقط یک‌بار', daily: 'هر روز', weekly: 'هر هفته' };
  const PRESET_T = [['صبح', 8, 0], ['ظهر', 12, 0], ['عصر', 17, 0], ['شب', 21, 0]];
  function timeLimits() {
    const n = nowTeh(), today = iso(sel) === n.date;
    return { hOff: (h) => today && h < n.h, mOff: (h, m) => today && (h < n.h || (h === n.h && m <= n.m)) };
  }
  function fixDraft() {
    const L = timeLimits();
    if (L.hOff(draft.h)) { draft.h = nowTeh().h; }
    if (L.mOff(draft.h, draft.m)) { draft.m = Math.min(59, nowTeh().m + 1); }
  }
  function pickerHtml() {
    const L = timeLimits();
    const hrs = Array.from({ length: 24 }, (_, i) => `<button type="button" class="tc ${i === draft.h ? 'on' : ''}" data-ph="${i}" ${L.hOff(i) ? 'disabled' : ''}>${N(pad(i))}</button>`).join('');
    const mins = Array.from({ length: 12 }, (_, i) => { const v = i * 5; return `<button type="button" class="tc ${v === draft.m ? 'on' : ''}" data-pm="${v}" ${L.mOff(draft.h, v) ? 'disabled' : ''}>${N(pad(v))}</button>`; }).join('');
    const pre = PRESET_T.map(([t, h, m]) => `<button type="button" class="pre ${draft.h === h && draft.m === m ? 'on' : ''}" data-pre="${h}:${m}" ${L.mOff(h, m) ? 'disabled' : ''}><b>${t}</b><small>${N(pad(h) + ':' + pad(m))}</small></button>`).join('');
    const up = (k, d) => `<button type="button" class="stp" data-step="${k}${d}" aria-label="${d > 0 ? 'بیشتر' : 'کمتر'}"><svg viewBox="0 0 24 24"><path d="${d > 0 ? 'M6 15l6-6 6 6' : 'M6 9l6 6 6-6'}"/></svg></button>`;
    return `<div class="tdisp" dir="ltr">
        <div class="tcol">${up('h', 1)}<button type="button" class="tbig ${tmode === 'h' ? 'act' : ''}" data-tmode="h" title="ساعت">${N(pad(draft.h))}</button>${up('h', -1)}</div>
        <span class="tsep">:</span>
        <div class="tcol">${up('m', 1)}<button type="button" class="tbig ${tmode === 'm' ? 'act' : ''}" data-tmode="m" title="دقیقه">${N(pad(draft.m))}</button>${up('m', -1)}</div>
      </div>
      <div class="tlabel">${tmode === 'h' ? 'ساعت را انتخاب کنید' : 'دقیقه را انتخاب کنید'}</div>
      <div class="tgrid ${tmode === 'h' ? 'h' : 'm'}" dir="ltr">${tmode === 'h' ? hrs : mins}</div>
      <div class="pres">${pre}</div>`;
  }
  const renderPicker = () => { const el = $('#rm-pick'); if (el) el.innerHTML = pickerHtml(); };
  function openForm() {
    const n = nowTeh();
    if (iso(sel) === n.date) { draft.h = n.h >= 23 ? 23 : n.h + 1; draft.m = n.h >= 23 ? 59 : 0; } else { draft.h = 9; draft.m = 0; }
    tmode = 'h'; fixDraft();
    rmBody.innerHTML = `<button class="mx" id="rf-x" type="button" aria-label="بستن">×</button>
      <div class="rm-ico"><svg viewBox="0 0 24 24"><path d="M6 16V11a6 6 0 0 1 12 0v5l1.5 2h-15L6 16zM10 21h4"/></svg></div>
      <h2 id="rm-t">یادآور جدید</h2>
      <div class="rf-for">${dateTxt(iso(sel))}</div>
      <label class="lbl" for="rf-title">عنوان</label>
      <input type="text" id="rf-title" maxlength="200" placeholder="مثلاً: رفتن به پارک" value="${esc(draft.title)}" autocomplete="off">
      <div class="lbl">زمان</div>
      <div id="rm-pick">${pickerHtml()}</div>
      <div class="lbl">تکرار</div>
      <div class="seg" id="rf-rep">${Object.entries(REPS).map(([k, v]) => `<button type="button" class="${k === draft.repeat ? 'on' : ''}" data-rep="${k}">${v}</button>`).join('')}</div>
      <div class="rf-err" id="rf-err"></div>
      <div class="rf-btns"><button class="btn pri" id="rf-save" type="button">ثبت یادآور</button><button class="btn" id="rf-cancel" type="button">انصراف</button></div>`;
    rm.hidden = false;
    const i = $('#rf-title'); if (i) i.focus();
  }
  function closeForm() { rm.hidden = true; }
  function remSection(dt) {
    const d = iso(dt), list = R.filter((r) => r.date === d).sort(cmp);
    return `<h4>یادآورها</h4>
      ${list.length ? `<div class="rems">${list.map((r) => remRow(r, false)).join('')}</div>` : '<div class="none">یادآوری برای این روز نیست</div>'}
      <button class="btn add" id="addrem">+ افزودن یادآور</button>`;
  }
  function renderRem() {
    const act = R.filter((r) => !isPastRem(r)).sort(cmp), past = R.filter(isPastRem).sort((a, b) => cmp(b, a));
    $('#rem-sub').textContent = act.length ? `${N(act.length)} یادآور فعال` : 'یادآور فعالی نیست';
    $('#rbadge').textContent = act.length ? N(act.length) : '';
    $('#rem-body').innerHTML = `<div class="rlist">${act.length ? act.map((r) => remRow(r, true)).join('') : '<div class="none">هنوز یادآوری ثبت نشده. یک روز را در تقویم انتخاب کنید و «افزودن یادآور» را بزنید.</div>'}</div>
      ${past.length ? `<div class="rsec"><h4>گذشته</h4><button class="btn" id="rem-clear">پاک کردن گذشته‌ها</button></div><div class="rlist">${past.map((r) => remRow(r, true)).join('')}</div>` : ''}
      <div class="hint">برای رسیدن نوتیف، برنامه باید در حال اجرا باشد (در سینی سیستم). تا وقتی یادآور فعال دارید، با بستن پنجره برنامه خودکار در سینی می‌ماند و برای خروج کامل از منوی آیکن سینی «خروج» را بزنید.</div>`;
  }
  const afterRem = () => { renderCal(); renderDetail(); renderRem(); };
  async function submitRem() {
    const err = $('#rf-err'), title = draft.title.trim(), d = iso(sel);
    if (!title) { err.textContent = 'عنوان یادآور را بنویسید'; return; }
    if (isPastTime(d, draft.h, draft.m)) { err.textContent = 'این زمان گذشته است؛ ساعت دیگری انتخاب کنید'; return; }
    R = await api.remAdd({ title, date: d, time: `${pad(draft.h)}:${pad(draft.m)}`, repeat: draft.repeat });
    draft.title = ''; draft.repeat = 'none'; closeForm(); afterRem();
  }

  /* ---------- calendar ---------- */
  function renderCal(anim) {
    const { y, m } = view, off = S.hijriOffset;
    const rset = new Set(R.filter((r) => !r.done).map((r) => r.date));
    const first = Cal.fromJ(y, m, 1), len = Cal.monthLen(y, m), last = Cal.add(first, len - 1);
    $('#c-title').textContent = `${Cal.JM[m - 1]} ${N(y)}`;
    const gm = (d) => d.toLocaleDateString('en-US', { month: 'long', year: 'numeric', timeZone: 'UTC' });
    const g1 = gm(first), g2 = gm(last);
    const h1 = Cal.toH(first, off), h2 = Cal.toH(last, off);
    const hn = (h) => `${Cal.HM[h.m - 1]} ${N(h.y)}`;
    const parts = [];
    if (S.showGregorian) parts.push(g1 === g2 ? g1 : `${g1} – ${g2}`);
    if (S.showHijri) parts.push(hn(h1) === hn(h2) ? hn(h1) : `${hn(h1)} – ${hn(h2)}`);
    $('#c-sub').textContent = parts.join('   |   ');

    const mon = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
    let html = Cal.WD.map((w, i) => `<div class="wdh ${i === 6 ? 'f' : ''}">${w}</div>`).join('');
    html += '<div class="cell empty"></div>'.repeat(Cal.wdi(first));
    for (let d = 1; d <= len; d++) {
      const dt = Cal.add(first, d - 1), ev = Cal.events(dt, off), h = Cal.toH(dt, off), g = dt.getUTCDate();
      const cls = ['cell', Cal.isHol(dt, ev) ? 'hol' : '', +dt === +todayD ? 'today' : '', +dt === +sel ? 'sel' : ''].join(' ');
      html += `<button class="${cls}" data-d="${d}" title="${ev.map((e) => e.title).join('، ')}">
        <span class="jd">${N(d)}</span>
        ${S.showGregorian ? `<span class="gd">${g === 1 ? mon[dt.getUTCMonth()] + ' ' : ''}${g}</span>` : ''}
        ${S.showHijri ? `<span class="hd">${N(h.d)}${h.d === 1 ? ' ' + Cal.HM[h.m - 1] : ''}</span>` : ''}
        ${ev.length ? `<i class="dot ${ev.some((e) => e.hol) ? 'r' : ''}"></i>` : ''}
        ${rset.has(iso(dt)) ? '<i class="rb"></i>' : ''}
      </button>`;
    }
    const grid = $('#grid');
    grid.innerHTML = html;
    grid.className = 'grid';
    if (anim) { void grid.offsetWidth; grid.classList.add(anim); }
  }

  function renderDetail() {
    const dt = sel, off = S.hijriOffset, j = Cal.toJ(dt), h = Cal.toH(dt, off), ev = Cal.events(dt, off);
    const days = Math.round((dt - todayD) / Cal.DAY), ys = Cal.yearStart(j.y), yl = Cal.yearLen(j.y);
    const doy = Math.round((dt - ys) / Cal.DAY) + 1, wk = Math.floor((doy - 1 + Cal.wdi(ys)) / 7) + 1;
    const hol = Cal.isHol(dt, ev);
    $('#detail').innerHTML = `
      <div class="d-head ${hol ? 'hol' : ''}">
        <div class="d-wd">${Cal.WD[Cal.wdi(dt)]}</div>
        <div class="d-big">${N(j.d)}</div>
        <div>${Cal.JM[j.m - 1]} ${N(j.y)}</div>
      </div>
      <div class="d-rel">${Cal.rel(days)}</div>
      <dl class="d-list">
        ${S.showGregorian ? `<div><dt>میلادی</dt><dd dir="ltr">${Cal.gFull(dt)}</dd></div>` : ''}
        ${S.showHijri ? `<div><dt>قمری</dt><dd>${N(h.d)} ${Cal.HM[h.m - 1]} ${N(h.y)}</dd></div>` : ''}
        <div><dt>روز سال</dt><dd>${N(doy)} از ${N(yl)}</dd></div>
        <div><dt>هفته‌ی سال</dt><dd>${N(wk)}</dd></div>
        <div><dt>مانده تا پایان ماه</dt><dd>${N(Cal.monthLen(j.y, j.m) - j.d)} روز</dd></div>
        <div><dt>مانده تا پایان سال</dt><dd>${N(yl - doy)} روز</dd></div>
      </dl>
      <h4>مناسبت‌ها</h4>
      ${ev.length ? `<div class="chips">${ev.map((e) => `<div class="chip ${e.hol ? 'r' : ''}">${e.title}${e.hol ? ' (تعطیل)' : ''}</div>`).join('')}</div>`
        : `<div class="none">${Cal.isFri(dt) ? 'جمعه، تعطیل آخر هفته' : 'مناسبتی برای این روز ثبت نشده'}</div>`}
      ${remSection(dt)}`;
  }

  function renderSide() {
    const up = Cal.upcoming(todayD, 7, S.hijriOffset);
    $('#upcoming').innerHTML = up.map((u, i) => {
      const j = Cal.toJ(u.dt), hol = u.ev.some((e) => e.hol);
      return `<button class="up ${hol ? 'hol' : ''}" data-i="${i}"><b class="n">${N(j.d)}</b>
        <span>${u.ev[0].title}<small>${Cal.JM[j.m - 1]}، ${Cal.relShort(u.days)}</small></span></button>`;
    }).join('');
    $('#upcoming').onclick = (e) => {
      const b = e.target.closest('.up'); if (!b) return;
      sel = up[+b.dataset.i].dt; const j = Cal.toJ(sel); view = { y: j.y, m: j.m };
      show('calendar'); renderCal(); renderDetail();
    };
  }

  /* ---------- settings ---------- */
  const row = (w, sc, k, type, label, opt) => {
    const o = sc === 's' ? w.style : w, v = o[k], a = `data-wid="${w.id}" data-sc="${sc}" data-k="${k}"`;
    if (type === 'color') return `<label class="f"><span>${label}</span><input type="color" ${a} value="${v}"></label>`;
    if (type === 'range') return `<label class="f"><span>${label}</span><input type="range" ${a} data-u="${opt[3]}" min="${opt[0]}" max="${opt[1]}" step="${opt[2]}" value="${v}"><em>${N(v)}${opt[3]}</em></label>`;
    if (type === 'check') return `<label class="f"><span>${label}</span><input type="checkbox" class="sw" ${a} ${v ? 'checked' : ''}></label>`;
    return `<label class="f"><span>${label}</span><select ${a}>${Object.entries(opt).map(([kk, vv]) => `<option value="${kk}" ${kk == v ? 'selected' : ''}>${vv}</option>`).join('')}</select></label>`;
  };

  function gallery(w) {
    return `<div class="lays">${Object.entries(WR.LAYOUTS[w.type]).map(([key, l]) => {
      const [W, H] = l.size, k = Math.min(1, 112 / W, 76 / H);
      return `<button class="lay ${w.layout === key ? 'on' : ''}" data-lay="${key}" data-wid="${w.id}">
        <span class="pvbox" style="width:${Math.round(W * k)}px;height:${Math.round(H * k)}px"><span class="pvin" data-wid="${w.id}" data-lay="${key}" style="width:${W}px;height:${H}px;transform:scale(${k})"></span></span>
        <small>${l.name}</small></button>`;
    }).join('')}</div>`;
  }
  function fillPreviews(id) {
    document.querySelectorAll('.pvin' + (id ? `[data-wid="${id}"]` : '')).forEach((el) => {
      const w = S.widgets.find((x) => x.id === el.dataset.wid); if (!w) return;
      el.innerHTML = '<div class="wcard"><div class="wbg"></div><div class="wc"></div></div>';
      WR.paint(el.firstChild, { ...w, layout: el.dataset.lay }, S);
    });
  }
  let pvT;

  function wcard(w) {
    const st = w.style;
    let body = '';
    if (w.enabled) {
      body = `<h4>طرح ویجت</h4>${gallery(w)}<div class="presets">${Object.keys(PRESETS).map((p) => `<button class="btn" data-preset="${p}" data-wid="${w.id}">${p}</button>`).join('')}</div>
        ${row(w, 's', 'textColor', 'color', 'رنگ نوشته')}
        ${row(w, 's', 'accent', 'color', 'رنگ تأکید')}
        ${row(w, 's', 'decor', 'select', 'خط تزئینی', { none: 'بدون خط', side: 'خط کنار', top: 'خط بالا', bottom: 'خط پایین', frame: 'کادر دور' })}
        ${row(w, 's', 'bgMode', 'select', 'پس‌زمینه', { solid: 'تک‌رنگ', gradient: 'گرادیان', image: 'تصویر' })}
        ${st.bgMode !== 'image' ? row(w, 's', 'bg1', 'color', 'رنگ پس‌زمینه') : ''}
        ${st.bgMode === 'gradient' ? row(w, 's', 'bg2', 'color', 'رنگ دوم گرادیان') : ''}
        ${st.bgMode === 'image' ? `<div class="f"><span>تصویر</span><button class="btn" data-pick="${w.id}">انتخاب تصویر</button>${st.image ? `<button class="btn" data-clear="${w.id}">حذف</button>` : ''}</div>` : ''}
        ${row(w, 's', 'opacity', 'range', 'شفافیت پس‌زمینه', [0, 100, 1, '٪'])}
        ${row(w, 's', 'radius', 'range', 'گردی گوشه‌ها', [0, 44, 1, 'px'])}
        ${row(w, 's', 'scale', 'range', 'اندازه‌ی نوشته', [70, 160, 5, '٪'])}
        ${row(w, 'w', 'w', 'range', 'عرض', [120, 640, 10, 'px'])}
        ${row(w, 'w', 'h', 'range', 'ارتفاع', [56, 520, 2, 'px'])}
        ${row(w, 'w', 'onTop', 'check', 'همیشه روی پنجره‌های دیگر')}
        ${row(w, 'w', 'locked', 'check', 'قفل موقعیت')}`;
    }
    return `<div class="card"><div class="whead"><span>${TYPES[w.type]}</span>
      <input type="checkbox" class="sw" data-wid="${w.id}" data-sc="w" data-k="enabled" ${w.enabled ? 'checked' : ''}></div>${body}</div>`;
  }

  function renderSettings() {
    const g = (k, label, desc) => `<label class="row"><span><b>${label}</b>${desc ? `<small>${desc}</small>` : ''}</span><input type="checkbox" class="sw" data-g="${k}" ${S[k] ? 'checked' : ''}></label>`;
    $('#settings-body').innerHTML = `
      <div class="card">
        ${g('autoStart', 'اجرای خودکار با روشن شدن ویندوز', 'برنامه بی‌صدا شروع می‌شود تا ویجت‌ها همیشه روی دسکتاپ باشند (در نسخه‌ی نصب‌شده)')}
        ${g('runInBackground', 'ماندن در سینی سیستم', 'با بستن پنجره، برنامه و ویجت‌ها بسته نمی‌شوند')}
        ${g('showGregorian', 'نمایش تاریخ میلادی')}
        ${g('showHijri', 'نمایش تاریخ قمری')}
        <label class="row"><span><b>نوع ارقام</b></span><select data-g="digits"><option value="fa" ${S.digits === 'fa' ? 'selected' : ''}>فارسی ۱۲۳</option><option value="en" ${S.digits === 'en' ? 'selected' : ''}>انگلیسی 123</option></select></label>
        <label class="row"><span><b>تنظیم روز قمری</b><small>اگر با رؤیت هلال در ایران یک روز اختلاف دارد، اینجا اصلاح کنید</small></span>
          <select data-g="hijriOffset">${[-2, -1, 0, 1, 2].map((v) => `<option value="${v}" ${S.hijriOffset === v ? 'selected' : ''}>${v > 0 ? '+' : ''}${N(v)} روز</option>`).join('')}</select></label>
      </div>
      <h2>ویجت‌های دسکتاپ</h2>
      <p style="color:var(--mute);margin:0 0 12px">هر ویجت را روشن کنید و ظاهرش را بسازید. روی دسکتاپ با ماوس جابه‌جایش کنید و برای قفل یا مخفی کردن، راست‌کلیک بزنید.</p>
      <div class="wgrid">${S.widgets.map(wcard).join('')}</div>`;
    fillPreviews();
  }

  const sb = $('#settings-body');
  sb.addEventListener('input', (e) => {
    const t = e.target;
    if (t.dataset.g) {
      const k = t.dataset.g;
      S[k] = t.type === 'checkbox' ? t.checked : k === 'hijriOffset' ? +t.value : t.value;
      Cal.digits = S.digits; save(); renderCal(); renderDetail(); renderSide();
      if (k === 'digits' || k === 'hijriOffset') renderSettings();
      return;
    }
    if (!t.dataset.k) return;
    const w = S.widgets.find((x) => x.id === t.dataset.wid), o = t.dataset.sc === 's' ? w.style : w;
    o[t.dataset.k] = t.type === 'checkbox' ? t.checked : t.type === 'range' ? +t.value : t.value;
    if (t.type === 'range') t.nextElementSibling.textContent = N(t.value) + t.dataset.u;
    save();
    clearTimeout(pvT); pvT = setTimeout(() => fillPreviews(w.id), 40);
    if (t.tagName === 'SELECT' || t.dataset.k === 'enabled') renderSettings();
  });
  sb.addEventListener('click', async (e) => {
    const b = e.target.closest('button'); if (!b) return;
    if (b.dataset.lay) { const w = S.widgets.find((x) => x.id === b.dataset.wid); w.layout = b.dataset.lay; [w.w, w.h] = WR.LAYOUTS[w.type][w.layout].size; save(); renderSettings(); return; }
    if (b.dataset.preset) { Object.assign(S.widgets.find((x) => x.id === b.dataset.wid).style, PRESETS[b.dataset.preset]); save(); renderSettings(); }
    if (b.dataset.pick) { const p = await api.pickImage(); if (p) { S.widgets.find((x) => x.id === b.dataset.pick).style.image = p; save(); renderSettings(); } }
    if (b.dataset.clear) { S.widgets.find((x) => x.id === b.dataset.clear).style.image = ''; save(); renderSettings(); }
  });

  /* ---------- navigation & events ---------- */
  function show(v) {
    document.querySelectorAll('.view').forEach((s) => s.classList.toggle('active', s.id === 'view-' + v));
    document.querySelectorAll('#nav button').forEach((b) => b.classList.toggle('active', b.dataset.view === v));
  }
  $('#nav').onclick = (e) => { const b = e.target.closest('button'); if (b) show(b.dataset.view); };
  $('#grid').onclick = (e) => {
    const c = e.target.closest('.cell'); if (!c || !c.dataset.d) return;
    sel = Cal.fromJ(view.y, view.m, +c.dataset.d); renderCal(); renderDetail();
  };
  const go = (dm) => { let { y, m } = view; m += dm; while (m < 1) { m += 12; y--; } while (m > 12) { m -= 12; y++; } view = { y, m }; renderCal(dm > 0 ? 'to-next' : 'to-prev'); };
  $('#pm').onclick = () => go(-1); $('#nm').onclick = () => go(1);
  $('#py').onclick = () => go(-12); $('#ny').onclick = () => go(12);
  $('#tod').onclick = () => { const j = Cal.toJ(todayD); view = { y: j.y, m: j.m }; sel = todayD; renderCal(); renderDetail(); };
  document.querySelectorAll('a[data-url]').forEach((a) => a.onclick = () => api.openExternal(a.dataset.url));

  const renderAll = () => { renderSide(); renderCal(); renderDetail(); renderSettings(); renderRem(); };

  document.addEventListener('click', async (e) => {
    const t = e.target;
    const del = t.closest('[data-rdel]');
    if (del) { R = await api.remDelete(del.dataset.rdel); afterRem(); return; }
    if (t.closest('#addrem')) { openForm(); return; }
    if (t.closest('#rf-cancel') || t.closest('#rf-x')) { closeForm(); return; }
    if (rm === t) { closeForm(); return; }
    const ph = t.closest('[data-ph]'); if (ph) { draft.h = +ph.dataset.ph; fixDraft(); tmode = 'm'; renderPicker(); return; }
    const pm = t.closest('[data-pm]'); if (pm) { draft.m = +pm.dataset.pm; renderPicker(); return; }
    const tm = t.closest('[data-tmode]'); if (tm) { tmode = tm.dataset.tmode; renderPicker(); return; }
    const pr = t.closest('[data-pre]'); if (pr) { const [h, m] = pr.dataset.pre.split(':').map(Number); draft.h = h; draft.m = m; renderPicker(); return; }
    const st = t.closest('[data-step]'); if (st) {
      const k = st.dataset.step[0], dlt = +st.dataset.step.slice(1);
      if (k === 'h') { draft.h = (draft.h + dlt + 24) % 24; tmode = 'h'; } else { draft.m = (draft.m + dlt + 60) % 60; tmode = 'm'; }
      renderPicker(); return;
    }
    const rp = t.closest('[data-rep]'); if (rp) { draft.repeat = rp.dataset.rep; rm.querySelectorAll('[data-rep]').forEach((b) => b.classList.toggle('on', b === rp)); return; }
    if (t.closest('#rf-save')) { submitRem(); return; }
    if (t.closest('#rem-clear')) { R = await api.remClearPast(); afterRem(); return; }
    if (t.closest('#rem-test')) { api.remTest(); return; }
    if (t.closest('#rem-new')) { const j = Cal.toJ(todayD); view = { y: j.y, m: j.m }; sel = todayD; show('calendar'); renderCal(); openForm(); return; }
    const row = t.closest('.rem[data-date]');
    if (row && !t.closest('[data-rdone]')) { sel = fromIso(row.dataset.date); const j = Cal.toJ(sel); view = { y: j.y, m: j.m }; show('calendar'); renderCal(); renderDetail(); }
  });
  document.addEventListener('change', async (e) => {
    const t = e.target;
    if (t.dataset.rdone) { R = await api.remUpdate(t.dataset.rdone, { done: t.checked }); afterRem(); }
  });
  document.addEventListener('input', (e) => { if (e.target.id === 'rf-title') draft.title = e.target.value; });
  document.addEventListener('keydown', (e) => { if (e.key === 'Enter' && e.target.id === 'rf-title') submitRem(); if (e.key === 'Escape' && !rm.hidden) closeForm(); });
  api.onReminders((l) => { R = l; afterRem(); });
  api.onOpenDate((d) => { sel = fromIso(d); const j = Cal.toJ(sel); view = { y: j.y, m: j.m }; show('calendar'); renderCal(); renderDetail(); });
  api.onSettings((s) => { S = s; Cal.digits = s.digits; renderAll(); });
  const dayCheck = () => { const t = Cal.today(); if (+t !== +todayD) { todayD = t; renderAll(); } };
  setInterval(() => { if (!document.hidden) dayCheck(); }, 30000);
  document.addEventListener('visibilitychange', () => { if (!document.hidden) dayCheck(); });
  const fb = $('#fb');
  function closeFb(ans) { fb.hidden = true; api.feedbackAnswer(ans); }
  function openFb() {
    fb.querySelector('.links').innerHTML = document.querySelector('.about .links').innerHTML;
    fb.querySelectorAll('a[data-url]').forEach((a) => { a.onclick = () => { api.openExternal(a.dataset.url); closeFb('shared'); }; });
    fb.hidden = false; $('#fb-later').focus();
  }
  $('#fb-later').onclick = () => closeFb('later');
  $('#fb-x').onclick = () => closeFb('later');
  $('#fb-never').onclick = () => closeFb('never');
  fb.addEventListener('click', (e) => { if (e.target === fb) closeFb('later'); });
  document.addEventListener('keydown', (e) => { if (e.key === 'Escape' && !fb.hidden) closeFb('later'); });
  setTimeout(async () => { if (await api.feedbackShould()) openFb(); }, 4000);

  renderAll();
  setTimeout(() => document.body.classList.remove('boot'), 1200);
  api.rendererReady();
})();
