// Light, sky and colour for each landscape. Azimuth: 0 looks down the hole (-Z), positive turns right.
const hills = (amp, base, f = 1) => (x, z, e, a) => base + amp * (0.5 + 0.5 * Math.sin(a * 5 * f + 1.3) * Math.sin(a * 3 * f + e * .002)) * Math.min(1, e / 900) + amp * .35 * Math.sin(a * 17 * f + e * .004) * Math.min(1, e / 700);
export const THEMES = {
  links: {
    rockTex: 'rockgrey',
    sun: { az: 1.15, el: 0.235, color: 0xffdcb0, power: 4.7 }, hemi: { sky: 0xa9cdf2, ground: 0x7f8f5c, power: 2.0 },
    sky: { top: 0x3f86c9, hor: 0xd3e6ee, glow: 0xffd3a0, cloud: 0xfff3e6, cloudShade: 0x93a9c4, clouds: .46 }, fog: 0.00085, fogMax: .82, exposure: 1.02,
    ground: { fair: 0x768f48, fair2: 0x8b9c54, rough: 0x5f7038, rough2: 0x7f824a, green: 0x7da456, sand: 0xe6d6b0, sand2: 0xd8c497, tee: 0x76964a, path: 0xb9a98a, waste: 0xd9c9a2, waste2: 0xc6b286, dry: 0xa3935f, rock: 0x857b70, under: 0x7d7f45, mowWidth: 7, mowCross: 0, mowAngle: .6, mowContrast: .055, dryness: .66, farTint: .3 },
    water: { deep: 0x1c4c5c, shallow: 0x5d9a93, seaDeep: 0x14506e, seaShallow: 0x54aeb0, chop: .6 }, sea: true,
    farHeight: (x, z, e, a, base) => { if (base < .8) return -14; const sea = Math.cos(a - 4.35); const land = 7 + 6 * Math.sin(a * 7 + 1) * Math.sin(a * 11 + e * .004) + 5 * Math.sin(x * .013) * Math.sin(z * .011) + 60 * Math.max(0, -sea - .1) * Math.min(1, e / 1500); const s = Math.max(0, Math.min(1, (sea - .05) * 2.2)) * Math.max(0, Math.min(1, (e - 60) / 130)); return land * (1 - s) - 14 * s; },
    foliage: { default: [0x55703a, 0x7d8c48, 0x6d5a45], gorse: [0x4c6a34, 0x6f8238, 0x5b4a38], shrub: [0x7a8a50, 0x99985a, 0x6b5a44], thorn: [0x4d6a3c, 0x73854a, 0x5f5148] }, flower: { gorse: 0xf6c62f }, tuft: [0xb9a865, 0x8f9450], tufts: 1, birds: true,
    fill: [{ kind: 'marram', step: 1.7, dens: .7, patch: .36, near: 5, size: 1.15 }, { kind: 'fescue', dens: .62, near: 2.6, size: .9 }, { kind: 'gorse', dens: .05, patch: .52, inv: 1, near: 12, size: 1.5 }, { kind: 'heather', dens: .16, patch: .42, inv: 1, near: 6, size: .9 }],
  },
  pines: {
    rockTex: 'rockgrey',
    sun: { az: 1.0, el: 0.265, color: 0xffd09a, power: 5.0 }, hemi: { sky: 0xa3c4f0, ground: 0x5f7440, power: 1.9 },
    sky: { top: 0x2f6fb4, hor: 0xc9dfe9, glow: 0xffc88c, cloud: 0xfff0dd, cloudShade: 0x8d9fc0, clouds: .38 }, fog: 0.00095, fogMax: .84, exposure: 1.0,
    ground: { fair: 0x5d8644, fair2: 0x6c924c, rough: 0x4f6d38, rough2: 0x647c40, green: 0x76a258, sand: 0xf0e4c8, sand2: 0xe2d2ae, tee: 0x5f8a48, path: 0xb7a68a, waste: 0xc0a77c, waste2: 0xa88f66, dry: 0x9a9a4a, rock: 0x77746e, under: 0x8a6236, wood: [0x33563a, 0x9c5a34, 0xb08c40], mowWidth: 6, mowCross: 0, mowAngle: .6, mowContrast: .10, dryness: .18, farTint: 1 },
    water: { deep: 0x123c40, shallow: 0x4f7a5a, seaDeep: 0x123c48, seaShallow: 0x4f8a80, chop: .34 }, sea: false,
    farHeight: (x, z, e, a) => { const m = Math.min(1, e / 1500); return 14 * Math.min(1, e / 260) + 210 * m * (0.42 + 0.33 * Math.sin(a * 3 + .7) + .2 * Math.sin(a * 8 + 2) + .09 * Math.sin(a * 21) + .04 * Math.sin(a * 53)) + 5 * Math.sin(a * 97) * Math.sin(a * 61 + e) * m; },
    foliage: { default: [0x4e7a34, 0x7d9a3e, 0x5a4636], pine: [0x234d33, 0x40703c, 0x54392a], scots: [0x355f3a, 0x587f41, 0xa0603a], maple: [0xc23d1c, 0xf08a2c, 0x54443c], birch: [0xe0a526, 0xf7cf4e, 0xe9e4da], oak: [0x7f8c30, 0xd09a34, 0x55453a] }, flower: {}, tuft: [0x6d8d3c, 0x9aa04c], tufts: .7, fallen: [0xc2571f, 0xdca23a, .035], fill: [{ kind: 'fern', step: 2.3, dens: .42, patch: .46, near: 5, size: .9 }, { kind: 'meadowgrass', dens: .40, near: 3, size: .8 }, { kind: 'shrub', dens: .04, patch: .5, inv: 1, near: 9, size: 1 }], farForest: ['pine', 'pine', 'maple', 'pine', 'birch'],
  },
  mesa: {
    rockTex: 'rockred', farGrid: [520, 54],
    sun: { az: 1.05, el: 0.235, color: 0xffc18a, power: 4.9 }, hemi: { sky: 0x9fbcf0, ground: 0x9a6a4c, power: 1.9 },
    sky: { top: 0x2b62ae, hor: 0xe7d6d3, glow: 0xffb27a, cloud: 0xffe0cb, cloudShade: 0xb58fae, clouds: .3 }, fog: 0.0008, fogMax: .8, exposure: 1.0,
    ground: { fair: 0x648c48, fair2: 0x74964e, rough: 0x8f8a45, rough2: 0xb08a50, green: 0x7ca65a, sand: 0xf4e3c4, sand2: 0xe8d0a6, tee: 0x658f4a, path: 0xc99a72, waste: 0xcf9468, waste2: 0xb8774f, dry: 0xc79a5a, rock: 0xb0603c, under: 0xc27a4c, desert: 1, mowWidth: 6.5, mowCross: 1, mowAngle: .785, mowContrast: .09, dryness: .55, farTint: 1 },
    water: { deep: 0x0f4d58, shallow: 0x5aa595, seaDeep: 0x123c48, seaShallow: 0x4f8a80, chop: .34 }, sea: false,
    farHeight: (x, z, e, a) => { const n = Math.sin(a * 4 + .5) + .7 * Math.sin(a * 9 + 1.7) + .5 * Math.sin(a * 15 + e * .0012) + .05 * Math.sin(a * 63 + 2 * Math.sin(a * 31)); const s = (v) => { v = Math.max(0, Math.min(1, v)); return v * v * (3 - 2 * v); }; const up = s((e - 500) / 260); return 2 + up * (s((n + .05) * 1.9) * 26 + s((n - .42) * 11) * (78 + 9 * Math.sin(a * 23)) + s((n - .72) * 5) * 14 + s((n - 1.02) * 12) * 62) + up * 6 * Math.sin(a * 40); },
    foliage: { default: [0x7a8a48, 0x9aa052, 0x6a5038], cactus: [0x4f7a48, 0x6f9455, 0x5f8a50], joshua: [0x6f8a4a, 0x98a85a, 0x7a5c42], palo: [0x8fa03c, 0xc4b84a, 0x7f8a48], shrub: [0x8d8f5a, 0xb09a62, 0x6b5138] }, flower: { shrub: 0xe9a13b }, tuft: [0xc9a765, 0xa8935a], tufts: .6, fill: [{ kind: 'fescue', step: 2.8, dens: .3, patch: .42, near: 3, size: .55 }, { kind: 'sage', dens: .14, near: 6, size: .8 }],
  },
  // A volcanic island: everything slopes to a warm sea, and the mountain smokes ahead, a little to the left.
  tropic: {
    rockTex: 'rocklava', farGrid: [560, 62],
    sun: { az: -.95, el: 0.36, color: 0xffe2b4, power: 5.0 }, hemi: { sky: 0xa6d2f4, ground: 0x5f7a4a, power: 2.0 },
    sky: { top: 0x2c86cc, hor: 0xd2ebee, glow: 0xffdca4, cloud: 0xfff4e2, cloudShade: 0x93b3cc, clouds: .4 }, fog: 0.0005, fogMax: .78, exposure: 1.02,
    ground: { fair: 0x5d8748, fair2: 0x72954f, rough: 0x466639, rough2: 0x6b8244, green: 0x78a65c, sand: 0x57524d, sand2: 0x423e3b, tee: 0x608b4a, path: 0xc4ad88, waste: 0x4d4743, waste2: 0x37322f, dry: 0x9c9a4c, rock: 0x6a625c, under: 0x5c6a34, wood: [0x2f5f33, 0x4c7c38, 0x6d8f42], woodTop: 170, lava: 1, mowWidth: 6, mowCross: 0, mowAngle: .6, mowContrast: .085, dryness: .16, farTint: .5 },
    water: { deep: 0x0f6f8c, shallow: 0x58d2c2, seaDeep: 0x0d6796, seaShallow: 0x56e2cc, chop: .45, seaChop: .5, clear: .24 }, sea: true, volcano: { x: -250, z: -1700, h: 400, r: 620 },
    farHeight: (x, z, e, a, base) => {
      const V = THEMES.tropic.volcano, dx = x - V.x, dz = z - V.z, d = Math.hypot(dx, dz), b = Math.atan2(dz, dx), s = (v) => { v = Math.max(0, Math.min(1, v)); return v * v * (3 - 2 * v); };
      const gull = (.5 + .5 * Math.sin(b * 19 + 1.7 * Math.sin(b * 7))) * .6 + (.5 + .5 * Math.sin(b * 43 + d * .004)) * .4, k = Math.max(0, 1 - d / (V.r * (1.32 + .16 * Math.sin(b * 3 + 1)))); let cone = V.h * (Math.pow(k, 1.75) * 1.22) - gull * 44 * s(k * 3.2) * (1 - s((k - .74) * 5)); const rim = V.h * (.88 + .045 * Math.sin(b + 2.2) + .015 * Math.sin(b * 7)); if (d < 90) cone = Math.min(cone, rim) - 46 * s((58 - d) / 40); else cone = Math.min(cone, rim + 4);
      const island = 9 + 6 * Math.sin(a * 7 + 1) * Math.sin(a * 11 + e * .004) + 26 * s(e / 420) * (.5 + .5 * Math.sin(a * 5 + .4)), shore = s((e - 210 - 90 * Math.sin(a * 4 + 2) - 40 * Math.sin(a * 9)) / 190), bridge = s(1 - Math.abs(x + 170 + z * .09) / (300 + 120 * Math.sin(z * .004))) * s((-z - 120) / 260) * s((V.z - 300 - z) / -300) * (12 + 9 * Math.sin(z * .013 + 2) * Math.sin(x * .017));
      const land = base < .8 ? -14 : island * (1 - shore) - 14 * shore; const y = Math.max(land, base < .8 ? bridge * s((e - 160) / 200) - 14 * (1 - s((e - 160) / 200)) : bridge - 4 - 10 * (1 - s(bridge / 3)), cone > 2 ? cone : -14); return y < -5 ? y - Math.max(0, e - 500) * .08 : y; }, // the sea bed drops away far out, or the depth buffer lets it show through the water
    foliage: { default: [0x4a7d38, 0x7fa246, 0x6b5238], palm: [0x4d8038, 0x86a848, 0x8a7258], frond: [0x3f7634, 0x74a040, 0x6b5238] }, flower: {}, tuft: [0x6f9a44, 0xa2ae58], tufts: .8, turf: { wet: 'meadowgrass', dry: 'beachgrass', wetTint: 0xa8c088 },
    fill: [{ kind: 'fern', step: 2.0, dens: .34, patch: .40, near: 5, size: 1.05 }, { kind: 'bigleaf', dens: .13, patch: .46, near: 9, size: 1.0 }, { kind: 'beachgrass', dens: .22, patch: .5, inv: 1, near: 4, size: .9 }, { kind: 'hibiscus', dens: .04, patch: .55, inv: 1, near: 10, size: 1.1 }], farForest: ['palm', 'palm', 'palm', 'frond', 'frond'],
  },
};
THEMES.forest = THEMES.pines; THEMES.canyon = THEMES.mesa;
