import fs from 'fs';

// Polyfills for pdf-parse / pdfjs-dist in Node.js
if (!globalThis.DOMMatrix) {
  globalThis.DOMMatrix = class DOMMatrix {
    constructor() {
      this.a = 1; this.b = 0; this.c = 0; this.d = 1; this.e = 0; this.f = 0;
      this.m11 = 1; this.m12 = 0; this.m13 = 0; this.m14 = 0;
      this.m21 = 0; this.m22 = 1; this.m23 = 0; this.m24 = 0;
      this.m31 = 0; this.m32 = 0; this.m33 = 1; this.m34 = 0;
      this.m41 = 0; this.m42 = 0; this.m43 = 0; this.m44 = 1;
      this.is2D = true;
      this.isIdentity = true;
    }
    scale() { return this; }
    translate() { return this; }
    multiply() { return this; }
  };
}
if (!globalThis.Path2D) globalThis.Path2D = class Path2D {};
if (!globalThis.ImageData) globalThis.ImageData = class ImageData {};

// Verified authentic industrial images map
export const BRAND_DEFAULT_IMAGES = {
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

export const SECTION_IMAGES = {
  // Belts
  'section-a': '/belts/pix-section-a.jpg',
  'section-b': '/belts/pix-section-b.jpg',
  'section-c': '/belts/pix-section-c.jpg',
  'section-d': '/belts/pix-section-d.jpg',
  'section-e': '/belts/pix-section-e.jpg',
  'section-wedge': '/belts/PIX C 70 Classical V-Belt.jpg',
  'section-heavy': '/belts/PIX D 100 Heavy Duty V-Belt.jpg',
  // Bearings
  'bearing-deep-groove': 'https://rodavictoriausa.com/wp-content/uploads/2023/12/s-l1600-14-12.jpg',
  'bearing-heavy': 'https://www.bearingboys.co.uk/images/products/6405-c3-open-heavy-duty-deep-groove-ball-bearing-25x80x21mm-211048-500.jpg',
  'bearing-angular': 'https://www.bearingboys.co.uk/images/products/7322-b-xl-mp-fag-angular-contact-ball-bearing-110x240x50mm-215886-500.jpg',
  'bearing-timken': 'https://www.bearingrevolution.co.uk/images/timken-6313-open-deep-groove-ball-bearing-65x140x33mm-p537-889_image.jpg',
  // Pulleys & Chains
  'pulley-taper-bush': 'https://cpimg.tistatic.com/06269097/b/4/Fenner-Taper-Lock-Pulley.png',
  'taper-lock-bush': 'https://www.bearingrevolution.co.uk/images/fenner-2517-taper-lock-bush-p4665-6677_image.jpg',
  'diamond-chain': '/bannerImages/diamondRollerChain.jpg',
};

// Group a flat array of product objects into standard { name, description, image, subcategories } structure
export function groupProductsIntoCategories(products, mainCategoryName, brandImage) {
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

/**
 * Extract structured rows with exact X/Y coordinates from a PDF file using pdfjs-dist.
 * Preserves multi-column tables and prevents vertical column scrambling.
 */
async function extractPagesWithCoordinates(filePath, yTolerance = 4.2) {
  if (!filePath || !fs.existsSync(filePath)) return [];
  const pdfjsLib = await import('pdfjs-dist/legacy/build/pdf.mjs');
  const data = new Uint8Array(fs.readFileSync(filePath));
  const doc = await pdfjsLib.getDocument({ data, verbosity: 0 }).promise;
  const pages = [];

  try {
    for (let pageNum = 1; pageNum <= doc.numPages; pageNum++) {
      const page = await doc.getPage(pageNum);
      const tc = await page.getTextContent();
      const rawItems = [];
      for (const it of tc.items || []) {
        const str = (it.str || '').trim();
        if (!str) continue;
        rawItems.push({
          x: it.transform ? it.transform[4] : 0,
          y: itemY(it),
          s: str,
        });
      }
      // Sort top-to-bottom (descending Y), then left-to-right (ascending X)
      rawItems.sort((a, b) => b.y - a.y || a.x - b.x);

      const rows = [];
      for (const item of rawItems) {
        let targetRow = null;
        for (let rIdx = rows.length - 1; rIdx >= 0; rIdx--) {
          if (Math.abs(rows[rIdx].y - item.y) <= yTolerance) {
            targetRow = rows[rIdx];
            break;
          }
          if (rows[rIdx].y - item.y > yTolerance * 2) break;
        }
        if (!targetRow) {
          targetRow = { y: item.y, items: [] };
          rows.push(targetRow);
        }
        targetRow.items.push(item);
      }

      for (const row of rows) {
        row.items.sort((a, b) => a.x - b.x);
      }
      pages.push({ pageNum, rows });
    }
  } finally {
    try {
      await doc.destroy();
    } catch {
      // ignore destroy errors
    }
  }

  return pages;
}

function itemY(it) {
  return it.transform ? it.transform[5] : 0;
}

const parsePriceNum = (raw) => {
  const cleaned = String(raw || '')
    .replace(/^(?:INR|Rs\.?|₹)\s*/i, '')
    .replace(/\s*\/-$/, '')
    .replace(/,/g, '')
    .trim();
  if (!/^\d+(?:\.\d{1,2})?$/.test(cleaned)) return null;
  const n = parseFloat(cleaned);
  return Number.isFinite(n) ? n : null;
};

// Classify SKF bearing subcategory from designation or PDF header
function classifySkfBearing(part, activeHeader = '') {
  const h = (activeHeader || '').toLowerCase();
  if (h.includes('angular')) return { subcat: 'Angular Contact Ball Bearings', img: SECTION_IMAGES['bearing-angular'] };
  if (h.includes('spherical')) return { subcat: 'Spherical Roller Bearings', img: SECTION_IMAGES['bearing-heavy'] };
  if (h.includes('tapered') || h.includes('trb')) return { subcat: 'Tapered Roller Bearings', img: SECTION_IMAGES['bearing-timken'] };
  if (h.includes('cylindrical') || h.includes('crb')) return { subcat: 'Cylindrical Roller Bearings', img: SECTION_IMAGES['bearing-heavy'] };
  if (h.includes('thrust')) return { subcat: 'Thrust Ball & Roller Bearings', img: SECTION_IMAGES['bearing-heavy'] };
  if (h.includes('deep groove') || h.includes('dgbb')) return { subcat: 'Deep Groove Ball Bearings (Explorer Series)', img: SECTION_IMAGES['bearing-deep-groove'] };

  if (/^(60|62|63|64|160)\d{2}/.test(part)) return { subcat: 'Deep Groove Ball Bearings (Explorer Series)', img: SECTION_IMAGES['bearing-deep-groove'] };
  if (/^(72|73|74|32|33)\d{2}/.test(part) || /ACBB|BEP|BECB/i.test(part)) return { subcat: 'Angular Contact Ball Bearings', img: SECTION_IMAGES['bearing-angular'] };
  if (/^(222|223|230|231|232|240|241|BS2)/i.test(part)) return { subcat: 'Spherical Roller Bearings', img: SECTION_IMAGES['bearing-heavy'] };
  if (/^(30|31|32|33)\d{3}/.test(part) || /^(LM|HM|JL|JM|L\s|028)/i.test(part)) return { subcat: 'Tapered Roller Bearings', img: SECTION_IMAGES['bearing-timken'] };
  if (/^(N|NU|NJ|NUP|NN)\d{2,3}/i.test(part)) return { subcat: 'Cylindrical Roller Bearings', img: SECTION_IMAGES['bearing-heavy'] };
  if (/^(51|52|53|54|292|293|294)\d{2}/.test(part)) return { subcat: 'Thrust Ball & Roller Bearings', img: SECTION_IMAGES['bearing-heavy'] };
  if (/^(FY|SY|UCP|UCF|SNL|SAF)/i.test(part)) return { subcat: 'Ball Bearing Units & Housings', img: SECTION_IMAGES['bearing-deep-groove'] };
  return { subcat: 'SKF Explorer Industrial Bearings', img: SECTION_IMAGES['bearing-deep-groove'] };
}

function classifyTimkenBearing(part, activeHeader = '') {
  const h = (activeHeader || '').toLowerCase();
  if (h.includes('angular')) return { subcat: 'Angular Contact Ball Bearings', img: SECTION_IMAGES['bearing-angular'] };
  if (h.includes('ball')) return { subcat: 'Deep Groove Heavy Industrial Ball Bearings', img: SECTION_IMAGES['bearing-deep-groove'] };
  if (/^(60|62|63|64)\d{2}/.test(part)) return { subcat: 'Deep Groove Heavy Industrial Ball Bearings', img: SECTION_IMAGES['bearing-deep-groove'] };
  if (/^(30|31|32|33)/.test(part)) return { subcat: 'Metric Tapered Roller Bearings (30000 / 32000 Series)', img: SECTION_IMAGES['bearing-timken'] };
  if (/^(SET|LM|HM|JL|JM|NP)/i.test(part)) return { subcat: 'Inch & Special Tapered Roller Sets', img: SECTION_IMAGES['bearing-timken'] };
  return { subcat: 'Tapered Roller Bearings (Metric Series)', img: SECTION_IMAGES['bearing-timken'] };
}

function classifyFagBearing(part) {
  let subcat = 'FAG Schaeffler Precision Bearings';
  let img = SECTION_IMAGES['bearing-heavy'];
  if (/^(10|11|12|13)/.test(part)) {
    subcat = 'Self-Aligning Ball Bearings (100 & 1200 Series)';
    img = SECTION_IMAGES['bearing-angular'];
  } else if (/^(160|60|62|63)/.test(part)) {
    subcat = 'Deep Groove Ball Bearings (16000 & 6000 Series)';
    img = SECTION_IMAGES['bearing-deep-groove'];
  } else if (/^(213|222|223|230|231|232|240|241)/.test(part)) {
    subcat = 'Barrel & Spherical Roller Bearings (21300 & 22200 Series)';
    img = SECTION_IMAGES['bearing-heavy'];
  } else if (/^(30|31|32|33)/.test(part)) {
    subcat = 'Angular Contact & Tapered Roller Bearings (30000 / 3200 Series)';
    img = SECTION_IMAGES['bearing-angular'];
  } else if (/^(NU|NJ|NUP)/i.test(part)) {
    subcat = 'Cylindrical Roller Bearings (NU Series)';
  }
  return { subcat, img };
}

function classifyNbcBearing(part, activeHeader = '') {
  if (activeHeader && /set/i.test(activeHeader)) {
    return { subcat: 'NBC Two Wheeler & Automotive Bearing Sets', img: SECTION_IMAGES['bearing-deep-groove'] };
  }
  if (/bearing\s*set|set$/i.test(part)) {
    return { subcat: 'NBC Two Wheeler & Automotive Bearing Sets', img: SECTION_IMAGES['bearing-deep-groove'] };
  }
  if (/^(12|13|22|23)\d{2}/.test(part)) {
    return { subcat: 'Self Aligning & Spherical Bearings', img: SECTION_IMAGES['bearing-heavy'] };
  }
  if (/^(30|32|33)\d{2}/.test(part) || /\//.test(part)) {
    return { subcat: 'Tapered Roller Bearings', img: SECTION_IMAGES['bearing-timken'] };
  }
  if (/^(51|52|53)\d{2}/.test(part)) {
    return { subcat: 'Thrust Ball & Roller Bearings', img: SECTION_IMAGES['bearing-heavy'] };
  }
  return { subcat: 'NBC Deep Groove & Self Aligning Bearings', img: SECTION_IMAGES['bearing-deep-groove'] };
}

function classifyBeltItem(part, brand = 'JK Fenner') {
  const clean = String(part || '').trim().toUpperCase();
  const isPix = brand === 'PIX';
  if (/^MF3\b/i.test(clean)) return { subcat: 'MF3 Molded Cogged Banded Series', catName: 'Power Transmission Belts', img: SECTION_IMAGES['section-wedge'] };
  if (/^AX\s*\d/i.test(clean)) return { subcat: 'Raw Edge Cogged Belts (AX Section)', catName: 'Power Transmission Belts', img: SECTION_IMAGES['section-a'] };
  if (/^BX\s*\d/i.test(clean)) return { subcat: 'Raw Edge Cogged Belts (BX Section)', catName: 'Power Transmission Belts', img: SECTION_IMAGES['section-b'] };
  if (/^CX\s*\d/i.test(clean)) return { subcat: 'Raw Edge Cogged Belts (CX Section)', catName: 'Power Transmission Belts', img: SECTION_IMAGES['section-c'] };
  if (/^XPZ\s*\d/i.test(clean)) return { subcat: 'Raw Edge Cogged Wedge Belts (XPZ)', catName: 'Power Transmission Belts', img: SECTION_IMAGES['section-wedge'] };
  if (/^XPA\s*\d/i.test(clean)) return { subcat: 'Raw Edge Cogged Wedge Belts (XPA)', catName: 'Power Transmission Belts', img: SECTION_IMAGES['section-wedge'] };
  if (/^XPB\s*\d/i.test(clean)) return { subcat: 'Raw Edge Cogged Wedge Belts (XPB)', catName: 'Power Transmission Belts', img: SECTION_IMAGES['section-wedge'] };
  if (/^XPC\s*\d/i.test(clean)) return { subcat: 'Raw Edge Cogged Wedge Belts (XPC)', catName: 'Power Transmission Belts', img: SECTION_IMAGES['section-wedge'] };
  if (/^SPZX\s*\d/i.test(clean)) return { subcat: 'Cogged Narrow Wedge Belts (SPZX)', catName: 'Power Transmission Belts', img: SECTION_IMAGES['section-wedge'] };
  if (/^SPAX\s*\d/i.test(clean)) return { subcat: 'Cogged Narrow Wedge Belts (SPAX)', catName: 'Power Transmission Belts', img: SECTION_IMAGES['section-wedge'] };
  if (/^SPBX\s*\d/i.test(clean)) return { subcat: 'Cogged Narrow Wedge Belts (SPBX)', catName: 'Power Transmission Belts', img: SECTION_IMAGES['section-wedge'] };
  if (/^SPCX\s*\d/i.test(clean)) return { subcat: 'Cogged Narrow Wedge Belts (SPCX)', catName: 'Power Transmission Belts', img: SECTION_IMAGES['section-wedge'] };
  if (/^SPZ\s*\d/i.test(clean)) return { subcat: 'Space-Saver Wedge Belts (SPZ)', catName: 'Power Transmission Belts', img: SECTION_IMAGES['section-wedge'] };
  if (/^SPA\s*\d/i.test(clean)) return { subcat: 'Space-Saver Wedge Belts (SPA)', catName: 'Power Transmission Belts', img: SECTION_IMAGES['section-wedge'] };
  if (/^SPB\s*\d/i.test(clean)) return { subcat: 'Space-Saver Wedge Belts (SPB)', catName: 'Power Transmission Belts', img: SECTION_IMAGES['section-wedge'] };
  if (/^SPC\s*\d/i.test(clean)) return { subcat: 'Space-Saver Wedge Belts (SPC)', catName: 'Power Transmission Belts', img: SECTION_IMAGES['section-wedge'] };
  if (/^(3VX|5VX|8VX)\s*\d/i.test(clean)) return { subcat: 'Cogged Deep Wedge Belts (3VX / 5VX / 8VX)', catName: 'Power Transmission Belts', img: SECTION_IMAGES['section-heavy'] };
  if (/^(3V|5V|8V)\s*\d/i.test(clean)) return { subcat: 'Heavy Deep Wedge Belts (3V / 5V / 8V)', catName: 'Power Transmission Belts', img: SECTION_IMAGES['section-heavy'] };
  if (/^(AA|BB|CC)\s*\d/i.test(clean)) return { subcat: 'Hexagonal Double V-Belts (AA / BB / CC)', catName: 'Power Transmission Belts', img: SECTION_IMAGES['section-b'] };
  if (/^(PJ|PK|PL|PM)\s*\d/i.test(clean)) return { subcat: 'Poly-V Multi-Ribbed Belts (PJ / PK / PL / PM)', catName: 'Power Transmission Belts', img: SECTION_IMAGES['section-wedge'] };
  if (/^A\s*\d/i.test(clean)) return { subcat: 'Classical Wrapped V-Belts (Section A)', catName: 'Power Transmission Belts', img: SECTION_IMAGES['section-a'] };
  if (/^B\s*\d/i.test(clean)) return { subcat: 'Classical Wrapped V-Belts (Section B)', catName: 'Power Transmission Belts', img: SECTION_IMAGES['section-b'] };
  if (/^C\s*\d/i.test(clean)) return { subcat: 'Classical Wrapped V-Belts (Section C)', catName: 'Power Transmission Belts', img: SECTION_IMAGES['section-c'] };
  if (/^D\s*\d/i.test(clean)) return { subcat: 'Heavy Duty Wrapped V-Belts (Section D)', catName: 'Power Transmission Belts', img: SECTION_IMAGES['section-d'] };
  if (/^E\s*\d/i.test(clean)) return { subcat: 'Giant Drive Wrapped V-Belts (Section E)', catName: 'Power Transmission Belts', img: SECTION_IMAGES['section-e'] };
  if (/^(11A|13A|15A|17A|20A|MX|TX)/i.test(clean)) return { subcat: 'Automotive & Timing Raw Edge Belts', catName: 'Power Transmission Belts', img: SECTION_IMAGES['section-a'] };
  if (/^(?:FHP\s*)?\d{4}$/i.test(clean)) return { subcat: 'FHP Fractional Horsepower Belts', catName: 'Power Transmission Belts', img: SECTION_IMAGES['section-a'] };
  if (/^(Q|R|\d+X)/i.test(clean)) return { subcat: 'Variable Speed & Special Transmission Belts', catName: 'Power Transmission Belts', img: SECTION_IMAGES['section-b'] };
  if (/bush|pulley|f80|hrc|^\d{3}\s*x\s*\d/i.test(clean)) return { subcat: 'Taper Lock Pulleys, Bushes & Couplings', catName: 'Bush Pulleys & Couplings', img: SECTION_IMAGES['pulley-taper-bush'] };
  return {
    subcat: isPix ? 'PIX Industrial Belts & Drives' : 'JK Fenner Industrial Belts & Drives',
    catName: 'Power Transmission Belts',
    img: SECTION_IMAGES['section-b'],
  };
}

// =========================================================================
// COORDINATE-BASED EXACT EXTRACTORS (100% lossless PDF table extraction)
// =========================================================================

async function extractTimkenFromPages(pages, standardDiscount = 48) {
  const products = [];
  const seen = new Set();
  const skipGlobalRow = /^(Printed in India|Terms & Conditions|•\s*(All Prices|Maximum|Prices|Contact)|Timken India|CIN:|Regional Offices|North\s*[–-]|Tel:|Email:|www\.|\d+\s+of\s+\d+|Product Category\b)/i;

  for (const pg of pages) {
    let activeSection = '';
    let isKitTable = false;
    const pendingPart = { left: null, right: null };

    // Collect items per column with slightly wider Y matching (5pt) to catch wrapped rows
    for (const row of pg.rows) {
      const fullText = row.items.map((i) => i.s).join(' ').trim();
      if (!fullText || skipGlobalRow.test(fullText)) continue;

      if (/Kit Description/i.test(fullText)) {
        isKitTable = true;
        continue;
      }
      if (/^Market Part Number/i.test(fullText) && !row.items.some((i) => i.x >= 258 && parsePriceNum(i.s) !== null)) {
        isKitTable = false;
        continue;
      }

      const leftItems = row.items.filter((i) => i.x < 258);
      const rightItems = row.items.filter((i) => i.x >= 258);

      // Section headers (single text item on left with no price anywhere on the row)
      if (
        leftItems.length === 1 &&
        rightItems.length === 0 &&
        /bearing|kit|grease/i.test(leftItems[0].s) &&
        !/\d/.test(leftItems[0].s)
      ) {
        activeSection = leftItems[0].s.trim();
        isKitTable = /kit/i.test(activeSection);
        continue;
      }

      // Single wide row (e.g., Bearing Kits / Combo Kits: KIT394818 | 580-VR/572-VR | 2 PCS | 2,967)
      if (isKitTable || (leftItems.length >= 1 && rightItems.length === 1 && parsePriceNum(rightItems[0].s) !== null)) {
        const allRowItems = row.items;
        const lastTok = allRowItems[allRowItems.length - 1]?.s;
        const price = parsePriceNum(lastTok);
        if (price !== null && price > 0 && allRowItems.length >= 2) {
          const code = allRowItems[0].s.trim();
          const detail = allRowItems.slice(1, -1).map((i) => i.s).join(' • ').trim();
          const partStr = code;
          const key = `${partStr.toUpperCase()}::${detail.toLowerCase()}`;
          if (partStr && !/^(Market\b|Kit\b|Product\b|MRP\b)/i.test(partStr) && !seen.has(key)) {
            seen.add(key);
            const { subcat, img } = classifyTimkenBearing(partStr, activeSection);
            products.push({
              partNumber: partStr,
              name: `Timken ${partStr}${detail ? ` (${detail})` : ''} ${activeSection || 'Bearing Kit'}`.trim(),
              brand: 'Timken',
              categoryName: 'Industrial Bearings',
              subcategoryName: activeSection || subcat,
              section: activeSection || subcat,
              dimensions: detail || `Official Timken Part ${partStr}`,
              mrp: price,
              discountPercentage: standardDiscount,
              wholesalePrice: Math.round(price * (1 - standardDiscount / 100)),
              image: img,
              specifications: `Timken Genuine Authenticity Guaranteed • Part: ${partStr}${detail ? ` • ${detail}` : ''}${activeSection ? ` • ${activeSection}` : ''}`,
              inStock: true,
            });
            continue;
          }
        }
      }

      const processColumn = (colItems, sideKey) => {
        if (colItems.length === 0) return;
        // Filter out header tokens in this column only
        const cleanItems = colItems.filter((i) => !/^(Market Part Number|MRP|`)$/i.test(i.s.trim()));
        if (cleanItems.length === 0) return;

        // Find last numeric price token in this column
        let price = null;
        let priceIdx = -1;
        for (let idx = cleanItems.length - 1; idx >= 1; idx--) {
          const p = parsePriceNum(cleanItems[idx].s);
          if (p !== null && p > 0) {
            price = p;
            priceIdx = idx;
            break;
          }
        }

        const partTokens = (priceIdx >= 1 ? cleanItems.slice(0, priceIdx) : cleanItems).map((i) => i.s.trim());
        let partStr = partTokens.join(' ').trim();

        // Handle wrapped hyphenated part numbers (e.g. NP784953- on row above)
        if (partStr && price === null && /-$/.test(partStr)) {
          pendingPart[sideKey] = partStr;
          return;
        }
        if (pendingPart[sideKey]) {
          partStr = `${pendingPart[sideKey]}${partStr}`.trim();
          pendingPart[sideKey] = null;
        }

        if (!partStr || price === null || price <= 0) return;
        if (/^(Number|Part|MRP|Page)$/i.test(partStr)) return;

        const key = partStr.toUpperCase();
        if (seen.has(key)) return;
        seen.add(key);

        const { subcat, img } = classifyTimkenBearing(partStr, activeSection);
        products.push({
          partNumber: partStr,
          name: `Timken ${partStr} ${activeSection || 'Bearing'}`.trim(),
          brand: 'Timken',
          categoryName: 'Industrial Bearings',
          subcategoryName: subcat,
          section: subcat,
          dimensions: `Official Timken Part ${partStr}`,
          mrp: price,
          discountPercentage: standardDiscount,
          wholesalePrice: Math.round(price * (1 - standardDiscount / 100)),
          image: img,
          specifications: `Timken Genuine Authenticity Guaranteed • Part: ${partStr}${activeSection ? ` • ${activeSection}` : ''}`,
          inStock: true,
        });
      };

      processColumn(leftItems, 'left');
      processColumn(rightItems, 'right');
    }
  }
  return products;
}

async function extractFagFromPages(pages, standardDiscount = 48) {
  const products = [];
  const seen = new Set();

  for (const pg of pages) {
    for (const row of pg.rows) {
      const colBuckets = [
        { items: row.items.filter((i) => i.x < 215), mrpStart: 140 },
        { items: row.items.filter((i) => i.x >= 215 && i.x < 390), mrpStart: 310 },
        { items: row.items.filter((i) => i.x >= 390), mrpStart: 485 },
      ];

      for (const col of colBuckets) {
        if (col.items.length < 2) continue;
        const partTokens = col.items.filter((i) => i.x < col.mrpStart).map((i) => i.s);
        const valTokens = col.items.filter((i) => i.x >= col.mrpStart).map((i) => i.s);

        const part = partTokens.join(' ').trim();
        if (!part || part.length < 3) continue;
        if (/^(Article|Maximum|Valid|Price|Page|\*\*|∆|Article may)/i.test(part)) continue;

        let price = null;
        let isPor = false;
        let hasIndiaDelta = false;
        for (const vt of valTokens) {
          if (vt === '∆') {
            hasIndiaDelta = true;
            continue;
          }
          if (vt === '**' || vt === '***' || /^POR$/i.test(vt)) {
            isPor = true;
            continue;
          }
          const n = parsePriceNum(vt);
          if (n !== null && n > 0) {
            price = n;
          }
        }

        if (price === null && !isPor) continue;
        const mrpVal = price ?? 0;
        const key = part.toUpperCase();
        if (seen.has(key)) continue;
        seen.add(key);

        const { subcat, img } = classifyFagBearing(part);
        const notes = [];
        if (isPor && mrpVal === 0) notes.push('Price on Request (**)');
        if (hasIndiaDelta) notes.push('Also available from India Range (∆)');

        products.push({
          partNumber: part,
          name: `FAG ${part} Precision Bearing`,
          brand: 'FAG',
          categoryName: 'Industrial Bearings',
          subcategoryName: subcat,
          section: subcat,
          dimensions: `FAG Item Code ${part}${isPor && mrpVal === 0 ? ' • POR (**)' : ''}`,
          mrp: mrpVal,
          discountPercentage: standardDiscount,
          wholesalePrice: mrpVal > 0 ? Math.round(mrpVal * (1 - standardDiscount / 100)) : 0,
          image: img,
          specifications: `FAG Schaeffler Imported Bearing • Article: ${part}${notes.length ? ` • ${notes.join(' | ')}` : ''}`,
          inStock: true,
        });
      }
    }
  }
  return products;
}

async function extractSkfFromPages(pages, standardDiscount = 10) {
  const products = [];
  const seen = new Set();
  const skipRegex = /^(Do not copy|SKF India|Recommended Selling|\(Not to be|•\s*RSP|•\s*Approved|Product Designation|RSP\s*\(INR\)|Notes\b|Price list|SKF Authorised)/i;

  for (const pg of pages) {
    const hasTableHeader = pg.rows.some((r) =>
      r.items.some((i) => /Product Designation/i.test(i.s))
    );
    if (!hasTableHeader) continue;

    let activeHeader = '';
    for (const row of pg.rows) {
      if (row.y > 700) continue; // page title/header area

      const processSide = (sideItems, priceMinX) => {
        if (sideItems.length === 0) return;
        const rawJoined = sideItems.map((i) => i.s).join(' ').trim();
        if (!rawJoined || skipRegex.test(rawJoined)) return;

        // Check if this row is a section subheader (no price token)
        const partTokens = sideItems.filter((i) => i.x < priceMinX).map((i) => i.s);
        const priceItems = sideItems.filter((i) => i.x >= priceMinX).map((i) => i.s);

        if (priceItems.length === 0) {
          if (/[A-Za-z]{3,}/.test(rawJoined) && !/\d{4}/.test(rawJoined)) {
            activeHeader = rawJoined;
          }
          return;
        }

        const part = partTokens.join(' ').trim();
        if (!part || part.length < 2 || skipRegex.test(part)) return;

        let price = null;
        let isPor = false;
        let hasCaret = false;

        for (const pt of priceItems) {
          if (pt === '^') {
            hasCaret = true;
            continue;
          }
          if (pt === '***' || pt === '**' || /^POR$/i.test(pt)) {
            isPor = true;
            continue;
          }
          const n = parsePriceNum(pt);
          if (n !== null && n > 0) {
            price = n;
          }
        }

        if (price === null && !isPor) return;
        const mrpVal = price ?? 0;
        const key = part.toUpperCase();
        if (seen.has(key)) return;
        seen.add(key);

        const { subcat, img } = classifySkfBearing(part, activeHeader);
        const specExtras = [];
        if (isPor && mrpVal === 0) specExtras.push('Price on Request (***)');
        if (hasCaret) specExtras.push('Special / Imported Stock (^)');

        products.push({
          partNumber: `SKF ${part}`,
          name: `SKF ${part} Industrial Bearing`,
          brand: 'SKF',
          categoryName: 'Industrial Bearings',
          subcategoryName: subcat,
          section: subcat,
          dimensions: `SKF Designation ${part}${isPor && mrpVal === 0 ? ' • POR (***)' : ''}`,
          mrp: mrpVal,
          discountPercentage: standardDiscount,
          wholesalePrice: mrpVal > 0 ? Math.round(mrpVal * (1 - standardDiscount / 100)) : 0,
          image: img,
          specifications: `SKF Authenticate QR Verified Precision Bearing • Designation: ${part}${specExtras.length ? ` • ${specExtras.join(' | ')}` : ''}`,
          inStock: true,
        });
      };

      const leftItems = row.items.filter((i) => i.x < 300);
      const rightItems = row.items.filter((i) => i.x >= 300);
      processSide(leftItems, 170);
      processSide(rightItems, 450);
    }
  }
  return products;
}

async function extractNbcFromPages(pages, standardDiscount = 48) {
  const products = [];
  const seen = new Set();
  const skipHeader = /^(MAXIMUM RETAIL|INCLUSIVE OF|\(?As per legal|EFECTIVE FROM|EFFECTIVE FROM|Bearing Size|MRP|Pack Qty|MAY \d{4}|rd$)/i;

  let activeSection = '';
  for (const pg of pages) {
    for (const row of pg.rows) {
      const fullLine = row.items.map((i) => i.s).join(' ').trim();
      if (!fullLine || skipHeader.test(fullLine)) continue;

      const leftTokens = row.items.filter((i) => i.x < 345).map((i) => i.s);
      const mrpTokens = row.items.filter((i) => i.x >= 345 && i.x < 430).map((i) => i.s);
      const packTokens = row.items.filter((i) => i.x >= 430).map((i) => i.s);

      const part = leftTokens.join(' ').replace(/\s+/g, ' ').trim();
      if (!part || skipHeader.test(part)) continue;

      if (mrpTokens.length === 0 && packTokens.length === 0) {
        if (/[A-Za-z]{3,}/.test(part)) {
          activeSection = part;
        }
        continue;
      }

      let price = null;
      let isPor = false;
      for (const mt of mrpTokens) {
        if (/^POR$/i.test(mt) || mt === '***' || mt === '**') {
          isPor = true;
          continue;
        }
        const n = parsePriceNum(mt);
        if (n !== null && n > 0) {
          price = n;
        }
      }

      if (price === null && !isPor) continue;
      const mrpVal = price ?? 0;
      const packQty = packTokens.join(' ').trim();
      const key = part.toUpperCase();
      if (seen.has(key)) continue;
      seen.add(key);

      const { subcat, img } = classifyNbcBearing(part, activeSection);
      const specs = [`NBC Official Factory Packaged Component`, `Designation: ${part}`];
      if (packQty) specs.push(`Pack Qty: ${packQty}`);
      if (isPor && mrpVal === 0) specs.push('Price on Request (POR)');

      products.push({
        partNumber: `NBC ${part}`,
        name: `NBC ${part} Bearing`,
        brand: 'NBC',
        categoryName: 'Industrial Bearings',
        subcategoryName: subcat,
        section: subcat,
        dimensions: packQty ? `NBC Series ${part} • Pack Qty: ${packQty}` : `NBC Standard Series ${part}`,
        mrp: mrpVal,
        discountPercentage: standardDiscount,
        wholesalePrice: mrpVal > 0 ? Math.round(mrpVal * (1 - standardDiscount / 100)) : 0,
        image: img,
        specifications: specs.join(' • '),
        inStock: true,
      });
    }
  }
  return products;
}

async function extractNtnFromPages(pages, standardDiscount = 48) {
  const products = [];
  const seen = new Set();

  // 3-column triplets on every data page:
  // Col 0: SL x<85, Bearing x:85..190, Price x:185..235
  // Col 1: SL x:235..265, Bearing x:265..370, Price x:365..415
  // Col 2: SL x:415..445, Bearing x:445..545, Price x>=540
  const colDefs = [
    { slMin: 40, slMax: 86, bearMin: 82, bearMax: 190, priceMin: 185, priceMax: 235 },
    { slMin: 225, slMax: 266, bearMin: 262, bearMax: 370, priceMin: 365, priceMax: 415 },
    { slMin: 405, slMax: 446, bearMin: 442, bearMax: 545, priceMin: 540, priceMax: 610 },
  ];

  for (const pg of pages) {
    // Flatten items on this page to match each bearing with closest price within +-6pt Y
    const allItems = [];
    for (const r of pg.rows) {
      for (const it of r.items) allItems.push(it);
    }

    const hasHeader = allItems.some((i) => /Bearing No\./i.test(i.s));
    if (!hasHeader) continue;

    for (const col of colDefs) {
      const bearings = allItems.filter(
        (i) =>
          i.y < 745 &&
          i.y > 55 &&
          i.x >= col.bearMin &&
          i.x < col.bearMax &&
          !/^(Bearing No\.|Unit Price|SL\.|Industrial Price|D\/IP)/i.test(i.s)
      );
      const prices = allItems.filter(
        (i) =>
          i.y < 745 &&
          i.y > 55 &&
          i.x >= col.priceMin &&
          i.x < col.priceMax &&
          (parsePriceNum(i.s) !== null || /^POR$/i.test(i.s.trim()))
      );

      // Group multi-piece bearing names at identical Y (within 2pt)
      bearings.sort((a, b) => b.y - a.y || a.x - b.x);
      const groupedBearings = [];
      for (const b of bearings) {
        const last = groupedBearings[groupedBearings.length - 1];
        if (last && Math.abs(last.y - b.y) <= 2) {
          last.part += ` ${b.s}`;
        } else {
          groupedBearings.push({ y: b.y, part: b.s });
        }
      }

      const usedPriceIdx = new Set();
      for (const b of groupedBearings) {
        const part = b.part.trim();
        if (!part || part.length < 2) continue;

        let bestIdx = -1;
        let bestDist = 7; // max 6.5pt vertical offset
        for (let pi = 0; pi < prices.length; pi++) {
          if (usedPriceIdx.has(pi)) continue;
          const dist = Math.abs(prices[pi].y - b.y);
          if (dist < bestDist) {
            bestDist = dist;
            bestIdx = pi;
          }
        }
        if (bestIdx === -1) continue;
        usedPriceIdx.add(bestIdx);

        const rawPriceStr = prices[bestIdx].s.trim();
        const isPor = /^POR$/i.test(rawPriceStr);
        const price = isPor ? 0 : parsePriceNum(rawPriceStr);
        if (!isPor && (!price || price <= 0)) continue;

        const key = part.toUpperCase();
        if (seen.has(key)) continue;
        seen.add(key);

        let subcat = 'NTN Deep Groove & Miniature Bearings';
        let img = SECTION_IMAGES['bearing-deep-groove'];
        if (part.startsWith('160')) subcat = 'Thin Section Deep Groove (16000 Series)';
        else if (part.startsWith('60') || part.startsWith('62') || part.startsWith('63')) subcat = 'Single Row Deep Groove (6000 / 6200 / 6300 Series)';
        else if (part.startsWith('69') || part.startsWith('68')) subcat = 'Extra Light & Miniature Ball Bearings';
        else if (part.startsWith('222') || part.startsWith('223') || part.startsWith('230') || part.startsWith('231') || part.startsWith('232') || part.startsWith('240') || part.startsWith('241')) {
          subcat = 'Spherical Roller Bearings (22200 / 23000 / 24000 Series)';
          img = SECTION_IMAGES['bearing-heavy'];
        } else if (part.startsWith('UCP') || part.startsWith('UCF') || part.startsWith('UC')) {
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
          dimensions: isPor ? `NTN Dimension Code ${part} • POR` : `NTN Dimension Code ${part}`,
          mrp: price,
          discountPercentage: standardDiscount,
          wholesalePrice: price > 0 ? Math.round(price * (1 - standardDiscount / 100)) : 0,
          image: img,
          specifications: `NTN Precision Ball Bearing Unit • Designation: ${part}${isPor ? ' • Price on Request (POR)' : ''}`,
          inStock: true,
        });
      }
    }
  }
  return products;
}

async function extractDiamondFromPages(pages, standardDiscount = 48) {
  const products = [];
  const seen = new Set();
  const skipLine = /^(TIDC INDIA|\(Unit of Tube|DIAMOND INDUSTRIAL|Maximum Retail|Diamond Chain|Part No|PartNo\.|Description|\(\s*Pitch|in mm|in inches|MRP Per|MRP per|\(3\.048|ft length|Spares MRP|Rs\.|P\.|CL\b|SZL\b|\*\s*Chains|\*\s*Please|\d+\s+of\s+\d+)/i;

  let activeSection = 'Simplex Roller Chains (DIN 8187 / ISO 606)';

  for (const pg of pages) {
    for (const row of pg.rows) {
      const fullLine = row.items.map((i) => i.s).join(' ').trim();
      if (!fullLine || skipLine.test(fullLine)) continue;

      const partItems = row.items.filter((i) => i.x < 140);
      const descItems = row.items.filter((i) => i.x >= 140 && i.x < 340);
      const metreItems = row.items.filter((i) => i.x >= 340 && i.x < 430);
      const noItems = row.items.filter((i) => i.x >= 430 && i.x < 540);
      const spareItems = row.items.filter((i) => i.x >= 465);

      const partRaw = partItems.map((i) => i.s).join(' ').trim();
      const descRaw = descItems.map((i) => i.s).join(' ').trim();

      // Section header detection
      if (metreItems.length === 0 && noItems.length === 0 && !partRaw && descRaw) {
        // Continuation description row (e.g. "8.0 X 3.0" on page 6)
        if (/^[\d\.]+\s*[xX×]\s*[\d\.]+/.test(descRaw) && products.length > 0) {
          const prev = products[products.length - 1];
          prev.dimensions = prev.dimensions ? `${descRaw} • ${prev.dimensions}` : descRaw;
          prev.specifications = `${prev.specifications} • Pitch & Width: ${descRaw}`;
          continue;
        }
        if (/^(SINGLE|DUPLEX|TRIPLEX|FOUR|FIVE|SIX|CARDING|DELTA|BUSH|LEAF|EXTENDED|STAINLESS|BRITISH|AMERICAN)/i.test(descRaw)) {
          activeSection = descRaw.replace(/\s+/g, ' ');
        }
        continue;
      }

      if (metreItems.length === 0 && noItems.length === 0 && partRaw) {
        if (/^(SINGLE|DUPLEX|TRIPLEX|FOUR|FIVE|SIX|CARDING|DELTA|BUSH|LEAF|EXTENDED|STAINLESS|BRITISH|AMERICAN)/i.test(partRaw)) {
          activeSection = partRaw.replace(/\s+/g, ' ');
        }
        continue;
      }

      // Extract MRP per Metre & MRP per No
      let mrpMetre = null;
      for (const mi of metreItems) {
        const n = parsePriceNum(mi.s);
        if (n !== null && n > 0) { mrpMetre = n; break; }
      }
      let mrpNo = null;
      for (const ni of noItems) {
        const n = parsePriceNum(ni.s);
        if (n !== null && n > 0) { mrpNo = n; break; }
      }

      const primaryMrp = mrpMetre || mrpNo || 0;
      if (!partRaw || primaryMrp <= 0) continue;

      const part = partRaw.replace(/\s+/g, ' ').toUpperCase();
      const dedupeKey = `${part}::${descRaw.toLowerCase()}`;
      if (seen.has(dedupeKey)) continue;
      seen.add(dedupeKey);

      let subcat = activeSection;
      if (/DUPLEX/i.test(activeSection) || part.endsWith('02')) subcat = 'Duplex Roller Chains (Double Strand)';
      else if (/TRIPLEX/i.test(activeSection) || part.endsWith('03')) subcat = 'Triplex Roller Chains (Heavy Transmission)';
      else if (/CARDING/i.test(activeSection) || /^C\d|^SP\d/i.test(part)) subcat = 'Textile Carding Chains';
      else if (/LEAF/i.test(activeSection) || /^(BL|LL|DL)\d/i.test(part)) subcat = 'Heavy Leaf Chains (Forklift & Hoist)';
      else if (/BUSH/i.test(activeSection) || /^B\d{2}/i.test(part)) subcat = 'Industrial Bush Chains';
      else if (/EXTENDED/i.test(activeSection) || /^A\d{2}/i.test(part)) subcat = 'Extended Pitch & Agricultural Chains';
      else if (/STAINLESS/i.test(activeSection) || /SS/i.test(part)) subcat = 'Stainless Steel Roller Chains';
      else if (/DELTA/i.test(activeSection) || /^X[DQ]/i.test(part)) subcat = 'Diamond Delta Chains';
      else if (/SINGLE/i.test(activeSection) || part.endsWith('01')) subcat = 'Simplex Roller Chains (DIN 8187 / ISO 606)';

      const extraRates = [];
      if (mrpMetre) extraRates.push(`MRP/Metre: ₹${mrpMetre}`);
      if (mrpNo && mrpNo !== mrpMetre) extraRates.push(`MRP/10ft Box: ₹${mrpNo}`);
      const spares = spareItems.filter((i) => i.x >= 465 && mrpNo !== parsePriceNum(i.s)).map((i) => i.s).join(' / ');
      if (spares) extraRates.push(`Spares (CL/SZL): ${spares}`);

      products.push({
        partNumber: part,
        name: `Diamond ${part} Industrial Chain${descRaw ? ` (${descRaw})` : ''}`,
        brand: 'Diamond',
        categoryName: 'Roller Chains & Sprockets',
        subcategoryName: subcat,
        section: subcat,
        dimensions: [descRaw, ...extraRates].filter(Boolean).join(' • ') || part,
        mrp: primaryMrp,
        discountPercentage: standardDiscount,
        wholesalePrice: Math.round(primaryMrp * (1 - standardDiscount / 100)),
        image: SECTION_IMAGES['diamond-chain'],
        specifications: `${subcat}${descRaw ? ` • ${descRaw}` : ''}${extraRates.length ? ` • ${extraRates.join(' | ')}` : ''}`,
        inStock: true,
      });
    }
  }
  return products;
}

const BELT_CODE_TOKEN_REGEX = /^(?:MF3\s+(?:XP[ABCZ]|SP[ABCZ]|3V|5V|8V|[ABCDE])\s+\d+(?:\.\d+)?|(?:SP[ABCZ]X?|XP[ABCZ]|[358]VX?|AA|BB|CC|P[JKLM]|[ABCDE]X?|1[1357]A|20A|[MT]X|QX?)\s*\d+(?:\.\d+)?|\d+X\d+X\d+|[QR]\d+[A-Z0-9]*|FHP\s*\d{3,4})$/i;

async function extractBeltsFromPages(pages, brand = 'JK Fenner', standardDiscount = 25) {
  const products = [];
  const seen = new Set();
  const skipLine = /^(Price List|15th April|\+91|MONEY|Gain more|JK Transpower|all general|satisfactory|selection|different|Minimum size|Note:|Local Taxes|All prices|HSN Code|Apple Enterprise|PADDY|RUBBER|BRANCHES:|Corporate|Khivraj|480,|Tel:|Email:|Web:|Registered|3,|Kochadai|Fax:|PIX TRANSMISSIONS|REGISTERED OFFICE|W\.e\.f\.|Ref\.:|•|\(13 x|\(17 x|\(22 x|\(32 x|\(38 x|\(9\.7|\(15\.8|\(25\.4|\(Mfg\.)/i;

  for (const pg of pages) {
    for (const row of pg.rows) {
      const fullLine = row.items.map((i) => i.s).join(' ').trim();
      if (!fullLine || skipLine.test(fullLine)) continue;

      // Expand any merged "CODE PRICE" text items (e.g. "SPC 12500 11881.00") into separate tokens
      const items = [];
      for (const rawIt of row.items) {
        const inlinePair = rawIt.s.trim().match(/^((?:MF3\s+(?:XP[ABCZ]|SP[ABCZ]|3V|5V|8V|[ABCDE])|SP[ABCZ]X?|XP[ABCZ]|[358]VX?|AA|BB|CC|P[JKLM]|[ABCDE]X?)\s+\d+(?:\.\d+)?)\s+(\d+(?:\.\d{1,2})?)$/i);
        if (inlinePair) {
          items.push({ x: rawIt.x, s: inlinePair[1] });
          items.push({ x: rawIt.x + 40, s: inlinePair[2] });
        } else {
          items.push(rawIt);
        }
      }

      let i = 0;
      while (i < items.length) {
        const tok = items[i].s.trim();
        let code = '';
        let cursor = i + 1;

        if (BELT_CODE_TOKEN_REGEX.test(tok)) {
          code = tok.replace(/\s+/g, ' ').toUpperCase();
        } else if (/^\d{4}$/.test(tok) && cursor < items.length && parsePriceNum(items[cursor].s) !== null && parsePriceNum(items[cursor].s) > 0) {
          // FHP 4-digit code like "2170  95"
          code = tok;
        } else if (/^(?:SP[ABCZ]X?|XP[ABCZ]|[358]VX?|AA|BB|CC|P[JKLM]|[ABCDE]X?)$/i.test(tok) && cursor < items.length && /^\d+(?:\.\d+)?$/.test(items[cursor].s.trim())) {
          // Split code token like "SPA" + "1450"
          code = `${tok.toUpperCase()} ${items[cursor].s.trim()}`;
          cursor++;
        }

        if (!code) {
          i++;
          continue;
        }

        // Gather subsequent tokens belonging to this belt entry until next belt code or huge x-gap
        const trailing = [];
        let lastX = items[cursor - 1].x;
        while (cursor < items.length) {
          const nextTok = items[cursor].s.trim();
          const gap = items[cursor].x - lastX;
          if (gap > 140) break;
          if (BELT_CODE_TOKEN_REGEX.test(nextTok)) break;
          if (/^(?:SP[ABCZ]X?|XP[ABCZ]|[358]VX?|AA|BB|CC|P[JKLM]|[ABCDE]X?)$/i.test(nextTok)) break;
          if (/^\d{4}$/.test(nextTok) && trailing.length >= 1) break;
          trailing.push(nextTok);
          lastX = items[cursor].x;
          cursor++;
        }

        // Last numeric token in trailing is MRP; preceding numbers are pitch length / alt size
        let mrp = 0;
        let mrpIdx = -1;
        for (let t = trailing.length - 1; t >= 0; t--) {
          const n = parsePriceNum(trailing[t]);
          if (n !== null && n > 0) {
            mrp = n;
            mrpIdx = t;
            break;
          }
        }

        if (mrp > 0) {
          const key = code.replace(/\s+/g, '');
          if (!seen.has(key)) {
            seen.add(key);
            const extraInfo = trailing.slice(0, mrpIdx).filter(Boolean);
            const dims = extraInfo.length > 0 ? `Pitch / Size: ${extraInfo.join(' • ')}` : `${brand} ${code}`;
            const { subcat, catName, img } = classifyBeltItem(code, brand);
            const wholesale = Math.round(mrp * (1 - standardDiscount / 100));
            const partNumber = brand === 'PIX' ? code : `Fenner ${code}`;
            const prodName = brand === 'PIX' ? `PIX ${code} (${subcat})` : `JK Fenner ${code} (${subcat})`;

            products.push({
              partNumber,
              name: prodName,
              brand,
              categoryName: catName,
              subcategoryName: subcat,
              section: subcat,
              dimensions: dims,
              mrp,
              discountPercentage: standardDiscount,
              wholesalePrice: wholesale,
              image: img,
              specifications: `${brand} Official Price List • ${subcat} • ${dims}`,
              inStock: true,
            });
          }
        }
        i = cursor;
      }
    }
  }
  return products;
}

// =========================================================================
// TEXT-BASED EXTRACTORS (for client-extracted text or secondary fallback)
// =========================================================================

// 1. TIMKEN BEARINGS EXTRACTOR (Text Fallback)
export function extractTimkenProducts(text, standardDiscount = 48) {
  const products = [];
  const lines = String(text || '').split(/\r?\n/).map((l) => l.trim()).filter(Boolean);
  const seen = new Set();

  for (const line of lines) {
    if (/^(Market Part Number|Printed in India|Terms|•|Timken|CIN|Regional|North|Tel|Email|www)/i.test(line)) continue;
    const m = line.match(/^([A-Z0-9][A-Z0-9\/\.\-\(\)\s]+?)\s+([\d,]+(?:\.\d{2})?)$/i);
    if (m) {
      const part = m[1].trim();
      const price = parseFloat(m[2].replace(/,/g, ''));
      if (part && price > 0 && !seen.has(part.toUpperCase()) && !/^(Number|Part|Page|MRP)$/i.test(part)) {
        seen.add(part.toUpperCase());
        const { subcat, img } = classifyTimkenBearing(part);
        products.push({
          partNumber: part,
          name: `Timken ${part} Tapered / Deep Groove Bearing`,
          brand: 'Timken',
          categoryName: 'Industrial Bearings',
          subcategoryName: subcat,
          section: subcat,
          dimensions: `Official Timken Part ${part}`,
          mrp: price,
          discountPercentage: standardDiscount,
          wholesalePrice: Math.round(price * (1 - standardDiscount / 100)),
          image: img,
          specifications: `Timken Genuine Authenticity Guaranteed • Part: ${part}`,
          inStock: true,
        });
      }
    }
  }
  return products;
}

// 2. FAG SCHAEFFLER BEARINGS EXTRACTOR (Text Fallback)
export function extractFagProducts(text, standardDiscount = 48) {
  const products = [];
  const lines = String(text || '').split(/\r?\n/).map((l) => l.trim()).filter(Boolean);
  const seen = new Set();
  const itemRegex = /([A-Z0-9\/\.\-]+(?:-TVH|-TVPB|-XL|-2Z|-C3|-K|-M|-A)*)\s+([\d,]+(?:\.\d{2})|\*\*)/g;

  for (const line of lines) {
    if (line.includes('Article') && line.includes('MRP')) continue;
    if (line.includes('Maximum Retail Price') || line.includes('Valid from')) continue;
    let match;
    while ((match = itemRegex.exec(line)) !== null) {
      const part = match[1].trim();
      const rawVal = match[2].trim();
      const isPor = rawVal === '**';
      const price = isPor ? 0 : parseFloat(rawVal.replace(/,/g, ''));
      if (part && (price > 0 || isPor) && !seen.has(part.toUpperCase()) && part.length >= 3 && !part.startsWith('Price') && !part.startsWith('Page')) {
        seen.add(part.toUpperCase());
        const { subcat, img } = classifyFagBearing(part);
        products.push({
          partNumber: part,
          name: `FAG ${part} Precision Bearing`,
          brand: 'FAG',
          categoryName: 'Industrial Bearings',
          subcategoryName: subcat,
          section: subcat,
          dimensions: `FAG Item Code ${part}${isPor ? ' • POR (**)' : ''}`,
          mrp: price,
          discountPercentage: standardDiscount,
          wholesalePrice: price > 0 ? Math.round(price * (1 - standardDiscount / 100)) : 0,
          image: img,
          specifications: `FAG Schaeffler Imported Bearing • Article: ${part}${isPor ? ' • Price on Request (**)' : ''}`,
          inStock: true,
        });
      }
    }
  }
  return products;
}

// 3. DIAMOND ROLLER CHAINS EXTRACTOR (Text Fallback)
export function extractDiamondProducts(text, standardDiscount = 48) {
  const products = [];
  const lines = String(text || '').split(/\r?\n/).map((l) => l.trim()).filter(Boolean);
  const seen = new Set();

  for (const line of lines) {
    const tabParts = line.split(/\t+|\s{2,}/).map((s) => s.trim()).filter(Boolean);
    let part = '';
    let dims = '';
    let price = 0;

    if (tabParts.length >= 2 && /^([ABCD]|SP|BL|LL|DL|X[DQ])[0-9A-Z\s]+$/i.test(tabParts[0])) {
      part = tabParts[0].toUpperCase();
      const dimParts = [];
      for (let i = 1; i < tabParts.length; i++) {
        const cleanNum = tabParts[i].replace(/,/g, '');
        if (/^\d+(\.\d{1,2})?$/.test(cleanNum) && parseFloat(cleanNum) >= 15) {
          price = parseFloat(cleanNum);
          break;
        }
        dimParts.push(tabParts[i]);
      }
      dims = dimParts.join(' • ');
    }

    if (part && price > 0) {
      const key = `${part}::${dims.toLowerCase()}`;
      if (!seen.has(key)) {
        seen.add(key);
        const isDuplex = part.endsWith('02') || part.endsWith('2');
        const isTriplex = part.endsWith('03') || part.endsWith('3');
        let subcat = 'Simplex Roller Chains (DIN 8187 / ISO 606)';
        if (isTriplex) subcat = 'Triplex Roller Chains (Heavy Transmission)';
        else if (isDuplex) subcat = 'Duplex Roller Chains (Double Strand)';

        products.push({
          partNumber: part,
          name: `Diamond ${part} Industrial Roller Chain (${dims || 'Standard Pitch'})`,
          brand: 'Diamond',
          categoryName: 'Roller Chains & Sprockets',
          subcategoryName: subcat,
          section: subcat,
          dimensions: dims || part,
          mrp: price,
          discountPercentage: standardDiscount,
          wholesalePrice: Math.round(price * (1 - standardDiscount / 100)),
          image: SECTION_IMAGES['diamond-chain'],
          specifications: `Pitch & Width: ${dims || part} • Heat-treated alloy pins with shot-peened plates`,
          inStock: true,
        });
      }
    }
  }
  return products;
}

// 4. NBC BEARINGS EXTRACTOR (Text Fallback)
export function extractNbcProducts(text, standardDiscount = 48) {
  const products = [];
  const lines = String(text || '').split(/\r?\n/).map((l) => l.trim()).filter(Boolean);
  const seen = new Set();

  for (const line of lines) {
    const m = line.match(/^([A-Z0-9\/\+\-\.\(\)\s]+?)\s+(\d+(?:\.\d{2})|POR)(?:\s+(\d+))?$/i);
    if (m) {
      const part = m[1].trim();
      const isPor = /^POR$/i.test(m[2]);
      const price = isPor ? 0 : parseFloat(m[2]);
      const packQty = m[3] || '';
      if (part && (price > 0 || isPor) && !seen.has(part.toUpperCase()) && !/^(Bearing Size|EFECTIVE|EFFECTIVE|MAXIMUM)/i.test(part)) {
        seen.add(part.toUpperCase());
        const { subcat, img } = classifyNbcBearing(part);
        products.push({
          partNumber: `NBC ${part}`,
          name: `NBC ${part} Bearing`,
          brand: 'NBC',
          categoryName: 'Industrial Bearings',
          subcategoryName: subcat,
          section: subcat,
          dimensions: packQty ? `NBC Series ${part} • Pack Qty: ${packQty}` : `NBC Standard Series ${part}`,
          mrp: price,
          discountPercentage: standardDiscount,
          wholesalePrice: price > 0 ? Math.round(price * (1 - standardDiscount / 100)) : 0,
          image: img,
          specifications: `NBC Official Factory Packaged Component • Designation: ${part}${packQty ? ` • Pack Qty: ${packQty}` : ''}${isPor ? ' • Price on Request (POR)' : ''}`,
          inStock: true,
        });
      }
    }
  }
  return products;
}

// 5. JK FENNER & PIX BELTS EXTRACTOR (Multi-Column Text Fallback)
export function extractFennerProducts(text, standardDiscount = 25, brand = 'JK Fenner') {
  const products = [];
  const lines = String(text || '').split(/\r?\n/).map((l) => l.trim()).filter(Boolean);
  const seen = new Set();

  const skipLineRegex =
    /^(Price List|15th April|\+91|MONEY|Gain more|V-Belts|.*JK Transpower|all general|satisfactory|selection|different|120"|Minimum|Note:|Local Taxes|All prices|HSN Code|Apple Enterprise|PADDY|RUBBER|Ahmedabad:|Bangalore:|Indore:|Jaipur:|Kanpur:|Kochi:|Kolkata:|Ludhiana:|Madurai:|Navi Mumbai:|New Delhi:|Hyderabad:|BRANCHES:|Corporate|Khivraj|480,|Tel:|Email:|Web:|Registered|3,|Kochadai|Fax:|APRIL\/|--\s*\d+\s+of\s+\d+\s*--|0$|PIX TRANSMISSIONS|W\.e\.f\.|Ref\.:)/i;

  // Global multi-column belt pattern on a single line
  const multiBeltRegex = /\b((?:MF3\s+XP[ABCZ]\s+\d+(?:\.\d+)?|(?:SP[ABCZ]X?|XP[ABCZ]|[358]VX?|AA|BB|CC|P[JKLM]|[ABCDE]X?|1[1357]A|20A|[MT]X)\s*\d+(?:\.\d+)?|[QR]\d+[A-Z0-9]*|\d{4}))\s+(?:[A-Z0-9\-]+\s+[\d\.]+\s+\d+\s+|\d{3,5}\s+)?(\d+(?:\.\d{1,2})?)\b/gi;

  for (const line of lines) {
    if (skipLineRegex.test(line)) continue;

    let matchedAny = false;
    let match;
    multiBeltRegex.lastIndex = 0;
    while ((match = multiBeltRegex.exec(line)) !== null) {
      const part = match[1].replace(/\s+/g, ' ').toUpperCase().trim();
      const mrp = parseFloat(match[2]);
      if (part && mrp > 0) {
        matchedAny = true;
        const key = part.replace(/\s+/g, '');
        if (!seen.has(key)) {
          seen.add(key);
          const { subcat, catName, img } = classifyBeltItem(part, brand);
          const wholesale = Math.round(mrp * (1 - standardDiscount / 100));
          const partNumber = brand === 'PIX' ? part : `Fenner ${part}`;
          const prodName = brand === 'PIX' ? `PIX ${part} (${subcat})` : `JK Fenner ${part} (${subcat})`;

          products.push({
            partNumber,
            name: prodName,
            brand,
            categoryName: catName,
            subcategoryName: subcat,
            section: subcat,
            dimensions: `${brand} ${part}`,
            mrp,
            discountPercentage: standardDiscount,
            wholesalePrice: wholesale,
            image: img,
            specifications: `${brand} Official Price List • ${subcat} • ${part}`,
            inStock: true,
          });
        }
      }
    }

    if (!matchedAny) {
      const m2 = line.match(/^([A-Z0-9][A-Z0-9\.\-\/]{1,20})\s+(\d+(?:\.\d+)?)$/i);
      if (m2) {
        const part = m2[1].toUpperCase();
        const mrp = parseFloat(m2[2]);
        const key = part.replace(/\s+/g, '');
        if (mrp > 0 && !seen.has(key)) {
          seen.add(key);
          const { subcat, catName, img } = classifyBeltItem(part, brand);
          products.push({
            partNumber: brand === 'PIX' ? part : `Fenner ${part}`,
            name: brand === 'PIX' ? `PIX ${part} (${subcat})` : `JK Fenner ${part} (${subcat})`,
            brand,
            categoryName: catName,
            subcategoryName: subcat,
            section: subcat,
            dimensions: `${brand} ${part}`,
            mrp,
            discountPercentage: standardDiscount,
            wholesalePrice: Math.round(mrp * (1 - standardDiscount / 100)),
            image: img,
            specifications: `${brand} Official Price List • ${subcat} • ${part}`,
            inStock: true,
          });
        }
      }
    }
  }
  return products;
}

// 6. NTN BEARINGS EXTRACTOR (Text Fallback)
export function extractNtnProducts(text, standardDiscount = 48) {
  const products = [];
  const lines = String(text || '').split(/\r?\n/).map((l) => l.trim()).filter(Boolean);
  const seen = new Set();
  const colRegex = /\d+\s+([A-Z0-9\/\.\-#]+(?:LLU|ZZ|JRX|C3|C4|NR|2AS|5K|1K|U1)*)\s+([\d,]+)/gi;

  for (const line of lines) {
    if (line.includes('Bearing No.') || line.includes('Industrial Price')) continue;
    let match;
    while ((match = colRegex.exec(line)) !== null) {
      const part = match[1].trim();
      const price = parseFloat(match[2].replace(/,/g, ''));
      if (part && price > 0 && !seen.has(part.toUpperCase()) && part.length >= 3 && !part.startsWith('Tel')) {
        seen.add(part.toUpperCase());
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
          discountPercentage: standardDiscount,
          wholesalePrice: Math.round(price * (1 - standardDiscount / 100)),
          image: img,
          specifications: `NTN Precision Ball Bearing Unit • Designation: ${part}`,
          inStock: true,
        });
      }
    }
  }
  return products;
}

// 7. SKF BEARINGS EXTRACTOR (Text Fallback)
export function extractSkfProducts(text, standardDiscount = 10) {
  const products = [];
  const seen = new Set();
  const lines = String(text || '').split(/\r?\n/).map((l) => l.trim()).filter(Boolean);

  // First try single-line paired extraction ("6205-2RSH  520.00" or "6205-2RSH  Deep Groove  520")
  for (const line of lines) {
    if (/^(page|skf|designation|product|mrp|note|total|edition|do not|recommended|approved|\(not to)/i.test(line)) continue;
    const m = line.match(/^([A-Z0-9][A-Z0-9\/\.\-\+\s]{1,28}?)\s+(?:INR|Rs\.?|₹)?\s*([\d,]+(?:\.\d{1,2})?|\*\*\*)\s*(?:\^|\/-)?$/i);
    if (m) {
      const part = m[1].trim();
      const isPor = m[2] === '***';
      const price = isPor ? 0 : parseFloat(m[2].replace(/,/g, ''));
      if (part && (price >= 20 || isPor) && !/^\d{1,3}$/.test(part) && !seen.has(part.toUpperCase())) {
        seen.add(part.toUpperCase());
        const { subcat, img } = classifySkfBearing(part);
        products.push({
          partNumber: `SKF ${part}`,
          name: `SKF ${part} Industrial Bearing`,
          brand: 'SKF',
          categoryName: 'Industrial Bearings',
          subcategoryName: subcat,
          section: subcat,
          dimensions: `SKF Designation ${part}${isPor ? ' • POR (***)' : ''}`,
          mrp: price,
          discountPercentage: standardDiscount,
          wholesalePrice: price > 0 ? Math.round(price * (1 - standardDiscount / 100)) : 0,
          image: img,
          specifications: `SKF Authenticate QR Verified Precision Bearing • Designation: ${part}${isPor ? ' • Price on Request (***)' : ''}`,
          inStock: true,
        });
      }
    }
  }

  return products;
}

// 8. MOTORS & GEARS EXTRACTOR (Siemens, ABB, Crompton, Bharat Bijlee, Shanthi Gears, Vignesh Gears)
export function extractMotorsAndGears(text, brand, standardDiscount = 48) {
  const products = [];
  // Normalize wrapped decimals like "118,000.0\n0" -> "118,000.00"
  const normalizedText = String(text || '').replace(/(\d[\d,]*\.\d)\s*\r?\n\s*(\d)\b/g, '$1$2');
  const lines = normalizedText.split(/\r?\n/).map((l) => l.trim()).filter(Boolean);
  const seen = new Set();

  const headerPrefixes = /^(STANDARDS:|BRAND:|TAXATION:|DISPATCH:|VERIFICATION:|BALUMUNI|SIEMENS INDUSTRIAL|ABB LTD|CROMPTON GREAVES|BHARAT BIJLEE|SHANTHI GEARS|VIGNESH GEARS|Official |Part Number)/i;
  const partStartRegex = /^(Siemens\s+1LE7|ABB\s+M2BAX|CG\s+[\d\.]+|BB\s+Synchrovert|Shanthi\s+(?:Worm|Helical|Bevel)|Vignesh\s+(?:Spur|Helical|Bevel|Internal)|Shanthi$|Vignesh$)/i;

  for (let i = 0; i < lines.length; i++) {
    const line = lines[i];
    // Skip net rate lines ("48% 18,720.00") when list MRP is on preceding line
    if (/^\d+%\s+[\d,]+\.\d{2}$/.test(line)) continue;
    const priceMatch = line.match(/([\d,]+\.\d{2})(?:\s+\d+%\s+[\d,]+\.\d{2})?/);
    if (priceMatch) {
      const price = parseFloat(priceMatch[1].replace(/,/g, ''));
      if (price >= 500) {
        let partCandidate = '';
        let descCandidate = '';
        // Scan BACKWARDS from i - 1 so we match the NEAREST product header, not an earlier row!
        for (let j = i - 1; j >= Math.max(0, i - 15); j--) {
          const prev = lines[j];
          if (headerPrefixes.test(prev)) continue;
          if (partStartRegex.test(prev)) {
            const nextLine = lines[j + 1] || '';
            const isWrappedPart = /^(\d+(?:\.\d+)?kW|[\d\.]+["']|\d+:\d+|\d+T|Bevel-Helical|\d+M(?:\s+\d+T)?)/i.test(nextLine);
            partCandidate = isWrappedPart ? `${prev} ${nextLine}`.trim() : prev;
            // For CG lines like "CG 2.2kW-4P Crompton 2.2 kW..." split part code cleanly
            const cgInline = partCandidate.match(/^(CG\s+[\d\.]+kW-\d+P)\s+(.+)$/i);
            if (cgInline) {
              partCandidate = cgInline[1].trim();
              descCandidate = `${cgInline[2]} ${lines.slice(j + 1, i).join(' ')}`.trim();
            } else {
              const descStart = isWrappedPart ? j + 2 : j + 1;
              descCandidate = lines.slice(descStart, i).join(' ').trim() || partCandidate;
            }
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
            name: `${brand} ${partCandidate} - ${descCandidate}`.slice(0, 140),
            brand,
            categoryName: catName,
            subcategoryName: subName,
            section: subName,
            dimensions: descCandidate.slice(0, 120) || `Official ${brand} Technical Frame Schedule`,
            mrp: price,
            discountPercentage: standardDiscount,
            wholesalePrice: Math.round(price * (1 - standardDiscount / 100)),
            image: BRAND_DEFAULT_IMAGES[brand] || '/bannerImages/siemens.jpg',
            specifications: `${descCandidate} • 100% Genuine Factory Warranty`,
            inStock: true,
          });
        }
      }
    }
  }

  return products;
}

// 9. GENERIC TABULAR FALLBACK EXTRACTOR FOR ANY USER-UPLOADED PDF
export function extractGenericTabularProducts(text, brand, standardDiscount = 48, originalName = 'Catalog.pdf') {
  const products = [];
  const lines = String(text || '').split(/\r?\n/).map((l) => l.trim()).filter(Boolean);
  const seen = new Set();
  const stopWords = /^(page|tel|fax|email|web|ref|date|total|gst|taxation|dispatch|hsn|hours|verification|standards|brand|balumuni|ratio|efficiency|frame|speed|sl|no|sr|s\.no|mrp|price|rate|item|product|description|part|code|discount|terms|conditions)$/i;
  const headerLineRegex = /^(sl\.?\s*no|sr\.?\s*no|part\s*(no|number|#)|item\s*(code|name)|product\s*name|description|mrp|price\s*list|page\s*\d+|--\s*\d+\s+of\s+\d+\s*--)/i;

  const pushProduct = (part, name, price, specs = '') => {
    const cleanPart = String(part || '').trim();
    if (!cleanPart || cleanPart.length < 2 || cleanPart.length > 64 || stopWords.test(cleanPart)) return;
    const key = cleanPart.toLowerCase();
    if (seen.has(key)) return;
    seen.add(key);

    const mrpVal = Number(price) || 0;
    const wholesale = mrpVal > 0 ? Math.round(mrpVal * (1 - standardDiscount / 100)) : 0;
    products.push({
      partNumber: cleanPart,
      name: name || (brand && brand !== 'General' ? `${brand} ${cleanPart}` : cleanPart),
      brand: brand || 'General',
      categoryName: 'Extracted Industrial Catalog',
      subcategoryName: `${brand && brand !== 'General' ? brand : 'Catalog'} Items`,
      section: `${brand && brand !== 'General' ? brand : 'Catalog'} Items`,
      dimensions: specs || `Extracted from ${originalName}`,
      mrp: mrpVal,
      discountPercentage: standardDiscount,
      wholesalePrice: wholesale,
      image: BRAND_DEFAULT_IMAGES[brand] || SECTION_IMAGES['bearing-timken'],
      specifications: specs || `Manufacturer Part: ${cleanPart} • Extracted from ${originalName}`,
      inStock: true,
    });
  };

  // Pass 1: Structured multi-column / line-end price rows
  for (const line of lines) {
    if (headerLineRegex.test(line)) continue;

    // Split by tabs or 2+ spaces first (preserves table columns)
    const cols = line.split(/\t+|\s{2,}/).map((c) => c.trim()).filter(Boolean);
    if (cols.length >= 2) {
      let priceVal = 0;
      let priceColIdx = -1;
      for (let i = cols.length - 1; i >= 1; i--) {
        const cleaned = cols[i].replace(/^(?:INR|Rs\.?|₹)\s*/i, '').replace(/\s*\/-$/, '').replace(/,/g, '').trim();
        if (/^\d+(?:\.\d{1,2})?$/.test(cleaned)) {
          const n = parseFloat(cleaned);
          if (n > 0 && n <= 10000000) {
            priceVal = n;
            priceColIdx = i;
            break;
          }
        }
      }

      if (priceColIdx >= 1 && priceVal > 0) {
        const startIdx = /^\d{1,4}[\.\)]?$/.test(cols[0]) && cols.length >= 3 ? 1 : 0;
        const partToken = cols[startIdx];
        const descCols = cols.slice(startIdx + 1, priceColIdx);
        const descText = descCols.join(' • ');
        const fullName = descText
          ? `${brand && brand !== 'General' ? `${brand} ` : ''}${partToken} - ${descText}`.slice(0, 140)
          : `${brand && brand !== 'General' ? `${brand} ` : ''}${partToken}`;
        pushProduct(partToken, fullName, priceVal, descText);
        continue;
      }
    }

    // Single-line pattern: optional serial #, part code, optional middle text, trailing price
    const lineMatch = line.match(
      /^(?:\d{1,4}[\.\)]\s+)?([A-Z0-9][A-Z0-9\/\.\-\+]{1,28})(?:\s+(.+?))?\s+(?:INR|Rs\.?|₹)?\s*([\d,]+(?:\.\d{1,2})?)\s*(?:\/-)?$/i
    );
    if (lineMatch) {
      const part = lineMatch[1].trim();
      const midDesc = (lineMatch[2] || '').trim();
      const price = parseFloat(lineMatch[3].replace(/,/g, ''));
      if (price > 0 && !/^\d+$/.test(part)) {
        const fullName = midDesc
          ? `${brand && brand !== 'General' ? `${brand} ` : ''}${part} - ${midDesc}`.slice(0, 140)
          : `${brand && brand !== 'General' ? `${brand} ` : ''}${part} Industrial Component`;
        pushProduct(part, fullName, price, midDesc);
        continue;
      }
    }

    // Inline multi-pair pattern (e.g. two columns on one PDF line)
    const rowRegex = /\b([A-Z0-9\/\.\-]+(?:[\s\-][A-Z0-9\/\.\-]+)?)\s+(?:INR|Rs\.?|₹)?\s*([\d,]+(?:\.\d{2})?)\b/gi;
    let match;
    while ((match = rowRegex.exec(line)) !== null) {
      const part = match[1].trim();
      const price = parseFloat(match[2].replace(/,/g, ''));
      if (part && price > 0) {
        pushProduct(part, `${brand && brand !== 'General' ? `${brand} ` : ''}${part} Industrial Component`, price);
      }
    }
  }

  // Pass 2: If no priced rows matched at all (e.g., technical specification / non-MRP PDF), extract catalog item lines
  if (products.length === 0) {
    for (const line of lines) {
      if (headerLineRegex.test(line) || line.length < 4 || line.length > 160) continue;
      if (/^(note|terms|conditions|copyright|all rights|address|phone|email|http|www\.|gstin|cin)/i.test(line)) continue;
      const tokens = line.split(/\s+/);
      const first = tokens[0];
      if (/[A-Z0-9]/i.test(first) && tokens.length >= 1 && !stopWords.test(first)) {
        const part = first.length >= 2 && /[0-9]/.test(first) ? first : `ITEM-${products.length + 1}`;
        pushProduct(part, line.slice(0, 140), 0, line);
      }
    }
  }

  return products;
}

// MAIN ENTRY POINT FOR PARSING ANY PDF CATALOG
export async function parseAnyPdfCatalog(filePath, originalName, directText = '', customDiscount = null, customBrand = null) {
  let rawText = directText || '';
  let documentTitle = (originalName || 'Industrial Catalog').replace(/\.pdf$/i, '');
  let detectedBrand = customBrand ? customBrand.trim() : 'General';
  let pages = [];

  if (filePath && fs.existsSync(filePath)) {
    try {
      pages = await extractPagesWithCoordinates(filePath);
    } catch (coordErr) {
      console.warn('[PDF Coordinate Extract Warning]', coordErr.message);
    }
    if (!rawText) {
      try {
        const dataBuffer = fs.readFileSync(filePath);
        const { PDFParse } = await import('pdf-parse');
        const parser = new PDFParse({ data: dataBuffer });
        const info = await parser.getInfo();
        const textResult = await parser.getText();
        rawText = textResult.text || '';
        await parser.destroy();
        if (info.info?.Title) {
          documentTitle = info.info.Title;
        }
      } catch (err) {
        console.warn('[PDF Parse Error] Failed reading PDF:', err.message);
      }
    }
  }

  if (!rawText && pages.length > 0) {
    rawText = pages.map((p) => p.rows.map((r) => r.items.map((i) => i.s).join('  ')).join('\n')).join('\n');
  }

  const upperText = (rawText || '').toUpperCase();
  const upperName = (originalName || '').toUpperCase();

  // Detect Brand if not explicitly specified
  if (!customBrand) {
    if (upperText.includes('PIX TRANSMISSIONS') || upperText.includes('PIX-INDUSTRIAL') || upperName.includes('PIX')) {
      detectedBrand = 'PIX';
    } else if (upperText.includes('TIMKEN') || upperName.includes('TIMKEN')) {
      detectedBrand = 'Timken';
    } else if (upperText.includes('SKF') || upperName.includes('SKF')) {
      detectedBrand = 'SKF';
    } else if (upperText.includes('NBC') || upperName.includes('NBC')) {
      detectedBrand = 'NBC';
    } else if (upperText.includes('FAG') || upperName.includes('FAG')) {
      detectedBrand = 'FAG';
    } else if (upperText.includes('FENNER') || upperName.includes('FENNER')) {
      detectedBrand = 'JK Fenner';
    } else if (upperText.includes('DIAMOND') || upperName.includes('DIAMOND')) {
      detectedBrand = 'Diamond';
    } else if (upperText.includes('NTN') || upperName.includes('NTN')) {
      detectedBrand = 'NTN';
    } else if (upperText.includes('SIEMENS') || upperName.includes('SIEMENS')) {
      detectedBrand = 'Siemens';
    } else if (upperText.includes('ABB') || upperName.includes('ABB')) {
      detectedBrand = 'ABB';
    } else if (upperText.includes('CROMPTON') || upperName.includes('CROMPTON')) {
      detectedBrand = 'Crompton';
    } else if (upperText.includes('BHARAT') || upperText.includes('BIJLEE') || upperName.includes('BHARAT')) {
      detectedBrand = 'Bharat Bijlee';
    } else if (upperText.includes('SHANTHI') || upperName.includes('SHANTHI')) {
      detectedBrand = 'Shanthi Gears';
    } else if (upperText.includes('VIGNESH') || upperName.includes('VIGNESH')) {
      detectedBrand = 'Vignesh Gears';
    }
  }

  // Official discount
  const defaultDiscount = detectedBrand === 'SKF' ? 10 : detectedBrand === 'JK Fenner' || detectedBrand === 'Fenner' ? 25 : 48;
  const standardDiscount = customDiscount !== null && customDiscount !== undefined && !isNaN(Number(customDiscount))
    ? Number(customDiscount)
    : defaultDiscount;

  let extractedProducts = [];
  let mainCategory = 'Industrial Components';
  const hasPages = pages.length > 0;

  // Dispatch to the matching coordinate-aware high-precision extractor (with text fallback)
  switch (detectedBrand) {
    case 'Timken':
      mainCategory = 'Industrial Bearings';
      extractedProducts = hasPages ? await extractTimkenFromPages(pages, standardDiscount) : [];
      if (extractedProducts.length === 0) extractedProducts = extractTimkenProducts(rawText, standardDiscount);
      break;
    case 'FAG':
      mainCategory = 'Industrial Bearings';
      extractedProducts = hasPages ? await extractFagFromPages(pages, standardDiscount) : [];
      if (extractedProducts.length === 0) extractedProducts = extractFagProducts(rawText, standardDiscount);
      break;
    case 'SKF':
      mainCategory = 'Industrial Bearings';
      extractedProducts = hasPages ? await extractSkfFromPages(pages, standardDiscount) : [];
      if (extractedProducts.length === 0) extractedProducts = extractSkfProducts(rawText, standardDiscount);
      break;
    case 'NBC':
      mainCategory = 'Industrial Bearings';
      extractedProducts = hasPages ? await extractNbcFromPages(pages, standardDiscount) : [];
      if (extractedProducts.length === 0) extractedProducts = extractNbcProducts(rawText, standardDiscount);
      break;
    case 'NTN':
      mainCategory = 'Industrial Bearings';
      extractedProducts = hasPages ? await extractNtnFromPages(pages, standardDiscount) : [];
      if (extractedProducts.length === 0) extractedProducts = extractNtnProducts(rawText, standardDiscount);
      break;
    case 'Diamond':
      mainCategory = 'Roller Chains & Sprockets';
      extractedProducts = hasPages ? await extractDiamondFromPages(pages, standardDiscount) : [];
      if (extractedProducts.length === 0) extractedProducts = extractDiamondProducts(rawText, standardDiscount);
      break;
    case 'JK Fenner':
    case 'Fenner':
      mainCategory = 'Bush Pulleys & Couplings';
      extractedProducts = hasPages ? await extractBeltsFromPages(pages, 'JK Fenner', standardDiscount) : [];
      if (extractedProducts.length === 0) extractedProducts = extractFennerProducts(rawText, standardDiscount, 'JK Fenner');
      break;
    case 'PIX':
      mainCategory = 'Power Transmission Belts';
      extractedProducts = hasPages ? await extractBeltsFromPages(pages, 'PIX', standardDiscount) : [];
      if (extractedProducts.length === 0) extractedProducts = extractFennerProducts(rawText, standardDiscount, 'PIX');
      break;
    case 'Siemens':
    case 'ABB':
    case 'Crompton':
    case 'Bharat Bijlee':
      mainCategory = 'Electric Motors';
      extractedProducts = extractMotorsAndGears(rawText, detectedBrand, standardDiscount);
      break;
    case 'Shanthi Gears':
    case 'Vignesh Gears':
      mainCategory = 'Gearboxes & Gears';
      extractedProducts = extractMotorsAndGears(rawText, detectedBrand, standardDiscount);
      break;
    default:
      if (upperText.includes('V-BELT') || upperText.includes('PIX')) {
        mainCategory = 'Power Transmission Belts';
        extractedProducts = hasPages ? await extractBeltsFromPages(pages, 'PIX', standardDiscount) : extractFennerProducts(rawText, standardDiscount, 'PIX');
      } else {
        extractedProducts = extractGenericTabularProducts(rawText, detectedBrand, standardDiscount, originalName);
      }
      break;
  }

  // If specialized extractor returned fewer than 3 items, try generic tabular fallback
  if (extractedProducts.length < 3 && rawText.length > 50) {
    const fallbackProducts = extractGenericTabularProducts(rawText, detectedBrand, standardDiscount, originalName);
    if (fallbackProducts.length > extractedProducts.length) {
      extractedProducts = fallbackProducts;
    }
  }

  const brandImage = BRAND_DEFAULT_IMAGES[detectedBrand] || '/bannerImages/pix.jpg';
  const categories = groupProductsIntoCategories(extractedProducts, mainCategory, brandImage);

  return {
    title: documentTitle || `${detectedBrand} Official Industrial Catalog`,
    brand: detectedBrand,
    discountPercentage: standardDiscount,
    categoryName: mainCategory,
    categories,
    totalCategories: categories.length,
    totalProducts: extractedProducts.length,
  };
}
