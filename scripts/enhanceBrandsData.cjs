const fs = require('fs');
const path = require('path');

const targetPath = path.resolve(__dirname, '../frontend/src/utils/officialBrandsData.js');
let src = fs.readFileSync(targetPath, 'utf8');

// Build the FAG products array
const fagArticles = [
  // 100 series (Self-Aligning)
  { code: '108-TVH', mrp: 1429, sec: 'Self-Aligning Ball Bearings (100 & 1200 Series)', spec: 'Self-Aligning Ball Bearing 8x22x7 mm | Polyamide Cage TVH', dim: '8x22x7 mm | Dyn: 3.3 kN' },
  { code: '108-TVH-C3', mrp: 1429, sec: 'Self-Aligning Ball Bearings (100 & 1200 Series)', spec: 'Self-Aligning Ball Bearing 8x22x7 mm | Radial Clearance C3', dim: '8x22x7 mm | Dyn: 3.3 kN C3' },
  { code: '11204-TVH', mrp: 3974, sec: 'Self-Aligning Ball Bearings (100 & 1200 Series)', spec: 'Wide Inner Ring Self-Aligning Bearing 20x47x18 mm', dim: '20x47x18 mm | Dyn: 10 kN' },
  { code: '11205-TVH', mrp: 4197, sec: 'Self-Aligning Ball Bearings (100 & 1200 Series)', spec: 'Wide Inner Ring Self-Aligning Bearing 25x52x18 mm', dim: '25x52x18 mm | Dyn: 12.2 kN' },
  { code: '11206-TVH', mrp: 4763, sec: 'Self-Aligning Ball Bearings (100 & 1200 Series)', spec: 'Wide Inner Ring Self-Aligning Bearing 30x62x20 mm', dim: '30x62x20 mm | Dyn: 15.6 kN' },
  { code: '11207-TVH', mrp: 5450, sec: 'Self-Aligning Ball Bearings (100 & 1200 Series)', spec: 'Wide Inner Ring Self-Aligning Bearing 35x72x23 mm', dim: '35x72x23 mm | Dyn: 21.6 kN' },
  { code: '11208-TVH', mrp: 6134, sec: 'Self-Aligning Ball Bearings (100 & 1200 Series)', spec: 'Wide Inner Ring Self-Aligning Bearing 40x80x23 mm', dim: '40x80x23 mm | Dyn: 24 kN' },
  { code: '11209-TVH', mrp: 7440, sec: 'Self-Aligning Ball Bearings (100 & 1200 Series)', spec: 'Wide Inner Ring Self-Aligning Bearing 45x85x23 mm', dim: '45x85x23 mm | Dyn: 25.5 kN' },
  { code: '11210-TVH', mrp: 8270, sec: 'Self-Aligning Ball Bearings (100 & 1200 Series)', spec: 'Wide Inner Ring Self-Aligning Bearing 50x90x23 mm', dim: '50x90x23 mm | Dyn: 26.5 kN' },

  // 1200 series (Self-Aligning)
  { code: '1200-TVH', mrp: 1591, sec: 'Self-Aligning Ball Bearings (100 & 1200 Series)', spec: 'Self-Aligning Ball Bearing 10x30x9 mm | Solid Polyamide Cage', dim: '10x30x9 mm | Dyn: 5.6 kN' },
  { code: '1201-TVH', mrp: 1774, sec: 'Self-Aligning Ball Bearings (100 & 1200 Series)', spec: 'Self-Aligning Ball Bearing 12x32x10 mm | TVH Polyamide', dim: '12x32x10 mm | Dyn: 5.85 kN' },
  { code: '1201-TVH-C3', mrp: 1774, sec: 'Self-Aligning Ball Bearings (100 & 1200 Series)', spec: 'Self-Aligning Ball Bearing 12x32x10 mm | Radial Internal C3', dim: '12x32x10 mm | Dyn: 5.85 kN C3' },
  { code: '1202-TVH', mrp: 1737, sec: 'Self-Aligning Ball Bearings (100 & 1200 Series)', spec: 'Self-Aligning Ball Bearing 15x35x11 mm | High Speed Low Noise', dim: '15x35x11 mm | Dyn: 7.65 kN' },
  { code: '1202-TVH-C3', mrp: 1737, sec: 'Self-Aligning Ball Bearings (100 & 1200 Series)', spec: 'Self-Aligning Ball Bearing 15x35x11 mm | Clearance C3', dim: '15x35x11 mm | Dyn: 7.65 kN C3' },
  { code: '1203-TVH', mrp: 1755, sec: 'Self-Aligning Ball Bearings (100 & 1200 Series)', spec: 'Self-Aligning Ball Bearing 17x40x12 mm | German Precision', dim: '17x40x12 mm | Dyn: 8 kN' },
  { code: '1203-TVH-C3', mrp: 1755, sec: 'Self-Aligning Ball Bearings (100 & 1200 Series)', spec: 'Self-Aligning Ball Bearing 17x40x12 mm | Clearance C3', dim: '17x40x12 mm | Dyn: 8 kN C3' },
  { code: '1204-TVH', mrp: 1784, sec: 'Self-Aligning Ball Bearings (100 & 1200 Series)', spec: 'Self-Aligning Ball Bearing 20x47x14 mm | Dynamic 10 kN', dim: '20x47x14 mm | Dyn: 10 kN' },
  { code: '1204-TVH-C3', mrp: 1784, sec: 'Self-Aligning Ball Bearings (100 & 1200 Series)', spec: 'Self-Aligning Ball Bearing 20x47x14 mm | Clearance C3', dim: '20x47x14 mm | Dyn: 10 kN C3' },
  { code: '1205-TVH', mrp: 1929, sec: 'Self-Aligning Ball Bearings (100 & 1200 Series)', spec: 'Self-Aligning Ball Bearing 25x52x15 mm | Dyn 12.5 kN', dim: '25x52x15 mm | Dyn: 12.5 kN' },
  { code: '1205-TVH-C3', mrp: 1929, sec: 'Self-Aligning Ball Bearings (100 & 1200 Series)', spec: 'Self-Aligning Ball Bearing 25x52x15 mm | Clearance C3', dim: '25x52x15 mm | Dyn: 12.5 kN C3' },
  { code: '1206-TVH', mrp: 1969, sec: 'Self-Aligning Ball Bearings (100 & 1200 Series)', spec: 'Self-Aligning Ball Bearing 30x62x16 mm | Low Friction Run', dim: '30x62x16 mm | Dyn: 15.6 kN' },
  { code: '1206-TVH-C3', mrp: 1969, sec: 'Self-Aligning Ball Bearings (100 & 1200 Series)', spec: 'Self-Aligning Ball Bearing 30x62x16 mm | Clearance C3', dim: '30x62x16 mm | Dyn: 15.6 kN C3' },
  { code: '1207-TVH', mrp: 2355, sec: 'Self-Aligning Ball Bearings (100 & 1200 Series)', spec: 'Self-Aligning Ball Bearing 35x72x17 mm | Dyn 15.9 kN', dim: '35x72x17 mm | Dyn: 15.9 kN' },
  { code: '1207-TVH-C3', mrp: 2355, sec: 'Self-Aligning Ball Bearings (100 & 1200 Series)', spec: 'Self-Aligning Ball Bearing 35x72x17 mm | Clearance C3', dim: '35x72x17 mm | Dyn: 15.9 kN C3' },
  { code: '1208-TVH', mrp: 2738, sec: 'Self-Aligning Ball Bearings (100 & 1200 Series)', spec: 'Self-Aligning Ball Bearing 40x80x18 mm | Dyn 19.3 kN', dim: '40x80x18 mm | Dyn: 19.3 kN' },
  { code: '1208-TVH-C3', mrp: 2738, sec: 'Self-Aligning Ball Bearings (100 & 1200 Series)', spec: 'Self-Aligning Ball Bearing 40x80x18 mm | Clearance C3', dim: '40x80x18 mm | Dyn: 19.3 kN C3' },
  { code: '1209-TVH', mrp: 2811, sec: 'Self-Aligning Ball Bearings (100 & 1200 Series)', spec: 'Self-Aligning Ball Bearing 45x85x19 mm | Dyn 21.6 kN', dim: '45x85x19 mm | Dyn: 21.6 kN' },
  { code: '1210-TVH', mrp: 2992, sec: 'Self-Aligning Ball Bearings (100 & 1200 Series)', spec: 'Self-Aligning Ball Bearing 50x90x20 mm | Dyn 22.8 kN', dim: '50x90x20 mm | Dyn: 22.8 kN' },
  { code: '1211-K-TVH', mrp: 3809, sec: 'Self-Aligning Ball Bearings (100 & 1200 Series)', spec: 'Self-Aligning Ball Bearing Tapered Bore 55x100x21 mm', dim: '55x100x21 mm | Taper 1:12' },
  { code: '1218-TVH', mrp: 12822, sec: 'Self-Aligning Ball Bearings (100 & 1200 Series)', spec: 'Self-Aligning Ball Bearing 90x160x30 mm | Dyn 57 kN', dim: '90x160x30 mm | Dyn: 57 kN' },
  { code: '1219-M-C3', mrp: 22493, sec: 'Self-Aligning Ball Bearings (100 & 1200 Series)', spec: 'Self-Aligning Bearing Solid Brass Cage 95x170x32 mm C3', dim: '95x170x32 mm | Dyn: 68 kN' },
  { code: '1220-M', mrp: 34331, sec: 'Self-Aligning Ball Bearings (100 & 1200 Series)', spec: 'Self-Aligning Bearing Heavy Brass Cage 100x180x34 mm', dim: '100x180x34 mm | Dyn: 78 kN' },

  // 16000 series (Thin Section Deep Groove)
  { code: '16003-A', mrp: 637, sec: 'Deep Groove Ball Bearings (16000 & 6000 Series)', spec: 'Thin Section Deep Groove Ball Bearing 17x35x8 mm', dim: '17x35x8 mm | Dyn: 6.8 kN' },
  { code: '16003-A-2Z', mrp: 663, sec: 'Deep Groove Ball Bearings (16000 & 6000 Series)', spec: 'Thin Section Ball Bearing Dual Dust Shields 17x35x8 mm', dim: '17x35x8 mm | Dual ZZ Shields' },
  { code: '16004-A', mrp: 656, sec: 'Deep Groove Ball Bearings (16000 & 6000 Series)', spec: 'Thin Section Deep Groove Ball Bearing 20x42x8 mm', dim: '20x42x8 mm | Dyn: 7.9 kN' },
  { code: '16005-A', mrp: 703, sec: 'Deep Groove Ball Bearings (16000 & 6000 Series)', spec: 'Thin Section Deep Groove Ball Bearing 25x47x8 mm', dim: '25x47x8 mm | Dyn: 8.8 kN' },
  { code: '16005-A-2Z', mrp: 938, sec: 'Deep Groove Ball Bearings (16000 & 6000 Series)', spec: 'Thin Section Ball Bearing Dual Dust Shields 25x47x8 mm', dim: '25x47x8 mm | Dual ZZ Shields' },
  { code: '16006-A', mrp: 839, sec: 'Deep Groove Ball Bearings (16000 & 6000 Series)', spec: 'Thin Section Deep Groove Ball Bearing 30x55x9 mm', dim: '30x55x9 mm | Dyn: 11.2 kN' },
  { code: '16007-A', mrp: 1055, sec: 'Deep Groove Ball Bearings (16000 & 6000 Series)', spec: 'Thin Section Deep Groove Ball Bearing 35x62x9 mm', dim: '35x62x9 mm | Dyn: 12.3 kN' },
  { code: '16008-A', mrp: 1048, sec: 'Deep Groove Ball Bearings (16000 & 6000 Series)', spec: 'Thin Section Deep Groove Ball Bearing 40x68x9 mm', dim: '40x68x9 mm | Dyn: 13.1 kN' },
  { code: '16009-A', mrp: 1457, sec: 'Deep Groove Ball Bearings (16000 & 6000 Series)', spec: 'Thin Section Deep Groove Ball Bearing 45x75x10 mm', dim: '45x75x10 mm | Dyn: 15.6 kN' },
  { code: '16010-A', mrp: 1659, sec: 'Deep Groove Ball Bearings (16000 & 6000 Series)', spec: 'Thin Section Deep Groove Ball Bearing 50x80x10 mm', dim: '50x80x10 mm | Dyn: 16.3 kN' },
  { code: '16011-A', mrp: 2735, sec: 'Deep Groove Ball Bearings (16000 & 6000 Series)', spec: 'Thin Section Deep Groove Ball Bearing 55x90x11 mm', dim: '55x90x11 mm | Dyn: 19.8 kN' },
  { code: '16018', mrp: 7092, sec: 'Deep Groove Ball Bearings (16000 & 6000 Series)', spec: 'Large Thin Section Deep Groove Bearing 90x140x16 mm', dim: '90x140x16 mm | Dyn: 43 kN' },
  { code: '16019', mrp: 9861, sec: 'Deep Groove Ball Bearings (16000 & 6000 Series)', spec: 'Large Thin Section Deep Groove Bearing 95x145x16 mm', dim: '95x145x16 mm | Dyn: 45 kN' },
  { code: '16020', mrp: 9167, sec: 'Deep Groove Ball Bearings (16000 & 6000 Series)', spec: 'Large Thin Section Deep Groove Bearing 100x150x16 mm', dim: '100x150x16 mm | Dyn: 46 kN' },
  { code: '16022', mrp: 12192, sec: 'Deep Groove Ball Bearings (16000 & 6000 Series)', spec: 'Large Thin Section Deep Groove Bearing 110x170x19 mm', dim: '110x170x19 mm | Dyn: 57 kN' },

  // Barrel & Spherical
  { code: '21305-E1-XL-TVPB', mrp: 6448, sec: 'Barrel & Spherical Roller Bearings (21300 & 22200 Series)', spec: 'X-life Barrel Roller Bearing 25x62x17 mm | Dyn 54 kN', dim: '25x62x17 mm | Dyn: 54 kN' },
  { code: '21306-E1-XL-TVPB', mrp: 7262, sec: 'Barrel & Spherical Roller Bearings (21300 & 22200 Series)', spec: 'X-life Barrel Roller Bearing 30x72x19 mm | Dyn 66 kN', dim: '30x72x19 mm | Dyn: 66 kN' },
  { code: '21307-E1-XL-TVPB', mrp: 7497, sec: 'Barrel & Spherical Roller Bearings (21300 & 22200 Series)', spec: 'X-life Barrel Roller Bearing 35x80x21 mm | Dyn 85 kN', dim: '35x80x21 mm | Dyn: 85 kN' },
  { code: '22212-E1-K', mrp: 4900, sec: 'Barrel & Spherical Roller Bearings (21300 & 22200 Series)', spec: 'Spherical Roller Bearing Tapered Bore 60x110x28 mm | Dyn 156 kN', dim: '60x110x28 mm | Taper 1:12' },
  { code: '22314-E1-XL', mrp: 8200, sec: 'Barrel & Spherical Roller Bearings (21300 & 22200 Series)', spec: 'Heavy Spherical Roller Bearing 70x150x51 mm | Dyn 395 kN', dim: '70x150x51 mm | Dyn: 395 kN' },

  // Cylindrical & Angular Contact
  { code: 'NU 214-E-XL', mrp: 4600, sec: 'Cylindrical Roller Bearings (NU Series)', spec: 'Heavy Radial Cylindrical Roller Bearing 70x125x24 mm', dim: '70x125x24 mm | Dyn: 142 kN' },
  { code: '7312-B-XL-MP', mrp: 5400, sec: 'Angular Contact Ball Bearings (7300 Series)', spec: 'Angular Contact Ball Bearing 40 deg Brass Cage 60x130x31 mm', dim: '60x130x31 mm | 40° Brass' },
  { code: '6310-2Z-C3', mrp: 1850, sec: 'Deep Groove Ball Bearings (16000 & 6000 Series)', spec: 'Electric Motor Quality Deep Groove Bearing 50x110x27 mm ZZ', dim: '50x110x27 mm | ZZ Shields C3' }
];

const fagFormatted = fagArticles.map(a => {
  const wholesale = Math.round(a.mrp * 0.52);
  const partNumber = a.code.startsWith('FAG') ? a.code : `FAG ${a.code}`;
  return `    {
      partNumber: '${partNumber}',
      name: 'FAG Schaeffler Bearing ${a.code}',
      brand: 'FAG',
      categoryName: 'Industrial Bearings',
      section: '${a.sec}',
      dimensions: '${a.dim}',
      mrp: ${a.mrp},
      discountPercentage: 48,
      wholesalePrice: ${wholesale},
      image: '/bannerImages/fagSperhical.jpg',
      specifications: '${a.spec} | Official Schaeffler Germany Price List',
    },`;
}).join('\n');

// Replace FAG in OFFICIAL_BRAND_PRODUCTS
const fagPattern = /FAG:\s*\[[\s\S]*?\],\s*SKF:/;
const replacement = `FAG: [\n${fagFormatted}\n  ],\n  SKF:`;
src = src.replace(fagPattern, replacement);

// Define BRAND_SECTIONS_MAP and CATEGORY_SECTIONS_MAP
const sectionsMapBlock = `
export const BRAND_SECTIONS_MAP = {
  PIX: [
    'All Sections',
    'Classical V-Belts (A, B, C, D)',
    'Wedge Belts (SPA, SPB, SPC, XPZ)',
    'Narrow V-Belts (3V, 5V, 8V)',
    'Raw Edge Cogged Belts',
    'Poly-V & Ribbed Belts',
    'Timing Belts',
  ],
  'JK Fenner': [
    'All Sections',
    'PowerFlex Belts',
    'Taper Bushes (1008-5050)',
    'Bush Pulleys (SPA, SPB, SPC)',
    'Fenaflex Tyre Couplings',
    'HRC Flexible Couplings',
    'Gear Couplings',
  ],
  Diamond: [
    'All Sections',
    'Simplex Roller Chains',
    'Duplex Roller Chains',
    'Triplex Roller Chains',
    'Heavy Duty Chains',
    'Industrial Sprockets',
  ],
  FAG: [
    'All Sections',
    'Self-Aligning Ball Bearings (100 & 1200 Series)',
    'Deep Groove Ball Bearings (16000 & 6000 Series)',
    'Barrel & Spherical Roller Bearings (21300 & 22200 Series)',
    'Cylindrical Roller Bearings (NU Series)',
    'Angular Contact Ball Bearings (7300 Series)',
  ],
  NBC: [
    'All Sections',
    '6400 Heavy Series',
    '6200 & 6300 Deep Groove Series',
    'Tapered Roller Series',
    'Spherical Roller Bearings',
    'Pillow Block Bearings',
  ],
  SKF: [
    'All Sections',
    'SKF Explorer Deep Groove',
    'Angular Contact Bearings',
    'Spherical Roller Bearings',
    'Tapered Roller Bearings',
    'Pillow Block Housings',
  ],
  Timken: [
    'All Sections',
    'Single Row Tapered Bearings',
    'Double Row Tapered Bearings',
    'Spherical Roller Bearings',
    'Deep Groove Bearings',
    'Thrust Roller Bearings',
  ],
  NTN: [
    'All Sections',
    'Pillow Block Units (UCP)',
    'Flange Units (UCF & UCFL)',
    'Deep Groove Ball Bearings',
    'Spherical Roller Bearings',
    'Needle Roller Bearings',
  ],
  Siemens: [
    'All Sections',
    '1LE7 IE2 Motors',
    '1LE7 IE3 Premium Efficiency',
    '1MB0 Flameproof Motors',
    'Brake Motors',
  ],
  ABB: [
    'All Sections',
    'M2BAX IE3 Process Performance',
    'M3BP IE4 Super Premium',
    'Cast Iron Heavy Motors',
    'Flange Mounted Motors',
  ],
  Crompton: [
    'All Sections',
    'Apex Series IE2 Motors',
    'Apex Series IE3 Premium',
    'Crusher Duty Motors',
    'Flameproof Induction Motors',
  ],
  'Bharat Bijlee': [
    'All Sections',
    'SyncroGEAR Geared Motors',
    'Super Premium IE3 Motors',
    'Crane Duty Motors',
    'Flameproof Motors',
  ],
  'Shanthi Gears': [
    'All Sections',
    'Worm Reduction Gearboxes',
    'Helical Gear Units',
    'Bevel Helical Gearboxes',
    'Custom Planetary Reducers',
  ],
  'Vignesh Gears': [
    'All Sections',
    'Custom Spur & Helical Gears',
    'Bevel Gear Sets',
    'Worm & Worm Wheel Sets',
    'Internal Ring Gears',
  ],
};

export const CATEGORY_SECTIONS_MAP = {
  ALL: [
    'All Sections',
    'Industrial Bearings',
    'Power Transmission Belts',
    'Bush Pulleys & Couplings',
    'Roller Chains & Sprockets',
    'Electric Motors',
    'Gearboxes & Gears',
  ],
  bearings: [
    'All Sections',
    'Deep Groove Ball Bearings',
    'Self-Aligning Ball Bearings',
    'Spherical Roller Bearings',
    'Tapered Roller Bearings',
    'Cylindrical Roller Bearings',
    'Angular Contact Bearings',
    'Pillow Block Units',
  ],
  belts: [
    'All Sections',
    'Classical V-Belts',
    'Wedge Belts',
    'Narrow V-Belts',
    'Raw Edge Cogged Belts',
    'Poly-V & Ribbed Belts',
    'Timing Belts',
  ],
  pulleys: [
    'All Sections',
    'Taper Bushes',
    'Bush Pulleys',
    'Fenaflex Couplings',
    'HRC Couplings',
    'Gear Couplings',
  ],
  chains: [
    'All Sections',
    'Simplex Roller Chains',
    'Duplex Roller Chains',
    'Triplex Roller Chains',
    'Heavy Duty Chains',
    'Industrial Sprockets',
  ],
  motors: [
    'All Sections',
    'IE2 High Efficiency Motors',
    'IE3 Premium Efficiency Motors',
    'IE4 Super Premium Motors',
    'Flameproof Motors',
    'Brake Motors',
  ],
  gears: [
    'All Sections',
    'Worm Reduction Gearboxes',
    'Helical Gear Units',
    'Spur & Helical Gears',
    'Bevel Gear Sets',
    'Ring Gears',
  ],
};

export const getSectionsForBrandOrCategory = (brand = 'ALL', category = 'ALL') => {
  if (brand && brand !== 'ALL') {
    const matchedKey = Object.keys(BRAND_SECTIONS_MAP).find(
      (k) => k.toLowerCase() === brand.toLowerCase() || brand.toLowerCase().includes(k.toLowerCase())
    );
    if (matchedKey && BRAND_SECTIONS_MAP[matchedKey]) {
      return BRAND_SECTIONS_MAP[matchedKey];
    }
  }

  if (category && category !== 'ALL') {
    const matchedCatKey = Object.keys(CATEGORY_SECTIONS_MAP).find(
      (k) => k.toLowerCase() === category.toLowerCase() || category.toLowerCase().includes(k.toLowerCase())
    );
    if (matchedCatKey && CATEGORY_SECTIONS_MAP[matchedCatKey]) {
      return CATEGORY_SECTIONS_MAP[matchedCatKey];
    }
  }

  return CATEGORY_SECTIONS_MAP['ALL'];
};
`;

// Insert sectionsMapBlock before getProductsForBrand
const getProdPattern = /export const getProductsForBrand = \(brandCodeOrCategory = 'ALL'\) => {/;
const updatedGetProd = `export const getProductsForBrand = (brandCodeOrCategory = 'ALL', section = '') => {`;

src = src.replace(getProdPattern, `${sectionsMapBlock}\n${updatedGetProd}`);

// Also update the end of getProductsForBrand to filter by section
const endFilterPattern = `  if (matchingProds.length > 0) {
    return matchingProds;
  }

  // If no match found, do NOT fallback to PIX! Return empty or combined
  return [];
};`;

const updatedEndFilter = `  let finalResults = [];
  if (matchingProds.length > 0) {
    finalResults = matchingProds;
  } else {
    finalResults = [];
  }

  if (section && section !== 'ALL' && section !== 'All Sections') {
    const sLower = section.toLowerCase().trim();
    const keywords = sLower.replace(/[\(\)&,\/-]/g, ' ').split(/\\s+/).filter(w => w.length > 2 && w !== 'series' && w !== 'bearings' && w !== 'belts' && w !== 'motors');
    const filtered = finalResults.filter(p => {
      const pSec = (p.section || '').toLowerCase();
      const pName = (p.name || '').toLowerCase();
      const pPart = (p.partNumber || '').toLowerCase();
      if (pSec.includes(sLower) || sLower.includes(pSec)) return true;
      return keywords.some(k => pSec.includes(k) || pName.includes(k) || pPart.includes(k));
    });
    if (filtered.length > 0) return filtered;
  }

  return finalResults;
};`;

src = src.replace(endFilterPattern, updatedEndFilter);

// Also handle the earlier returns in getProductsForBrand:
src = src.replace(
  `    if (catProds.length > 0) return catProds;`,
  `    if (catProds.length > 0) {
      if (section && section !== 'ALL' && section !== 'All Sections') {
        const sLower = section.toLowerCase().trim();
        const keywords = sLower.replace(/[\(\)&,\/-]/g, ' ').split(/\\s+/).filter(w => w.length > 2 && w !== 'series' && w !== 'bearings' && w !== 'belts');
        const secFilt = catProds.filter(p => {
          const pSec = (p.section || '').toLowerCase();
          const pName = (p.name || '').toLowerCase();
          const pPart = (p.partNumber || '').toLowerCase();
          if (pSec.includes(sLower) || sLower.includes(pSec)) return true;
          return keywords.some(k => pSec.includes(k) || pName.includes(k) || pPart.includes(k));
        });
        if (secFilt.length > 0) return secFilt;
      }
      return catProds;
    }`
);

src = src.replace(
  `  if (matchedKey && OFFICIAL_BRAND_PRODUCTS[matchedKey]) {
    return OFFICIAL_BRAND_PRODUCTS[matchedKey];
  }`,
  `  if (matchedKey && OFFICIAL_BRAND_PRODUCTS[matchedKey]) {
    const brandItems = OFFICIAL_BRAND_PRODUCTS[matchedKey];
    if (section && section !== 'ALL' && section !== 'All Sections') {
      const sLower = section.toLowerCase().trim();
      const keywords = sLower.replace(/[\(\)&,\/-]/g, ' ').split(/\\s+/).filter(w => w.length > 2 && w !== 'series' && w !== 'bearings' && w !== 'belts');
      const secFilt = brandItems.filter(p => {
        const pSec = (p.section || '').toLowerCase();
        const pName = (p.name || '').toLowerCase();
        const pPart = (p.partNumber || '').toLowerCase();
        if (pSec.includes(sLower) || sLower.includes(pSec)) return true;
        return keywords.some(k => pSec.includes(k) || pName.includes(k) || pPart.includes(k));
      });
      if (secFilt.length > 0) return secFilt;
    }
    return brandItems;
  }`
);

fs.writeFileSync(targetPath, src, 'utf8');
console.log('Successfully updated officialBrandsData.js! FAG items:', fagArticles.length);
