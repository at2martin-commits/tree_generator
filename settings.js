// How a range is written: "8 m", or "6–10 m" if its ends are different.
export const rangeText = ([low, high], unit) => (low === high ? `${low}${unit}` : `${low}–${high}${unit}`);

// Every setting and its starting value. Number settings start with their lowest and highest both at that value. The page
// makes its controls from this list, and hides one marked `only` in other styles.
export const SETTINGS = {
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
    leafShape: { label: 'Leaf shape', value: 'round', options: ['round', 'pointed', 'long', 'heart', 'maple'] },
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
