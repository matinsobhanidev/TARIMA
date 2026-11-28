// منطق خالص یادآورها (بدون وابستگی به الکترون تا قابل آزمایش باشد)
const DAY = 864e5;
const RX = { date: /^\d{4}-\d{2}-\d{2}$/, time: /^([01]\d|2[0-3]):[0-5]\d$/ };
let counter = 0;
const newId = () => Date.now().toString(36) + (counter++).toString(36) + Math.random().toString(36).slice(2, 6);

const addDays = (d, n) => new Date(Date.parse(d + 'T00:00:00Z') + n * DAY).toISOString().slice(0, 10);

const TEH = new Intl.DateTimeFormat('en-CA', {
  timeZone: 'Asia/Tehran', year: 'numeric', month: '2-digit', day: '2-digit', hour: '2-digit', minute: '2-digit', hourCycle: 'h23',
});
function nowTehran(date = new Date()) {
  const p = {};
  for (const x of TEH.formatToParts(date)) p[x.type] = x.value;
  return { date: `${p.year}-${p.month}-${p.day}`, time: `${p.hour}:${p.minute}` };
}

function clean(r) {
  if (!r || typeof r.title !== 'string' || typeof r.date !== 'string' || typeof r.time !== 'string') return null;
  const title = r.title.trim().slice(0, 200);
  if (!title || !RX.date.test(r.date) || !RX.time.test(r.time)) return null;
  const t = Date.parse(r.date + 'T00:00:00Z');
  if (Number.isNaN(t) || new Date(t).toISOString().slice(0, 10) !== r.date) return null;
  return {
    id: typeof r.id === 'string' && r.id ? r.id.slice(0, 40) : newId(),
    title, date: r.date, time: r.time,
    repeat: ['none', 'daily', 'weekly'].includes(r.repeat) ? r.repeat : 'none',
    done: !!r.done, fired: !!r.fired,
  };
}

const isDue = (r, n) => !r.done && !r.fired && (r.date < n.date || (r.date === n.date && r.time <= n.time));
const isPast = (r) => r.done || (r.fired && r.repeat === 'none');
function advance(r, n) {
  const step = r.repeat === 'daily' ? 1 : 7;
  let d = r.date, guard = 0;
  do { d = addDays(d, step); guard++; } while ((d < n.date || (d === n.date && r.time <= n.time)) && guard < 5000);
  return { ...r, date: d };
}

module.exports = { clean, isDue, isPast, advance, nowTehran, addDays, newId };
