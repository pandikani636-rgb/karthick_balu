import { GearBusinessPage } from '../models/GearBusinessPage.js';

const BUSINESS_PAGES = {
  'santhi-gears': {
    businessKey: 'santhi-gears',
    businessName: 'Santhi Gears',
    heroBadge: 'SANTHI GEARS • INDUSTRIAL GEARBOXES',
    heroTitle: 'Santhi Gears Helical, Bevel & Worm Reduction Gearboxes',
    heroSubtitle: 'Precision gear drives engineered for reliable, high-torque industrial operation.',
    heroImage: '/bannerImages/santhiGears.jpg',
    overviewTitle: 'Precision gear drives for demanding plants',
    overviewDescription: 'Explore Santhi Gears industrial gearboxes, reducers, and replacement components for manufacturing and plant applications.',
    highlights: ['Helical and bevel gearboxes', 'Worm speed reducers', 'Industrial gearbox spares'],
    productCategories: ['Helical Gearboxes', 'Bevel Gearboxes', 'Worm Gearboxes', 'Gearbox Spares'],
    products: [],
    contactPhone: '+91 74184 23238',
    contactEmail: 'balumuniandassociates@gmail.com',
    contactAddress: 'Srivilliputtur, Tamil Nadu, India',
    ctaText: 'Request a Santhi Gears Quote',
  },
  'vignesh-gears': {
    businessKey: 'vignesh-gears',
    businessName: 'Vignesh Gears',
    heroBadge: 'VIGNESH GEARS • PRECISION INDUSTRIAL TRANSMISSION',
    heroTitle: 'Vignesh Gears Custom Spur, Helical & Bevel Gears',
    heroSubtitle: 'Precision gears and pinions made for reliable power transmission in demanding machinery.',
    heroImage: '/bannerImages/vignesh Gears.jpg',
    overviewTitle: 'Custom gears built around your application',
    overviewDescription: 'Explore Vignesh Gears spur, helical, bevel, and internal gears for industrial drives and replacement requirements.',
    highlights: ['Custom spur and helical gears', 'Bevel gears and pinions', 'Internal and planetary gears'],
    productCategories: ['Spur Gears', 'Helical Gears', 'Bevel Gears', 'Internal Gears'],
    products: [],
    contactPhone: '+91 74184 23238',
    contactEmail: 'balumuniandassociates@gmail.com',
    contactAddress: 'Srivilliputtur, Tamil Nadu, India',
    ctaText: 'Request a Vignesh Gears Quote',
  },
};

const editableFields = [
  'heroBadge',
  'heroTitle',
  'heroSubtitle',
  'heroImage',
  'overviewTitle',
  'overviewDescription',
  'highlights',
  'productCategories',
  'products',
  'contactPhone',
  'contactEmail',
  'contactAddress',
  'ctaText',
];

export const getGearBusinessPage = async (req, res, next) => {
  try {
    const defaults = BUSINESS_PAGES[req.params.businessKey];
    if (!defaults) {
      return res.status(404).json({ success: false, message: 'Business page not found' });
    }

    const savedPage = await GearBusinessPage.findOne({ businessKey: req.params.businessKey }).lean();
    res.json({
      success: true,
      data: { ...defaults, ...(savedPage || {}) },
    });
  } catch (error) {
    next(error);
  }
};

export const updateGearBusinessPage = async (req, res, next) => {
  try {
    const defaults = BUSINESS_PAGES[req.params.businessKey];
    if (!defaults) {
      return res.status(404).json({ success: false, message: 'Business page not found' });
    }

    const page = await GearBusinessPage.findOne({ businessKey: req.params.businessKey }) ||
      new GearBusinessPage(defaults);

    editableFields.forEach((field) => {
      if (req.body[field] !== undefined) page[field] = req.body[field];
    });
    await page.save();

    res.json({
      success: true,
      message: `${defaults.businessName} page saved successfully`,
      data: page,
    });
  } catch (error) {
    next(error);
  }
};
