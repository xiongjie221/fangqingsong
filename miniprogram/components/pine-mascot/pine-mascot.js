Component({
  properties: {
    state: {
      type: String,
      value: 'idle',
    },
    size: {
      type: String,
      value: 'normal', // normal | hero | compact
    },
    breathSeg: {
      type: String,
      value: '', // inhale | hold | exhale (used in rest-eye)
    },
  },
});
