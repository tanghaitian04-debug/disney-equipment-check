// 日报导入 (manager-only bulk fault import): the assistant parses a daily
// fault report into compact tuples [day, uid, name, path, reason] and the
// manager pastes them into 管理编辑. Existing day+uid records are never
// overwritten. Pure logic, unit-tested.
const DAY_RE = /^\d{4}-\d{2}-\d{2}$/;

export function parseImport(text) {
  let data;
  try { data = JSON.parse(String(text || '').trim()); }
  catch { return { records: [], errors: ['不是有效的 JSON'] }; }
  if (!Array.isArray(data)) return { records: [], errors: ['格式不对：应为记录数组'] };
  const records = [];
  const errors = [];
  const seen = new Set();
  data.forEach((row, i) => {
    if (!Array.isArray(row) || row.length !== 5 || row.some(v => typeof v !== 'string' || !v.trim())) {
      errors.push(`第 ${i + 1} 条格式不对`);
      return;
    }
    const [day, uid, name, path, reason] = row.map(v => v.trim());
    if (!DAY_RE.test(day)) { errors.push(`第 ${i + 1} 条日期不对：${day}`); return; }
    const key = day + '__' + uid;
    if (seen.has(key)) { errors.push(`第 ${i + 1} 条重复：${day} ${name}`); return; }
    seen.add(key);
    records.push({ day, uid, name, path, reason });
  });
  return { records, errors };
}

// existingByDay: { 'YYYY-MM-DD': [{uid, ...}, ...] } from the list action.
export function planImport(records, existingByDay) {
  const toWrite = [];
  const skipped = [];
  for (const r of records) {
    const existing = (existingByDay && existingByDay[r.day]) || [];
    if (existing.some(e => e.uid === r.uid)) skipped.push(r);
    else toWrite.push(r);
  }
  return { toWrite, skipped };
}

export function importDays(records) {
  return [...new Set(records.map(r => r.day))].sort();
}
