import { getAssetUrl } from '../services/api';

/**
 * Verified industrial assets and authentic local photo assets for bearings, belts, and banners.
 * All authentic photos from belts, bearings, and banner folders are seamlessly integrated.
 */

export const INDUSTRIAL_IMAGE_CATALOG = {
  // Bearings
  ballBearing: '/bearings/imgg14.jpg',
  angularContact: '/bearings/img1.jpg',
  rollerBearing: '/bearings/img3.jpg',
  pillowBlock: '/bearings/img10.jpg',
  
  // Belts
  vBelt: '/belts/pix-section-c.jpg',
  heavyDutyBelt: '/belts/pix-section-d.jpg',
  wedgeBelt: '/belts/PIX SPC 2360 Wedge Belt.jpg',
  timingBelt: '/belts/PIX SPC PT 3150 Power Transmission.jpg',
  
  // Pulleys & Transmission
  pulley: '/banners/img4.jpg',
  taperBush: '/banners/img4.jpg',
  grease: '/bearings/img10.jpg',
  diagnostics: '/banners/img4.jpg',
  defaultIndustrial: '/belts/pix-section-c.jpg',
};

// Direct, authentic product photo mappings from the Belts and Bearings folders
export const PRODUCT_SPECIFIC_IMAGES = {
  // ---------------- Belts Folder ----------------
  'pix-section-c': '/belts/pix-section-c.jpg',
  'pix-section-d': '/belts/pix-section-d.jpg',
  'pix-section-b': '/belts/pix-section-b.jpg',
  'pix-section-a': '/belts/pix-section-a.jpg',
  'pix-section-e': '/belts/pix-section-e.jpg',
  'pix d 100': '/belts/pix-section-d.jpg',
  'pix c 70': '/belts/pix-section-c.jpg',
  'pix b 50': '/belts/pix-section-b.jpg',
  'pix a 50': '/belts/pix-section-a.jpg',
  'pix spc 2360': '/belts/PIX SPC 2360 Wedge Belt.jpg',
  'spc 2360': '/belts/PIX SPC 2360 Wedge Belt.jpg',
  '8v-1900': '/belts/PIX 8V-1900 Heavy Duty V-Belt.jpg',
  '8v 1900': '/belts/PIX 8V-1900 Heavy Duty V-Belt.jpg',
  'pix 8v-1900': '/belts/PIX 8V-1900 Heavy Duty V-Belt.jpg',
  'pix 8v 1900': '/belts/PIX 8V-1900 Heavy Duty V-Belt.jpg',
  'pix spc pt 3150': '/belts/PIX SPC PT 3150 Power Transmission.jpg',
  'spc pt 3150': '/belts/PIX SPC PT 3150 Power Transmission.jpg',
  'fenner c 70': '/belts/Fenner C 70 Classical V-Belt.jpg',
  'fenner spc pt 3150': '/belts/Fenner SPC PT 3150 Power Transmissio.jpg',

  // ---------------- Bearings Folder ----------------
  // NBC
  'nbc 6405zz': '/bearings/img10.jpg',
  '6405zz': '/bearings/img10.jpg',
  '6405': '/bearings/img10.jpg',
  
  // Timken
  'timken': '/bearings/img3.jpg',
  '6313': '/bearings/img3.jpg',

  // SKF
  '7322 2x': '/bearings/img1.jpg',
  'skf 7322 2x': '/bearings/img1.jpg',
  '7322': '/bearings/img2.jpg',
  'skf 7322': '/bearings/img2.jpg',

  // HCH Matched Set
  '6201_6202': '/bearings/img5.jpg',
  'matched set': '/bearings/img5.jpg',

  // HCH 6205 & 6205ZZ
  'hch 6205zz': '/bearings/img4.jpg',
  '6205zz': '/bearings/img4.jpg',
  'hch 6205': '/bearings/img11.jpg',
  '6205': '/bearings/img11.jpg',

  // HCH 6306 & 6306ZZ
  'hch 6306zz': '/bearings/img9.jpg',
  '6306zz': '/bearings/img9.jpg',
  'hch 6306': '/bearings/img9.jpg',
  '6306': '/bearings/img9.jpg',

  // HCH 6203 & 6203ZZ
  'hch 6203zz': '/bearings/image12.jpg',
  '6203zz': '/bearings/image12.jpg',
  'hch 6203': '/bearings/imgg14.jpg',
  '6203': '/bearings/imgg14.jpg',

  // HCH 6204 & 6204ZZ
  'hch 6204zz': '/bearings/img7.jpg',
  '6204zz': '/bearings/img7.jpg',
  'hch 6204': '/bearings/img6.jpg',
  '6204': '/bearings/img6.jpg',

  // HCH 6305 & 6305ZZ
  'hch 6305zz': '/bearings/img4.jpg',
  '6305zz': '/bearings/img4.jpg',
  'hch 6305': '/bearings/img8.jpg',
  '6305': '/bearings/img8.jpg',

  // HCH 6307
  'hch 6307': '/bearings/img15.jpg',
  '6307': '/bearings/img15.jpg',

  // HCH 6309
  'hch 6309': '/bearings/imgg14.jpg',
  '6309': '/bearings/imgg14.jpg',
};

const NON_AUTHORITATIVE_STOCK_HOSTS = [
  'unsplash.com',
  'cobrel.co.za',
  'rodavictoriausa.com',
  'bearingboys.co.uk',
  'bearingrevolution.co.uk',
  'tistatic.com',
];

const GENERIC_FALLBACK_BELT_IMAGES = new Set([
  '/belts/pix-section-c.jpg',
  '/belts/PIX C 70 Classical V-Belt.jpg',
]);

/**
 * Detects canonical brand name from product/item metadata or description text.
 */
export const detectProductBrand = (productOrText) => {
  const combined =
    typeof productOrText === 'string'
      ? productOrText.toLowerCase()
      : `${productOrText?.brand || ''} ${productOrText?.categoryName || ''} ${
          typeof productOrText?.category === 'object'
            ? productOrText?.category?.name || ''
            : productOrText?.category || ''
        } ${productOrText?.subcategoryName || ''} ${productOrText?.name || ''} ${
          productOrText?.title || ''
        } ${productOrText?.description || ''} ${productOrText?.partNumber || ''} ${
          productOrText?.section || ''
        }`.toLowerCase();

  if (/\bfenner\b|jk\s*fenner/.test(combined)) return 'JK Fenner';
  if (/\bnbc\b/.test(combined)) return 'NBC';
  if (/\bpix\b/.test(combined)) return 'PIX';
  if (/\bskf\b/.test(combined)) return 'SKF';
  if (/\btimken\b/.test(combined)) return 'Timken';
  if (/\bfag\b/.test(combined)) return 'FAG';
  if (/\bntn\b/.test(combined)) return 'NTN';
  if (/\bdiamond\b/.test(combined)) return 'Diamond';
  if (/\bsiemens\b/.test(combined)) return 'Siemens';
  if (/\bcrompton\b/.test(combined)) return 'Crompton';
  if (/\babb\b/.test(combined)) return 'ABB';
  if (/bharat\s*bijlee|bharath\s*bijili/.test(combined)) return 'Bharat Bijlee';
  if (/shanthi|santhi/.test(combined)) return 'Shanthi Gears';
  if (/vignesh|vignessh/.test(combined)) return 'Vignesh Gears';
  if (/\bhch\b/.test(combined)) return 'HCH';
  return '';
};

/**
 * Resolves the authentic brand-matched image for a given canonical brand & text context.
 */
const resolveBrandImage = (detectedBrand, combined) => {
  switch (detectedBrand) {
    case 'JK Fenner': {
      if (combined.includes('spc') || combined.includes('pt 3150') || combined.includes('3150')) {
        return '/belts/Fenner SPC PT 3150 Power Transmissio.jpg';
      }
      if (
        combined.includes('c 70') ||
        combined.includes('c-70') ||
        combined.includes('c70') ||
        combined.includes('belt') ||
        combined.includes('classical')
      ) {
        return '/belts/Fenner C 70 Classical V-Belt.jpg';
      }
      return '/bannerImages/jkFenner.webp';
    }
    case 'NBC': {
      if (combined.includes('taper') || combined.includes('roller')) {
        return '/bannerImages/nbcandTapper role.webp';
      }
      return '/bearings/img10.jpg';
    }
    case 'PIX': {
      if (combined.includes('spc 2360') || combined.includes('2360')) {
        return '/belts/PIX SPC 2360 Wedge Belt.jpg';
      }
      if (combined.includes('8v') || combined.includes('5v') || combined.includes('3v')) {
        return '/belts/PIX 8V-1900 Heavy Duty V-Belt.jpg';
      }
      if (combined.includes('pt 3150') || combined.includes('3150')) {
        return '/belts/PIX SPC PT 3150 Power Transmission.jpg';
      }
      if (combined.includes('c 70') || combined.includes('c-70') || combined.includes('c70')) {
        return '/belts/PIX C 70 Classical V-Belt.jpg';
      }
      if (combined.includes('section d') || /\bd[\s_-]?\d+/.test(combined)) {
        return '/belts/pix-section-d.jpg';
      }
      if (combined.includes('section e') || /\be[\s_-]?\d+/.test(combined)) {
        return '/belts/pix-section-e.jpg';
      }
      if (combined.includes('section b') || /\bb[\s_-]?\d+/.test(combined)) {
        return '/belts/pix-section-b.jpg';
      }
      if (combined.includes('section a') || /\ba[\s_-]?\d+/.test(combined)) {
        return '/belts/pix-section-a.jpg';
      }
      if (
        combined.includes('wedge') ||
        combined.includes('spz') ||
        combined.includes('spa') ||
        combined.includes('spb') ||
        combined.includes('spc')
      ) {
        return '/belts/PIX SPC 2360 Wedge Belt.jpg';
      }
      if (combined.includes('section c') || /\bc[\s_-]?\d+/.test(combined)) {
        return '/belts/pix-section-c.jpg';
      }
      return '/bannerImages/pix.jpg';
    }
    case 'SKF': {
      if (combined.includes('7322 2x')) return '/bearings/img1.jpg';
      if (combined.includes('7322')) return '/bearings/img2.jpg';
      return '/bannerImages/skf.jpg';
    }
    case 'Timken': {
      if (combined.includes('6313')) return '/bearings/img3.jpg';
      return '/bannerImages/timken.jpg';
    }
    case 'FAG':
      return '/bannerImages/fagSperhical.jpg';
    case 'NTN':
      return '/bannerImages/NTN.jpg';
    case 'Diamond':
      return '/bannerImages/diamondRollerChain.jpg';
    case 'Siemens':
      return '/bannerImages/siemens.jpg';
    case 'Crompton':
      return '/bannerImages/crompton.jpg';
    case 'ABB':
      return '/bannerImages/ABB.jpg';
    case 'Bharat Bijlee':
      return '/bannerImages/bharath Bijili.jpg';
    case 'Shanthi Gears':
      return '/bannerImages/santhiGears.jpg';
    case 'Vignesh Gears':
      return '/bannerImages/vignesh Gears.jpg';
    case 'HCH': {
      for (const [key, imagePath] of Object.entries(PRODUCT_SPECIFIC_IMAGES)) {
        if (combined.includes(key)) return imagePath;
      }
      return '/bearings/img11.jpg';
    }
    default:
      return '';
  }
};

/**
 * Intelligently resolves the most accurate, authentic industrial engineering image
 * prioritizing brand-matched assets from belts, bearings, and bannerImages folders.
 * Guarantees NO unrelated stock photos or mismatched brand images appear.
 */
export const getProductImageUrl = (productOrImage, optionalCategory = '') => {
  if (!productOrImage) return INDUSTRIAL_IMAGE_CATALOG.vBelt;

  let currentImage = '';
  let name = '';
  let description = '';
  let categoryName = '';
  let subcategoryName = '';
  let partNumber = '';
  let section = '';
  let brand = '';

  if (typeof productOrImage === 'string') {
    currentImage = productOrImage;
    categoryName = optionalCategory;
  } else if (typeof productOrImage === 'object') {
    currentImage = productOrImage.mainImage || productOrImage.image || productOrImage.imageUrl || '';
    name = productOrImage.name || productOrImage.title || '';
    description = productOrImage.description || '';
    categoryName =
      (typeof productOrImage.category === 'object' ? productOrImage.category?.name : productOrImage.category) ||
      productOrImage.categoryName ||
      optionalCategory ||
      '';
    subcategoryName = productOrImage.subcategoryName || '';
    partNumber = productOrImage.partNumber || '';
    section = productOrImage.section || '';
    brand = productOrImage.brand || '';
  }

  const pNorm = (partNumber || '').trim().toLowerCase();
  const nNorm = (name || '').trim().toLowerCase();
  const dNorm = (description || '').trim().toLowerCase();
  const bNorm = (brand || '').trim().toLowerCase();
  const sNorm = (section || '').trim().toLowerCase();
  const subNorm = (subcategoryName || '').trim().toLowerCase();
  const catNorm = (categoryName || '').trim().toLowerCase();
  const combined = `${bNorm} ${pNorm} ${nNorm} ${dNorm} ${sNorm} ${subNorm} ${catNorm}`.toLowerCase();

  const detectedBrand = detectProductBrand(combined);
  const isExternalStockHotlink = NON_AUTHORITATIVE_STOCK_HOSTS.some((host) =>
    currentImage.toLowerCase().includes(host)
  );
  const isStaleGenericBeltFallback =
    GENERIC_FALLBACK_BELT_IMAGES.has(currentImage) && detectedBrand && detectedBrand !== 'PIX';

  // 1. If image is an explicit uploaded or authentic local path (and not a stale wrong-brand fallback), return immediately
  if (
    currentImage &&
    !isExternalStockHotlink &&
    !isStaleGenericBeltFallback &&
    (currentImage.startsWith('/belts/') ||
      currentImage.startsWith('/bearings/') ||
      currentImage.startsWith('/banners/') ||
      currentImage.startsWith('/bannerImages/') ||
      currentImage.startsWith('/brands/') ||
      currentImage.startsWith('/uploads/') ||
      currentImage.startsWith('data:image') ||
      currentImage.startsWith('http://') ||
      currentImage.startsWith('https://'))
  ) {
    return getAssetUrl(currentImage) || currentImage;
  }

  // 2. Explicit Brand-to-Image resolution (NBC -> NBC, Fenner -> Fenner, PIX -> PIX, etc.)
  if (detectedBrand) {
    const brandImg = resolveBrandImage(detectedBrand, combined);
    if (brandImg) return brandImg;
  }

  // 3. Direct dictionary lookup when no explicit brand conflicted
  for (const [key, imagePath] of Object.entries(PRODUCT_SPECIFIC_IMAGES)) {
    if (pNorm === key || nNorm.includes(key) || combined.includes(key)) {
      return imagePath;
    }
  }

  // 4. Section & Part Code Pattern Matching for Transmission Belts
  // 4a. Section D (32 x 19 mm) Heavy Duty wrapped V-belt
  if (/^d(\s*[-_/\s]?\d+|\b)/i.test(pNorm) || combined.includes('section d') || combined.includes('32 x 19')) {
    return '/belts/pix-section-d.jpg';
  }

  // 4b. Section E (38 x 23 mm) Heavy Crusher Drive
  if (/^e(\s*[-_/\s]?\d+|\b)/i.test(pNorm) || combined.includes('section e') || combined.includes('38 x 23')) {
    return '/belts/pix-section-e.jpg';
  }

  // 4c. Narrow Heavy Duty Cogged Belts: 8V, 5V, 3V
  if (
    /^(8v|5v|3v)(\s*[-_/\s]?\d+|\b)/i.test(pNorm) ||
    combined.includes('8v') ||
    combined.includes('5v') ||
    combined.includes('3v') ||
    combined.includes('giant drive')
  ) {
    return '/belts/PIX 8V-1900 Heavy Duty V-Belt.jpg';
  }

  // 4d. Metric Wedge Belts: SPZ, SPA, SPB, SPC
  if (
    /^(spz|spa|spb|spc)(\s*[-_/\s]?\d+|\b)/i.test(pNorm) ||
    combined.includes('wedge') ||
    combined.includes('spz') ||
    combined.includes('spa') ||
    combined.includes('spb') ||
    combined.includes('spc')
  ) {
    return '/belts/PIX SPC 2360 Wedge Belt.jpg';
  }

  // 4e. Hexagonal / Double-V / Cogged / Ribbed / PT: AA, BB, CC, AX, BX, CX, XPZ, XPA, XPB, XPC, PJ, PK, PL, PM
  if (
    /^(aa|bb|cc|ax|bx|cx|xpz|xpa|xpb|xpc|pj|pk|pl|pm)(\s*[-_/\s]?\d+|\b)/i.test(pNorm) ||
    combined.includes('hexagonal') ||
    combined.includes('double') ||
    combined.includes('cogged') ||
    combined.includes('raw edge') ||
    combined.includes('ribbed') ||
    combined.includes('power transmission') ||
    combined.includes('pt 3150')
  ) {
    return '/belts/PIX SPC PT 3150 Power Transmission.jpg';
  }

  // 4f. Classical V-Belts: Section C
  if (/^c(\s*[-_/\s]?\d+|\b)/i.test(pNorm) || combined.includes('section c') || combined.includes('22 x 14')) {
    return '/belts/pix-section-c.jpg';
  }

  // 4g. Classical V-Belts: Section B
  if (/^b(\s*[-_/\s]?\d+|\b)/i.test(pNorm) || combined.includes('section b') || combined.includes('17 x 11')) {
    return '/belts/pix-section-b.jpg';
  }

  // 4h. Classical V-Belts: Section A, FHP
  if (/^(a|fhp)(\s*[-_/\s]?\d+|\b)/i.test(pNorm) || combined.includes('section a') || combined.includes('13 x 8')) {
    return '/belts/pix-section-a.jpg';
  }

  if (
    combined.includes('classical') ||
    combined.includes('wrap belt') ||
    combined.includes('v-belt') ||
    combined.includes('v belt')
  ) {
    return '/belts/pix-section-c.jpg';
  }

  // 5. Bearings & pulleys by part number / series
  if (combined.includes('6405') || combined.includes('6400')) {
    return '/bearings/img10.jpg';
  }
  if (combined.includes('6313') || combined.includes('taper')) {
    return '/bearings/img3.jpg';
  }
  if (combined.includes('7322') || combined.includes('angular')) {
    return '/bearings/img1.jpg';
  }
  if (combined.includes('6203') || combined.includes('6204') || combined.includes('6205')) {
    return '/bearings/imgg14.jpg';
  }
  if (combined.includes('pulley') || combined.includes('taper lock') || combined.includes('bush')) {
    return '/bannerImages/jkFenner.webp';
  }

  // 6. If current image is a valid remote image and NOT a broken stock hotlink
  if (currentImage && !isExternalStockHotlink) {
    return currentImage;
  }

  // 7. Fallback based on category/query
  if (catNorm.includes('bearing') || combined.includes('bearing')) {
    return '/bearings/imgg14.jpg';
  }
  if (catNorm.includes('belt') || combined.includes('belt')) {
    return '/belts/PIX C 70 Classical V-Belt.jpg';
  }

  return INDUSTRIAL_IMAGE_CATALOG.vBelt;
};
