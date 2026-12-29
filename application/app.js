(() => {
  'use strict';

  const STORAGE_KEY = 'fangqingsong.v2';
  const CIRCUMFERENCE = 2 * Math.PI * 92; // r=92 -> ~578.05
  const grove = window.GroveCore;

  const BACKUP_IMPORT_HINT = '同一天会保留次数较多的那份，你的松林只会更高，不会变矮。';
  const BACKUP_ERRORS = {
    empty: '先粘贴一段备份码吧',
    format: '这看起来不是放青松的备份码，请确认完整复制了 FQS1- 开头的整段',
    checksum: '备份码不完整或被改动过，请重新完整复制一次',
    decode: '备份码无法识别，请重新完整复制一次',
    version: '这份备份码来自更新的版本，请先升级放青松',
    blank: '这份备份码里还没有小记内容',
  };

  // 6 个零决策成本休息微动作（带专属微引导步骤与结束鼓励语）
  const THEMES = [
    {
      id: 'stretch',
      name: '伸个懒腰',
      cue: '放下鼠标，站起来把双臂高高举过头顶',
      doneLine: '背脊舒展开了，僵硬的肩膀轻轻松松',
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
      cue: '离开工位慢走一小圈，让久坐的腰背透透气',
      doneLine: '活动开筋骨，血气通畅精神满格',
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
    resting: ['再多松弛一会儿，工作跑不掉的', '点我可以换个休息动作哦'],
  };

  const DEFAULT_SETTINGS = {
    work: 25,
    rest: 5,
    notify: true,
    sound: false,
    autoStart: false,
    soundScene: 'birds', // 'birds' | 'insects' | 'rain'
    ambientVol: 60,
  };

  const SOUND_SCENES = {
    birds: { label: '晨林鸟鸣', icon: '🌲', src: './assets/audio/birds.mp3?v=14' },
    insects: { label: '夏夜虫鸣', icon: '🌙', src: './assets/audio/insects.mp3?v=14' },
    rain: { label: '松林细雨', icon: '🌧️', src: './assets/audio/rain.mp3?v=14' },
  };

  // ---------- 可编程分层动态「松松 Emoji」SVG 工厂（全状态统一单树干原画形象） ----------
  function createPineSVG(sizeClass = '') {
    return `
      <svg class="pine-emoji ${sizeClass}" viewBox="0 0 200 200" aria-hidden="true">
        <!-- 地面柔影 -->
        <ellipse class="pine-shadow" cx="104" cy="172" rx="54" ry="9.5" fill="var(--pine-ground)" />

        <!-- 落地小水花（喝口水淋雨跳跃落地时同步溅起） -->
        <g class="rain-ground-splash">
          <ellipse class="splash-ripple" cx="97" cy="171" rx="42" ry="7.5" fill="none" stroke="#85d7fc" stroke-width="2.2" />
          <g class="splash-drops" fill="#8ce0ff">
            <path class="splash-drop splash-l1" d="M66 170 Q62 164 65 161 Q69 164 66 170 Z" />
            <path class="splash-drop splash-l2" d="M72 168 Q69 162 72 159 Q75 162 72 168 Z" />
            <circle class="splash-drop splash-l3" cx="60" cy="168" r="2.2" />
            <path class="splash-drop splash-r1" d="M128 170 Q132 164 129 161 Q125 164 128 170 Z" />
            <path class="splash-drop splash-r2" d="M122 168 Q125 162 122 159 Q119 162 122 168 Z" />
            <circle class="splash-drop splash-r3" cx="134" cy="168" r="2.2" />
          </g>
        </g>

        <!-- 小红帽小树伙伴（工作/待机时依偎陪伴，还原原画向左依偎松松且完整露出小红帽与笑脸） -->
        <g class="pine-baby" filter="url(#crayon-soft)">
          <g transform="translate(9 4) rotate(-22 156 148)">
            <path d="M145 144 H165 L166 164 C166 166.5 162 167 160 165 C158 167 154 167 152 165 C150 167 144 166.5 144 164 Z" fill="var(--pine-trunk)" />
            <path d="M150 146 V164 M156 146 V164 M161 146 V164" stroke="var(--pine-trunk-dark)" stroke-width="1.2" stroke-opacity="0.5" stroke-linecap="round" />
            <path d="M155 98 C167 98 174 108 170 119 C182 123 184 141 172 148 C162 152 144 151 137 144 C129 136 134 122 143 118 C139 108 145 98 155 98 Z" fill="var(--pine-baby)" />
            <!-- 针织小红帽（戴在右上方，与原画一致） -->
            <path d="M157 90 C164 88 172 93 172 101 C167 103 157 101 152 97 C151 93 153 91 157 90 Z" fill="var(--pine-hat)" />
            <ellipse cx="166" cy="90" rx="4.2" ry="3.2" fill="#b9382c" transform="rotate(18 166 90)" />
            <g class="pine-baby-eyes">
              <circle cx="150" cy="116" r="2" fill="var(--pine-face)" />
              <circle cx="160" cy="117" r="2" fill="var(--pine-face)" />
            </g>
            <g class="pine-baby-wink">
              <circle cx="150" cy="116" r="2" fill="var(--pine-face)" />
              <path d="M157.5 117.6 Q160.2 114.4 162.8 117.6" stroke="var(--pine-face)" stroke-width="1.9" stroke-linecap="round" fill="none" />
            </g>
            <circle cx="146" cy="120" r="3" fill="var(--pine-blush)" opacity="0.68" />
            <circle cx="163" cy="121" r="3" fill="var(--pine-blush)" opacity="0.68" />
            <path d="M152.5 121.5 Q155 125 157.5 121.5" stroke="var(--pine-face)" stroke-width="1.8" fill="none" stroke-linecap="round" />
          </g>
        </g>

        <!-- 主角松松 -->
        <g class="pine-whole">
          <!-- 默认单树干（除“走两步”外所有状态均显示单棵树干，带木纹与圆润树根） -->
          <g class="pine-trunk-single" filter="url(#crayon-soft)">
            <path d="M74 143 H120 L122 167 C122 171 116 172 113 169 C110.5 172 105 172 102.5 169 C100 172 94.5 172 92 169 C89.5 172 84 172 81.5 169 C78.5 172 72 171 72 167 Z" fill="var(--pine-trunk)" />
            <path d="M81.5 146 V168 M92 146 V168 M102.5 146 V168 M113 146 V168" stroke="var(--pine-trunk-dark)" stroke-width="1.6" stroke-opacity="0.52" stroke-linecap="round" />
          </g>

          <!-- 左右树枝脚（仅在“走两步” rest-walk 时切换显示并轻盈交替散步） -->
          <g class="pine-foot-l" stroke="var(--pine-trunk)" stroke-linecap="round" fill="none">
            <path d="M84 145 C83.5 153 83 160 82.5 166.5" stroke-width="5.2" />
            <path d="M82.5 166.5 L74.5 169 M82.5 166.5 L81.5 171 M82.5 166.5 L88.5 169" stroke-width="3.5" />
          </g>
          <g class="pine-foot-r" stroke="var(--pine-trunk-dark)" stroke-linecap="round" fill="none">
            <path d="M108 145 C108.5 153 109 160 109.5 166.5" stroke-width="5.2" />
            <path d="M109.5 166.5 L103.5 169 M109.5 166.5 L110.5 171 M109.5 166.5 L117.5 169" stroke-width="3.5" />
          </g>

          <!-- 左右小树枝手臂（手腕独立分组，走两步时配合微跳节奏灵动甩手腕） -->
          <g class="pine-arm-l">
            <path d="M52 100 C37 94 27 84 20 72" stroke="var(--pine-trunk)" stroke-width="5.5" stroke-linecap="round" fill="none" />
            <g class="pine-wrist-l">
              <path d="M20 72 L13 68 M20 72 L18 63 M20 72 L26 66" stroke="var(--pine-trunk)" stroke-width="3.6" stroke-linecap="round" />
            </g>
          </g>
          <g class="pine-arm-r">
            <path d="M140 100 C155 94 165 84 172 72" stroke="var(--pine-trunk)" stroke-width="5.5" stroke-linecap="round" fill="none" />
            <g class="pine-wrist-r">
              <path d="M172 72 L179 68 M172 72 L174 63 M172 72 L166 66" stroke="var(--pine-trunk)" stroke-width="3.6" stroke-linecap="round" />
            </g>
          </g>

          <!-- 左右伸懒腰小拳头手臂（伸个懒腰专属） -->
          <g class="pine-arm-stretch-l">
            <path d="M54 100 C39 94 28 84 21 69" stroke="var(--pine-trunk)" stroke-width="6.2" stroke-linecap="round" fill="none" />
            <g transform="translate(18 64) rotate(-26)">
              <rect x="-8" y="-7" width="15" height="13" rx="6" fill="var(--pine-trunk)" />
              <path d="M-4 -6 V-1 M0 -6.5 V-1 M4 -6 V-1" stroke="var(--pine-trunk-dark)" stroke-width="1.4" stroke-linecap="round" />
              <circle cx="5.5" cy="1.5" r="3.4" fill="var(--pine-trunk)" stroke="var(--pine-trunk-dark)" stroke-width="1.1" />
            </g>
          </g>
          <g class="pine-arm-stretch-r">
            <path d="M138 100 C153 94 164 84 171 69" stroke="var(--pine-trunk)" stroke-width="6.2" stroke-linecap="round" fill="none" />
            <g transform="translate(174 64) rotate(26) scale(-1 1)">
              <rect x="-8" y="-7" width="15" height="13" rx="6" fill="var(--pine-trunk)" />
              <path d="M-4 -6 V-1 M0 -6.5 V-1 M4 -6 V-1" stroke="var(--pine-trunk-dark)" stroke-width="1.4" stroke-linecap="round" />
              <circle cx="5.5" cy="1.5" r="3.4" fill="var(--pine-trunk)" stroke="var(--pine-trunk-dark)" stroke-width="1.1" />
            </g>
          </g>

          <!-- 蓬松饱满三团云朵松树冠（还原原画上团饱满圆润、中团宽厚、下团微收比例） -->
          <g class="pine-crown">
            <path
              filter="url(#crayon-soft)"
              d="M96 24
                 C126 23 142 42 136 64
                 C135 69 132 72 128 74
                 C147 78 153 102 140 116
                 C137 119 134 121 130 122
                 C143 127 142 145 124 148
                 C112 150 82 150 70 148
                 C52 145 50 128 63 122
                 C59 120 55 118 52 115
                 C38 101 43 77 63 73
                 C58 70 54 66 53 60
                 C48 39 67 25 96 24 Z"
              fill="url(#pineGrad)"
            />

            <!-- 五官表情组（转转肩颈时支持 2.5D 左右转头视差动效） -->
            <g class="pine-face-group">
              <!-- 腮红（位于饱满上树冠内，与原画神态一致） -->
              <ellipse cx="78" cy="63" rx="7.6" ry="4.8" fill="var(--pine-blush)" opacity="0.72" />
              <ellipse cx="114" cy="64" rx="7.6" ry="4.8" fill="var(--pine-blush)" opacity="0.72" />

              <!-- 表情 A：清澈圆豆眼（支持眨眼与远眺） -->
              <g class="pine-eyes-open">
                <circle cx="85" cy="56" r="3.2" fill="var(--pine-face)" />
                <circle cx="107" cy="57" r="3.2" fill="var(--pine-face)" />
                <circle cx="84" cy="54.8" r="1" fill="#ffffff" opacity="0.82" />
                <circle cx="106" cy="55.8" r="1" fill="#ffffff" opacity="0.82" />
              </g>

              <!-- 表情 B：开心月牙眼 -->
              <g class="pine-eyes-happy">
                <path d="M79 58 Q85 51 91 58" stroke="var(--pine-face)" stroke-width="3.2" stroke-linecap="round" fill="none" />
                <path d="M101 59 Q107 52 113 59" stroke="var(--pine-face)" stroke-width="3.2" stroke-linecap="round" fill="none" />
              </g>

              <!-- 表情 C：安静闭眼 / 会议打盹 -->
              <g class="pine-eyes-sleep">
                <path d="M79 57 Q85 62.5 91 57" stroke="var(--pine-face)" stroke-width="3" stroke-linecap="round" fill="none" />
                <path d="M101 58 Q107 63.5 113 58" stroke="var(--pine-face)" stroke-width="3" stroke-linecap="round" fill="none" />
              </g>

              <!-- 表情 D：伸懒腰眯眼（无眉毛，伸到最高嘴张最大时切换为圆黑豆眼） -->
              <g class="pine-eyes-yawn">
                <path d="M78 57.2 L91 54.8" stroke="var(--pine-face)" stroke-width="3" stroke-linecap="round" fill="none" />
                <path d="M101 54.8 L114 57.2" stroke="var(--pine-face)" stroke-width="3" stroke-linecap="round" fill="none" />
              </g>

              <!-- 表情 E：歇好了俏皮单眼 Wink（左眼圆黑豆眼 + 右眼弯弯笑眼） -->
              <g class="pine-eyes-wink">
                <circle cx="85" cy="56" r="3.2" fill="var(--pine-face)" />
                <circle cx="84" cy="54.8" r="1" fill="#ffffff" opacity="0.82" />
                <path d="M101.5 58 Q107 52.2 112.5 58" stroke="var(--pine-face)" stroke-width="3.1" stroke-linecap="round" fill="none" />
              </g>

              <!-- 温柔小微笑（原画同款精致 U 型弧线） -->
              <path class="pine-mouth-smile" d="M90.5 63.5 Q96 70.5 101.5 64" stroke="var(--pine-face)" stroke-width="2.9" stroke-linecap="round" fill="none" />

              <!-- 开心张嘴大笑（喝口水淋雨专属） -->
              <g class="pine-mouth-laugh">
                <path d="M87 62 Q96 65 105 62 C106 72.5 101.5 77 96 77 C90.5 77 86 72.5 87 62 Z" fill="#d94545" />
                <ellipse cx="96" cy="73.8" rx="5.6" ry="2.8" fill="#ff8484" />
              </g>

              <!-- 伸懒腰打呵欠大张嘴（4.2s 呼吸感张合动态） -->
              <g class="pine-mouth-yawn">
                <ellipse cx="96" cy="74" rx="10.5" ry="14" fill="#9e3434" />
                <path d="M87.2 79.5 Q96 72 104.8 79.5 C103.5 85.5 100.2 88 96 88 C91.8 88 88.5 85.5 87.2 79.5 Z" fill="#ec7070" />
              </g>

              <!-- 道具：深蹲额头汗滴（与喝口水雨滴同款 #77d2fc 水滴样式，落下消失循环） -->
              <g class="pine-prop-sweat">
                <path d="M118 39 Q122 46.8 118 50.8 Q114 46.8 118 39 Z" fill="#77d2fc" />
              </g>
            </g>

            <!-- 头顶微溅水花星点（随松松一起跳跃） -->
            <g class="pine-crown-water">
              <g class="crown-sparks" stroke="#a6e6ff" stroke-width="2" stroke-linecap="round">
                <line x1="78" y1="24" x2="73" y2="20" />
                <line x1="114" y1="24" x2="119" y2="20" />
                <line x1="48" y1="68" x2="42" y2="65" />
                <line x1="142" y1="68" x2="148" y2="65" />
              </g>
            </g>

            <!-- 道具：临近休息的小嫩芽 -->
            <g class="pine-prop-sprout">
              <path d="M96 25 Q96 13 105 9 Q102 19 96 22" fill="#8fe082" />
              <path d="M96 25 Q95 14 86 11 Q89 20 96 22" fill="#63c778" />
            </g>
          </g>
        </g>

        <!-- 道具：喝口水的小雨云与落雨（下雨啦，松松高兴微微跳跃，落地溅起小水花） -->
        <g class="pine-prop-rain">
          <g class="rain-cloud">
            <path d="M68 15 C61 15 56 10 57 4 C58 -2 64 -5 70 -3 C74 -10 87 -12 95 -7 C103 -12 117 -10 122 -3 C129 -4 136 1 136 7 C136 12 131 15 125 15 Z" fill="#c7e6f8" opacity="0.96" />
            <path d="M74 13 C70 13 67 10 68 6 C69 2 74 0 78 2 C83 -3 92 -4 98 0 C104 -3 113 -2 117 3 C122 2 126 5 126 9 C126 12 123 13 119 13 Z" fill="#f0f9ff" opacity="0.88" />
          </g>
          <g class="rain-drops" fill="#77d2fc">
            <path class="rain-drop rd-1" d="M74 18 Q75.8 25 71.5 28.5 Q68.8 25 74 18 Z" />
            <path class="rain-drop rd-2" d="M89 19 Q90.8 26 86.5 29.5 Q83.8 26 89 19 Z" />
            <path class="rain-drop rd-3" d="M105 18 Q106.8 25 102.5 28.5 Q99.8 25 105 18 Z" />
            <path class="rain-drop rd-4" d="M120 19 Q121.8 26 117.5 29.5 Q114.8 26 120 19 Z" />
            <path class="rain-drop rd-5" d="M42 24 Q44 32 39.2 36 Q36.2 32 42 24 Z" />
            <path class="rain-drop rd-6" d="M156 24 Q158 32 153.2 36 Q150.2 32 156 24 Z" />
            <path class="rain-drop rd-7" d="M97 17 Q98.8 24 94.5 27.5 Q91.8 24 97 17 Z" />
            <path class="rain-drop rd-8" d="M25 44 Q27 52 22.2 56 Q19.2 52 25 44 Z" />
            <path class="rain-drop rd-9" d="M172 42 Q174 50 169.2 54 Q166.2 50 172 42 Z" />
          </g>
        </g>

        <!-- 道具：走两步陪散步的手绘灰色小兔（还原参考图圆长耳、粉球鼻、弯嘴笑、圆尾与黑爪印） -->
        <g class="pine-prop-bunny" filter="url(#crayon-soft)">
          <ellipse class="bunny-shadow" cx="164" cy="171.5" rx="21" ry="4" fill="var(--pine-ground)" />
          <g class="bunny-leg-b">
            <path d="M170 154 C174 157 179 161 180.5 165.5 C181.5 168.5 177.5 170 174.5 167.8 C171.5 165.5 168.5 161 167 157 Z" fill="#99a2ac" />
            <path d="M176.2 165.8 C176.5 168.2 178.8 168.8 180.4 167.2" stroke="#162019" stroke-width="1.9" stroke-linecap="round" fill="none" />
          </g>
          <g class="bunny-main">
            <path d="M150.5 141 C152.5 125.5 157.8 115.2 162.6 116 C167 116.8 165 128 158.2 142 Z" fill="#9ba4ae" />
            <path d="M143.2 141 C143.5 125 147.5 114.6 152.4 115.3 C156.8 116 155.2 127.5 150.2 142 Z" fill="#b0b8c2" />
            <circle cx="179" cy="140.5" r="5.6" fill="#b0b8c2" />
            <path d="M138.2 148.8 C137.8 142.2 143.2 137.2 150.2 138.4 C153.4 139 155.8 140.4 157.8 142.2 C163.5 138.2 173 138.5 178.5 143.8 C182.8 147.8 181.8 155.2 175.8 158.2 C169.5 161.4 159.5 161 152.5 157.8 C148.8 159.6 143.8 159.4 140.6 156.2 C138.5 154.2 138 151.4 138.2 148.8 Z" fill="#b0b8c2" />
            <circle cx="143.2" cy="144.6" r="1.4" fill="#162019" />
            <circle cx="146.8" cy="143.5" r="1.4" fill="#162019" />
            <path d="M142.6 153.2 C145.6 155.4 149.4 153.8 149.6 150" stroke="#162019" stroke-width="2.1" stroke-linecap="round" fill="none" />
            <circle cx="137.8" cy="150.4" r="3.2" fill="#ff338a" />
          </g>
          <g class="bunny-leg-f">
            <path d="M153 155 C151 159.5 148.5 163.5 148.5 166.8 C148.5 169.6 152.8 170 154.6 167.2 C156.5 164.2 157.5 159.5 158 156 Z" fill="#b0b8c2" />
            <path d="M148.8 165.8 C148.6 168.2 150.8 169 152.6 167.6" stroke="#162019" stroke-width="1.9" stroke-linecap="round" fill="none" />
          </g>
        </g>

        <!-- 道具：看远处的小白云 -->
        <g class="pine-prop-cloud">
          <path d="M32 40 C32 34 38 30 43 32 C46 26 56 26 59 32 C64 31 69 35 69 40 C69 44 65 46 61 46 H39 C35 46 32 44 32 40 Z" fill="rgba(255,255,255,0.82)" />
        </g>

        <!-- 道具：开会打盹 zzz -->
        <g class="pine-prop-zzz" fill="var(--amber)" font-weight="700">
          <text class="zzz-1" x="140" y="48" font-size="18">z</text>
          <text class="zzz-2" x="156" y="32" font-size="13">z</text>
        </g>

        <!-- 道具：开会静音小徽章 -->
        <g class="pine-prop-mute">
          <circle cx="42" cy="48" r="14" fill="var(--amber-soft)" stroke="var(--amber)" stroke-width="1.5" />
          <path d="M38 44 L43 40 V56 L38 52 H35 V44 Z" fill="var(--amber)" />
          <line x1="46" y1="44" x2="51" y2="52" stroke="var(--amber)" stroke-width="1.8" stroke-linecap="round" />
          <line x1="51" y1="44" x2="46" y2="52" stroke="var(--amber)" stroke-width="1.8" stroke-linecap="round" />
        </g>
      </svg>
    `;
  }

  // ---------- DOM 引用 ----------
  const $ = (id) => document.getElementById(id);
  const el = {
    stageCard: $('stage-card'),
    statusText: $('status-text'),
    dialStage: $('dial-stage'),
    dialArc: $('dial-arc'),
    pokeBubble: $('poke-bubble'),
    leafBurst: $('leaf-burst'),
    mainPineMount: $('main-pine-mount'),
    miniPineMount: $('mini-pine-mount'),
    alertPineMount: $('alert-pine-mount'),
    sanctuaryPineMount: $('sanctuary-pine-mount'),
    timeMain: $('time-main'),
    timeSub: $('time-sub'),
    btnPrimary: $('btn-primary'),
    btnSecondary: $('btn-secondary'),
    btnReset: $('btn-reset'),
    meetingDrawer: $('meeting-drawer'),
    meetingChips: $('meeting-chips'),
    meetingUntilRow: $('meeting-until-row'),
    meetingUntilInput: $('meeting-until-input'),
    meetingResumePreview: $('meeting-resume-preview'),
    nextCueBar: $('next-cue-bar'),
    nextCueName: $('next-cue-name'),
    btnSwapCue: $('btn-swap-cue'),
    btnOpenGrove: $('btn-open-grove'),
    todayRestLabel: $('today-rest-label'),
    coneDots: $('cone-dots'),
    btnAmbient: $('btn-ambient'),
    btnMini: $('btn-mini'),
    btnGrove: $('btn-grove'),
    btnSettings: $('btn-settings'),
    miniTime: $('mini-time'),
    miniStatus: $('mini-status'),
    miniAction: $('mini-action'),
    miniExpand: $('mini-expand'),
    overlayAlert: $('overlay-alert'),
    alertPreviewBadge: $('alert-preview-badge'),
    alertClose: $('alert-close'),
    alertPineSwap: $('alert-pine-swap'),
    alertTitle: $('alert-title'),
    alertCue: $('alert-cue'),
    snoozeNudge: $('snooze-nudge'),
    btnNudgeMeeting: $('btn-nudge-meeting'),
    alertStart: $('alert-start'),
    alertSnooze: $('alert-snooze'),
    alertSkip: $('alert-skip'),
    sanctuary: $('sanctuary'),
    sanctuaryActive: $('sanctuary-active'),
    sanctuaryComplete: $('sanctuary-complete'),
    celebrateLeaves: $('celebrate-leaves'),
    completePineMount: $('complete-pine-mount'),
    completeKicker: $('complete-kicker'),
    completeTitle: $('complete-title'),
    completeSub: $('complete-sub'),
    completeCones: $('complete-cones'),
    completeAutoNote: $('complete-auto-note'),
    completeNext: $('complete-next'),
    completePause: $('complete-pause'),
    sanctuaryBadge: $('sanctuary-badge'),
    sanctuarySound: $('sanctuary-sound'),
    sanctuarySwap: $('sanctuary-swap'),
    sanctuaryPineBtn: $('sanctuary-pine-btn'),
    breathHalo: $('breath-halo'),
    sanctuaryTitle: $('sanctuary-title'),
    sanctuaryStep: $('sanctuary-step'),
    microGuide: $('micro-guide'),
    microGuideLabel: $('micro-guide-label'),
    breathWaveWrap: $('breath-wave-wrap'),
    waveTrack: $('wave-track'),
    waveArea: $('wave-area'),
    waveMain: $('wave-main'),
    waveDrop: $('wave-drop'),
    waveOrbHalo: $('wave-orb-halo'),
    waveOrb: $('wave-orb'),
    breathTempo: $('breath-tempo'),
    microTrack: $('micro-track'),
    microFill: $('micro-fill'),
    sanctuaryClock: $('sanctuary-clock'),
    sanctuaryDone: $('sanctuary-done'),
    sanctuaryMin: $('sanctuary-min'),
    overlaySettings: $('overlay-settings'),
    settingsClose: $('settings-close'),
    overlayGrove: $('overlay-grove'),
    groveClose: $('grove-close'),
    forestStageBadge: $('forest-stage-badge'),
    forestSummary: $('forest-summary'),
    forestStageBox: $('forest-stage-box'),
    forestCanvas: $('forest-canvas'),
    forestWhisper: $('forest-whisper'),
    forestCopy: $('forest-copy'),
    forestConeSlots: $('forest-cone-slots'),
    forestProgressText: $('forest-progress-text'),
    milestoneGrid: $('milestone-grid'),
    prefTopChip: $('pref-top-chip'),
    prefInsightText: $('pref-insight-text'),
    prefBarList: $('pref-bar-list'),
    prefEmptyChips: $('pref-empty-chips'),
    prefLegacyNote: $('pref-legacy-note'),
    groveWeekTotal: $('grove-week-total'),
    groveWarmNote: $('grove-warm-note'),
    groveWeek: $('grove-week'),
    soundscapeRow: $('soundscape-row'),
    btnSoundToggleSettings: $('btn-sound-toggle-settings'),
    setAmbientVol: $('set-ambient-vol'),
    presetRow: $('preset-row'),
    setWork: $('set-work'),
    setRest: $('set-rest'),
    setNotify: $('set-notify'),
    notifyStatus: $('notify-status'),
    setSound: $('set-sound'),
    btnTestChime: $('btn-test-chime'),
    setAutostart: $('set-autostart'),
    autostartSub: $('autostart-sub'),
    btnPreviewAlert: $('btn-preview-alert'),
    btnClearData: $('btn-clear-data'),
    btnExportBackup: $('btn-export-backup'),
    btnImportBackup: $('btn-import-backup'),
    backupExportPanel: $('backup-export-panel'),
    backupExportSummary: $('backup-export-summary'),
    backupCodeOut: $('backup-code-out'),
    backupScrollHint: $('backup-scroll-hint'),
    btnCopyBackup: $('btn-copy-backup'),
    btnCloseExport: $('btn-close-export'),
    backupImportPanel: $('backup-import-panel'),
    backupCodeIn: $('backup-code-in'),
    backupImportNote: $('backup-import-note'),
    btnConfirmImport: $('btn-confirm-import'),
    btnCloseImport: $('btn-close-import'),
    completeGrovePill: $('complete-grove-pill'),
    toast: $('toast'),
  };

  // 挂载 5 处动态松松角色
  el.mainPineMount.innerHTML = createPineSVG();
  el.miniPineMount.innerHTML = createPineSVG('is-small');
  el.alertPineMount.innerHTML = createPineSVG();
  el.sanctuaryPineMount.innerHTML = createPineSVG('is-hero');
  el.completePineMount.innerHTML = createPineSVG('is-hero');

  const pines = {
    main: el.mainPineMount.querySelector('.pine-emoji'),
    mini: el.miniPineMount.querySelector('.pine-emoji'),
    alert: el.alertPineMount.querySelector('.pine-emoji'),
    sanctuary: el.sanctuaryPineMount.querySelector('.pine-emoji'),
    complete: el.completePineMount.querySelector('.pine-emoji'),
  };
  pines.complete.dataset.state = 'complete';

  // ---------- 应用状态 ----------
  let settings = { ...DEFAULT_SETTINGS };
  let restDays = {}; // { 'YYYY-MM-DD': count }
  let themeStats = {}; // { themeId: count }
  let groveWhisperTimer = null;
  let phase = 'idle'; // 'idle' | 'working' | 'meeting' | 'alert' | 'resting' | 'snoozed'
  let remaining = settings.work * 60000;
  let endsAt = 0;
  let resumeAt = 0; // 0 表示开会手动恢复
  let meetingMode = 'manual'; // 'manual' | 'min' | 'until'
  let meetingMinutes = 30;
  let snoozeCount = 0;
  let showExactSeconds = false;
  let previewMode = false;
  let previewRestRemaining = 0;
  let sanctuaryStartedAt = 0;
  let eyeChimePlayed = false;
  let waveRafId = 0;
  let completeCountdownTimer = null;
  let completeSecondsLeft = 0;
  let completeWasPreview = false;
  let clearArmTimer = null;
  let toastTimer = null;
  let pokeTimer = null;
  let swapPreviewTimer = null;
  let swapPreviewActive = false;

  // 智能挑选贴合当前时段的休息动作（零决策成本）
  function smartInitialThemeIndex() {
    const h = new Date().getHours();
    if (h < 12) return Math.random() < 0.5 ? 1 : 2; // 上午：喝口水 / 看远处
    if (h < 17) return [0, 3, 6][Math.floor(Math.random() * 3)]; // 下午：伸懒腰 / 转肩颈 / 做几个深蹲
    return [4, 5, 6][Math.floor(Math.random() * 3)]; // 傍晚：闭眼养神 / 走两步 / 做几个深蹲
  }
  let themeIndex = smartInitialThemeIndex();

  // ---------- 工具函数 ----------
  const pad = (n) => String(n).padStart(2, '0');
  const dateKey = (d) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
  const todayKey = () => dateKey(new Date());
  const currentTheme = () => THEMES[themeIndex];

  function clampInt(v, min, max, fallback) {
    const n = Math.round(Number(v));
    if (!Number.isFinite(n)) return fallback;
    return Math.min(max, Math.max(min, n));
  }

  function fmtClock(ms) {
    const sec = Math.max(0, Math.ceil(ms / 1000));
    return `${pad(Math.floor(sec / 60))}:${pad(sec % 60)}`;
  }

  function fmtTimeOfDay(ts) {
    const d = new Date(ts);
    return `${pad(d.getHours())}:${pad(d.getMinutes())}`;
  }

  function fmtResumeLabel(ts) {
    if (!ts) return '散会后手动恢复';
    const d = new Date(ts);
    const dayWord = dateKey(d) === todayKey() ? '今天' : '明天';
    return `${dayWord} ${fmtTimeOfDay(ts)} 自动恢复`;
  }

  function updateDaytimeTheme() {
    const h = new Date().getHours();
    document.documentElement.dataset.daytime = h >= 16 && h < 19 ? 'dusk' : 'day';
  }

  function toast(msg) {
    el.toast.textContent = msg;
    el.toast.classList.add('is-show');
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => el.toast.classList.remove('is-show'), 2600);
  }

  // ---------- 持久化 ----------
  function save() {
    try {
      localStorage.setItem(
        STORAGE_KEY,
        JSON.stringify({
          settings,
          restDays,
          themeStats,
          themeIndex,
          runtime: {
            phase,
            remaining,
            endsAt,
            resumeAt,
            meetingMode,
            meetingMinutes,
            snoozeCount,
            savedDate: todayKey(),
          },
        })
      );
    } catch {
      /* 隐私模式静默忽略 */
    }
  }

  function load() {
    try {
      const raw = localStorage.getItem(STORAGE_KEY);
      if (!raw) return;
      const data = JSON.parse(raw);
      if (data.settings) {
        settings = { ...DEFAULT_SETTINGS, ...data.settings };
        settings.work = clampInt(settings.work, 1, 120, 25);
        settings.rest = clampInt(settings.rest, 1, 30, 5);
        settings.ambientVol = clampInt(settings.ambientVol, 10, 100, 60);
        if (!SOUND_SCENES[settings.soundScene]) settings.soundScene = 'birds';
      }
      if (data.restDays && typeof data.restDays === 'object') restDays = data.restDays;
      themeStats = grove.normalizeThemeStats(data.themeStats);
      if (Number.isInteger(data.themeIndex) && data.themeIndex >= 0 && data.themeIndex < THEMES.length) {
        themeIndex = data.themeIndex;
      }
      remaining = settings.work * 60000;

      const rt = data.runtime;
      if (!rt || rt.savedDate !== todayKey()) return;
      meetingMode = rt.meetingMode || 'manual';
      meetingMinutes = clampInt(rt.meetingMinutes, 5, 240, 30);
      snoozeCount = clampInt(rt.snoozeCount, 0, 10, 0);

      const now = Date.now();
      if (rt.phase === 'working' && Number.isFinite(rt.endsAt)) {
        if (rt.endsAt > now) {
          phase = 'working';
          endsAt = rt.endsAt;
          remaining = endsAt - now;
        } else {
          enterAlert(false);
        }
      } else if (rt.phase === 'resting' && Number.isFinite(rt.endsAt)) {
        if (rt.endsAt > now) {
          phase = 'resting';
          endsAt = rt.endsAt;
          remaining = endsAt - now;
        } else {
          completeRest(true);
        }
      } else if (rt.phase === 'meeting') {
        remaining = Math.max(1000, Number.isFinite(rt.remaining) ? rt.remaining : settings.work * 60000);
        if (rt.resumeAt > 0 && rt.resumeAt <= now) {
          resumeFromMeeting(true);
        } else {
          phase = 'meeting';
          resumeAt = rt.resumeAt || 0;
        }
      } else if (rt.phase === 'snoozed' && Number.isFinite(rt.resumeAt)) {
        if (rt.resumeAt > now) {
          phase = 'snoozed';
          resumeAt = rt.resumeAt;
        } else {
          enterAlert(false);
        }
      } else if (rt.phase === 'alert') {
        phase = 'alert';
        remaining = settings.rest * 60000;
      }
    } catch {
      /* 忽略损坏数据 */
    }
  }

  // ---------- 大自然真实实录音频引擎（优先播纯净高通降噪实录 MP3，缺失时自动降级 Web Audio） ----------
  let audioCtx = null;
  let natureEngine = null;
  let activeAudio = null;
  let activeAudioFade = null;
  let engineSeq = 0;
  let windOn = false;

  function getTargetAudioVol() {
    return Math.min(1, Math.max(0.05, (settings.ambientVol / 100) * 0.85));
  }

  function cancelAudioFade() {
    if (activeAudioFade) {
      cancelAnimationFrame(activeAudioFade);
      activeAudioFade = null;
    }
  }

  function fadeAudioElement(audio, fromVol, toVol, durationMs, onDone) {
    cancelAudioFade();
    const start = performance.now();
    const step = (now) => {
      const p = Math.min(1, (now - start) / durationMs);
      const v = fromVol + (toVol - fromVol) * p;
      try { audio.volume = Math.min(1, Math.max(0, v)); } catch {}
      if (p < 1) {
        activeAudioFade = requestAnimationFrame(step);
      } else {
        activeAudioFade = null;
        if (onDone) onDone();
      }
    };
    activeAudioFade = requestAnimationFrame(step);
  }

  async function ensureAudioAsync() {
    if (!audioCtx) audioCtx = new (window.AudioContext || window.webkitAudioContext)();
    if (audioCtx.state === 'suspended') {
      try { await audioCtx.resume(); } catch {}
    }
    return audioCtx;
  }

  function ensureAudio() {
    if (!audioCtx) audioCtx = new (window.AudioContext || window.webkitAudioContext)();
    if (audioCtx.state === 'suspended') audioCtx.resume().catch(() => {});
    return audioCtx;
  }

  function playChime(force = false) {
    if (!force && !settings.sound) return;
    try {
      const ctx = ensureAudio();
      const note = (freq, delay, dur) => {
        const osc = ctx.createOscillator();
        const gain = ctx.createGain();
        osc.type = 'sine';
        osc.frequency.value = freq;
        const t = ctx.currentTime + delay;
        gain.gain.setValueAtTime(0.0001, t);
        gain.gain.exponentialRampToValueAtTime(0.11, t + 0.03);
        gain.gain.exponentialRampToValueAtTime(0.0001, t + dur);
        osc.connect(gain).connect(ctx.destination);
        osc.start(t);
        osc.stop(t + dur + 0.05);
      };
      note(528, 0, 0.7);
      note(660, 0.22, 0.9);
    } catch {
      /* 无音频环境静默 */
    }
  }

  // 休息结束专属提示音：柔和上扬的森林风铃四音琶音（C5 -> E5 -> G5 -> C6）
  function playCompleteChime() {
    try {
      const ctx = ensureAudio();
      const notes = [
        { f: 523.25, t: 0, d: 1.0, g: 0.09 },
        { f: 659.25, t: 0.16, d: 1.05, g: 0.095 },
        { f: 783.99, t: 0.32, d: 1.15, g: 0.1 },
        { f: 1046.5, t: 0.5, d: 1.55, g: 0.105 },
      ];
      notes.forEach(({ f, t, d, g }) => {
        const osc = ctx.createOscillator();
        const overtone = ctx.createOscillator();
        const gain = ctx.createGain();
        const overGain = ctx.createGain();
        osc.type = 'sine';
        overtone.type = 'triangle';
        osc.frequency.value = f;
        overtone.frequency.value = f * 2;
        const t0 = ctx.currentTime + t;
        gain.gain.setValueAtTime(0.0001, t0);
        gain.gain.exponentialRampToValueAtTime(g, t0 + 0.025);
        gain.gain.exponentialRampToValueAtTime(0.0001, t0 + d);
        overGain.gain.setValueAtTime(0.0001, t0);
        overGain.gain.exponentialRampToValueAtTime(g * 0.2, t0 + 0.02);
        overGain.gain.exponentialRampToValueAtTime(0.0001, t0 + d * 0.55);
        osc.connect(gain).connect(ctx.destination);
        overtone.connect(overGain).connect(ctx.destination);
        osc.start(t0);
        overtone.start(t0);
        osc.stop(t0 + d + 0.06);
        overtone.stop(t0 + d + 0.06);
      });
    } catch {
      /* 静默降级 */
    }
  }

  // 生成无缝循环的丝绒布朗噪（-6dB/oct 自然衰减，零“电视雪花”高频刺耳底噪）
  function createVelvetNoiseBuffer(ctx, type = 'brown', seconds = 6) {
    const size = ctx.sampleRate * seconds;
    const buffer = ctx.createBuffer(2, size, ctx.sampleRate);
    const fadeLen = Math.floor(ctx.sampleRate * 0.4);

    for (let ch = 0; ch < 2; ch++) {
      const out = buffer.getChannelData(ch);
      if (type === 'brown') {
        let last = 0;
        for (let i = 0; i < size; i++) {
          const w = Math.random() * 2 - 1;
          last = (last + 0.022 * w) / 1.022;
          out[i] = last * 1.45;
        }
      } else {
        // 极柔粉红噪（仅用于极低电平细雨质感）
        let b0 = 0, b1 = 0, b2 = 0, b3 = 0, b4 = 0, b5 = 0, b6 = 0;
        for (let i = 0; i < size; i++) {
          const w = Math.random() * 2 - 1;
          b0 = 0.99886 * b0 + w * 0.0555179;
          b1 = 0.99332 * b1 + w * 0.0750759;
          b2 = 0.96900 * b2 + w * 0.1538520;
          b3 = 0.86650 * b3 + w * 0.3104856;
          b4 = 0.55000 * b4 + w * 0.5329522;
          b5 = -0.7616 * b5 - w * 0.0168980;
          out[i] = (b0 + b1 + b2 + b3 + b4 + b5 + b6 + w * 0.5362) * 0.055;
          b6 = w * 0.115926;
        }
      }
      // 首尾 0.4s 等功率交叉淡变，彻底消除循环咔哒声
      for (let i = 0; i < fadeLen; i++) {
        const t = i / fadeLen;
        out[i] = out[i] * t + out[size - fadeLen + i] * (1 - t);
      }
    }
    return buffer;
  }

  // 创建 24dB/oct 双级丝滑低通滤波器（彻底滤除刺耳高频嘶声）
  function createWarmFilterChain(ctx, cutoffHz, highpassHz = 55) {
    const hp = ctx.createBiquadFilter();
    hp.type = 'highpass';
    hp.frequency.value = highpassHz;

    const lp1 = ctx.createBiquadFilter();
    lp1.type = 'lowpass';
    lp1.frequency.value = cutoffHz;
    lp1.Q.value = 0.5;

    const lp2 = ctx.createBiquadFilter();
    lp2.type = 'lowpass';
    lp2.frequency.value = cutoffHz * 1.15;
    lp2.Q.value = 0.5;

    hp.connect(lp1).connect(lp2);
    return { input: hp, output: lp2, lp1, lp2 };
  }

  // 🌲 柔和林间鸟鸣（木笛般清润圆润，经温润低通与双声道混响，绝不刺耳）
  function triggerBirdCall(ctx, dest) {
    const now = ctx.currentTime + 0.04;
    const pan = ctx.createStereoPanner ? ctx.createStereoPanner() : null;
    const toneLp = ctx.createBiquadFilter();
    toneLp.type = 'lowpass';
    toneLp.frequency.value = 2600;
    toneLp.Q.value = 0.6;

    if (pan) {
      pan.pan.value = Math.random() * 1.3 - 0.65;
      toneLp.connect(pan).connect(dest);
    } else {
      toneLp.connect(dest);
    }

    const kind = Math.random();
    if (kind < 0.45) {
      // 清润山雀二~三连轻啼（温润中高频 1550-2150Hz）
      const notes = Math.random() < 0.5 ? 2 : 3;
      const base = 1550 + Math.random() * 550;
      for (let i = 0; i < notes; i++) {
        const t0 = now + i * (0.16 + Math.random() * 0.05);
        const dur = 0.14 + Math.random() * 0.05;
        const osc = ctx.createOscillator();
        const gain = ctx.createGain();
        osc.type = 'sine';
        osc.frequency.setValueAtTime(base * (i === 1 ? 1.15 : 1), t0);
        osc.frequency.exponentialRampToValueAtTime(base * (i === 1 ? 0.96 : 1.22), t0 + dur);
        gain.gain.setValueAtTime(0.0001, t0);
        gain.gain.linearRampToValueAtTime(0.075, t0 + 0.03);
        gain.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
        osc.connect(gain).connect(toneLp);
        osc.start(t0);
        osc.stop(t0 + dur + 0.04);
      }
    } else if (kind < 0.78) {
      // 柔和林间画眉短吟（优雅弧线滑音）
      const t0 = now;
      const dur = 0.42;
      const f1 = 1380 + Math.random() * 480;
      const osc = ctx.createOscillator();
      const vib = ctx.createOscillator();
      const vibGain = ctx.createGain();
      const gain = ctx.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(f1, t0);
      osc.frequency.exponentialRampToValueAtTime(f1 * 1.22, t0 + 0.16);
      osc.frequency.exponentialRampToValueAtTime(f1 * 0.9, t0 + dur);
      vib.frequency.value = 18;
      vibGain.gain.value = 18;
      vib.connect(vibGain).connect(osc.frequency);
      gain.gain.setValueAtTime(0.0001, t0);
      gain.gain.linearRampToValueAtTime(0.07, t0 + 0.06);
      gain.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
      osc.connect(gain).connect(toneLp);
      osc.start(t0);
      vib.start(t0);
      osc.stop(t0 + dur + 0.05);
      vib.stop(t0 + dur + 0.05);
    } else {
      // 远山布谷/林鸽（温暖空灵木笛音色）
      const freqs = [659.25, 523.25];
      freqs.forEach((f, idx) => {
        const t0 = now + idx * 0.38;
        const dur = idx === 0 ? 0.28 : 0.52;
        const osc = ctx.createOscillator();
        const gain = ctx.createGain();
        osc.type = 'sine';
        osc.frequency.setValueAtTime(f, t0);
        osc.frequency.exponentialRampToValueAtTime(f * 0.97, t0 + dur);
        gain.gain.setValueAtTime(0.0001, t0);
        gain.gain.linearRampToValueAtTime(0.085, t0 + 0.06);
        gain.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
        osc.connect(gain).connect(toneLp);
        osc.start(t0);
        osc.stop(t0 + dur + 0.06);
      });
    }
  }

  // 🌙 夏夜温润虫鸣（护耳 2800-3350Hz 圆润双正弦微颤，零高频刺耳嘶声）
  function triggerInsectChirp(ctx, dest) {
    const now = ctx.currentTime + 0.04;
    const pan = ctx.createStereoPanner ? ctx.createStereoPanner() : null;
    const target = pan || dest;
    if (pan) {
      pan.pan.value = Math.random() * 1.4 - 0.7;
      pan.connect(dest);
    }
    const baseFreq = 2850 + Math.random() * 480;
    const pulses = 4 + Math.floor(Math.random() * 3);
    const osc = ctx.createOscillator();
    const osc2 = ctx.createOscillator();
    const gain = ctx.createGain();

    osc.type = 'sine';
    osc2.type = 'sine';
    osc.frequency.value = baseFreq;
    osc2.frequency.value = baseFreq * 1.006;

    gain.gain.setValueAtTime(0.0001, now);
    for (let i = 0; i < pulses; i++) {
      const pStart = now + i * 0.075;
      gain.gain.linearRampToValueAtTime(0.052, pStart + 0.02);
      gain.gain.linearRampToValueAtTime(0.003, pStart + 0.062);
    }
    const endAt = now + pulses * 0.075 + 0.07;
    gain.gain.linearRampToValueAtTime(0.0001, endAt);

    osc.connect(gain);
    osc2.connect(gain);
    gain.connect(target);
    osc.start(now);
    osc2.start(now);
    osc.stop(endAt + 0.05);
    osc2.stop(endAt + 0.05);
  }

  // 🌧️ 屋檐温润水滴（圆润木琴水珠感）
  function triggerRainDrop(ctx, dest) {
    const now = ctx.currentTime + 0.03;
    const pan = ctx.createStereoPanner ? ctx.createStereoPanner() : null;
    const target = pan || dest;
    if (pan) {
      pan.pan.value = Math.random() * 1.3 - 0.65;
      pan.connect(dest);
    }
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    const f = 580 + Math.random() * 520;
    osc.type = 'sine';
    osc.frequency.setValueAtTime(f, now);
    osc.frequency.exponentialRampToValueAtTime(f * 1.38, now + 0.075);
    gain.gain.setValueAtTime(0.0001, now);
    gain.gain.linearRampToValueAtTime(0.065, now + 0.014);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + 0.16);
    osc.connect(gain).connect(target);
    osc.start(now);
    osc.stop(now + 0.18);
  }

  // 极柔和冥想颂钵微鸣（点缀雨声与晨林，彻底提升冥想质感）
  function triggerSingingBowl(ctx, dest, freq = 392.0) {
    const now = ctx.currentTime + 0.05;
    const osc1 = ctx.createOscillator();
    const osc2 = ctx.createOscillator();
    const g1 = ctx.createGain();
    const g2 = ctx.createGain();
    osc1.type = 'sine';
    osc2.type = 'sine';
    osc1.frequency.value = freq;
    osc2.frequency.value = freq * 2.756; // 颂钵自然泛音比

    g1.gain.setValueAtTime(0.0001, now);
    g1.gain.linearRampToValueAtTime(0.045, now + 0.25);
    g1.gain.exponentialRampToValueAtTime(0.0001, now + 4.8);

    g2.gain.setValueAtTime(0.0001, now);
    g2.gain.linearRampToValueAtTime(0.012, now + 0.12);
    g2.gain.exponentialRampToValueAtTime(0.0001, now + 2.4);

    osc1.connect(g1).connect(dest);
    osc2.connect(g2).connect(dest);
    osc1.start(now);
    osc2.start(now);
    osc1.stop(now + 5.0);
    osc2.stop(now + 2.6);
  }

  // 柔和空灵的晨光风铃/竖琴泛音（替代持续低频嗡嗡底噪，纯净无底噪）
  function triggerMorningBell(ctx, dest, freq) {
    const now = ctx.currentTime + 0.04;
    const pan = ctx.createStereoPanner ? ctx.createStereoPanner() : null;
    const target = pan || dest;
    if (pan) {
      pan.pan.value = Math.random() * 1.1 - 0.55;
      pan.connect(dest);
    }
    const osc = ctx.createOscillator();
    const overtone = ctx.createOscillator();
    const g1 = ctx.createGain();
    const g2 = ctx.createGain();
    osc.type = 'sine';
    overtone.type = 'sine';
    osc.frequency.value = freq;
    overtone.frequency.value = freq * 2;

    g1.gain.setValueAtTime(0.0001, now);
    g1.gain.linearRampToValueAtTime(0.032, now + 0.14);
    g1.gain.exponentialRampToValueAtTime(0.0001, now + 3.6);

    g2.gain.setValueAtTime(0.0001, now);
    g2.gain.linearRampToValueAtTime(0.008, now + 0.08);
    g2.gain.exponentialRampToValueAtTime(0.0001, now + 1.8);

    osc.connect(g1).connect(target);
    overtone.connect(g2).connect(target);
    osc.start(now);
    overtone.start(now);
    osc.stop(now + 3.8);
    overtone.stop(now + 2.0);
  }

  function stopNatureEngine(immediate = false) {
    // 1. 停止真实录音 HTML5 Audio
    if (activeAudio) {
      const aud = activeAudio;
      activeAudio = null;
      cancelAudioFade();
      const dispose = () => {
        try { aud.pause(); } catch {}
        try { aud.currentTime = 0; } catch {}
        try { aud.removeAttribute('src'); } catch {}
      };
      if (immediate) {
        dispose();
      } else {
        const curVol = typeof aud.volume === 'number' ? aud.volume : 0.5;
        fadeAudioElement(aud, curVol, 0.001, 380, dispose);
      }
    }

    // 2. 停止备用 Web Audio 合成引擎
    if (!natureEngine) return;
    const eng = natureEngine;
    eng.active = false;
    natureEngine = null;
    eng.timers.forEach((id) => clearTimeout(id));
    try {
      const t = eng.ctx.currentTime;
      eng.master.gain.cancelScheduledValues(t);
      eng.master.gain.setValueAtTime(eng.master.gain.value, t);
      eng.master.gain.linearRampToValueAtTime(0.0001, t + (immediate ? 0.08 : 0.55));
      setTimeout(() => {
        eng.nodes.forEach((n) => {
          try { if (n.stop) n.stop(); } catch {}
          try { if (n.disconnect) n.disconnect(); } catch {}
        });
        try { eng.master.disconnect(); } catch {}
      }, immediate ? 110 : 620);
    } catch {}
  }

  function startNatureEngine(scene) {
    const mySeq = ++engineSeq;
    stopNatureEngine(true);

    const info = SOUND_SCENES[scene] || SOUND_SCENES.birds;
    const audio = new Audio(info.src);
    audio.loop = true;
    audio.preload = 'auto';
    audio.setAttribute('playsinline', '');
    try { audio.volume = 0.01; } catch {}
    activeAudio = audio;

    let fellBack = false;
    const fallbackToSynth = () => {
      if (fellBack || mySeq !== engineSeq || !windOn) return;
      fellBack = true;
      if (activeAudio === audio) {
        activeAudio = null;
        cancelAudioFade();
      }
      try { audio.pause(); } catch {}
      startSynthFallback(scene, mySeq).catch(() => {});
    };

    audio.addEventListener('error', fallbackToSynth, { once: true });

    // 必须在点击手势同步栈内直接调用 play()，确保 Safari / iOS / 微信正常发声
    const playPromise = audio.play();
    if (playPromise && typeof playPromise.then === 'function') {
      return playPromise.then(() => {
        if (mySeq !== engineSeq || activeAudio !== audio) {
          try { audio.pause(); } catch {}
          return;
        }
        fadeAudioElement(audio, 0.01, getTargetAudioVol(), 550);
      }).catch((err) => {
        if (mySeq !== engineSeq || !windOn) return;
        // 仅在音频文件缺失/解码失败时自动降级到无底噪备用合成音
        if (err && err.name !== 'AbortError') {
          fallbackToSynth();
        }
      });
    }

    fadeAudioElement(audio, 0.01, getTargetAudioVol(), 550);
    return Promise.resolve();
  }

  async function startSynthFallback(scene, mySeq) {
    const ctx = await ensureAudioAsync();
    if (mySeq !== engineSeq || !windOn) return;

    const master = ctx.createGain();
    const targetVol = (settings.ambientVol / 100) * 0.85;
    master.gain.setValueAtTime(0.0001, ctx.currentTime);
    master.gain.linearRampToValueAtTime(Math.max(0.04, targetVol), ctx.currentTime + 0.85);

    // 全局高通 180Hz + 低通 3600Hz 洁净窗：彻底消灭低频嗡嗡声与高频刺耳嘶声
    const masterHp = ctx.createBiquadFilter();
    masterHp.type = 'highpass';
    masterHp.frequency.value = 180;
    masterHp.Q.value = 0.5;

    const masterCeiling = ctx.createBiquadFilter();
    masterCeiling.type = 'lowpass';
    masterCeiling.frequency.value = 3600;
    masterCeiling.Q.value = 0.5;
    master.connect(masterHp).connect(masterCeiling).connect(ctx.destination);

    // 立体声柔和林间空间混响（双延迟交叉，自然空灵）
    const reverbBus = ctx.createGain();
    reverbBus.gain.value = 0.92;
    const delayA = ctx.createDelay(1.0);
    const delayB = ctx.createDelay(1.0);
    const fbA = ctx.createGain();
    const fbB = ctx.createGain();
    const revLp = ctx.createBiquadFilter();
    delayA.delayTime.value = 0.24;
    delayB.delayTime.value = 0.37;
    fbA.gain.value = 0.26;
    fbB.gain.value = 0.22;
    revLp.type = 'lowpass';
    revLp.frequency.value = 2400;

    reverbBus.connect(master);
    reverbBus.connect(delayA);
    reverbBus.connect(delayB);
    delayA.connect(revLp);
    delayB.connect(revLp);
    revLp.connect(master);
    delayA.connect(fbA).connect(delayB);
    delayB.connect(fbB).connect(delayA);

    const nodes = [masterHp, masterCeiling, reverbBus, delayA, delayB, fbA, fbB, revLp];
    const timers = [];
    const eng = { ctx, master, nodes, timers, active: true, scene };
    natureEngine = eng;

    if (scene === 'birds') {
      // 1a. 彻底零底噪、零低频嗡嗡声：以纯净清晨静谧为画布，配轻柔五声音阶晨光竖琴余韵
      const morningScale = [523.25, 587.33, 659.25, 783.99, 880.0];
      timers.push(setTimeout(() => { if (eng.active) triggerMorningBell(ctx, reverbBus, 523.25); }, 350));
      const scheduleBell = () => {
        if (!eng.active) return;
        const gap = 3600 + Math.random() * 3400;
        timers.push(setTimeout(() => {
          if (!eng.active) return;
          const f = morningScale[Math.floor(Math.random() * morningScale.length)];
          triggerMorningBell(ctx, reverbBus, f);
          scheduleBell();
        }, gap));
      };
      scheduleBell();

      // 1b. 柔和清润林间鸟鸣（木笛质感 + 空间混响，清澈干净）
      timers.push(setTimeout(() => { if (eng.active) triggerBirdCall(ctx, reverbBus); }, 160));
      const scheduleBird = () => {
        if (!eng.active) return;
        const gap = 1600 + Math.random() * 2400;
        timers.push(setTimeout(() => {
          if (!eng.active) return;
          triggerBirdCall(ctx, reverbBus);
          if (Math.random() < 0.38) {
            timers.push(setTimeout(() => { if (eng.active) triggerBirdCall(ctx, reverbBus); }, 580 + Math.random() * 480));
          }
          scheduleBird();
        }, gap));
      };
      scheduleBird();
    } else if (scene === 'insects') {
      // 2a. 零低频嗡嗡声：纯净静谧夏夜画布 + 偶发极轻夜空柔音
      const nightScale = [440.0, 493.88, 587.33, 659.25];
      const scheduleNightTone = () => {
        if (!eng.active) return;
        const gap = 4500 + Math.random() * 4000;
        timers.push(setTimeout(() => {
          if (!eng.active) return;
          const f = nightScale[Math.floor(Math.random() * nightScale.length)];
          triggerMorningBell(ctx, reverbBus, f);
          scheduleNightTone();
        }, gap));
      };
      timers.push(setTimeout(() => { if (eng.active) triggerMorningBell(ctx, reverbBus, 440.0); }, 600));
      scheduleNightTone();

      // 2b. 温润护耳夏夜蟋蟀合唱（左右草丛错落轻鸣）
      timers.push(setTimeout(() => { if (eng.active) triggerInsectChirp(ctx, reverbBus); }, 160));
      const scheduleBug = () => {
        if (!eng.active) return;
        const gap = 950 + Math.random() * 1550;
        timers.push(setTimeout(() => {
          if (!eng.active) return;
          triggerInsectChirp(ctx, reverbBus);
          scheduleBug();
        }, gap));
      };
      scheduleBug();
    } else {
      // 3a. 窗边屋檐感温润细雨（切掉 220Hz 以下低频轰鸣，保留丝滑柔雨）
      const rainWarm = ctx.createBufferSource();
      rainWarm.buffer = createVelvetNoiseBuffer(ctx, 'brown', 6);
      rainWarm.loop = true;
      const warmChain = createWarmFilterChain(ctx, 560, 220);
      const rainWarmGain = ctx.createGain();
      rainWarmGain.gain.value = 0.22;
      rainWarm.connect(warmChain.input);
      warmChain.output.connect(rainWarmGain).connect(master);
      rainWarm.start();

      // 3b. 极柔细雨空气质感
      const rainMist = ctx.createBufferSource();
      rainMist.buffer = createVelvetNoiseBuffer(ctx, 'pink', 6);
      rainMist.loop = true;
      const mistChain = createWarmFilterChain(ctx, 1300, 480);
      const rainMistGain = ctx.createGain();
      rainMistGain.gain.value = 0.075;
      rainMist.connect(mistChain.input);
      mistChain.output.connect(rainMistGain).connect(master);
      rainMist.start();
      nodes.push(rainWarm, rainMist);

      // 3c. 清润屋檐雨滴 + 偶发温柔颂钵余韵
      timers.push(setTimeout(() => { if (eng.active) triggerRainDrop(ctx, reverbBus); }, 150));
      const scheduleDrop = () => {
        if (!eng.active) return;
        const gap = 650 + Math.random() * 1350;
        timers.push(setTimeout(() => {
          if (!eng.active) return;
          triggerRainDrop(ctx, reverbBus);
          scheduleDrop();
        }, gap));
      };
      scheduleDrop();

      const bowlNotes = [329.63, 392.0, 440.0, 523.25];
      const scheduleBowl = () => {
        if (!eng.active) return;
        const gap = 6500 + Math.random() * 5000;
        timers.push(setTimeout(() => {
          if (!eng.active) return;
          const f = bowlNotes[Math.floor(Math.random() * bowlNotes.length)];
          triggerSingingBowl(ctx, reverbBus, f);
          scheduleBowl();
        }, gap));
      };
      timers.push(setTimeout(() => { if (eng.active) triggerSingingBowl(ctx, reverbBus, 392.0); }, 1600));
      scheduleBowl();
    }
  }

  function syncSoundUI() {
    const info = SOUND_SCENES[settings.soundScene] || SOUND_SCENES.birds;
    el.btnAmbient.classList.toggle('is-on', windOn);
    el.btnAmbient.setAttribute('aria-pressed', String(windOn));
    el.btnAmbient.title = windOn ? `正在播放：${info.label}（点击关闭）` : `开启大自然背景音：${info.label}`;

    el.sanctuarySound.classList.toggle('is-on', windOn);
    el.sanctuarySound.textContent = windOn ? `${info.icon} ${info.label}：开` : `${info.icon} ${info.label}：关`;

    el.btnSoundToggleSettings.textContent = windOn ? `关闭${info.label}` : `开启${info.label}`;
    el.btnSoundToggleSettings.className = windOn ? 'btn primary' : 'btn soft';
    el.setAmbientVol.value = settings.ambientVol;

    Array.from(el.soundscapeRow.children).forEach((btn) => {
      const isSelected = btn.dataset.scene === settings.soundScene;
      btn.classList.toggle('is-on', isSelected);
      btn.classList.toggle('is-playing', isSelected && windOn);
    });
  }

  function toggleAmbientWind() {
    if (windOn) {
      engineSeq += 1;
      stopNatureEngine(false);
      windOn = false;
      syncSoundUI();
      toast('已关闭大自然背景音');
      return;
    }

    windOn = true;
    syncSoundUI();
    startNatureEngine(settings.soundScene).catch(() => {
      windOn = false;
      syncSoundUI();
      toast('当前浏览器暂不支持背景音播放');
    });
    const info = SOUND_SCENES[settings.soundScene];
    toast(`已开启：${info.icon} ${info.label}`);
  }

  function switchSoundScene(scene) {
    if (!SOUND_SCENES[scene]) return;
    settings.soundScene = scene;
    windOn = true;
    save();
    syncSoundUI();
    startNatureEngine(scene).catch(() => {});
    const info = SOUND_SCENES[scene];
    toast(`已切换至：${info.icon} ${info.label}`);
  }

  function updateAmbientVolume(val) {
    settings.ambientVol = clampInt(val, 10, 100, 60);
    save();
    const targetVol = getTargetAudioVol();
    if (activeAudio && windOn) {
      cancelAudioFade();
      try { activeAudio.volume = targetVol; } catch {}
    }
    if (natureEngine && windOn) {
      natureEngine.master.gain.setTargetAtTime(Math.max(0.04, targetVol), natureEngine.ctx.currentTime, 0.08);
    }
  }

  // ---------- 系统通知 ----------
  function requestNotify() {
    if (!settings.notify || !('Notification' in window)) return;
    if (Notification.permission === 'default') {
      Notification.requestPermission().then(updateNotifyStatus).catch(() => {});
    }
  }

  function sendNotification(title, body) {
    if (!settings.notify || !('Notification' in window)) return;
    if (Notification.permission !== 'granted') return;
    try {
      new Notification(title, { body, tag: 'fangqingsong-v2', silent: !settings.sound });
    } catch {}
  }

  function updateNotifyStatus() {
    if (!('Notification' in window)) {
      el.notifyStatus.textContent = '当前环境不支持系统通知';
      return;
    }
    const perm = Notification.permission;
    if (perm === 'granted') el.notifyStatus.textContent = '已授权，切到后台也能轻声提醒';
    else if (perm === 'denied') el.notifyStatus.textContent = '浏览器已拦截通知，请在系统设置开启';
    else el.notifyStatus.textContent = '页面在后台也能轻声提醒你';
  }

  // ---------- 核心状态流转（自动循环守护） ----------
  function startGuard(resetFull = true) {
    const now = Date.now();
    if (resetFull) remaining = settings.work * 60000;
    phase = 'working';
    endsAt = now + remaining;
    resumeAt = 0;
    snoozeCount = 0;
    hideAlert();
    closeSanctuary();
    requestNotify();
    save();
    render();
  }

  function enterMeetingPause() {
    const now = Date.now();
    if (phase === 'working') {
      remaining = Math.max(1000, endsAt - now);
    } else if (phase === 'resting') {
      remaining = settings.work * 60000;
      closeSanctuary();
    } else if (phase === 'idle' || phase === 'alert' || phase === 'snoozed') {
      remaining = settings.work * 60000;
    }
    phase = 'meeting';
    meetingMode = 'manual';
    resumeAt = 0;
    snoozeCount = 0;
    hideAlert();
    syncMeetingChips();
    save();
    render();
    toast('已静音暂停，安心开会去吧 🔕');
  }

  function setMeetingAutoResume(mode, minutes = 30) {
    meetingMode = mode;
    if (mode === 'manual') {
      resumeAt = 0;
    } else if (mode === 'min') {
      meetingMinutes = minutes;
      resumeAt = Date.now() + minutes * 60000;
    } else if (mode === 'until') {
      if (!el.meetingUntilInput.value) {
        const d = new Date(Date.now() + 60 * 60000);
        el.meetingUntilInput.value = `${pad(d.getHours())}:${pad(d.getMinutes())}`;
      }
      resumeAt = parseUntilTime(el.meetingUntilInput.value);
    }
    syncMeetingChips();
    save();
    render();
  }

  function parseUntilTime(str) {
    const parts = (str || '').split(':');
    if (parts.length !== 2) return 0;
    const t = new Date();
    t.setHours(parseInt(parts[0], 10), parseInt(parts[1], 10), 0, 0);
    if (t.getTime() <= Date.now()) t.setDate(t.getDate() + 1);
    return t.getTime();
  }

  function syncMeetingChips() {
    el.meetingUntilRow.hidden = meetingMode !== 'until';
    Array.from(el.meetingChips.children).forEach((chip) => {
      const m = chip.dataset.mode;
      const isMatch =
        m === meetingMode && (m !== 'min' || Number(chip.dataset.min) === meetingMinutes);
      chip.classList.toggle('is-on', isMatch);
    });
    el.meetingResumePreview.textContent = fmtResumeLabel(resumeAt);
  }

  function resumeFromMeeting(silent = false) {
    phase = 'working';
    endsAt = Date.now() + Math.max(1000, remaining);
    resumeAt = 0;
    meetingMode = 'manual';
    if (!silent) toast('散会啦，继续替你守着 🌲');
    save();
    render();
  }

  function enterAlert(shouldNotify = true) {
    phase = 'alert';
    remaining = settings.rest * 60000;
    previewMode = false;
    if (shouldNotify) {
      playChime();
      sendNotification('放青松 · 该歇一下啦', `${currentTheme().name}：${currentTheme().cue}`);
    }
    openAlertModal(false);
    save();
    render();
  }

  function startRest(openImmersive = true) {
    const now = Date.now();
    phase = 'resting';
    remaining = settings.rest * 60000;
    endsAt = now + remaining;
    sanctuaryStartedAt = now;
    eyeChimePlayed = false;
    snoozeCount = 0;
    previewMode = false;
    hideAlert();
    save();
    render();
    if (openImmersive) openSanctuary(false);
  }

  const MINI_PINE_SVG =
    '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 2.5 L16.8 9.2 H14.2 L18.5 15 H15.2 L19.6 20 H4.4 L8.8 15 H5.5 L9.8 9.2 H7.2 Z" fill="currentColor"/><rect x="10.7" y="19.6" width="2.6" height="3" rx="0.9" fill="#9a7254"/></svg>';

  function spawnCelebrateLeaves() {
    el.celebrateLeaves.textContent = '';
    const colors = ['#5ee0a8', '#f2d685', '#7ec6e8', '#8ce399'];
    for (let i = 0; i < 14; i++) {
      const pine = document.createElement('span');
      pine.className = 'c-leaf';
      pine.innerHTML = MINI_PINE_SVG;
      pine.style.left = `${8 + Math.random() * 84}%`;
      pine.style.color = colors[i % colors.length];
      pine.style.setProperty('--dur', `${3.2 + Math.random() * 2.2}s`);
      pine.style.setProperty('--delay', `${(Math.random() * 0.9).toFixed(2)}s`);
      pine.style.setProperty('--dx', `${Math.round(Math.random() * 120 - 60)}px`);
      pine.style.setProperty('--rot', `${Math.round(40 + Math.random() * 90) * (i % 2 === 0 ? 1 : -1)}deg`);
      el.celebrateLeaves.appendChild(pine);
    }
  }

  function clearCompleteCountdown() {
    if (completeCountdownTimer) {
      clearInterval(completeCountdownTimer);
      completeCountdownTimer = null;
    }
  }

  function showRestComplete(isPreview = false) {
    clearCompleteCountdown();
    stopBreathWaveLoop();
    completeWasPreview = isPreview;

    const finishedTheme = currentTheme();
    const todayCount = restDays[todayKey()] || 0;
    const displayCount = isPreview ? Math.max(1, todayCount + 1) : todayCount;

    el.sanctuary.hidden = false;
    syncModalBodyLock();
    el.sanctuaryActive.hidden = true;
    el.sanctuaryComplete.hidden = false;
    el.sanctuarySwap.hidden = true;

    // 每次进入“歇好了”画面都重新触发一次性的俏皮 Wink 动画
    pines.complete.dataset.state = '';
    void pines.complete.getBoundingClientRect();
    pines.complete.dataset.state = 'complete';

    el.completeKicker.textContent = isPreview ? '休息结束画面 · 预览' : '充电完成';
    el.completeTitle.textContent = isPreview
      ? '精神回来啦 🌲'
      : `今天第 ${displayCount} 次放青松完成`;
    el.completeSub.textContent = finishedTheme.doneLine || '精神回来了，肩膀和眼睛谢谢你';

    el.completeCones.textContent = '';
    const coneNum = Math.min(8, Math.max(1, displayCount));
    for (let i = 0; i < coneNum; i++) {
      const span = document.createElement('span');
      span.className = 'complete-cone' + (i === coneNum - 1 ? ' is-new' : '');
      span.textContent = '🌲';
      el.completeCones.appendChild(span);
    }

    const groveVM = grove.computeGroveViewModel(restDays, themeStats, THEMES);
    const pillText = isPreview ? '' : grove.grovePillText(groveVM);
    el.completeGrovePill.textContent = pillText;
    el.completeGrovePill.hidden = !pillText;
    el.completeGrovePill.classList.toggle('is-new-tree', !isPreview && groveVM.justGrewTree);

    spawnCelebrateLeaves();
    playCompleteChime();

    if (isPreview) {
      el.completeAutoNote.textContent = '预览模式，不影响你当前的守护计时';
      el.completeNext.textContent = '结束预览';
      el.completePause.hidden = true;
      return;
    }

    el.completeNext.textContent = `立刻开启下一轮 ${settings.work} 分钟`;
    el.completePause.hidden = false;
    completeSecondsLeft = 6;
    el.completeAutoNote.textContent = `${completeSecondsLeft} 秒后自动开启下一轮 ${settings.work} 分钟守护`;
    completeCountdownTimer = setInterval(() => {
      completeSecondsLeft -= 1;
      if (completeSecondsLeft <= 0) {
        finishCompleteAndStartNext();
      } else {
        el.completeAutoNote.textContent = `${completeSecondsLeft} 秒后自动开启下一轮 ${settings.work} 分钟守护`;
      }
    }, 1000);
  }

  function finishCompleteAndStartNext() {
    clearCompleteCountdown();
    if (completeWasPreview) {
      closeSanctuary();
      toast('预览结束，当前计时未受影响');
      return;
    }
    swapTheme(false);
    startGuard(true);
    toast(`已自动开启下一轮 ${settings.work} 分钟守护 🌲`);
  }

  function completeRest(silent = false) {
    // 只记善待自己好好休息的次数
    const doneTheme = currentTheme();
    const key = todayKey();
    restDays[key] = (restDays[key] || 0) + 1;
    themeStats[doneTheme.id] = (themeStats[doneTheme.id] || 0) + 1;

    if (silent) {
      swapTheme(false);
      closeSanctuary();
      phase = 'working';
      remaining = settings.work * 60000;
      endsAt = Date.now() + remaining;
      save();
      render();
      return;
    }

    // 自然完成或点击“歇好了”：先呈现温暖结束画面 + 风铃结束音，随后自动衔接下一轮
    phase = 'idle';
    remaining = settings.work * 60000;
    sendNotification('放青松 · 休息完成啦', `${currentTheme().doneLine}，准备进入下一轮守护`);
    save();
    render();
    showRestComplete(false);
  }

  function snoozeAlert() {
    hideAlert();
    snoozeCount += 1;
    phase = 'snoozed';
    resumeAt = Date.now() + 5 * 60000;
    save();
    render();
    toast('好，5 分钟后再轻声提醒你');
  }

  function skipBreak() {
    hideAlert();
    snoozeCount = 0;
    swapTheme(false);
    // 跳过也自动衔接下一轮 25 分钟守护
    startGuard(true);
    toast(`跳过这次，已自动进入下一轮 ${settings.work} 分钟守护`);
  }

  function swapTheme(previewOnStage = false) {
    themeIndex = (themeIndex + 1) % THEMES.length;
    const t = currentTheme();
    syncThemeUI();
    if (!el.sanctuary.hidden) {
      sanctuaryStartedAt = Date.now();
      eyeChimePlayed = false;
      updateSanctuaryGuide();
    } else if (previewOnStage) {
      // 主页面点击「换一个」无痕切换：仅保留标签轻弹与松松动作预览，不弹任何 Toast 打扰
      el.nextCueName.classList.remove('is-pop');
      void el.nextCueName.offsetWidth;
      el.nextCueName.classList.add('is-pop');

      swapPreviewActive = true;
      pines.main.dataset.state = `rest-${t.id}`;
      pines.main.classList.remove('is-poked');
      void pines.main.offsetWidth;
      pines.main.classList.add('is-poked');
      clearTimeout(swapPreviewTimer);
      swapPreviewTimer = setTimeout(() => {
        swapPreviewActive = false;
        el.nextCueName.classList.remove('is-pop');
        renderTimeAndDial();
      }, 1600);
    }
    save();
  }

  // ---------- 弹层与剧场控制 ----------
  function syncModalBodyLock() {
    const anyOpen =
      !el.overlayAlert.hidden || !el.overlaySettings.hidden || !el.overlayGrove.hidden || !el.sanctuary.hidden;
    document.body.classList.toggle('is-modal-open', anyOpen);
  }

  function openAlertModal(isPreview) {
    previewMode = isPreview;
    el.alertPreviewBadge.hidden = !isPreview;
    el.snoozeNudge.hidden = isPreview || snoozeCount < 2;
    el.alertStart.textContent = `跟着歇 ${settings.rest} 分钟`;
    syncThemeUI();
    el.overlayAlert.hidden = false;
    syncModalBodyLock();
    el.overlayAlert.querySelector('.dialog-card').focus();
  }

  function hideAlert() {
    el.overlayAlert.hidden = true;
    previewMode = false;
    syncModalBodyLock();
  }

  function openSanctuary(isPreview) {
    clearCompleteCountdown();
    previewMode = isPreview;
    el.sanctuaryActive.hidden = false;
    el.sanctuaryComplete.hidden = true;
    el.sanctuarySwap.hidden = false;
    if (isPreview) {
      previewRestRemaining = settings.rest * 60000;
      sanctuaryStartedAt = Date.now();
      eyeChimePlayed = false;
      el.sanctuaryBadge.textContent = '放青松 · 休息预览（不影响当前计时）';
    } else {
      el.sanctuaryBadge.textContent = '放青松 · 休息时间';
    }
    syncThemeUI();
    updateSanctuaryGuide();
    el.sanctuary.hidden = false;
    syncModalBodyLock();
    renderTimeAndDial();
  }

  function closeSanctuary() {
    clearCompleteCountdown();
    el.sanctuary.hidden = true;
    el.sanctuaryActive.hidden = false;
    el.sanctuaryComplete.hidden = true;
    el.sanctuarySwap.hidden = false;
    previewMode = false;
    completeWasPreview = false;
    stopBreathWaveLoop();
    syncModalBodyLock();
  }

  function openSettings() {
    renderSettingsPanel();
    el.overlaySettings.hidden = false;
    syncModalBodyLock();
    const card = el.overlaySettings.querySelector('.settings-card');
    if (card) {
      card.scrollTop = 0;
      card.focus();
    }
  }

  function closeSettings() {
    el.overlaySettings.hidden = true;
    resetClearButton();
    closeBackupPanels();
    syncModalBodyLock();
  }

  // ---------- 小记搬家（导出 / 导入备份码，纯本地零上传） ----------
  function closeBackupPanels() {
    el.backupExportPanel.hidden = true;
    el.backupImportPanel.hidden = true;
    el.backupScrollHint.hidden = true;
    el.backupCodeOut.style.height = '';
    el.backupCodeIn.value = '';
    el.backupImportNote.textContent = BACKUP_IMPORT_HINT;
    el.backupImportNote.classList.remove('is-error', 'is-ok');
  }

  // 短码整段展开不截半行，长码封顶后框内滚动并给出提示
  function fitBackupCode() {
    const ta = el.backupCodeOut;
    if (el.backupExportPanel.hidden || !ta.value) return;
    const cs = getComputedStyle(ta);
    const lineHeight = parseFloat(cs.lineHeight) || 19;
    const padY = (parseFloat(cs.paddingTop) || 0) + (parseFloat(cs.paddingBottom) || 0) + 2;
    const layout = grove.backupCodeLayout(ta.value, {
      fontSize: parseFloat(cs.fontSize) || 12,
      lineHeight,
      innerWidth: ta.clientWidth - (parseFloat(cs.paddingLeft) || 0) - (parseFloat(cs.paddingRight) || 0),
      padY,
      minHeight: parseFloat(cs.minHeight) || 68,
      maxHeight: Math.min(lineHeight * 6 + padY, window.innerHeight * 0.22),
    });
    ta.style.height = `${layout.height}px`;
    el.backupScrollHint.hidden = !layout.scrollable;
  }

  function openExportPanel() {
    closeBackupPanels();
    const summary = grove.backupSummary(restDays, themeStats);
    if (summary.totalRests === 0 && summary.statsTotal === 0) {
      toast('还没有小记可以导出，先歇一回吧 🌱');
      return;
    }
    el.backupCodeOut.value = grove.exportBackupCode(restDays, themeStats);
    el.backupExportSummary.textContent =
      `这份备份含 ${summary.dayCount} 天小记 · 歇过 ${summary.totalRests} 次 · ${summary.treeCount} 棵松`;
    el.backupExportPanel.hidden = false;
    fitBackupCode();
    el.backupCodeOut.focus();
    el.backupCodeOut.select();
  }

  function openImportPanel() {
    closeBackupPanels();
    el.backupImportPanel.hidden = false;
    el.backupCodeIn.focus();
  }

  async function copyBackupCode() {
    const code = el.backupCodeOut.value;
    if (!code) return;
    try {
      if (navigator.clipboard && navigator.clipboard.writeText) {
        await navigator.clipboard.writeText(code);
      } else {
        el.backupCodeOut.focus();
        el.backupCodeOut.select();
        if (!document.execCommand('copy')) throw new Error('copy failed');
      }
      toast('备份码已复制，去另一台设备粘贴导入 🌲');
    } catch {
      el.backupCodeOut.focus();
      el.backupCodeOut.select();
      toast('请长按或按 ⌘C 手动复制这段备份码');
    }
  }

  function confirmImportBackup() {
    const parsed = grove.parseBackupCode(el.backupCodeIn.value);
    if (!parsed.ok) {
      el.backupImportNote.textContent = BACKUP_ERRORS[parsed.reason] || BACKUP_ERRORS.format;
      el.backupImportNote.classList.add('is-error');
      el.backupImportNote.classList.remove('is-ok');
      return;
    }
    const merged = grove.mergeRecords(restDays, themeStats, parsed.restDays, parsed.themeStats);
    restDays = merged.restDays;
    themeStats = merged.themeStats;
    save();
    render();
    renderSettingsPanel();
    if (!el.overlayGrove.hidden) renderGroveModal();

    const after = grove.backupSummary(restDays, themeStats);
    const gained = merged.addedRests > 0
      ? `补进 ${merged.addedRests} 次休息，现在共 ${after.totalRests} 次 · ${after.treeCount} 棵松`
      : '这台设备的小记已是最新，松林没有变化';
    el.backupImportNote.textContent = `${gained} 🌲`;
    el.backupImportNote.classList.add('is-ok');
    el.backupImportNote.classList.remove('is-error');
    el.backupCodeIn.value = '';
    toast(merged.addedRests > 0 ? '小记已合并，松林长高了 🌲' : '已导入，本机记录已是最新');
  }

  function groveViewModel() {
    return grove.computeGroveViewModel(restDays, themeStats, THEMES);
  }

  function showGroveWhisper(text) {
    clearTimeout(groveWhisperTimer);
    el.forestWhisper.textContent = text;
    el.forestWhisper.classList.add('is-show');
    groveWhisperTimer = setTimeout(() => el.forestWhisper.classList.remove('is-show'), 2200);
  }

  function renderGroveModal() {
    const vm = groveViewModel();
    const isDark = window.matchMedia && window.matchMedia('(prefers-color-scheme: dark)').matches;

    el.forestStageBadge.textContent = `${vm.stage.badgeIcon} ${vm.stage.name}`;
    el.forestSummary.textContent = vm.summaryText;
    el.forestCanvas.innerHTML = grove.buildForestSvg(vm, {
      gradId: 'groveGrad',
      attrs: ' class="forest-svg" filter="url(#crayon-soft)"',
      palette: isDark ? grove.PALETTE_DARK : null,
    });
    el.forestStageBox.dataset.stage = vm.stage.id;
    el.forestCopy.textContent = vm.stage.copy;
    el.forestProgressText.textContent = vm.progressText;

    el.forestConeSlots.textContent = '';
    for (let i = 0; i < grove.RESTS_PER_TREE; i++) {
      const slot = document.createElement('span');
      slot.className = 'forest-cone-slot' + (i < vm.sproutStep ? ' is-lit' : '');
      el.forestConeSlots.appendChild(slot);
    }

    el.milestoneGrid.textContent = '';
    vm.milestones.forEach((ms) => {
      const card = document.createElement('button');
      card.type = 'button';
      card.className = 'milestone-card' + (ms.unlocked ? ' is-unlocked' : '');
      card.title = ms.unlocked ? ms.unlockedText : ms.targetText;
      const icon = document.createElement('span');
      icon.className = 'milestone-icon';
      icon.textContent = ms.icon;
      const title = document.createElement('span');
      title.className = 'milestone-title';
      title.textContent = ms.title;
      const state = document.createElement('span');
      state.className = 'milestone-state';
      state.textContent = ms.unlocked ? '已点亮' : ms.targetText;
      card.append(icon, title, state);
      if (ms.unlocked) {
        card.addEventListener('click', () => {
          card.classList.remove('is-bounce');
          void card.offsetWidth;
          card.classList.add('is-bounce');
          showGroveWhisper(ms.unlockedText);
        });
      } else {
        card.disabled = true;
      }
      el.milestoneGrid.appendChild(card);
    });

    renderGroveWeek();
    renderPreference(vm);
  }

  function renderPreference(vm) {
    const pref = vm.preference;
    el.prefInsightText.textContent = pref.insightCopy;
    el.prefTopChip.hidden = !pref.topTheme;
    if (pref.topTheme) el.prefTopChip.textContent = `最爱 · ${pref.topTheme.name}`;
    el.prefLegacyNote.hidden = !pref.hasLegacyGap;

    const showBars = pref.mode === 'active';
    el.prefBarList.hidden = !showBars;
    el.prefEmptyChips.hidden = showBars;

    el.prefBarList.textContent = '';
    if (showBars) {
      pref.items.forEach((item) => {
        const row = document.createElement('div');
        row.className = 'pref-bar-row' + (item.isTop ? ' is-top' : '');
        const name = document.createElement('span');
        name.className = 'pref-bar-name';
        name.textContent = item.name;
        const track = document.createElement('span');
        track.className = 'pref-bar-track';
        const fill = document.createElement('span');
        fill.className = 'pref-bar-fill' + (item.isTop ? ' is-top' : '');
        fill.style.width = `${item.barWidthPercent}%`;
        track.appendChild(fill);
        const value = document.createElement('span');
        value.className = 'pref-bar-value' + (item.count > 0 ? '' : ' is-zero');
        value.textContent = item.count > 0 ? `${item.count} 次 · ${item.sharePercent}%` : '还没试过';
        row.append(name, track, value);
        el.prefBarList.appendChild(row);
      });
    } else {
      THEMES.forEach((theme) => {
        const chip = document.createElement('span');
        chip.className = 'pref-empty-chip';
        chip.textContent = theme.name;
        el.prefEmptyChips.appendChild(chip);
      });
    }
  }

  function openGrove() {
    renderGroveModal();
    el.overlayGrove.hidden = false;
    syncModalBodyLock();
    const card = el.overlayGrove.querySelector('.grove-modal-card');
    if (card) {
      card.scrollTop = 0;
      card.focus();
    }
  }

  function closeGrove() {
    el.overlayGrove.hidden = true;
    clearTimeout(groveWhisperTimer);
    el.forestWhisper.classList.remove('is-show');
    syncModalBodyLock();
  }

  // ---------- 渲染同步 ----------
  function isNudgePhase() {
    return phase === 'working' && remaining <= 30000 && remaining > 0;
  }

  function syncThemeUI() {
    const t = currentTheme();
    el.nextCueName.textContent = t.name;
    el.alertTitle.textContent = t.name;
    el.alertCue.textContent = t.cue;
    el.sanctuaryTitle.textContent = t.name;

    // 提醒与休息态的松松直接表演当前休息动作的动态 Emoji！
    pines.alert.dataset.state = `rest-${t.id}`;
    pines.sanctuary.dataset.state = `rest-${t.id}`;
    el.breathHalo.classList.toggle('is-breathing', Boolean(t.hasBreath));
    el.sanctuary.classList.toggle('has-breath', Boolean(t.hasBreath));
  }

  // ---------- 60fps 严格同频 4-2-6 呼吸训练波形图 ----------
  // x: 20 -> 340 共 320px 对应完整 12 秒周期：
  // 0~4s 吸气爬升 (20 -> 126.7) | 4~6s 屏息平顶 (126.7 -> 180) | 6~12s 呼气缓降 (180 -> 340)
  const WAVE_X0 = 20;
  const WAVE_W = 320;
  const WAVE_BASE_Y = 86;
  const WAVE_AMP = 62;

  function breathElevation(t) {
    const c = ((t % 12) + 12) % 12;
    if (c < 4) return 0.5 - 0.5 * Math.cos((c / 4) * Math.PI);
    if (c < 6) return 1;
    return 0.5 + 0.5 * Math.cos(((c - 6) / 6) * Math.PI);
  }

  function buildFullWaveTrack() {
    let d = '';
    const steps = 120;
    for (let i = 0; i <= steps; i++) {
      const t = (i / steps) * 12;
      const x = WAVE_X0 + (t / 12) * WAVE_W;
      const y = WAVE_BASE_Y - breathElevation(t) * WAVE_AMP;
      d += `${i === 0 ? 'M' : 'L'}${x.toFixed(1)} ${y.toFixed(1)} `;
    }
    el.waveTrack.setAttribute('d', d);
  }
  buildFullWaveTrack();

  const BREATH_COLORS = {
    inhale: {
      orb: '#dcffec',
      halo: 'rgba(94, 224, 168, 0.36)',
      drop: '#5ee0a8',
      bgHalo: 'radial-gradient(circle, rgba(94, 224, 168, 0.30) 0%, rgba(94, 224, 168, 0.06) 64%, transparent 74%)',
    },
    hold: {
      orb: '#fff8db',
      halo: 'rgba(242, 214, 133, 0.38)',
      drop: '#f2d685',
      bgHalo: 'radial-gradient(circle, rgba(242, 214, 133, 0.28) 0%, rgba(242, 214, 133, 0.05) 64%, transparent 74%)',
    },
    exhale: {
      orb: '#e0f5ff',
      halo: 'rgba(126, 198, 232, 0.34)',
      drop: '#7ec6e8',
      bgHalo: 'radial-gradient(circle, rgba(126, 198, 232, 0.28) 0%, rgba(126, 198, 232, 0.05) 64%, transparent 74%)',
    },
  };

  function resetBreathVisuals() {
    el.breathHalo.style.transform = '';
    el.breathHalo.style.opacity = '';
    el.breathHalo.style.background = '';
    delete el.microGuideLabel.dataset.seg;
    const pineWhole = pines.sanctuary.querySelector('.pine-whole');
    if (pineWhole) pineWhole.style.transform = '';
  }

  function renderBreathWaveFrame() {
    const elapsedSec = Math.max(0, (Date.now() - sanctuaryStartedAt) / 1000);
    const cycle = elapsedSec % 12;
    const hNow = breathElevation(cycle);
    const curX = WAVE_X0 + (cycle / 12) * WAVE_W;
    const curY = WAVE_BASE_Y - hNow * WAVE_AMP;

    let seg = 'inhale';
    if (cycle < 4) {
      seg = 'inhale';
      el.microGuideLabel.textContent = `慢慢吸气 · ${Math.ceil(4 - cycle)} 秒`;
    } else if (cycle < 6) {
      seg = 'hold';
      el.microGuideLabel.textContent = `轻轻屏息 · ${Math.ceil(6 - cycle)} 秒`;
    } else {
      seg = 'exhale';
      el.microGuideLabel.textContent = `缓缓呼出 · ${Math.ceil(12 - cycle)} 秒`;
    }
    const palette = BREATH_COLORS[seg];
    el.microGuideLabel.dataset.seg = seg;

    // 1. 绘制从 0s 到当前时刻 cycle 的精准点亮路径与光幕
    const sampleCount = Math.max(2, Math.ceil((cycle / 12) * 100));
    let activePath = '';
    for (let i = 0; i <= sampleCount; i++) {
      const t = (i / sampleCount) * cycle;
      const x = WAVE_X0 + (t / 12) * WAVE_W;
      const y = WAVE_BASE_Y - breathElevation(t) * WAVE_AMP;
      activePath += `${i === 0 ? 'M' : 'L'}${x.toFixed(1)} ${y.toFixed(1)} `;
    }
    const areaPath = `${activePath}L${curX.toFixed(1)} ${WAVE_BASE_Y + 4} L${WAVE_X0} ${WAVE_BASE_Y + 4} Z`;

    el.waveMain.setAttribute('d', activePath);
    el.waveArea.setAttribute('d', areaPath);

    // 2. 光珠 + 垂线严格落在当前波形点上并切换对应阶段色阶
    el.waveOrb.setAttribute('cx', curX.toFixed(1));
    el.waveOrb.setAttribute('cy', curY.toFixed(1));
    el.waveOrb.style.fill = palette.orb;
    el.waveOrb.style.filter = `drop-shadow(0 0 10px ${palette.drop})`;

    el.waveOrbHalo.setAttribute('cx', curX.toFixed(1));
    el.waveOrbHalo.setAttribute('cy', curY.toFixed(1));
    el.waveOrbHalo.setAttribute('r', (11 + hNow * 9).toFixed(1));
    el.waveOrbHalo.style.fill = palette.halo;

    el.waveDrop.setAttribute('x1', curX.toFixed(1));
    el.waveDrop.setAttribute('y1', curY.toFixed(1));
    el.waveDrop.setAttribute('x2', curX.toFixed(1));
    el.waveDrop.setAttribute('y2', String(WAVE_BASE_Y + 2));
    el.waveDrop.setAttribute('stroke', palette.drop);

    // 3. 100% 毫秒级同步松松与背景光环的呼吸起伏与色阶！
    const haloScale = 0.72 + hNow * 0.46;
    const haloOpacity = 0.36 + hNow * 0.6;
    el.breathHalo.style.transform = `scale(${haloScale.toFixed(3)})`;
    el.breathHalo.style.opacity = haloOpacity.toFixed(3);
    el.breathHalo.style.background = palette.bgHalo;

    const pineWhole = pines.sanctuary.querySelector('.pine-whole');
    if (pineWhole) {
      const pScale = 0.96 + hNow * 0.09;
      pineWhole.style.transform = `scale(${pScale.toFixed(3)})`;
    }

    // 4. 精确同步底部三段色标高亮
    Array.from(el.breathTempo.children).forEach((node) => {
      node.classList.toggle('is-active', node.dataset.seg === seg);
    });
  }

  function startBreathWaveLoop() {
    if (waveRafId) return;
    const loop = () => {
      if (el.sanctuary.hidden || !currentTheme().hasBreath) {
        waveRafId = 0;
        resetBreathVisuals();
        return;
      }
      renderBreathWaveFrame();
      waveRafId = requestAnimationFrame(loop);
    };
    waveRafId = requestAnimationFrame(loop);
  }

  function stopBreathWaveLoop() {
    if (waveRafId) {
      cancelAnimationFrame(waveRafId);
      waveRafId = 0;
    }
    resetBreathVisuals();
  }

  function updateSanctuaryGuide() {
    const t = currentTheme();
    const elapsedSec = Math.max(0, (Date.now() - sanctuaryStartedAt) / 1000);

    // 步骤文案按进度柔和轮换
    const stepIdx = Math.min(t.steps.length - 1, Math.floor(elapsedSec / 25) % t.steps.length);
    el.sanctuaryStep.textContent = t.steps[stepIdx];

    if (t.hasBreath) {
      // 4s 吸气 · 2s 停顿 · 6s 呼气 — 流动波形图
      el.microGuide.hidden = false;
      el.breathWaveWrap.hidden = false;
      el.microTrack.hidden = true;
      renderBreathWaveFrame();
      startBreathWaveLoop();
    } else if (t.hasEyeTimer) {
      // 20-20-20 护眼 20 秒远眺倒数
      stopBreathWaveLoop();
      el.microGuide.hidden = false;
      el.breathWaveWrap.hidden = true;
      el.microTrack.hidden = false;
      if (elapsedSec < 20) {
        const left = Math.ceil(20 - elapsedSec);
        el.microGuideLabel.textContent = `远眺护眼倒数 · 还剩 ${left} 秒`;
        el.microFill.style.width = `${Math.round((elapsedSec / 20) * 100)}%`;
      } else {
        el.microGuideLabel.textContent = '20 秒远眺完成，眼睛舒服多啦 ✨';
        el.microFill.style.width = '100%';
        if (!eyeChimePlayed) {
          eyeChimePlayed = true;
          playChime();
        }
      }
    } else {
      stopBreathWaveLoop();
      el.microGuide.hidden = true;
      el.breathWaveWrap.hidden = true;
      el.microTrack.hidden = true;
    }
  }

  function renderTimeAndDial() {
    const visualPhase = isNudgePhase() ? 'nudge' : phase;
    el.stageCard.dataset.phase = visualPhase;

    // 同步松松主界面 & 迷你胶囊表情态（若正在主卡短时预览切换动作则保留预览态）
    const pineState =
      visualPhase === 'resting'
        ? `rest-${currentTheme().id}`
        : visualPhase === 'snoozed'
          ? 'working'
          : visualPhase;
    if (!swapPreviewActive) pines.main.dataset.state = pineState;
    pines.mini.dataset.state = pineState;

    // 计算时间显示（核心：工作态弱化秒数跳动，减少焦虑）
    const minsLeft = Math.max(1, Math.ceil(remaining / 60000));
    const nearEnd = remaining <= 60000;

    if (phase === 'idle') {
      el.timeMain.innerHTML = `${settings.work}<span class="unit">分钟</span>`;
      el.miniTime.textContent = `${settings.work} 分钟`;
      document.title = '放青松';
    } else if (phase === 'working') {
      if (showExactSeconds || nearEnd) {
        el.timeMain.textContent = fmtClock(remaining);
      } else {
        el.timeMain.innerHTML = `约 ${minsLeft}<span class="unit">分钟</span>`;
      }
      el.miniTime.textContent = nearEnd ? fmtClock(remaining) : `约 ${minsLeft}m`;
      document.title = isNudgePhase()
        ? '✨ 快歇会儿 · 放青松'
        : `🌲 ${minsLeft}m · 放青松`;
    } else if (phase === 'meeting') {
      el.timeMain.textContent = '静音中';
      el.miniTime.textContent = '开会静音';
      document.title = '🔕 开会暂停 · 放青松';
    } else if (phase === 'snoozed') {
      const sLeft = Math.max(0, resumeAt - Date.now());
      el.timeMain.textContent = fmtClock(sLeft);
      el.miniTime.textContent = `延后 ${fmtClock(sLeft)}`;
      document.title = '⏳ 稍后休息 · 放青松';
    } else if (phase === 'alert') {
      el.timeMain.textContent = '到点啦';
      el.miniTime.textContent = '该歇一下';
      document.title = '🌲 该歇一下啦 · 放青松';
    } else if (phase === 'resting') {
      const rClock = fmtClock(remaining);
      el.timeMain.textContent = rClock;
      el.miniTime.textContent = `休息 ${rClock}`;
      document.title = `🌲 ${rClock} 休息中 · 放青松`;
    }

    // 沉浸剧场时钟
    el.sanctuaryClock.textContent = fmtClock(previewMode ? previewRestRemaining : remaining);

    // 进度环
    const total =
      phase === 'resting' || phase === 'alert'
        ? settings.rest * 60000
        : settings.work * 60000;
    const frac =
      phase === 'idle' ? 1 : total > 0 ? Math.max(0, Math.min(1, remaining / total)) : 1;
    el.dialArc.style.strokeDasharray = String(CIRCUMFERENCE);
    el.dialArc.style.strokeDashoffset = String(Math.round(CIRCUMFERENCE * (1 - frac)));
  }

  function render() {
    renderTimeAndDial();
    syncThemeUI();

    el.meetingDrawer.hidden = phase !== 'meeting';
    el.nextCueBar.hidden = phase === 'meeting';

    // 仅在守护工作态允许点击时间切换秒数，避免静音/待机态出现误导性提示
    if (phase === 'working') {
      el.timeMain.setAttribute('role', 'button');
      el.timeMain.setAttribute('tabindex', '0');
      el.timeMain.title = '点击切换精确秒数显示';
    } else {
      el.timeMain.removeAttribute('role');
      el.timeMain.removeAttribute('tabindex');
      el.timeMain.removeAttribute('title');
    }

    if (phase === 'idle') {
      el.statusText.textContent = `每 ${settings.work} 分钟提醒休息 ${settings.rest} 分钟`;
      el.timeSub.textContent = '开启后自动循环，不用反复手动打卡';
      el.btnPrimary.className = 'btn primary';
      el.btnPrimary.textContent = '开启今日守护';
      el.btnSecondary.hidden = true;
      el.btnReset.hidden = true;
      el.miniStatus.textContent = '点击开启今日守护';
      el.miniAction.textContent = '开启';
    } else if (phase === 'working') {
      if (isNudgePhase()) {
        el.statusText.textContent = '快到休息时间 · 顺手保存一下';
        el.timeSub.textContent = '30 秒后松松会来提醒你歇会儿';
        el.miniStatus.textContent = '马上休息，顺手保存';
      } else {
        el.statusText.textContent = '守护中 · 安心忙你的';
        el.timeSub.textContent = showExactSeconds ? '点时间可切回柔和分钟显示' : '后提醒你歇一下 · 点时间可看秒数';
        el.miniStatus.textContent = `下一站：${currentTheme().name}`;
      }
      el.btnPrimary.className = 'btn meeting-btn';
      el.btnPrimary.innerHTML = `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M18.36 6.64A9 9 0 0 1 20.77 15"/><path d="M6.16 6.16a9 9 0 1 0 12.68 12.68"/><line x1="2" y1="2" x2="22" y2="22"/></svg>开会暂停`;
      el.btnSecondary.hidden = false;
      el.btnSecondary.textContent = '现在歇一下';
      el.btnReset.hidden = false;
      el.miniAction.textContent = '开会暂停';
    } else if (phase === 'meeting') {
      el.statusText.textContent = '开会勿扰 · 已静音';
      el.timeSub.textContent = resumeAt ? fmtResumeLabel(resumeAt) : '放心开会，散会后点下方继续';
      el.btnPrimary.className = 'btn primary';
      el.btnPrimary.textContent = '散会了，继续守护';
      el.btnSecondary.hidden = true;
      el.btnReset.hidden = true;
      el.miniStatus.textContent = resumeAt ? fmtResumeLabel(resumeAt) : '散会后点击恢复';
      el.miniAction.textContent = '恢复';
      syncMeetingChips();
    } else if (phase === 'snoozed') {
      el.statusText.textContent = '稍后再提醒';
      el.timeSub.textContent = `${fmtTimeOfDay(resumeAt)} 再轻声叫你休息`;
      el.btnPrimary.className = 'btn primary';
      el.btnPrimary.textContent = '现在就去歇一下';
      el.btnSecondary.hidden = false;
      el.btnSecondary.textContent = '开会暂停';
      el.btnReset.hidden = true;
      el.miniStatus.textContent = '稍后提醒休息';
      el.miniAction.textContent = '去休息';
    } else if (phase === 'alert') {
      el.statusText.textContent = '到点啦 · 该歇一下';
      el.timeSub.textContent = `${currentTheme().name}：${currentTheme().cue}`;
      el.btnPrimary.className = 'btn primary';
      el.btnPrimary.textContent = `跟着歇 ${settings.rest} 分钟`;
      el.btnSecondary.hidden = false;
      el.btnSecondary.textContent = '5 分钟后';
      el.btnReset.hidden = true;
      el.miniStatus.textContent = currentTheme().name;
      el.miniAction.textContent = '去休息';
    } else if (phase === 'resting') {
      el.statusText.textContent = `休息中 · ${currentTheme().name}`;
      el.timeSub.textContent = currentTheme().cue;
      el.btnPrimary.className = 'btn primary';
      el.btnPrimary.textContent = '展开沉浸休息画面';
      el.btnSecondary.hidden = false;
      el.btnSecondary.textContent = '歇好了';
      el.btnReset.hidden = true;
      el.miniStatus.textContent = currentTheme().name;
      el.miniAction.textContent = '展开休息';
    }

    // 底部极轻正向回馈（松果小点）
    const todayCount = restDays[todayKey()] || 0;
    const groveVM = groveViewModel();
    el.todayRestLabel.textContent = todayCount > 0
      ? (groveVM.treeCount > 0
        ? `今天已放青松 ${todayCount} 次 · 林间 ${groveVM.treeCount} 棵松`
        : `今天已放青松 ${todayCount} 次`)
      : '今天还没歇过';
    el.coneDots.textContent = '';
    const dotsToShow = Math.min(todayCount, 8);
    for (let i = 0; i < dotsToShow; i++) {
      const d = document.createElement('span');
      d.className = 'cone-dot';
      el.coneDots.appendChild(d);
    }
  }

  function renderSettingsPanel() {
    el.setWork.value = settings.work;
    el.setRest.value = settings.rest;
    el.setNotify.checked = settings.notify;
    el.setSound.checked = settings.sound;
    el.setAutostart.checked = settings.autoStart;
    if (el.autostartSub) {
      el.autostartSub.textContent = `每天打开浏览器直接开始 ${settings.work} 分钟循环`;
    }
    updateNotifyStatus();
    syncSoundUI();

    // 同步预设高亮
    Array.from(el.presetRow.children).forEach((btn) => {
      const match =
        Number(btn.dataset.work) === settings.work &&
        Number(btn.dataset.rest) === settings.rest;
      btn.classList.toggle('is-on', match);
    });
  }

  // 本周松林小记（只记休息次数）
  function renderGroveWeek() {
    el.groveWeek.textContent = '';
    let weekSum = 0;
    const weekdays = ['日', '一', '二', '三', '四', '五', '六'];
    for (let i = 6; i >= 0; i--) {
      const d = new Date();
      d.setDate(d.getDate() - i);
      const k = dateKey(d);
      const c = restDays[k] || 0;
      weekSum += c;

      const col = document.createElement('div');
      col.className = 'grove-day' + (i === 0 ? ' is-today' : '');
      const badge = document.createElement('div');
      badge.className = 'grove-badge' + (c > 0 ? ' has-rest' : '');
      badge.textContent = c > 0 ? String(c) : '·';
      badge.title = `${d.getMonth() + 1}月${d.getDate()}日：放青松 ${c} 次`;
      const lbl = document.createElement('span');
      lbl.textContent = i === 0 ? '今' : weekdays[d.getDay()];
      col.appendChild(badge);
      col.appendChild(lbl);
      el.groveWeek.appendChild(col);
    }
    el.groveWeekTotal.textContent = `本周已放青松 ${weekSum} 次`;
    el.groveWarmNote.textContent =
      weekSum >= 10 ? '节奏很棒，照顾好自己 ✨' : weekSum > 0 ? '每一次停下来都很值得' : '从今天第一颗小松果开始吧';
  }

  // ---------- 戳一戳松松互动彩蛋 ----------
  function pokePine() {
    pines.main.classList.remove('is-poked');
    void pines.main.offsetWidth;
    pines.main.classList.add('is-poked');

    // 飘出 3 棵迷你小松树
    el.leafBurst.textContent = '';
    for (let i = 0; i < 3; i++) {
      const pine = document.createElement('span');
      pine.className = 'leaf-particle';
      pine.innerHTML = MINI_PINE_SVG;
      const angle = -130 + i * 45 + (Math.random() * 20 - 10);
      const dist = 46 + Math.random() * 24;
      pine.style.setProperty('--lx', `${Math.round(Math.cos((angle * Math.PI) / 180) * dist)}px`);
      pine.style.setProperty('--ly', `${Math.round(Math.sin((angle * Math.PI) / 180) * dist)}px`);
      pine.style.setProperty('--lr', `${Math.round(Math.random() * 50 - 25)}deg`);
      el.leafBurst.appendChild(pine);
    }

    // 休息态收起剧场回到首页时，点松松直接无痕切换休息动作
    if (phase === 'resting') {
      swapTheme(false);
      el.pokeBubble.classList.remove('is-show');
      render();
      return;
    }

    const bucket = isNudgePhase()
      ? POKE_LINES.nudge
      : POKE_LINES[phase] || POKE_LINES.working;
    const text = bucket[Math.floor(Math.random() * bucket.length)];
    el.pokeBubble.textContent = text;
    el.pokeBubble.classList.add('is-show');
    clearTimeout(pokeTimer);
    pokeTimer = setTimeout(() => el.pokeBubble.classList.remove('is-show'), 2300);
  }

  // ---------- 心跳 ----------
  let lastNudgeState = false;
  function tick() {
    const now = Date.now();
    if (phase === 'working') {
      remaining = Math.max(0, endsAt - now);
      const nudging = isNudgePhase();
      if (nudging !== lastNudgeState) {
        lastNudgeState = nudging;
        render();
      }
      if (remaining <= 0) {
        lastNudgeState = false;
        enterAlert(true);
      } else {
        renderTimeAndDial();
      }
    } else if (phase === 'resting') {
      remaining = Math.max(0, endsAt - now);
      if (remaining <= 0) {
        completeRest(false);
      } else {
        renderTimeAndDial();
        if (!el.sanctuary.hidden) updateSanctuaryGuide();
      }
    } else if (phase === 'meeting' && resumeAt > 0 && now >= resumeAt) {
      resumeFromMeeting(false);
    } else if (phase === 'snoozed') {
      if (now >= resumeAt) {
        enterAlert(true);
      } else {
        renderTimeAndDial();
      }
    } else if (previewMode && !el.sanctuary.hidden && !el.sanctuaryActive.hidden) {
      previewRestRemaining = Math.max(0, previewRestRemaining - 250);
      renderTimeAndDial();
      updateSanctuaryGuide();
      if (previewRestRemaining <= 0) showRestComplete(true);
    }
  }

  // ---------- 事件绑定 ----------
  el.btnPrimary.addEventListener('click', () => {
    if (phase === 'idle') startGuard(true);
    else if (phase === 'working') enterMeetingPause();
    else if (phase === 'meeting') resumeFromMeeting(false);
    else if (phase === 'snoozed') startRest(true);
    else if (phase === 'alert') startRest(true);
    else if (phase === 'resting') openSanctuary(false);
  });

  el.btnSecondary.addEventListener('click', () => {
    if (phase === 'idle' || phase === 'working' || phase === 'meeting') startRest(true);
    else if (phase === 'snoozed') enterMeetingPause();
    else if (phase === 'alert') snoozeAlert();
    else if (phase === 'resting') completeRest(false);
  });

  el.btnReset.addEventListener('click', () => {
    startGuard(true);
    toast(`已重置为新的 ${settings.work} 分钟守护`);
  });

  el.timeMain.addEventListener('click', () => {
    if (phase !== 'working') return;
    showExactSeconds = !showExactSeconds;
    render();
  });

  el.dialStage.addEventListener('click', pokePine);
  el.dialStage.addEventListener('keydown', (e) => {
    if (e.key === 'Enter') pokePine();
  });

  // 首页任意位置点击屏幕时，小红帽小松树轻微摇摆、眨眨眼回应
  let babyTapTimer = 0;
  function triggerBabyTap() {
    if (!el.sanctuary.hidden || !el.overlayAlert.hidden || !el.overlaySettings.hidden || !el.overlayGrove.hidden) return;
    if (phase === 'resting') return;
    clearTimeout(babyTapTimer);
    [pines.main, pines.mini].forEach((svg) => {
      if (!svg) return;
      svg.classList.remove('is-baby-tap');
      void svg.getBoundingClientRect();
      svg.classList.add('is-baby-tap');
    });
    babyTapTimer = setTimeout(() => {
      [pines.main, pines.mini].forEach((svg) => svg && svg.classList.remove('is-baby-tap'));
    }, 780);
  }
  document.addEventListener('pointerdown', triggerBabyTap);

  el.btnSwapCue.addEventListener('click', () => swapTheme(true));

  // 开会快捷芯片
  el.meetingChips.addEventListener('click', (e) => {
    const chip = e.target.closest('.chip');
    if (!chip) return;
    const mode = chip.dataset.mode;
    if (mode === 'min') setMeetingAutoResume('min', Number(chip.dataset.min));
    else setMeetingAutoResume(mode);
  });

  el.meetingUntilInput.addEventListener('input', () => {
    if (meetingMode === 'until') {
      resumeAt = parseUntilTime(el.meetingUntilInput.value);
      syncMeetingChips();
      save();
      render();
    }
  });

  // 顶栏工具
  el.btnAmbient.addEventListener('click', toggleAmbientWind);
  el.btnMini.addEventListener('click', () => document.body.classList.toggle('is-mini'));
  el.miniExpand.addEventListener('click', () => document.body.classList.remove('is-mini'));
  el.miniAction.addEventListener('click', () => el.btnPrimary.click());
  el.btnSettings.addEventListener('click', openSettings);
  el.btnGrove.addEventListener('click', openGrove);
  el.btnOpenGrove.addEventListener('click', openGrove);
  el.groveClose.addEventListener('click', closeGrove);
  el.overlayGrove.addEventListener('click', (e) => {
    if (e.target === el.overlayGrove) closeGrove();
  });
  el.forestStageBox.addEventListener('click', () => {
    const lines = groveViewModel().whispers;
    showGroveWhisper(lines[Math.floor(Math.random() * lines.length)]);
  });
  el.forestStageBox.addEventListener('keydown', (e) => {
    if (e.key !== 'Enter' && e.key !== ' ') return;
    e.preventDefault();
    el.forestStageBox.click();
  });
  if (window.matchMedia) {
    const darkQuery = window.matchMedia('(prefers-color-scheme: dark)');
    const onSchemeChange = () => {
      if (!el.overlayGrove.hidden) renderGroveModal();
    };
    if (darkQuery.addEventListener) darkQuery.addEventListener('change', onSchemeChange);
    else if (darkQuery.addListener) darkQuery.addListener(onSchemeChange);
  }

  // 提醒弹层
  el.alertPineSwap.addEventListener('click', () => swapTheme(false));
  el.alertStart.addEventListener('click', () => {
    if (previewMode) {
      hideAlert();
      openSanctuary(true);
      return;
    }
    startRest(true);
  });
  el.alertSnooze.addEventListener('click', () => {
    if (previewMode) {
      hideAlert();
      toast('预览已关闭，不影响当前计时');
      return;
    }
    snoozeAlert();
  });
  el.alertSkip.addEventListener('click', () => {
    if (previewMode) {
      hideAlert();
      return;
    }
    skipBreak();
  });
  el.alertClose.addEventListener('click', () => {
    if (previewMode) {
      hideAlert();
      return;
    }
    snoozeAlert();
  });
  el.btnNudgeMeeting.addEventListener('click', () => {
    enterMeetingPause();
    setMeetingAutoResume('min', 30);
    toast('已转为开会静音 30 分钟，安心开会 🔕');
  });

  // 沉浸休息剧场
  el.sanctuarySound.addEventListener('click', toggleAmbientWind);
  el.sanctuarySwap.addEventListener('click', () => swapTheme(false));
  el.sanctuaryPineBtn.addEventListener('click', () => swapTheme(false));
  el.sanctuaryDone.addEventListener('click', () => {
    if (previewMode) {
      showRestComplete(true);
      return;
    }
    completeRest(false);
  });
  el.completeNext.addEventListener('click', finishCompleteAndStartNext);
  el.completePause.addEventListener('click', () => {
    clearCompleteCountdown();
    swapTheme(false);
    closeSanctuary();
    render();
    toast('好，先歇会儿，准备好再点开启守护');
  });
  el.sanctuaryMin.addEventListener('click', () => {
    closeSanctuary();
    if (phase === 'resting') toast('已在后台继续休息倒计时');
  });

  // 设置面板
  el.settingsClose.addEventListener('click', closeSettings);
  el.overlaySettings.addEventListener('click', (e) => {
    if (e.target === el.overlaySettings) closeSettings();
  });

  el.soundscapeRow.addEventListener('click', (e) => {
    const btn = e.target.closest('.preset-btn');
    if (!btn) return;
    switchSoundScene(btn.dataset.scene);
  });
  el.btnSoundToggleSettings.addEventListener('click', toggleAmbientWind);
  el.setAmbientVol.addEventListener('input', (e) => updateAmbientVolume(e.target.value));

  el.presetRow.addEventListener('click', (e) => {
    const btn = e.target.closest('.preset-btn');
    if (!btn) return;
    settings.work = Number(btn.dataset.work);
    settings.rest = Number(btn.dataset.rest);
    if (phase === 'idle') remaining = settings.work * 60000;
    save();
    renderSettingsPanel();
    render();
    toast(`已切换节奏：每 ${settings.work} 分钟休息 ${settings.rest} 分钟`);
  });

  const bindNum = (input, key, min, max) => {
    input.addEventListener('change', () => {
      settings[key] = clampInt(input.value, min, max, DEFAULT_SETTINGS[key]);
      input.value = settings[key];
      if (phase === 'idle' && key === 'work') remaining = settings.work * 60000;
      save();
      renderSettingsPanel();
      render();
      toast('节奏已更新，下一轮生效');
    });
  };
  bindNum(el.setWork, 'work', 1, 120);
  bindNum(el.setRest, 'rest', 1, 30);

  el.setNotify.addEventListener('change', () => {
    settings.notify = el.setNotify.checked;
    if (settings.notify) requestNotify();
    save();
    updateNotifyStatus();
  });

  el.setSound.addEventListener('change', () => {
    settings.sound = el.setSound.checked;
    save();
    if (settings.sound) playChime(true);
  });

  el.btnTestChime.addEventListener('click', (e) => {
    e.preventDefault();
    e.stopPropagation();
    playChime(true);
  });

  el.setAutostart.addEventListener('change', () => {
    settings.autoStart = el.setAutostart.checked;
    save();
  });

  el.btnPreviewAlert.addEventListener('click', () => {
    closeSettings();
    openAlertModal(true);
  });

  // 内联两步清空确认（零浏览器原生 confirm 弹窗！）
  function resetClearButton() {
    clearTimeout(clearArmTimer);
    el.btnClearData.dataset.armed = '';
    el.btnClearData.className = 'btn ghost';
    el.btnClearData.textContent = '清空小记';
  }

  el.btnClearData.addEventListener('click', () => {
    if (el.btnClearData.dataset.armed !== '1') {
      el.btnClearData.dataset.armed = '1';
      el.btnClearData.className = 'btn danger-soft';
      el.btnClearData.textContent = '再次点击确认清空';
      clearTimeout(clearArmTimer);
      clearArmTimer = setTimeout(resetClearButton, 3500);
      return;
    }
    restDays = {};
    themeStats = {};
    resetClearButton();
    save();
    renderSettingsPanel();
    render();
    if (!el.overlayGrove.hidden) renderGroveModal();
    toast('松林与小记已清空');
  });

  // 小记搬家
  el.btnExportBackup.addEventListener('click', openExportPanel);
  el.btnImportBackup.addEventListener('click', openImportPanel);
  el.btnCopyBackup.addEventListener('click', copyBackupCode);
  el.btnCloseExport.addEventListener('click', closeBackupPanels);
  el.btnCloseImport.addEventListener('click', closeBackupPanels);
  el.btnConfirmImport.addEventListener('click', confirmImportBackup);
  el.backupCodeIn.addEventListener('input', () => {
    if (!el.backupImportNote.classList.contains('is-error')) return;
    el.backupImportNote.textContent = BACKUP_IMPORT_HINT;
    el.backupImportNote.classList.remove('is-error');
  });
  window.addEventListener('resize', () => {
    if (!el.overlaySettings.hidden) fitBackupCode();
  });

  // 键盘快捷键：Esc 关闭弹层，Space 快速开会暂停 / 开启 / 恢复
  document.addEventListener('keydown', (e) => {
    if (e.key === 'Escape') {
      if (!el.overlayGrove.hidden) { closeGrove(); return; }
      if (!el.overlaySettings.hidden) { closeSettings(); return; }
      if (!el.overlayAlert.hidden) {
        if (previewMode) hideAlert();
        else snoozeAlert();
        return;
      }
      if (!el.sanctuary.hidden) { closeSanctuary(); return; }
      return;
    }

    if (e.code !== 'Space') return;
    const tag = (e.target.tagName || '').toLowerCase();
    if (tag === 'input' || tag === 'textarea' || tag === 'button') return;
    if (!el.overlaySettings.hidden || !el.overlayGrove.hidden || !el.overlayAlert.hidden || !el.sanctuary.hidden) return;
    e.preventDefault();
    el.btnPrimary.click();
  });

  document.addEventListener('visibilitychange', () => {
    if (!document.hidden) tick();
  });
  window.addEventListener('beforeunload', save);

  // ---------- 启动 ----------
  updateDaytimeTheme();
  load();
  syncSoundUI();
  if (phase === 'idle' && settings.autoStart) {
    startGuard(true);
  } else {
    render();
    if (phase === 'alert') openAlertModal(false);
  }
  setInterval(tick, 250);
  setInterval(updateDaytimeTheme, 600000);
})();
