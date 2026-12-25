const guard = require('../../core/engine');
const store = require('../../core/store');

const WEEK_LABELS = ['日', '一', '二', '三', '四', '五', '六'];

Page({
  data: {
    weekTotal: 0,
    warmNote: '肩膀和眼睛会谢谢你',
    days: [],
  },

  onShow() {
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
        cones: '🌲'.repeat(Math.min(3, count)),
        label: offset === 0 ? '今天' : `周${WEEK_LABELS[day.getDay()]}`,
        isToday: offset === 0,
      });
    }
    const weekTotal = guard.weekTotal();
    let warmNote = '肩膀和眼睛会谢谢你';
    if (weekTotal >= 20) warmNote = '这周把自己照顾得非常好 🌲';
    else if (weekTotal >= 8) warmNote = '松林正在慢慢茂盛起来';
    else if (weekTotal >= 1) warmNote = '每一棵小松树都算数';
    this.setData({ days, weekTotal, warmNote });
  },
});
