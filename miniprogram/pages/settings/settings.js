const guard = require('../../core/engine');
const store = require('../../core/store');

Page({
  data: {
    settings: { work: 25, rest: 5, vibrate: true, keepScreenOn: false },
    clearArmed: false,
  },

  onShow() {
    this.setData({ settings: Object.assign({}, guard.engine.settings), clearArmed: false });
  },

  onHide() {
    if (this.armTimer) clearTimeout(this.armTimer);
    this.setData({ clearArmed: false });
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
