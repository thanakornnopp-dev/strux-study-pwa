import test from 'node:test';
import assert from 'node:assert/strict';
import {
  getTodaysClasses,
  getDueTasks,
  buildMorningBrief,
  getExamCountdownDays,
  getTopicProgress,
  formatCountdownSeconds,
} from '../core.js';

test('getTodaysClasses filters by weekday and sorts chronologically', () => {
  const classes = [
    { id: 'c2', day: 1, start: '13:30', end: '16:30', title: 'Soil Lab' },
    { id: 'c1', day: 1, start: '09:00', end: '12:00', title: 'Structural Analysis' },
    { id: 'c3', day: 2, start: '09:00', end: '12:00', title: 'Fluid Mechanics' },
  ];
  const mon = getTodaysClasses(classes, new Date('2026-12-07T08:00:00')); // Monday = 1
  assert.equal(mon.length, 2);
  assert.deepEqual(mon.map((c) => c.id), ['c1', 'c2']);
});

test('getDueTasks returns unsubmitted tasks due today or within windowHours', () => {
  const now = new Date('2026-12-02T07:30:00');
  const tasks = [
    { id: 't1', title: 'Lab 4 Report', due: '2026-12-02T17:00', done: false },
    { id: 't2', title: 'Done Task', due: '2026-12-02T12:00', done: true },
    { id: 't3', title: 'Tomorrow HW', due: '2026-12-03T23:59', done: false },
    { id: 't4', title: 'Next Week', due: '2026-12-10T12:00', done: false },
  ];
  const due = getDueTasks(tasks, now, 48);
  assert.deepEqual(due.map((t) => t.id), ['t1', 't3']);
});

test('buildMorningBrief summarizes today classes and urgent tasks', () => {
  const now = new Date('2026-12-02T07:30:00'); // Wednesday = 3
  const state = {
    classes: [
      { id: 'c1', day: 3, start: '09:30', end: '12:30', code: 'CE301', title: 'Structural Analysis', room: 'ENGR-304' },
    ],
    tasks: [
      { id: 't1', title: 'ส่ง Lab ปฐพี #3', due: '2026-12-02T16:00', done: false },
    ],
  };
  const brief = buildMorningBrief(state, now);
  assert.equal(brief.classes.length, 1);
  assert.equal(brief.dueToday.length, 1);
  assert.match(brief.notificationBody, /CE301/);
  assert.match(brief.notificationBody, /ส่ง Lab ปฐพี #3/);
});

test('getExamCountdownDays computes whole days remaining accurately', () => {
  const now = new Date('2026-12-02T10:00:00');
  assert.equal(getExamCountdownDays('2026-12-02', now), 0);
  assert.equal(getExamCountdownDays('2026-12-14', now), 12);
  assert.equal(getExamCountdownDays('2026-11-30', now), -2);
});

test('getTopicProgress calculates completed percentage', () => {
  assert.deepEqual(getTopicProgress([]), { done: 0, total: 0, percent: 0 });
  assert.deepEqual(
    getTopicProgress([
      { text: 'A', done: true },
      { text: 'B', done: false },
      { text: 'C', done: true },
    ]),
    { done: 2, total: 3, percent: 67 }
  );
});

test('formatCountdownSeconds formats mm:ss with zero padding', () => {
  assert.equal(formatCountdownSeconds(1500), '25:00');
  assert.equal(formatCountdownSeconds(65), '01:05');
  assert.equal(formatCountdownSeconds(-5), '00:00');
});
