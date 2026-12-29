// 一键复制今日岗位排班: build the group text for one roster day from the
// weekly roster data (cloud-first via rosterstore, bundled fallback).
// Door defaults follow the roster rules: no 机动 -> 控台（收）/视频（装收）/
// 激光3（装收）/激光观察员行末装大门板; each 机动 strips one default in
// order 控台 -> 视频 -> 激光3. 空着 (untaught positions) are never named
// and never counted as 机动.
import { PEOPLE, buildText } from './schedule.mjs';

const NORM = { 'X激光': '激光X' };

function labelOf(dateKey) {
  const [y, m, d] = dateKey.split('-').map(Number);
  const wd = ['星期日', '星期一', '星期二', '星期三', '星期四', '星期五', '星期六'][new Date(Date.UTC(y, m - 1, d)).getUTCDay()];
  return `${y}年${m}月${d}日 ${wd}`;
}

function buildDayText(roster, dateKey) {
  if (!roster || !Array.isArray(roster.week) || !roster.week.includes(dateKey)) {
    return { ok: false, reason: 'out-of-week' };
  }
  const assign = {};
  const mobile = [];
  const training = [];
  for (const person of PEOPLE) {
    const days = (roster.people && roster.people[person]) || [];
    const day = days.find(d => d.date === dateKey);
    if (!day) continue;
    const pos = String(day.pos || '');
    if (pos === '机动') { mobile.push(person); continue; }
    if (pos.includes('控台培训')) { training.push(person); continue; }
    for (const part of pos.split('+')) {
      const p = NORM[part] || part;
      if (['控台', '视频', '观察A', '观察B', '激光X', '激光3', '激光2', '自动化', '台仓1', '台仓2', '特效'].includes(p)) {
        // A person with a merged position (e.g. 激光3+特效) fills each slot;
        // buildText takes one pos per person, so collect extras separately.
        if (!assign[person]) assign[person] = p;
        else (assign.__extra = assign.__extra || []).push([person, p]);
      }
    }
  }
  const extra = assign.__extra || [];
  delete assign.__extra;
  const byPos = p => PEOPLE.filter(n => assign[n] === p || extra.some(([n2, p2]) => n2 === n && p2 === p));
  const doors = {};
  const m = mobile.length;
  if (m === 0) for (const n of byPos('控台')) doors[n] = { s: true };
  if (m <= 1) for (const n of byPos('视频')) doors[n] = { z: true, s: true };
  if (m <= 2) for (const n of byPos('激光3')) doors[n] = { z: true, s: true };
  let text = buildText(labelOf(dateKey), assign, doors);
  // Merged-position extras: insert the name into its second slot line.
  for (const [person, p] of extra) {
    const slot = { '特效': '特效观察', '激光3': '激光3' }[p];
    if (!slot) continue;
    const re = new RegExp('(【' + slot + '】: ?)([^\\n]*)');
    text = text.replace(re, (all, head, rest) => head + (rest ? rest + '、' + person : person));
  }
  text += '  装大门板';
  if (mobile.length) text += '\n机动:' + mobile.join('、') + '  装收大门板';
  if (training.length) text += '\n控台培训: ' + training.join(' ');
  return { ok: true, text, mobile, training };
}

export { buildDayText, labelOf };
