// 放青松 ·「种树成林 + 放松偏好」双端同源核心（网页 application/ 与小程序 miniprogram/core/ 字节一致）
(function (root, factory) {
  if (typeof module === 'object' && module.exports) module.exports = factory();
  else root.GroveCore = factory();
})(typeof globalThis !== 'undefined' ? globalThis : this, function () {
  'use strict';

  const VALID_THEME_IDS = ['stretch', 'water', 'far', 'shoulder', 'eye', 'walk', 'squat'];
  const RESTS_PER_TREE = 3;
  const MAX_TREES = 12;

  const THEME_INSIGHTS = {
    stretch: '你最爱伸个懒腰，每次把背脊高高舒展开，僵硬的肩膀也跟着松快啦',
    water: '你最常起身喝口水，温水润润嗓子的片刻，整个人都清爽起来啦',
    far: '你最偏爱看远处，常把视线投向窗外远方，疲惫的眼睛一定很感激你',
    shoulder: '你最喜欢转转肩颈，把攒了半天的紧绷轻轻画着圈卸掉啦',
    eye: '你最享受闭眼养神，安静跟着呼吸慢下来，思绪也变得轻盈许多',
    walk: '你最爱离开工位走两步，慢悠悠溜达一小圈，腰背和灵感都透透气',
    squat: '你最常做几个深蹲，唤醒久坐沉睡的腿脚，全身又充满暖洋洋的活力',
  };

  const STAGES = [
    { id: 'empty', name: '晨雾空地', icon: '🌫️', copy: '空地松软又安静，歇第一回就会冒出小嫩芽啦' },
    { id: 'sprout', name: '破土幼苗', icon: '🌱', copy: '小嫩芽探出头啦，再歇 {{rests}} 次就长成第一棵松' },
    { id: 'sapling', name: '初生小树', icon: '🌿', copy: '林子里已有 {{trees}} 棵小松树，风吹过来沙沙响' },
    { id: 'grove', name: '林间小径', icon: '🌲', copy: '{{trees}} 棵松树连成小树荫啦，肩膀和眼睛都在偷着乐' },
    { id: 'forest', name: '十松成林', icon: '🌳', copy: '十松成林啦，每次停下来都在为心里留一片绿荫' },
    { id: 'deep', name: '苍翠深林', icon: '🏞️', copy: '已是 {{trees}} 棵松的苍翠森林，松松和整片林子陪你深呼吸' },
  ];

  const GROVE_WHISPERS = {
    empty: ['这块地松松软软的，就等你歇第一回啦', '风把云吹过来了，嫩芽还在土里睡觉呢'],
    sprout: ['小芽尖顶开土啦，它在偷偷看你哦', '再歇一会儿，小芽就能站直啦'],
    sapling: ['风穿过小松针，沙沙地在跟你打招呼', '这几棵小松是你亲手歇出来的呀'],
    grove: ['树荫连成片啦，走进来凉快一下', '眼睛和肩膀都在树荫里偷着乐'],
    forest: ['十棵松树一起摇摆，替你鼓掌呢', '小灰兔来林间散步啦，别惊动它'],
    deep: ['整片林子都在替你慢慢深呼吸', '这片苍翠是你一次次停下来攒下的'],
  };

  // 12 个手工黄金树位：远景 5 + 中景 4 + 近景 3（x,y 为树干落地点，尺度已按视觉饱满度校准）
  const TREE_SLOTS = [
    { layer: 'near', x: 250, y: 224, scale: 2.55 },
    { layer: 'mid', x: 132, y: 178, scale: 1.92 },
    { layer: 'near', x: 396, y: 230, scale: 2.4 },
    { layer: 'mid', x: 322, y: 172, scale: 1.84 },
    { layer: 'far', x: 68, y: 138, scale: 1.38 },
    { layer: 'mid', x: 470, y: 180, scale: 2.0 },
    { layer: 'far', x: 208, y: 132, scale: 1.3 },
    { layer: 'near', x: 92, y: 232, scale: 2.46 },
    { layer: 'far', x: 300, y: 136, scale: 1.44 },
    { layer: 'mid', x: 546, y: 174, scale: 1.8 },
    { layer: 'far', x: 410, y: 130, scale: 1.28 },
    { layer: 'far', x: 512, y: 140, scale: 1.46 },
  ];

  // 新苗专属观察位：treeCount < 10 时右下角空白；十松成林后中央前景（此时中景已密，中央反而留白）
  const SPROUT_SLOT = { x: 336, y: 232, scale: 2.3 };
  const SPROUT_SLOT_SPARSE = { x: 566, y: 226, scale: 2.0 };
  const SPROUT_SCALE_STEP1 = 2.8;
  const CONE_SPOTS = [
    { x: 44, y: 232 }, { x: 292, y: 236 }, { x: 356, y: 238 },
    { x: 452, y: 234 }, { x: 150, y: 210 }, { x: 424, y: 212 },
  ];

  function clampInt(value, min, max, fallback) {
    const num = Math.round(Number(value));
    if (!Number.isFinite(num)) return fallback;
    return Math.min(max, Math.max(min, num));
  }

  function normalizeThemeStats(raw) {
    const out = {};
    if (!raw || typeof raw !== 'object') return out;
    VALID_THEME_IDS.forEach((id) => {
      const value = clampInt(raw[id], 0, 999999, 0);
      if (value > 0) out[id] = value;
    });
    return out;
  }

  function sumRestDays(restDays) {
    if (!restDays || typeof restDays !== 'object') return 0;
    return Object.values(restDays).reduce((sum, value) => sum + clampInt(value, 0, 999999, 0), 0);
  }

  function stageFor(totalRests, treeCount) {
    if (totalRests <= 0) return STAGES[0];
    if (treeCount <= 0) return STAGES[1];
    if (treeCount <= 4) return STAGES[2];
    if (treeCount <= 9) return STAGES[3];
    if (treeCount <= 19) return STAGES[4];
    return STAGES[5];
  }

  function buildMilestones(totalRests, treeCount) {
    return [
      { id: 'first-rest', icon: '🌱', title: '初萌新芽', targetText: '歇满 1 次', unlockedText: '第 1 次停下来歇息', unlocked: totalRests >= 1 },
      { id: 'first-tree', icon: '🌲', title: '第一棵松', targetText: '种下 1 棵', unlockedText: '养成第 1 棵小松树', unlocked: treeCount >= 1 },
      { id: 'ten-trees', icon: '🌿', title: '十松成荫', targetText: '种满 10 棵', unlockedText: '养成 10 棵青松林', unlocked: treeCount >= 10 },
      { id: 'twenty-trees', icon: '🏞️', title: '苍翠成林', targetText: '种满 20 棵', unlockedText: '养成 20 棵深林', unlocked: treeCount >= 20 },
    ];
  }

  function buildPreference(totalRests, themeStats, themes) {
    const list = Array.isArray(themes) && themes.length ? themes : VALID_THEME_IDS.map((id) => ({ id, name: id }));
    const stats = normalizeThemeStats(themeStats);
    const statsTotal = VALID_THEME_IDS.reduce((sum, id) => sum + (stats[id] || 0), 0);
    const items = list.map((theme, index) => {
      const count = stats[theme.id] || 0;
      return { id: theme.id, name: theme.name, count, order: index, sharePercent: 0, barWidthPercent: 0, isTop: false };
    });
    const maxCount = items.reduce((max, item) => Math.max(max, item.count), 0);
    items.forEach((item) => {
      item.sharePercent = statsTotal > 0 ? Math.round((item.count / statsTotal) * 100) : 0;
      item.barWidthPercent = maxCount > 0 && item.count > 0
        ? Math.max(8, Math.round((item.count / maxCount) * 100))
        : 0;
    });
    const sorted = items.slice().sort((a, b) => (b.count - a.count) || (a.order - b.order));
    const top = sorted.length && sorted[0].count > 0 ? sorted[0] : null;
    if (top) top.isTop = true;
    const mode = statsTotal > 0 ? 'active' : totalRests > 0 ? 'legacy-wait' : 'empty';
    return {
      mode,
      statsTotal,
      hasLegacyGap: totalRests > statsTotal && statsTotal > 0,
      topTheme: top
        ? { id: top.id, name: top.name, count: top.count, sharePercent: top.sharePercent, insightCopy: THEME_INSIGHTS[top.id] || '' }
        : null,
      insightCopy: top
        ? THEME_INSIGHTS[top.id] || ''
        : mode === 'legacy-wait'
          ? `你已经好好休息过 ${totalRests} 次啦 🌱 从下一次休息开始，松松会替你记下最喜欢的放松动作。`
          : '还没有偏好记录呢，等会儿跟着松松歇第一回，我就知道你最喜欢哪种放松方式啦 🌲',
      items: sorted.map((item) => ({
        id: item.id, name: item.name, count: item.count,
        sharePercent: item.sharePercent, barWidthPercent: item.barWidthPercent, isTop: item.isTop,
      })),
    };
  }

  function computeGroveViewModel(restDays, themeStats, themes) {
    const totalRests = sumRestDays(restDays);
    const treeCount = Math.floor(totalRests / RESTS_PER_TREE);
    const sproutStep = totalRests % RESTS_PER_TREE;
    const restsToNextTree = RESTS_PER_TREE - sproutStep;
    const stageDef = stageFor(totalRests, treeCount);
    const visibleTrees = TREE_SLOTS.slice(0, Math.min(treeCount, MAX_TREES)).map((slot, index) => ({
      slotIndex: index,
      x: slot.x,
      y: slot.y,
      scale: slot.scale,
      layer: slot.layer,
      hasHat: index === 2,
      hasFace: slot.layer !== 'far',
      isNewest: index === Math.min(treeCount, MAX_TREES) - 1,
    }));
    return {
      totalRests,
      treeCount,
      sproutStep,
      restsToNextTree,
      justGrewTree: totalRests > 0 && sproutStep === 0,
      stage: {
        id: stageDef.id,
        name: stageDef.name,
        badgeIcon: stageDef.icon,
        copy: stageDef.copy.replace('{{trees}}', String(treeCount)).replace('{{rests}}', String(restsToNextTree)),
      },
      summaryText: treeCount > 0 ? `已种下 ${treeCount} 棵青松 · 歇过 ${totalRests} 次` : `还没种下松树 · 歇过 ${totalRests} 次`,
      progressText: treeCount > 0
        ? `再好好歇 ${restsToNextTree} 次，就能长出第 ${treeCount + 1} 棵小松树`
        : `再好好歇 ${restsToNextTree} 次，就能长出第 1 棵小松树`,
      visibleTrees,
      bonusCones: Math.min(6, Math.max(0, Math.floor((treeCount - MAX_TREES) / 5))),
      hasBunny: treeCount >= 10,
      milestones: buildMilestones(totalRests, treeCount),
      preference: buildPreference(totalRests, themeStats, themes),
      whispers: GROVE_WHISPERS[stageDef.id] || GROVE_WHISPERS.empty,
    };
  }

  function grovePillText(vm) {
    if (!vm || vm.totalRests <= 0) return '';
    if (vm.justGrewTree) return `🌲 叮！松林里长出了第 ${vm.treeCount} 棵小松树`;
    return `🌱 林间小苗又长高了一截 · 再歇 ${vm.restsToNextTree} 次长出新松树`;
  }

  const PALETTE = {
    leaf1: '#5bc27e', leaf2: '#44ad69', leaf3: '#369758', baby: '#77d493',
    hat: '#d85345', hatDark: '#b9382c', trunk: '#8d684c', trunkDark: '#74533a',
    face: '#203227', blush: '#f29489', ground: '#3e6c4c',
    hillFar: '#d5e4d4', hillNear: '#d0e0d0', skyTop: '#edf3ec', skyBot: '#e3ecdf',
    cloud: '#ffffff', cone: '#c69137', coneDark: '#a5762a',
    bunny: '#b0b8c2', bunnyDark: '#99a2ac', bunnyInk: '#162019', bunnyNose: '#ff338a',
  };

  // 林间夜色：与网页深色模式微气候同源，双端一致（小程序当前恒为昼间）
  const PALETTE_DARK = {
    leaf1: '#4e9e6c', leaf2: '#3d8a5b', leaf3: '#2f7349', baby: '#5aab77',
    hat: '#b8483c', hatDark: '#9c3529', trunk: '#6d5340', trunkDark: '#57402f',
    face: '#0d1712', blush: '#c47a71', ground: '#000000',
    hillFar: '#1b2a21', hillNear: '#203227', skyTop: '#101a14', skyBot: '#16231b',
    cloud: '#cfe3d4', cone: '#c79a48', coneDark: '#9d7530',
    bunny: '#8b939c', bunnyDark: '#767e88', bunnyInk: '#0d1712', bunnyNose: '#d9538f',
  };

  const CROWN_PATH = 'M20 8 C24.5 8 27 11.4 25.8 14.5 C29 15.8 29.8 20 27.6 22.8 C30 24.6 29.6 29 25.2 30 H14.8 C10.4 29 10 24.6 12.4 22.8 C10.2 20 11 15.8 14.2 14.5 C13 11.4 15.5 8 20 8 Z';

  function treeMarkup(tree, palette, options) {
    const gradId = options.gradId;
    const fill = tree.layer === 'near' ? `url(#${gradId})` : tree.layer === 'mid' ? palette.leaf2 : palette.leaf3;
    const opacity = tree.layer === 'far' ? ' opacity="0.78"' : '';
    const parts = [];
    parts.push(`<g class="grove-tree${tree.isNewest ? ' is-newest' : ''}" transform="translate(${tree.x} ${tree.y}) scale(${tree.scale})"${opacity}>`);
    parts.push(`<g transform="translate(-20 -33.6)">`);
    parts.push(`<ellipse cx="20" cy="34.2" rx="12.4" ry="3.1" fill="${palette.ground}" fill-opacity="0.16"/>`);
    parts.push(`<rect x="17.6" y="28.4" width="4.8" height="5.4" rx="1.7" fill="${palette.trunk}"/>`);
    if (tree.layer === 'near') {
      parts.push(`<path d="M19 29.2 V33.2 M21.2 29.2 V33.2" stroke="${palette.trunkDark}" stroke-width="0.7" stroke-opacity="0.5" stroke-linecap="round"/>`);
    }
    parts.push(`<path d="${CROWN_PATH}" fill="${fill}"/>`);
    if (tree.hasHat) {
      parts.push(`<path d="M21.4 5.6 C24.6 4.9 27.6 7 27.4 10.2 C25.2 11.1 21.2 10.2 19.4 8.4 C19.2 6.8 20 6 21.4 5.6 Z" fill="${palette.hat}"/>`);
      parts.push(`<ellipse cx="25.8" cy="5.6" rx="1.9" ry="1.5" fill="${palette.hatDark}" transform="rotate(18 25.8 5.6)"/>`);
    }
    if (tree.hasFace) {
      parts.push(`<circle cx="17.4" cy="18.6" r="1.2" fill="${palette.face}"/>`);
      parts.push(`<circle cx="22.6" cy="18.6" r="1.2" fill="${palette.face}"/>`);
    }
    if (tree.layer === 'near') {
      parts.push(`<ellipse cx="14.6" cy="21.4" rx="2" ry="1.2" fill="${palette.blush}" fill-opacity="0.62"/>`);
      parts.push(`<ellipse cx="25.4" cy="21.4" rx="2" ry="1.2" fill="${palette.blush}" fill-opacity="0.62"/>`);
      parts.push(`<path d="M17.6 22.2 Q20 24.4 22.4 22.2" stroke="${palette.face}" stroke-width="0.9" stroke-linecap="round" fill="none"/>`);
    }
    parts.push('</g></g>');
    return parts.join('');
  }

  function sproutMarkup(step, palette, treeCount) {
    const slot = treeCount >= 10 ? SPROUT_SLOT : SPROUT_SLOT_SPARSE;
    const scale = step === 1 ? SPROUT_SCALE_STEP1 * (slot.scale / SPROUT_SLOT.scale) : slot.scale;
    if (step === 1) {
      return `<g class="grove-sprout" transform="translate(${slot.x} ${slot.y}) scale(${scale})">`
        + `<ellipse cx="0" cy="1" rx="8" ry="2.2" fill="${palette.ground}" fill-opacity="0.14"/>`
        + `<path d="M0 0 Q0 -13 9 -17 Q6 -6 0 -3 Z" fill="#8fe082"/>`
        + `<path d="M0 0 Q-1 -12 -10 -15 Q-7 -5 0 -3 Z" fill="#63c778"/>`
        + '</g>';
    }
    if (step === 2) {
      return `<g class="grove-sprout" transform="translate(${slot.x} ${slot.y}) scale(${scale})">`
        + `<ellipse cx="0" cy="1" rx="9" ry="2.4" fill="${palette.ground}" fill-opacity="0.14"/>`
        + `<rect x="-2.2" y="-9" width="4.4" height="9.6" rx="1.6" fill="${palette.trunk}"/>`
        + `<path d="M0 -30 C6.6 -30 10 -24.6 7.6 -20 C13 -17.6 12.6 -10 6.4 -8.6 H-6.4 C-12.6 -10 -13 -17.6 -7.6 -20 C-10 -24.6 -6.6 -30 0 -30 Z" fill="${palette.baby}"/>`
        + `<circle cx="-2.8" cy="-17.4" r="1.2" fill="${palette.face}"/>`
        + `<circle cx="2.8" cy="-17.4" r="1.2" fill="${palette.face}"/>`
        + '</g>';
    }
    return '';
  }

  function coneMarkup(x, y, palette, scale) {
    const size = scale || 1;
    return `<g transform="translate(${x} ${y}) scale(${size})">`
      + `<ellipse cx="0" cy="0.6" rx="4.6" ry="1.5" fill="${palette.ground}" fill-opacity="0.14"/>`
      + `<path d="M0 -9 C3.4 -7.6 4.6 -3.4 3.2 -0.6 C1.8 1.4 -1.8 1.4 -3.2 -0.6 C-4.6 -3.4 -3.4 -7.6 0 -9 Z" fill="${palette.cone}"/>`
      + `<path d="M-2.6 -5.4 H2.6 M-3 -2.8 H3" stroke="${palette.coneDark}" stroke-width="0.8" stroke-linecap="round"/>`
      + '</g>';
  }

  function bunnyMarkup(palette) {
    return `<g class="grove-bunny" transform="translate(196 236) scale(0.7) translate(-160 -172)">`
      + `<ellipse cx="164" cy="171.5" rx="21" ry="4" fill="${palette.ground}" fill-opacity="0.18"/>`
      + `<path d="M170 154 C174 157 179 161 180.5 165.5 C181.5 168.5 177.5 170 174.5 167.8 C171.5 165.5 168.5 161 167 157 Z" fill="${palette.bunnyDark}"/>`
      + `<path d="M150.5 141 C152.5 125.5 157.8 115.2 162.6 116 C167 116.8 165 128 158.2 142 Z" fill="${palette.bunnyDark}"/>`
      + `<path d="M143.2 141 C143.5 125 147.5 114.6 152.4 115.3 C156.8 116 155.2 127.5 150.2 142 Z" fill="${palette.bunny}"/>`
      + `<circle cx="179" cy="140.5" r="5.6" fill="${palette.bunny}"/>`
      + `<path d="M138.2 148.8 C137.8 142.2 143.2 137.2 150.2 138.4 C153.4 139 155.8 140.4 157.8 142.2 C163.5 138.2 173 138.5 178.5 143.8 C182.8 147.8 181.8 155.2 175.8 158.2 C169.5 161.4 159.5 161 152.5 157.8 C148.8 159.6 143.8 159.4 140.6 156.2 C138.5 154.2 138 151.4 138.2 148.8 Z" fill="${palette.bunny}"/>`
      + `<circle cx="143.2" cy="144.6" r="1.4" fill="${palette.bunnyInk}"/>`
      + `<circle cx="146.8" cy="143.5" r="1.4" fill="${palette.bunnyInk}"/>`
      + `<path d="M142.6 153.2 C145.6 155.4 149.4 153.8 149.6 150" stroke="${palette.bunnyInk}" stroke-width="2.1" stroke-linecap="round" fill="none"/>`
      + `<circle cx="137.8" cy="150.4" r="3.2" fill="${palette.bunnyNose}"/>`
      + `<path d="M153 155 C151 159.5 148.5 163.5 148.5 166.8 C148.5 169.6 152.8 170 154.6 167.2 C156.5 164.2 157.5 159.5 158 156 Z" fill="${palette.bunny}"/>`
      + '</g>';
  }

  function buildForestSvg(vm, options) {
    const opts = options || {};
    const palette = Object.assign({}, PALETTE, opts.palette || {});
    const gradId = opts.gradId || 'groveGrad';
    const treeOpts = { gradId };
    const layers = { far: [], mid: [], near: [] };
    (vm.visibleTrees || []).forEach((tree) => layers[tree.layer].push(treeMarkup(tree, palette, treeOpts)));

    const parts = [];
    parts.push(`<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 600 240" width="600" height="240" preserveAspectRatio="xMidYMid meet"${opts.attrs || ''}>`);
    parts.push('<defs>');
    parts.push(`<linearGradient id="${gradId}" x1="0" y1="0" x2="0.2" y2="1"><stop offset="0%" stop-color="${palette.leaf1}"/><stop offset="55%" stop-color="${palette.leaf2}"/><stop offset="100%" stop-color="${palette.leaf3}"/></linearGradient>`);
    parts.push(`<linearGradient id="${gradId}Sky" x1="0" y1="0" x2="0" y2="1"><stop offset="0%" stop-color="${palette.skyTop}"/><stop offset="100%" stop-color="${palette.skyBot}"/></linearGradient>`);
    parts.push('</defs>');
    parts.push(`<rect x="0" y="0" width="600" height="240" fill="url(#${gradId}Sky)"/>`);
    parts.push(`<g opacity="0.72"><path d="M70 34 C70 24 80 18 89 22 C94 12 112 12 117 22 C126 21 133 27 133 34 C133 40 126 44 118 44 H82 C74 44 70 40 70 34 Z" fill="${palette.cloud}" fill-opacity="0.78"/>`);
    parts.push(`<path d="M436 26 C436 19 443 14 450 16 C454 9 467 9 471 16 C478 15 484 20 484 26 C484 31 478 34 472 34 H446 C440 34 436 31 436 26 Z" fill="${palette.cloud}" fill-opacity="0.66"/></g>`);
    parts.push(`<path d="M0 112 Q150 78 320 106 T600 96 V240 H0 Z" fill="${palette.hillFar}" fill-opacity="0.34"/>`);
    parts.push(layers.far.join(''));
    parts.push(`<path d="M0 158 Q180 132 380 156 T600 148 V240 H0 Z" fill="${palette.hillNear}" fill-opacity="0.3"/>`);
    parts.push(layers.mid.join(''));
    parts.push(`<path d="M0 200 Q200 180 420 198 T600 192 V240 H0 Z" fill="${palette.hillNear}" fill-opacity="0.42"/>`);
    parts.push(layers.near.join(''));
    if (vm.bonusCones > 0) {
      parts.push(CONE_SPOTS.slice(0, vm.bonusCones).map((spot) => coneMarkup(spot.x, spot.y, palette, 1.5)).join(''));
    }
    if (vm.hasBunny) parts.push(bunnyMarkup(palette));
    if (vm.totalRests <= 0) {
      parts.push(`<g class="grove-seed">`);
      parts.push(`<ellipse cx="300" cy="216" rx="26" ry="7" fill="${palette.ground}" fill-opacity="0.1"/>`);
      parts.push(coneMarkup(300, 214, palette, 2.6));
      parts.push(`<path d="M262 220 Q272 214 282 219" stroke="${palette.leaf3}" stroke-width="1.6" stroke-opacity="0.34" stroke-linecap="round" fill="none"/>`);
      parts.push(`<path d="M318 219 Q328 214 338 220" stroke="${palette.leaf3}" stroke-width="1.6" stroke-opacity="0.34" stroke-linecap="round" fill="none"/>`);
      parts.push('</g>');
    } else if (vm.sproutStep > 0) {
      parts.push(sproutMarkup(vm.sproutStep, palette, vm.treeCount));
    }
    parts.push('</svg>');
    return parts.join('');
  }

  function buildForestSvgDataUri(vm, options) {
    return 'data:image/svg+xml,' + encodeURIComponent(buildForestSvg(vm, options));
  }

  // ---------- 小记备份码（网页 ⇄ 小程序 互通，纯本地、零上传） ----------
  const BACKUP_PREFIX = 'FQS1';
  const BACKUP_ALPHABET = 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789-_';

  function bytesToBase64Url(bytes) {
    let out = '';
    for (let i = 0; i < bytes.length; i += 3) {
      const chunk = (bytes[i] << 16) | ((bytes[i + 1] || 0) << 8) | (bytes[i + 2] || 0);
      out += BACKUP_ALPHABET[(chunk >> 18) & 63] + BACKUP_ALPHABET[(chunk >> 12) & 63];
      if (i + 1 < bytes.length) out += BACKUP_ALPHABET[(chunk >> 6) & 63];
      if (i + 2 < bytes.length) out += BACKUP_ALPHABET[chunk & 63];
    }
    return out;
  }

  function base64UrlToBytes(text) {
    const clean = String(text).replace(/[^A-Za-z0-9\-_]/g, '');
    const bytes = [];
    for (let i = 0; i < clean.length; i += 4) {
      const idx = [0, 1, 2, 3].map((k) => BACKUP_ALPHABET.indexOf(clean[i + k]));
      if (idx[0] < 0 || idx[1] < 0) break;
      const chunk = (idx[0] << 18) | (idx[1] << 12) | ((idx[2] < 0 ? 0 : idx[2]) << 6) | (idx[3] < 0 ? 0 : idx[3]);
      bytes.push((chunk >> 16) & 255);
      if (idx[2] >= 0) bytes.push((chunk >> 8) & 255);
      if (idx[3] >= 0) bytes.push(chunk & 255);
    }
    return bytes;
  }

  function utf8Encode(str) {
    const bytes = [];
    for (let i = 0; i < str.length; i += 1) {
      let code = str.charCodeAt(i);
      if (code >= 0xd800 && code <= 0xdbff && i + 1 < str.length) {
        const next = str.charCodeAt(i + 1);
        if (next >= 0xdc00 && next <= 0xdfff) {
          code = ((code - 0xd800) << 10) + (next - 0xdc00) + 0x10000;
          i += 1;
        }
      }
      if (code < 0x80) bytes.push(code);
      else if (code < 0x800) bytes.push(0xc0 | (code >> 6), 0x80 | (code & 63));
      else if (code < 0x10000) bytes.push(0xe0 | (code >> 12), 0x80 | ((code >> 6) & 63), 0x80 | (code & 63));
      else bytes.push(0xf0 | (code >> 18), 0x80 | ((code >> 12) & 63), 0x80 | ((code >> 6) & 63), 0x80 | (code & 63));
    }
    return bytes;
  }

  function utf8Decode(bytes) {
    let out = '';
    for (let i = 0; i < bytes.length;) {
      const byte = bytes[i];
      let code;
      if (byte < 0x80) { code = byte; i += 1; }
      else if (byte < 0xe0) { code = ((byte & 31) << 6) | (bytes[i + 1] & 63); i += 2; }
      else if (byte < 0xf0) { code = ((byte & 15) << 12) | ((bytes[i + 1] & 63) << 6) | (bytes[i + 2] & 63); i += 3; }
      else {
        code = ((byte & 7) << 18) | ((bytes[i + 1] & 63) << 12) | ((bytes[i + 2] & 63) << 6) | (bytes[i + 3] & 63);
        i += 4;
      }
      if (!Number.isFinite(code) || code < 0 || code > 0x10ffff) return null;
      if (code > 0xffff) {
        const adj = code - 0x10000;
        out += String.fromCharCode(0xd800 + (adj >> 10), 0xdc00 + (adj & 1023));
      } else {
        out += String.fromCharCode(code);
      }
    }
    return out;
  }

  function checksum(text) {
    let hash = 5381;
    for (let i = 0; i < text.length; i += 1) hash = ((hash * 33) ^ text.charCodeAt(i)) >>> 0;
    return hash.toString(36).slice(0, 6).toUpperCase();
  }

  function normalizeRestDays(raw) {
    const out = {};
    if (!raw || typeof raw !== 'object') return out;
    Object.keys(raw).forEach((key) => {
      if (!/^\d{4}-\d{2}-\d{2}$/.test(key)) return;
      const value = clampInt(raw[key], 0, 999999, 0);
      if (value > 0) out[key] = value;
    });
    return out;
  }

  function exportBackupCode(restDays, themeStats) {
    const payload = JSON.stringify({
      v: 1,
      d: normalizeRestDays(restDays),
      t: normalizeThemeStats(themeStats),
    });
    const body = bytesToBase64Url(utf8Encode(payload));
    return `${BACKUP_PREFIX}-${body}-${checksum(body)}`;
  }

  function parseBackupCode(code) {
    const text = String(code || '').trim().replace(/\s+/g, '');
    if (!text) return { ok: false, reason: 'empty' };
    const parts = text.split('-');
    // base64url 字母表含 '-'，故只认首段前缀与末段校验码
    if (parts.length < 3 || parts[0].toUpperCase() !== BACKUP_PREFIX) return { ok: false, reason: 'format' };
    const sum = parts[parts.length - 1];
    const body = text.slice(BACKUP_PREFIX.length + 1, text.length - sum.length - 1);
    if (!body) return { ok: false, reason: 'format' };
    if (checksum(body) !== sum.toUpperCase()) return { ok: false, reason: 'checksum' };
    let json;
    try {
      json = utf8Decode(base64UrlToBytes(body));
    } catch (err) {
      return { ok: false, reason: 'decode' };
    }
    if (!json) return { ok: false, reason: 'decode' };
    let data;
    try {
      data = JSON.parse(json);
    } catch (err) {
      return { ok: false, reason: 'decode' };
    }
    if (!data || data.v !== 1) return { ok: false, reason: 'version' };
    const restDays = normalizeRestDays(data.d);
    const themeStats = normalizeThemeStats(data.t);
    if (!Object.keys(restDays).length && !Object.keys(themeStats).length) return { ok: false, reason: 'blank' };
    return { ok: true, restDays, themeStats, totalRests: sumRestDays(restDays) };
  }

  // 合并策略：同一天取较大值（绝不因导入而让用户的林子变矮），动作次数 likewise
  function mergeRecords(localRestDays, localThemeStats, incomingRestDays, incomingThemeStats) {
    const restDays = normalizeRestDays(localRestDays);
    const themeStats = normalizeThemeStats(localThemeStats);
    const incomingDays = normalizeRestDays(incomingRestDays);
    const incomingStats = normalizeThemeStats(incomingThemeStats);
    let addedDays = 0;
    let addedRests = 0;
    Object.keys(incomingDays).forEach((key) => {
      const before = restDays[key] || 0;
      const next = Math.max(before, incomingDays[key]);
      if (next > before) { addedRests += next - before; if (!before) addedDays += 1; }
      restDays[key] = next;
    });
    let addedActions = 0;
    VALID_THEME_IDS.forEach((id) => {
      const before = themeStats[id] || 0;
      const next = Math.max(before, incomingStats[id] || 0);
      if (next > before) addedActions += next - before;
      if (next > 0) themeStats[id] = next;
    });
    return { restDays, themeStats, addedDays, addedRests, addedActions };
  }

  function backupSummary(restDays, themeStats) {
    const days = normalizeRestDays(restDays);
    const totalRests = sumRestDays(days);
    const stats = normalizeThemeStats(themeStats);
    const statsTotal = VALID_THEME_IDS.reduce((sum, id) => sum + (stats[id] || 0), 0);
    return {
      dayCount: Object.keys(days).length,
      totalRests,
      treeCount: Math.floor(totalRests / RESTS_PER_TREE),
      statsTotal,
    };
  }

  // 备份码框布局：短码整段展开不截半行，长码封顶后框内滚动（双端同一算法）
  function backupCodeLayout(code, opts) {
    const o = opts || {};
    const text = String(code == null ? '' : code);
    const fontSize = Math.max(8, Number(o.fontSize) || 12);
    const lineHeight = Math.max(10, Number(o.lineHeight) || fontSize * 1.6);
    const innerWidth = Math.max(40, Number(o.innerWidth) || 260);
    const padY = Math.max(0, Number(o.padY) || 22);
    const minHeight = Math.max(lineHeight + padY, Number(o.minHeight) || 68);
    const maxHeight = Math.max(minHeight, Number(o.maxHeight) || lineHeight * 6 + padY + 2);
    const perLine = Math.max(1, Math.floor(innerWidth / (fontSize * 0.6)));
    const lines = Math.max(1, Math.ceil(text.length / perLine));
    const contentHeight = Math.ceil(lines * lineHeight + padY + 2);
    const height = Math.min(Math.max(contentHeight, minHeight), maxHeight);
    return { lines, contentHeight, height, scrollable: contentHeight > height + 1 };
  }

  return {
    VALID_THEME_IDS, RESTS_PER_TREE, MAX_TREES, THEME_INSIGHTS, STAGES, GROVE_WHISPERS, TREE_SLOTS, PALETTE, PALETTE_DARK,
    normalizeThemeStats, sumRestDays, computeGroveViewModel, grovePillText, buildForestSvg, buildForestSvgDataUri,
    BACKUP_PREFIX, normalizeRestDays, exportBackupCode, parseBackupCode, mergeRecords, backupSummary, backupCodeLayout,
  };
});
