import {
  getTodaysClasses,
  getDueTasks,
  buildMorningBrief,
  getExamCountdownDays,
  getTopicProgress,
  formatCountdownSeconds,
} from './core.js';

const STORAGE_KEY = 'strux_state_v1';
const DAY_LABELS = ['อา', 'จ', 'อ', 'พ', 'พฤ', 'ศ', 'ส'];

function makeDefaultState() {
  const now = new Date();
  const todayDay = now.getDay();
  const isoToday = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}-${String(now.getDate()).padStart(2, '0')}`;
  const addDaysIso = (days) => {
    const d = new Date(now.getTime() + days * 86400000);
    return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
  };

  return {
    morningTime: '07:30',
    lastNotifiedDate: '',
    studyMinutes: { 'CE301 Structural Analysis': 75, 'CE312 Fluid Mechanics': 50 },
    classes: [
      { id: 'c1', day: todayDay, start: '09:30', end: '12:30', code: 'CE301', title: 'Structural Analysis', room: 'ENGR-304' },
      { id: 'c2', day: todayDay, start: '13:30', end: '16:30', code: 'CE321', title: 'Soil Mechanics Lab', room: 'GEO-LAB 1' },
      { id: 'c3', day: (todayDay + 1) % 7, start: '09:00', end: '12:00', code: 'CE312', title: 'Fluid Mechanics', room: 'ENGR-202' },
    ],
    tasks: [
      { id: 't1', title: 'ส่ง Lab ปฐพี #3 (Consolidation)', subject: 'CE321', due: `${isoToday}T16:30`, done: false },
      { id: 't2', title: 'การบ้าน Moment Distribution ข้อ 1-4', subject: 'CE301', due: `${addDaysIso(1)}T23:59`, done: false },
    ],
    exams: [
      {
        id: 'e1',
        code: 'CE301',
        title: 'Structural Analysis Midterm',
        date: addDaysIso(10),
        topics: [
          { text: 'Determinate Trusses & Beams', done: true },
          { text: 'Moment Distribution Method', done: false },
          { text: 'Influence Lines', done: false },
        ],
      },
      {
        id: 'e2',
        code: 'CE312',
        title: 'Fluid Mechanics Quiz 2',
        date: addDaysIso(5),
        topics: [
          { text: 'Buckingham Pi Theorem (8 Steps)', done: true },
          { text: 'Pipe Flow & Darcy-Weisbach', done: false },
        ],
      },
    ],
  };
}

let state = loadState();
let activeTab = 'today';
let selectedDay = new Date().getDay();
let timerSeconds = 25 * 60;
let timerPresetMinutes = 25;
let timerInterval = null;
let selectedFocusSubject = state.exams[0]
  ? `${state.exams[0].code} ${state.exams[0].title}`
  : 'General Study';

function loadState() {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    return raw ? JSON.parse(raw) : makeDefaultState();
  } catch {
    return makeDefaultState();
  }
}

function saveState() {
  localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
}

function showToast(title, body) {
  const toast = document.getElementById('morningToast');
  toast.innerHTML = `<div style="font-weight:700; color:#FBBF24; font-size:13px; margin-bottom:4px;">⚡ ${escapeHtml(title)}</div><div style="font-size:13px; color:#E5E7EB; line-height:1.45;">${escapeHtml(body)}</div>`;
  toast.classList.add('show');
  setTimeout(() => toast.classList.remove('show'), 6500);
}

function triggerMorningBrief(manual = false) {
  const now = new Date();
  const brief = buildMorningBrief(state, now);
  showToast(brief.notificationTitle, brief.notificationBody);

  if ('Notification' in window && Notification.permission === 'granted') {
    new Notification(brief.notificationTitle, { body: brief.notificationBody, icon: './icon.svg' });
  }
  if (!manual) {
    const todayKey = now.toISOString().slice(0, 10);
    state.lastNotifiedDate = todayKey;
    saveState();
  }
}

function checkAutoMorningAlert() {
  const now = new Date();
  const todayKey = now.toISOString().slice(0, 10);
  const [h, m] = (state.morningTime || '07:30').split(':').map(Number);
  const nowMinutes = now.getHours() * 60 + now.getMinutes();
  const targetMinutes = h * 60 + m;
  if (state.lastNotifiedDate !== todayKey && nowMinutes >= targetMinutes) {
    triggerMorningBrief(false);
  }
}

function escapeHtml(str) {
  return String(str || '')
    .replaceAll('&', '&amp;')
    .replaceAll('<', '&lt;')
    .replaceAll('>', '&gt;')
    .replaceAll('"', '&quot;');
}

function render() {
  const main = document.getElementById('mainContent');
  const dueSoon = getDueTasks(state.tasks, new Date(), 48);
  const dot = document.getElementById('alertDot');
  if (dot) dot.style.display = dueSoon.length > 0 ? 'block' : 'none';

  if (activeTab === 'today') main.innerHTML = renderToday();
  if (activeTab === 'schedule') main.innerHTML = renderSchedule();
  if (activeTab === 'exams') main.innerHTML = renderExams();
  if (activeTab === 'focus') main.innerHTML = renderFocus();
  bindDynamicEvents();
}

function renderToday() {
  const now = new Date();
  const brief = buildMorningBrief(state, now);
  const dayName = ['อาทิตย์', 'จันทร์', 'อังคาร', 'พุธ', 'พฤหัสบดี', 'ศุกร์', 'เสาร์'][now.getDay()];

  const classHtml = brief.classes.length
    ? brief.classes
        .map(
          (c) => `
      <div class="item-row">
        <div class="item-left">
          <div class="item-title">${escapeHtml(c.code)} · ${escapeHtml(c.title)}</div>
          <div class="item-meta">
            <span class="mono">${escapeHtml(c.start)}–${escapeHtml(c.end)}</span>
            <span>ห้อง ${escapeHtml(c.room || '-')}</span>
          </div>
        </div>
        <span class="badge badge-steel">CLASS</span>
      </div>`
        )
        .join('')
    : '<div class="empty-note">วันนี้ไม่มีคาบเรียน — ลุยทวนบทเรียนหรือพักผ่อนได้เต็มที่</div>';

  const taskHtml = brief.dueSoon.length
    ? brief.dueSoon
        .map(
          (t) => `
      <div class="item-row">
        <div class="item-left">
          <div class="item-title">${escapeHtml(t.title)}</div>
          <div class="item-meta">
            <span class="mono">${escapeHtml(t.due.replace('T', ' '))}</span>
            <span>${escapeHtml(t.subject || '')}</span>
          </div>
        </div>
        <button class="btn btn-sm btn-primary" data-toggle-task="${t.id}">ส่งแล้ว</button>
      </div>`
        )
        .join('')
    : '<div class="empty-note">ไม่มีงานค้างส่งใน 48 ชั่วโมงนี้</div>';

  const nextExam = state.exams
    .slice()
    .sort((a, b) => getExamCountdownDays(a.date, now) - getExamCountdownDays(b.date, now))[0];
  const examDays = nextExam ? getExamCountdownDays(nextExam.date, now) : null;

  return `
    <section class="card card-hero">
      <div class="section-head">
        <span class="section-title">⚡ Morning Brief · วัน${dayName}</span>
        <span class="badge badge-amber">ALERT ${escapeHtml(state.morningTime)}</span>
      </div>
      <div style="font-size:14px; color:#E5E7EB; line-height:1.5; margin-bottom:10px;">
        วันนี้มีเรียน <strong>${brief.classes.length} วิชา</strong> · งานด่วน 48 ชม. <strong>${brief.dueSoon.length} ชิ้น</strong>
      </div>
      <div class="row-2">
        <button class="btn btn-primary btn-sm" id="btnBriefNow">ดูสรุปแจ้งเตือน</button>
        ${nextExam ? `<div class="badge badge-steel" style="justify-content:center;">${escapeHtml(nextExam.code)} สอบใน D-${examDays}</div>` : ''}
      </div>
    </section>

    <section class="card">
      <div class="section-head">
        <span class="section-title">ตารางเรียนวันนี้</span>
        <span class="mono" style="font-size:12px; color:var(--text-secondary);">${brief.classes.length} คาบ</span>
      </div>
      <div class="list">${classHtml}</div>
    </section>

    <section class="card">
      <div class="section-head">
        <span class="section-title">งาน / Lab ใกล้กำหนดส่ง</span>
        <span class="badge ${brief.dueToday.length ? 'badge-coral' : 'badge-emerald'}">${brief.dueToday.length} TODAY</span>
      </div>
      <div class="list">${taskHtml}</div>
    </section>
  `;
}

function renderSchedule() {
  const today = new Date().getDay();
  const pills = DAY_LABELS.map((lbl, idx) => {
    const cls = ['day-pill'];
    if (idx === selectedDay) cls.push('active');
    if (idx === today) cls.push('today-ring');
    return `<button class="${cls.join(' ')}" data-day="${idx}">${lbl}</button>`;
  }).join('');

  const dayClasses = state.classes
    .filter((c) => Number(c.day) === selectedDay)
    .sort((a, b) => a.start.localeCompare(b.start));

  const listHtml = dayClasses.length
    ? dayClasses
        .map(
          (c) => `
      <div class="item-row">
        <div class="item-left">
          <div class="item-title">${escapeHtml(c.code)} · ${escapeHtml(c.title)}</div>
          <div class="item-meta">
            <span class="mono">${escapeHtml(c.start)}–${escapeHtml(c.end)}</span>
            <span>ห้อง ${escapeHtml(c.room || '-')}</span>
          </div>
        </div>
        <button class="btn btn-sm btn-danger" data-del-class="${c.id}">ลบ</button>
      </div>`
        )
        .join('')
    : '<div class="empty-note">ยังไม่มีวิชาเรียนในวันนี้</div>';

  return `
    <section class="card">
      <div class="section-head">
        <span class="section-title">ตารางเรียนรายสัปดาห์</span>
      </div>
      <div class="day-pills">${pills}</div>
      <div class="list">${listHtml}</div>
    </section>

    <section class="card">
      <div class="section-head"><span class="section-title">+ เพิ่มวิชาเข้าวัน${DAY_LABELS[selectedDay]}</span></div>
      <form id="addClassForm" class="form-grid">
        <div class="row-2">
          <input class="input" name="code" placeholder="รหัสวิชา (เช่น CE301)" required />
          <input class="input" name="room" placeholder="ห้องเรียน (เช่น ENGR-304)" />
        </div>
        <input class="input" name="title" placeholder="ชื่อวิชา" required />
        <div class="row-2">
          <input class="input mono" type="time" name="start" value="09:00" required />
          <input class="input mono" type="time" name="end" value="12:00" required />
        </div>
        <button class="btn btn-primary" type="submit">บันทึกวิชาเรียน</button>
      </form>
    </section>
  `;
}

function renderExams() {
  const now = new Date();
  const examsHtml = state.exams
    .map((ex) => {
      const days = getExamCountdownDays(ex.date, now);
      const prog = getTopicProgress(ex.topics);
      const badgeCls = days <= 5 ? 'badge-coral' : days <= 14 ? 'badge-amber' : 'badge-steel';
      const topicsHtml = ex.topics
        .map(
          (tp, idx) => `
        <label class="check-row ${tp.done ? 'done' : ''}">
          <input type="checkbox" data-exam-topic="${ex.id}:${idx}" ${tp.done ? 'checked' : ''} />
          <span style="font-size:13px;">${escapeHtml(tp.text)}</span>
        </label>`
        )
        .join('');

      return `
      <div class="item-row" style="flex-direction:column; align-items:stretch;">
        <div style="display:flex; justify-content:space-between; align-items:center; gap:8px;">
          <div>
            <div class="item-title">${escapeHtml(ex.code)} · ${escapeHtml(ex.title)}</div>
            <div class="item-meta mono">วันสอบ: ${escapeHtml(ex.date)} · อ่านแล้ว ${prog.done}/${prog.total} (${prog.percent}%)</div>
          </div>
          <span class="badge ${badgeCls}">${days >= 0 ? `D-${days}` : 'PASSED'}</span>
        </div>
        <div class="progress-track"><div class="progress-fill" style="width:${prog.percent}%"></div></div>
        <div class="list" style="margin-top:8px;">${topicsHtml}</div>
      </div>`;
    })
    .join('');

  const tasksHtml = state.tasks
    .slice()
    .sort((a, b) => Number(a.done) - Number(b.done) || new Date(a.due) - new Date(b.due))
    .map(
      (t) => `
      <div class="item-row">
        <label class="check-row ${t.done ? 'done' : ''}" style="flex:1; background:transparent; padding:0;">
          <input type="checkbox" data-toggle-task="${t.id}" ${t.done ? 'checked' : ''} />
          <div>
            <div class="item-title">${escapeHtml(t.title)}</div>
            <div class="item-meta mono">${escapeHtml(t.subject || '')} · ${escapeHtml(t.due.replace('T', ' '))}</div>
          </div>
        </label>
        <button class="btn btn-sm btn-danger" data-del-task="${t.id}">ลบ</button>
      </div>`
    )
    .join('');

  return `
    <section class="card">
      <div class="section-head"><span class="section-title">นับถอยหลังวันสอบ & เช็กลิสต์</span></div>
      <div class="list">${examsHtml || '<div class="empty-note">ยังไม่มีรายการสอบ</div>'}</div>
    </section>

    <section class="card">
      <div class="section-head"><span class="section-title">งานส่ง & Lab ทั้งหมด</span></div>
      <div class="list" style="margin-bottom:12px;">${tasksHtml || '<div class="empty-note">ไม่มีงานค้าง</div>'}</div>
      <form id="addTaskForm" class="form-grid">
        <input class="input" name="title" placeholder="ชื่องาน / Lab ที่ต้องส่ง" required />
        <div class="row-2">
          <input class="input" name="subject" placeholder="วิชา (เช่น CE301)" />
          <input class="input mono" type="datetime-local" name="due" required />
        </div>
        <button class="btn btn-primary" type="submit">+ เพิ่มงานส่ง / Lab</button>
      </form>
    </section>
  `;
}

function renderFocus() {
  const subjects = state.exams.map((e) => `${e.code} ${e.title}`);
  if (!subjects.includes(selectedFocusSubject) && subjects.length) {
    selectedFocusSubject = subjects[0];
  }
  const loggedHtml = Object.entries(state.studyMinutes || {})
    .map(
      ([subj, mins]) => `
      <div class="item-row">
        <span class="item-title" style="font-size:13px;">${escapeHtml(subj)}</span>
        <span class="badge badge-amber">${mins} นาที</span>
      </div>`
    )
    .join('');

  return `
    <section class="card card-hero">
      <div class="section-head">
        <span class="section-title">Focus Timer · จับเวลาอ่าน</span>
        <span class="badge badge-steel">${timerInterval ? 'RUNNING' : 'READY'}</span>
      </div>
      <select class="input" id="focusSubjectSelect">
        ${subjects.map((s) => `<option value="${escapeHtml(s)}" ${s === selectedFocusSubject ? 'selected' : ''}>${escapeHtml(s)}</option>`).join('')}
        <option value="General Study" ${selectedFocusSubject === 'General Study' ? 'selected' : ''}>General Study</option>
      </select>
      <div class="timer-display" id="timerDisplay">${formatCountdownSeconds(timerSeconds)}</div>
      <div class="preset-row">
        <button class="btn btn-sm" data-preset="25">25 นาที</button>
        <button class="btn btn-sm" data-preset="50">50 นาที</button>
        <button class="btn btn-sm" data-preset="15">พัก 15 นาที</button>
      </div>
      <div class="row-2">
        <button class="btn btn-primary" id="btnTimerToggle">${timerInterval ? 'หยุดชั่วคราว' : 'เริ่มจับเวลา'}</button>
        <button class="btn" id="btnTimerReset">รีเซ็ต</button>
      </div>
    </section>

    <section class="card">
      <div class="section-head"><span class="section-title">สะสมเวลาอ่านรายวิชา</span></div>
      <div class="list">${loggedHtml || '<div class="empty-note">เริ่มจับเวลาเพื่อสะสมชั่วโมงอ่าน</div>'}</div>
    </section>
  `;
}

function bindDynamicEvents() {
  document.getElementById('btnBriefNow')?.addEventListener('click', () => triggerMorningBrief(true));

  document.querySelectorAll('[data-day]').forEach((el) =>
    el.addEventListener('click', () => {
      selectedDay = Number(el.dataset.day);
      render();
    })
  );

  document.getElementById('addClassForm')?.addEventListener('submit', (e) => {
    e.preventDefault();
    const fd = new FormData(e.target);
    state.classes.push({
      id: `c_${Date.now()}`,
      day: selectedDay,
      code: fd.get('code').toString().trim(),
      title: fd.get('title').toString().trim(),
      room: fd.get('room').toString().trim(),
      start: fd.get('start').toString(),
      end: fd.get('end').toString(),
    });
    saveState();
    render();
  });

  document.querySelectorAll('[data-del-class]').forEach((el) =>
    el.addEventListener('click', () => {
      state.classes = state.classes.filter((c) => c.id !== el.dataset.delClass);
      saveState();
      render();
    })
  );

  document.querySelectorAll('[data-exam-topic]').forEach((el) =>
    el.addEventListener('change', () => {
      const [examId, idx] = el.dataset.examTopic.split(':');
      const exam = state.exams.find((x) => x.id === examId);
      if (exam && exam.topics[Number(idx)]) {
        exam.topics[Number(idx)].done = el.checked;
        saveState();
        render();
      }
    })
  );

  document.querySelectorAll('[data-toggle-task]').forEach((el) =>
    el.addEventListener('click', () => {
      const t = state.tasks.find((x) => x.id === el.dataset.toggleTask);
      if (t) {
        t.done = !t.done;
        saveState();
        render();
      }
    })
  );

  document.querySelectorAll('[data-del-task]').forEach((el) =>
    el.addEventListener('click', () => {
      state.tasks = state.tasks.filter((t) => t.id !== el.dataset.delTask);
      saveState();
      render();
    })
  );

  document.getElementById('addTaskForm')?.addEventListener('submit', (e) => {
    e.preventDefault();
    const fd = new FormData(e.target);
    state.tasks.push({
      id: `t_${Date.now()}`,
      title: fd.get('title').toString().trim(),
      subject: fd.get('subject').toString().trim(),
      due: fd.get('due').toString(),
      done: false,
    });
    saveState();
    render();
  });

  document.getElementById('focusSubjectSelect')?.addEventListener('change', (e) => {
    selectedFocusSubject = e.target.value;
  });

  document.querySelectorAll('[data-preset]').forEach((el) =>
    el.addEventListener('click', () => {
      clearInterval(timerInterval);
      timerInterval = null;
      timerPresetMinutes = Number(el.dataset.preset);
      timerSeconds = timerPresetMinutes * 60;
      render();
    })
  );

  document.getElementById('btnTimerToggle')?.addEventListener('click', () => {
    if (timerInterval) {
      clearInterval(timerInterval);
      timerInterval = null;
      render();
      return;
    }
    timerInterval = setInterval(() => {
      timerSeconds -= 1;
      const disp = document.getElementById('timerDisplay');
      if (disp) disp.textContent = formatCountdownSeconds(timerSeconds);
      if (timerSeconds <= 0) {
        clearInterval(timerInterval);
        timerInterval = null;
        state.studyMinutes[selectedFocusSubject] =
          (state.studyMinutes[selectedFocusSubject] || 0) + timerPresetMinutes;
        saveState();
        showToast('Focus Complete!', `สะสมเวลาอ่าน ${selectedFocusSubject} +${timerPresetMinutes} นาที`);
        timerSeconds = timerPresetMinutes * 60;
        render();
      }
    }, 1000);
    render();
  });

  document.getElementById('btnTimerReset')?.addEventListener('click', () => {
    clearInterval(timerInterval);
    timerInterval = null;
    timerSeconds = timerPresetMinutes * 60;
    render();
  });
}

// Navigation & Settings
document.querySelectorAll('.nav-btn').forEach((btn) =>
  btn.addEventListener('click', () => {
    document.querySelectorAll('.nav-btn').forEach((b) => b.classList.remove('active'));
    btn.classList.add('active');
    activeTab = btn.dataset.tab;
    render();
  })
);

const settingsDialog = document.getElementById('settingsDialog');
document.getElementById('btnSettings').addEventListener('click', () => {
  document.getElementById('morningTimeInput').value = state.morningTime || '07:30';
  settingsDialog.showModal();
});
document.getElementById('closeSettings').addEventListener('click', () => {
  state.morningTime = document.getElementById('morningTimeInput').value || '07:30';
  saveState();
  settingsDialog.close();
  render();
});
document.getElementById('btnMorningTest').addEventListener('click', () => triggerMorningBrief(true));
document.getElementById('btnEnableNotif').addEventListener('click', async () => {
  if ('Notification' in window) {
    const perm = await Notification.requestPermission();
    showToast('Notification Permission', perm === 'granted' ? 'เปิดแจ้งเตือนสำเร็จ!' : `สถานะ: ${perm}`);
  }
});
document.getElementById('btnExportJson').addEventListener('click', () => {
  const blob = new Blob([JSON.stringify(state, null, 2)], { type: 'application/json' });
  const a = document.createElement('a');
  a.href = URL.createObjectURL(blob);
  a.download = 'strux-backup.json';
  a.click();
});
document.getElementById('btnResetDemo').addEventListener('click', () => {
  state = makeDefaultState();
  saveState();
  settingsDialog.close();
  render();
  showToast('STRUX', 'โหลดข้อมูลตัวอย่างเรียบร้อย');
});
document.getElementById('btnClearAll').addEventListener('click', () => {
  state = {
    morningTime: state.morningTime || '07:30',
    lastNotifiedDate: '',
    studyMinutes: {},
    classes: [],
    tasks: [],
    exams: [],
  };
  saveState();
  settingsDialog.close();
  render();
  showToast('STRUX', 'ล้างข้อมูลทั้งหมดเรียบร้อย พร้อมใส่ตารางของคุณเอง');
});

if ('serviceWorker' in navigator) {
  navigator.serviceWorker.register('./sw.js').catch(() => {});
}

render();
checkAutoMorningAlert();
