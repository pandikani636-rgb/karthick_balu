const fs = require('fs');
const path = require('path');
const mongoose = require(path.resolve(__dirname, '../backend/node_modules/mongoose'));

async function updateDb() {
  await mongoose.connect('mongodb://127.0.0.1:27017/biz_zolution');
  const coll = mongoose.connection.db.collection('pdfcatalogs');

  const catalogs = [
    { brand: 'PIX', fileUrl: '/catalogs/pix-catalog.pdf', fileName: 'PIX Industrial Belts Price List.pdf', path: 'frontend/public/catalogs/pix-catalog.pdf', title: 'PIX Transmissions Ltd - Industrial Belts Official Master Price List', disc: 48 },
    { brand: 'JK Fenner', fileUrl: '/catalogs/jk-fenner-catalog.pdf', fileName: 'fenner-v-belt-new-price-list.pdf', path: 'frontend/public/catalogs/jk-fenner-catalog.pdf', title: 'J.K. Fenner India - Transmission Pulleys, Bushes & Couplings', disc: 25 },
    { brand: 'Diamond', fileUrl: '/catalogs/diamond-catalog.pdf', fileName: 'TIDC MRP LIST.pdf', path: 'frontend/public/catalogs/diamond-catalog.pdf', title: 'Diamond Roller Chains, Sprockets & Conveyor Transmission', disc: 48 },
    { brand: 'NBC', fileUrl: '/catalogs/nbc-catalog.pdf', fileName: 'NBC PriceList.pdf', path: 'frontend/public/catalogs/nbc-catalog.pdf', title: 'NBC Bearings (National Engineering Industries Ltd)', disc: 48 },
    { brand: 'FAG', fileUrl: '/catalogs/fag-catalog.pdf', fileName: 'FAG-Bearings-Imported-Price-List.pdf', path: 'frontend/public/catalogs/fag-catalog.pdf', title: 'FAG Schaeffler Group - Spherical & Cylindrical Roller Bearings', disc: 48 },
    { brand: 'SKF', fileUrl: '/catalogs/skf-catalog.pdf', fileName: 'SKF.pdf', path: 'frontend/public/catalogs/skf-catalog.pdf', title: 'SKF Group - Explorer Deep Groove & Precision Bearings', disc: 10 },
    { brand: 'Timken', fileUrl: '/catalogs/timken-catalog.pdf', fileName: 'TIMKEN-India-Price-List.pdf', path: 'frontend/public/catalogs/timken-catalog.pdf', title: 'The Timken Company - Tapered & Heavy Deep Groove Bearings', disc: 48 },
    { brand: 'NTN', fileUrl: '/catalogs/ntn-catalog.pdf', fileName: 'NTN.pdf', path: 'frontend/public/catalogs/ntn-catalog.pdf', title: 'NTN Bearing Corporation - Precision Bearing Units & Pillow Blocks', disc: 48 },
    { brand: 'Siemens', fileUrl: '/catalogs/siemens-catalog.pdf', fileName: 'siemens-catalog.pdf', path: 'frontend/public/catalogs/siemens-catalog.pdf', title: 'Siemens Industrial Electric Motors (1LE7 Series IE2 / IE3)', disc: 48 },
    { brand: 'Crompton', fileUrl: '/catalogs/crompton-catalog.pdf', fileName: 'crompton-catalog.pdf', path: 'frontend/public/catalogs/crompton-catalog.pdf', title: 'Crompton Greaves - Energy Efficient Industrial Motors', disc: 48 },
    { brand: 'ABB', fileUrl: '/catalogs/abb-catalog.pdf', fileName: 'abb-catalog.pdf', path: 'frontend/public/catalogs/abb-catalog.pdf', title: 'ABB Ltd - M2BAX Series IE3 / IE4 Industrial Motors', disc: 48 },
    { brand: 'Bharat Bijlee', fileUrl: '/catalogs/bharat-bijlee-catalog.pdf', fileName: 'bharat-bijlee-catalog.pdf', path: 'frontend/public/catalogs/bharat-bijlee-catalog.pdf', title: 'Bharat Bijlee Ltd - Industrial Motors & Synchrovert Drives', disc: 48 },
    { brand: 'Shanthi Gears', fileUrl: '/catalogs/shanthi-gears-catalog.pdf', fileName: 'shanthi-gears-catalog.pdf', path: 'frontend/public/catalogs/shanthi-gears-catalog.pdf', title: 'Shanthi Gears Ltd - Heavy Industrial Reduction Gearboxes', disc: 48 },
    { brand: 'Vignesh Gears', fileUrl: '/catalogs/vignesh-gears-catalog.pdf', fileName: 'vignesh-gears-catalog.pdf', path: 'frontend/public/catalogs/vignesh-gears-catalog.pdf', title: 'Vignesh Gears - Industrial Transmission Gears & Pinions', disc: 48 }
  ];

  for (const c of catalogs) {
    let size = 0;
    try {
      size = fs.statSync(path.resolve(__dirname, '..', c.path)).size;
    } catch (e) {}
    await coll.updateOne(
      { brand: c.brand },
      {
        $set: {
          brand: c.brand,
          title: c.title,
          fileUrl: c.fileUrl,
          fileName: c.fileName,
          fileSize: size,
          discountPercentage: c.disc,
          isActive: true,
          updatedAt: new Date()
        }
      },
      { upsert: true }
    );
    console.log('Updated:', c.brand, 'Size:', size, 'File:', c.fileName);
  }

  process.exit(0);
}
updateDb().catch(e => { console.error(e); process.exit(1); });
