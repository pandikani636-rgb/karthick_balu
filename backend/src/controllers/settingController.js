import { SiteSetting } from '../models/SiteSetting.js';

const VISITING_CARD_ADDRESS =
  '45B/16 Noorullah Mall, Oothumalai Paradesimadam Street, Srivilliputtur, Virudhunagar Dist, Tamilnadu - 626125';

const OLD_PLACEHOLDER_ADDRESSES = [
  'Industrial Estate, Near Delhivery Logistics Hub, India',
  'Near Madurai Logistics Hub, Tamil Nadu, India',
];

const DEFAULT_FOOTER_QUICK_LINKS = [
  { label: 'Home Portal', url: '/', isHighlighted: false, iconType: 'default' },
  { label: 'Explore Products', url: '/services', isHighlighted: false, iconType: 'default' },
  { label: 'Travel Desk (Train/Flight)', url: '/ticket-booking', isHighlighted: true, iconType: 'travel' },
  { label: 'Labour Insurance', url: '/labour-insurance', isHighlighted: true, iconType: 'insurance' },
  { label: 'MRP Price List & Discounts', url: '/mrp-pricing', isHighlighted: true, iconType: 'default' },
  { label: 'Request RFQ', url: '/rfq', isHighlighted: true, iconType: 'default' },
  { label: 'About Our Mission', url: '/about', isHighlighted: false, iconType: 'default' },
  { label: 'Contact & Support', url: '/contact', isHighlighted: false, iconType: 'default' },
];

const DEFAULT_FOOTER_IMAGES = [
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
];

export const getSettings = async (req, res, next) => {
  try {
    let settings = await SiteSetting.findOne();
    if (!settings) {
      settings = await SiteSetting.create({
        siteName: 'Balumuni and Associates',
        siteNameFirstPart: 'Balumuni',
        siteNameRemainingPart: 'and Associates',
        logo: '/bm-logo.png',
        contactEmail: 'balumuniandassociates@gmail.com',
        contactPhone: '+91 74184 23238',
        address: VISITING_CARD_ADDRESS,
        googleMapsLocation: VISITING_CARD_ADDRESS,
        footerDescription: 'Authorized industrial distributor for world-class mechanical transmission belts, bearings, taper pulleys, and industrial equipment.',
        proprietorName: 'Karthick Kumar K',
        gstin: '33HONPK5547G2ZK',
        showScrapPriceCard: true,
        footerConfigInitialized: true,
      });
    } else {
      // Ensure default values for new fields if not already set
      let needsSave = false;
      if (!settings.contactPhone || settings.contactPhone.includes('98426')) {
        settings.contactPhone = '+91 74184 23238';
        needsSave = true;
      }
      if (!settings.siteNameFirstPart) {
        settings.siteNameFirstPart = 'Balumuni';
        needsSave = true;
      }
      if (!settings.siteNameRemainingPart) {
        settings.siteNameRemainingPart = 'and Associates';
        needsSave = true;
      }
      if (!settings.address || OLD_PLACEHOLDER_ADDRESSES.includes(settings.address.trim())) {
        settings.address = VISITING_CARD_ADDRESS;
        needsSave = true;
      }
      if (!settings.googleMapsLocation || OLD_PLACEHOLDER_ADDRESSES.includes(settings.googleMapsLocation.trim())) {
        settings.googleMapsLocation = settings.address || VISITING_CARD_ADDRESS;
        needsSave = true;
      }
      if (!settings.footerDescription) {
        settings.footerDescription = 'Authorized industrial distributor for world-class mechanical transmission belts, bearings, taper pulleys, and industrial equipment.';
        needsSave = true;
      }
      if (!settings.proprietorName) {
        settings.proprietorName = 'Karthick Kumar K';
        needsSave = true;
      }
      if (!settings.gstin) {
        settings.gstin = '33HONPK5547G2ZK';
        needsSave = true;
      }
      if (settings.showScrapPriceCard === undefined || settings.showScrapPriceCard === null) {
        settings.showScrapPriceCard = true;
        needsSave = true;
      }
      if (!settings.footerConfigInitialized) {
        settings.footerContactItems = [
          {
            label: 'Address:',
            value: settings.address || VISITING_CARD_ADDRESS,
            type: 'address',
          },
          {
            label: 'Mail ID:',
            value: settings.contactEmail || 'balumuniandassociates@gmail.com',
            type: 'email',
          },
          {
            label: 'GST Number:',
            value: settings.gstin || '33HONPK5547G2ZK',
            type: 'gst',
          },
          {
            label: 'Phone Number:',
            value: settings.contactPhone || '+91 74184 23238',
            type: 'phone',
          },
        ];
        settings.footerImages = DEFAULT_FOOTER_IMAGES;
        settings.footerQuickLinks = DEFAULT_FOOTER_QUICK_LINKS;
        settings.footerConfigInitialized = true;
        needsSave = true;
      } else {
        // Ensure any legacy visiting-card-back svg or placeholder address inside footer items is updated
        if (Array.isArray(settings.footerImages)) {
          let imgsChanged = false;
          settings.footerImages = settings.footerImages.map((img) => {
            if (img.url === '/balumuni-visiting-card-back.svg') {
              imgsChanged = true;
              return {
                title: img.title || 'Industrial Equipments & Services',
                url: '/industrial-equipments-services.png',
                alt: 'Industrial Equipments, Logistics & Insurance Services',
              };
            }
            return img;
          });
          if (imgsChanged) needsSave = true;
        }
        if (Array.isArray(settings.footerContactItems)) {
          let contactsChanged = false;
          settings.footerContactItems = settings.footerContactItems.map((item) => {
            if (item.value && OLD_PLACEHOLDER_ADDRESSES.includes(item.value.trim())) {
              contactsChanged = true;
              return { ...item.toObject(), value: VISITING_CARD_ADDRESS };
            }
            return item;
          });
          if (contactsChanged) needsSave = true;
        }
      }
      if (settings.defaultTaxRate === undefined || settings.defaultTaxRate === null) {
        settings.defaultTaxRate = 18;
        needsSave = true;
      }
      if (settings.existingUserDiscountPercentage === undefined || settings.existingUserDiscountPercentage === null) {
        settings.existingUserDiscountPercentage = 48;
        needsSave = true;
      }
      if (settings.newUserDiscountPercentage === undefined || settings.newUserDiscountPercentage === null) {
        settings.newUserDiscountPercentage = 40;
        needsSave = true;
      }
      if (!settings.categoryDiscounts || (settings.categoryDiscounts instanceof Map ? settings.categoryDiscounts.size === 0 : Object.keys(settings.categoryDiscounts).length === 0)) {
        settings.categoryDiscounts = {
          'Belts': 48,
          'Power Transmission Belts': 48,
          'Pulleys': 25,
          'Bush Pulleys & Taper Bushes': 25,
          'Bearings': 48,
          'Industrial Bearings': 48,
        };
        needsSave = true;
      }
      if (!settings.brandDiscounts || (settings.brandDiscounts instanceof Map ? settings.brandDiscounts.size === 0 : Object.keys(settings.brandDiscounts).length === 0)) {
        settings.brandDiscounts = {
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
        };
        needsSave = true;
      }
      if (needsSave) {
        await settings.save();
      }
    }
    res.json({
      success: true,
      data: settings,
    });
  } catch (error) {
    next(error);
  }
};

export const updateSettings = async (req, res, next) => {
  try {
    let settings = await SiteSetting.findOne();
    const payload = { ...req.body, footerConfigInitialized: true };
    if (!settings) {
      settings = new SiteSetting(payload);
    } else {
      Object.assign(settings, payload);
    }
    await settings.save();

    res.json({
      success: true,
      message: 'Settings updated successfully',
      data: settings,
    });
  } catch (error) {
    next(error);
  }
};
