const fs = require('fs');
const path = require('path');

const targetPath = path.resolve(__dirname, '../frontend/src/utils/officialBrandsData.js');
let src = fs.readFileSync(targetPath, 'utf8');

// 1. Expand PIX products
const pixProducts = [
  // Classical
  { partNumber: 'PIX A-30', name: 'PIX Classical Wrapped V-Belt A-30 (13 x 8 mm)', sec: 'Classical V-Belts (A, B, C, D)', dim: '13x8 mm | Inside: 30 in (762 mm)', mrp: 290, disc: 48, img: '/belts/pix-section-a.jpg', spec: 'Top Width: 13 mm | Thickness: 8 mm | Inside Length: 30 inches | Oil & Heat Resistant Antistatic IS 2494' },
  { partNumber: 'PIX A-50', name: 'PIX Classical Wrapped V-Belt A-50 (13 x 8 mm)', sec: 'Classical V-Belts (A, B, C, D)', dim: '13x8 mm | Inside: 50 in (1270 mm)', mrp: 380, disc: 48, img: '/belts/pix-section-a.jpg', spec: 'Top Width: 13 mm | Thickness: 8 mm | Inside Length: 50 inches | Polyester Tension Cords' },
  { partNumber: 'PIX B-50', name: 'PIX Classical Wrapped V-Belt B-50 (17 x 11 mm)', sec: 'Classical V-Belts (A, B, C, D)', dim: '17x11 mm | Inside: 50 in (1270 mm)', mrp: 540, disc: 48, img: '/belts/pix-section-b.jpg', spec: 'Top Width: 17 mm | Thickness: 11 mm | Inside Length: 50 inches | Pre-stretched Polyester Cord' },
  { partNumber: 'PIX B-80', name: 'PIX Classical Wrapped V-Belt B-80 (17 x 11 mm)', sec: 'Classical V-Belts (A, B, C, D)', dim: '17x11 mm | Inside: 80 in (2032 mm)', mrp: 820, disc: 48, img: '/belts/pix-section-b.jpg', spec: 'Top Width: 17 mm | Thickness: 11 mm | Inside Length: 80 inches | Industrial Drive Standard' },
  { partNumber: 'PIX C-98', name: 'PIX Classical Wrapped V-Belt C-98 (22 x 14 mm)', sec: 'Classical V-Belts (A, B, C, D)', dim: '22x14 mm | Length: 2530 mm', mrp: 1390, disc: 48, img: '/belts/pix-section-c.jpg', spec: 'Top Width: 22 mm | Thickness: 14 mm | Pitch Length: 2530 mm | Oil & Heat Resistant Antistatic IS 2494' },
  { partNumber: 'PIX C-120', name: 'PIX Classical Wrapped V-Belt C-120 (22 x 14 mm)', sec: 'Classical V-Belts (A, B, C, D)', dim: '22x14 mm | Inside: 120 in (3048 mm)', mrp: 1720, disc: 48, img: '/belts/pix-section-c.jpg', spec: 'Top Width: 22 mm | Thickness: 14 mm | Inside Length: 120 inches | Heavy Industrial Machine Drive' },
  { partNumber: 'PIX D-144', name: 'PIX Classical Wrapped Heavy V-Belt D-144 (32 x 19 mm)', sec: 'Classical V-Belts (A, B, C, D)', dim: '32x19 mm | Inside: 144 in (3658 mm)', mrp: 3450, disc: 48, img: '/belts/pix-section-c.jpg', spec: 'Top Width: 32 mm | Thickness: 19 mm | Inside Length: 144 inches | High Horsepower Crusher Belt' },

  // Wedge
  { partNumber: 'PIX SPA-1250', name: 'PIX Narrow Wedge Belt SPA-1250 (12.7 x 10 mm)', sec: 'Wedge Belts (SPA, SPB, SPC, XPZ)', dim: '12.7x10 mm | Pitch: 1250 mm', mrp: 680, disc: 48, img: '/belts/pix-section-a.jpg', spec: 'Top Width: 12.7 mm | Thickness: 10 mm | Datum Length: 1250 mm | Space-Saving Wedge Profile ISO 4184' },
  { partNumber: 'PIX SPB-2000', name: 'PIX Narrow Wedge Belt SPB-2000 (16.3 x 13 mm)', sec: 'Wedge Belts (SPA, SPB, SPC, XPZ)', dim: '16.3x13 mm | Pitch: 2000 mm', mrp: 1240, disc: 48, img: '/belts/pix-section-b.jpg', spec: 'Top Width: 16.3 mm | Thickness: 13 mm | Datum Length: 2000 mm | High Power Capacity Wedge Belt' },
  { partNumber: 'PIX SPC-3000', name: 'PIX Narrow Wedge Belt SPC-3000 (22 x 18 mm)', sec: 'Wedge Belts (SPA, SPB, SPC, XPZ)', dim: '22x18 mm | Pitch: 3000 mm', mrp: 2850, disc: 48, img: '/belts/pix-section-c.jpg', spec: 'Top Width: 22 mm | Thickness: 18 mm | Datum Length: 3000 mm | Extreme Duty Heavy Wedge Drive' },
  { partNumber: 'PIX XPZ-1000', name: 'PIX Moulded Cogged Wedge Belt XPZ-1000', sec: 'Wedge Belts (SPA, SPB, SPC, XPZ)', dim: '9.7x8 mm | Datum: 1000 mm', mrp: 560, disc: 48, img: '/belts/pix-section-a.jpg', spec: 'Top Width: 9.7 mm | Raw Edge Cogged Construction | Extremely Flexible for Small Pulley Diameters' },

  // Narrow
  { partNumber: 'PIX 3V-500', name: 'PIX American Standard Narrow Belt 3V-500', sec: 'Narrow V-Belts (3V, 5V, 8V)', dim: '9.5x8 mm | Outside: 50 in', mrp: 490, disc: 48, img: '/belts/pix-section-a.jpg', spec: 'Top Width: 9.5 mm (3/8 in) | Outside Length: 50.0 in | RMA Standard High Power Wedge' },
  { partNumber: 'PIX 5V-1000', name: 'PIX American Standard Narrow Belt 5V-1000', sec: 'Narrow V-Belts (3V, 5V, 8V)', dim: '15.8x13.5 mm | Outside: 100 in', mrp: 1650, disc: 48, img: '/belts/pix-section-b.jpg', spec: 'Top Width: 15.8 mm (5/8 in) | Outside Length: 100.0 in | Heavy Industrial Machinery Drive' },
  { partNumber: 'PIX 8V-1900', name: 'PIX Heavy Duty Deep Wedge Belt 8V-1900', sec: 'Narrow V-Belts (3V, 5V, 8V)', dim: '25.4x23 mm | Outside: 190.0 in', mrp: 4800, disc: 48, img: '/belts/PIX 8V-1900 Heavy Duty V-Belt.jpg', spec: 'Top Width: 25.4 mm (1.0 in) | Thickness: 23 mm | Outside Length: 190.0 in (4826 mm) | Heavy Quarry Drives' },

  // Raw Edge Cogged
  { partNumber: 'PIX AX-42', name: 'PIX Raw Edge Cogged V-Belt AX-42', sec: 'Raw Edge Cogged Belts', dim: '13x8 mm Cogged | Inside: 42 in', mrp: 460, disc: 48, img: '/belts/pix-section-a.jpg', spec: 'Raw Edge Cogged Precision | High Flexibility & Faster Heat Dissipation | Extended Belt Life' },
  { partNumber: 'PIX BX-55', name: 'PIX Raw Edge Cogged V-Belt BX-55', sec: 'Raw Edge Cogged Belts', dim: '17x11 mm Cogged | Inside: 55 in', mrp: 760, disc: 48, img: '/belts/pix-section-b.jpg', spec: 'Raw Edge Cogged Precision | Heavy Torque Transmission with Minimal Slippage' },
  { partNumber: 'PIX CX-85', name: 'PIX Raw Edge Cogged Heavy V-Belt CX-85', sec: 'Raw Edge Cogged Belts', dim: '22x14 mm Cogged | Inside: 85 in', mrp: 1950, disc: 48, img: '/belts/pix-section-c.jpg', spec: 'Heavy Moulded Cogged Drive | Premium Polychloroprene Compound for Severe Shock Loads' },

  // Poly-V & Ribbed
  { partNumber: 'PIX 6-PK-1180', name: 'PIX Multi-Ribbed Poly-V Belt 6-PK-1180', sec: 'Poly-V & Ribbed Belts', dim: '6 Ribs | Effective: 1180 mm', mrp: 890, disc: 48, img: '/belts/pix-section-b.jpg', spec: '6 Ribs PK Profile | Pitch: 3.56 mm | High Speed Auxiliary Drive & Compact Pulleys' },
  { partNumber: 'PIX 8-PK-1420', name: 'PIX Multi-Ribbed Heavy Poly-V Belt 8-PK-1420', sec: 'Poly-V & Ribbed Belts', dim: '8 Ribs | Effective: 1420 mm', mrp: 1350, disc: 48, img: '/belts/pix-section-c.jpg', spec: '8 Ribs PK Profile | Ultra High Traction & Continuous Dynamic High RPM Capability' },

  // Timing Belts
  { partNumber: 'PIX HTD 8M-1200', name: 'PIX Synchronous Timing Belt HTD 8M-1200-30', sec: 'Timing Belts', dim: 'Pitch: 8 mm | Width: 30 mm | Length: 1200 mm', mrp: 1450, disc: 48, img: '/belts/pix-section-b.jpg', spec: 'Curvilinear Tooth Profile HTD 8M | 150 Teeth | Glass Fiber Tensile Cord | Zero Slip Timing Drive' },
  { partNumber: 'PIX HTD 14M-1890', name: 'PIX Heavy Duty Timing Belt HTD 14M-1890-55', sec: 'Timing Belts', dim: 'Pitch: 14 mm | Width: 55 mm | Length: 1890 mm', mrp: 4200, disc: 48, img: '/belts/pix-section-c.jpg', spec: 'Heavy Industrial 14M Curvilinear Teeth | High Power Synchronous Drive for Paper & Steel Mills' }
];

const pixFormatted = pixProducts.map(p => {
  const wholesale = Math.round(p.mrp * (1 - p.disc / 100));
  return `    {
      partNumber: '${p.partNumber}',
      name: '${p.name}',
      brand: 'PIX',
      categoryName: 'Power Transmission Belts',
      section: '${p.sec}',
      dimensions: '${p.dim}',
      mrp: ${p.mrp},
      discountPercentage: ${p.disc},
      wholesalePrice: ${wholesale},
      image: '${p.img}',
      specifications: '${p.spec}',
    },`;
}).join('\n');

const pixPattern = /PIX:\s*\[[\s\S]*?\],\s*NBC:/;
src = src.replace(pixPattern, `PIX: [\n${pixFormatted}\n  ],\n  NBC:`);

fs.writeFileSync(targetPath, src, 'utf8');
console.log('Successfully expanded PIX products! Count:', pixProducts.length);
