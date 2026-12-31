// What stars unlock. Colours are data so graphics can apply them directly.
export const COURSE_NEED = [0, 6, 16]; // stars to open course 1, 2, 3
export const ITEMS = [
  { id: 'ball-white', type: 'ball', name: 'Classic white', need: 0, color: '#ffffff' },
  { id: 'ball-lemon', type: 'ball', name: 'Lemon', need: 3, color: '#f4e04d' },
  { id: 'ball-coral', type: 'ball', name: 'Coral', need: 9, color: '#ff7a59' },
  { id: 'ball-mint', type: 'ball', name: 'Mint', need: 20, color: '#8fe3c0' },
  { id: 'ball-night', type: 'ball', name: 'Midnight', need: 45, color: '#2b3150' },
  { id: 'trail-sun', type: 'trail', name: 'First light', need: 0, color: '#ffd9a0', color2: '#ff9d5c' },
  { id: 'trail-sea', type: 'trail', name: 'Sea spray', need: 6, color: '#c9f3ff', color2: '#4bb7d8' },
  { id: 'trail-ember', type: 'trail', name: 'Ember', need: 24, color: '#ffb35c', color2: '#e0412f' },
  { id: 'trail-aurora', type: 'trail', name: 'Aurora', need: 54, color: '#a9ffcb', color2: '#7b6cff' },
  { id: 'outfit-dawn', type: 'outfit', name: 'Dawn', need: 0, shirt: '#e8dcc8', trousers: '#3d4a5c', cap: '#c8553d', trim: '#c8553d' },
  { id: 'outfit-heather', type: 'outfit', name: 'Heather', need: 12, shirt: '#7d5a86', trousers: '#e6e0d4', cap: '#4b3552', trim: '#d9b8e0' },
  { id: 'outfit-harbour', type: 'outfit', name: 'Harbour', need: 30, shirt: '#24506b', trousers: '#d8cdb8', cap: '#f0ead9', trim: '#f0ead9' },
  { id: 'outfit-canyon', type: 'outfit', name: 'Canyon', need: 42, shirt: '#d27a45', trousers: '#4a3329', cap: '#4a3329', trim: '#f4d9a8' },
  { id: 'outfit-gold', type: 'outfit', name: 'Champion', need: 66, shirt: '#1f2a26', trousers: '#1f2a26', cap: '#e3b04b', trim: '#e3b04b' },
];
export const DEFAULT_LOOK = { ball: 'ball-white', trail: 'trail-sun', outfit: 'outfit-dawn' };
export const starsFor = (strokes, par) => strokes === 1 || strokes <= par - 1 ? 3 : strokes === par ? 2 : strokes === par + 1 ? 1 : 0;
