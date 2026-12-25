// 放青松 2.0 · 真实大自然实录音源播放器（零低频嗡嗡声，无缝循环）
const SCENES = {
  birds: { id: 'birds', label: '晨林鸟鸣', icon: '🌲', src: '/assets/audio/birds.mp3' },
  insects: { id: 'insects', label: '夏夜虫鸣', icon: '🌙', src: '/assets/audio/insects.mp3' },
  rain: { id: 'rain', label: '松林细雨', icon: '🌧️', src: '/assets/audio/rain.mp3' },
};

let ctx = null;
let playing = false;
let currentScene = 'birds';
let currentVolume = 0.6;
const listeners = new Set();

function emit() {
  const snap = getState();
  listeners.forEach((fn) => {
    try { fn(snap); } catch (e) {}
  });
}

function getState() {
  const info = SCENES[currentScene] || SCENES.birds;
  return {
    playing,
    scene: currentScene,
    label: info.label,
    icon: info.icon,
    volume: Math.round(currentVolume * 100),
  };
}

function on(fn) {
  listeners.add(fn);
  return () => listeners.delete(fn);
}

function ensureContext() {
  if (!ctx) {
    ctx = wx.createInnerAudioContext({ useWebAudioImplement: false });
    ctx.loop = true;
    ctx.obeyMuteSwitch = false;
    ctx.onError(() => {
      playing = false;
      emit();
    });
  }
  return ctx;
}

function init(scene, volPercent) {
  if (SCENES[scene]) currentScene = scene;
  if (typeof volPercent === 'number') {
    currentVolume = Math.min(1, Math.max(0.1, volPercent / 100));
  }
}

function play(scene) {
  if (scene && SCENES[scene]) currentScene = scene;
  const info = SCENES[currentScene] || SCENES.birds;
  const audio = ensureContext();
  try { audio.stop(); } catch (e) {}
  audio.src = info.src;
  audio.loop = true;
  audio.volume = currentVolume * 0.85;
  audio.play();
  playing = true;
  emit();
}

function stop() {
  if (ctx) {
    try { ctx.stop(); } catch (e) {}
  }
  playing = false;
  emit();
}

function toggle() {
  if (playing) {
    stop();
    wx.showToast({ title: '已关闭大自然背景音', icon: 'none', duration: 1400 });
  } else {
    play(currentScene);
    const info = SCENES[currentScene];
    wx.showToast({ title: `已开启：${info.icon} ${info.label}`, icon: 'none', duration: 1400 });
  }
}

function switchScene(scene) {
  if (!SCENES[scene]) return;
  play(scene);
  const info = SCENES[scene];
  wx.showToast({ title: `已切换：${info.icon} ${info.label}`, icon: 'none', duration: 1400 });
}

function setVolume(volPercent) {
  const v = Math.min(100, Math.max(10, Math.round(Number(volPercent) || 60)));
  currentVolume = v / 100;
  if (ctx) ctx.volume = currentVolume * 0.85;
  emit();
  return v;
}

module.exports = { SCENES, init, getState, on, play, stop, toggle, switchScene, setVolume };
