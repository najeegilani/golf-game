// Shared numbers. Metres, seconds, radians. Y is up, holes play towards -Z, +X is right.
export const BALL_R = 0.0214;
export const CUP_R = 0.075;        // a touch bigger than real (0.054) so that it reads on a phone
export const FLAG_H = 2.3;
export const M2YD = 1.09361, M2FT = 3.28084;

export const SURFACES = ['tee', 'fairway', 'semi', 'rough', 'deep', 'bunker', 'waste', 'hazard', 'fringe', 'green', 'path', 'water', 'ob'];

// Collision shape of each tree kind. Graphics draws trees to match.
// base: height of the lowest foliage as a share of h. trunk: trunk radius as a share of h.
// shape: 'cone' | 'ball' | 'umbrella' | 'column' | 'none'. dense: how much foliage stops a ball, 0..1.
export const TREE_KINDS = {
  // tropic, alpine, garden
  frond: { base: 0, trunk: 0, shape: 'ball', dense: 0.7 }, larch: { base: 0.15, trunk: 0.016, shape: 'cone', dense: 0.55 }, cherry: { base: 0.32, trunk: 0.03, shape: 'ball', dense: 0.6 }, willow: { base: 0.1, trunk: 0.035, shape: 'ball', dense: 0.6 }, bamboo: { base: 0, trunk: 0, shape: 'column', dense: 0.9 },
  pine:    { base: 0.18, trunk: 0.016, shape: 'cone',     dense: 0.75 },
  scots:   { base: 0.55, trunk: 0.016, shape: 'umbrella', dense: 0.7 },
  oak:     { base: 0.28, trunk: 0.030, shape: 'ball',     dense: 0.8 },
  birch:   { base: 0.30, trunk: 0.012, shape: 'ball',     dense: 0.5 },
  maple:   { base: 0.25, trunk: 0.022, shape: 'ball',     dense: 0.75 },
  cypress: { base: 0.06, trunk: 0.014, shape: 'column',   dense: 0.85 },
  palm:    { base: 0.80, trunk: 0.014, shape: 'umbrella', dense: 0.4 },
  cactus:  { base: 0.00, trunk: 0.050, shape: 'none',     dense: 1.0 },
  joshua:  { base: 0.45, trunk: 0.040, shape: 'umbrella', dense: 0.5 },
  gorse:   { base: 0.00, trunk: 0.000, shape: 'ball',     dense: 0.95 }, // bush, h 1 to 2
  shrub:   { base: 0.00, trunk: 0.000, shape: 'ball',     dense: 0.8 },  // bush, h 0.6 to 1.5
};
