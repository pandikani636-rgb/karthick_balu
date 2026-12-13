const path = require('path');
const mongoose = require(path.resolve(__dirname, '../backend/node_modules/mongoose'));

async function fixDb() {
  const uris = [
    'mongodb://127.0.0.1:27017/biz_zolution',
    process.env.MONGODB_URI,
  ].filter(Boolean);

  let connected = false;
  for (const uri of uris) {
    try {
      await mongoose.connect(uri, { serverSelectionTimeoutMS: 3000 });
      console.log('Connected to MongoDB at:', uri.split('@').pop());
      connected = true;
      break;
    } catch (e) {
      console.warn('Failed connecting to:', uri.split('@').pop(), e.message);
    }
  }

  if (!connected) {
    console.error('Could not connect to any MongoDB instance.');
    process.exit(1);
  }

  const coll = mongoose.connection.db.collection('pdfcatalogs');

  // 1. Delete synthetic placeholder catalogs that were generated via jsPDF
  const delRes = await coll.deleteMany({ fileUrl: { $regex: '^/catalogs/' } });
  console.log('Deleted synthetic placeholder catalogs:', delRes.deletedCount);

  // 2. Find the authentic uploaded PIX catalog (7.38 MB authentic price list)
  const uploadedPix = await coll.find({ fileUrl: /uploads/ }).sort({ createdAt: -1 }).toArray();
  console.log(`Found ${uploadedPix.length} uploaded catalogs in database`);

  if (uploadedPix.length > 0) {
    const primary = uploadedPix[0]; // Most recent upload
    // Set this primary authentic catalog to active
    await coll.updateOne(
      { _id: primary._id },
      {
        $set: {
          isActive: true,
          brand: 'PIX',
          title: 'PIX Industrial Belts Official Master Price List',
          categoryName: 'Power Transmission Belts',
          discountPercentage: 48,
        },
      }
    );
    console.log(`Successfully activated primary authentic catalog: ${primary.title} (${primary.fileUrl})`);

    // Deactivate duplicates
    for (let i = 1; i < uploadedPix.length; i++) {
      await coll.updateOne({ _id: uploadedPix[i]._id }, { $set: { isActive: false } });
    }
  }

  const activeCatalogs = await coll.find({ isActive: true }).toArray();
  console.log('\n--- ACTIVE CATALOGS IN DB ---');
  activeCatalogs.forEach((c) => {
    console.log({
      id: c._id.toString(),
      title: c.title,
      brand: c.brand,
      fileUrl: c.fileUrl,
      discountPercentage: c.discountPercentage,
      isActive: c.isActive,
    });
  });

  process.exit(0);
}

fixDb().catch((err) => {
  console.error(err);
  process.exit(1);
});
