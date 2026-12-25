(() => {
  'use strict';

  const STORAGE_KEY = 'fangqingsong.v2';
  const CIRCUMFERENCE = 2 * Math.PI * 92; // r=92 -> ~578.05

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
    birds: { label: '晨林鸟鸣', icon: '🌲' },
    insects: { label: '夏夜虫鸣', icon: '🌙' },
    rain: { label: '松林细雨', icon: '🌧️' },
  };

  // ---------- 可编程分层动态「松松 Emoji」SVG 工厂 ----------
  function createPineSVG(sizeClass = '') {
    return `
      <svg class="pine-emoji ${sizeClass}" viewBox="0 0 200 200" aria-hidden="true">
        <!-- 地面柔影 -->
        <ellipse cx="102" cy="172" rx="48" ry="9" fill="var(--pine-ground)" />

        <!-- 小红帽小树伙伴（工作/待机时安静陪伴） -->
        <g class="pine-baby" filter="url(#crayon-soft)">
          <rect x="151" y="144" width="14" height="22" rx="5" fill="var(--pine-trunk)" transform="rotate(-14 158 155)" />
          <path d="M158 104 C168 104 174 113 171 122 C180 126 182 140 172 148 C164 153 147 151 141 143 C135 135 139 124 146 121 C144 112 150 104 158 104 Z" fill="var(--pine-baby)" />
          <!-- 小红帽 -->
          <path d="M159 95 C166 93 174 99 175 107 C171 110 163 108 157 104 C155 101 156 96 159 95 Z" fill="var(--pine-hat)" />
          <circle cx="152" cy="126" r="2.2" fill="var(--pine-face)" />
          <circle cx="163" cy="129" r="2.2" fill="var(--pine-face)" />
          <path d="M154.5 133 Q157 136 160 134" stroke="var(--pine-face)" stroke-width="2" fill="none" stroke-linecap="round" />
          <circle cx="148" cy="130" r="3" fill="var(--pine-blush)" opacity="0.6" />
          <circle cx="166" cy="133" r="3" fill="var(--pine-blush)" opacity="0.6" />
        </g>

        <!-- 主角松松 -->
        <g class="pine-whole">
          <!-- 左右树干小脚（走两步时交替迈腿） -->
          <g class="pine-foot-l" filter="url(#crayon-soft)">
            <rect x="76" y="142" width="18" height="26" rx="7" fill="var(--pine-trunk)" />
          </g>
          <g class="pine-foot-r" filter="url(#crayon-soft)">
            <rect x="106" y="142" width="18" height="26" rx="7" fill="var(--pine-trunk-dark)" />
          </g>

          <!-- 左右小树枝手臂 -->
          <g class="pine-arm-l">
            <path d="M56 104 C40 98 30 88 22 76" stroke="var(--pine-trunk)" stroke-width="5.5" stroke-linecap="round" fill="none" />
            <path d="M22 76 L15 72 M22 76 L20 67 M22 76 L28 70" stroke="var(--pine-trunk)" stroke-width="3.6" stroke-linecap="round" />
          </g>
          <g class="pine-arm-r">
            <path d="M144 104 C160 98 170 88 178 76" stroke="var(--pine-trunk)" stroke-width="5.5" stroke-linecap="round" fill="none" />
            <path d="M178 76 L185 72 M178 76 L180 67 M178 76 L172 70" stroke="var(--pine-trunk)" stroke-width="3.6" stroke-linecap="round" />
          </g>

          <!-- 蓬松三层云朵松树冠 -->
          <g class="pine-crown">
            <path
              filter="url(#crayon-soft)"
              d="M100 32
                 C126 32 142 49 137 70
                 C154 78 158 102 143 116
                 C156 128 150 150 124 152
                 H76
                 C50 150 44 128 57 116
                 C42 102 46 78 63 70
                 C58 49 74 32 100 32 Z"
              fill="url(#pineGrad)"
            />

            <!-- 腮红 -->
            <ellipse cx="77" cy="86" rx="8.5" ry="5.5" fill="var(--pine-blush)" opacity="0.62" />
            <ellipse cx="123" cy="86" rx="8.5" ry="5.5" fill="var(--pine-blush)" opacity="0.62" />

            <!-- 表情 A：清澈睁眼（支持眨眼与远眺） -->
            <g class="pine-eyes-open">
              <circle cx="86" cy="76" r="3.8" fill="var(--pine-face)" />
              <circle cx="114" cy="76" r="3.8" fill="var(--pine-face)" />
              <circle cx="84.8" cy="74.6" r="1.2" fill="#ffffff" opacity="0.85" />
              <circle cx="112.8" cy="74.6" r="1.2" fill="#ffffff" opacity="0.85" />
            </g>

            <!-- 表情 B：开心月牙眼 -->
            <g class="pine-eyes-happy">
              <path d="M79 78 Q86 70 93 78" stroke="var(--pine-face)" stroke-width="3.4" stroke-linecap="round" fill="none" />
              <path d="M107 78 Q114 70 121 78" stroke="var(--pine-face)" stroke-width="3.4" stroke-linecap="round" fill="none" />
            </g>

            <!-- 表情 C：安静闭眼 / 会议打盹 -->
            <g class="pine-eyes-sleep">
              <path d="M79 77 Q86 83 93 77" stroke="var(--pine-face)" stroke-width="3.2" stroke-linecap="round" fill="none" />
              <path d="M107 77 Q114 83 121 77" stroke="var(--pine-face)" stroke-width="3.2" stroke-linecap="round" fill="none" />
            </g>

            <!-- 温柔微笑 -->
            <path d="M92 86 Q100 94 108 86" stroke="var(--pine-face)" stroke-width="3.2" stroke-linecap="round" fill="none" />

            <!-- 道具：临近休息的小嫩芽 -->
            <g class="pine-prop-sprout">
              <path d="M100 32 Q100 20 109 16 Q106 26 100 29" fill="#8fe082" />
              <path d="M100 32 Q99 21 90 18 Q93 27 100 29" fill="#63c778" />
            </g>
          </g>

          <!-- 道具：喝口水的小瓷杯 -->
          <g class="pine-prop-cup">
            <rect x="114" y="102" width="24" height="24" rx="6" fill="#fffaf0" stroke="#c8d6c4" stroke-width="2" />
            <path d="M138 108 C146 108 146 120 138 120" stroke="#c8d6c4" stroke-width="2.6" fill="none" stroke-linecap="round" />
            <path d="M119 109 H133" stroke="#85cdf0" stroke-width="3" stroke-linecap="round" />
            <circle cx="122" cy="95" r="2.2" fill="#85cdf0" opacity="0.85" />
            <circle cx="131" cy="91" r="1.8" fill="#85cdf0" opacity="0.7" />
          </g>
        </g>

        <!-- 道具：看远处的小白云 -->
        <g class="pine-prop-cloud">
          <path d="M36 44 C36 38 42 34 47 36 C50 30 60 30 63 36 C68 35 73 39 73 44 C73 48 69 50 65 50 H43 C39 50 36 48 36 44 Z" fill="rgba(255,255,255,0.82)" />
        </g>

        <!-- 道具：开会打盹 zzz -->
        <g class="pine-prop-zzz" fill="var(--amber)" font-weight="700">
          <text class="zzz-1" x="142" y="54" font-size="18">z</text>
          <text class="zzz-2" x="158" y="38" font-size="13">z</text>
        </g>

        <!-- 道具：开会静音小徽章 -->
        <g class="pine-prop-mute">
          <circle cx="48" cy="54" r="14" fill="var(--amber-soft)" stroke="var(--amber)" stroke-width="1.5" />
          <path d="M44 50 L49 46 V62 L44 58 H41 V50 Z" fill="var(--amber)" />
          <line x1="52" y1="50" x2="57" y2="58" stroke="var(--amber)" stroke-width="1.8" stroke-linecap="round" />
          <line x1="57" y1="50" x2="52" y2="58" stroke="var(--amber)" stroke-width="1.8" stroke-linecap="round" />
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
    btnPreviewAlert: $('btn-preview-alert'),
    btnClearData: $('btn-clear-data'),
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
  pines.complete.dataset.state = 'alert';

  // ---------- 应用状态 ----------
  let settings = { ...DEFAULT_SETTINGS };
  let restDays = {}; // { 'YYYY-MM-DD': count }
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

  // 智能挑选贴合当前时段的休息动作（零决策成本）
  function smartInitialThemeIndex() {
    const h = new Date().getHours();
    if (h < 12) return Math.random() < 0.5 ? 1 : 2; // 上午：喝口水 / 看远处
    if (h < 17) return Math.random() < 0.5 ? 0 : 3; // 下午：伸懒腰 / 转肩颈
    return Math.random() < 0.5 ? 4 : 5; // 傍晚：闭眼养神 / 走两步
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

  // ---------- Web Audio：轻柔风铃 & 大自然冥想音景（晨林鸟鸣 / 夏夜虫鸣 / 松林细雨） ----------
  let audioCtx = null;
  let natureEngine = null;
  let engineSeq = 0;
  let windOn = false;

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

  function createNoiseBuffer(ctx, type = 'pink', seconds = 4) {
    const size = ctx.sampleRate * seconds;
    const buffer = ctx.createBuffer(2, size, ctx.sampleRate);
    for (let ch = 0; ch < 2; ch++) {
      const out = buffer.getChannelData(ch);
      if (type === 'white') {
        for (let i = 0; i < size; i++) out[i] = (Math.random() * 2 - 1) * 0.32;
      } else {
        let b0 = 0, b1 = 0, b2 = 0, b3 = 0, b4 = 0, b5 = 0, b6 = 0;
        for (let i = 0; i < size; i++) {
          const w = Math.random() * 2 - 1;
          b0 = 0.99886 * b0 + w * 0.0555179;
          b1 = 0.99332 * b1 + w * 0.0750759;
          b2 = 0.96900 * b2 + w * 0.1538520;
          b3 = 0.86650 * b3 + w * 0.3104856;
          b4 = 0.55000 * b4 + w * 0.5329522;
          b5 = -0.7616 * b5 - w * 0.0168980;
          out[i] = (b0 + b1 + b2 + b3 + b4 + b5 + b6 + w * 0.5362) * 0.14;
          b6 = w * 0.115926;
        }
      }
    }
    return buffer;
  }

  // 🌲 森林鸟鸣（清脆山雀连啼 / 婉转画眉 / 远山布谷，空间立体声）
  function triggerBirdCall(ctx, dest) {
    const now = ctx.currentTime + 0.03;
    const pan = ctx.createStereoPanner ? ctx.createStereoPanner() : null;
    const target = pan || dest;
    if (pan) {
      pan.pan.value = Math.random() * 1.4 - 0.7;
      pan.connect(dest);
    }

    const kind = Math.random();
    if (kind < 0.48) {
      // 清脆山雀二~三连音
      const notes = Math.random() < 0.45 ? 2 : 3;
      const base = 2300 + Math.random() * 950;
      for (let i = 0; i < notes; i++) {
        const t0 = now + i * (0.145 + Math.random() * 0.045);
        const dur = 0.12 + Math.random() * 0.05;
        const osc = ctx.createOscillator();
        const mod = ctx.createOscillator();
        const modGain = ctx.createGain();
        const gain = ctx.createGain();
        osc.type = 'sine';
        osc.frequency.setValueAtTime(base * (i === 1 ? 1.18 : 1), t0);
        osc.frequency.exponentialRampToValueAtTime(base * (i === 1 ? 0.95 : 1.26), t0 + dur);
        mod.frequency.value = 36 + Math.random() * 16;
        modGain.gain.value = 70;
        mod.connect(modGain).connect(osc.frequency);
        gain.gain.setValueAtTime(0.0001, t0);
        gain.gain.linearRampToValueAtTime(0.16, t0 + 0.018);
        gain.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
        osc.connect(gain).connect(target);
        osc.start(t0);
        mod.start(t0);
        osc.stop(t0 + dur + 0.03);
        mod.stop(t0 + dur + 0.03);
      }
    } else if (kind < 0.78) {
      // 婉转林鸟滑音
      const t0 = now;
      const dur = 0.36;
      const f1 = 2100 + Math.random() * 850;
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(f1, t0);
      osc.frequency.exponentialRampToValueAtTime(f1 * 1.28, t0 + 0.13);
      osc.frequency.exponentialRampToValueAtTime(f1 * 0.86, t0 + dur);
      gain.gain.setValueAtTime(0.0001, t0);
      gain.gain.linearRampToValueAtTime(0.14, t0 + 0.04);
      gain.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
      osc.connect(gain).connect(target);
      osc.start(t0);
      osc.stop(t0 + dur + 0.04);
    } else {
      // 远山布谷两音（空灵松弛）
      const freqs = [740, 587.33];
      freqs.forEach((f, idx) => {
        const t0 = now + idx * 0.34;
        const dur = idx === 0 ? 0.24 : 0.42;
        const osc = ctx.createOscillator();
        const gain = ctx.createGain();
        osc.type = 'sine';
        osc.frequency.setValueAtTime(f, t0);
        osc.frequency.exponentialRampToValueAtTime(f * 0.96, t0 + dur);
        gain.gain.setValueAtTime(0.0001, t0);
        gain.gain.linearRampToValueAtTime(0.13, t0 + 0.045);
        gain.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
        osc.connect(gain).connect(target);
        osc.start(t0);
        osc.stop(t0 + dur + 0.05);
      });
    }
  }

  // 🌙 夏夜虫鸣（清脆蟋蟀/纺织娘颤鸣，左右草丛交替）
  function triggerInsectChirp(ctx, dest) {
    const now = ctx.currentTime + 0.03;
    const pan = ctx.createStereoPanner ? ctx.createStereoPanner() : null;
    const target = pan || dest;
    if (pan) {
      pan.pan.value = Math.random() * 1.5 - 0.75;
      pan.connect(dest);
    }
    const carrierFreq = 3850 + Math.random() * 750;
    const pulses = 4 + Math.floor(Math.random() * 3);
    const osc = ctx.createOscillator();
    const osc2 = ctx.createOscillator();
    const gain = ctx.createGain();

    osc.type = 'sine';
    osc2.type = 'sine';
    osc.frequency.value = carrierFreq;
    osc2.frequency.value = carrierFreq * 1.012;

    gain.gain.setValueAtTime(0.0001, now);
    for (let i = 0; i < pulses; i++) {
      const pStart = now + i * 0.068;
      gain.gain.linearRampToValueAtTime(0.11, pStart + 0.014);
      gain.gain.linearRampToValueAtTime(0.002, pStart + 0.054);
    }
    const endAt = now + pulses * 0.068 + 0.05;
    gain.gain.linearRampToValueAtTime(0.0001, endAt);

    osc.connect(gain);
    osc2.connect(gain);
    gain.connect(target);
    osc.start(now);
    osc2.start(now);
    osc.stop(endAt + 0.04);
    osc2.stop(endAt + 0.04);
  }

  // 🌧️ 松林雨滴（清澈液态水滴声）
  function triggerRainDrop(ctx, dest) {
    const now = ctx.currentTime + 0.02;
    const pan = ctx.createStereoPanner ? ctx.createStereoPanner() : null;
    const target = pan || dest;
    if (pan) {
      pan.pan.value = Math.random() * 1.4 - 0.7;
      pan.connect(dest);
    }
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    const f = 760 + Math.random() * 880;
    osc.type = 'sine';
    osc.frequency.setValueAtTime(f, now);
    osc.frequency.exponentialRampToValueAtTime(f * 1.52, now + 0.075);
    gain.gain.setValueAtTime(0.0001, now);
    gain.gain.linearRampToValueAtTime(0.11, now + 0.01);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + 0.13);
    osc.connect(gain).connect(target);
    osc.start(now);
    osc.stop(now + 0.15);
  }

  function stopNatureEngine(immediate = false) {
    if (!natureEngine) return;
    const eng = natureEngine;
    eng.active = false;
    natureEngine = null;
    eng.timers.forEach((id) => clearTimeout(id));
    try {
      const t = eng.ctx.currentTime;
      eng.master.gain.cancelScheduledValues(t);
      eng.master.gain.setValueAtTime(eng.master.gain.value, t);
      eng.master.gain.linearRampToValueAtTime(0.0001, t + (immediate ? 0.08 : 0.45));
      setTimeout(() => {
        eng.nodes.forEach((n) => {
          try { if (n.stop) n.stop(); } catch {}
          try { if (n.disconnect) n.disconnect(); } catch {}
        });
        try { eng.master.disconnect(); } catch {}
      }, immediate ? 110 : 520);
    } catch {}
  }

  async function startNatureEngine(scene) {
    const mySeq = ++engineSeq;
    stopNatureEngine(true);
    const ctx = await ensureAudioAsync();
    if (mySeq !== engineSeq) return; // 已被更新的切换取代

    const master = ctx.createGain();
    const targetVol = (settings.ambientVol / 100) * 0.85;
    master.gain.setValueAtTime(0.0001, ctx.currentTime);
    master.gain.linearRampToValueAtTime(Math.max(0.04, targetVol), ctx.currentTime + 0.65);
    master.connect(ctx.destination);

    // 柔和深林空间回声
    const reverbBus = ctx.createGain();
    reverbBus.gain.value = 0.85;
    const delayL = ctx.createDelay(1.0);
    const delayFb = ctx.createGain();
    const delayLp = ctx.createBiquadFilter();
    delayL.delayTime.value = 0.26;
    delayFb.gain.value = 0.28;
    delayLp.type = 'lowpass';
    delayLp.frequency.value = 2800;
    reverbBus.connect(master);
    reverbBus.connect(delayL);
    delayL.connect(delayLp).connect(delayFb).connect(delayL);
    delayLp.connect(master);

    const nodes = [reverbBus, delayL, delayFb, delayLp];
    const timers = [];
    const eng = { ctx, master, nodes, timers, active: true, scene };
    natureEngine = eng;

    if (scene === 'birds') {
      // 1a. 清晨微风底床（轻柔低频粉噪）
      const windSrc = ctx.createBufferSource();
      windSrc.buffer = createNoiseBuffer(ctx, 'pink', 4);
      windSrc.loop = true;
      const windFilter = ctx.createBiquadFilter();
      windFilter.type = 'lowpass';
      windFilter.frequency.value = 460;
      const windLfo = ctx.createOscillator();
      const windLfoGain = ctx.createGain();
      windLfo.frequency.value = 0.12;
      windLfoGain.gain.value = 140;
      windLfo.connect(windLfoGain).connect(windFilter.frequency);
      const windGain = ctx.createGain();
      windGain.gain.value = 0.16;
      windSrc.connect(windFilter).connect(windGain).connect(master);
      windSrc.start();
      windLfo.start();
      nodes.push(windSrc, windLfo);

      // 1b. 温暖冥想五度和弦底垫（C4 + G4 极轻柔）
      const padGain = ctx.createGain();
      padGain.gain.value = 0.022;
      padGain.connect(master);
      [261.63, 392.0].forEach((freq) => {
        const osc = ctx.createOscillator();
        osc.type = 'sine';
        osc.frequency.value = freq;
        osc.connect(padGain);
        osc.start();
        nodes.push(osc);
      });

      // 1c. 立刻响起清脆林鸟，随后错落鸣唱
      timers.push(setTimeout(() => { if (eng.active) triggerBirdCall(ctx, reverbBus); }, 120));
      const scheduleBird = () => {
        if (!eng.active) return;
        const gap = 1400 + Math.random() * 2400;
        timers.push(setTimeout(() => {
          if (!eng.active) return;
          triggerBirdCall(ctx, reverbBus);
          if (Math.random() < 0.4) {
            timers.push(setTimeout(() => { if (eng.active) triggerBirdCall(ctx, reverbBus); }, 520 + Math.random() * 480));
          }
          scheduleBird();
        }, gap));
      };
      scheduleBird();
    } else if (scene === 'insects') {
      // 2a. 静谧夏夜微风（更低沉安静）
      const nightSrc = ctx.createBufferSource();
      nightSrc.buffer = createNoiseBuffer(ctx, 'pink', 4);
      nightSrc.loop = true;
      const nightLp = ctx.createBiquadFilter();
      nightLp.type = 'lowpass';
      nightLp.frequency.value = 250;
      const nightGain = ctx.createGain();
      nightGain.gain.value = 0.13;
      nightSrc.connect(nightLp).connect(nightGain).connect(master);
      nightSrc.start();
      nodes.push(nightSrc);

      // 2b. 远处持续夏虫/秋蝉合唱底床（高频带通 + 16Hz 柔和振幅颤动，一听即夏夜！）
      const chorusSrc = ctx.createBufferSource();
      chorusSrc.buffer = createNoiseBuffer(ctx, 'white', 4);
      chorusSrc.loop = true;
      const chorusBp = ctx.createBiquadFilter();
      chorusBp.type = 'bandpass';
      chorusBp.frequency.value = 4350;
      chorusBp.Q.value = 9;
      const chorusGain = ctx.createGain();
      chorusGain.gain.value = 0.065;
      const tremolo = ctx.createOscillator();
      const tremGain = ctx.createGain();
      tremolo.frequency.value = 16;
      tremGain.gain.value = 0.028;
      tremolo.connect(tremGain).connect(chorusGain.gain);
      chorusSrc.connect(chorusBp).connect(chorusGain).connect(master);
      chorusSrc.start();
      tremolo.start();
      nodes.push(chorusSrc, tremolo);

      // 2c. 近处左右草丛蟋蟀清脆鸣唱
      timers.push(setTimeout(() => { if (eng.active) triggerInsectChirp(ctx, reverbBus); }, 140));
      const scheduleBug = () => {
        if (!eng.active) return;
        const gap = 850 + Math.random() * 1450;
        timers.push(setTimeout(() => {
          if (!eng.active) return;
          triggerInsectChirp(ctx, reverbBus);
          scheduleBug();
        }, gap));
      };
      scheduleBug();
    } else {
      // 3a. 绵密细雨丝（中高带通沙沙雨声，和微风截然不同！）
      const rainHigh = ctx.createBufferSource();
      rainHigh.buffer = createNoiseBuffer(ctx, 'white', 4);
      rainHigh.loop = true;
      const rainBp = ctx.createBiquadFilter();
      rainBp.type = 'bandpass';
      rainBp.frequency.value = 2100;
      rainBp.Q.value = 0.7;
      const rainHighGain = ctx.createGain();
      rainHighGain.gain.value = 0.24;
      rainHigh.connect(rainBp).connect(rainHighGain).connect(master);
      rainHigh.start();

      // 3b. 雨打树冠低频包裹感
      const rainLow = ctx.createBufferSource();
      rainLow.buffer = createNoiseBuffer(ctx, 'pink', 4);
      rainLow.loop = true;
      const rainLp = ctx.createBiquadFilter();
      rainLp.type = 'lowpass';
      rainLp.frequency.value = 520;
      const rainLowGain = ctx.createGain();
      rainLowGain.gain.value = 0.28;
      rainLow.connect(rainLp).connect(rainLowGain).connect(master);
      rainLow.start();
      nodes.push(rainHigh, rainLow);

      // 3c. 清脆檐下雨滴持续滴答
      timers.push(setTimeout(() => { if (eng.active) triggerRainDrop(ctx, reverbBus); }, 100));
      const scheduleDrop = () => {
        if (!eng.active) return;
        const gap = 360 + Math.random() * 820;
        timers.push(setTimeout(() => {
          if (!eng.active) return;
          triggerRainDrop(ctx, reverbBus);
          scheduleDrop();
        }, gap));
      };
      scheduleDrop();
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
      btn.classList.toggle('is-on', btn.dataset.scene === settings.soundScene);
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
    if (natureEngine && windOn) {
      const targetVol = (settings.ambientVol / 100) * 0.85;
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
    const key = todayKey();
    restDays[key] = (restDays[key] || 0) + 1;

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

  function swapTheme(showToast = false) {
    themeIndex = (themeIndex + 1) % THEMES.length;
    const t = currentTheme();
    syncThemeUI();
    if (!el.sanctuary.hidden) {
      sanctuaryStartedAt = Date.now();
      eyeChimePlayed = false;
      updateSanctuaryGuide();
    }
    save();
    if (showToast) toast(`已换为：${t.name}`);
  }

  // ---------- 弹层与剧场控制 ----------
  function syncModalBodyLock() {
    const anyOpen =
      !el.overlayAlert.hidden || !el.overlaySettings.hidden || !el.sanctuary.hidden;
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
    el.overlaySettings.querySelector('.dialog-card').focus();
  }

  function closeSettings() {
    el.overlaySettings.hidden = true;
    resetClearButton();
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

    // 同步松松主界面 & 迷你胶囊表情态
    const pineState =
      visualPhase === 'resting'
        ? `rest-${currentTheme().id}`
        : visualPhase === 'snoozed'
          ? 'working'
          : visualPhase;
    pines.main.dataset.state = pineState;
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
    el.todayRestLabel.textContent =
      todayCount > 0 ? `今天已放青松 ${todayCount} 次` : '今天还没歇过';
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
    updateNotifyStatus();
    syncSoundUI();

    // 同步预设高亮
    Array.from(el.presetRow.children).forEach((btn) => {
      const match =
        Number(btn.dataset.work) === settings.work &&
        Number(btn.dataset.rest) === settings.rest;
      btn.classList.toggle('is-on', match);
    });

    // 本周松林小记（只记休息次数）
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
  el.btnOpenGrove.addEventListener('click', openSettings);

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
    resetClearButton();
    save();
    renderSettingsPanel();
    render();
    toast('松林小记已清空');
  });

  // 键盘快捷键：Esc 关闭弹层，Space 快速开会暂停 / 开启 / 恢复
  document.addEventListener('keydown', (e) => {
    if (e.key === 'Escape') {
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
    if (!el.overlaySettings.hidden || !el.overlayAlert.hidden || !el.sanctuary.hidden) return;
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
