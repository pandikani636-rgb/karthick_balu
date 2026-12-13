const fs = require('fs');
const path = require('path');
const mongoose = require(path.resolve(__dirname, '../backend/node_modules/mongoose'));

async function updateMotorsGears() {
  await mongoose.connect('mongodb://127.0.0.1:27017/biz_zolution');
  const coll = mongoose.connection.db.collection('pdfcatalogs');

  const motorsGears = [
    {
      brand: 'Siemens',
      title: 'Siemens Industrial Electric Motors (1LE7 Series IE2 / IE3)',
      category: 'Electric Motors',
      disc: 48,
      products: [
        { partNumber: 'Siemens 1LE7 3.7kW', name: 'Siemens 1LE7 Foot Mounted 3.7 kW (5 HP) 4-Pole 1440 RPM Motor', mrp: 26000, sec: '1LE7 Series Frame: 112M | IE2 87.7%', dim: '3.7 kW (5 HP) | 1440 RPM' },
        { partNumber: 'Siemens 1LE7 5.5kW', name: 'Siemens 1LE7 Foot Mounted 5.5 kW (7.5 HP) 4-Pole 1450 RPM Motor', mrp: 32000, sec: '1LE7 Series Frame: 132S | IE2 89.2%', dim: '5.5 kW (7.5 HP) | 1450 RPM' },
        { partNumber: 'Siemens 1LE7 7.5kW', name: 'Siemens 1LE7 Foot Mounted 7.5 kW (10 HP) 4-Pole 1455 RPM Motor', mrp: 41000, sec: '1LE7 Series Frame: 132M | IE2 90.1%', dim: '7.5 kW (10 HP) | 1455 RPM' },
        { partNumber: 'Siemens 1LE7 11kW', name: 'Siemens 1LE7 Foot Mounted 11 kW (15 HP) 4-Pole 1465 RPM Motor', mrp: 58000, sec: '1LE7 Series Frame: 160M | IE3 92.1%', dim: '11 kW (15 HP) | 1465 RPM' },
        { partNumber: 'Siemens 1LE7 15kW', name: 'Siemens 1LE7 Premium Heavy Foot Motor 15 kW (20 HP) 4-Pole Motor', mrp: 74000, sec: '1LE7 Series Frame: 160L | IE3 92.8%', dim: '15 kW (20 HP) | 1470 RPM' },
      ]
    },
    {
      brand: 'ABB',
      title: 'ABB Ltd - M2BAX Series IE3 / IE4 Industrial Motors',
      category: 'Electric Motors',
      disc: 48,
      products: [
        { partNumber: 'ABB M2BAX 5.5kW', name: 'ABB 5.5 kW (7.5 HP) 1450 RPM 4-Pole Foot Mount TEFC Motor', mrp: 36000, sec: 'M2BAX IE3 Frame: 132S | 89.6%', dim: '5.5 kW (7.5 HP) | 1450 RPM' },
        { partNumber: 'ABB M2BAX 7.5kW', name: 'ABB Series 7.5 kW (10 HP) 1450 RPM IE3 Premium Efficiency', mrp: 46000, sec: 'M2BAX IE3 Frame: 132M | 90.4%', dim: '7.5 kW (10 HP) | 1450 RPM' },
        { partNumber: 'ABB M2BAX 11kW', name: 'ABB Series 11 kW (15 HP) 1460 RPM Foot Mount Motor', mrp: 64000, sec: 'M2BAX IE3 Frame: 160M | 91.4%', dim: '11 kW (15 HP) | 1460 RPM' },
        { partNumber: 'ABB M2BAX 18.5kW', name: 'ABB 18.5 kW (25 HP) 4-Pole Inverter Duty Motor', mrp: 98000, sec: 'M2BAX IE3 Frame: 180M | 92.6%', dim: '18.5 kW (25 HP) | 1470 RPM' },
        { partNumber: 'ABB M2BAX 30kW', name: 'ABB 30 kW (40 HP) Heavy Crusher & Mill Drive Motor', mrp: 148000, sec: 'M2BAX IE3 Frame: 200L | 93.6%', dim: '30 kW (40 HP) | 1475 RPM' },
      ]
    },
    {
      brand: 'Crompton',
      title: 'Crompton Greaves - Energy Efficient Industrial Motors',
      category: 'Electric Motors',
      disc: 48,
      products: [
        { partNumber: 'CG 2.2kW-4P', name: 'Crompton 2.2 kW (3 HP) 1440 RPM 4-Pole Foot Motor', mrp: 18500, sec: 'Induction Motor Frame: 100L | IE2 85.5%', dim: '2.2 kW (3 HP) | 1440 RPM' },
        { partNumber: 'CG 3.7kW-4P', name: 'Crompton Greaves 3.7 kW (5 HP) 1440 RPM Foot Motor', mrp: 24500, sec: 'Induction Motor Frame: 112M | IE2 87.5%', dim: '3.7 kW (5 HP) | 1440 RPM' },
        { partNumber: 'CG 7.5kW-4P', name: 'Crompton Greaves 7.5 kW (10 HP) 1450 RPM IE3 Motor', mrp: 43000, sec: 'Premium IE3 Frame: 132M | IE3 90.4%', dim: '7.5 kW (10 HP) | 1450 RPM' },
        { partNumber: 'CG 15kW-4P', name: 'Crompton Greaves 15 kW (20 HP) 4-Pole Cast Iron Motor', mrp: 76000, sec: 'Heavy Drive Frame: 160L | IE3 92.6%', dim: '15 kW (20 HP) | 1465 RPM' },
        { partNumber: 'CG 22kW-4P', name: 'Crompton Greaves 22 kW (30 HP) Continuous Heavy Duty Motor', mrp: 105000, sec: 'Heavy Drive Frame: 180L | IE3 93.3%', dim: '22 kW (30 HP) | 1470 RPM' },
      ]
    },
    {
      brand: 'Bharat Bijlee',
      title: 'Bharat Bijlee Ltd - Industrial Motors & Synchrovert Drives',
      category: 'Electric Motors',
      disc: 48,
      products: [
        { partNumber: 'BB Synchrovert 3.7kW', name: 'Bharat Bijlee 3.7 kW (5 HP) 1440 RPM 4-Pole Motor', mrp: 22000, sec: 'Synchrovert IE2 Frame: 112M | 87.7%', dim: '3.7 kW (5 HP) | 1440 RPM' },
        { partNumber: 'BB Synchrovert 5.5kW', name: 'Bharat Bijlee Synchrovert 5.5 kW (7.5 HP) IE3 Motor', mrp: 34000, sec: 'Synchrovert IE3 Frame: 132S | 89.6%', dim: '5.5 kW (7.5 HP) | 1450 RPM' },
        { partNumber: 'BB Synchrovert 11kW', name: 'Bharat Bijlee 11 kW (15 HP) Foot Mount 1500 RPM Motor', mrp: 61000, sec: 'Synchrovert IE3 Frame: 160M | 91.4%', dim: '11 kW (15 HP) | 1465 RPM' },
        { partNumber: 'BB Synchrovert 22kW', name: 'Bharat Bijlee 22 kW (30 HP) Heavy Duty Cast Iron Body', mrp: 118000, sec: 'Heavy Industry Frame: 180L | 93.0%', dim: '22 kW (30 HP) | 1470 RPM' },
        { partNumber: 'BB Synchrovert 37kW', name: 'Bharat Bijlee 37 kW (50 HP) Heavy Industrial Drive Motor', mrp: 195000, sec: 'Heavy Industry Frame: 225S | 93.9%', dim: '37 kW (50 HP) | 1480 RPM' },
      ]
    },
    {
      brand: 'Shanthi Gears',
      title: 'Shanthi Gears Ltd - Heavy Industrial Reduction Gearboxes',
      category: 'Gearboxes & Gears',
      disc: 48,
      products: [
        { partNumber: 'Shanthi Worm 2.25"', name: 'Worm Reduction Gearbox 2.25" Centre Distance Ratio 20:1', mrp: 21000, sec: 'Worm Gearbox CD: 2.25 inch | Ratio: 20:1', dim: 'Max Input: 2.2 kW' },
        { partNumber: 'Shanthi Worm 3.0"', name: 'Worm Reduction Gearbox 3.0" Centre Distance Ratio 30:1', mrp: 28000, sec: 'Worm Gearbox CD: 3.00 inch | Ratio: 30:1', dim: 'Phosphor Bronze Wheel' },
        { partNumber: 'Shanthi Worm 4.0"', name: 'Heavy Worm Reduction Gearbox 4.0" CD Ratio 40:1', mrp: 39000, sec: 'Worm Gearbox CD: 4.00 inch | Ratio: 40:1', dim: 'Case Hardened Worm' },
        { partNumber: 'Shanthi Helical 10:1', name: 'Helical Gearbox Solid Output Shaft (10:1 Reduction)', mrp: 65000, sec: 'Helical Drive Output: 144 RPM | 950 Nm', dim: 'Ground Gear Teeth' },
        { partNumber: 'Shanthi Bevel-Helical', name: 'Heavy Bevel-Helical Industrial Drive Gearbox (15:1)', mrp: 140000, sec: 'Heavy Gearbox Input: 37 kW | 3,200 Nm', dim: 'Cast Iron Case' },
      ]
    },
    {
      brand: 'Vignesh Gears',
      title: 'Vignesh Gears - Industrial Transmission Gears & Pinions',
      category: 'Gearboxes & Gears',
      disc: 48,
      products: [
        { partNumber: 'Vignesh Spur 4M 30T', name: 'Precision Spur Gear 4 Module 30 Teeth EN8 Steel', mrp: 3400, sec: 'Spur Gears Module: 4.0 | Teeth: 30', dim: 'PCD: 120 mm Hardened' },
        { partNumber: 'Vignesh Spur 5M 40T', name: 'Precision Spur Gear 5 Module 40 Teeth EN24 Alloy', mrp: 4800, sec: 'Spur Gears Module: 5.0 | Teeth: 40', dim: 'PCD: 200 mm 50 HRC' },
        { partNumber: 'Vignesh Helical 6M 18T', name: 'Helical Pinion Shaft Module 6 18 Teeth Right Hand', mrp: 6500, sec: 'Helical Pinion Module: 6.0 | Teeth: 18 RH', dim: 'Case Hardened Alloy' },
        { partNumber: 'Vignesh Bevel 1:1 24T', name: 'Straight Bevel Gear Pair 1:1 Ratio 24 Teeth', mrp: 7900, sec: 'Bevel Pair Module: 5.0 | Teeth: 24', dim: 'Lapped Matched Set' },
        { partNumber: 'Vignesh Internal 3M 60T', name: 'Internal Ring Gear 3 Module 60 Teeth Planetary Drive', mrp: 9200, sec: 'Ring Gear Module: 3.0 | Teeth: 60', dim: 'PCD: 180 mm Broached' },
      ]
    }
  ];

  const BRAND_DEFAULT_IMAGES = {
    Siemens: '/bannerImages/siemens.jpg',
    Crompton: '/bannerImages/crompton.jpg',
    ABB: '/bannerImages/ABB.jpg',
    'Bharat Bijlee': '/bannerImages/bharath Bijili.jpg',
    'Shanthi Gears': '/bannerImages/santhiGears.jpg',
    'Vignesh Gears': '/bannerImages/vignesh Gears.jpg',
  };

  for (const b of motorsGears) {
    const formattedProds = b.products.map(p => ({
      partNumber: p.partNumber,
      name: p.name,
      brand: b.brand,
      categoryName: b.category,
      subcategoryName: `${b.brand} Official Catalog Items`,
      section: p.sec,
      dimensions: p.dim,
      mrp: p.mrp,
      discountPercentage: b.disc,
      wholesalePrice: Math.round(p.mrp * (1 - b.disc / 100)),
      image: BRAND_DEFAULT_IMAGES[b.brand],
      specifications: `${p.sec} • ${p.dim} • 100% Genuine OEM Certified`,
      inStock: true
    }));

    const catObj = [
      {
        name: b.category,
        description: `Official ${b.brand} verified product list extracted from catalog`,
        image: BRAND_DEFAULT_IMAGES[b.brand],
        subcategories: [
          {
            name: `${b.brand} Official Catalog Items`,
            description: `Factory price schedule for ${b.brand}`,
            image: BRAND_DEFAULT_IMAGES[b.brand],
            products: formattedProds
          }
        ]
      }
    ];

    await coll.updateOne(
      { brand: b.brand },
      {
        $set: {
          categories: catObj,
          totalCategories: 1,
          totalProducts: formattedProds.length,
          updatedAt: new Date()
        }
      }
    );
    console.log(`Updated ${b.brand}: ${formattedProds.length} products`);
  }

  process.exit(0);
}

updateMotorsGears().catch(e => { console.error(e); process.exit(1); });
