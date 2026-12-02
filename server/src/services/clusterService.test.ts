import { test } from 'node:test';
import assert from 'node:assert/strict';
import { computeClusters } from './clusterService.js';

const sections = [
  { name: 'Intro', startBar: 1, endBar: 8 },
  { name: 'Verse 1', startBar: 9, endBar: 24 },
  { name: 'Chorus', startBar: 25, endBar: 40 },
  { name: 'Verse 2', startBar: 41, endBar: 56 },
  { name: 'Bridge', startBar: 57, endBar: 64 },
  { name: 'Final chorus', startBar: 65, endBar: 80 },
];

const t = (userId: string, ...bars: number[]) => bars.map((bar) => ({ userId, bar }));

test('matches the prototype trouble spots for the demo data', () => {
  const traces = [
    ...t('maya', 45, 56, 58, 61),
    ...t('jordan', 43, 47, 55, 58, 62),
    ...t('sam', 35, 56, 59, 63),
    ...t('priya', 33, 57, 60, 63),
  ];
  const c = computeClusters(traces, 80, sections);
  assert.equal(c[0].name, 'Verse 2 into Bridge');
  assert.deepEqual([c[0].startBar, c[0].endBar, c[0].memberCount], [55, 64, 4]);
  assert.equal(c[0].kind, 'transition');
  assert.equal(c[1].name, 'Verse 2');
  assert.deepEqual([c[1].startBar, c[1].endBar, c[1].memberCount], [43, 48, 2]);
  assert.equal(c[2].name, 'Chorus ending');
  assert.deepEqual([c[2].startBar, c[2].endBar, c[2].memberCount], [33, 36, 2]);
});

test('returns nothing for no traces', () => {
  assert.deepEqual(computeClusters([], 80, sections), []);
});

test('drops single-member spots when minMembers is 2', () => {
  const traces = [...t('maya', 2, 3), ...t('maya', 56), ...t('jordan', 57)];
  const c = computeClusters(traces, 80, sections, 5, 2);
  assert.equal(c.length, 1);
  assert.deepEqual([c[0].startBar, c[0].memberCount], [56, 2]);
});
