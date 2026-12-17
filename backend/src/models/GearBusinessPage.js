import mongoose from 'mongoose';

const gearProductSchema = new mongoose.Schema(
  {
    name: { type: String, required: true, trim: true },
    partNumber: { type: String, trim: true, default: '' },
    category: { type: String, trim: true, default: '' },
    description: { type: String, trim: true, default: '' },
    image: { type: String, trim: true, default: '' },
    price: { type: Number, min: 0, default: 0 },
  },
  { timestamps: false }
);

const gearBusinessPageSchema = new mongoose.Schema(
  {
    businessKey: {
      type: String,
      enum: ['santhi-gears', 'vignesh-gears'],
      required: true,
      unique: true,
    },
    businessName: { type: String, required: true, trim: true },
    heroBadge: { type: String, trim: true, default: '' },
    heroTitle: { type: String, required: true, trim: true },
    heroSubtitle: { type: String, required: true, trim: true },
    heroImage: { type: String, trim: true, default: '' },
    overviewTitle: { type: String, trim: true, default: '' },
    overviewDescription: { type: String, trim: true, default: '' },
    highlights: { type: [String], default: [] },
    productCategories: { type: [String], default: [] },
    products: { type: [gearProductSchema], default: [] },
    contactPhone: { type: String, trim: true, default: '' },
    contactEmail: { type: String, trim: true, lowercase: true, default: '' },
    contactAddress: { type: String, trim: true, default: '' },
    ctaText: { type: String, trim: true, default: 'Request a Quote' },
  },
  { timestamps: true }
);

export const GearBusinessPage = mongoose.model('GearBusinessPage', gearBusinessPageSchema);
