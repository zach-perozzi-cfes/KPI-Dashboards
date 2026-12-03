'use strict';
// The original CFES look: near-black with the brand green / yellow / orange. Every other pack
// only has to list the variables it changes (anything missing falls back to these).
//
// Colour roles (the board CSS in render.js only ever uses these, never raw hex):
//   green / gold / orange   brand accents. Green = good / "out", orange = warning / "in" / down.
//   green-hi, green-lo      lighter / darker green (numbers on dark, bar gradients)
//   green-dk                the shaded gap under the flow-chart lines
//   *-rgb                   the same colour as "r,g,b" so it can be used inside rgba()
//   text, text-2, muted, dim   white, near-white, secondary text, faded text
//   line, line-2, border    hairlines and card borders
//   card-a / card-b         card gradient, top to bottom (card-b is also the solid card colour)
//   panel, panel-2          funnel table cells and header row
//   ink                     text on a gold fill, and the halo behind chart numbers
//   page, stage             the page background behind the screen, and the screen itself
module.exports = {
  id: 'default',
  name: 'CFES default',
  vars: {
    green: '#71a62b', 'green-rgb': '113,166,43',
    'green-hi': '#8cc63f', 'green-hi-rgb': '140,198,63',
    'green-lo': '#5a881c', 'green-dk': '#354d1d',
    gold: '#ffdb05', 'gold-rgb': '255,219,5',
    orange: '#f49c20', 'orange-rgb': '244,156,32',
    text: '#ffffff', 'text-2': '#eaeaea', 'text-2-rgb': '234,234,234', muted: '#a1a1a1', dim: '#474747',
    line: '#333333', 'line-2': '#2c2c2c', border: '#2f2f2f',
    'card-a': '#222222', 'card-b': '#1a1a1a',
    panel: '#1d1d1d', 'panel-2': '#262626', ink: '#1d1d1d',
    page: '#101010', stage: '#141414',
  },
  css: '',
  fx: '',
};
