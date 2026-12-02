export function getTodaysClasses(classes, now = new Date()) {
  const day = now.getDay(); // 0=Sun, 1=Mon, ... 6=Sat
  return (classes || [])
    .filter((c) => Number(c.day) === day)
    .slice()
    .sort((a, b) => (a.start || '').localeCompare(b.start || ''));
}

export function getDueTasks(tasks, now = new Date(), windowHours = 48) {
  const startOfToday = new Date(now.getFullYear(), now.getMonth(), now.getDate(), 0, 0, 0, 0);
  const cutoff = new Date(now.getTime() + windowHours * 3600 * 1000);
  return (tasks || [])
    .filter((t) => {
      if (t.done || !t.due) return false;
      const d = new Date(t.due);
      if (Number.isNaN(d.getTime())) return false;
      return d >= startOfToday && d <= cutoff;
    })
    .slice()
    .sort((a, b) => new Date(a.due) - new Date(b.due));
}

export function isSameLocalDate(a, b) {
  return (
    a.getFullYear() === b.getFullYear() &&
    a.getMonth() === b.getMonth() &&
    a.getDate() === b.getDate()
  );
}

export function buildMorningBrief(state, now = new Date()) {
  const classes = getTodaysClasses(state.classes, now);
  const dueSoon = getDueTasks(state.tasks, now, 48);
  const dueToday = dueSoon.filter((t) => isSameLocalDate(new Date(t.due), now));

  const classLine =
    classes.length > 0
      ? `เรียนวันนี้ ${classes.length} วิชา: ${classes.map((c) => `${c.start} ${c.code || c.title}`).join(' · ')}`
      : 'วันนี้ไม่มีคาบเรียน';

  const taskLine =
    dueToday.length > 0
      ? `งานส่งวันนี้ ${dueToday.length} ชิ้น: ${dueToday.map((t) => t.title).join(', ')}`
      : dueSoon.length > 0
        ? `งานใกล้ถึงกำหนด (48 ชม.): ${dueSoon.map((t) => t.title).join(', ')}`
        : 'ไม่มีงานด่วนวันนี้';

  return {
    classes,
    dueToday,
    dueSoon,
    notificationTitle: 'STRUX Morning Brief',
    notificationBody: `${classLine} | ${taskLine}`,
  };
}

export function getExamCountdownDays(dateStr, now = new Date()) {
  if (!dateStr) return 0;
  const [y, m, d] = dateStr.split('-').map(Number);
  const examDate = new Date(y, m - 1, d, 0, 0, 0, 0);
  const today = new Date(now.getFullYear(), now.getMonth(), now.getDate(), 0, 0, 0, 0);
  return Math.round((examDate - today) / 86400000);
}

export function getTopicProgress(topics) {
  const list = topics || [];
  const total = list.length;
  if (total === 0) return { done: 0, total: 0, percent: 0 };
  const done = list.filter((t) => Boolean(t.done)).length;
  return { done, total, percent: Math.round((done / total) * 100) };
}

export function formatCountdownSeconds(totalSeconds) {
  const safe = Math.max(0, Math.floor(totalSeconds || 0));
  const mins = String(Math.floor(safe / 60)).padStart(2, '0');
  const secs = String(safe % 60).padStart(2, '0');
  return `${mins}:${secs}`;
}
