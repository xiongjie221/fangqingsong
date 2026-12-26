const { PINE_SVGS, UI_SVGS } = require('../../core/svg-assets');

Component({
  properties: {
    state: {
      type: String,
      value: 'idle',
    },
    size: {
      type: String,
      value: 'normal', // normal | hero | compact | alert
    },
    breathSeg: {
      type: String,
      value: '', // inhale | hold | exhale
    },
    poked: {
      type: Boolean,
      value: false,
    },
    babyTap: {
      type: Boolean,
      value: false,
    },
    dark: {
      type: Boolean,
      value: false,
    },
  },
  data: {
    svgs: PINE_SVGS,
    splashL: UI_SVGS.splashDropL,
    splashR: UI_SVGS.splashDropR,
  },
});
