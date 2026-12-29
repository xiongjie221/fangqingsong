const guard = require('../../core/engine');
const store = require('../../core/store');
const groveCore = require('../../core/grove');
const { UI_SVGS } = require('../../core/svg-assets');

const WEEK_LABELS = ['日', '一', '二', '三', '四', '五', '六'];

Page({
  data: {
    uiSvgs: UI_SVGS,
    weekTotal: 0,
    warmNote: '从今天第一颗小松果开始吧',
    days: [],
    stageBadge: '🌫️ 晨雾空地',
    summaryText: '还没种下松树 · 歇过 0 次',
    forestSvg: '',
    stageCopy: '',
    progressText: '',
    coneSlots: [false, false, false],
    milestones: [],
    prefTopName: '',
    prefInsight: '',
    prefShowBars: false,
    prefItems: [],
    prefChips: [],
    prefLegacy: false,
    whisper: '',
  },

  onShow() {
    wx.showTabBar({ animation: false, fail() {} });
    this.render();
  },

  onHide() {
    this.clearWhisper();
  },

  onUnload() {
    this.clearWhisper();
  },

  clearWhisper() {
    if (this.whisperTimer) clearTimeout(this.whisperTimer);
    this.whisperTimer = null;
    if (this.data.whisper) this.setData({ whisper: '' });
  },

  showWhisper(text) {
    if (this.whisperTimer) clearTimeout(this.whisperTimer);
    this.setData({ whisper: text });
    this.whisperTimer = setTimeout(() => this.setData({ whisper: '' }), 2200);
  },

  onTapForest() {
    const lines = this.vm ? this.vm.whispers : groveCore.GROVE_WHISPERS.empty;
    this.showWhisper(lines[Math.floor(Math.random() * lines.length)]);
  },

  onTapMilestone(event) {
    const index = Number(event.currentTarget.dataset.index);
    const ms = this.data.milestones[index];
    if (!ms || !ms.unlocked) return;
    this.showWhisper(ms.unlockedText);
  },

  render() {
    const now = new Date();
    const days = [];
    for (let offset = 6; offset >= 0; offset -= 1) {
      const day = new Date(now.getFullYear(), now.getMonth(), now.getDate() - offset);
      const key = store.dateKey(day);
      const count = guard.engine.restDays[key] || 0;
      days.push({
        key,
        count,
        label: offset === 0 ? '今' : WEEK_LABELS[day.getDay()],
        isToday: offset === 0,
      });
    }
    const weekTotal = guard.weekTotal();
    const warmNote = weekTotal >= 10
      ? '节奏很棒，照顾好自己 ✨'
      : weekTotal > 0
        ? '每一次停下来都很值得'
        : '从今天第一颗小松果开始吧';

    const vm = guard.groveViewModel();
    this.vm = vm;
    const pref = vm.preference;

    this.setData({
      days,
      weekTotal,
      warmNote,
      stageBadge: `${vm.stage.badgeIcon} ${vm.stage.name}`,
      summaryText: vm.summaryText,
      forestSvg: groveCore.forestSvg(vm),
      stageCopy: vm.stage.copy,
      progressText: vm.progressText,
      coneSlots: [0, 1, 2].map((index) => index < vm.sproutStep),
      milestones: vm.milestones,
      prefTopName: pref.topTheme ? pref.topTheme.name : '',
      prefInsight: pref.insightCopy,
      prefShowBars: pref.mode === 'active',
      prefItems: pref.items,
      prefChips: pref.mode === 'active' ? [] : pref.items.map((item) => item.name),
      prefLegacy: pref.hasLegacyGap,
    });
  },
});
