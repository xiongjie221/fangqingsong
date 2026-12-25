const guard = require('../../core/engine');
const store = require('../../core/store');
const { POKE_LINES } = require('../../core/themes');

function fmtClock(ms) {
  const sec = Math.max(0, Math.ceil(ms / 1000));
  return `${store.pad(Math.floor(sec / 60))}:${store.pad(sec % 60)}`;
}

function breathElevation(cycle) {
  if (cycle < 4) return 0.5 - 0.5 * Math.cos((cycle / 4) * Math.PI);
  if (cycle < 6) return 1;
  return 0.5 + 0.5 * Math.cos(((cycle - 6) / 6) * Math.PI);
}

Page({
  data: {
    phase: 'idle',
    statusText: '准备就绪',
    timeMain: '25',
    timeUnit: '分钟',
    timeSub: '',
    ringGradient: '',
    primaryLabel: '开启今日守护',
    secondaryLabel: '',
    theme: {},
    meetingMode: 'manual',
    meetingMinutes: 30,
    resumeLabel: '散会后手动恢复',
    untilValue: '18:00',
    todayLabel: '今天还没歇过',
    coneDots: '',
    showAlert: false,
    showRest: false,
    showComplete: false,
    restClock: '05:00',
    restStep: '',
    breathSeg: 'inhale',
    breathLabel: '',
    eyeLabel: '',
    eyePercent: 0,
    snoozeCount: 0,
    completeCountdown: 6,
    completeLine: '',
    todayCount: 0,
    pokeLine: '',
    settings: { work: 25, rest: 5 },
    showExactSeconds: false,
    restMinimized: false,
  },

  onLoad() {
    this.unsubscribe = guard.on((event) => {
      if (event === 'alert') {
        this.setData({ showAlert: true, showRest: false, showComplete: false });
      } else if (event === 'complete') {
        this.setData({
          showComplete: true,
          showAlert: false,
          showRest: false,
          completeLine: (guard.engine.lastThemeDone || {}).doneLine || '精神回来了，肩膀和眼睛谢谢你',
        });
      } else if (event === 'phase') {
        const phase = guard.engine.phase;
        if (phase === 'resting') {
          this.setData({ showRest: true, showAlert: false, showComplete: false, restMinimized: false });
        } else if (phase !== 'alert' && phase !== 'complete') {
          this.setData({ showAlert: false, showRest: false, showComplete: false });
        }
      }
      this.render();
    });
    this.render();
  },

  onShow() {
    guard.tick();
    this.startTicker();
    this.render();
  },

  onHide() {
    this.stopTicker();
  },

  onUnload() {
    this.stopTicker();
    if (this.unsubscribe) this.unsubscribe();
  },

  startTicker() {
    this.stopTicker();
    this.timer = setInterval(() => guard.tick(), 500);
    this.completeTimer = setInterval(() => guard.completeStep(), 1000);
    if (guard.engine.settings.keepScreenOn) wx.setKeepScreenOn({ keepScreenOn: true, fail() {} });
  },

  stopTicker() {
    if (this.timer) clearInterval(this.timer);
    if (this.completeTimer) clearInterval(this.completeTimer);
    this.timer = null;
    this.completeTimer = null;
  },

  render() {
    const eng = guard.engine;
    const theme = guard.currentTheme();
    const workMs = eng.settings.work * 60000;
    const restMs = eng.settings.rest * 60000;
    const phase = eng.phase;
    const nudging = phase === 'working' && eng.remaining <= 30000;

    let statusText = `准备就绪 · 每 ${eng.settings.work} 分钟提醒休息`;
    let timeSub = `开启后将自动每 ${eng.settings.work} 分钟温柔提醒你歇一下`;
    let primaryLabel = '开启今日守护';
    let secondaryLabel = '';
    let progress = 0;

    if (phase === 'working') {
      statusText = nudging ? '马上到点 · 准备放风' : '守护中 · 安静替你记着';
      timeSub = nudging ? '先存个档，马上就能歇一下啦' : '专心忙你的，到点我来叫你';
      primaryLabel = '开会 / 静音暂停';
      secondaryLabel = '现在歇一下';
      progress = 1 - eng.remaining / workMs;
    } else if (phase === 'meeting') {
      statusText = '会议勿扰 · 提醒已静音';
      timeSub = '散会后点「继续守护」回到你的节奏';
      primaryLabel = '散会了，继续守护';
      progress = 1 - eng.remaining / workMs;
    } else if (phase === 'alert') {
      statusText = '该歇一下啦';
      timeSub = '松松替你挑好了一个微休息';
      primaryLabel = `跟着歇 ${eng.settings.rest} 分钟`;
      secondaryLabel = '手头忙，5 分钟后';
      progress = 1;
    } else if (phase === 'snoozed') {
      statusText = '稍后提醒 · 5 分钟后再叫你';
      timeSub = '忙完手头的，记得回来歇一下';
      primaryLabel = '不等了，现在歇';
      secondaryLabel = '开会 / 静音暂停';
      progress = 1;
    } else if (phase === 'resting') {
      statusText = '休息中 · 好好放松';
      timeSub = '跟着松松的引导，让大脑松一口气';
      primaryLabel = '打开休息画面';
      secondaryLabel = '歇好了，继续工作';
      progress = 1 - eng.remaining / restMs;
    } else if (phase === 'complete') {
      statusText = '充电完成';
      timeSub = '马上自动衔接下一轮守护';
      primaryLabel = '立刻开启下一轮';
      progress = 0;
    }

    // 时间展示：默认弱化秒数
    let timeMain;
    let timeUnit;
    if (this.data.showExactSeconds && (phase === 'working' || phase === 'resting')) {
      timeMain = fmtClock(eng.remaining);
      timeUnit = '';
    } else if (phase === 'resting') {
      timeMain = String(Math.max(1, Math.ceil(eng.remaining / 60000)));
      timeUnit = '分钟休息';
    } else if (phase === 'snoozed') {
      timeMain = String(Math.max(1, Math.ceil((eng.resumeAt - Date.now()) / 60000)));
      timeUnit = '分钟后提醒';
    } else {
      timeMain = String(Math.max(1, Math.ceil(eng.remaining / 60000)));
      timeUnit = '分钟';
    }

    const ringColor = phase === 'resting' || phase === 'complete' ? '#c69137' : nudging ? '#c69137' : '#419262';
    const deg = Math.max(0, Math.min(1, progress)) * 360;
    const ringGradient = `conic-gradient(${ringColor} 0deg ${deg}deg, rgba(49,111,76,0.10) ${deg}deg 360deg)`;

    // 开会恢复标签
    let resumeLabel = '散会后手动恢复';
    if (eng.resumeAt > 0) {
      const d = new Date(eng.resumeAt);
      const dayWord = store.dateKey(d) === store.todayKey() ? '今天' : '明天';
      resumeLabel = `${dayWord} ${store.pad(d.getHours())}:${store.pad(d.getMinutes())} 自动恢复`;
    }

    const todayCount = guard.todayCount();
    const patch = {
      phase,
      statusText,
      timeMain,
      timeUnit,
      timeSub,
      ringGradient,
      primaryLabel,
      secondaryLabel,
      theme,
      meetingMode: eng.meetingMode,
      meetingMinutes: eng.meetingMinutes,
      resumeLabel,
      snoozeCount: eng.snoozeCount,
      todayCount,
      todayLabel: todayCount > 0 ? `今天已放青松 ${todayCount} 次` : '今天还没歇过',
      coneDots: '🌲'.repeat(Math.min(8, todayCount)),
      settings: { work: eng.settings.work, rest: eng.settings.rest },
      completeCountdown: eng.completeCountdown,
    };

    if (phase === 'resting' && this.data.showRest && !this.data.restMinimized) {
      Object.assign(patch, this.buildRestGuide(eng, theme));
    }

    this.setData(patch);
    wx.setNavigationBarTitle({ title: phase === 'working' ? `放青松 · ${fmtClock(eng.remaining)}` : '放青松' });
  },

  buildRestGuide(eng, theme) {
    const elapsedSec = Math.max(0, (Date.now() - eng.restStartedAt) / 1000);
    const stepIdx = Math.min(theme.steps.length - 1, Math.floor(elapsedSec / 25) % theme.steps.length);
    const patch = {
      restClock: fmtClock(eng.remaining),
      restStep: theme.steps[stepIdx],
    };
    if (theme.hasBreath) {
      const cycle = elapsedSec % 12;
      if (cycle < 4) {
        patch.breathSeg = 'inhale';
        patch.breathLabel = `慢慢吸气 · ${Math.ceil(4 - cycle)} 秒`;
      } else if (cycle < 6) {
        patch.breathSeg = 'hold';
        patch.breathLabel = `轻轻屏息 · ${Math.ceil(6 - cycle)} 秒`;
      } else {
        patch.breathSeg = 'exhale';
        patch.breathLabel = `缓缓呼出 · ${Math.ceil(12 - cycle)} 秒`;
      }
    } else if (theme.hasEyeTimer) {
      if (elapsedSec < 20) {
        patch.eyeLabel = `远眺护眼倒数 · 还剩 ${Math.ceil(20 - elapsedSec)} 秒`;
        patch.eyePercent = Math.round((elapsedSec / 20) * 100);
      } else {
        patch.eyeLabel = '20 秒远眺完成，眼睛舒服多啦 ✨';
        patch.eyePercent = 100;
      }
    }
    return patch;
  },

  onPrimary() {
    const phase = guard.engine.phase;
    if (phase === 'idle') guard.startGuard(true);
    else if (phase === 'working') guard.enterMeetingPause();
    else if (phase === 'meeting') guard.resumeFromMeeting(false);
    else if (phase === 'snoozed' || phase === 'alert') guard.startRest();
    else if (phase === 'resting') this.setData({ showRest: true, restMinimized: false });
    else if (phase === 'complete') guard.completeNext();
  },

  onSecondary() {
    const phase = guard.engine.phase;
    if (phase === 'idle' || phase === 'working' || phase === 'meeting') guard.startRest();
    else if (phase === 'snoozed') guard.enterMeetingPause();
    else if (phase === 'alert') guard.snoozeAlert();
    else if (phase === 'resting') guard.completeRest(false);
  },

  onReset() {
    guard.startGuard(true);
    wx.showToast({ title: `已重置为新的 ${guard.engine.settings.work} 分钟守护`, icon: 'none' });
  },

  onToggleSeconds() {
    if (guard.engine.phase !== 'working' && guard.engine.phase !== 'resting') return;
    this.setData({ showExactSeconds: !this.data.showExactSeconds });
    this.render();
  },

  onPoke() {
    const eng = guard.engine;
    const nudging = eng.phase === 'working' && eng.remaining <= 30000;
    const key = nudging ? 'nudge' : eng.phase === 'resting' || eng.phase === 'complete' ? 'resting' : eng.phase;
    const lines = POKE_LINES[key] || POKE_LINES.idle;
    const line = lines[Math.floor(Math.random() * lines.length)];
    this.setData({ pokeLine: line });
    if (this.pokeTimer) clearTimeout(this.pokeTimer);
    this.pokeTimer = setTimeout(() => this.setData({ pokeLine: '' }), 2300);
  },

  onSwapTheme() {
    guard.swapTheme();
    wx.showToast({ title: `已换为：${guard.currentTheme().name}`, icon: 'none' });
  },

  onMeetingChip(event) {
    const { mode, min } = event.currentTarget.dataset;
    if (mode === 'min') guard.setMeetingAutoResume('min', Number(min));
    else guard.setMeetingAutoResume('manual');
  },

  onUntilPick(event) {
    this.setData({ untilValue: event.detail.value });
    guard.setMeetingUntil(event.detail.value);
  },

  onOpenGrove() {
    wx.switchTab({ url: '/pages/grove/grove' });
  },

  onAlertStart() {
    guard.startRest();
  },

  onAlertSnooze() {
    guard.snoozeAlert();
  },

  onAlertSkip() {
    guard.skipBreak();
  },

  onNudgeMeeting() {
    guard.enterMeetingPause();
    guard.setMeetingAutoResume('min', 30);
  },

  onRestDone() {
    guard.completeRest(false);
  },

  onRestMinimize() {
    this.setData({ showRest: false, restMinimized: true });
  },

  onCompleteNext() {
    guard.completeNext();
  },

  onCompletePause() {
    guard.completePause();
  },

  noop() {},
});
