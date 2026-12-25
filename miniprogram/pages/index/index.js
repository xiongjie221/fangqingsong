const guard = require('../../core/engine');
const store = require('../../core/store');
const audio = require('../../core/audio');
const { POKE_LINES } = require('../../core/themes');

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

const BREATH_COLORS = {
  inhale: { orb: '#dcffec', halo: 'rgba(94, 224, 168, 0.38)', drop: '#5ee0a8' },
  hold: { orb: '#fff8db', halo: 'rgba(242, 214, 133, 0.4)', drop: '#f2d685' },
  exhale: { orb: '#e0f5ff', halo: 'rgba(126, 198, 232, 0.36)', drop: '#7ec6e8' },
};

Page({
  data: {
    phase: 'idle',
    mainPineState: 'idle',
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
    breathLabel: '慢慢吸气 · 4 秒',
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
        this.stopWaveLoop();
        this.setData({ showAlert: true, showRest: false, showComplete: false });
      } else if (event === 'complete') {
        this.stopWaveLoop();
        this.setData({
          showComplete: true,
          showAlert: false,
          showRest: false,
          completeLine: (guard.engine.lastThemeDone || {}).doneLine || '精神回来了，肩膀和眼睛谢谢你',
        });
      } else if (event === 'phase') {
        const phase = guard.engine.phase;
        if (phase === 'resting') {
          this.setData({ showRest: true, showAlert: false, showComplete: false, restMinimized: false }, () => {
            this.syncWaveLoop();
          });
        } else if (phase !== 'alert' && phase !== 'complete') {
          this.stopWaveLoop();
          this.setData({ showAlert: false, showRest: false, showComplete: false });
        }
      } else if (event === 'theme') {
        this.syncWaveLoop();
      }
      this.render();
    });
    this.setData({ audioState: audio.getState() });
    this.render();
  },

  onShow() {
    guard.tick();
    this.startTicker();
    this.setData({ audioState: audio.getState() });
    this.render();
    this.syncWaveLoop();
  },

  onHide() {
    this.stopTicker();
    this.stopWaveLoop();
  },

  onUnload() {
    this.stopTicker();
    this.stopWaveLoop();
    if (this.unsubscribe) this.unsubscribe();
    if (this.unsubAudio) this.unsubAudio();
  },

  startTicker() {
    this.stopTicker();
    this.timer = setInterval(() => guard.tick(), 400);
    this.completeTimer = setInterval(() => guard.completeStep(), 1000);
    if (guard.engine.settings.keepScreenOn) wx.setKeepScreenOn({ keepScreenOn: true, fail() {} });
  },

  stopTicker() {
    if (this.timer) clearInterval(this.timer);
    if (this.completeTimer) clearInterval(this.completeTimer);
    this.timer = null;
    this.completeTimer = null;
  },

  // ---------- Canvas 2D 三色同频 4-2-6 呼吸训练波形 ----------
  syncWaveLoop() {
    const theme = guard.currentTheme();
    if (this.data.showRest && !this.data.restMinimized && theme && theme.hasBreath) {
      this.startWaveLoop();
    } else {
      this.stopWaveLoop();
    }
  },

  startWaveLoop() {
    if (this.waveTimer) return;
    this.breathCanvasNode = null;
    this.breathCtx = null;
    const query = wx.createSelectorQuery();
    query.select('#breathCanvas').fields({ node: true, size: true }).exec((res) => {
      if (!res || !res[0] || !res[0].node) return;
      const canvas = res[0].node;
      const dpr = wx.getWindowInfo ? wx.getWindowInfo().pixelRatio : 2;
      const w = res[0].width || 300;
      const h = res[0].height || 75;
      canvas.width = w * dpr;
      canvas.height = h * dpr;
      const ctx = canvas.getContext('2d');
      ctx.scale(dpr, dpr);
      this.breathCanvasNode = canvas;
      this.breathCtx = ctx;
      this.breathW = w;
      this.breathH = h;
      this.drawBreathWave();
      this.waveTimer = setInterval(() => this.drawBreathWave(), 40);
    });
  },

  stopWaveLoop() {
    if (this.waveTimer) {
      clearInterval(this.waveTimer);
      this.waveTimer = null;
    }
    this.breathCtx = null;
    this.breathCanvasNode = null;
  },

  drawBreathWave() {
    const ctx = this.breathCtx;
    if (!ctx) return;
    const w = this.breathW;
    const h = this.breathH;
    const x0 = 14;
    const waveW = w - 28;
    const baseY = h - 14;
    const amp = h - 30;

    const elapsedSec = Math.max(0, (Date.now() - guard.engine.restStartedAt) / 1000);
    const cycle = elapsedSec % 12;
    const hNow = breathElevation(cycle);
    const curX = x0 + (cycle / 12) * waveW;
    const curY = baseY - hNow * amp;
    const seg = cycle < 4 ? 'inhale' : cycle < 6 ? 'hold' : 'exhale';
    const pal = BREATH_COLORS[seg];

    ctx.clearRect(0, 0, w, h);

    // 4s / 6s 节点参考虚线
    ctx.save();
    ctx.setLineDash([3, 4]);
    ctx.lineWidth = 1;
    ctx.strokeStyle = 'rgba(240, 212, 132, 0.24)';
    ctx.beginPath();
    ctx.moveTo(x0 + (4 / 12) * waveW, 10);
    ctx.lineTo(x0 + (4 / 12) * waveW, baseY + 2);
    ctx.stroke();
    ctx.strokeStyle = 'rgba(126, 198, 232, 0.24)';
    ctx.beginPath();
    ctx.moveTo(x0 + (6 / 12) * waveW, 10);
    ctx.lineTo(x0 + (6 / 12) * waveW, baseY + 2);
    ctx.stroke();
    ctx.restore();

    // 三色水平渐变
    const trackGrad = ctx.createLinearGradient(x0, 0, x0 + waveW, 0);
    trackGrad.addColorStop(0, 'rgba(94, 224, 168, 0.32)');
    trackGrad.addColorStop(0.32, 'rgba(94, 224, 168, 0.32)');
    trackGrad.addColorStop(0.36, 'rgba(242, 214, 133, 0.36)');
    trackGrad.addColorStop(0.49, 'rgba(242, 214, 133, 0.36)');
    trackGrad.addColorStop(0.54, 'rgba(126, 198, 232, 0.32)');
    trackGrad.addColorStop(1, 'rgba(126, 198, 232, 0.32)');

    const activeGrad = ctx.createLinearGradient(x0, 0, x0 + waveW, 0);
    activeGrad.addColorStop(0, '#5ee0a8');
    activeGrad.addColorStop(0.32, '#6ae8b0');
    activeGrad.addColorStop(0.36, '#f2d685');
    activeGrad.addColorStop(0.49, '#f2d685');
    activeGrad.addColorStop(0.54, '#7ec6e8');
    activeGrad.addColorStop(1, '#68b6df');

    // 完整底轨
    ctx.beginPath();
    for (let i = 0; i <= 96; i++) {
      const t = (i / 96) * 12;
      const x = x0 + (t / 12) * waveW;
      const y = baseY - breathElevation(t) * amp;
      if (i === 0) ctx.moveTo(x, y);
      else ctx.lineTo(x, y);
    }
    ctx.strokeStyle = trackGrad;
    ctx.lineWidth = 2.6;
    ctx.lineCap = 'round';
    ctx.stroke();

    // 已走过区域光幕 + 点亮主轨
    const samples = Math.max(2, Math.ceil((cycle / 12) * 80));
    ctx.beginPath();
    for (let i = 0; i <= samples; i++) {
      const t = (i / samples) * cycle;
      const x = x0 + (t / 12) * waveW;
      const y = baseY - breathElevation(t) * amp;
      if (i === 0) ctx.moveTo(x, y);
      else ctx.lineTo(x, y);
    }
    ctx.strokeStyle = activeGrad;
    ctx.lineWidth = 3.6;
    ctx.lineCap = 'round';
    ctx.stroke();

    // 垂线
    ctx.beginPath();
    ctx.moveTo(curX, curY);
    ctx.lineTo(curX, baseY + 2);
    ctx.strokeStyle = pal.drop;
    ctx.globalAlpha = 0.45;
    ctx.lineWidth = 1.4;
    ctx.stroke();
    ctx.globalAlpha = 1;

    // 光晕 + 光珠
    ctx.beginPath();
    ctx.arc(curX, curY, 9 + hNow * 6, 0, Math.PI * 2);
    ctx.fillStyle = pal.halo;
    ctx.fill();

    ctx.beginPath();
    ctx.arc(curX, curY, 4.8, 0, Math.PI * 2);
    ctx.fillStyle = pal.orb;
    ctx.fill();
  },

  render() {
    const eng = guard.engine;
    const theme = guard.currentTheme();
    const workMs = eng.settings.work * 60000;
    const restMs = eng.settings.rest * 60000;
    const phase = eng.phase;
    const nudging = phase === 'working' && eng.remaining <= 30000;

    let statusText = `准备就绪 · 每 ${eng.settings.work} 分钟提醒休息`;
    let timeSub = `开启后自动每 ${eng.settings.work} 分钟温柔提醒你歇一下`;
    let primaryLabel = '开启今日守护';
    let secondaryLabel = '';
    let progress = 0;

    if (phase === 'working') {
      statusText = nudging ? '马上到点 · 准备放风' : '守护中 · 安静替你记着';
      timeSub = nudging ? '先存个档，马上就能歇一下啦' : '专心忙你的，点时间可看精确秒数';
      primaryLabel = '🔕 开会暂停';
      secondaryLabel = '现在歇一下';
      progress = 1 - eng.remaining / workMs;
    } else if (phase === 'meeting') {
      statusText = '开会勿扰 · 已静音';
      timeSub = '放心开会，散会后点下方继续';
      primaryLabel = '散会了，继续守护';
      progress = 1 - eng.remaining / workMs;
    } else if (phase === 'alert') {
      statusText = '到点啦 · 该歇一下';
      timeSub = `${theme.name}：${theme.cue}`;
      primaryLabel = `跟着歇 ${eng.settings.rest} 分钟`;
      secondaryLabel = '手头忙，5 分钟后';
      progress = 1;
    } else if (phase === 'snoozed') {
      statusText = '稍后再提醒';
      timeSub = '忙完手头的，5 分钟后再轻声叫你';
      primaryLabel = '现在就去歇一下';
      secondaryLabel = '开会暂停';
      progress = 1;
    } else if (phase === 'resting') {
      statusText = `休息中 · ${theme.name}`;
      timeSub = theme.cue;
      primaryLabel = '展开沉浸休息画面';
      secondaryLabel = '歇好了';
      progress = 1 - eng.remaining / restMs;
    } else if (phase === 'complete') {
      statusText = '充电完成';
      timeSub = '马上自动衔接下一轮守护';
      primaryLabel = '立刻开启下一轮';
      progress = 0;
    }

    let timeMain;
    let timeUnit;
    if (this.data.showExactSeconds && (phase === 'working' || phase === 'resting')) {
      timeMain = fmtClock(eng.remaining);
      timeUnit = '';
    } else if (phase === 'meeting') {
      timeMain = '静音中';
      timeUnit = '';
    } else if (phase === 'resting') {
      timeMain = fmtClock(eng.remaining);
      timeUnit = '';
    } else if (phase === 'snoozed') {
      timeMain = String(Math.max(1, Math.ceil((eng.resumeAt - Date.now()) / 60000)));
      timeUnit = '分钟后提醒';
    } else {
      timeMain = phase === 'working'
        ? `约 ${Math.max(1, Math.ceil(eng.remaining / 60000))}`
        : String(Math.max(1, Math.ceil(eng.remaining / 60000)));
      timeUnit = '分钟';
    }

    const ringColor = phase === 'meeting' || nudging ? '#c69137' : '#316f4c';
    const deg = Math.max(0, Math.min(1, progress)) * 360;
    const ringGradient = `conic-gradient(${ringColor} 0deg ${deg}deg, rgba(49,111,76,0.10) ${deg}deg 360deg)`;

    let resumeLabel = '散会后手动恢复';
    if (eng.resumeAt > 0) {
      const d = new Date(eng.resumeAt);
      const dayWord = store.dateKey(d) === store.todayKey() ? '今天' : '明天';
      resumeLabel = `${dayWord} ${store.pad(d.getHours())}:${store.pad(d.getMinutes())} 自动恢复`;
    }

    const mainPineState = this.swapPreviewState
      || (nudging ? 'nudge' : phase === 'resting' ? `rest-${theme.id}` : phase === 'snoozed' ? 'working' : phase);

    const todayCount = guard.todayCount();
    const patch = {
      phase,
      mainPineState,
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
      this.setData({ showRest: true, restMinimized: false }, () => this.syncWaveLoop());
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
    const t = guard.currentTheme();
    if (!this.data.showRest && !this.data.showAlert) {
      this.swapPreviewState = `rest-${t.id}`;
      this.render();
      if (this.swapPreviewTimer) clearTimeout(this.swapPreviewTimer);
      this.swapPreviewTimer = setTimeout(() => {
        this.swapPreviewState = '';
        this.render();
      }, 1800);
    }
    wx.showToast({ title: `已换为：${t.name}`, icon: 'none', duration: 1400 });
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

  onAlertStart() { guard.startRest(); },
  onAlertSnooze() { guard.snoozeAlert(); },
  onAlertSkip() { guard.skipBreak(); },
  onNudgeMeeting() {
    guard.enterMeetingPause();
    guard.setMeetingAutoResume('min', 30);
  },
  onRestDone() { guard.completeRest(false); },
  onRestMinimize() {
    this.stopWaveLoop();
    this.setData({ showRest: false, restMinimized: true });
  },
  onCompleteNext() { guard.completeNext(); },
  onCompletePause() { guard.completePause(); },
  noop() {},
});
