import { test } from 'node:test';
import assert from 'node:assert/strict';
import { parseImport, planImport, importDays } from '../src/importlogic.mjs';

test('parseImport accepts compact tuples', () => {
  const { records, errors } = parseImport('[["2026-12-28","s222","声光塔1 中2 119","灯光 / 声光塔-Aqua Beam / 塔1","不亮"]]');
  assert.deepEqual(errors, []);
  assert.equal(records.length, 1);
  assert.equal(records[0].uid, 's222');
});

test('parseImport rejects bad JSON and bad rows', () => {
  assert.equal(parseImport('nope').errors.length, 1);
  assert.equal(parseImport('{"a":1}').errors.length, 1);
  const { records, errors } = parseImport('[["2026/12/28","s1","n","p","r"],["2026-12-28","s2","n","p",""]]');
  assert.equal(records.length, 0);
  assert.equal(errors.length, 2);
});

test('parseImport flags duplicate day+uid', () => {
  const row = '["2026-12-28","s1","n","p","r"]';
  const { records, errors } = parseImport(`[${row},${row}]`);
  assert.equal(records.length, 1);
  assert.equal(errors.length, 1);
});

test('planImport skips existing day+uid only', () => {
  const records = [
    { day: '2026-12-28', uid: 's1', name: 'a', path: 'p', reason: 'r' },
    { day: '2026-12-28', uid: 's2', name: 'b', path: 'p', reason: 'r' },
    { day: '2026-12-29', uid: 's1', name: 'a', path: 'p', reason: 'r' },
  ];
  const { toWrite, skipped } = planImport(records, { '2026-12-28': [{ uid: 's1' }] });
  assert.equal(skipped.length, 1);
  assert.equal(toWrite.length, 2);
});

test('importDays dedupes and sorts', () => {
  assert.deepEqual(importDays([{ day: '2026-12-29' }, { day: '2026-12-27' }, { day: '2026-12-29' }]),
    ['2026-12-27', '2026-12-29']);
});
