// 放青松 2.0 · 本地存储封装（数据仅存本机，零登录零上传）
const KEY = 'fangqingsong.mp.v2';
const DEFAULT_SETTINGS = {
  work: 25,
  rest: 5,
  vibrate: true,
  keepScreenOn: false,
  soundScene: 'birds',
  ambientVol: 60,
};

function clampInt(value, min, max, fallback) {
  const num = Math.round(Number(value));
  if (!Number.isFinite(num)) return fallback;
  return Math.min(max, Math.max(min, num));
}

function pad(num) {
  return String(num).padStart(2, '0');
}

function dateKey(date) {
  const d = date || new Date();
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
}

function todayKey() {
  return dateKey(new Date());
}

function load() {
  try {
    const data = wx.getStorageSync(KEY) || wx.getStorageSync('fangqingsong.mp.v1');
    if (data && typeof data === 'object') return data;
  } catch (err) {}
  return null;
}

function save(data) {
  try {
    wx.setStorageSync(KEY, data);
  } catch (err) {}
}

function normalizeSettings(raw) {
  const settings = Object.assign({}, DEFAULT_SETTINGS, raw || {});
  settings.work = clampInt(settings.work, 1, 120, 25);
  settings.rest = clampInt(settings.rest, 1, 30, 5);
  settings.vibrate = Boolean(settings.vibrate);
  settings.keepScreenOn = Boolean(settings.keepScreenOn);
  if (!['birds', 'insects', 'rain'].includes(settings.soundScene)) settings.soundScene = 'birds';
  settings.ambientVol = clampInt(settings.ambientVol, 10, 100, 60);
  return settings;
}

const groveCore = require('./grove-core');

function normalizeThemeStats(raw) {
  return groveCore.normalizeThemeStats(raw);
}

module.exports = { DEFAULT_SETTINGS, clampInt, pad, dateKey, todayKey, load, save, normalizeSettings, normalizeThemeStats };
