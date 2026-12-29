// 放青松 · 计时守护状态机（时间戳驱动，切后台恢复后自动补算）
const store = require('./store');
const { THEMES, smartInitialThemeIndex } = require('./themes');
const groveCore = require('./grove-core');

const listeners = new Set();

const engine = {
  settings: store.normalizeSettings(null),
  restDays: {},
  themeStats: {},
  themeIndex: smartInitialThemeIndex(),
  phase: 'idle', // idle | working | meeting | alert | resting | snoozed | complete
  remaining: 25 * 60000,
  endsAt: 0,
  resumeAt: 0,
  meetingMode: 'manual', // manual | min | until
  meetingMinutes: 30,
  snoozeCount: 0,
  restStartedAt: 0,
  eyeChimePlayed: false,
  completeCountdown: 0,
  lastThemeDone: null,
};

function currentTheme() {
  return THEMES[engine.themeIndex];
}

function emit(event) {
  listeners.forEach((fn) => {
    try {
      fn(event, engine);
    } catch (err) {}
  });
}

function on(fn) {
  listeners.add(fn);
  return () => listeners.delete(fn);
}

function save() {
  store.save({
    settings: engine.settings,
    restDays: engine.restDays,
    themeStats: engine.themeStats,
    themeIndex: engine.themeIndex,
    runtime: {
      phase: engine.phase,
      remaining: engine.remaining,
      endsAt: engine.endsAt,
      resumeAt: engine.resumeAt,
      meetingMode: engine.meetingMode,
      meetingMinutes: engine.meetingMinutes,
      snoozeCount: engine.snoozeCount,
      savedDate: store.todayKey(),
    },
  });
}

function vibrate(type) {
  if (!engine.settings.vibrate) return;
  try {
    if (type === 'long') wx.vibrateLong({ fail() {} });
    else wx.vibrateShort({ type: 'light', fail() {} });
  } catch (err) {}
}

function load() {
  const data = store.load();
  if (!data) return;
  engine.settings = store.normalizeSettings(data.settings);
  if (data.restDays && typeof data.restDays === 'object') engine.restDays = data.restDays;
  engine.themeStats = store.normalizeThemeStats(data.themeStats);
  if (Number.isInteger(data.themeIndex) && data.themeIndex >= 0 && data.themeIndex < THEMES.length) {
    engine.themeIndex = data.themeIndex;
  }
  engine.remaining = engine.settings.work * 60000;

  const rt = data.runtime;
  if (!rt || rt.savedDate !== store.todayKey()) return;
  engine.meetingMode = rt.meetingMode || 'manual';
  engine.meetingMinutes = store.clampInt(rt.meetingMinutes, 5, 240, 30);
  engine.snoozeCount = store.clampInt(rt.snoozeCount, 0, 10, 0);

  const now = Date.now();
  if (rt.phase === 'working' && Number.isFinite(rt.endsAt)) {
    if (rt.endsAt > now) {
      engine.phase = 'working';
      engine.endsAt = rt.endsAt;
      engine.remaining = rt.endsAt - now;
    } else {
      enterAlert(false);
    }
  } else if (rt.phase === 'resting' && Number.isFinite(rt.endsAt)) {
    if (rt.endsAt > now) {
      engine.phase = 'resting';
      engine.endsAt = rt.endsAt;
      engine.remaining = rt.endsAt - now;
      engine.restStartedAt = now - (engine.settings.rest * 60000 - engine.remaining);
    } else {
      completeRest(true);
    }
  } else if (rt.phase === 'meeting') {
    engine.remaining = Math.max(1000, Number.isFinite(rt.remaining) ? rt.remaining : engine.settings.work * 60000);
    if (rt.resumeAt > 0 && rt.resumeAt <= now) {
      resumeFromMeeting(true);
    } else {
      engine.phase = 'meeting';
      engine.resumeAt = rt.resumeAt || 0;
    }
  } else if (rt.phase === 'snoozed' && Number.isFinite(rt.resumeAt)) {
    if (rt.resumeAt > now) {
      engine.phase = 'snoozed';
      engine.resumeAt = rt.resumeAt;
    } else {
      enterAlert(false);
    }
  } else if (rt.phase === 'alert') {
    engine.phase = 'alert';
    engine.remaining = engine.settings.rest * 60000;
  }
}

function startGuard(resetFull) {
  const now = Date.now();
  if (resetFull !== false) engine.remaining = engine.settings.work * 60000;
  engine.phase = 'working';
  engine.endsAt = now + engine.remaining;
  engine.resumeAt = 0;
  engine.snoozeCount = 0;
  save();
  emit('phase');
}

function enterMeetingPause() {
  const now = Date.now();
  if (engine.phase === 'working') {
    engine.remaining = Math.max(1000, engine.endsAt - now);
  } else {
    engine.remaining = engine.settings.work * 60000;
  }
  engine.phase = 'meeting';
  engine.meetingMode = 'manual';
  engine.resumeAt = 0;
  engine.snoozeCount = 0;
  save();
  emit('phase');
  wx.showToast({ title: '已静音暂停，安心开会 🔕', icon: 'none' });
}

function setMeetingAutoResume(mode, minutes) {
  engine.meetingMode = mode;
  if (mode === 'manual') {
    engine.resumeAt = 0;
  } else if (mode === 'min') {
    engine.meetingMinutes = store.clampInt(minutes, 5, 240, 30);
    engine.resumeAt = Date.now() + engine.meetingMinutes * 60000;
  }
  save();
  emit('phase');
}

function setMeetingUntil(timeStr) {
  const parts = String(timeStr || '').split(':');
  if (parts.length !== 2) return;
  const target = new Date();
  target.setHours(parseInt(parts[0], 10), parseInt(parts[1], 10), 0, 0);
  if (target.getTime() <= Date.now()) target.setDate(target.getDate() + 1);
  engine.meetingMode = 'until';
  engine.resumeAt = target.getTime();
  save();
  emit('phase');
}

function resumeFromMeeting(silent) {
  engine.phase = 'working';
  engine.endsAt = Date.now() + Math.max(1000, engine.remaining);
  engine.resumeAt = 0;
  engine.meetingMode = 'manual';
  save();
  emit('phase');
  if (!silent) wx.showToast({ title: '散会啦，继续替你守着 🌲', icon: 'none' });
}

function enterAlert(shouldNotify) {
  engine.phase = 'alert';
  engine.remaining = engine.settings.rest * 60000;
  if (shouldNotify !== false) {
    vibrate('long');
    wx.showToast({ title: `该歇一下啦 · ${currentTheme().name}`, icon: 'none', duration: 3000 });
  }
  save();
  emit('alert');
}

function startRest() {
  const now = Date.now();
  engine.phase = 'resting';
  engine.remaining = engine.settings.rest * 60000;
  engine.endsAt = now + engine.remaining;
  engine.restStartedAt = now;
  engine.eyeChimePlayed = false;
  engine.snoozeCount = 0;
  save();
  emit('phase');
}

function swapTheme() {
  engine.themeIndex = (engine.themeIndex + 1) % THEMES.length;
  if (engine.phase === 'resting') {
    engine.restStartedAt = Date.now();
    engine.eyeChimePlayed = false;
  }
  save();
  emit('theme');
}

function snoozeAlert() {
  engine.snoozeCount += 1;
  engine.phase = 'snoozed';
  engine.resumeAt = Date.now() + 5 * 60000;
  save();
  emit('phase');
  wx.showToast({ title: '好，5 分钟后再轻声提醒你', icon: 'none' });
}

function skipBreak() {
  engine.snoozeCount = 0;
  swapTheme();
  startGuard(true);
  wx.showToast({ title: `跳过这次，进入下一轮 ${engine.settings.work} 分钟守护`, icon: 'none' });
}

function completeRest(silent) {
  const done = currentTheme();
  const key = store.todayKey();
  engine.restDays[key] = (engine.restDays[key] || 0) + 1;
  engine.themeStats[done.id] = (engine.themeStats[done.id] || 0) + 1;
  engine.lastThemeDone = done;

  if (silent) {
    swapTheme();
    engine.phase = 'working';
    engine.remaining = engine.settings.work * 60000;
    engine.endsAt = Date.now() + engine.remaining;
    save();
    emit('phase');
    return;
  }

  engine.phase = 'complete';
  engine.remaining = engine.settings.work * 60000;
  engine.completeCountdown = 6;
  vibrate('short');
  save();
  emit('complete');
}

function completeNext() {
  swapTheme();
  startGuard(true);
  wx.showToast({ title: `已开启下一轮 ${engine.settings.work} 分钟守护 🌲`, icon: 'none' });
}

function completePause() {
  engine.phase = 'idle';
  engine.remaining = engine.settings.work * 60000;
  engine.endsAt = 0;
  save();
  emit('phase');
}

function tick() {
  const now = Date.now();
  if (engine.phase === 'working') {
    engine.remaining = Math.max(0, engine.endsAt - now);
    if (engine.remaining <= 0) {
      enterAlert(true);
      return;
    }
  } else if (engine.phase === 'resting') {
    engine.remaining = Math.max(0, engine.endsAt - now);
    if (engine.remaining <= 0) {
      completeRest(false);
      return;
    }
    if (currentTheme().hasEyeTimer && !engine.eyeChimePlayed && now - engine.restStartedAt >= 20000) {
      engine.eyeChimePlayed = true;
      vibrate('short');
    }
  } else if (engine.phase === 'meeting' && engine.resumeAt > 0 && now >= engine.resumeAt) {
    resumeFromMeeting(false);
    return;
  } else if (engine.phase === 'snoozed' && now >= engine.resumeAt) {
    enterAlert(true);
    return;
  } else if (engine.phase === 'complete') {
    // 完成画面的自动衔接由页面倒计时驱动（completeStep）
  }
  emit('tick');
}

function completeStep() {
  if (engine.phase !== 'complete') return;
  engine.completeCountdown -= 1;
  if (engine.completeCountdown <= 0) {
    completeNext();
  } else {
    emit('tick');
  }
}

function applySettings(patch) {
  engine.settings = store.normalizeSettings(Object.assign({}, engine.settings, patch));
  if (engine.phase === 'idle') engine.remaining = engine.settings.work * 60000;
  save();
  emit('settings');
}

function clearRecords() {
  engine.restDays = {};
  engine.themeStats = {};
  save();
  emit('settings');
}

function replaceRecords(restDays, themeStats) {
  engine.restDays = groveCore.normalizeRestDays(restDays);
  engine.themeStats = store.normalizeThemeStats(themeStats);
  save();
  emit('settings');
}

function groveViewModel() {
  return groveCore.computeGroveViewModel(engine.restDays, engine.themeStats, THEMES);
}

function grovePill() {
  const vm = groveViewModel();
  return { text: groveCore.grovePillText(vm), isNewTree: vm.justGrewTree };
}

function todayCount() {
  return engine.restDays[store.todayKey()] || 0;
}

function weekTotal() {
  let total = 0;
  const now = new Date();
  for (let offset = 0; offset < 7; offset += 1) {
    const day = new Date(now.getFullYear(), now.getMonth(), now.getDate() - offset);
    total += engine.restDays[store.dateKey(day)] || 0;
  }
  return total;
}

module.exports = {
  engine,
  on,
  load,
  save,
  tick,
  completeStep,
  currentTheme,
  startGuard,
  enterMeetingPause,
  setMeetingAutoResume,
  setMeetingUntil,
  resumeFromMeeting,
  startRest,
  swapTheme,
  snoozeAlert,
  skipBreak,
  completeRest,
  completeNext,
  completePause,
  applySettings,
  clearRecords,
  replaceRecords,
  todayCount,
  weekTotal,
  groveViewModel,
  grovePill,
};
