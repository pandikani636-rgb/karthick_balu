import mongoose from 'mongoose';

const siteSettingSchema = new mongoose.Schema(
  {
    siteName: {
      type: String,
      default: 'Balumuni and Associates',
    },
    siteNameFirstPart: {
      type: String,
      default: 'Balumuni',
    },
    siteNameRemainingPart: {
      type: String,
      default: 'and Associates',
    },
    tagLine: {
      type: String,
      default: 'Industrial Power Transmission & Bearings Solutions Partner',
    },
    logo: {
      type: String,
      default: '/bm-logo.png',
    },
    favicon: {
      type: String,
      default: '/bm-logo.png',
    },
    contactEmail: {
      type: String,
      default: 'balumuniandassociates@gmail.com',
    },
    contactPhone: {
      type: String,
      default: '+91 74184 23238',
    },
    address: {
      type: String,
      default: '45B/16 Noorullah Mall, Oothumalai Paradesimadam Street, Srivilliputtur, Virudhunagar Dist, Tamilnadu - 626125',
    },
    googleMapsLocation: {
      type: String,
      default: '45B/16 Noorullah Mall, Oothumalai Paradesimadam Street, Srivilliputtur, Virudhunagar Dist, Tamilnadu - 626125',
    },
    googleMapsEmbedUrl: {
      type: String,
      default: '',
    },
    footerDescription: {
      type: String,
      default: 'Authorized industrial distributor for world-class mechanical transmission belts, bearings, taper pulleys, and industrial equipment.',
    },
    proprietorName: {
      type: String,
      default: 'Karthick Kumar K',
    },
    gstin: {
      type: String,
      default: '33HONPK5547G2ZK',
    },
    businessHours: {
      type: String,
      default: 'Mon - Sat: 9:00 AM - 7:00 PM',
    },
    currency: {
      type: String,
      default: 'INR',
    },
    currencySymbol: {
      type: String,
      default: '₹',
    },
    defaultTaxRate: {
      type: Number,
      default: 18,
    },
    existingUserDiscountPercentage: {
      type: Number,
      default: 48,
    },
    newUserDiscountPercentage: {
      type: Number,
      default: 40,
    },
    categoryDiscounts: {
      type: Map,
      of: Number,
      default: () => ({
        'Belts': 48,
        'Power Transmission Belts': 48,
        'Pulleys': 25,
        'Bush Pulleys & Taper Bushes': 25,
        'Bearings': 48,
        'Industrial Bearings': 48,
      }),
    },
    brandDiscounts: {
      type: Map,
      of: Number,
      default: () => ({
        'PIX': 48,
        'JK Fenner': 25,
        'Diamond': 48,
        'NBC': 48,
        'FAG': 48,
        'SKF': 10,
        'Timken': 48,
        'NTN': 48,
        'Siemens': 48,
        'Crompton': 48,
        'ABB': 48,
        'Bharat Bijlee': 48,
        'Shanthi Gears': 48,
        'Vignesh Gears': 48,
      }),
    },
    socialLinks: {
      facebook: { type: String, default: 'https://facebook.com' },
      twitter: { type: String, default: 'https://twitter.com' },
      linkedin: { type: String, default: 'https://linkedin.com' },
      instagram: { type: String, default: 'https://instagram.com' },
      youtube: { type: String, default: 'https://youtube.com' },
    },
    maintenanceMode: {
      type: Boolean,
      default: false,
    },
    metaDefaults: {
      title: { type: String, default: 'Balumuni and Associates | Industrial Power Transmission & Bearings' },
      description: {
        type: String,
        default: 'Authorised dealers and stockists of industrial belts, bearings, gears, and motors.',
      },
    },
    aboutUsSection: {
      title: { type: String, default: 'Balumuni and Associates - Quality Power Transmission & Bearings' },
      description: {
        type: String,
        default: 'Supplying leading industrial brands like PIX, JK Fenner, SKF, FAG, Timken, NTN, Shanthi Gears, Siemens, ABB, Bharat Bijlee with reliable stock and technical support.',
      },
      yearsOfExperience: { type: Number, default: 12 },
      clientsServed: { type: Number, default: 25000 },
      satisfactionRate: { type: Number, default: 99 },
    },
    showScrapPriceCard: {
      type: Boolean,
      default: true,
    },
    footerConfigInitialized: {
      type: Boolean,
      default: false,
    },
    footerTagLine: {
      type: String,
      default: 'Industrial Power Transmission & Bearings',
    },
    proprietorSubtitle: {
      type: String,
      default: '(சப்பாணிமுத்து துணை)',
    },
    footerContactItems: {
      type: [
        {
          label: { type: String, required: true },
          value: { type: String, required: true },
          type: { type: String, default: 'custom' }, // 'address' | 'email' | 'gst' | 'phone' | 'custom'
        },
      ],
      default: () => [
        {
          label: 'Address:',
          value: '45B/16 Noorullah Mall, Oothumalai Paradesimadam Street, Srivilliputtur, Virudhunagar Dist, Tamilnadu - 626125',
          type: 'address',
        },
        {
          label: 'Mail ID:',
          value: 'balumuniandassociates@gmail.com',
          type: 'email',
        },
        {
          label: 'GST Number:',
          value: '33HONPK5547G2ZK',
          type: 'gst',
        },
        {
          label: 'Phone Number:',
          value: '+91 74184 23238',
          type: 'phone',
        },
      ],
    },
    footerShowcaseTitle: {
      type: String,
      default: 'Official Visiting Card:',
    },
    footerImages: {
      type: [
        {
          title: { type: String, default: '' },
          url: { type: String, required: true },
          alt: { type: String, default: '' },
        },
      ],
      default: () => [
        {
          title: 'Official Visiting Card',
          url: '/balumuni-visiting-card.png',
          alt: 'Balumuni and Associates Corporate Visiting Card Front',
        },
        {
          title: 'Industrial Equipments & Services',
          url: '/industrial-equipments-services.png',
          alt: 'Industrial Equipments, Logistics & Insurance Services',
        },
      ],
    },
    footerQuickLinksTitle: {
      type: String,
      default: 'Quick Links',
    },
    footerQuickLinks: {
      type: [
        {
          label: { type: String, required: true },
          url: { type: String, required: true },
          isHighlighted: { type: Boolean, default: false },
          iconType: { type: String, default: 'default' }, // 'default' | 'travel' | 'insurance'
        },
      ],
      default: () => [
        { label: 'Home Portal', url: '/', isHighlighted: false, iconType: 'default' },
        { label: 'Explore Products', url: '/services', isHighlighted: false, iconType: 'default' },
        { label: 'Travel Desk (Train/Flight)', url: '/ticket-booking', isHighlighted: true, iconType: 'travel' },
        { label: 'Labour Insurance', url: '/labour-insurance', isHighlighted: true, iconType: 'insurance' },
        { label: 'MRP Price List & Discounts', url: '/mrp-pricing', isHighlighted: true, iconType: 'default' },
        { label: 'Request RFQ', url: '/rfq', isHighlighted: true, iconType: 'default' },
        { label: 'About Our Mission', url: '/about', isHighlighted: false, iconType: 'default' },
        { label: 'Contact & Support', url: '/contact', isHighlighted: false, iconType: 'default' },
      ],
    },
    footerShowCategories: {
      type: Boolean,
      default: true,
    },
    footerCategoriesTitle: {
      type: String,
      default: 'Categories',
    },
    footerExtraSections: {
      type: [
        {
          title: { type: String, required: true },
          items: [
            {
              label: { type: String, required: true },
              url: { type: String, default: '' },
            },
          ],
        },
      ],
      default: () => [],
    },
    footerShowMap: {
      type: Boolean,
      default: true,
    },
    footerMapTitle: {
      type: String,
      default: 'Our Location (Google Maps)',
    },
    footerLocationNote: {
      type: String,
      default: 'Located at Noorullah Mall, Srivilliputtur. Visitors and industrial client consultations welcome during working hours.',
    },
    footerCopyrightText: {
      type: String,
      default: '',
    },
    footerDesignerName: {
      type: String,
      default: 'Anjana Infotech',
    },
    footerDesignerUrl: {
      type: String,
      default: 'https://anjanainfotech.in/',
    },
    footerDesignerLocation: {
      type: String,
      default: ', Rajapalayam',
    },
    footerCertificationText: {
      type: String,
      default: 'ISO 9001:2015 Certified Solutions Provider',
    },
    footerTermsLabel: {
      type: String,
      default: 'Terms & Policies',
    },
    footerTermsUrl: {
      type: String,
      default: '/about',
    },
  },
  {
    timestamps: true,
  }
);

export const SiteSetting = mongoose.model('SiteSetting', siteSettingSchema);
