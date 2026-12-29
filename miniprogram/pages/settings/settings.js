const guard = require('../../core/engine');
const store = require('../../core/store');
const audio = require('../../core/audio');
const groveCore = require('../../core/grove-core');
const { UI_SVGS } = require('../../core/svg-assets');

const BACKUP_IMPORT_HINT = '同一天会保留次数较多的那份，你的松林只会更高，不会变矮。';
const BACKUP_ERRORS = {
  empty: '先粘贴一段备份码吧',
  format: '这看起来不是放青松的备份码，请确认完整复制了 FQS1- 开头的整段',
  checksum: '备份码不完整或被改动过，请重新完整复制一次',
  decode: '备份码无法识别，请重新完整复制一次',
  version: '这份备份码来自更新的版本，请先升级放青松',
  blank: '这份备份码里还没有小记内容',
};

Page({
  data: {
    uiSvgs: UI_SVGS,
    settings: { work: 25, rest: 5, vibrate: true, keepScreenOn: false, soundScene: 'birds', ambientVol: 60 },
    audioState: audio.getState(),
    clearArmed: false,
    showExport: false,
    showImport: false,
    exportCode: '',
    exportSummary: '',
    exportCodeHeight: 150,
    exportScrollHint: false,
    importCode: '',
    importNote: BACKUP_IMPORT_HINT,
    importNoteState: '',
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
    this.setData({ clearArmed: false, showExport: false, showImport: false, exportScrollHint: false });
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

  onNumChange(event) {
    const field = event.currentTarget.dataset.field;
    const limits = field === 'work' ? [1, 120] : [1, 30];
    const next = store.clampInt(event.detail.value, limits[0], limits[1], guard.engine.settings[field]);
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
    wx.showToast({ title: '松林与小记已清空', icon: 'none' });
  },

  resetBackupPanels() {
    this.setData({
      showExport: false,
      showImport: false,
      exportCode: '',
      exportSummary: '',
      exportCodeHeight: 150,
      exportScrollHint: false,
      importCode: '',
      importNote: BACKUP_IMPORT_HINT,
      importNoteState: '',
    });
  },

  // 与网页同一算法：短码整段展开不截半行，长码封顶后框内滚动
  backupLayout(code) {
    let info = { windowWidth: 375, windowHeight: 812 };
    try {
      const got = wx.getWindowInfo ? wx.getWindowInfo() : wx.getSystemInfoSync();
      if (got && got.windowWidth) info = got;
    } catch (err) { /* 取不到就用默认机型尺寸 */ }
    const scale = info.windowWidth / 375;
    const fontSize = 11 * scale;
    const padX = 22 * scale;
    const padY = 20 * scale + 2;
    return groveCore.backupCodeLayout(code, {
      fontSize,
      lineHeight: fontSize * 1.6,
      innerWidth: (info.windowWidth - 60 * scale) - padX,
      padY,
      minHeight: 62 * scale,
      maxHeight: Math.min(fontSize * 1.6 * 6 + padY, info.windowHeight * 0.22),
    });
  },

  onCloseBackup() {
    this.resetBackupPanels();
  },

  onExportBackup() {
    const summary = groveCore.backupSummary(guard.engine.restDays, guard.engine.themeStats);
    if (summary.totalRests === 0 && summary.statsTotal === 0) {
      wx.showToast({ title: '还没有小记可以导出，先歇一回吧 🌱', icon: 'none' });
      return;
    }
    const code = groveCore.exportBackupCode(guard.engine.restDays, guard.engine.themeStats);
    const layout = this.backupLayout(code);
    this.setData({
      showExport: true,
      showImport: false,
      importCode: '',
      exportCode: code,
      exportCodeHeight: Math.round(layout.height),
      exportScrollHint: layout.scrollable,
      exportSummary: `这份备份含 ${summary.dayCount} 天小记 · 歇过 ${summary.totalRests} 次 · ${summary.treeCount} 棵松`,
    });
  },

  onCopyBackup() {
    if (!this.data.exportCode) return;
    wx.setClipboardData({
      data: this.data.exportCode,
      success: () => wx.showToast({ title: '备份码已复制，去另一台设备粘贴 🌲', icon: 'none' }),
      fail: () => wx.showToast({ title: '复制失败，请长按文本框手动复制', icon: 'none' }),
    });
  },

  onOpenImport() {
    this.setData({
      showImport: true,
      showExport: false,
      exportCode: '',
      exportScrollHint: false,
      importCode: '',
      importNote: BACKUP_IMPORT_HINT,
      importNoteState: '',
    });
  },

  onImportInput(event) {
    const patch = { importCode: event.detail.value };
    if (this.data.importNoteState === 'is-error') {
      patch.importNote = BACKUP_IMPORT_HINT;
      patch.importNoteState = '';
    }
    this.setData(patch);
  },

  onConfirmImport() {
    const parsed = groveCore.parseBackupCode(this.data.importCode);
    if (!parsed.ok) {
      this.setData({
        importNote: BACKUP_ERRORS[parsed.reason] || BACKUP_ERRORS.format,
        importNoteState: 'is-error',
      });
      return;
    }
    const merged = groveCore.mergeRecords(
      guard.engine.restDays, guard.engine.themeStats, parsed.restDays, parsed.themeStats,
    );
    guard.replaceRecords(merged.restDays, merged.themeStats);
    const after = groveCore.backupSummary(guard.engine.restDays, guard.engine.themeStats);
    const gained = merged.addedRests > 0
      ? `补进 ${merged.addedRests} 次休息，现在共 ${after.totalRests} 次 · ${after.treeCount} 棵松`
      : '这台设备的小记已是最新，松林没有变化';
    this.setData({
      importCode: '',
      importNote: `${gained} 🌲`,
      importNoteState: 'is-ok',
    });
    wx.showToast({
      title: merged.addedRests > 0 ? '小记已合并，松林长高了 🌲' : '已导入，本机记录已是最新',
      icon: 'none',
    });
  },
});
