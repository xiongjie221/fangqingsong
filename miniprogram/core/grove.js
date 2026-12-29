// 放青松 · 松林视图适配层（计算与画法全部来自双端字节一致的 grove-core.js）
const groveCore = require('./grove-core');
const { THEMES } = require('./themes');

function viewModel(restDays, themeStats) {
  return groveCore.computeGroveViewModel(restDays, themeStats, THEMES);
}

function forestSvg(vm) {
  return groveCore.buildForestSvgDataUri(vm, { gradId: 'groveGrad' });
}

module.exports = Object.assign({}, groveCore, { viewModel, forestSvg });
