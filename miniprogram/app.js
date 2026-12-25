const guard = require('./core/engine');

App({
  globalData: {
    triggerPreviewAlert: false,
  },
  onLaunch() {
    guard.load();
  },
  onShow() {
    guard.tick();
  },
});
