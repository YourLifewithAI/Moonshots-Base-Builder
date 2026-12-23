// Features for painting a stylised Moon from code. Data only. Mock-up material, not game code.
//
// lat: degrees, north positive. lon: degrees, east positive, -180..180. r: radius in km.
// Each feature has `dark` (0..1, how dark) or `bright` (0..1, how bright).
//
// FROM THE SOURCES below (read December 23, 2026): name, lat, lon, r (half the listed diameter),
//   the two rayKm values for Tycho and Copernicus, and the outer Orientale ring (rings[0]).
// PLACEHOLDERS (made up, tune by eye): every `dark` and `bright`, every `blobs` shape,
//   every other rayKm, and the inner Orientale ring (rings[1]).
//
// How to paint:
//   - The array is in paint order. Later entries go on top.
//   - Measure distance on the sphere (the angle between two 3D directions), not on the flat
//     texture. Otherwise features near the poles come out stretched.
//   - A listed diameter is the longest way across. Irregular seas are not circles, so where
//     `blobs` exists, paint those ellipses and do not paint a circle of r.
//     blobs: [lat, lon, eastRadiusKm, northRadiusKm, turnDeg (counter-clockwise from east)]
//   - kind: 'basin' wide faint low ground · 'mare' dark sea · 'patch' tinted ground ·
//     'darkCrater' dark floor, thin rim · 'crater' rim ring · 'rings' concentric rings ·
//     'rayed' bright spot with streaks out to rayKm · 'swirl' pale swirl.

export const MOON_RADIUS_KM = 1737.4; // the value the game uses (src/ui/lunarMap.ts)

export const SOURCES = [
  // seas: centre and diameter (the page takes diameters from the USGS planetary names gazetteer)
  'https://en.wikipedia.org/wiki/List_of_maria_on_the_Moon',
  // craters: centre and diameter
  'https://en.wikipedia.org/wiki/List_of_craters_on_the_Moon:_A%E2%80%93B',
  'https://en.wikipedia.org/wiki/List_of_craters_on_the_Moon:_C%E2%80%93F',
  'https://en.wikipedia.org/wiki/List_of_craters_on_the_Moon:_G%E2%80%93K',
  'https://en.wikipedia.org/wiki/List_of_craters_on_the_Moon:_L%E2%80%93N',
  'https://en.wikipedia.org/wiki/List_of_craters_on_the_Moon:_O%E2%80%93Q',
  'https://en.wikipedia.org/wiki/List_of_craters_on_the_Moon:_R%E2%80%93S',
  'https://en.wikipedia.org/wiki/List_of_craters_on_the_Moon:_T%E2%80%93Z',
  // which craters have rays (and Byrgius A's position and size)
  'https://en.wikipedia.org/wiki/List_of_craters_with_ray_systems',
  // ray lengths
  'https://en.wikipedia.org/wiki/Tycho_(lunar_crater)',
  'https://en.wikipedia.org/wiki/Copernicus_(lunar_crater)',
  // basins, plateau, swirl
  'https://en.wikipedia.org/wiki/South_Pole%E2%80%93Aitken_basin',
  'https://en.wikipedia.org/wiki/Mare_Orientale',
  'https://en.wikipedia.org/wiki/Aristarchus_(crater)', // plateau is about 200 km across
  'https://en.wikipedia.org/wiki/Reiner_Gamma',
  // the positions of Aristarchus Plateau and Reiner Gamma come from the game: src/data/lunarMap.ts
];

export const FEATURES = [
  // ── the biggest low ground ──
  { name: 'South Pole–Aitken basin', kind: 'basin', lat: -53, lon: -169, r: 1250, dark: 0.25 },

  // ── seas, near side ──
  { name: 'Oceanus Procellarum', kind: 'mare', lat: 20.67, lon: -56.68, r: 1296, dark: 0.85,
    blobs: [[20, -55, 455, 667, 10], [3, -45, 455, 364, 0], [34, -52, 334, 364, 0], [-6, -36, 303, 273, 0]] },
  { name: 'Mare Imbrium', kind: 'mare', lat: 34.72, lon: -14.91, r: 573, dark: 0.9,
    blobs: [[33, -17, 576, 485, 0], [36, -5, 273, 243, 0]] },
  { name: 'Mare Serenitatis', kind: 'mare', lat: 27.29, lon: 18.36, r: 337, dark: 0.9 },
  { name: 'Mare Tranquillitatis', kind: 'mare', lat: 8.35, lon: 30.83, r: 438, dark: 1.0,
    blobs: [[9, 30, 394, 334, 25], [1, 24, 243, 212, 0], [13, 39, 182, 182, 0]] },
  { name: 'Mare Crisium', kind: 'mare', lat: 16.18, lon: 59.1, r: 278, dark: 1.0,
    blobs: [[16.5, 59, 288, 228, 0]] },
  { name: 'Mare Fecunditatis', kind: 'mare', lat: -7.83, lon: 53.67, r: 420, dark: 0.85,
    blobs: [[-6.5, 52.5, 303, 394, -15]] },
  { name: 'Mare Nectaris', kind: 'mare', lat: -15.19, lon: 34.6, r: 170, dark: 0.8 },
  { name: 'Mare Nubium', kind: 'mare', lat: -20.59, lon: -17.29, r: 357, dark: 0.8,
    blobs: [[-21, -16, 364, 273, 0]] },
  { name: 'Mare Humorum', kind: 'mare', lat: -24.48, lon: -38.57, r: 210, dark: 0.9 },
  { name: 'Mare Cognitum', kind: 'mare', lat: -10.53, lon: -22.31, r: 175, dark: 0.75 },
  { name: 'Mare Insularum', kind: 'mare', lat: 7.79, lon: -30.64, r: 256, dark: 0.65 },
  { name: 'Mare Frigoris', kind: 'mare', lat: 57.59, lon: -0.01, r: 723, dark: 0.7,
    blobs: [[56, -30, 485, 136, 8], [57, 0, 515, 121, 0], [55, 28, 455, 136, -10]] },
  { name: 'Mare Vaporum', kind: 'mare', lat: 13.2, lon: 4.09, r: 121, dark: 0.8 },
  { name: 'Sinus Aestuum', kind: 'mare', lat: 12.1, lon: -8.34, r: 158, dark: 0.75 },
  { name: 'Sinus Iridum', kind: 'mare', lat: 45.01, lon: -31.67, r: 125, dark: 0.8 },

  // ── seas, edges and far side ──
  { name: 'Mare Marginis', kind: 'mare', lat: 12.7, lon: 86.52, r: 179, dark: 0.6 },
  { name: 'Mare Smythii', kind: 'mare', lat: -1.71, lon: 87.05, r: 187, dark: 0.65 },
  { name: 'Mare Humboldtianum', kind: 'mare', lat: 56.92, lon: 81.54, r: 115, dark: 0.65 },
  { name: 'Mare Australe', kind: 'mare', lat: -47.77, lon: 91.99, r: 498, dark: 0.45,
    blobs: [[-39, 92, 182, 152, 0], [-46, 96, 152, 121, 0], [-48, 86, 121, 121, 0]] },
  { name: 'Mare Orientale', kind: 'mare', lat: -19.87, lon: -94.67, r: 147, dark: 0.85 },
  { name: 'Mare Moscoviense', kind: 'mare', lat: 27.28, lon: 148.12, r: 138, dark: 0.85,
    blobs: [[27.2, 148, 167, 136, 0]] },
  { name: 'Mare Ingenii', kind: 'mare', lat: -33.25, lon: 164.83, r: 141, dark: 0.65 },

  // ── tinted ground ──
  { name: 'Aristarchus Plateau', kind: 'patch', lat: 24.7, lon: -49.0, r: 100, dark: 0.6 },

  // ── craters with dark floors ──
  { name: 'Tsiolkovskiy', kind: 'darkCrater', lat: -20.38, lon: 128.97, r: 92, dark: 1.0 },
  { name: 'Plato', kind: 'darkCrater', lat: 51.62, lon: -9.38, r: 50, dark: 0.85 },
  { name: 'Grimaldi', kind: 'darkCrater', lat: -5.38, lon: -68.37, r: 87, dark: 0.9 },
  { name: 'Schickard', kind: 'darkCrater', lat: -44.38, lon: -55.12, r: 106, dark: 0.5 },
  { name: 'Von Kármán', kind: 'darkCrater', lat: -44.45, lon: 176.25, r: 93, dark: 0.55 },
  { name: 'Jules Verne', kind: 'darkCrater', lat: -34.85, lon: 147.28, r: 73, dark: 0.55 },
  { name: 'Apollo', kind: 'darkCrater', lat: -35.68, lon: -151.48, r: 262, dark: 0.35 },
  { name: 'Leibnitz', kind: 'darkCrater', lat: -38.23, lon: 179.35, r: 118, dark: 0.3 },

  // ── large craters, near side ──
  { name: 'Clavius', kind: 'crater', lat: -58.62, lon: -14.73, r: 115, bright: 0.3 },
  { name: 'Bailly', kind: 'crater', lat: -66.82, lon: -68.9, r: 150, bright: 0.2 },
  { name: 'Maginus', kind: 'crater', lat: -50.03, lon: -5.98, r: 78, bright: 0.25 },
  { name: 'Longomontanus', kind: 'crater', lat: -49.55, lon: -21.88, r: 73, bright: 0.25 },
  { name: 'Deslandres', kind: 'crater', lat: -32.55, lon: -5.57, r: 114, bright: 0.15 },
  { name: 'Ptolemaeus', kind: 'crater', lat: -9.17, lon: -1.83, r: 77, bright: 0.2 },
  { name: 'Theophilus', kind: 'crater', lat: -11.45, lon: 26.28, r: 49, bright: 0.35 },
  { name: 'Petavius', kind: 'crater', lat: -25.38, lon: 60.78, r: 92, bright: 0.35 },
  { name: 'Humboldt', kind: 'crater', lat: -27.02, lon: 80.97, r: 100, bright: 0.25 },
  { name: 'Janssen', kind: 'crater', lat: -44.96, lon: 40.82, r: 100, bright: 0.15 },
  { name: 'Archimedes', kind: 'crater', lat: 29.72, lon: -3.98, r: 41, bright: 0.25 },

  // ── large craters, far side ──
  { name: 'Hertzsprung', kind: 'crater', lat: 1.37, lon: -128.67, r: 268, bright: 0.2 },
  { name: 'Korolev', kind: 'crater', lat: -4.19, lon: -157.41, r: 212, bright: 0.25 },
  { name: 'Mendeleev', kind: 'crater', lat: 5.38, lon: 141.17, r: 163, bright: 0.25 },
  { name: 'Gagarin', kind: 'crater', lat: -19.67, lon: 149.35, r: 131, bright: 0.25 },
  { name: 'Birkhoff', kind: 'crater', lat: 58.45, lon: -145.65, r: 165, bright: 0.2 },
  { name: 'Lorentz', kind: 'crater', lat: 34.58, lon: -97.18, r: 189, bright: 0.2 },
  { name: 'Campbell', kind: 'crater', lat: 45.57, lon: 152.92, r: 111, bright: 0.2 },
  { name: 'Poincaré', kind: 'crater', lat: -56.87, lon: 163.98, r: 173, bright: 0.2 },
  { name: 'Planck', kind: 'crater', lat: -57.27, lon: 135.33, r: 160, bright: 0.2 },
  { name: 'Schrödinger', kind: 'crater', lat: -74.73, lon: 132.93, r: 158, bright: 0.3 },
  { name: 'Compton', kind: 'crater', lat: 55.87, lon: 104.05, r: 82, bright: 0.3 },

  // ── the ringed basin on the western edge ──
  { name: 'Orientale basin rings', kind: 'rings', lat: -19.4, lon: -92.8, r: 465, bright: 0.35, rings: [465, 310] },

  // ── bright ray craters, near side ──
  { name: 'Tycho', kind: 'rayed', lat: -43.3, lon: -11.22, r: 43, bright: 1.0, rayKm: 1500 },
  { name: 'Copernicus', kind: 'rayed', lat: 9.62, lon: -20.08, r: 48, bright: 0.85, rayKm: 800 },
  { name: 'Kepler', kind: 'rayed', lat: 8.12, lon: -38.01, r: 15, bright: 0.75, rayKm: 300 },
  { name: 'Aristarchus', kind: 'rayed', lat: 23.73, lon: -47.48, r: 20, bright: 1.0, rayKm: 300 },
  { name: 'Proclus', kind: 'rayed', lat: 16.08, lon: 46.88, r: 13, bright: 0.85, rayKm: 400 },
  { name: 'Langrenus', kind: 'rayed', lat: -8.87, lon: 61.03, r: 66, bright: 0.5, rayKm: 400 },
  { name: 'Anaxagoras', kind: 'rayed', lat: 73.48, lon: -10.17, r: 26, bright: 0.75, rayKm: 500 },
  { name: 'Byrgius A', kind: 'rayed', lat: -24.5, lon: -63.7, r: 10, bright: 0.7, rayKm: 300 },

  // ── bright ray craters, far side ──
  { name: 'Giordano Bruno', kind: 'rayed', lat: 35.97, lon: 102.88, r: 11, bright: 0.9, rayKm: 600 },
  { name: 'Jackson', kind: 'rayed', lat: 22.05, lon: -163.32, r: 36, bright: 0.85, rayKm: 700 },
  { name: 'Ohm', kind: 'rayed', lat: 18.32, lon: -113.78, r: 31, bright: 0.8, rayKm: 500 },
  { name: 'King', kind: 'rayed', lat: 4.96, lon: 120.49, r: 38, bright: 0.6, rayKm: 200 },

  // ── the swirl ──
  { name: 'Reiner Gamma', kind: 'swirl', lat: 7.5, lon: -59.0, r: 36, bright: 0.5 },
];
