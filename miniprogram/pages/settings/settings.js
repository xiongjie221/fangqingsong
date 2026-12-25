const guard = require('../../core/engine');
const store = require('../../core/store');
const audio = require('../../core/audio');
const { UI_SVGS } = require('../../core/svg-assets');

Page({
  data: {
    uiSvgs: UI_SVGS,
    settings: { work: 25, rest: 5, vibrate: true, keepScreenOn: false, soundScene: 'birds', ambientVol: 60 },
    audioState: audio.getState(),
    clearArmed: false,
  },

  onLoad() {
    this.unsubAudio = audio.on((audioState) => {
      this.setData({ audioState });
    });
  },

  onShow() {
    wx.showTabBar({ animation: false, fail() {} });
    const s = Object.assign({}, guard.engine.settings);
    audio.init(s.soundScene, s.ambientVol);
    this.setData({ settings: s, audioState: audio.getState(), clearArmed: false });
  },

  onHide() {
    if (this.armTimer) clearTimeout(this.armTimer);
    this.setData({ clearArmed: false });
  },

  onUnload() {
    if (this.unsubAudio) this.unsubAudio();
  },

  onSelectScene(event) {
    const scene = event.currentTarget.dataset.scene;
    if (!scene) return;
    guard.applySettings({ soundScene: scene });
    audio.switchScene(scene);
    this.setData({ settings: Object.assign({}, guard.engine.settings) });
  },

  onToggleSound() {
    audio.toggle();
  },

  onVolumeChange(event) {
    const vol = audio.setVolume(event.detail.value);
    guard.applySettings({ ambientVol: vol });
    this.setData({ settings: Object.assign({}, guard.engine.settings) });
  },

  onSelectPreset(event) {
    const work = Number(event.currentTarget.dataset.work);
    const rest = Number(event.currentTarget.dataset.rest);
    guard.applySettings({ work, rest });
    this.setData({ settings: Object.assign({}, guard.engine.settings) });
    wx.showToast({ title: `已切换节奏：每 ${work} 分钟休息 ${rest} 分钟`, icon: 'none' });
  },

  onStep(event) {
    const { field, delta } = event.currentTarget.dataset;
    const limits = field === 'work' ? [1, 120] : [1, 30];
    const next = store.clampInt(guard.engine.settings[field] + Number(delta), limits[0], limits[1], guard.engine.settings[field]);
    guard.applySettings({ [field]: next });
    this.setData({ settings: Object.assign({}, guard.engine.settings) });
    wx.showToast({ title: '节奏已更新，下一轮生效', icon: 'none', duration: 1200 });
  },

  onSwitch(event) {
    const field = event.currentTarget.dataset.field;
    guard.applySettings({ [field]: event.detail.value });
    this.setData({ settings: Object.assign({}, guard.engine.settings) });
    if (field === 'keepScreenOn') {
      wx.setKeepScreenOn({ keepScreenOn: event.detail.value, fail() {} });
    }
  },

  onPreviewAlert() {
    const app = getApp();
    if (app && app.globalData) {
      app.globalData.triggerPreviewAlert = true;
    }
    wx.switchTab({ url: '/pages/index/index' });
  },

  onClear() {
    if (!this.data.clearArmed) {
      this.setData({ clearArmed: true });
      this.armTimer = setTimeout(() => this.setData({ clearArmed: false }), 3500);
      return;
    }
    if (this.armTimer) clearTimeout(this.armTimer);
    guard.clearRecords();
    this.setData({ clearArmed: false });
    wx.showToast({ title: '松林小记已清空', icon: 'none' });
  },
});
