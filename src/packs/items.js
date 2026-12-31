// Everything a player can own. Ids are for ever: never rename, reuse or remove one. Add new things at the end of a list.
const S = (top, bottom, head, pattern = 'plain') => ({ top, bottom, head, pattern });
const golfer = (id, name, blurb, body, traits, unlock) => ({ id, type: 'golfer', name, blurb, body, traits, unlock });
const outfit = (id, name, blurb, [shirt, trousers, cap, trim], style, unlock) => ({ id: 'outfit-' + id, type: 'outfit', name, blurb, shirt, trousers, cap, trim, style, unlock });
const clubs = (id, name, blurb, [head, face, shaft, grip, accent], finish, sound, fx, [distance, forgiveness, spin], unlock) => ({ id: 'clubs-' + id, type: 'clubs', name, blurb, look: { head, face, shaft, grip, accent }, finish, sound, fx, stats: { distance, forgiveness, spin }, unlock });
const ball = (id, name, color, color2, pattern, finish, unlock) => ({ id: 'ball-' + id, type: 'ball', name, blurb: '', color, color2, pattern, finish, unlock });
const trail = (id, name, color, color2, kind, unlock) => ({ id: 'trail-' + id, type: 'trail', name, blurb: '', color, color2, kind, unlock });

export const ITEMS = [
  // ---- golfers: traits 1..5, three is average
  golfer('wren', 'Wren', 'Grew up on the dunes. Good at everything, showy about nothing.', { sex: 'm', height: 1.78, build: 'slim', age: 24, skin: '#d9a883', hair: '#5a3a24', hairStyle: 'short', extra: 'cap' }, { power: 3, control: 3, touch: 3 }, { start: true }),
  golfer('otis', 'Otis', 'Retired ferry captain. Never in a hurry, never far from the pin.', { sex: 'm', height: 1.76, build: 'broad', age: 66, skin: '#e0b090', hair: '#cfd0d0', hairStyle: 'short', extra: 'straw hat' }, { power: 2, control: 4, touch: 4 }),
  golfer('ingrid', 'Ingrid', 'Rowed for ten winters. The ball leaves in a hurry.', { sex: 'f', height: 1.83, build: 'athletic', age: 31, skin: '#f0cdb4', hair: '#e2c079', hairStyle: 'ponytail', extra: 'visor' }, { power: 5, control: 3, touch: 2 }),
  golfer('kofi', 'Kofi', 'Draws course maps for fun and always knows the slope.', { sex: 'm', height: 1.90, build: 'broad', age: 35, skin: '#4f2f20', hair: '#17110e', hairStyle: 'cropped', extra: '' }, { power: 4, control: 2, touch: 5 }),
  golfer('marisol', 'Marisol', 'Paints murals, and swings the same way: loose, bright, brave.', { sex: 'f', height: 1.65, build: 'broad', age: 41, skin: '#b9835c', hair: '#1f1512', hairStyle: 'bun', extra: 'cap' }, { power: 4, control: 4, touch: 2 }),
  golfer('hana', 'Hana', 'Repairs watches. A tempo you could set one by.', { sex: 'f', height: 1.57, build: 'slim', age: 25, skin: '#edc6a6', hair: '#15131a', hairStyle: 'bob', extra: 'visor' }, { power: 3, control: 5, touch: 4 }, { career: 'all-courses' }),

  // ---- outfits
  outfit('dawn', 'Dawn', '', ['#e8dcc8', '#3d4a5c', '#c8553d', '#c8553d'], S('polo', 'trousers', 'cap'), { start: true }),
  outfit('heather', 'Heather', '', ['#7d5a86', '#e6e0d4', '#4b3552', '#d9b8e0'], S('knit', 'trousers', 'cap'), { stars: 12 }),
  outfit('harbour', 'Harbour', '', ['#24506b', '#d8cdb8', '#f0ead9', '#f0ead9'], S('polo', 'trousers', 'visor', 'stripe'), { stars: 30 }),
  outfit('canyon', 'Canyon', '', ['#d27a45', '#4a3329', '#4a3329', '#f4d9a8'], S('polo', 'shorts', 'bucket', 'block'), { stars: 42 }),
  outfit('gold', 'Champion', '', ['#1f2a26', '#1f2a26', '#e3b04b', '#e3b04b'], S('jacket', 'trousers', 'cap'), { stars: 66 }),
  outfit('regatta', 'Regatta', 'Navy and white, ready for sea air.', ['#f3f1ea', '#1f3350', '#1f3350', '#d8453e'], S('polo', 'shorts', 'visor', 'stripe')),
  outfit('orchard', 'Orchard', 'Knitted by someone patient.', ['#5f7f3a', '#e9dcc0', '#8a3b2c', '#e9b34a'], S('knit', 'trousers', 'flat')),
  outfit('lemonade', 'Lemonade', 'Impossible to be cross in.', ['#f6d55c', '#ffffff', '#ffffff', '#ff8f6b'], S('polo', 'skirt', 'visor')),
  outfit('squall', 'Squall', 'Waterproof, windproof, excuse-proof.', ['#2e4a57', '#232b31', '#ff7a3d', '#ff7a3d'], S('jacket', 'trousers', 'cap', 'block')),
  outfit('diamond', 'Diamond league', 'Argyle, worn without irony.', ['#a63d40', '#20242e', '#a63d40', '#f1e3c6'], S('vest', 'trousers', 'flat', 'argyle')),
  outfit('hibiscus', 'Hibiscus', 'On holiday since the first tee.', ['#e8436b', '#f7efe0', '#e9cf9a', '#ffd166'], S('tee', 'shorts', 'straw', 'floral')),
  outfit('chalkline', 'Chalk line', 'Quiet, sharp, all business.', ['#d9dee3', '#6b7680', '#2c3238', '#2c3238'], S('polo', 'trousers', 'cap', 'check')),
  outfit('roaring', 'Roaring', 'Plus fours and very good socks.', ['#cbb48c', '#6d4c32', '#6d4c32', '#b8412f'], S('vest', 'plus', 'flat', 'check')),
  outfit('glacier', 'Glacier', 'For cold mornings above the trees.', ['#dff1f7', '#35607a', '#ffffff', '#5fc0dd'], S('jacket', 'trousers', 'beanie', 'block')),
  outfit('mojito', 'Mojito', 'Mint, lime, no hurry.', ['#9fe0c0', '#ffffff', '#ffffff', '#3d9b6f'], S('polo', 'shorts', 'bucket', 'stripe')),
  outfit('noir', 'Noir', 'Black from cap to laces.', ['#17191c', '#17191c', '#17191c', '#8c9299'], S('knit', 'trousers', 'cap')),
  outfit('carnival', 'Carnival', 'Loud. On purpose.', ['#ff5d5d', '#2b59c3', '#ffd23f', '#3bceac'], S('tee', 'shorts', 'cap', 'block')),
  outfit('tartan', 'Highland', 'A tartan nobody has seen before.', ['#24452f', '#8e2f2f', '#24452f', '#e0c068'], S('knit', 'plus', 'beanie', 'check')),
  outfit('sunday', 'Sunday best', 'Pressed that morning.', ['#ffffff', '#c9b28a', '#ffffff', '#7a1f2b'], S('vest', 'trousers', 'flat', 'plain')),
  outfit('captain', 'Captain', 'For three weeks at the top.', ['#13293d', '#f2f0e6', '#13293d', '#d4a72c'], S('jacket', 'trousers', 'cap'), { career: 'daily-20' }),
  outfit('blossom', 'Blossom', 'Petals from collar to cuff.', ['#f9c6d3', '#6c4a5b', '#f7efe8', '#d4547c'], S('polo', 'skirt', 'straw', 'floral'), { career: 'stars-120' }),
  outfit('firefly', 'Firefly', 'Weekly event prize.', ['#20302b', '#20302b', '#d9ff57', '#d9ff57'], S('jacket', 'trousers', 'cap', 'stripe'), { event: true }),
  outfit('comet', 'Comet', 'Weekly event prize.', ['#3a2a6b', '#1b1533', '#ff7ac6', '#ff7ac6'], S('polo', 'trousers', 'visor', 'block'), { event: true }),
  outfit('gala', 'Gala', 'Weekly event prize.', ['#7b1e3a', '#f1e9dc', '#7b1e3a', '#e0b252'], S('jacket', 'trousers', 'none', 'plain'), { event: true }),

  // ---- club sets: stats 1..5
  clubs('steel', 'Clubhouse steel', 'Honest irons with a clean click.', ['#c9ced3', '#e6e9ec', '#b9bec4', '#23262a', '#b8412f'], 'steel', 'steel', 'none', [3, 3, 3], { start: true }),
  clubs('forge', 'Raw forge', 'Unpolished heads that bite the turf.', ['#6d5a4b', '#8b7a6b', '#a7a9ab', '#3a2a20', '#d9822b'], 'raw', 'steel', 'spark', [3, 3, 4]),
  clubs('hickory', 'Hickory', 'Wooden shafts, a warm knock, plenty of feel.', ['#5b3a22', '#c7b08a', '#a8703f', '#4a2c1a', '#d8b46a'], 'wood', 'wood', 'none', [2, 4, 4]),
  clubs('volt', 'Volt', 'Hollow titanium. Loud, long, a little wild.', ['#22262c', '#eaff4d', '#30353c', '#15181b', '#eaff4d'], 'black', 'titanium', 'bolt', [5, 2, 2]),
  clubs('copper', 'Copper kettle', 'Soft copper that rings like a bell.', ['#c1703f', '#e6a071', '#8d8f92', '#2f2320', '#2f7d6b'], 'copper', 'copper', 'ember', [3, 4, 4]),
  clubs('whisper', 'Whisper', 'Woven carbon, hardly a sound.', ['#2a2d31', '#565c63', '#1d1f22', '#0f1012', '#7fd1e8'], 'black', 'carbon', 'none', [4, 4, 2]),
  clubs('porcelain', 'Porcelain', 'White ceramic with blue brushwork.', ['#f4f3ee', '#dfe8f5', '#d9dbe0', '#274b8a', '#274b8a'], 'ceramic', 'crystal', 'petal', [3, 5, 3]),
  clubs('frostbite', 'Frostbite', 'Ice-clear faces and a high, cold note.', ['#bfe6f5', '#e9fbff', '#8fb7c9', '#21404f', '#4fc3e8'], 'glass', 'crystal', 'frost', [4, 3, 5]),
  clubs('stormcall', 'Stormcall', 'Every drive starts far-off weather.', ['#2c2f55', '#8f9cff', '#3a3e6d', '#14162b', '#ffe27a'], 'black', 'thunder', 'bolt', [5, 3, 3]),
  clubs('century', 'Century', 'For a hundred birdies.', ['#20362c', '#d9c27a', '#bfa14e', '#1a241f', '#d9c27a'], 'gold', 'copper', 'gold', [4, 5, 4], { career: 'birdies-100' }),
  clubs('longshadow', 'Long shadow', 'The set in the glass case.', ['#e3b04b', '#fff1c7', '#c69232', '#1f2a26', '#fff1c7'], 'gold', 'titanium', 'gold', [5, 5, 4], { career: 'stars-150' }),
  clubs('cherry', 'Cherry bomb', 'Weekly event prize.', ['#c9184a', '#ff8fa3', '#590d22', '#2b0610', '#ffccd5'], 'ceramic', 'thunder', 'petal', [5, 3, 4], { event: true }),

  // ---- balls
  ball('white', 'Classic white', '#ffffff', '#d5d9dc', 'plain', 'gloss', { start: true }), ball('lemon', 'Lemon', '#f4e04d', '#fff7b0', 'plain', 'gloss', { stars: 3 }), ball('coral', 'Coral', '#ff7a59', '#ffd2c2', 'plain', 'matte', { stars: 9 }),
  ball('mint', 'Mint', '#8fe3c0', '#ffffff', 'plain', 'matte', { stars: 20 }), ball('night', 'Midnight', '#2b3150', '#6b78c4', 'plain', 'gloss', { stars: 45 }),
  ball('racing', 'Racing stripe', '#ffffff', '#e0382e', 'stripe', 'gloss'), ball('beach', 'Beach day', '#ffffff', '#2f9be0', 'half', 'gloss'), ball('ladybird', 'Ladybird', '#d62f2f', '#1a1a1a', 'dots', 'gloss'), ball('marble', 'Marble', '#efe9e1', '#7d7f86', 'marble', 'gloss'),
  ball('peppermint', 'Peppermint', '#ffffff', '#e23b5a', 'swirl', 'gloss'), ball('tennis', 'Wrong sport', '#cbe84a', '#ffffff', 'stripe', 'matte'), ball('lucky', 'Lucky star', '#1f6f54', '#ffd86b', 'star', 'gloss'), ball('blueberry', 'Blueberry', '#4256c9', '#b9c4ff', 'marble', 'matte'),
  ball('pearl', 'Pearl', '#f3ece6', '#ffd9ec', 'plain', 'pearl'), ball('melon', 'Watermelon', '#ff5f6d', '#2f8f4e', 'half', 'matte'), ball('checker', 'Checkpoint', '#ffffff', '#1c1c1c', 'half', 'gloss'), ball('bronze', 'Bronze', '#b0703c', '#e8b98a', 'plain', 'metal'),
  ball('glow', 'Glow-worm', '#b8ff5c', '#eaffc8', 'glow', 'matte'), ball('opal', 'Opal', '#cfe8ee', '#f7b6d8', 'swirl', 'pearl'), ball('galaxy', 'Galaxy', '#1d1540', '#a06bff', 'marble', 'gloss'), ball('silver', 'Silver', '#cfd4d9', '#ffffff', 'plain', 'metal'),
  ball('lava', 'Lava', '#2a1512', '#ff5a1f', 'glow', 'matte'), ball('koi', 'Koi', '#fff6ee', '#ff6b2d', 'marble', 'pearl'), ball('gold', 'Hole in gold', '#e8b83a', '#fff0b8', 'plain', 'metal'),
  ball('ace', 'The ace', '#101418', '#ffd86b', 'star', 'metal', { career: 'ace-1' }), ball('jade', 'Jade', '#3fa37c', '#c9f2df', 'marble', 'pearl', { career: 'rounds-40' }),
  ball('plasma', 'Plasma', '#6c2bff', '#4dfcff', 'glow', 'gloss', { event: true }), ball('dice', 'High roller', '#fffaf0', '#111111', 'dots', 'gloss', { event: true }),

  // ---- trails
  trail('sun', 'First light', '#ffd9a0', '#ff9d5c', 'ribbon', { start: true }), trail('sea', 'Sea spray', '#c9f3ff', '#4bb7d8', 'spray', { stars: 6 }), trail('ember', 'Ember', '#ffb35c', '#e0412f', 'ember', { stars: 24 }), trail('aurora', 'Aurora', '#a9ffcb', '#7b6cff', 'ribbon', { stars: 54 }),
  trail('chalk', 'Chalk line', '#ffffff', '#cfd8dc', 'ribbon'), trail('leaves', 'October', '#e28b3a', '#a63a24', 'leaves'), trail('clover', 'Clover', '#8fdc6a', '#2f8f4e', 'leaves'), trail('petal', 'Petals', '#ffd1df', '#f06a9b', 'petals'),
  trail('candle', 'Candle smoke', '#e9e4dc', '#9aa0a6', 'smoke'), trail('snowfall', 'Snowfall', '#ffffff', '#bfe3f5', 'snow'), trail('spark', 'Live wire', '#fff59a', '#58c7ff', 'bolt'), trail('stardust', 'Stardust', '#fff3c4', '#ffc24b', 'stars'),
  trail('grape', 'Grape soda', '#d9a6ff', '#7b2ff7', 'spray'), trail('citrus', 'Citrus', '#fff27a', '#ff9f1c', 'spray'), trail('cinder', 'Blue cinder', '#a8ecff', '#2763ff', 'ember'), trail('ink', 'Ink', '#4b5a78', '#11151f', 'smoke'),
  trail('rose', 'Rose gold', '#ffe0d3', '#d98270', 'ribbon'), trail('monsoon', 'Monsoon', '#7fe7d2', '#0f6e84', 'spray'), trail('crown', 'Crown', '#ffe9a6', '#e3a51c', 'stars'),
  trail('phoenix', 'Phoenix', '#ffd23f', '#ff3d00', 'ember', { career: 'eagles-10' }), trail('neon', 'Neon', '#5cffe0', '#ff3df2', 'bolt', { event: true }), trail('lanterns', 'Lanterns', '#ffcf87', '#ff6f3c', 'stars', { event: true }),
];

// The prize of each level, starting at level 2. Append only.
export const LEVEL_PRIZES = [
  'ball-racing', 'clubs-forge', 'outfit-regatta', 'otis', 'trail-chalk', 'ball-beach', 'outfit-orchard', 'trail-leaves', 'clubs-hickory', // 2..10
  'ball-ladybird', 'outfit-lemonade', 'trail-clover', 'ingrid', 'ball-marble', 'clubs-volt', 'outfit-squall', 'trail-petal', 'ball-peppermint', 'outfit-diamond', // ..20
  'trail-candle', 'ball-tennis', 'clubs-copper', 'outfit-hibiscus', 'ball-lucky', 'kofi', 'trail-snowfall', 'outfit-chalkline', 'ball-blueberry', 'clubs-whisper', // ..30
  'trail-spark', 'ball-pearl', 'outfit-roaring', 'trail-stardust', 'ball-melon', 'outfit-glacier', 'clubs-porcelain', 'trail-grape', 'ball-checker', 'marisol', // ..40
  'outfit-mojito', 'trail-citrus', 'ball-bronze', 'clubs-frostbite', 'outfit-noir', 'trail-cinder', 'ball-glow', 'outfit-carnival', 'ball-opal', 'clubs-stormcall', // ..50
  'trail-ink', 'ball-galaxy', 'outfit-tartan', 'trail-rose', 'ball-silver', 'ball-lava', 'trail-monsoon', 'outfit-sunday', 'ball-koi', 'trail-crown', // ..60
  'ball-gold',
];
LEVEL_PRIZES.forEach((id, i) => { const it = ITEMS.find(q => q.id === id); if (it) it.unlock = { level: i + 2 }; });
const byId = new Map(ITEMS.map(i => [i.id, i]));
export const itemById = id => byId.get(id) || null;
