(function (root) {
  const N = (n) => Cal.N(n);
  const LAYOUTS = {
    date: {
      classic: { name: 'کلاسیک', size: [230, 220] },
      block: { name: 'برگه‌ی تقویم', size: [200, 230] },
      row: { name: 'کنار هم', size: [320, 130] },
      line: { name: 'یک‌خطی', size: [380, 64] },
    },
    clock: {
      classic: { name: 'کلاسیک', size: [260, 130] },
      stack: { name: 'ستونی', size: [160, 220] },
      line: { name: 'یک‌خطی', size: [320, 64] },
    },
    next: {
      classic: { name: 'کلاسیک', size: [260, 190] },
      row: { name: 'افقی', size: [340, 100] },
      line: { name: 'یک‌خطی', size: [380, 64] },
    },
    month: {
      classic: { name: 'ماه کامل', size: [310, 310] },
      week: { name: 'هفته‌ی جاری', size: [440, 120] },
    },
  };
  const SHORT = ['ش', 'ی', 'د', 'س', 'چ', 'پ', 'ج'];
  const gDate = (t) => t.toLocaleDateString('en-US', { day: 'numeric', month: 'long', year: 'numeric', timeZone: 'UTC' });

  function onColor(hex) {
    const m = /^#?([0-9a-f]{6})$/i.exec(hex || '');
    if (!m) return '#0b0f17';
    const v = parseInt(m[1], 16);
    return 0.299 * (v >> 16) + 0.587 * ((v >> 8) & 255) + 0.114 * (v & 255) > 150 ? '#0b0f17' : '#ffffff';
  }
  function info(S, t) {
    const j = Cal.toJ(t), h = Cal.toH(t, S.hijriOffset), ev = Cal.events(t, S.hijriOffset);
    return { j, h, ev, hol: Cal.isHol(t, ev), wd: Cal.WD[Cal.wdi(t)], mo: `${Cal.JM[j.m - 1]} ${N(j.y)}` };
  }
  const subs = (S, t, i) =>
    (S.showGregorian ? `<div class="sub" dir="ltr">${gDate(t)}</div>` : '') +
    (S.showHijri ? `<div class="sub">${N(i.h.d)} ${Cal.HM[i.h.m - 1]} ${N(i.h.y)}</div>` : '');
  const evTag = (i) => (i.ev.length ? `<div class="ev ${i.ev[0].hol ? 'r' : ''}">${i.ev[0].title}</div>` : '');
  const hol = (i) => (i.hol ? 'hol' : '');

  const clockF = new Intl.DateTimeFormat('en-GB', { timeZone: 'Asia/Tehran', hour: '2-digit', minute: '2-digit', second: '2-digit', hourCycle: 'h23' });
  function clockNow() {
    const [hh, mm, ss] = clockF.format(new Date()).split(':');
    return { hh, mm, ss };
  }
  let memo = { key: '', u: null };
  function nextOcc(S, t) {
    const key = +t + '|' + S.hijriOffset;
    if (memo.key !== key) memo = { key, u: Cal.upcoming(t, 1, S.hijriOffset)[0] || null };
    const u = memo.u;
    if (!u) return null;
    const a = u.days, w = Math.floor(a / 7), r = a % 7, j = Cal.toJ(u.dt);
    return { title: u.ev[0].title, a, date: `${N(j.d)} ${Cal.JM[j.m - 1]}`, weeks: a >= 7 ? `${N(w)} هفته${r ? ' و ' + N(r) + ' روز' : ''}` : '' };
  }

  const R = {
    date: {
      classic: (S, t) => { const i = info(S, t); return `<div class="date ${hol(i)}"><div class="wd">${i.wd}</div><div class="big">${N(i.j.d)}</div><div class="mo">${i.mo}</div>${subs(S, t, i)}${evTag(i)}</div>`; },
      block: (S, t) => { const i = info(S, t); return `<div class="d-block ${hol(i)}"><div class="band">${i.mo}</div><div class="bd"><div class="big">${N(i.j.d)}</div><div class="wd">${i.wd}</div>${evTag(i)}</div></div>`; },
      row: (S, t) => { const i = info(S, t); return `<div class="d-row ${hol(i)}"><div class="big">${N(i.j.d)}</div><div class="tx"><div class="wd">${i.wd}</div><div class="mo">${i.mo}</div>${subs(S, t, i)}${evTag(i)}</div></div>`; },
      line: (S, t) => { const i = info(S, t); return `<div class="d-line ${hol(i)}"><span class="wd">${i.wd}</span><b>${N(i.j.d)}</b><span>${i.mo}</span>${i.ev.length ? `<em>${i.ev[0].title}</em>` : ''}</div>`; },
    },
    clock: {
      classic: (S, t) => { const c = clockNow(), i = info(S, t); return `<div class="clock"><div class="time" dir="ltr">${N(c.hh)}<i>:</i>${N(c.mm)}<small>${N(c.ss)}</small></div><div class="d">${i.wd} ${N(i.j.d)} ${i.mo}</div></div>`; },
      stack: (S, t) => { const c = clockNow(), i = info(S, t); return `<div class="k-stack"><div class="hh">${N(c.hh)}</div><div class="mm">${N(c.mm)}</div><div class="sub">${i.wd} ${N(i.j.d)} ${Cal.JM[i.j.m - 1]}</div></div>`; },
      line: (S, t) => { const c = clockNow(), i = info(S, t); return `<div class="k-line"><b dir="ltr">${N(c.hh)}:${N(c.mm)}</b><span>${i.wd} ${N(i.j.d)} ${Cal.JM[i.j.m - 1]}</span></div>`; },
    },
    next: {
      classic: (S, t) => { const x = nextOcc(S, t); if (!x) return '<div class="next"><div class="lbl">مناسبتی پیدا نشد</div></div>';
        return `<div class="next"><div class="lbl">مناسبت بعدی</div><div class="nt">${x.title}</div><div class="cnt">${x.a === 0 ? '<b>امروز</b>' : `<b>${N(x.a)}</b><span>روز مانده</span>`}</div><div class="sub">${x.weeks ? x.weeks + '<br>' : ''}${x.date}</div></div>`; },
      row: (S, t) => { const x = nextOcc(S, t); if (!x) return '<div class="next-row"><div class="tx">مناسبتی پیدا نشد</div></div>';
        return `<div class="next-row"><div class="cnt">${x.a === 0 ? '<b class="td">امروز</b>' : `<b>${N(x.a)}</b><span>روز</span>`}</div><div class="tx"><div class="lbl">مناسبت بعدی</div><div class="nt">${x.title}</div><div class="sub">${x.weeks ? x.weeks + '، ' : ''}${x.date}</div></div></div>`; },
      line: (S, t) => { const x = nextOcc(S, t); if (!x) return '<div class="next-line"><b>مناسبتی پیدا نشد</b></div>';
        return `<div class="next-line"><b>${x.title}</b><span>${x.a === 0 ? 'امروز' : N(x.a) + ' روز دیگر'}</span></div>`; },
    },
    month: {
      classic: (S, t) => {
        const tj = Cal.toJ(t), first = Cal.fromJ(tj.y, tj.m, 1), len = Cal.monthLen(tj.y, tj.m);
        let h = SHORT.map((x) => `<div class="h">${x}</div>`).join('') + '<div></div>'.repeat(Cal.wdi(first));
        for (let d = 1; d <= len; d++) {
          const dt = Cal.add(first, d - 1), ev = Cal.events(dt, S.hijriOffset);
          h += `<div><div class="c ${Cal.isHol(dt, ev) ? 'hol' : ''} ${d === tj.d ? 'today' : ''} ${ev.length ? 'ev' : ''}">${N(d)}</div></div>`;
        }
        return `<div class="month"><div class="mh">${Cal.JM[tj.m - 1]} ${N(tj.y)}</div><div class="mg">${h}</div></div>`;
      },
      week: (S, t) => {
        const start = Cal.add(t, -Cal.wdi(t)), tj = Cal.toJ(t);
        let h = '';
        for (let k = 0; k < 7; k++) {
          const dt = Cal.add(start, k), ev = Cal.events(dt, S.hijriOffset), j = Cal.toJ(dt);
          h += `<div class="wk ${Cal.isHol(dt, ev) ? 'hol' : ''} ${+dt === +t ? 'today' : ''}"><small>${Cal.WD[k]}</small><b>${N(j.d)}</b>${ev.length ? '<i></i>' : '<i class="o"></i>'}</div>`;
        }
        return `<div class="m-week"><div class="mh">${Cal.JM[tj.m - 1]} ${N(tj.y)}</div><div class="wks">${h}</div></div>`;
      },
    },
  };

  function layoutOf(W) { return LAYOUTS[W.type] && LAYOUTS[W.type][W.layout] ? W.layout : 'classic'; }
  function html(W, S) { return R[W.type][layoutOf(W)](S, Cal.today()); }
  function style(card, W) {
    const st = W.style;
    card.dataset.decor = st.decor || 'none';
    card.style.cssText = `--fg:${st.textColor};--accent:${st.accent};--on:${onColor(st.accent)};--r:${st.radius}px;--s:${st.scale / 100}`;
    const bg = card.querySelector('.wbg');
    bg.style.background = st.bgMode === 'gradient' ? `linear-gradient(135deg,${st.bg1},${st.bg2})`
      : st.bgMode === 'image' && st.image ? `url("${st.image}") center/cover, ${st.bg1}` : st.bg1;
    bg.style.opacity = st.opacity / 100;
  }
  function paint(card, W, S) { style(card, W); card.querySelector('.wc').innerHTML = html(W, S); }

  root.WR = { LAYOUTS, html, style, paint, clock: clockNow };
})(typeof window !== 'undefined' ? window : globalThis);
