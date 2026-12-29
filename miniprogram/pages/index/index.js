const guard = require('../../core/engine');
const store = require('../../core/store');
const audio = require('../../core/audio');
const { POKE_LINES } = require('../../core/themes');
const { trackSvg, litSvg, UI_SVGS } = require('../../core/svg-assets');

const CIRCUMFERENCE = 578.05; // 2 * Math.PI * 92

function fmtClock(ms) {
  const sec = Math.max(0, Math.ceil(ms / 1000));
  return `${store.pad(Math.floor(sec / 60))}:${store.pad(sec % 60)}`;
}

function breathElevation(t) {
  const c = ((t % 12) + 12) % 12;
  if (c < 4) return 0.5 - 0.5 * Math.cos((c / 4) * Math.PI);
  if (c < 6) return 1;
  return 0.5 + 0.5 * Math.cos(((c - 6) / 6) * Math.PI);
}

// 与网页版 spawnCelebrateLeaves 同款：14 棵四色小松树缓缓飘落
function buildConfetti() {
  const colors = [UI_SVGS.miniPineGreen, UI_SVGS.miniPineGold, UI_SVGS.miniPineBlue, UI_SVGS.miniPineLeaf];
  const list = [];
  for (let i = 0; i < 14; i++) {
    list.push({
      src: colors[i % colors.length],
      left: Math.round(8 + Math.random() * 84),
      dur: (3.2 + Math.random() * 2.2).toFixed(2),
      delay: (Math.random() * 0.9).toFixed(2),
      dx: Math.round((Math.random() * 120 - 60) * 1.923),
      rot: Math.round(40 + Math.random() * 90) * (i % 2 === 0 ? 1 : -1),
    });
  }
  return list;
}

// 生成与网页版 100% 同款的圆头透明 SVG 进度环
function buildDialSvg(frac, phase, isNudge) {
  const offset = Math.round(CIRCUMFERENCE * (1 - Math.max(0, Math.min(1, frac))));
  const stroke = isNudge || phase === 'meeting' ? '#c69137' : '#316f4c';
  const opacity = phase === 'idle' ? '0.35' : phase === 'meeting' ? '0.55' : '1';
  const raw = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 210 210"><circle cx="105" cy="105" r="92" fill="none" stroke="#2d4c38" stroke-opacity="0.1" stroke-width="6.5"/><circle cx="105" cy="105" r="92" fill="none" stroke="${stroke}" stroke-opacity="${opacity}" stroke-width="6.5" stroke-linecap="round" stroke-dasharray="578.05" stroke-dashoffset="${offset}" transform="rotate(-90 105 105)"/></svg>`;
  return 'data:image/svg+xml,' + encodeURIComponent(raw);
}

const BREATH_COLORS = {
  inhale: {
    orb: '#dcffec',
    halo: 'rgba(94, 224, 168, 0.36)',
    drop: '#5ee0a8',
    bgHalo: 'radial-gradient(circle, rgba(94, 224, 168, 0.30) 0%, rgba(94, 224, 168, 0.06) 64%, transparent 74%)',
  },
  hold: {
    orb: '#fff8db',
    halo: 'rgba(242, 214, 133, 0.38)',
    drop: '#f2d685',
    bgHalo: 'radial-gradient(circle, rgba(242, 214, 133, 0.28) 0%, rgba(242, 214, 133, 0.05) 64%, transparent 74%)',
  },
  exhale: {
    orb: '#e0f5ff',
    halo: 'rgba(126, 198, 232, 0.34)',
    drop: '#7ec6e8',
    bgHalo: 'radial-gradient(circle, rgba(126, 198, 232, 0.28) 0%, rgba(126, 198, 232, 0.05) 64%, transparent 74%)',
  },
};

Page({
  data: {
    uiSvgs: UI_SVGS,
    trackSvg,
    litSvg,
    dialSvg: buildDialSvg(1, 'idle', false),
    phase: 'idle',
    visualPhase: 'idle',
    mainPineState: 'idle',
    isPoked: false,
    swapPop: false,
    statusText: '每 25 分钟提醒休息 5 分钟',
    timeMain: '25',
    timeUnit: '分钟',
    timeSub: '开启后自动循环，不用反复手动打卡',
    primaryLabel: '开启今日守护',
    secondaryLabel: '',
    theme: {},
    meetingMode: 'manual',
    meetingMinutes: 30,
    resumeLabel: '散会后手动恢复',
    untilValue: '18:00',
    todayLabel: '今天还没歇过',
    dotList: [],
    coneList: ['🌲'],
    confettiList: [],
    showAlert: false,
    showRest: false,
    showComplete: false,
    previewMode: false,
    restClock: '05:00',
    restStep: '',
    breathSeg: 'inhale',
    breathLabel: '慢慢吸气 · 4 秒',
    waveClipPct: 5.56,
    orbXPct: 5.56,
    orbYPct: 79.63,
    dropHPct: 1.85,
    haloSizeRpx: 38,
    orbCoreColor: '#dcffec',
    orbHaloColor: 'rgba(94, 224, 168, 0.36)',
    orbDropColor: '#5ee0a8',
    haloInlineStyle: '',
    eyeLabel: '',
    eyePercent: 0,
    snoozeCount: 0,
    completeCountdown: 6,
    completeLine: '',
    grovePillText: '',
    grovePillNewTree: false,
    todayCount: 0,
    pokeLine: '',
    isBabyTap: false,
    settings: { work: 25, rest: 5 },
    showExactSeconds: false,
    restMinimized: false,
    audioState: audio.getState(),
  },

  onLoad() {
    const s = guard.engine.settings;
    audio.init(s.soundScene || 'birds', s.ambientVol || 60);
    this.unsubAudio = audio.on((audioState) => {
      this.setData({ audioState });
    });

    this.unsubscribe = guard.on((event) => {
      if (event === 'alert') {
        this.stopBreathLoop();
        this.setData({ showAlert: true, showRest: false, showComplete: false, previewMode: false }, () => {
          this.syncImmersionChrome();
        });
      } else if (event === 'complete') {
        this.stopBreathLoop();
        this.setData({
          showComplete: true,
          showAlert: false,
          showRest: false,
          previewMode: false,
          confettiList: buildConfetti(),
          completeLine: (guard.engine.lastThemeDone || {}).doneLine || '精神回来了，肩膀和眼睛谢谢你',
        }, () => {
          this.syncImmersionChrome();
        });
      } else if (event === 'phase') {
        const phase = guard.engine.phase;
        if (phase === 'resting') {
          this.setData({ showRest: true, showAlert: false, showComplete: false, restMinimized: false, previewMode: false }, () => {
            this.syncImmersionChrome();
            this.syncBreathLoop();
          });
        } else if (phase !== 'alert' && phase !== 'complete') {
          this.stopBreathLoop();
          this.setData({ showAlert: false, showRest: false, showComplete: false, previewMode: false }, () => {
            this.syncImmersionChrome();
          });
        }
      } else if (event === 'theme') {
        this.syncBreathLoop();
      }
      this.render();
    });
    this.setData({ audioState: audio.getState() });
    this.render();
  },

  onShow() {
    // 检查设置页是否发起了「预览休息提醒」
    const app = getApp();
    if (app && app.globalData && app.globalData.triggerPreviewAlert) {
      app.globalData.triggerPreviewAlert = false;
      this.openPreviewAlert();
    }
    guard.tick();
    this.startTicker();
    this.setData({ audioState: audio.getState() });
    this.render();
    this.syncImmersionChrome();
    this.syncBreathLoop();
  },

  onHide() {
    this.stopTicker();
    this.stopBreathLoop();
  },

  onUnload() {
    this.stopTicker();
    this.stopBreathLoop();
    if (this.unsubscribe) this.unsubscribe();
    if (this.unsubAudio) this.unsubAudio();
  },

  // 全屏深林沉浸模式：隐藏底部白色 TabBar + 顶栏同步深林绿，退出时自动恢复
  syncImmersionChrome() {
    const inDarkSanctuary = this.data.showRest || this.data.showComplete;
    const anyOverlay = inDarkSanctuary || this.data.showAlert;
    if (anyOverlay) {
      wx.hideTabBar({ animation: false, fail() {} });
    } else {
      wx.showTabBar({ animation: false, fail() {} });
    }
    if (inDarkSanctuary) {
      wx.setNavigationBarColor({
        frontColor: '#ffffff',
        backgroundColor: '#162b1f',
        animation: { duration: 200, timingFunc: 'easeOut' },
        fail() {},
      });
    } else {
      wx.setNavigationBarColor({
        frontColor: '#000000',
        backgroundColor: '#edf3ec',
        animation: { duration: 200, timingFunc: 'easeOut' },
        fail() {},
      });
    }
  },

  openPreviewAlert() {
    this.previewStartedAt = Date.now();
    this.previewRemaining = guard.engine.settings.rest * 60000;
    this.setData({
      previewMode: true,
      showAlert: true,
      showRest: false,
      showComplete: false,
    }, () => {
      this.syncImmersionChrome();
    });
  },

  startTicker() {
    this.stopTicker();
    this.timer = setInterval(() => {
      if (this.data.previewMode && this.data.showRest) {
        this.previewRemaining = Math.max(0, this.previewRemaining - 400);
        this.render();
        if (this.previewRemaining <= 0) {
          this.onRestDone();
        }
        return;
      }
      guard.tick();
    }, 400);
    this.completeTimer = setInterval(() => guard.completeStep(), 1000);
    if (guard.engine.settings.keepScreenOn) wx.setKeepScreenOn({ keepScreenOn: true, fail() {} });
  },

  stopTicker() {
    if (this.timer) clearInterval(this.timer);
    if (this.completeTimer) clearInterval(this.completeTimer);
    this.timer = null;
    this.completeTimer = null;
  },

  // ---------- 25fps 高帧率 SVG 三色 4-2-6 呼吸波形驱动（零 Canvas 依赖） ----------
  syncBreathLoop() {
    const theme = guard.currentTheme();
    if (this.data.showRest && !this.data.restMinimized && theme && theme.hasBreath) {
      this.updateBreathFrame();
      if (!this.breathTimer) {
        this.breathTimer = setInterval(() => this.updateBreathFrame(), 45);
      }
    } else {
      this.stopBreathLoop();
    }
  },

  stopBreathLoop() {
    if (this.breathTimer) {
      clearInterval(this.breathTimer);
      this.breathTimer = null;
    }
    if (this.data.haloInlineStyle) {
      this.setData({ haloInlineStyle: '' });
    }
  },

  updateBreathFrame() {
    const startedAt = this.data.previewMode ? (this.previewStartedAt || Date.now()) : guard.engine.restStartedAt;
    const elapsedSec = Math.max(0, (Date.now() - startedAt) / 1000);
    const cycle = elapsedSec % 12;
    const hNow = breathElevation(cycle);

    // 精确对应 360x108 SVG 坐标：x: 20 -> 340, y: 86 - hNow * 62
    const curX = 20 + (cycle / 12) * 320;
    const curY = 86 - hNow * 62;
    const xp = Number(((curX / 360) * 100).toFixed(2));
    const yp = Number(((curY / 108) * 100).toFixed(2));
    const dropH = Number((((88 - curY) / 108) * 100).toFixed(2));

    let seg = 'inhale';
    let label = '';
    if (cycle < 4) {
      seg = 'inhale';
      label = `慢慢吸气 · ${Math.ceil(4 - cycle)} 秒`;
    } else if (cycle < 6) {
      seg = 'hold';
      label = `轻轻屏息 · ${Math.ceil(6 - cycle)} 秒`;
    } else {
      seg = 'exhale';
      label = `缓缓呼出 · ${Math.ceil(12 - cycle)} 秒`;
    }
    const pal = BREATH_COLORS[seg];
    const haloScale = (0.72 + hNow * 0.46).toFixed(3);
    const haloOp = (0.36 + hNow * 0.6).toFixed(3);

    this.setData({
      breathSeg: seg,
      breathLabel: label,
      waveClipPct: xp,
      orbXPct: xp,
      orbYPct: yp,
      dropHPct: Math.max(1.5, dropH),
      haloSizeRpx: Math.round(36 + hNow * 28),
      orbCoreColor: pal.orb,
      orbHaloColor: pal.halo,
      orbDropColor: pal.drop,
      haloInlineStyle: `transform: scale(${haloScale}); opacity: ${haloOp}; background: ${pal.bgHalo};`,
    });
  },

  render() {
    const eng = guard.engine;
    const theme = guard.currentTheme();
    const workMs = eng.settings.work * 60000;
    const restMs = eng.settings.rest * 60000;
    const phase = eng.phase;
    const nudging = phase === 'working' && eng.remaining <= 30000 && eng.remaining > 0;
    const visualPhase = nudging ? 'nudge' : phase;

    let statusText = `每 ${eng.settings.work} 分钟提醒休息 ${eng.settings.rest} 分钟`;
    let timeSub = '开启后自动循环，不用反复手动打卡';
    let primaryLabel = '开启今日守护';
    let secondaryLabel = '';

    if (phase === 'working') {
      statusText = nudging ? '快到休息时间 · 顺手保存一下' : '守护中 · 安心忙你的';
      timeSub = nudging
        ? '30 秒后松松会来提醒你歇会儿'
        : this.data.showExactSeconds
          ? '点时间可切回柔和分钟显示'
          : '后提醒你歇一下 · 点时间可看秒数';
      primaryLabel = '开会暂停';
      secondaryLabel = '现在歇一下';
    } else if (phase === 'meeting') {
      statusText = '开会勿扰 · 已静音';
      timeSub = eng.resumeAt ? this.fmtResumeLabel(eng.resumeAt) : '放心开会，散会后点下方继续';
      primaryLabel = '散会了，继续守护';
    } else if (phase === 'alert') {
      statusText = '到点啦 · 该歇一下';
      timeSub = `${theme.name}：${theme.cue}`;
      primaryLabel = `跟着歇 ${eng.settings.rest} 分钟`;
      secondaryLabel = '5 分钟后';
    } else if (phase === 'snoozed') {
      statusText = '稍后再提醒';
      timeSub = '5 分钟后再轻声叫你休息';
      primaryLabel = '现在就去歇一下';
      secondaryLabel = '开会暂停';
    } else if (phase === 'resting') {
      statusText = `休息中 · ${theme.name}`;
      timeSub = theme.cue;
      primaryLabel = '展开沉浸休息画面';
      secondaryLabel = '歇好了';
    } else if (phase === 'complete') {
      statusText = '充电完成';
      timeSub = '准备进入下一轮守护';
      primaryLabel = '立刻开启下一轮';
    }

    // 与网页版 1:1 时间显示逻辑
    const minsLeft = Math.max(1, Math.ceil(eng.remaining / 60000));
    const nearEnd = eng.remaining <= 60000;
    let timeMain = String(eng.settings.work);
    let timeUnit = '分钟';

    if (phase === 'idle') {
      timeMain = String(eng.settings.work);
      timeUnit = '分钟';
    } else if (phase === 'working') {
      if (this.data.showExactSeconds || nearEnd) {
        timeMain = fmtClock(eng.remaining);
        timeUnit = '';
      } else {
        timeMain = `约 ${minsLeft}`;
        timeUnit = '分钟';
      }
    } else if (phase === 'meeting') {
      timeMain = '静音中';
      timeUnit = '';
    } else if (phase === 'snoozed') {
      const sLeft = Math.max(0, eng.resumeAt - Date.now());
      timeMain = fmtClock(sLeft);
      timeUnit = '';
    } else if (phase === 'alert') {
      timeMain = '到点啦';
      timeUnit = '';
    } else if (phase === 'resting') {
      timeMain = fmtClock(eng.remaining);
      timeUnit = '';
    }

    const total = phase === 'resting' || phase === 'alert' ? restMs : workMs;
    const frac = phase === 'idle' ? 1 : total > 0 ? Math.max(0, Math.min(1, eng.remaining / total)) : 1;
    const dialSvg = buildDialSvg(frac, phase, nudging);

    const resumeLabel = this.fmtResumeLabel(eng.resumeAt);
    const mainPineState = this.swapPreviewState
      || (nudging ? 'nudge' : phase === 'resting' ? `rest-${theme.id}` : phase === 'snoozed' ? 'working' : phase);

    const todayCount = guard.todayCount();
    const dotCount = Math.min(8, todayCount);
    const dotList = [];
    for (let i = 0; i < dotCount; i++) dotList.push(i);

    const groveVM = guard.groveViewModel();
    const grovePill = guard.grovePill();
    const showGrovePill = !this.data.previewMode;

    const patch = {
      phase,
      visualPhase,
      mainPineState,
      statusText,
      timeMain,
      timeUnit,
      timeSub,
      dialSvg,
      primaryLabel,
      secondaryLabel,
      theme,
      meetingMode: eng.meetingMode,
      meetingMinutes: eng.meetingMinutes,
      resumeLabel,
      snoozeCount: eng.snoozeCount,
      todayCount: Math.max(1, todayCount),
      todayLabel: todayCount > 0
        ? (groveVM.treeCount > 0
          ? `今天已放青松 ${todayCount} 次 · 林间 ${groveVM.treeCount} 棵松`
          : `今天已放青松 ${todayCount} 次`)
        : '今天还没歇过',
      grovePillText: showGrovePill ? grovePill.text : '',
      grovePillNewTree: showGrovePill && grovePill.isNewTree,
      dotList,
      coneList: new Array(Math.min(8, Math.max(1, todayCount))).fill('🌲'),
      settings: { work: eng.settings.work, rest: eng.settings.rest },
      completeCountdown: eng.completeCountdown,
    };

    if (this.data.showRest && (!this.data.restMinimized || this.data.previewMode)) {
      Object.assign(patch, this.buildRestGuide(eng, theme));
    }

    this.setData(patch);
    wx.setNavigationBarTitle({
      title: this.data.showRest
        ? `${patch.restClock || fmtClock(eng.remaining)} 休息中 · 放青松`
        : phase === 'working'
          ? `放青松 · ${minsLeft}m`
          : '放青松',
    });
  },

  fmtResumeLabel(ts) {
    if (!ts) return '散会后手动恢复';
    const d = new Date(ts);
    const dayWord = store.dateKey(d) === store.todayKey() ? '今天' : '明天';
    return `${dayWord} ${store.pad(d.getHours())}:${store.pad(d.getMinutes())} 自动恢复`;
  },

  buildRestGuide(eng, theme) {
    const startedAt = this.data.previewMode ? (this.previewStartedAt || Date.now()) : eng.restStartedAt;
    const rem = this.data.previewMode ? (this.previewRemaining || eng.settings.rest * 60000) : eng.remaining;
    const elapsedSec = Math.max(0, (Date.now() - startedAt) / 1000);
    const stepIdx = Math.min(theme.steps.length - 1, Math.floor(elapsedSec / 25) % theme.steps.length);
    const patch = {
      restClock: fmtClock(rem),
      restStep: theme.steps[stepIdx],
    };
    if (theme.hasEyeTimer) {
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

  onToggleSound() {
    audio.toggle();
  },

  onPrimary() {
    const phase = guard.engine.phase;
    if (phase === 'idle') guard.startGuard(true);
    else if (phase === 'working') guard.enterMeetingPause();
    else if (phase === 'meeting') guard.resumeFromMeeting(false);
    else if (phase === 'snoozed' || phase === 'alert') guard.startRest();
    else if (phase === 'resting') {
      this.setData({ showRest: true, restMinimized: false }, () => {
        this.syncImmersionChrome();
        this.syncBreathLoop();
      });
    } else if (phase === 'complete') guard.completeNext();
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
    if (guard.engine.phase !== 'working') return;
    this.setData({ showExactSeconds: !this.data.showExactSeconds });
    this.render();
  },

  onScreenTap() {
    if (this.data.showRest || this.data.showAlert || guard.engine.phase === 'resting') return;
    if (this.babyTapTimer) clearTimeout(this.babyTapTimer);
    this.setData({ isBabyTap: false }, () => {
      this.setData({ isBabyTap: true });
    });
    this.babyTapTimer = setTimeout(() => {
      this.setData({ isBabyTap: false });
    }, 780);
  },

  onPoke() {
    const eng = guard.engine;
    // 休息中（如收起画面回到首页时）点松松直接无痕切换休息动作
    if (eng.phase === 'resting') {
      guard.swapTheme();
      this.setData({ pokeLine: '', isPoked: false }, () => {
        this.setData({ isPoked: true });
        this.render();
      });
      if (this.pokeTimer) clearTimeout(this.pokeTimer);
      this.pokeTimer = setTimeout(() => this.setData({ isPoked: false }), 900);
      return;
    }
    const nudging = eng.phase === 'working' && eng.remaining <= 30000;
    const key = nudging ? 'nudge' : eng.phase === 'complete' ? 'idle' : eng.phase;
    const lines = POKE_LINES[key] || POKE_LINES.idle;
    const line = lines[Math.floor(Math.random() * lines.length)];
    this.setData({ pokeLine: line, isPoked: false }, () => {
      this.setData({ isPoked: true });
    });
    if (this.pokeTimer) clearTimeout(this.pokeTimer);
    this.pokeTimer = setTimeout(() => this.setData({ pokeLine: '', isPoked: false }), 2300);
  },

  onSwapTheme() {
    guard.swapTheme();
    const t = guard.currentTheme();
    if (this.data.previewMode && this.data.showRest) {
      this.previewStartedAt = Date.now();
    }
    if (!this.data.showRest && !this.data.showAlert) {
      this.swapPreviewState = `rest-${t.id}`;
      this.setData({ swapPop: true, isPoked: true });
      this.render();
      if (this.swapPreviewTimer) clearTimeout(this.swapPreviewTimer);
      this.swapPreviewTimer = setTimeout(() => {
        this.swapPreviewState = '';
        this.setData({ swapPop: false, isPoked: false });
        this.render();
      }, 1600);
    } else {
      this.render();
      this.syncBreathLoop();
    }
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
    if (this.data.previewMode) {
      this.previewStartedAt = Date.now();
      this.previewRemaining = guard.engine.settings.rest * 60000;
      this.setData({ showAlert: false, showRest: true }, () => {
        this.syncImmersionChrome();
        this.render();
        this.syncBreathLoop();
      });
      return;
    }
    guard.startRest();
  },

  onAlertSnooze() {
    if (this.data.previewMode) {
      this.closePreview();
      return;
    }
    guard.snoozeAlert();
  },

  onAlertSkip() {
    if (this.data.previewMode) {
      this.closePreview();
      return;
    }
    guard.skipBreak();
  },

  onAlertClose() {
    if (this.data.previewMode) {
      this.closePreview();
      return;
    }
    guard.snoozeAlert();
  },

  closePreview() {
    this.stopBreathLoop();
    this.setData({ previewMode: false, showAlert: false, showRest: false, showComplete: false }, () => {
      this.syncImmersionChrome();
      wx.showToast({ title: '预览已结束，不影响当前计时', icon: 'none' });
    });
  },

  onNudgeMeeting() {
    guard.enterMeetingPause();
    guard.setMeetingAutoResume('min', 30);
  },

  onRestDone() {
    if (this.data.previewMode) {
      this.stopBreathLoop();
      this.setData({
        showRest: false,
        showComplete: true,
        confettiList: buildConfetti(),
        completeLine: guard.currentTheme().doneLine || '精神回来了，肩膀和眼睛谢谢你',
      }, () => {
        this.syncImmersionChrome();
      });
      return;
    }
    guard.completeRest(false);
  },

  onRestMinimize() {
    if (this.data.previewMode) {
      this.closePreview();
      return;
    }
    this.stopBreathLoop();
    this.setData({ showRest: false, restMinimized: true }, () => {
      this.syncImmersionChrome();
      wx.showToast({ title: '已在后台继续休息倒计时', icon: 'none' });
    });
  },

  onCompleteNext() {
    if (this.data.previewMode) {
      this.closePreview();
      return;
    }
    guard.completeNext();
  },

  onCompletePause() {
    guard.completePause();
  },

  noop() {},
});
