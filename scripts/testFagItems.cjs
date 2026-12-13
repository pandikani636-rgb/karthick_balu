const fs = require('fs');
const path = require('path');

const filePath = path.resolve(__dirname, '../frontend/src/utils/officialBrandsData.js');

// 1. Build FAG Schaeffler imported bearings directly from user's PDF price list screenshot (media_1795860073910_9b78d9f2.png)
const fagArticles = [
  // 100 series (Self-Aligning)
  { code: '108-TVH', mrp: 1429, sec: 'Self-Aligning Ball Bearings (100 & 1200 Series)', spec: 'Self-Aligning Ball Bearing 8x22x7 mm | Polyamide Cage TVH' },
  { code: '108-TVH-C3', mrp: 1429, sec: 'Self-Aligning Ball Bearings (100 & 1200 Series)', spec: 'Self-Aligning Ball Bearing 8x22x7 mm | Radial Clearance C3' },
  { code: '11204-TVH', mrp: 3974, sec: 'Self-Aligning Ball Bearings (100 & 1200 Series)', spec: 'Wide Inner Ring Self-Aligning Bearing 20x47x18 mm' },
  { code: '11205-TVH', mrp: 4197, sec: 'Self-Aligning Ball Bearings (100 & 1200 Series)', spec: 'Wide Inner Ring Self-Aligning Bearing 25x52x18 mm' },
  { code: '11206-TVH', mrp: 4763, sec: 'Self-Aligning Ball Bearings (100 & 1200 Series)', spec: 'Wide Inner Ring Self-Aligning Bearing 30x62x20 mm' },
  { code: '11207-TVH', mrp: 5450, sec: 'Self-Aligning Ball Bearings (100 & 1200 Series)', spec: 'Wide Inner Ring Self-Aligning Bearing 35x72x23 mm' },
  { code: '11208-TVH', mrp: 6134, sec: 'Self-Aligning Ball Bearings (100 & 1200 Series)', spec: 'Wide Inner Ring Self-Aligning Bearing 40x80x23 mm' },
  { code: '11209-TVH', mrp: 7440, sec: 'Self-Aligning Ball Bearings (100 & 1200 Series)', spec: 'Wide Inner Ring Self-Aligning Bearing 45x85x23 mm' },
  { code: '11210-TVH', mrp: 8270, sec: 'Self-Aligning Ball Bearings (100 & 1200 Series)', spec: 'Wide Inner Ring Self-Aligning Bearing 50x90x23 mm' },

  // 1200 series (Self-Aligning)
  { code: '1200-TVH', mrp: 1591, sec: 'Self-Aligning Ball Bearings (100 & 1200 Series)', spec: 'Self-Aligning Ball Bearing 10x30x9 mm | Solid Polyamide Cage' },
  { code: '1201-TVH', mrp: 1774, sec: 'Self-Aligning Ball Bearings (100 & 1200 Series)', spec: 'Self-Aligning Ball Bearing 12x32x10 mm | TVH Polyamide' },
  { code: '1201-TVH-C3', mrp: 1774, sec: 'Self-Aligning Ball Bearings (100 & 1200 Series)', spec: 'Self-Aligning Ball Bearing 12x32x10 mm | Radial Internal C3' },
  { code: '1202-TVH', mrp: 1737, sec: 'Self-Aligning Ball Bearings (100 & 1200 Series)', spec: 'Self-Aligning Ball Bearing 15x35x11 mm | High Speed Low Noise' },
  { code: '1202-TVH-C3', mrp: 1737, sec: 'Self-Aligning Ball Bearings (100 & 1200 Series)', spec: 'Self-Aligning Ball Bearing 15x35x11 mm | Clearance C3' },
  { code: '1203-TVH', mrp: 1755, sec: 'Self-Aligning Ball Bearings (100 & 1200 Series)', spec: 'Self-Aligning Ball Bearing 17x40x12 mm | German Precision' },
  { code: '1203-TVH-C3', mrp: 1755, sec: 'Self-Aligning Ball Bearings (100 & 1200 Series)', spec: 'Self-Aligning Ball Bearing 17x40x12 mm | Clearance C3' },
  { code: '1204-TVH', mrp: 1784, sec: 'Self-Aligning Ball Bearings (100 & 1200 Series)', spec: 'Self-Aligning Ball Bearing 20x47x14 mm | Dynamic 10 kN' },
  { code: '1204-TVH-C3', mrp: 1784, sec: 'Self-Aligning Ball Bearings (100 & 1200 Series)', spec: 'Self-Aligning Ball Bearing 20x47x14 mm | Clearance C3' },
  { code: '1205-TVH', mrp: 1929, sec: 'Self-Aligning Ball Bearings (100 & 1200 Series)', spec: 'Self-Aligning Ball Bearing 25x52x15 mm | Dyn 12.5 kN' },
  { code: '1205-TVH-C3', mrp: 1929, sec: 'Self-Aligning Ball Bearings (100 & 1200 Series)', spec: 'Self-Aligning Ball Bearing 25x52x15 mm | Clearance C3' },
  { code: '1206-TVH', mrp: 1969, sec: 'Self-Aligning Ball Bearings (100 & 1200 Series)', spec: 'Self-Aligning Ball Bearing 30x62x16 mm | Low Friction Run' },
  { code: '1206-TVH-C3', mrp: 1969, sec: 'Self-Aligning Ball Bearings (100 & 1200 Series)', spec: 'Self-Aligning Ball Bearing 30x62x16 mm | Clearance C3' },
  { code: '1207-TVH', mrp: 2355, sec: 'Self-Aligning Ball Bearings (100 & 1200 Series)', spec: 'Self-Aligning Ball Bearing 35x72x17 mm | Dyn 15.9 kN' },
  { code: '1207-TVH-C3', mrp: 2355, sec: 'Self-Aligning Ball Bearings (100 & 1200 Series)', spec: 'Self-Aligning Ball Bearing 35x72x17 mm | Clearance C3' },
  { code: '1208-TVH', mrp: 2738, sec: 'Self-Aligning Ball Bearings (100 & 1200 Series)', spec: 'Self-Aligning Ball Bearing 40x80x18 mm | Dyn 19.3 kN' },
  { code: '1208-TVH-C3', mrp: 2738, sec: 'Self-Aligning Ball Bearings (100 & 1200 Series)', spec: 'Self-Aligning Ball Bearing 40x80x18 mm | Clearance C3' },
  { code: '1209-TVH', mrp: 2811, sec: 'Self-Aligning Ball Bearings (100 & 1200 Series)', spec: 'Self-Aligning Ball Bearing 45x85x19 mm | Dyn 21.6 kN' },
  { code: '1210-TVH', mrp: 2992, sec: 'Self-Aligning Ball Bearings (100 & 1200 Series)', spec: 'Self-Aligning Ball Bearing 50x90x20 mm | Dyn 22.8 kN' },
  { code: '1211-K-TVH', mrp: 3809, sec: 'Self-Aligning Ball Bearings (100 & 1200 Series)', spec: 'Self-Aligning Ball Bearing Tapered Bore 55x100x21 mm' },
  { code: '1218-TVH', mrp: 12822, sec: 'Self-Aligning Ball Bearings (100 & 1200 Series)', spec: 'Self-Aligning Ball Bearing 90x160x30 mm | Dyn 57 kN' },
  { code: '1219-M-C3', mrp: 22493, sec: 'Self-Aligning Ball Bearings (100 & 1200 Series)', spec: 'Self-Aligning Bearing Solid Brass Cage 95x170x32 mm C3' },
  { code: '1220-M', mrp: 34331, sec: 'Self-Aligning Ball Bearings (100 & 1200 Series)', spec: 'Self-Aligning Bearing Heavy Brass Cage 100x180x34 mm' },

  // 16000 series (Thin Section Deep Groove)
  { code: '16003-A', mrp: 637, sec: 'Deep Groove Ball Bearings (16000 & 6000 Series)', spec: 'Thin Section Deep Groove Ball Bearing 17x35x8 mm' },
  { code: '16003-A-2Z', mrp: 663, sec: 'Deep Groove Ball Bearings (16000 & 6000 Series)', spec: 'Thin Section Ball Bearing Dual Dust Shields 17x35x8 mm' },
  { code: '16004-A', mrp: 656, sec: 'Deep Groove Ball Bearings (16000 & 6000 Series)', spec: 'Thin Section Deep Groove Ball Bearing 20x42x8 mm' },
  { code: '16005-A', mrp: 703, sec: 'Deep Groove Ball Bearings (16000 & 6000 Series)', spec: 'Thin Section Deep Groove Ball Bearing 25x47x8 mm' },
  { code: '16005-A-2Z', mrp: 938, sec: 'Deep Groove Ball Bearings (16000 & 6000 Series)', spec: 'Thin Section Ball Bearing Dual Dust Shields 25x47x8 mm' },
  { code: '16006-A', mrp: 839, sec: 'Deep Groove Ball Bearings (16000 & 6000 Series)', spec: 'Thin Section Deep Groove Ball Bearing 30x55x9 mm' },
  { code: '16007-A', mrp: 1055, sec: 'Deep Groove Ball Bearings (16000 & 6000 Series)', spec: 'Thin Section Deep Groove Ball Bearing 35x62x9 mm' },
  { code: '16008-A', mrp: 1048, sec: 'Deep Groove Ball Bearings (16000 & 6000 Series)', spec: 'Thin Section Deep Groove Ball Bearing 40x68x9 mm' },
  { code: '16009-A', mrp: 1457, sec: 'Deep Groove Ball Bearings (16000 & 6000 Series)', spec: 'Thin Section Deep Groove Ball Bearing 45x75x10 mm' },
  { code: '16010-A', mrp: 1659, sec: 'Deep Groove Ball Bearings (16000 & 6000 Series)', spec: 'Thin Section Deep Groove Ball Bearing 50x80x10 mm' },
  { code: '16011-A', mrp: 2735, sec: 'Deep Groove Ball Bearings (16000 & 6000 Series)', spec: 'Thin Section Deep Groove Ball Bearing 55x90x11 mm' },
  { code: '16018', mrp: 7092, sec: 'Deep Groove Ball Bearings (16000 & 6000 Series)', spec: 'Large Thin Section Deep Groove Bearing 90x140x16 mm' },
  { code: '16019', mrp: 9861, sec: 'Deep Groove Ball Bearings (16000 & 6000 Series)', spec: 'Large Thin Section Deep Groove Bearing 95x145x16 mm' },
  { code: '16020', mrp: 9167, sec: 'Deep Groove Ball Bearings (16000 & 6000 Series)', spec: 'Large Thin Section Deep Groove Bearing 100x150x16 mm' },
  { code: '16022', mrp: 12192, sec: 'Deep Groove Ball Bearings (16000 & 6000 Series)', spec: 'Large Thin Section Deep Groove Bearing 110x170x19 mm' },

  // Barrel & Spherical
  { code: '21305-E1-XL-TVPB', mrp: 6448, sec: 'Barrel & Spherical Roller Bearings (21300 & 22200 Series)', spec: 'X-life Barrel Roller Bearing 25x62x17 mm | Dyn 54 kN' },
  { code: '21306-E1-XL-TVPB', mrp: 7262, sec: 'Barrel & Spherical Roller Bearings (21300 & 22200 Series)', spec: 'X-life Barrel Roller Bearing 30x72x19 mm | Dyn 66 kN' },
  { code: '21307-E1-XL-TVPB', mrp: 7497, sec: 'Barrel & Spherical Roller Bearings (21300 & 22200 Series)', spec: 'X-life Barrel Roller Bearing 35x80x21 mm | Dyn 85 kN' },
  { code: '22212-E1', mrp: 4900, sec: 'Barrel & Spherical Roller Bearings (21300 & 22200 Series)', spec: 'Spherical Roller Bearing 60x110x28 mm | Dyn 156 kN' },
  { code: '22314-E1-XL', mrp: 8200, sec: 'Barrel & Spherical Roller Bearings (21300 & 22200 Series)', spec: 'Heavy Spherical Roller Bearing 70x150x51 mm | Dyn 395 kN' },

  // Cylindrical & Angular Contact
  { code: 'NU 214-E-XL', mrp: 4600, sec: 'Cylindrical Roller Bearings (NU Series)', spec: 'Heavy Radial Cylindrical Roller Bearing 70x125x24 mm' },
  { code: '7312-B-XL-MP', mrp: 5400, sec: 'Angular Contact Ball Bearings (7300 Series)', spec: 'Angular Contact Ball Bearing 40 deg Brass Cage 60x130x31 mm' },
  { code: '6310-2Z-C3', mrp: 1850, sec: 'Deep Groove Ball Bearings (16000 & 6000 Series)', spec: 'Electric Motor Quality Deep Groove Bearing 50x110x27 mm ZZ' }
];

console.log('Total FAG parsed items:', fagArticles.length);
process.exit(0);
