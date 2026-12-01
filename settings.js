// How a range is written: "8 m", or "6–10 m" if its ends are different.
export const rangeText = ([low, high], unit) => (low === high ? `${low}${unit}` : `${low}–${high}${unit}`);

// Every setting and its starting value. Number settings start with their lowest and highest both at that value. The page
// makes its controls from this list, and hides one marked `only` in other styles.
export const SETTINGS = {
  'Tree type': {
    type: { label: 'Type', value: 'any tree', options: ['any tree', 'oak', 'maple', 'birch', 'willow', 'pine', 'spruce', 'fir', 'palm'] },
  },
  Style: {
    style: { label: 'Style', value: 'voxel', options: ['voxel', 'low-poly'] },
  },
  Growth: {
    age: { label: 'Age', value: 70, min: 0, max: 100, step: 5, unit: '%', note: '0% seedling, 25% sapling, 50% young, 70% full-grown, 100% old' },
    state: { label: 'Condition', value: 'alive', options: ['alive', 'dead', 'fallen log', 'stump', 'dead stump'] },
  },
  Trunk: {
    height: { label: 'Tree height', value: 8, min: 3, max: 16, step: 0.5, unit: ' m' },
    thickness: { label: 'Thickness', value: 0.9, min: 0.3, max: 2, step: 0.1, unit: ' m' },
    lean: { label: 'Lean', value: 15, min: 0, max: 100, step: 5, unit: '%' },
    twist: { label: 'Twist', value: 25, min: 0, max: 100, step: 5, unit: '%' },
    rough: { label: 'Rough bark', value: 60, min: 0, max: 100, step: 5, unit: '%' },
  },
  Shape: {
    branches: { label: 'Main branches', value: 8, min: 3, max: 14, step: 1, unit: '' },
    bare: { label: 'Bare trunk', value: 35, min: 10, max: 60, step: 5, unit: '%' },
    width: { label: 'Crown width', value: 7.5, min: 2, max: 14, step: 0.5, unit: ' m' },
    crown: { label: 'Crown shape', value: 'round', options: ['round', 'wide top', 'pointed'] },
    roots: { label: 'Roots', value: 50, min: 0, max: 100, step: 5, unit: '%' },
  },
  Leaves: {
    fullness: { label: 'Fullness', value: 55, min: 0, max: 100, step: 5, unit: '%' },
    leafShape: { label: 'Leaf shape', value: 'round', options: ['round', 'pointed', 'long', 'heart', 'maple', 'needles'] },
    leafSize: { label: 'Leaf size', value: 50, min: 20, max: 80, step: 5, unit: ' cm' },
    leafThick: { label: 'Leaf thickness', value: 30, min: 5, max: 100, step: 5, unit: '%' },
  },
  Colours: {
    bark: { label: 'Bark', value: '#75533a' },
    leaf: { label: 'Leaves', value: '#4f9a35' },
  },
  Blocks: {
    block: { label: 'Block size', value: 25, min: 12.5, max: 50, step: 12.5, unit: ' cm', only: 'voxel' },
  },
};

// What picking a tree type sets. Anything not listed goes back to its starting value.
const TYPES = {
  oak: {
    height: [8, 11], thickness: [1.1, 1.6], lean: [0, 15], twist: [25, 45], rough: [70, 90], branches: [8, 12], bare: [20, 30], width: [9, 12],
    roots: [50, 80], fullness: [55, 75], leafSize: [40, 50], bark: '#66503c', leaf: '#4b8033',
  },
  maple: {
    height: [8, 11], thickness: [0.7, 1], lean: [0, 10], twist: [10, 25], rough: [40, 60], branches: [7, 10], bare: [25, 35], width: [6.5, 8.5],
    roots: [30, 55], fullness: [60, 80], leafShape: 'maple', leafSize: [45, 55], leafThick: [10, 20], bark: '#7a6654', leaf: '#d2552b',
  },
  birch: {
    height: [9, 13], thickness: [0.3, 0.5], lean: [0, 20], twist: [5, 20], rough: [20, 40], branches: [7, 11], bare: [35, 45], width: [4, 5.5],
    roots: [0, 15], fullness: [30, 50], leafShape: 'pointed', leafSize: [25, 35], leafThick: [10, 20], bark: '#dcd8cc', leaf: '#86b340',
  },
  willow: {
    height: [7.5, 10], thickness: [0.9, 1.3], lean: [5, 25], twist: [30, 50], rough: [60, 80], branches: [8, 11], bare: [25, 35], width: [8, 10.5],
    roots: [40, 65], fullness: [45, 65], leafShape: 'long', leafSize: [50, 60], leafThick: [10, 20], bark: '#6d5a43', leaf: '#8aa844',
  },
  pine: {
    height: [11, 15], thickness: [0.6, 0.9], lean: [0, 10], twist: [5, 20], rough: [60, 85], branches: [5, 7], bare: [30, 45], width: [5.5, 7.5],
    crown: 'pointed', roots: [20, 40], fullness: [45, 65], leafShape: 'needles', leafSize: [45, 55], leafThick: [10, 20], bark: '#7d5238', leaf: '#4a7f45',
  },
  spruce: {
    height: [10, 14], thickness: [0.5, 0.8], lean: [0, 5], twist: [0, 10], rough: [40, 60], branches: [6, 8], bare: [10, 15], width: [5, 6.5],
    crown: 'pointed', roots: [10, 30], fullness: [60, 80], leafShape: 'needles', leafSize: [45, 55], leafThick: [10, 20], bark: '#665040', leaf: '#3f7560',
  },
  fir: {
    height: [8, 12], thickness: [0.5, 0.8], lean: [0, 5], twist: [0, 10], rough: [20, 40], branches: [7, 9], bare: [10, 15], width: [4.5, 6],
    crown: 'pointed', roots: [10, 30], fullness: [70, 90], leafShape: 'needles', leafSize: [45, 55], leafThick: [15, 25], bark: '#73675c', leaf: '#346b3c',
  },
  palm: {
    height: [8, 12], thickness: [0.4, 0.6], lean: [10, 45], twist: [0, 10], rough: [50, 80], branches: [8, 11], bare: [60, 60], width: [6, 8],
    roots: [0, 10], fullness: [50, 70], leafShape: 'long', leafSize: [45, 55], leafThick: [5, 15], bark: '#94795a', leaf: '#5a9c3c',
  },
};

// Every setting a tree type changes. Style, age, condition and block size stay as they are.
export const typeLook = type => Object.fromEntries(['Trunk', 'Shape', 'Leaves', 'Colours'].flatMap(group => Object.entries(SETTINGS[group]))
  .map(([key, { value }]) => [key, TYPES[type]?.[key] ?? (typeof value === 'number' ? [value, value] : value)]));
