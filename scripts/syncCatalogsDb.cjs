const path = require('path');
const mongoose = require(path.resolve(__dirname, '../backend/node_modules/mongoose'));

async function syncLocal() {
  await mongoose.connect('mongodb://127.0.0.1:27017/biz_zolution');
  const coll = mongoose.connection.db.collection('pdfcatalogs');

  const BRANDS = [
    { code: 'Vignesh Gears', title: 'Vignesh Gears - Industrial Transmission Gears & Pinions', fileUrl: '/catalogs/vignesh-gears-catalog.pdf', fileName: 'vignesh-gears-catalog.pdf', category: 'Gearboxes & Gears', disc: 48 },
    { code: 'Shanthi Gears', title: 'Shanthi Gears Ltd - Heavy Industrial Reduction Gearboxes', fileUrl: '/catalogs/shanthi-gears-catalog.pdf', fileName: 'shanthi-gears-catalog.pdf', category: 'Gearboxes & Gears', disc: 48 },
    { code: 'Bharat Bijlee', title: 'Bharat Bijlee Ltd - Industrial Motors & Synchrovert Drives', fileUrl: '/catalogs/bharat-bijlee-catalog.pdf', fileName: 'bharat-bijlee-catalog.pdf', category: 'Electric Motors', disc: 48 },
    { code: 'ABB', title: 'ABB Ltd - M2BAX Series IE3 / IE4 Industrial Motors', fileUrl: '/catalogs/abb-catalog.pdf', fileName: 'abb-catalog.pdf', category: 'Electric Motors', disc: 48 },
    { code: 'Crompton', title: 'Crompton Greaves - Energy Efficient Industrial Motors', fileUrl: '/catalogs/crompton-catalog.pdf', fileName: 'crompton-catalog.pdf', category: 'Electric Motors', disc: 48 },
    { code: 'Siemens', title: 'Siemens Industrial Electric Motors (1LE7 Series IE2 / IE3)', fileUrl: '/catalogs/siemens-catalog.pdf', fileName: 'siemens-catalog.pdf', category: 'Electric Motors', disc: 48 },
    { code: 'Timken', title: 'The Timken Company - Tapered & Heavy Deep Groove Bearings', fileUrl: '/catalogs/timken-catalog.pdf', fileName: 'timken-catalog.pdf', category: 'Industrial Bearings', disc: 48 },
    { code: 'FAG', title: 'FAG Schaeffler Group - Spherical & Cylindrical Roller Bearings', fileUrl: '/catalogs/fag-catalog.pdf', fileName: 'fag-catalog.pdf', category: 'Industrial Bearings', disc: 48 },
    { code: 'Diamond', title: 'Diamond Roller Chains, Sprockets & Conveyor Transmission', fileUrl: '/catalogs/diamond-catalog.pdf', fileName: 'diamond-catalog.pdf', category: 'Roller Chains & Sprockets', disc: 48 },
    { code: 'NBC', title: 'NBC Bearings (National Engineering Industries Ltd)', fileUrl: '/catalogs/nbc-catalog.pdf', fileName: 'nbc-catalog.pdf', category: 'Industrial Bearings', disc: 48 },
    { code: 'SKF', title: 'SKF Group - Explorer Deep Groove & Precision Bearings', fileUrl: '/catalogs/skf-catalog.pdf', fileName: 'skf-catalog.pdf', category: 'Industrial Bearings', disc: 10 },
    { code: 'NTN', title: 'NTN Bearing Corporation - Precision Bearing Units & Pillow Blocks', fileUrl: '/catalogs/ntn-catalog.pdf', fileName: 'ntn-catalog.pdf', category: 'Industrial Bearings', disc: 48 },
    { code: 'JK Fenner', title: 'J.K. Fenner India - Transmission Pulleys, Bushes & Couplings', fileUrl: '/catalogs/jk-fenner-catalog.pdf', fileName: 'jk-fenner-catalog.pdf', category: 'Bush Pulleys & Couplings', disc: 25 },
    { code: 'PIX', title: 'PIX Transmissions Ltd - Industrial Belts Official Master Price List', fileUrl: '/sample-catalog.pdf', fileName: 'PIX Industrial Belts Price List.pdf', category: 'Power Transmission Belts', disc: 48 }
  ];

  for (const b of BRANDS) {
    await coll.updateOne(
      { brand: b.code },
      {
        $set: {
          title: b.title,
          brand: b.code,
          fileUrl: b.fileUrl,
          fileName: b.fileName,
          categoryName: b.category,
          discountPercentage: b.disc,
          isActive: true,
          updatedAt: new Date()
        }
      },
      { upsert: true }
    );
  }

  const count = await coll.countDocuments({ isActive: true });
  console.log('Active catalogs count in local DB:', count);
  process.exit(0);
}
syncLocal().catch(err => { console.error(err); process.exit(1); });
