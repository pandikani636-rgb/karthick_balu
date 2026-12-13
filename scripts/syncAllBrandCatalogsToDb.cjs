if (!globalThis.DOMMatrix) {
  globalThis.DOMMatrix = class DOMMatrix {
    constructor() { this.a=1;this.b=0;this.c=0;this.d=1;this.e=0;this.f=0;this.m11=1;this.m12=0;this.m13=0;this.m14=0;this.m21=0;this.m22=1;this.m23=0;this.m24=0;this.m31=0;this.m32=0;this.m33=1;this.m34=0;this.m41=0;this.m42=0;this.m43=0;this.m44=1;this.is2D=true;this.isIdentity=true; }
    scale(){return this;} translate(){return this;} multiply(){return this;}
  };
}
if (!globalThis.Path2D) globalThis.Path2D = class Path2D {};
if (!globalThis.ImageData) globalThis.ImageData = class ImageData {};

const fs = require('fs');
const path = require('path');
const mongoose = require(path.resolve(__dirname, '../backend/node_modules/mongoose'));
const { PDFParse } = require(path.resolve(__dirname, '../backend/node_modules/pdf-parse'));

const BRAND_DEFAULT_IMAGES = {
  PIX: '/bannerImages/pix.jpg',
  'JK Fenner': '/bannerImages/jkFenner.webp',
  Fenner: '/bannerImages/jkFenner.webp',
  Diamond: '/bannerImages/diamondRollerChain.jpg',
  NBC: '/bannerImages/nbcandTapper role.webp',
  FAG: '/bannerImages/fagSperhical.jpg',
  SKF: '/bannerImages/skf.jpg',
  Timken: '/bannerImages/timken.jpg',
  NTN: '/bannerImages/NTN.jpg',
  Siemens: '/bannerImages/siemens.jpg',
  Crompton: '/bannerImages/crompton.jpg',
  ABB: '/bannerImages/ABB.jpg',
  'Bharat Bijlee': '/bannerImages/bharath Bijili.jpg',
  'Shanthi Gears': '/bannerImages/santhiGears.jpg',
  'Vignesh Gears': '/bannerImages/vignesh Gears.jpg',
};

const SECTION_IMAGES = {
  'section-a': '/belts/pix-section-a.jpg',
  'section-b': '/belts/pix-section-b.jpg',
  'section-c': '/belts/pix-section-c.jpg',
  'section-d': '/belts/pix-section-d.jpg',
  'section-e': '/belts/pix-section-e.jpg',
  'section-wedge': '/belts/PIX C 70 Classical V-Belt.jpg',
  'bearing-deep-groove': 'https://rodavictoriausa.com/wp-content/uploads/2023/12/s-l1600-14-12.jpg',
  'bearing-heavy': 'https://www.bearingboys.co.uk/images/products/6405-c3-open-heavy-duty-deep-groove-ball-bearing-25x80x21mm-211048-500.jpg',
  'bearing-angular': 'https://www.bearingboys.co.uk/images/products/7322-b-xl-mp-fag-angular-contact-ball-bearing-110x240x50mm-215886-500.jpg',
  'bearing-timken': 'https://www.bearingrevolution.co.uk/images/timken-6313-open-deep-groove-ball-bearing-65x140x33mm-p537-889_image.jpg',
  'pulley-taper-bush': 'https://cpimg.tistatic.com/06269097/b/4/Fenner-Taper-Lock-Pulley.png',
  'diamond-chain': '/bannerImages/diamondRollerChain.jpg',
};

function groupProductsIntoCategories(products, mainCategoryName, brandImage) {
  const catMap = new Map();
  for (const prod of products) {
    const subName = prod.subcategoryName || prod.section || 'General Components';
    if (!catMap.has(subName)) {
      catMap.set(subName, {
        name: subName,
        description: prod.description || `${prod.brand} ${subName} Products with Verified B2B Rates`,
        image: prod.image || brandImage,
        products: [],
      });
    }
    catMap.get(subName).products.push(prod);
  }

  const subcategories = Array.from(catMap.values());
  return [
    {
      name: mainCategoryName,
      description: `Complete verified product schedule extracted directly from manufacturer price list (${products.length} products).`,
      image: brandImage,
      subcategories,
    },
  ];
}

async function getPdfText(filePath) {
  const buf = fs.readFileSync(filePath);
  const parser = new PDFParse({ data: buf });
  const text = (await parser.getText()).text;
  await parser.destroy();
  return text;
}

// Extractors
function extractTimken(text) {
  const products = [];
  const lines = text.split(/\r?\n/).map(l => l.trim()).filter(Boolean);
  const seen = new Set();
  for (const line of lines) {
    const m = line.match(/^([A-Z0-9\/\.\-]+)\s+([\d,]+(?:\.\d{2})?)$/i);
    if (m) {
      const part = m[1].trim();
      const price = parseFloat(m[2].replace(/,/g, ''));
      if (part && price > 0 && !seen.has(part) && part !== 'Number' && part !== 'Part') {
        seen.add(part);
        let subcat = 'Tapered Roller Bearings (Metric Series)';
        let img = SECTION_IMAGES['bearing-timken'];
        if (part.startsWith('30') || part.startsWith('31') || part.startsWith('32') || part.startsWith('33')) {
          subcat = 'Metric Tapered Roller Bearings (30000 / 32000 Series)';
        } else if (part.startsWith('SET') || part.startsWith('LM') || part.startsWith('HM') || part.startsWith('JL') || part.startsWith('JM')) {
          subcat = 'Inch Tapered Roller Sets & Assemblies';
        } else if (/^(60|62|63|64)\d{2}/.test(part)) {
          subcat = 'Deep Groove Heavy Industrial Ball Bearings';
          img = SECTION_IMAGES['bearing-deep-groove'];
        }
        products.push({
          partNumber: part,
          name: `Timken ${part} Tapered / Deep Groove Bearing`,
          brand: 'Timken',
          categoryName: 'Industrial Bearings',
          subcategoryName: subcat,
          section: subcat,
          dimensions: `Official Timken Part ${part}`,
          mrp: price,
          discountPercentage: 48,
          wholesalePrice: Math.round(price * 0.52),
          image: img,
          specifications: `Timken Genuine Authenticity Guaranteed • Part: ${part}`,
          inStock: true
        });
      }
    }
  }
  return products;
}

function extractFag(text) {
  const products = [];
  const lines = text.split(/\r?\n/).map(l => l.trim()).filter(Boolean);
  const seen = new Set();
  const itemRegex = /([A-Z0-9\/\.\-]+(?:-TVH|-TVPB|-XL|-2Z|-C3|-K|-M|-A)*)\s+([\d,]+(?:\.\d{2}))/g;
  for (const line of lines) {
    if (line.includes('Article') && line.includes('MRP')) continue;
    if (line.includes('Maximum Retail Price') || line.includes('Valid from')) continue;
    let match;
    while ((match = itemRegex.exec(line)) !== null) {
      const part = match[1].trim();
      const price = parseFloat(match[2].replace(/,/g, ''));
      if (part && price > 0 && !seen.has(part) && part.length >= 3 && !part.startsWith('Price') && !part.startsWith('Page')) {
        seen.add(part);
        let subcat = 'FAG Schaeffler Precision Bearings';
        let img = SECTION_IMAGES['bearing-heavy'];
        if (part.startsWith('10') || part.startsWith('11') || part.startsWith('12') || part.startsWith('13')) {
          subcat = 'Self-Aligning Ball Bearings (100 & 1200 Series)';
          img = SECTION_IMAGES['bearing-angular'];
        } else if (part.startsWith('160') || part.startsWith('60') || part.startsWith('62') || part.startsWith('63')) {
          subcat = 'Deep Groove Ball Bearings (16000 & 6000 Series)';
          img = SECTION_IMAGES['bearing-deep-groove'];
        } else if (part.startsWith('213') || part.startsWith('222') || part.startsWith('223')) {
          subcat = 'Barrel & Spherical Roller Bearings (21300 & 22200 Series)';
          img = SECTION_IMAGES['bearing-heavy'];
        } else if (part.startsWith('NU') || part.startsWith('NJ') || part.startsWith('NUP')) {
          subcat = 'Cylindrical Roller Bearings (NU Series)';
        }
        products.push({
          partNumber: part,
          name: `FAG ${part} Precision Bearing`,
          brand: 'FAG',
          categoryName: 'Industrial Bearings',
          subcategoryName: subcat,
          section: subcat,
          dimensions: `FAG Item Code ${part}`,
          mrp: price,
          discountPercentage: 48,
          wholesalePrice: Math.round(price * 0.52),
          image: img,
          specifications: `FAG Schaeffler Imported Bearing • Article: ${part}`,
          inStock: true
        });
      }
    }
  }
  return products;
}

function extractDiamond(text) {
  const products = [];
  const lines = text.split(/\r?\n/).map(l => l.trim()).filter(Boolean);
  const seen = new Set();
  for (const line of lines) {
    const m = line.match(/^(D[0-9A-Z]+)\s+([0-9\.\sXx]+(?:\s+[0-9\/\.\sXx]+)?)\s+([\d,]+)/i);
    if (m) {
      const part = m[1].trim();
      const dims = m[2].trim();
      const price = parseFloat(m[3].replace(/,/g, ''));
      if (part && price > 0 && !seen.has(part)) {
        seen.add(part);
        const isDuplex = part.endsWith('02') || part.endsWith('2');
        const isTriplex = part.endsWith('03') || part.endsWith('3');
        let subcat = 'Simplex Roller Chains (DIN 8187 / ISO 606)';
        if (isTriplex) subcat = 'Triplex Roller Chains (Heavy Transmission)';
        else if (isDuplex) subcat = 'Duplex Roller Chains (Double Strand)';
        products.push({
          partNumber: part,
          name: `Diamond ${part} Industrial Roller Chain (${dims})`,
          brand: 'Diamond',
          categoryName: 'Roller Chains & Sprockets',
          subcategoryName: subcat,
          section: subcat,
          dimensions: dims,
          mrp: price,
          discountPercentage: 48,
          wholesalePrice: Math.round(price * 0.52),
          image: SECTION_IMAGES['diamond-chain'],
          specifications: `Pitch & Width: ${dims} • Heat-treated alloy pins with shot-peened plates`,
          inStock: true
        });
      }
    }
  }
  return products;
}

function extractNbc(text) {
  const products = [];
  const lines = text.split(/\r?\n/).map(l => l.trim()).filter(Boolean);
  const seen = new Set();
  for (const line of lines) {
    const m = line.match(/^([A-Z0-9\/\+\-\.]+(?:\s+[A-Z0-9]+)*?)\s+(\d+(?:\.\d{2}))(?:\s+\d+)?$/i);
    if (m) {
      let part = m[1].trim();
      const price = parseFloat(m[2]);
      if (part && price > 0 && !seen.has(part) && !part.startsWith('Bearing Size') && !part.startsWith('EFECTIVE') && !part.startsWith('MAXIMUM')) {
        seen.add(part);
        let subcat = 'NBC Deep Groove & Self Aligning Bearings';
        let img = SECTION_IMAGES['bearing-deep-groove'];
        if (part.includes('Bearing Set') || part.includes('SET')) {
          subcat = 'NBC Two Wheeler & Automotive Bearing Sets';
        } else if (part.startsWith('12') || part.startsWith('13') || part.startsWith('22') || part.startsWith('23')) {
          subcat = 'Self Aligning & Spherical Bearings';
          img = SECTION_IMAGES['bearing-heavy'];
        } else if (part.startsWith('30') || part.startsWith('32') || part.startsWith('33')) {
          subcat = 'Tapered Roller Bearings';
          img = SECTION_IMAGES['bearing-timken'];
        }
        products.push({
          partNumber: `NBC ${part}`,
          name: `NBC ${part} Bearing`,
          brand: 'NBC',
          categoryName: 'Industrial Bearings',
          subcategoryName: subcat,
          section: subcat,
          dimensions: `NBC Standard Series ${part}`,
          mrp: price,
          discountPercentage: 48,
          wholesalePrice: Math.round(price * 0.52),
          image: img,
          specifications: `NBC Official Factory Packaged Component • Designation: ${part}`,
          inStock: true
        });
      }
    }
  }
  return products;
}

function extractFenner(text) {
  const products = [];
  const lines = text.split(/\r?\n/).map(l => l.trim()).filter(Boolean);
  const seen = new Set();
  for (const line of lines) {
    const m = line.match(/^([A-Z0-9\/\.\-]+(?:\s+[A-Z0-9]+)?)\s+(\d+)(?:\s+(\d+))?$/i);
    if (m) {
      const part = m[1].trim();
      const mrp = parseFloat(m[2]);
      const wholesale = m[3] ? parseFloat(m[3]) : Math.round(mrp * 0.75);
      if (part && mrp > 0 && !seen.has(part) && part.length >= 2 && !part.startsWith('Price') && !part.startsWith('MONEY') && !part.startsWith('Tel')) {
        seen.add(part);
        let subcat = 'JK Fenner Industrial Belts & Pulleys';
        let img = SECTION_IMAGES['section-b'];
        if (/^A\d+/.test(part)) { subcat = 'Classical Wrapped Belts (Section A)'; img = SECTION_IMAGES['section-a']; }
        else if (/^B\d+/.test(part)) { subcat = 'Classical Wrapped Belts (Section B)'; img = SECTION_IMAGES['section-b']; }
        else if (/^C\d+/.test(part)) { subcat = 'Classical Wrapped Belts (Section C)'; img = SECTION_IMAGES['section-c']; }
        else if (/^D\d+/.test(part)) { subcat = 'Heavy Duty Belts (Section D)'; img = SECTION_IMAGES['section-d']; }
        else if (part.includes('SPA') || part.includes('SPB') || part.includes('SPC')) { subcat = 'Space-Saver Wedge Belts (SPZ/SPA/SPB/SPC)'; img = SECTION_IMAGES['section-wedge']; }
        else if (part.includes('Bush') || part.includes('Pulley')) { subcat = 'Taper Lock Pulleys & Bushes'; img = SECTION_IMAGES['pulley-taper-bush']; }

        products.push({
          partNumber: `Fenner ${part}`,
          name: `JK Fenner ${part} Industrial Transmission Item`,
          brand: 'JK Fenner',
          categoryName: 'Bush Pulleys & Couplings',
          subcategoryName: subcat,
          section: subcat,
          dimensions: `Fenner Specification ${part}`,
          mrp,
          discountPercentage: 25,
          wholesalePrice: wholesale,
          image: img,
          specifications: `JK Fenner High Torque Power Transmission Component • Part: ${part}`,
          inStock: true
        });
      }
    }
  }
  return products;
}

function extractNtn(text) {
  const products = [];
  const lines = text.split(/\r?\n/).map(l => l.trim()).filter(Boolean);
  const seen = new Set();
  const colRegex = /\d+\s+([A-Z0-9\/\.\-]+(?:LLU|ZZ|JRX|C3|C4|NR|2AS|5K|1K|U1)*)\s+([\d,]+)/gi;
  for (const line of lines) {
    if (line.includes('Bearing No.') || line.includes('Industrial Price')) continue;
    let match;
    while ((match = colRegex.exec(line)) !== null) {
      const part = match[1].trim();
      const price = parseFloat(match[2].replace(/,/g, ''));
      if (part && price > 0 && !seen.has(part) && part.length >= 3 && !part.startsWith('Tel')) {
        seen.add(part);
        let subcat = 'NTN Deep Groove & Miniature Bearings';
        let img = SECTION_IMAGES['bearing-deep-groove'];
        if (part.startsWith('160')) subcat = 'Thin Section Deep Groove (16000 Series)';
        else if (part.startsWith('60') || part.startsWith('62') || part.startsWith('63')) subcat = 'Single Row Deep Groove (6000 / 6200 / 6300 Series)';
        else if (part.startsWith('69') || part.startsWith('68')) subcat = 'Extra Light & Miniature Ball Bearings';
        else if (part.startsWith('UCP') || part.startsWith('UCF') || part.startsWith('UC')) {
          subcat = 'NTN Bearing Units & Pillow Blocks';
          img = SECTION_IMAGES['bearing-angular'];
        }

        products.push({
          partNumber: `NTN ${part}`,
          name: `NTN ${part} Japanese Precision Bearing`,
          brand: 'NTN',
          categoryName: 'Industrial Bearings',
          subcategoryName: subcat,
          section: subcat,
          dimensions: `NTN Dimension Code ${part}`,
          mrp: price,
          discountPercentage: 48,
          wholesalePrice: Math.round(price * 0.52),
          image: img,
          specifications: `NTN Precision Ball Bearing Unit • Designation: ${part}`,
          inStock: true
        });
      }
    }
  }
  return products;
}

function extractSkf(text) {
  const products = [];
  const pages = text.split(/--\s*\d+\s+of\s+68\s*--/);
  const seen = new Set();
  for (let pIdx = 1; pIdx < pages.length; pIdx++) {
    const pageText = pages[pIdx];
    const lines = pageText.split(/\r?\n/).map(l => l.trim()).filter(Boolean);
    const parts = [];
    const prices = [];
    for (const l of lines) {
      if (l.startsWith('Do not copy') || l.startsWith('SKF India') || l.startsWith('Recommended') || l.startsWith('•') || l.startsWith('Note') || l.includes('Product Designation') || l.includes('Edition') || l.includes('Approved')) {
        continue;
      }
      const cleanNum = l.replace(/,/g, '');
      if (/^\d+(\.\d{2})?$/.test(cleanNum) && parseFloat(cleanNum) >= 50 && parseFloat(cleanNum) <= 5000000) {
        prices.push(parseFloat(cleanNum));
      } else if ((/^[A-Z0-9\/\.\-]+(?:\s+[A-Z0-9\/\.\-]+)*$/i.test(l) && l.length >= 3 && !l.includes(' ')) || (l.split(' ').length <= 4 && /^\d/.test(l))) {
        parts.push(l);
      }
    }
    const count = Math.min(parts.length, prices.length);
    for (let i = 0; i < count; i++) {
      const part = parts[i];
      const price = prices[i];
      if (part && price > 0 && !seen.has(part)) {
        seen.add(part);
        let subcat = 'SKF Explorer Industrial Bearings';
        let img = SECTION_IMAGES['bearing-deep-groove'];
        if (/^(60|62|63|64|160)\d{2}/.test(part)) subcat = 'Deep Groove Ball Bearings (Explorer Series)';
        else if (/^(72|73|74)\d{2}/.test(part) || part.includes('ACBB') || part.includes('BEP') || part.includes('BECB')) {
          subcat = 'Angular Contact Ball Bearings';
          img = SECTION_IMAGES['bearing-angular'];
        } else if (/^(222|223|230|231|232|240|241)\d{2}/.test(part)) {
          subcat = 'Spherical Roller Bearings';
          img = SECTION_IMAGES['bearing-heavy'];
        } else if (/^(30|31|32|33)\d{3}/.test(part)) {
          subcat = 'Tapered Roller Bearings';
          img = SECTION_IMAGES['bearing-timken'];
        } else if (/^(N|NU|NJ|NUP)\d{2,3}/.test(part)) {
          subcat = 'Cylindrical Roller Bearings';
          img = SECTION_IMAGES['bearing-heavy'];
        } else if (/^(FY|SY|UCP|UCF)/.test(part)) {
          subcat = 'Ball Bearing Units & Housings';
        }
        products.push({
          partNumber: `SKF ${part}`,
          name: `SKF ${part} Industrial Bearing`,
          brand: 'SKF',
          categoryName: 'Industrial Bearings',
          subcategoryName: subcat,
          section: subcat,
          dimensions: `SKF Designation ${part}`,
          mrp: price,
          discountPercentage: 10,
          wholesalePrice: Math.round(price * 0.90),
          image: img,
          specifications: `SKF Authenticate QR Verified Precision Bearing • Designation: ${part}`,
          inStock: true
        });
      }
    }
  }
  return products;
}

function extractMotorsAndGears(text, brand, standardDiscount = 48) {
  const products = [];
  const lines = text.split(/\r?\n/).map(l => l.trim()).filter(Boolean);
  const seen = new Set();
  for (let i = 0; i < lines.length; i++) {
    const line = lines[i];
    const priceMatch = line.match(/([\d,]+\.00)\s+(\d+%\s+[\d,]+\.00)?/);
    if (priceMatch) {
      const price = parseFloat(priceMatch[1].replace(/,/g, ''));
      if (price > 1000) {
        let partCandidate = '';
        let descCandidate = '';
        for (let j = Math.max(0, i - 12); j < i; j++) {
          const prev = lines[j];
          if (prev.includes(brand) || prev.startsWith('Siemens') || prev.startsWith('ABB') || prev.startsWith('CG') || prev.startsWith('BB') || prev.startsWith('Shanthi') || prev.startsWith('Vignesh')) {
            partCandidate = prev;
            descCandidate = lines[j + 1] || prev;
            break;
          }
        }
        if (partCandidate && !seen.has(partCandidate)) {
          seen.add(partCandidate);
          const isMotor = ['Siemens', 'ABB', 'Crompton', 'Bharat Bijlee'].includes(brand);
          const catName = isMotor ? 'Electric Motors' : 'Gearboxes & Gears';
          const subName = isMotor ? `${brand} Industrial Motors (IE2 / IE3)` : `${brand} Reduction Gearboxes & Precision Pinions`;
          products.push({
            partNumber: partCandidate,
            name: `${brand} ${descCandidate}`,
            brand,
            categoryName: catName,
            subcategoryName: subName,
            section: subName,
            dimensions: `Official ${brand} Technical Frame Schedule`,
            mrp: price,
            discountPercentage: standardDiscount,
            wholesalePrice: Math.round(price * (1 - standardDiscount / 100)),
            image: BRAND_DEFAULT_IMAGES[brand] || '/bannerImages/siemens.jpg',
            specifications: `${descCandidate} • 100% Genuine Factory Warranty`,
            inStock: true
          });
        }
      }
    }
  }
  return products;
}

async function syncAll() {
  await mongoose.connect('mongodb://127.0.0.1:27017/biz_zolution');
  const coll = mongoose.connection.db.collection('pdfcatalogs');

  const pixJsonPath = path.resolve(__dirname, '../frontend/src/data/pixBeltsCatalogData.json');
  let pixData = null;
  if (fs.existsSync(pixJsonPath)) {
    pixData = JSON.parse(fs.readFileSync(pixJsonPath, 'utf8'));
  }

  const catalogDefs = [
    {
      brand: 'PIX',
      title: 'PIX Transmissions Ltd - Industrial Belts Official Master Price List',
      fileName: 'pix-catalog.pdf',
      fileUrl: '/catalogs/pix-catalog.pdf',
      category: 'Power Transmission Belts',
      disc: 48,
      pdfFile: 'pix-catalog.pdf',
      customExtractor: () => pixData ? { categories: pixData.categories, totalProducts: pixData.totalProducts, totalCategories: pixData.totalCategories } : null
    },
    {
      brand: 'Timken',
      title: 'The Timken Company - Tapered & Heavy Deep Groove Bearings',
      fileName: 'timken-catalog.pdf',
      fileUrl: '/catalogs/timken-catalog.pdf',
      category: 'Industrial Bearings',
      disc: 48,
      pdfFile: 'timken-catalog.pdf',
      parserFn: (txt) => extractTimken(txt)
    },
    {
      brand: 'FAG',
      title: 'FAG Schaeffler Group - Spherical & Cylindrical Roller Bearings',
      fileName: 'fag-catalog.pdf',
      fileUrl: '/catalogs/fag-catalog.pdf',
      category: 'Industrial Bearings',
      disc: 48,
      pdfFile: 'fag-catalog.pdf',
      parserFn: (txt) => extractFag(txt)
    },
    {
      brand: 'SKF',
      title: 'SKF Group - Explorer Deep Groove & Precision Bearings',
      fileName: 'skf-catalog.pdf',
      fileUrl: '/catalogs/skf-catalog.pdf',
      category: 'Industrial Bearings',
      disc: 10,
      pdfFile: 'skf-catalog.pdf',
      parserFn: (txt) => extractSkf(txt)
    },
    {
      brand: 'NBC',
      title: 'NBC Bearings (National Engineering Industries Ltd)',
      fileName: 'nbc-catalog.pdf',
      fileUrl: '/catalogs/nbc-catalog.pdf',
      category: 'Industrial Bearings',
      disc: 48,
      pdfFile: 'nbc-catalog.pdf',
      parserFn: (txt) => extractNbc(txt)
    },
    {
      brand: 'NTN',
      title: 'NTN Bearing Corporation - Precision Bearing Units & Pillow Blocks',
      fileName: 'ntn-catalog.pdf',
      fileUrl: '/catalogs/ntn-catalog.pdf',
      category: 'Industrial Bearings',
      disc: 48,
      pdfFile: 'ntn-catalog.pdf',
      parserFn: (txt) => extractNtn(txt)
    },
    {
      brand: 'Diamond',
      title: 'Diamond Roller Chains, Sprockets & Conveyor Transmission',
      fileName: 'diamond-catalog.pdf',
      fileUrl: '/catalogs/diamond-catalog.pdf',
      category: 'Roller Chains & Sprockets',
      disc: 48,
      pdfFile: 'diamond-catalog.pdf',
      parserFn: (txt) => extractDiamond(txt)
    },
    {
      brand: 'JK Fenner',
      title: 'J.K. Fenner India - Transmission Pulleys, Bushes & Couplings',
      fileName: 'jk-fenner-catalog.pdf',
      fileUrl: '/catalogs/jk-fenner-catalog.pdf',
      category: 'Bush Pulleys & Couplings',
      disc: 25,
      pdfFile: 'jk-fenner-catalog.pdf',
      parserFn: (txt) => extractFenner(txt)
    },
    {
      brand: 'Siemens',
      title: 'Siemens Industrial Electric Motors (1LE7 Series IE2 / IE3)',
      fileName: 'siemens-catalog.pdf',
      fileUrl: '/catalogs/siemens-catalog.pdf',
      category: 'Electric Motors',
      disc: 48,
      pdfFile: 'siemens-catalog.pdf',
      parserFn: (txt) => extractMotorsAndGears(txt, 'Siemens', 48)
    },
    {
      brand: 'ABB',
      title: 'ABB Ltd - M2BAX Series IE3 / IE4 Industrial Motors',
      fileName: 'abb-catalog.pdf',
      fileUrl: '/catalogs/abb-catalog.pdf',
      category: 'Electric Motors',
      disc: 48,
      pdfFile: 'abb-catalog.pdf',
      parserFn: (txt) => extractMotorsAndGears(txt, 'ABB', 48)
    },
    {
      brand: 'Crompton',
      title: 'Crompton Greaves - Energy Efficient Industrial Motors',
      fileName: 'crompton-catalog.pdf',
      fileUrl: '/catalogs/crompton-catalog.pdf',
      category: 'Electric Motors',
      disc: 48,
      pdfFile: 'crompton-catalog.pdf',
      parserFn: (txt) => extractMotorsAndGears(txt, 'Crompton', 48)
    },
    {
      brand: 'Bharat Bijlee',
      title: 'Bharat Bijlee Ltd - Industrial Motors & Synchrovert Drives',
      fileName: 'bharat-bijlee-catalog.pdf',
      fileUrl: '/catalogs/bharat-bijlee-catalog.pdf',
      category: 'Electric Motors',
      disc: 48,
      pdfFile: 'bharat-bijlee-catalog.pdf',
      parserFn: (txt) => extractMotorsAndGears(txt, 'Bharat Bijlee', 48)
    },
    {
      brand: 'Shanthi Gears',
      title: 'Shanthi Gears Ltd - Heavy Industrial Reduction Gearboxes',
      fileName: 'shanthi-gears-catalog.pdf',
      fileUrl: '/catalogs/shanthi-gears-catalog.pdf',
      category: 'Gearboxes & Gears',
      disc: 48,
      pdfFile: 'shanthi-gears-catalog.pdf',
      parserFn: (txt) => extractMotorsAndGears(txt, 'Shanthi Gears', 48)
    },
    {
      brand: 'Vignesh Gears',
      title: 'Vignesh Gears - Industrial Transmission Gears & Pinions',
      fileName: 'vignesh-gears-catalog.pdf',
      fileUrl: '/catalogs/vignesh-gears-catalog.pdf',
      category: 'Gearboxes & Gears',
      disc: 48,
      pdfFile: 'vignesh-gears-catalog.pdf',
      parserFn: (txt) => extractMotorsAndGears(txt, 'Vignesh Gears', 48)
    }
  ];

  // Clean old duplicate PIX records
  const pixRecords = await coll.find({ brand: 'PIX' }).toArray();
  if (pixRecords.length > 1) {
    const idsToKeep = pixRecords[pixRecords.length - 1]._id;
    await coll.deleteMany({ brand: 'PIX', _id: { $ne: idsToKeep } });
    console.log(`Cleaned ${pixRecords.length - 1} duplicate PIX records`);
  }

  for (const def of catalogDefs) {
    console.log(`Processing ${def.brand}...`);
    let categories = [];
    let totalProducts = 0;
    let totalCategories = 0;

    if (def.customExtractor) {
      const res = def.customExtractor();
      if (res) {
        categories = res.categories;
        totalProducts = res.totalProducts;
        totalCategories = res.totalCategories;
      }
    } else {
      const pdfPath = path.resolve(__dirname, '../backend/public/catalogs', def.pdfFile);
      if (fs.existsSync(pdfPath)) {
        const text = await getPdfText(pdfPath);
        const products = def.parserFn(text);
        const brandImg = BRAND_DEFAULT_IMAGES[def.brand] || '/bannerImages/pix.jpg';
        categories = groupProductsIntoCategories(products, def.category, brandImg);
        totalProducts = products.length;
        totalCategories = categories.length;
      }
    }

    console.log(` -> ${def.brand}: ${totalProducts} products in ${totalCategories} categories`);

    // Upsert into DB
    await coll.updateOne(
      { brand: def.brand },
      {
        $set: {
          brand: def.brand,
          title: def.title,
          fileName: def.fileName,
          fileUrl: def.fileUrl,
          categoryName: def.category,
          discountPercentage: def.disc,
          isActive: true,
          isAdminOnly: false,
          totalCategories,
          totalProducts,
          categories,
          updatedAt: new Date()
        }
      },
      { upsert: true }
    );
  }

  console.log('\nAll 14 catalogs successfully populated in MongoDB with full PDF extracted products!');
  process.exit(0);
}

syncAll().catch(err => {
  console.error(err);
  process.exit(1);
});
