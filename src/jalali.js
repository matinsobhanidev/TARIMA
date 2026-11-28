(function (g) {
  const FA = '۰۱۲۳۴۵۶۷۸۹', DAY = 864e5;
  const C = {
    digits: 'fa', DAY,
    JM: ['فروردین', 'اردیبهشت', 'خرداد', 'تیر', 'مرداد', 'شهریور', 'مهر', 'آبان', 'آذر', 'دی', 'بهمن', 'اسفند'],
    HM: ['محرم', 'صفر', 'ربیع‌الاول', 'ربیع‌الثانی', 'جمادی‌الاول', 'جمادی‌الثانی', 'رجب', 'شعبان', 'رمضان', 'شوال', 'ذی‌القعده', 'ذی‌الحجه'],
    WD: ['شنبه', 'یکشنبه', 'دوشنبه', 'سه‌شنبه', 'چهارشنبه', 'پنج‌شنبه', 'جمعه'],
  };
  C.N = (n) => String(n).replace(/\d/g, (d) => (C.digits === 'fa' ? FA[d] : d));

  const mk = (cal) => new Intl.DateTimeFormat('en-u-ca-' + cal + '-nu-latn', { timeZone: 'UTC', year: 'numeric', month: 'numeric', day: 'numeric' });
  const jf = mk('persian'), hf = mk('islamic-umalqura');
  const ymd = (f, dt) => {
    const o = {};
    for (const p of f.formatToParts(dt)) if (p.type === 'year' || p.type === 'month' || p.type === 'day') o[p.type] = +p.value;
    return { y: o.year, m: o.month, d: o.day };
  };

  const utc = (y, m, d) => new Date(Date.UTC(y, m - 1, d));
  const add = (dt, n) => new Date(dt.getTime() + n * DAY);
  C.utc = utc; C.add = add;
  C.toJ = (dt) => ymd(jf, dt);
  C.toH = (dt, off = 0) => ymd(hf, add(dt, off));
  C.wdi = (dt) => (dt.getUTCDay() + 1) % 7;          // شنبه = 0
  C.isFri = (dt) => dt.getUTCDay() === 5;

  const ys = {};
  C.yearStart = (jy) => {
    if (ys[jy]) return ys[jy];
    for (let d = 19; d <= 23; d++) {
      const dt = utc(jy + 621, 3, d), j = C.toJ(dt);
      if (j.m === 1 && j.d === 1) return (ys[jy] = dt);
    }
    throw new Error('Jalali year out of range: ' + jy);
  };
  C.yearLen = (jy) => Math.round((C.yearStart(jy + 1) - C.yearStart(jy)) / DAY);
  C.monthLen = (jy, jm) => (jm <= 6 ? 31 : jm <= 11 ? 30 : C.yearLen(jy) === 366 ? 30 : 29);
  C.fromJ = (jy, jm, jd) => add(C.yearStart(jy), (jm <= 6 ? (jm - 1) * 31 : 186 + (jm - 7) * 30) + jd - 1);

  const todayF = new Intl.DateTimeFormat('en-CA', { timeZone: 'Asia/Tehran', year: 'numeric', month: '2-digit', day: '2-digit' });
  C.today = () => {
    const p = todayF.format(new Date()).split('-').map(Number);
    return utc(p[0], p[1], p[2]);
  };
  C.gFull = (dt) => dt.toLocaleDateString('en-US', { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric', timeZone: 'UTC' });

  // [ماه شمسی, روز, عنوان, تعطیل؟]
  const JE = [
    [1, 1, 'عید نوروز', 1], [1, 2, 'عید نوروز', 1], [1, 3, 'عید نوروز', 1], [1, 4, 'عید نوروز', 1],
    [1, 12, 'روز جمهوری اسلامی', 1], [1, 13, 'سیزده‌به‌در', 1], [1, 25, 'بزرگداشت عطار نیشابوری'],
    [2, 1, 'بزرگداشت سعدی'], [2, 12, 'روز معلم'], [2, 25, 'بزرگداشت فردوسی'], [2, 28, 'بزرگداشت خیام'],
    [3, 14, 'رحلت امام خمینی', 1], [3, 15, 'قیام ۱۵ خرداد', 1],
    [6, 1, 'بزرگداشت ابوعلی سینا (روز پزشک)'], [7, 8, 'روز آتش‌نشانی'], [7, 20, 'بزرگداشت حافظ'],
    [8, 13, 'روز دانش‌آموز'], [9, 16, 'روز دانشجو'], [9, 30, 'شب یلدا'],
    [11, 22, 'پیروزی انقلاب اسلامی', 1], [12, 5, 'بزرگداشت خواجه نصیرالدین طوسی'], [12, 29, 'ملی شدن صنعت نفت', 1],
  ];
  // [ماه قمری, روز (۰ = آخرین روز ماه), عنوان, تعطیل؟]
  const HE = [
    [1, 1, 'آغاز سال قمری'], [1, 9, 'تاسوعای حسینی', 1], [1, 10, 'عاشورای حسینی', 1], [2, 20, 'اربعین حسینی'],
    [2, 28, 'رحلت پیامبر اکرم و شهادت امام حسن مجتبی', 1], [2, 0, 'شهادت امام رضا', 1],
    [3, 8, 'شهادت امام حسن عسکری', 1], [3, 17, 'میلاد پیامبر اکرم و امام صادق', 1],
    [6, 3, 'شهادت حضرت فاطمه زهرا', 1], [6, 20, 'روز مادر (ولادت حضرت فاطمه)'],
    [7, 13, 'ولادت امام علی و روز پدر', 1], [7, 27, 'مبعث پیامبر اکرم', 1],
    [8, 15, 'نیمه شعبان (ولادت امام زمان)', 1], [9, 1, 'آغاز ماه رمضان'], [9, 21, 'شهادت امام علی', 1],
    [10, 1, 'عید سعید فطر', 1], [10, 2, 'تعطیلی روز بعد از عید فطر', 1], [10, 25, 'شهادت امام صادق', 1],
    [12, 10, 'عید سعید قربان', 1], [12, 18, 'عید سعید غدیر خم', 1],
  ];

  C.events = (dt, off = 0) => {
    const j = C.toJ(dt), h = C.toH(dt, off), out = [];
    for (const [m, d, t, hol] of JE) if (m === j.m && d === j.d) out.push({ title: t, hol: !!hol });
    const last = h.m === 2 && h.d >= 29 && C.toH(dt, off + 1).d === 1;
    for (const [m, d, t, hol] of HE) if (m === h.m && (d === h.d || (d === 0 && last))) out.push({ title: t, hol: !!hol });
    return out.sort((a, b) => b.hol - a.hol);
  };
  C.isHol = (dt, ev) => C.isFri(dt) || ev.some((e) => e.hol);

  C.upcoming = (start, count, off = 0) => {
    const out = [];
    for (let i = 0; i < 500 && out.length < count; i++) {
      const dt = add(start, i), ev = C.events(dt, off);
      if (!ev.length) continue;
      const prev = out[out.length - 1];
      if (prev && prev.ev[0].title === ev[0].title && i - prev.days <= 2) continue;
      out.push({ dt, ev, days: i });
    }
    return out;
  };

  C.rel = (n) => {
    if (n === 0) return 'امروز';
    if (n === 1) return 'فردا';
    if (n === -1) return 'دیروز';
    const a = Math.abs(n), N = C.N;
    let s = N(a) + ' روز';
    if (a >= 7) { const w = Math.floor(a / 7), r = a % 7; s += ` (${N(w)} هفته${r ? ' و ' + N(r) + ' روز' : ''})`; }
    if (a >= 60) s += ` ≈ ${N(Math.round(a / 30.44))} ماه`;
    return n > 0 ? s + ' دیگر' : s + ' پیش';
  };
  C.relShort = (n) => (n === 0 ? 'امروز' : n === 1 ? 'فردا' : C.N(n) + ' روز دیگر');

  g.Cal = C;
})(typeof window !== 'undefined' ? window : globalThis);
