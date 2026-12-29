// 演出场次日历: turn the per-day show list into a compact calendar grid
// (7 columns, Monday first) so the homepage box stays short.
function shortShow(text) {
  const t = String(text || '');
  const times = t.match(/\d{1,2}:\d{2}/g);
  if (!times) return t;
  return (t.includes('NYE') ? 'NYE\n' : '') + times.join('\n');
}

function buildCalendar(shows, todayKey) {
  const list = (shows || []).filter(s => s && s.date).slice().sort((a, b) => a.date < b.date ? -1 : 1);
  if (!list.length) return [];
  const cells = [];
  const first = list[0].date.split('-').map(Number);
  const firstWd = (new Date(Date.UTC(first[0], first[1] - 1, first[2])).getUTCDay() + 6) % 7; // Mon=0
  for (let i = 0; i < firstWd; i++) cells.push({ key: 'blank' + i, blank: true });
  for (const sh of list) {
    const [y, m, d] = sh.date.split('-').map(Number);
    cells.push({
      key: sh.date, blank: false, day: d, month: m,
      showMonth: d === 1 || sh === list[0],
      text: shortShow(sh.text),
      today: sh.date === todayKey,
      past: sh.date < todayKey,
    });
  }
  while (cells.length % 7) cells.push({ key: 'tail' + cells.length, blank: true });
  return cells;
}

export { buildCalendar, shortShow };
