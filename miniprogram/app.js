const guard = require('./core/engine');

App({
  onLaunch() {
    guard.load();
  },
  onShow() {
    guard.tick();
  },
});
