const guard = require('../../core/engine');
const store = require('../../core/store');
const audio = require('../../core/audio');

Page({
  data: {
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

  onStep(event) {
    const { field, delta } = event.currentTarget.dataset;
    const limits = field === 'work' ? [1, 120] : [1, 30];
    const next = store.clampInt(guard.engine.settings[field] + Number(delta), limits[0], limits[1], guard.engine.settings[field]);
    guard.applySettings({ [field]: next });
    this.setData({ settings: Object.assign({}, guard.engine.settings) });
    wx.showToast({ title: '下一轮守护开始生效', icon: 'none', duration: 1200 });
  },

  onSwitch(event) {
    const field = event.currentTarget.dataset.field;
    guard.applySettings({ [field]: event.detail.value });
    this.setData({ settings: Object.assign({}, guard.engine.settings) });
    if (field === 'keepScreenOn') {
      wx.setKeepScreenOn({ keepScreenOn: event.detail.value, fail() {} });
    }
  },

  onClear() {
    if (!this.data.clearArmed) {
      this.setData({ clearArmed: true });
      this.armTimer = setTimeout(() => this.setData({ clearArmed: false }), 3000);
      return;
    }
    if (this.armTimer) clearTimeout(this.armTimer);
    guard.clearRecords();
    this.setData({ clearArmed: false });
    wx.showToast({ title: '松林小记已清空', icon: 'none' });
  },
});
