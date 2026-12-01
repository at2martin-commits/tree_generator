// Reads a description such as "smooth straight trunk, dark purple leaves" and works out which settings to change. It
// isn't AI: it only knows the words listed here, and it reports the ones it doesn't know. Only the page needs this file.

import { rangeText, typeLook } from './settings.js';

const WORDS = new Map(); // word -> what it means
const learn = (words, meaning) => words.split(' ').forEach(word => WORDS.set(word, meaning));

// The parts of a tree.
learn('tree trees', { part: 'tree' });
learn('trunk trunks stem', { part: 'trunk' });
learn('bark wood', { part: 'bark' });
learn('branch branches limb limbs twig twigs', { part: 'branches' });
learn('crown canopy top', { part: 'crown' });
learn('root roots', { part: 'roots' });
learn('leaf leaves foliage needle needles frond fronds', { part: 'leaves' });
learn('block blocks voxels cube cubes', { part: 'blocks' });

// Describing words: what they're about (kind) and whether they mean more (1) or less (-1) of it. Forms such as "taller"
// and "bushier" are worked out from these. A setting's name (0) needs a number, or "more" or "less".
learn('tall high long towering', { kind: 'tall', way: 1 });
learn('short low', { kind: 'tall', way: -1 });
learn('height', { kind: 'tall', way: 0 });
learn('wide broad spreading', { kind: 'wide', way: 1 });
learn('narrow', { kind: 'wide', way: -1 });
learn('width', { kind: 'wide', way: 0 });
learn('thick fat chunky stout sturdy', { kind: 'thick', way: 1 });
learn('thin slim skinny slender', { kind: 'thick', way: -1 });
learn('thickness', { kind: 'thick', way: 0 });
learn('big large', { kind: 'big', way: 1 });
learn('huge giant massive enormous', { kind: 'big', way: 1, strength: 2 });
learn('small little', { kind: 'big', way: -1 });
learn('tiny', { kind: 'big', way: -1, strength: 2 });
learn('size', { kind: 'big', way: 0 });
learn('many lots lot plenty', { kind: 'many', way: 1 });
learn('few', { kind: 'many', way: -1 });
learn('full dense bushy lush leafy', { kind: 'full', way: 1 });
learn('sparse airy patchy', { kind: 'full', way: -1 });
learn('fullness', { kind: 'full', way: 0 });
learn('rough bumpy', { kind: 'rough', way: 1 });
learn('smooth', { kind: 'rough', way: -1 });
learn('roughness', { kind: 'rough', way: 0 });
learn('lean leaning slanted tilted', { kind: 'lean', way: 1 });
learn('upright', { kind: 'lean', way: -1 });
learn('twist twisted twisty crooked gnarled wavy curvy curved curly bent', { kind: 'twist', way: 1 });
learn('straight', { kind: 'straight', way: 1 });
learn('round rounded', { kind: 'shape', value: 'round' });
learn('pointed pointy conical cone', { kind: 'shape', value: 'pointed' });
learn('heart', { kind: 'shape', value: 'heart' });
learn('star', { kind: 'shape', value: 'maple' });
for (const type of ['oak', 'birch', 'willow', 'pine', 'spruce', 'fir', 'palm']) learn(`${type} ${type}s`, { kind: 'type', value: type });
learn('maple maples', { kind: 'shape', value: 'maple' }); // a leaf shape, or a type of tree if it isn't about leaves
learn('voxel blocky', { kind: 'style', value: 'voxel' });
learn('lowpoly', { kind: 'style', value: 'low-poly' });
learn('young', { kind: 'age', way: -1 });
learn('old', { kind: 'age', way: 1 });
learn('ancient', { kind: 'age', way: 1, strength: 2 });
learn('age', { kind: 'age', way: 0 });
learn('seedling sprout baby', { kind: 'age', amount: 5 });
learn('sapling', { kind: 'age', amount: 25 });
learn('grown mature adult', { kind: 'age', amount: 70 }); // "full-grown" is turned into "grown"
learn('alive living', { kind: 'state', value: 'alive' });
learn('dead leafless', { kind: 'state', value: 'dead' });
learn('fallen log logs', { kind: 'state', value: 'fallen log' });
learn('stump stumps', { kind: 'state', value: 'stump' });
learn('deadstump', { kind: 'state', value: 'dead stump' }); // "dead stump" and "dead tree stump" are turned into this word
learn('umbrella flat', { kind: 'shape', value: 'wide top' }); // "wide top" and "flat top" are turned into this word
learn('dark deep', { kind: 'color', shade: 'dark' });
learn('light pale', { kind: 'color', shade: 'light' });
learn('bright vivid', { kind: 'color', shade: 'bright' });
for (const [names, value] of Object.entries({
  red: '#c0392f', crimson: '#a3243b', scarlet: '#d13a26', maroon: '#7a2a2e', 'orange autumn fall': '#d9682a', copper: '#b06a3c',
  'gold golden': '#d4a72c', yellow: '#e0c93a', lime: '#9fce3b', spring: '#9bd05a', green: '#4f9a35', olive: '#7f8a35',
  mint: '#8fd6a8', teal: '#2f8f86', turquoise: '#3fb8ae', 'cyan aqua': '#4cc3d9', blue: '#3f74c9', navy: '#2f4a86',
  indigo: '#4d4bb0', purple: '#8a4fc4', violet: '#7d56d6', lavender: '#b39ddb', magenta: '#c23f9c', pink: '#e58fb5',
  white: '#ece9e2', cream: '#e8dcc0', silver: '#b9c0c6', 'grey gray': '#8a8d8f', black: '#2b2a2c', brown: '#75533a', tan: '#b9946a',
})) learn(names, { kind: 'color', value });

// Words that change the next word, then numbers and units (lengths are in metres).
learn('very really super extra extremely much', { strength: 2 });
learn('slightly somewhat fairly', { strength: 0 });
learn('more', { more: 1 });
learn('less fewer', { more: -1 });
learn('no not', { not: true });
'zero one two three four five six seven eight nine ten eleven twelve'.split(' ').forEach((word, number) => learn(word, { number }));
learn('m metre metres meter meters', { unit: 1 });
learn('cm centimetre centimetres centimeter centimeters', { unit: 0.01 });
learn('ft foot feet', { unit: 0.3048 });
learn('% percent', { unit: '%' });
learn('to - – —', { to: true }); // "5 to 10"
learn('between', { between: true }); // "between 5 and 10"

learn('with but plus', { join: 'always' }); // these start a new description
learn('without', { join: 'always', not: true });
learn('and or', { join: 'maybe' }); // these only do after a part, setting name or number, so "smooth and straight trunk" stays together
learn('it', { it: true }); // counts as a part here
learn('a an the this that these those which its i me my you we is are be been was should would could can will do does has have having had ' +
  'make makes made give want wants need needs like please just some of on in at for from as by so all range ranging anywhere about around roughly while there then also think thing things please look looks looking ' +
  'color colors colour colours colored coloured shape shapes shaped style', {}); // words that don't change anything
learn('cedar cypress cherry bamboo baobab cactus', { later: true });

// Which settings each kind of word changes for each part. A minus sign means it does the opposite.
const EFFECTS = {
  tree: { tall: 'height', wide: 'width', thick: 'thickness', big: 'height width thickness', full: 'fullness', rough: 'rough', lean: 'lean', twist: 'twist', straight: '-lean -twist', shape: 'crown', color: 'leaf', style: 'style', age: 'age', state: 'state', type: 'type' },
  trunk: { tall: 'bare', wide: 'thickness', thick: 'thickness', big: 'thickness', rough: 'rough', lean: 'lean', twist: 'twist', straight: '-lean -twist', color: 'bark' },
  bark: { rough: 'rough', color: 'bark' },
  branches: { tall: 'bare', many: 'branches', twist: 'twist', straight: '-twist', color: 'bark' },
  crown: { wide: 'width', big: 'width', thick: 'fullness', full: 'fullness', shape: 'crown', color: 'leaf' },
  roots: { tall: 'roots', wide: 'roots', thick: 'roots', big: 'roots', many: 'roots' },
  leaves: { tall: 'leafShape', wide: 'leafShape', thick: 'leafThick', big: 'leafSize', many: 'fullness', full: 'fullness', shape: 'leafShape', color: 'leaf' },
  blocks: { thick: 'block', big: 'block' },
};
const AMOUNT = { branches: 'branches', roots: 'roots', leaves: 'fullness', blocks: 'block' }; // for "12 branches" and "more roots"
// The part a word is about when none is named. First, the words in CARRIES try the part that was named before them.
const USUAL = { tall: 'tree', wide: 'tree', thick: 'trunk', big: 'tree', full: 'leaves', rough: 'bark', lean: 'trunk', twist: 'trunk', straight: 'trunk', shape: 'crown', color: 'leaves', style: 'tree', age: 'tree', state: 'tree', type: 'tree' };
const WHOLE_TREE = ['style', 'age', 'state', 'type']; // these are always about the whole tree
const CARRIES = ['thick', 'many', 'shape', 'color'];

// What words set: very low, low, slightly low, slightly high, high, very high.
const LEVELS = {
  height: [3, 5, 6.5, 9.5, 12, 16],
  thickness: [0.3, 0.5, 0.7, 1.1, 1.4, 2],
  lean: [0, 0, 5, 25, 50, 100],
  twist: [0, 0, 10, 35, 65, 100],
  rough: [0, 0, 20, 40, 80, 100],
  branches: [3, 4, 6, 10, 12, 14],
  bare: [10, 20, 30, 40, 50, 60],
  width: [2, 4, 6, 9, 11, 14],
  roots: [5, 20, 35, 65, 80, 100],
  fullness: [0, 20, 40, 70, 85, 100],
  leafSize: [20, 30, 40, 60, 70, 80],
  leafThick: [5, 10, 20, 50, 75, 100],
  age: [15, 45, 60, 80, 90, 100],
  block: [12.5, 12.5, 12.5, 37.5, 37.5, 50],
};

// New brightness (v) and colourfulness (s), both 0-1. The lists are for slightly, normal and very; `more` is for "darker".
const SHADES = {
  dark: (v, s, k, more) => [more ? v * [0.9, 0.78, 0.6][k] : Math.min(v, [0.45, 0.34, 0.22][k]), s],
  light: (v, s, k, more) => (more ? [v * [1.08, 1.18, 1.35][k], s * [0.92, 0.82, 0.65][k]] : [Math.max(v, 0.92), Math.min(s, [0.6, 0.5, 0.35][k])]),
  bright: (v, s, k, more) => (more ? [v * [1.08, 1.18, 1.35][k], s * [1.05, 1.12, 1.25][k]] : [Math.max(v, 0.95), s > 0.1 ? Math.max(s, [0.65, 0.75, 0.9][k]) : s]),
};
function shaded(hex, shade, k, more) {
  const rgb = [1, 3, 5].map(i => parseInt(hex.slice(i, i + 2), 16)), max = Math.max(...rgb) || 1, s = 1 - Math.min(...rgb) / max;
  const [v2, s2] = SHADES[shade](max / 255, s, k, more).map(n => Math.min(1, n));
  return '#' + rgb.map(c => Math.round(255 * v2 * (1 - (1 - c / max) * (s && s2 / s))).toString(16).padStart(2, '0')).join('');
}

function meaningOf(word) {
  if (/^\d/.test(word)) return { number: +word };
  if (word[0] === '#') return { kind: 'color', value: word };
  if (WORDS.has(word) || !word.endsWith('er')) return WORDS.get(word);
  const base = [word.slice(0, -2), word.slice(0, -1), word.slice(0, -3), word.slice(0, -3) + 'y'].find(w => WORDS.get(w)?.kind); // tall, wide, big, bushy
  return base && { ...WORDS.get(base), more: 1 };
}

// Finds a known word that is one letter away: swapped, extra, missing or wrong. The first letter must match, so "flower"
// doesn't become "lower", and short words are skipped because they're too easy to mix up.
function closeTo(word) {
  for (let i = 1; i <= word.length; i++) {
    const a = word.slice(0, i), b = word.slice(i), tries = [a + b.slice(1, 2) + b.slice(0, 1) + b.slice(2), a + b.slice(1)];
    for (const c of 'abcdefghijklmnopqrstuvwxyz') tries.push(a + c + b, a + c + b.slice(1));
    const found = tries.find(w => w[0] === word[0] && Math.max(w.length, word.length) > 4 && Object.keys(meaningOf(w) || {}).length);
    if (found) return found;
  }
}

// `look` holds the current settings, with numbers as [lowest, highest]. Returns { changes: { setting: { value, say } },
// fixed, later, unknown }: the new values and how to describe them (or no `say`, if a tree type set them), then lists of corrected spellings, things not ready
// yet and words it doesn't know.
export function readPrompt(text, look, settings) {
  const all = Object.assign({}, ...Object.values(settings)), changes = {}, fixed = [], later = [], unknown = [];
  const now = key => changes[key]?.value ?? look[key];
  const set = (key, value, say) => { changes[key] = { value, say: `${all[key].label} ${say}` }; };
  const setNumber = (key, ...wanted) => { // one number, or both ends of a range
    const { min, max, step, unit } = all[key], low = Math.min(...wanted), high = Math.max(...wanted);
    const ends = [low, high].map(n => +(min + Math.round((Math.min(max, Math.max(min, n)) - min) / step) * step).toFixed(2));
    set(key, ends, rangeText(ends, unit) + (high > max ? ' (highest)' : low < min ? ' (lowest)' : ''));
  };

  const chunks = [];
  const tidy = text.toLowerCase().replace(/n['’]t\b/g, ' not').replace(/['’](s|m|d|ll|ve|re)\b/g, '').replace(/\ba (bit|little)\b/g, 'slightly').replace(/\ba lot (?=more|less|fewer|\w+er\b)/g, 'much ')
    .replace(/\b(wide|flat)[ -]top(ped)?\b/g, 'umbrella').replace(/\blow[ -]poly\b/g, 'lowpoly').replace(/\bfull(y)?[ -]grown\b/g, 'grown').replace(/\bdead (tree )?stump\b/g, 'deadstump')
    .replace(/\b(white|silver|paper) (?=birch)|\bweeping (?=willow)/g, '') // names, not leaf colours
    .replace(/\bmin(?:imum)?\s+(?:of\s+)?(\d[\d.]*\s*(?:%|percent\b|c?m\b|met(?:re|er)s?\b|ft\b|feet\b)?)[\s,]*(?:and\s+)?max(?:imum)?\s+(?:of\s+)?(?=\d)/g, 'between $1 and ');
  for (const phrase of tidy.split(/[,;!?\n]+|\.(?!\d)/)) {
    let chunk = [], previous = {}, named = false, between = false;
    chunks.push(chunk);
    for (const word of phrase.match(/#[0-9a-f]{6}\b|\d+(\.\d+)?|[%–—-]|\p{L}+/gu) || []) {
      const close = !meaningOf(word) && closeTo(word);
      if (close) fixed.push(`“${word}” as “${close}”`);
      let token = { word: close || word, ...(meaningOf(close || word) || { unknown: true }) };
      between ||= !!token.between;
      if (token.join && between && chunk.at(-1)?.number !== undefined) {
        token = { word, to: true };
        between = false;
      }
      if (token.join === 'always' || (token.join && named)) {
        chunks.push(chunk = []);
        named = false;
      }
      if (token.part || token.it || token.way === 0 || token.number !== undefined) named = true;
      const before = chunk.at(-1);
      if (token.number !== undefined && previous.to && before?.number !== undefined && before.high === undefined) {
        before.high = token.number;
        before.word += `–${token.word}`;
      } else if (token.unit && before?.number !== undefined) before[before.high === undefined ? 'unit' : 'highUnit'] = token.unit;
      else if (token.part && before?.part) { // "tree trunk" is about the trunk, but "roots on the tree" is about the roots
        if (previous === before) chunk[chunk.length - 1] = token;
      } else if (Object.keys(token).length > 1 && !token.unit && !token.it && !token.to && !token.between && (!token.join || token.not)) chunk.push(token);
      previous = token;
    }
  }

  // The tree type comes first, wherever it is in the text, so "tall oak" starts with an oak and then makes it taller.
  let type;
  for (const chunk of chunks) {
    chunk.forEach((t, i) => {
      if (t.value === 'maple' && t.word !== 'star' && !chunk.some(other => other.part === 'leaves')) Object.assign(t, { kind: 'type' });
      const before = chunk.slice(0, i), start = before.findLastIndex(other => other.kind || other.part || other.unknown || other.later || other.number !== undefined) + 1;
      if (t.kind === 'type' && !before.slice(start).some(other => other.not)) type = t.value;
    });
  }
  if (type) for (const [key, value] of Object.entries(typeLook(type))) changes[key] = { value };

  let lastPart;
  for (const chunk of chunks) {
    let numbersDone = false; // until then, a part that already has its number ("roots 80% lean 20%") doesn't count as near
    const isPart = t => t.part && (numbersDone || !t.used);
    const partsNear = i => [chunk.slice(i + 1).find(isPart), chunk.slice(0, i).findLast(isPart)].filter(Boolean);
    // The part that the describing word at i is about, or undefined if it doesn't make sense.
    const partFor = i => {
      const { kind } = chunk[i], near = WHOLE_TREE.includes(kind) ? [] : partsNear(i).map(t => t.part);
      return (near.length ? near : [CARRIES.includes(kind) && lastPart, USUAL[kind]]).find(part => EFFECTS[part]?.[kind]);
    };
    const giveUp = i => {
      const { word } = chunk[i], part = partsNear(i)[0]?.word;
      if (chunk[i].later) later.push(word);
      else unknown.push(part ? `${word} ${part}` : word);
    };

    // Numbers and ranges first: "height 12", "12 branches", "6 to 10 m tall", then "tall tree 10 m".
    chunk.forEach((t, i) => {
      if (t.number === undefined) return;
      const keyFor = j => {
        const { part, kind, way, used } = chunk[j] || {};
        if (used) return;
        if (part) return AMOUNT[part];
        const keys = way !== undefined && EFFECTS[partFor(j)]?.[kind];
        return all[keys]?.unit !== undefined ? keys : undefined; // only words that change exactly one number
      };
      const isName = j => chunk[j]?.way === 0 || ['lean', 'twist'].includes(chunk[j]?.kind) || AMOUNT[chunk[j]?.part];
      const spots = [...(isName(i - 1) ? [i - 1] : []), ...[...chunk.keys()].filter(j => j > i), ...[...chunk.keys()].filter(j => j < i).reverse()];
      const ends = [[t.number, t.unit ?? t.highUnit], ...(t.high === undefined ? [] : [[t.high, t.highUnit ?? t.unit]])];
      const unitOf = key => all[key].unit.trim(), isLength = unit => unit === 'm' || unit === 'cm';
      // "5 roots" or "100 leaves" is a count, not a percentage, so those need a % sign ("roots 5" doesn't).
      const fits = j => keyFor(j) && ends.every(([, u]) => {
        const unit = unitOf(keyFor(j));
        return isLength(unit) ? u !== '%' : unit === '%' ? u === '%' || (!u && (!chunk[j].part || j < i)) : !u;
      });
      const spot = (chunk[i - 1]?.way === 0 ? [i - 1] : spots).find(fits); // after a setting's name, only that setting will do
      t.used = true;
      if (spot === undefined) return unknown.push(t.word);
      const key = keyFor(spot), unit = unitOf(key);
      chunk[spot].used = true;
      setNumber(key, ...ends.map(([n, u]) => (isLength(unit) && u ? n * u * (unit === 'cm' ? 100 : 1) : n)));
    });

    numbersDone = true;

    let strength, more, not, shade, waiting;
    const clear = () => { strength = undefined; more = 0; not = false; shade = null; waiting = []; };
    clear();
    chunk.forEach((t, i) => {
      const { word, part, kind } = t;
      if (t.used) return clear();
      if (t.unknown || (t.later && !kind)) {
        (t.later ? later : unknown).push(word);
        clear();
      } else if (part) {
        if (more && AMOUNT[part]) nudge(AMOUNT[part], more);
        else if (not && part === 'roots') setNumber('roots', 0);
        else if (not && part === 'leaves') set('state', 'dead', 'dead'); // the only bare tree there is
        else if (more || not) unknown.push(`${waiting.join(' ')} ${word}`);
        clear();
      } else if (kind) describe(t, i);
      else { // changes the next word
        strength = t.strength ?? strength;
        more = t.more ?? more;
        not ||= !!t.not;
        waiting.push(word);
      }
    });
    if (waiting.length) unknown.push(...waiting);
    lastPart = chunk.findLast(t => t.part)?.part ?? lastPart;

    function nudge(key, way) {
      const { min, max, step } = all[key], by = way * Math.max(step, (max - min) * [0.1, 0.2, 0.35][strength ?? 1]);
      setNumber(key, ...now(key).map(n => n + by));
    }

    function describe(t, i) {
      const { word, kind, value } = t, part = partFor(i);
      if (t.shade && chunk[i + 1]?.kind === 'color' && chunk[i + 1].value && !t.more) { // "dark" in "dark purple"
        shade = { word: waiting.concat(word).join(' '), shade: t.shade, k: strength ?? 1 };
        return;
      }
      const by = (t.more || 1) * (more || 1) * (not ? -1 : 1), compare = t.more || more;
      let k = strength ?? t.strength ?? 1;
      if (not && k === 2) k = 0; // "not very tall" is only slightly short
      const key = EFFECTS[part]?.[kind], isChoice = all[key]?.options;
      // "Long" or "narrow" leaves are the long shape, and "short" or "wide" ones are round.
      const choice = value ?? ((kind === 'tall') === ((t.way || 1) * by > 0) ? 'long' : 'round');
      if (!part || (t.way === 0 && (!compare || isChoice)) || (not && (value || t.amount)) || (isChoice && !isChoice.includes(choice))) giveUp(i);
      else if (isChoice) set(key, choice, choice);
      else if (t.amount) setNumber(key, t.amount);
      else if (kind === 'color') {
        if (value) set(key, shade ? shaded(value, shade.shade, shade.k) : value, shade ? `${shade.word} ${word}` : word);
        else set(key, shaded(now(key), by > 0 ? t.shade : t.shade === 'dark' ? 'light' : 'dark', k, compare), waiting.concat(word).join(' '));
      } else {
        for (const effect of EFFECTS[part][kind].split(' ')) {
          const key = effect.replace('-', ''), way = (t.way || 1) * by * (effect === key ? 1 : -1);
          strength = k;
          // "Tall" is 12 m, but pines are already about that tall, so a type's size changes from its usual one instead.
          if (compare || (type && ['height', 'width', 'thickness'].includes(key))) nudge(key, way); else setNumber(key, LEVELS[key][way > 0 ? 3 + k : 2 - k]);
        }
      }
      clear();
    }
  }
  return { changes, fixed, later, unknown };
}
