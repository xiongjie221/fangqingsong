// 放青松 · 6 个零决策成本休息微动作（与桌面版 v2 同源）
const THEMES = [
  {
    id: 'stretch',
    name: '伸个懒腰',
    cue: '放下手机，站起来把双臂高高举过头顶',
    doneLine: '背脊舒展开了，僵硬的肩膀轻轻松松',
    image: '/assets/theme-stretch.png',
    steps: [
      '放下鼠标，双脚踩稳地面慢慢站起来',
      '十指交叉举过头顶，像刚醒来一样舒展背部',
      '缓缓放下双臂，把肩膀自然沉下来',
    ],
  },
  {
    id: 'water',
    name: '喝口水',
    cue: '起身接杯温水，小口慢慢喝润润喉咙',
    doneLine: '补足了水分，整个人都清爽起来啦',
    image: '/assets/theme-water.png',
    steps: [
      '拿起身边的杯子，没有水就起身去接一杯',
      '小口慢慢喝两口温水，感受喉咙放松下来',
      '趁站着顺便活动一下脚踝再坐回工位',
    ],
  },
  {
    id: 'far',
    name: '看远处',
    cue: '望向窗外最远的地方，给眼睛 20 秒彻底松绑',
    doneLine: '眼睛脱离屏幕歇了一会儿，看字更清亮啦',
    image: '/assets/theme-far.png',
    hasEyeTimer: true,
    steps: [
      '把视线从屏幕移开，望向窗外最远的建筑或树梢',
      '保持远眺并轻轻眨几次眼，让睫状肌彻底松开',
      '太棒了，让视线在远处再多停留一会儿吧',
    ],
  },
  {
    id: 'shoulder',
    name: '转转肩颈',
    cue: '双肩慢慢向后画大圈，脖子轻柔左右舒展',
    doneLine: '肩颈松软了不少，把紧绷都甩掉啦',
    image: '/assets/theme-shoulder.png',
    steps: [
      '双肩向上轻轻耸起，再慢慢向后画圆沉下去',
      '下巴微收，头轻轻倒向左侧，感受右颈拉伸',
      '换另一侧轻柔拉伸，动作慢一点，不用用力',
    ],
  },
  {
    id: 'eye',
    name: '闭眼养神',
    cue: '轻轻闭上眼，跟着呼吸光环把紧绷吐出去',
    doneLine: '呼吸慢下来了，眼睛和大脑都轻盈了不少',
    image: '/assets/theme-eye.png',
    hasBreath: true,
    steps: [
      '把掌心搓热，轻轻虚盖在闭上的眼睛上',
      '跟着三色波形：薄荷青吸气 · 暖金屏息 · 湖蓝呼气',
      '什么都不用想，这几分钟只属于你自己',
    ],
  },
  {
    id: 'walk',
    name: '走两步',
    cue: '离开座位慢走一小圈，让久坐的腰背透透气',
    doneLine: '活动开筋骨，血气通畅精神满格',
    image: '/assets/theme-walk.png',
    steps: [
      '离开椅子，在屋里或走廊慢悠悠走上一小圈',
      '走的时候顺手甩甩手腕，别低头看手机哦',
      '顺路看看窗外天色，再神清气爽地回来',
    ],
  },
  {
    id: 'squat',
    name: '做几个深蹲',
    cue: '离开椅子慢慢蹲下再站起，唤醒久坐沉睡的下半身',
    doneLine: '腿脚热乎起来了，全身血液都畅快循环啦',
    steps: [
      '双脚分开与肩同宽，脚尖自然朝外踩稳地面',
      '像身后有把隐形椅子，臀部向后慢慢蹲下再稳稳站起',
      '按自己的节奏轻轻做 8～10 个，不用追求蹲太深',
    ],
  },
];

const POKE_LINES = {
  idle: ['点下方开启，我来替你记着歇息', '今天也别坐太久呀 🌲', '准备好了随时叫我'],
  working: ['我在安静守着呢，专心忙你的', '肩膀悄悄沉下来一点哦', '别戳啦，快到点我就叫你放风', '记得偶尔眨眨眼 👀'],
  nudge: ['马上就能歇一下啦，先存个档吧', '最后半分钟，准备伸懒腰~'],
  meeting: ['嘘…我乖乖静音等你散会', '开会辛苦啦，散会记得点我回来', 'zZz…会议勿扰模式中'],
  resting: ['再多松弛一会儿，事情跑不掉的 🌲'],
};

function smartInitialThemeIndex() {
  const hour = new Date().getHours();
  if (hour < 12) return Math.random() < 0.5 ? 1 : 2;
  if (hour < 17) return [0, 3, 6][Math.floor(Math.random() * 3)];
  return [4, 5, 6][Math.floor(Math.random() * 3)];
}

module.exports = { THEMES, POKE_LINES, smartInitialThemeIndex };
