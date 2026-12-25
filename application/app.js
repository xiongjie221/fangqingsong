(() => {
  'use strict';

  const KEY = 'fangqingsong.v1';
  const THEMES = [
    { id: 'stretch', name: '伸个懒腰', cue: '放下鼠标，站起来伸个懒腰' },
    { id: 'water', name: '喝口水', cue: '起身接杯水，小口慢慢喝' },
    { id: 'far', name: '看远处', cue: '望向窗外最远的地方，让眼睛歇 20 秒' },
    { id: 'shoulder', name: '转转肩颈', cue: '肩膀慢慢向后画圈，脖子左右轻转' },
    { id: 'eye', name: '闭眼养神', cue: '闭上眼，掌心搓热轻轻敷在眼上' },
    { id: 'walk', name: '走两步', cue: '离开座位走一小圈，看看窗外的松树' },
  ];
  const DEFAULT_SETTINGS = { work: 25, short: 5, long: 15, cycle: 4, notify: true, sound: false, autoBreak: false };

  const el = {};
  ['clock', 'status-dot', 'status-text', 'rhythm', 'pause-note', 'round', 'btn-primary', 'btn-pause',
    'buddy-wrap', 'dial-arc', 'today-work', 'today-rest', 'bars-timer', 'bars-log',
    'coverflow', 'cf-stage', 'cf-prev', 'cf-next', 'cf-name', 'cf-cue', 'cf-dots', 'btn-shuffle',
    'day-label', 'day-prev', 'day-next', 'log-work', 'log-rest', 'log-list', 'log-empty',
    'week-total', 'week-days', 'set-work', 'set-short', 'set-long', 'set-cycle',
    'set-notify', 'set-sound', 'set-auto-break', 'btn-clear', 'btn-test-remind', 'btn-goto-log',
    'overlay-break', 'break-title', 'break-cue', 'break-start', 'break-full', 'break-snooze', 'break-skip', 'break-close',
    'break-img', 'calm-img',
    'overlay-pause', 'pause-mode-duration', 'pause-mode-until', 'pause-body-duration', 'pause-body-until',
    'pause-chips', 'pause-custom', 'pause-until', 'pause-resume-note', 'pause-cancel', 'pause-confirm', 'pause-close',
    'overlay-calm', 'calm-title', 'calm-cue', 'calm-clock', 'calm-done', 'calm-exit',
    'toast', 'storage-warning', 'tab-timer', 'tab-log', 'tab-settings', 'page-timer', 'page-log', 'page-settings',
  ].forEach((id) => { el[id.replace(/-([a-z])/g, (_, c) => c.toUpperCase())] = document.getElementById(id); });

  let settings = { ...DEFAULT_SETTINGS };
  let history = {};
  let logs = {};
  let phase = 'idle';
  let remaining = settings.work * 60000;
  let endsAt = 0;
  let resumeAt = 0;
  let pausedFrom = 'work';
  let breakKind = 'short';
  let testMode = false;
  let logOffset = 0;
  let audioCtx = null;
  let toastTimer = null;
  let pauseMode = 'duration';
  let pauseMinutes = 30;
  let storageOK = true;
  let calmFromTest = false;
  let calmTestRemaining = 0;
  let cfIndex = Math.floor(Math.random() * THEMES.length);
  let cfCards = [];
  let cfDots = [];

  const pad = (n) => String(n).padStart(2, '0');
  const dateKey = (d) => d.getFullYear() + '-' + pad(d.getMonth() + 1) + '-' + pad(d.getDate());
  const todayKey = () => dateKey(new Date());

  function fmtClock(ms) {
    const total = Math.max(0, Math.ceil(ms / 1000));
    return pad(Math.floor(total / 60)) + ':' + pad(total % 60);
  }

  function fmtDur(seconds) {
    if (seconds <= 0) return '0 分钟';
    if (seconds < 60) return '不到 1 分钟';
    const h = Math.floor(seconds / 3600);
    const m = Math.round((seconds % 3600) / 60);
    if (h > 0) return h + ' 小时' + (m > 0 ? ' ' + m + ' 分' : '');
    return m + ' 分钟';
  }

  function fmtTime(ts) {
    const d = new Date(ts);
    return pad(d.getHours()) + ':' + pad(d.getMinutes());
  }

  function theme() {
    return THEMES[cfIndex];
  }

  function rollTheme() {
    let next = cfIndex;
    while (next === cfIndex) next = Math.floor(Math.random() * THEMES.length);
    setCfIndex(next);
  }

  function buildCoverflow() {
    el.cfStage.textContent = '';
    el.cfDots.textContent = '';
    cfCards = [];
    cfDots = [];
    THEMES.forEach((t, index) => {
      const card = document.createElement('div');
      card.className = 'cf-card';
      const img = document.createElement('img');
      img.src = './assets/theme-' + t.id + '.png';
      img.alt = t.name;
      img.draggable = false;
      card.appendChild(img);
      const label = document.createElement('span');
      label.className = 'cf-label';
      label.textContent = t.name;
      card.appendChild(label);
      card.addEventListener('click', () => setCfIndex(index));
      el.cfStage.appendChild(card);
      cfCards.push(card);
      const dot = document.createElement('span');
      dot.className = 'cf-dot';
      el.cfDots.appendChild(dot);
      cfDots.push(dot);
    });
    layoutCoverflow();
  }

  function setCfIndex(index) {
    cfIndex = (index + THEMES.length) % THEMES.length;
    layoutCoverflow();
  }

  function layoutCoverflow() {
    const count = THEMES.length;
    const narrow = el.coverflow.clientWidth < 480;
    const step = narrow ? 74 : 150;
    cfCards.forEach((card, index) => {
      let offset = index - cfIndex;
      if (offset > count / 2) offset -= count;
      if (offset < -count / 2) offset += count;
      const abs = Math.abs(offset);
      const x = offset * step;
      const scale = abs === 0 ? 1 : Math.max(0.62, 0.82 - (abs - 1) * 0.12);
      const rotate = offset === 0 ? 0 : (offset < 0 ? 38 : -38);
      const z = 100 - abs;
      card.style.transform = 'perspective(900px) translateX(' + x + 'px) translateZ(' + (abs === 0 ? 60 : -abs * 90) + 'px) rotateY(' + rotate + 'deg) scale(' + scale + ')';
      card.style.zIndex = String(z);
      card.style.opacity = abs > (narrow ? 1 : 2) ? '0' : String(1 - abs * 0.18);
      card.style.pointerEvents = abs > (narrow ? 1 : 2) ? 'none' : 'auto';
      card.classList.toggle('is-center', abs === 0);
    });
    cfDots.forEach((dot, index) => dot.classList.toggle('is-on', index === cfIndex));
    const t = THEMES[cfIndex];
    el.cfName.textContent = t.name;
    el.cfCue.textContent = t.cue;
  }

  function day(key) {
    if (!history[key]) history[key] = { work: 0, rest: 0, pomodoros: 0 };
    return history[key];
  }

  // ---------- 存储 ----------

  function save() {
    try {
      window.localStorage.setItem(KEY, JSON.stringify({
        settings, history, logs,
        runtime: { phase, remaining, endsAt, resumeAt, pausedFrom, breakKind, savedDate: todayKey() },
      }));
      storageOK = true;
    } catch {
      storageOK = false;
    }
    el.storageWarning.hidden = storageOK;
  }

  function load() {
    let data = null;
    try {
      const raw = window.localStorage.getItem(KEY);
      if (raw) data = JSON.parse(raw);
    } catch {
      storageOK = false;
      el.storageWarning.hidden = false;
      return;
    }
    if (!data || typeof data !== 'object') return;
    if (data.settings && typeof data.settings === 'object') {
      settings = { ...DEFAULT_SETTINGS, ...data.settings };
      settings.work = clampInt(settings.work, 1, 180, 25);
      settings.short = clampInt(settings.short, 1, 60, 5);
      settings.long = clampInt(settings.long, 1, 90, 15);
      settings.cycle = clampInt(settings.cycle, 2, 8, 4);
    }
    if (data.history && typeof data.history === 'object') history = data.history;
    if (data.logs && typeof data.logs === 'object') logs = data.logs;
    remaining = settings.work * 60000;
    const rt = data.runtime;
    if (!rt || rt.savedDate !== todayKey()) return;
    breakKind = rt.breakKind === 'long' ? 'long' : 'short';
    pausedFrom = rt.pausedFrom === 'rest' ? 'rest' : 'work';
    const now = Date.now();
    if (rt.phase === 'working' && Number.isFinite(rt.endsAt)) {
      if (rt.endsAt > now) {
        phase = 'working';
        endsAt = rt.endsAt;
        remaining = endsAt - now;
        openLogIfNeeded('work', now - (settings.work * 60000 - remaining));
      } else {
        closeOpenLog(rt.endsAt);
        credit('work', Math.max(0, Math.round((rt.endsAt - (now - remaining)) / 1000)));
        enterBreakPending(false);
      }
    } else if (rt.phase === 'resting' && Number.isFinite(rt.endsAt)) {
      if (rt.endsAt > now) {
        phase = 'resting';
        endsAt = rt.endsAt;
        remaining = endsAt - now;
        openLogIfNeeded('rest', now - (breakSeconds() * 1000 - remaining));
      } else {
        closeOpenLog(rt.endsAt);
        credit('rest', breakSeconds());
        finishRest(true);
      }
    } else if (rt.phase === 'paused' && Number.isFinite(rt.resumeAt) && Number.isFinite(rt.remaining)) {
      remaining = Math.max(1000, rt.remaining);
      if (rt.resumeAt > now) {
        phase = 'paused';
        resumeAt = rt.resumeAt;
      } else {
        resumeFromPause(true);
      }
    } else if (rt.phase === 'break' ) {
      phase = 'break';
    } else if (rt.phase === 'snoozed' && Number.isFinite(rt.resumeAt)) {
      if (rt.resumeAt > now) {
        phase = 'snoozed';
        resumeAt = rt.resumeAt;
      } else {
        enterBreakPending(false);
      }
    }
  }

  function clampInt(value, min, max, fallback) {
    const n = Math.round(Number(value));
    if (!Number.isFinite(n)) return fallback;
    return Math.min(max, Math.max(min, n));
  }

  // ---------- 记录 ----------

  function credit(kind, seconds) {
    if (seconds <= 0) return;
    const d = day(todayKey());
    d[kind] += seconds;
  }

  function openLogIfNeeded(kind, startTs) {
    const key = todayKey();
    if (!logs[key]) logs[key] = [];
    const list = logs[key];
    const last = list[list.length - 1];
    if (last && last.open && last.kind === kind) return;
    if (last && last.open) last.end = startTs;
    list.push({ kind, start: startTs, end: 0, open: true });
  }

  function closeOpenLog(endTs) {
    const list = logs[todayKey()];
    if (!list) return;
    const last = list[list.length - 1];
    if (last && last.open) {
      last.end = Math.max(last.start, endTs);
      delete last.open;
    }
  }

  function settleWork(now) {
    if (phase !== 'working') return;
    const left = Math.max(0, endsAt - now);
    const used = Math.round((remaining - left) / 1000);
    if (used > 0) credit('work', used);
    closeOpenLog(Math.min(now, endsAt));
    remaining = left;
  }

  function settleRest(now) {
    if (phase !== 'resting') return;
    const left = Math.max(0, endsAt - now);
    const used = Math.round((remaining - left) / 1000);
    if (used > 0) credit('rest', used);
    closeOpenLog(Math.min(now, endsAt));
    remaining = left;
  }

  function breakSeconds() {
    return (breakKind === 'long' ? settings.long : settings.short) * 60;
  }

  // ---------- 状态流转 ----------

  function startWork() {
    const now = Date.now();
    if (phase === 'working') return;
    if (phase === 'idle' || phase === 'break' || phase === 'snoozed') {
      remaining = settings.work * 60000;
    }
    phase = 'working';
    endsAt = now + remaining;
    openLogIfNeeded('work', now);
    requestNotify();
    hideBreak();
    save();
    render();
  }

  function completeWork() {
    const now = Date.now();
    settleWork(now);
    day(todayKey()).pomodoros += 1;
    breakKind = day(todayKey()).pomodoros % settings.cycle === 0 ? 'long' : 'short';
    enterBreakPending(true);
  }

  function enterBreakPending(shouldNotify) {
    phase = 'break';
    remaining = breakSeconds() * 1000;
    if (shouldNotify) {
      ping();
      notify('放青松 · 到点了', theme().name + '：' + theme().cue);
    }
    save();
    render();
    if (settings.autoBreak && shouldNotify) {
      startRest(false);
    } else {
      showBreak(false);
    }
  }

  function startRest(fullscreen) {
    const now = Date.now();
    if (phase !== 'break' && phase !== 'resting') return;
    if (phase === 'break') remaining = breakSeconds() * 1000;
    phase = 'resting';
    endsAt = now + remaining;
    openLogIfNeeded('rest', now);
    hideBreak();
    save();
    render();
    if (fullscreen) openCalm();
  }

  function finishRest(silent) {
    phase = 'idle';
    remaining = settings.work * 60000;
    closeCalm();
    if (!silent) {
      ping();
      notify('放青松 · 休息好了', '精神回来了，开始下一个番茄吧');
      toast('休息好了，松松陪你继续 🌲');
    }
    save();
    render();
  }

  function completeRest() {
    settleRest(Date.now());
    finishRest(false);
  }

  function skipBreak() {
    hideBreak();
    closeCalm();
    if (phase === 'resting') settleRest(Date.now());
    phase = 'idle';
    remaining = settings.work * 60000;
    save();
    render();
  }

  function snooze() {
    hideBreak();
    phase = 'snoozed';
    resumeAt = Date.now() + 5 * 60000;
    remaining = settings.work * 60000;
    toast('好，5 分钟后再提醒你');
    save();
    render();
  }

  function pauseUntil(ts) {
    const now = Date.now();
    if (phase === 'working') { settleWork(now); pausedFrom = 'work'; }
    else if (phase === 'resting') { settleRest(now); pausedFrom = 'rest'; }
    else if (phase === 'break' || phase === 'snoozed') { pausedFrom = 'work'; remaining = settings.work * 60000; }
    else if (phase === 'paused') { /* 重设恢复时间 */ }
    else { pausedFrom = 'work'; remaining = settings.work * 60000; }
    phase = 'paused';
    resumeAt = ts;
    hideBreak();
    closeCalm();
    toast('已暂停，' + resumeLabel(ts) + ' 自动恢复');
    save();
    render();
  }

  function resumeFromPause(silent) {
    if (pausedFrom === 'rest' && remaining > 0) {
      phase = 'resting';
      endsAt = Date.now() + remaining;
      openLogIfNeeded('rest', Date.now());
    } else {
      phase = 'working';
      endsAt = Date.now() + remaining;
      openLogIfNeeded('work', Date.now());
    }
    resumeAt = 0;
    if (!silent) toast('回来了，接着原来的倒计时');
    save();
    render();
  }

  function resumeLabel(ts) {
    const d = new Date(ts);
    const dayWord = dateKey(d) === todayKey() ? '今天' : '明天';
    return dayWord + ' ' + fmtTime(ts);
  }

  // ---------- 心跳 ----------

  function tick() {
    const now = Date.now();
    if (phase === 'working') {
      if (now >= endsAt) completeWork();
      else { remaining = endsAt - now; renderClock(); }
    } else if (phase === 'resting') {
      if (now >= endsAt) completeRest();
      else { remaining = endsAt - now; renderClock(); }
    } else if (phase === 'paused' && now >= resumeAt) {
      resumeFromPause(false);
    } else if (phase === 'snoozed' && now >= resumeAt) {
      enterBreakPending(true);
    } else if (phase === 'paused' || phase === 'snoozed') {
      renderStatus();
    }
  }

  // ---------- 通知与声音 ----------

  function requestNotify() {
    if (!settings.notify) return;
    if (!('Notification' in window)) return;
    if (Notification.permission === 'default') {
      try { Notification.requestPermission(); } catch { /* 忽略 */ }
    }
  }

  function notify(title, body) {
    if (!settings.notify) return;
    if (!('Notification' in window) || Notification.permission !== 'granted') return;
    try { new Notification(title, { body, tag: 'fangqingsong' }); } catch { /* 忽略 */ }
  }

  function ping() {
    if (!settings.sound) return;
    try {
      if (!audioCtx) audioCtx = new (window.AudioContext || window.webkitAudioContext)();
      const play = (freq, at) => {
        const osc = audioCtx.createOscillator();
        const gain = audioCtx.createGain();
        osc.type = 'sine';
        osc.frequency.value = freq;
        gain.gain.setValueAtTime(0.0001, audioCtx.currentTime + at);
        gain.gain.exponentialRampToValueAtTime(0.12, audioCtx.currentTime + at + 0.02);
        gain.gain.exponentialRampToValueAtTime(0.0001, audioCtx.currentTime + at + 0.5);
        osc.connect(gain).connect(audioCtx.destination);
        osc.start(audioCtx.currentTime + at);
        osc.stop(audioCtx.currentTime + at + 0.55);
      };
      play(660, 0);
      play(880, 0.24);
    } catch { /* 无音频环境时静默 */ }
  }

  function toast(text) {
    el.toast.textContent = text;
    el.toast.classList.add('show');
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => el.toast.classList.remove('show'), 2600);
  }

  // ---------- 渲染 ----------

  function renderClock() {
    el.clock.textContent = fmtClock(remaining);
    el.calmClock.textContent = fmtClock(calmFromTest ? calmTestRemaining : remaining);
    const total = phase === 'resting' ? breakSeconds() * 1000
      : phase === 'break' ? breakSeconds() * 1000
      : phase === 'paused' || phase === 'snoozed' ? (pausedFrom === 'rest' ? breakSeconds() * 1000 : settings.work * 60000)
      : settings.work * 60000;
    const frac = total > 0 ? Math.max(0, Math.min(1, remaining / total)) : 1;
    el.dialArc.style.strokeDashoffset = String(Math.round(553 * (1 - frac)));
    document.title = (phase === 'working' || phase === 'resting')
      ? fmtClock(remaining) + ' · 放青松' : '放青松';
  }

  function renderStatus() {
    const dot = el.statusDot;
    dot.className = 'status-dot';
    el.pauseNote.hidden = true;
    if (phase === 'working') {
      dot.classList.add('working');
      el.statusText.textContent = '专注中 · 下次休息';
      el.btnPrimary.textContent = '专注中…';
      el.btnPrimary.disabled = true;
      el.btnPause.textContent = '暂停计时';
      el.buddyWrap.dataset.mood = 'working';
    } else if (phase === 'break') {
      el.statusText.textContent = '到点了，该休息啦';
      el.btnPrimary.textContent = '开始休息';
      el.btnPrimary.disabled = false;
      el.btnPause.textContent = '暂停计时';
      el.buddyWrap.dataset.mood = 'rest';
    } else if (phase === 'resting') {
      dot.classList.add('resting');
      el.statusText.textContent = '休息中 · 松松陪你';
      el.btnPrimary.textContent = '休息中…';
      el.btnPrimary.disabled = true;
      el.btnPause.textContent = '暂停计时';
      el.buddyWrap.dataset.mood = 'rest';
    } else if (phase === 'paused') {
      dot.classList.add('paused');
      el.statusText.textContent = '已暂停 · 忙你的';
      el.pauseNote.hidden = false;
      el.pauseNote.textContent = resumeLabel(resumeAt) + ' 自动恢复，接着原来的倒计时';
      el.btnPrimary.textContent = '立即恢复';
      el.btnPrimary.disabled = false;
      el.btnPause.textContent = '调整暂停';
      el.buddyWrap.dataset.mood = 'sleep';
    } else if (phase === 'snoozed') {
      el.statusText.textContent = '稍后提醒';
      el.pauseNote.hidden = false;
      el.pauseNote.textContent = fmtTime(resumeAt) + ' 再提醒你休息';
      el.btnPrimary.textContent = '现在就休息';
      el.btnPrimary.disabled = false;
      el.btnPause.textContent = '暂停计时';
      el.buddyWrap.dataset.mood = 'idle';
    } else {
      el.statusText.textContent = '下次休息';
      el.btnPrimary.textContent = '开始专注';
      el.btnPrimary.disabled = false;
      el.btnPause.textContent = '暂停计时';
      el.buddyWrap.dataset.mood = 'idle';
    }
    const done = day(todayKey()).pomodoros;
    el.round.textContent = phase === 'resting' || phase === 'break'
      ? '第 ' + done + ' 个番茄完成 · ' + (breakKind === 'long' ? '长休息' : '短休息')
      : '今天第 ' + (done + 1) + ' 个番茄' + (done > 0 ? ' · 已完成 ' + done + ' 个' : '');
  }

  function renderBars(container) {
    container.textContent = '';
    const rows = [];
    let max = 1;
    for (let i = 6; i >= 0; i -= 1) {
      const d = new Date();
      d.setDate(d.getDate() - i);
      const key = dateKey(d);
      const seconds = (history[key] && history[key].work) || 0;
      max = Math.max(max, seconds);
      rows.push({ key, label: i === 0 ? '今天' : (d.getMonth() + 1) + '/' + d.getDate(), seconds, today: i === 0 });
    }
    rows.forEach((row) => {
      const col = document.createElement('div');
      col.className = 'bar-col' + (row.today ? ' is-today' : '');
      const track = document.createElement('div');
      track.className = 'bar-track';
      const bar = document.createElement('div');
      bar.className = 'bar' + (row.today ? ' today' : '') + (row.seconds === 0 ? ' zero' : '');
      bar.style.height = Math.max(4, Math.round((row.seconds / max) * 100)) + '%';
      bar.title = row.label + ' · ' + fmtDur(row.seconds);
      track.appendChild(bar);
      const label = document.createElement('span');
      label.className = 'bar-label';
      label.textContent = row.label;
      col.appendChild(track);
      col.appendChild(label);
      container.appendChild(col);
    });
  }

  function renderToday() {
    const d = day(todayKey());
    el.todayWork.textContent = fmtDur(d.work);
    el.todayRest.textContent = fmtDur(d.rest);
    renderBars(el.barsTimer);
  }

  function renderLog() {
    const d = new Date();
    d.setDate(d.getDate() + logOffset);
    const key = dateKey(d);
    el.dayLabel.textContent = (logOffset === 0 ? '今天 · ' : '') + (d.getMonth() + 1) + '月' + d.getDate() + '日';
    el.dayNext.disabled = logOffset >= 0;
    const rec = history[key] || { work: 0, rest: 0 };
    el.logWork.textContent = fmtDur(rec.work);
    el.logRest.textContent = fmtDur(rec.rest);
    const list = (logs[key] || []).filter((item) => item.open || item.end - item.start >= 60000).slice(-60);
    el.logList.textContent = '';
    el.logEmpty.hidden = list.length > 0;
    list.forEach((item) => {
      const li = document.createElement('li');
      li.className = 'log-item';
      const time = document.createElement('span');
      time.className = 'log-time';
      time.textContent = item.open ? fmtTime(item.start) : fmtTime(item.start) + ' – ' + fmtTime(item.end);
      const kind = document.createElement('span');
      kind.className = 'log-kind' + (item.kind === 'rest' ? ' rest' : '');
      const dot = document.createElement('span');
      dot.className = 'dot';
      kind.appendChild(dot);
      kind.appendChild(document.createTextNode(item.kind === 'rest' ? '休息' : '工作'));
      const dur = document.createElement('span');
      dur.className = 'log-dur';
      if (item.open) {
        const live = document.createElement('span');
        live.className = 'log-live';
        live.textContent = '记录中';
        kind.appendChild(live);
        dur.textContent = fmtDur(Math.round((Date.now() - item.start) / 1000));
      } else {
        dur.textContent = fmtDur(Math.round((item.end - item.start) / 1000));
      }
      li.appendChild(time);
      li.appendChild(kind);
      li.appendChild(dur);
      el.logList.appendChild(li);
    });
    renderBars(el.barsLog);
    let total = 0;
    let days = 0;
    for (let i = 6; i >= 0; i -= 1) {
      const dd = new Date();
      dd.setDate(dd.getDate() - i);
      const r = history[dateKey(dd)];
      if (r && r.work > 0) { total += r.work; days += 1; }
    }
    el.weekTotal.textContent = fmtDur(total);
    el.weekDays.textContent = days + ' / 7 天';
  }

  function renderSettings() {
    el.setWork.value = settings.work;
    el.setShort.value = settings.short;
    el.setLong.value = settings.long;
    el.setCycle.value = settings.cycle;
    el.setNotify.checked = settings.notify;
    el.setSound.checked = settings.sound;
    el.setAutoBreak.checked = settings.autoBreak;
    el.rhythm.textContent = '每 ' + settings.work + ' 分钟休息 ' + settings.short + ' 分钟 · 每 ' + settings.cycle + ' 个番茄长休 ' + settings.long + ' 分钟';
  }

  function render() {
    renderClock();
    renderStatus();
    renderToday();
    if (!el.pageLog.hidden) renderLog();
    renderSettings();
  }

  // ---------- 弹层 ----------

  function showBreak(isTest) {
    testMode = isTest;
    if (!isTest) rollTheme();
    const t = theme();
    el.breakTitle.textContent = t.name;
    el.breakCue.textContent = t.cue;
    el.breakImg.src = './assets/theme-' + t.id + '.png';
    el.breakSnooze.textContent = '5 分钟后';
    el.overlayBreak.hidden = false;
  }

  function hideBreak() {
    el.overlayBreak.hidden = true;
    testMode = false;
  }

  function openCalm() {
    const t = theme();
    el.calmTitle.textContent = t.name;
    el.calmCue.textContent = t.cue;
    el.calmImg.src = './assets/theme-' + t.id + '.png';
    if (calmFromTest) calmTestRemaining = breakSeconds() * 1000;
    el.overlayCalm.hidden = false;
    renderClock();
    if (document.documentElement.requestFullscreen) {
      document.documentElement.requestFullscreen().catch(() => { /* 宿主禁止时仅铺满页面 */ });
    }
  }

  function closeCalm() {
    el.overlayCalm.hidden = true;
    if (document.fullscreenElement && document.exitFullscreen) {
      document.exitFullscreen().catch(() => { /* 忽略 */ });
    }
  }

  function openPause() {
    pauseMode = 'duration';
    pauseMinutes = 30;
    el.pauseCustom.value = '';
    const until = new Date(Date.now() + 60 * 60000);
    el.pauseUntil.value = pad(until.getHours()) + ':' + pad(until.getMinutes());
    syncPauseUI();
    el.overlayPause.hidden = false;
  }

  function pauseTargetTs() {
    if (pauseMode === 'duration') {
      const custom = parseInt(el.pauseCustom.value, 10);
      const minutes = Number.isFinite(custom) && custom > 0 ? Math.min(720, custom) : pauseMinutes;
      return Date.now() + minutes * 60000;
    }
    const parts = (el.pauseUntil.value || '').split(':');
    if (parts.length !== 2) return 0;
    const target = new Date();
    target.setHours(parseInt(parts[0], 10), parseInt(parts[1], 10), 0, 0);
    if (target.getTime() <= Date.now()) target.setDate(target.getDate() + 1);
    return target.getTime();
  }

  function syncPauseUI() {
    el.pauseModeDuration.classList.toggle('is-on', pauseMode === 'duration');
    el.pauseModeUntil.classList.toggle('is-on', pauseMode === 'until');
    el.pauseBodyDuration.hidden = pauseMode !== 'duration';
    el.pauseBodyUntil.hidden = pauseMode !== 'until';
    Array.from(el.pauseChips.children).forEach((chip) => {
      chip.classList.toggle('is-on', pauseMode === 'duration' && !el.pauseCustom.value && Number(chip.dataset.min) === pauseMinutes);
    });
    const ts = pauseTargetTs();
    el.pauseResumeNote.textContent = ts > 0 ? '⏱ ' + resumeLabel(ts) + ' 恢复计时' : '⏱ 选一个恢复时间';
  }

  // ---------- 页签 ----------

  function switchTab(name) {
    const map = { timer: [el.tabTimer, el.pageTimer], log: [el.tabLog, el.pageLog], settings: [el.tabSettings, el.pageSettings] };
    Object.entries(map).forEach(([key, [tab, page]]) => {
      const on = key === name;
      tab.classList.toggle('is-on', on);
      tab.setAttribute('aria-selected', String(on));
      page.hidden = !on;
    });
    if (name === 'log') renderLog();
    if (name === 'timer') renderToday();
  }

  // ---------- 事件 ----------

  el.btnPrimary.addEventListener('click', () => {
    if (phase === 'idle') startWork();
    else if (phase === 'break') startRest(false);
    else if (phase === 'paused') resumeFromPause(false);
    else if (phase === 'snoozed') { phase = 'break'; startRest(false); }
  });

  el.btnPause.addEventListener('click', openPause);
  el.btnTestRemind.addEventListener('click', () => showBreak(true));
  el.btnShuffle.addEventListener('click', rollTheme);
  el.cfPrev.addEventListener('click', () => setCfIndex(cfIndex - 1));
  el.cfNext.addEventListener('click', () => setCfIndex(cfIndex + 1));
  el.coverflow.addEventListener('keydown', (event) => {
    if (event.key === 'ArrowLeft') { event.preventDefault(); setCfIndex(cfIndex - 1); }
    if (event.key === 'ArrowRight') { event.preventDefault(); setCfIndex(cfIndex + 1); }
  });
  el.btnGotoLog.addEventListener('click', () => switchTab('log'));
  el.tabTimer.addEventListener('click', () => switchTab('timer'));
  el.tabLog.addEventListener('click', () => switchTab('log'));
  el.tabSettings.addEventListener('click', () => switchTab('settings'));

  el.breakStart.addEventListener('click', () => {
    if (testMode) { hideBreak(); toast('这只是预览，计时不受影响'); return; }
    startRest(false);
  });
  el.breakFull.addEventListener('click', () => {
    if (testMode) { calmFromTest = true; hideBreak(); openCalm(); return; }
    calmFromTest = false;
    startRest(true);
  });
  el.breakSnooze.addEventListener('click', () => {
    if (testMode) { hideBreak(); toast('这只是预览，计时不受影响'); return; }
    snooze();
  });
  el.breakSkip.addEventListener('click', () => {
    if (testMode) { hideBreak(); return; }
    skipBreak();
    toast('好，跳过这次休息，继续专注');
    startWork();
  });
  el.breakClose.addEventListener('click', () => {
    if (testMode) hideBreak();
    else snooze();
  });

  el.pauseModeDuration.addEventListener('click', () => { pauseMode = 'duration'; syncPauseUI(); });
  el.pauseModeUntil.addEventListener('click', () => { pauseMode = 'until'; syncPauseUI(); });
  el.pauseChips.addEventListener('click', (event) => {
    const chip = event.target.closest('.chip');
    if (!chip) return;
    pauseMinutes = Number(chip.dataset.min);
    el.pauseCustom.value = '';
    syncPauseUI();
  });
  el.pauseCustom.addEventListener('input', syncPauseUI);
  el.pauseUntil.addEventListener('input', syncPauseUI);
  el.pauseCancel.addEventListener('click', () => { el.overlayPause.hidden = true; });
  el.pauseClose.addEventListener('click', () => { el.overlayPause.hidden = true; });
  el.pauseConfirm.addEventListener('click', () => {
    const ts = pauseTargetTs();
    if (!(ts > Date.now())) { toast('先选一个有效的恢复时间'); return; }
    el.overlayPause.hidden = true;
    pauseUntil(ts);
  });

  el.calmDone.addEventListener('click', () => {
    if (calmFromTest) { calmFromTest = false; closeCalm(); toast('这只是预览，计时不受影响'); return; }
    if (phase === 'resting') { settleRest(Date.now()); }
    finishRest(true);
    toast('休息好了，开始下一个番茄吧');
    startWork();
  });
  el.calmExit.addEventListener('click', () => { calmFromTest = false; closeCalm(); });

  el.dayPrev.addEventListener('click', () => { logOffset = Math.max(-30, logOffset - 1); renderLog(); });
  el.dayNext.addEventListener('click', () => { logOffset = Math.min(0, logOffset + 1); renderLog(); });

  const bindNumber = (input, key, min, max) => {
    input.addEventListener('change', () => {
      settings[key] = clampInt(input.value, min, max, DEFAULT_SETTINGS[key]);
      input.value = settings[key];
      if (phase === 'idle' && key === 'work') remaining = settings.work * 60000;
      save();
      render();
      toast('节奏已更新，下一段倒计时生效');
    });
  };
  bindNumber(el.setWork, 'work', 1, 180);
  bindNumber(el.setShort, 'short', 1, 60);
  bindNumber(el.setLong, 'long', 1, 90);
  bindNumber(el.setCycle, 'cycle', 2, 8);

  el.setNotify.addEventListener('change', () => {
    settings.notify = el.setNotify.checked;
    if (settings.notify) {
      requestNotify();
      if ('Notification' in window && Notification.permission === 'denied') {
        toast('浏览器已拒绝通知权限，请在系统设置里允许');
      }
    }
    save();
  });
  el.setSound.addEventListener('change', () => {
    settings.sound = el.setSound.checked;
    save();
    if (settings.sound) ping();
  });
  el.setAutoBreak.addEventListener('change', () => { settings.autoBreak = el.setAutoBreak.checked; save(); });

  el.btnClear.addEventListener('click', () => {
    if (!window.confirm('确定清空全部记录吗？计时节奏设置会保留。')) return;
    history = {};
    logs = {};
    if (phase === 'working' || phase === 'resting') {
      openLogIfNeeded(phase === 'working' ? 'work' : 'rest', Date.now() - 1000);
    }
    save();
    render();
    toast('记录已清空');
  });

  document.addEventListener('keydown', (event) => {
    if (event.code !== 'Space') return;
    const tag = (event.target.tagName || '').toLowerCase();
    if (tag === 'input' || tag === 'textarea' || tag === 'button') return;
    if (!el.overlayPause.hidden || !el.overlayBreak.hidden || !el.overlayCalm.hidden) return;
    event.preventDefault();
    if (phase === 'working' || phase === 'resting') openPause();
    else el.btnPrimary.click();
  });

  document.addEventListener('visibilitychange', () => { if (!document.hidden) tick(); });
  window.addEventListener('beforeunload', save);
  window.addEventListener('resize', layoutCoverflow);

  // ---------- 启动 ----------

  load();
  buildCoverflow();
  render();
  if (phase === 'break') showBreak(false);
  setInterval(tick, 250);
  setInterval(() => {
    if (phase === 'working') {
      settleWork(Date.now());
    } else if (phase === 'resting') {
      settleRest(Date.now());
    } else {
      return;
    }
    save();
    renderToday();
    if (!el.pageLog.hidden && logOffset === 0) renderLog();
  }, 15000);
})();
