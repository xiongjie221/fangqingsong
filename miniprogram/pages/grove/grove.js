const guard = require('../../core/engine');
const store = require('../../core/store');
const { UI_SVGS } = require('../../core/svg-assets');

const WEEK_LABELS = ['日', '一', '二', '三', '四', '五', '六'];

Page({
  data: {
    uiSvgs: UI_SVGS,
    weekTotal: 0,
    warmNote: '从今天第一颗小松果开始吧',
    days: [],
  },

  onShow() {
    wx.showTabBar({ animation: false, fail() {} });
    this.render();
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
    this.setData({ days, weekTotal, warmNote });
  },
});
