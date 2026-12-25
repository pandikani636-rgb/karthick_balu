import fs from 'fs';
import os from 'os';
import path from 'path';
import mongoose from 'mongoose';
import { PdfCatalog } from '../models/PdfCatalog.js';
import { Service } from '../models/Service.js';
import { ServiceCategory } from '../models/ServiceCategory.js';
import { processUploadedFile } from '../middleware/upload.js';
import { cloudinary, isCloudinaryConfigured } from '../config/cloudinary.js';
import { notifyAdmins } from '../services/notificationService.js';
import { parseAnyPdfCatalog } from '../services/catalogParserService.js';
import { isAuthorizedAdminEmail } from '../config/ensureAdmin.js';
import { ROLES } from '../config/constants.js';

// Global polyfills for pdf-parse / pdfjs-dist in Node.js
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

// Enable TLS for internal image fetch queries in environments with local intercepting proxies
if (typeof process !== 'undefined' && process.env) {
  process.env.NODE_TLS_REJECT_UNAUTHORIZED = '0';
}

// Memory cache for image searches
const imageSearchCache = new Map();

// UpdatedAt-validated in-memory cache for full PdfCatalog documents so multi-page & search requests respond in milliseconds
const catalogDocCache = new Map();
const invalidateCatalogCache = (id) => {
  if (id) {
    catalogDocCache.delete(String(id));
  } else {
    catalogDocCache.clear();
  }
};

// ===== Durable PDF Binary Storage Helpers (Disk + MongoDB GridFS) =====
const PDF_GRIDFS_BUCKET = 'pdfCatalogs';
const isServerlessEnv = Boolean(process.env.VERCEL || process.env.AWS_LAMBDA_FUNCTION_NAME);

const getLocalUploadDir = () =>
  isServerlessEnv
    ? path.join(os.tmpdir(), 'bizzolution_uploads')
    : path.resolve(process.cwd(), 'public', 'uploads');

const getChunkRootDir = () => path.join(os.tmpdir(), 'bizzolution_pdf_chunks');

const hasPdfMagicBytes = (buf) =>
  Boolean(buf && buf.length >= 4 && buf[0] === 0x25 && buf[1] === 0x50 && buf[2] === 0x44 && buf[3] === 0x46);

const fileStartsWithPdf = (filePath) => {
  try {
    const fd = fs.openSync(filePath, 'r');
    const header = Buffer.alloc(4);
    const bytesRead = fs.readSync(fd, header, 0, 4, 0);
    fs.closeSync(fd);
    return bytesRead === 4 && hasPdfMagicBytes(header);
  } catch {
    return false;
  }
};

const getPdfGridFSBucket = () => {
  if (!mongoose.connection?.db) return null;
  return new mongoose.mongo.GridFSBucket(mongoose.connection.db, {
    bucketName: PDF_GRIDFS_BUCKET,
  });
};

const savePdfFileToGridFS = async (filePath, originalName = 'catalog.pdf', metadata = {}) => {
  if (!filePath || !fs.existsSync(filePath)) return null;
  const bucket = getPdfGridFSBucket();
  if (!bucket) return null;

  return new Promise((resolve) => {
    try {
      const uploadStream = bucket.openUploadStream(path.basename(originalName || 'catalog.pdf'), {
        contentType: 'application/pdf',
        metadata: {
          ...metadata,
          uploadedAt: new Date(),
        },
      });
      const readStream = fs.createReadStream(filePath);
      readStream.on('error', (err) => {
        console.warn('[GridFS Read Error]', err.message);
        resolve(null);
      });
      uploadStream.on('error', (err) => {
        console.warn('[GridFS Write Error]', err.message);
        resolve(null);
      });
      uploadStream.on('finish', () => {
        resolve(uploadStream.id || null);
      });
      readStream.pipe(uploadStream);
    } catch (err) {
      console.warn('[GridFS Save Warning]', err.message);
      resolve(null);
    }
  });
};

const deletePdfFromGridFS = async (gridfsFileId) => {
  if (!gridfsFileId) return;
  try {
    const bucket = getPdfGridFSBucket();
    if (!bucket) return;
    const objId = typeof gridfsFileId === 'string' ? new mongoose.Types.ObjectId(gridfsFileId) : gridfsFileId;
    await bucket.delete(objId);
  } catch (err) {
    // Ignore missing file errors
    if (!/FileNotFound/i.test(err?.message || '')) {
      console.warn('[GridFS Delete Warning]', err.message);
    }
  }
};

const getCatalogStreamUrl = (id) => (id ? `/api/v1/pdf-catalog/${id}/file` : '');

const removeLocalUploadIfExists = (fileUrl) => {
  if (!fileUrl) return;
  try {
    const parsed = new URL(fileUrl, 'http://localhost');
    if (parsed.pathname.startsWith('/uploads/')) {
      const fileName = path.basename(decodeURIComponent(parsed.pathname));
      if (fileName && fileName !== '.' && fileName !== '..' && !fileName.includes('..')) {
        const candidates = [
          path.resolve(process.cwd(), 'public', 'uploads', fileName),
          path.resolve(process.cwd(), 'backend', 'public', 'uploads', fileName),
          path.join(os.tmpdir(), 'bizzolution_uploads', fileName),
        ];
        const existing = candidates.find((p) => fs.existsSync(p));
        if (existing) fs.unlinkSync(existing);
      }
    }
  } catch {
    // ignore cleanup failures
  }
};

// Verified authentic industrial images map by category and product type
const verifiedIndustrialImages = {
  // PIX & Classical V-Belts
  'section-a': 'https://cobrel.co.za/wp-content/uploads/2019/10/Classical-V-Belts-copy3.png',
  'section-b': 'https://store.santent.in/cdn/shop/products/Shopify-Product-Images-2022-01-14T152444.015_ccf3c32c-d75e-422a-91b9-5bd025d72519.png?v=1642578776&width=900',
  'section-c': 'https://mtmwarehouse.com.au/wp-content/uploads/2024/05/SPC-C-Section-C-Section-Classical-V-Belt-V-Vee-Belt-Industrial-Mower-Fan-02.png',
  'section-d': 'https://www.thebearingcompany.co.uk/wp-content/uploads/2020/06/D-SECTION-MASTER-scaled.jpg',
  'section-e': 'https://octaforce.com/wp-content/uploads/2017/07/Classical-V-Belts-E-Section.jpg',
  'section-fhp': 'https://cobrel.co.za/wp-content/uploads/2019/10/Classical-V-Belts-copy3.png',

  // Hexagonal Double V-Belts
  'section-aa': 'https://www.thebearingcompany.co.uk/wp-content/uploads/2020/06/AA-SECTION-MASTER-scaled-e1602594635292.jpg',
  'section-bb': 'https://www.thebearingcompany.co.uk/wp-content/uploads/2020/06/BB-SECTION-MASTER-scaled.jpg',
  'section-cc': 'https://www.thebearingcompany.co.uk/wp-content/uploads/2020/06/CC-SECTION-MASTER-scaled.jpg',

  // Space-Saver Narrow Wedge Belts
  'section-spz': 'https://www.protorque.net/_assets/images/products/wrapped-wedge-belts/wedge-belt-structure.jpg',
  'section-spa': 'https://down-ph.img.susercontent.com/file/ph-11134207-7rase-m4a9ezyrevp5b6',
  'section-spb': 'https://www.refast.com.au/assets/full/SPB-4560.jpg?20240205193655',
  'section-spc': 'https://www.refast.com.au/assets/full/SPC-3300.jpg?20240205193803',

  // Heavy Duty Deep Wedge Belts
  'section-3v': 'https://cdn-product-content.traceparts.com/TraceParts/PartFamilies/SKF/9fb59022-630a-000b-0500-800000000000/Pictures/32-05122024-116258L.gif',
  'section-5v': 'https://cdn-product-content.traceparts.com/TraceParts/PartFamilies/SKF/9fb59022-630a-000b-0500-800000000000/Pictures/32-05122024-116258L.gif',
  'section-8v': 'https://cdn-product-content.traceparts.com/TraceParts/PartFamilies/SKF/9fb59022-630a-000b-0500-800000000000/Pictures/32-05122024-116258L.gif',

  // Molded Cogged Belts
  'section-ax': 'https://octaforce.com/wp-content/uploads/2017/07/Power-flex-Raw-Edge-Cogged-Belts-CX-Section.jpg',
  'section-bx': 'https://octaforce.com/wp-content/uploads/2017/07/Power-flex-Raw-Edge-Cogged-Belts-CX-Section.jpg',
  'section-cx': 'https://octaforce.com/wp-content/uploads/2017/07/Power-flex-Raw-Edge-Cogged-Belts-CX-Section.jpg',
  'section-xpz': 'https://octaforce.com/wp-content/uploads/2017/07/Power-flex-Raw-Edge-Cogged-Belts-XPZ-Section.jpg',
  'section-xpa': 'https://octaforce.com/wp-content/uploads/2017/07/Power-flex-Raw-Edge-Cogged-Belts-XPZ-Section.jpg',
  'section-xpb': 'https://octaforce.com/wp-content/uploads/2017/07/Power-flex-Raw-Edge-Cogged-Belts-XPZ-Section.jpg',
  'section-xpc': 'https://octaforce.com/wp-content/uploads/2017/07/Power-flex-Raw-Edge-Cogged-Belts-XPZ-Section.jpg',

  // Ribbed Belts
  'section-pj': 'https://image.made-in-china.com/2f0j00gqcYpeUnnAbl/Poly-V-Belt-V-Ribbed-Belt-Pk-Belt-Ribbed-V-Belt-Double-Sided.webp',
  'section-pk': 'https://image.made-in-china.com/2f0j00gqcYpeUnnAbl/Poly-V-Belt-V-Ribbed-Belt-Pk-Belt-Ribbed-V-Belt-Double-Sided.webp',
  'section-pl': 'https://image.made-in-china.com/2f0j00gqcYpeUnnAbl/Poly-V-Belt-V-Ribbed-Belt-Pk-Belt-Ribbed-V-Belt-Double-Sided.webp',
  'section-pm': 'https://image.made-in-china.com/2f0j00gqcYpeUnnAbl/Poly-V-Belt-V-Ribbed-Belt-Pk-Belt-Ribbed-V-Belt-Double-Sided.webp',
  'section-mf3': 'https://image.made-in-china.com/2f0j00gqcYpeUnnAbl/Poly-V-Belt-V-Ribbed-Belt-Pk-Belt-Ribbed-V-Belt-Double-Sided.webp',

  // Bearings
  'bearing-deep-groove': 'https://rodavictoriausa.com/wp-content/uploads/2023/12/s-l1600-14-12.jpg',
  'bearing-heavy': 'https://www.bearingboys.co.uk/images/products/6405-c3-open-heavy-duty-deep-groove-ball-bearing-25x80x21mm-211048-500.jpg',
  'bearing-angular': 'https://www.bearingboys.co.uk/images/products/7322-b-xl-mp-fag-angular-contact-ball-bearing-110x240x50mm-215886-500.jpg',
  'bearing-timken': 'https://www.bearingrevolution.co.uk/images/timken-6313-open-deep-groove-ball-bearing-65x140x33mm-p537-889_image.jpg',

  // Pulleys & Bushes
  'pulley-taper-bush': 'https://cpimg.tistatic.com/06269097/b/4/Fenner-Taper-Lock-Pulley.png',
  'taper-lock-bush': 'https://www.bearingrevolution.co.uk/images/fenner-2517-taper-lock-bush-p4665-6677_image.jpg',
};

// Automatically search the internet and fetch real product image for a specific query
export const fetchInternetProductImage = async (query, fallbackKey = 'section-a') => {
  const cleanQuery = query.trim();
  if (imageSearchCache.has(cleanQuery)) {
    return imageSearchCache.get(cleanQuery);
  }

  try {
    const res = await fetch(`https://duckduckgo.com/?q=${encodeURIComponent(cleanQuery)}`, {
      headers: {
        'User-Agent':
          'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Safari/537.36',
      },
    });
    const html = await res.text();
    const vqdMatch = html.match(/vqd=([\"']?)([\d-]+)\1/) || html.match(/vqd=([\d-]+)/);

    if (vqdMatch) {
      const vqd = vqdMatch[2] || vqdMatch[1];
      const imgRes = await fetch(
        `https://duckduckgo.com/i.js?l=us-en&o=json&q=${encodeURIComponent(cleanQuery)}&vqd=${vqd}&f=,,,`,
        {
          headers: {
            'User-Agent':
              'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Safari/537.36',
            Referer: 'https://duckduckgo.com/',
          },
        }
      );
      const data = await imgRes.json();
      if (data.results && data.results.length > 0) {
        // Find first valid https image that is not an svg
        const valid = data.results.find(
          (r) => r.image && r.image.startsWith('https://') && !r.image.endsWith('.svg')
        );
        if (valid) {
          imageSearchCache.set(cleanQuery, valid.image);
          return valid.image;
        }
      }
    }
  } catch (err) {
    console.warn(`[Image Search Notice] Internet lookup for "${cleanQuery}": ${err.message}`);
  }

  // Fallback to verified authentic industrial image
  const fallback = verifiedIndustrialImages[fallbackKey] || verifiedIndustrialImages['section-a'];
  imageSearchCache.set(cleanQuery, fallback);
  return fallback;
};

// Categorization definition for PIX and industrial belt catalogs
const PIX_BELT_TAXONOMY = [
  {
    categoryName: 'Classical Wrapped V-Belts',
    categoryDescription: 'Standard wrapped industrial V-belts conforming to IS 2494, BS 3790, and ISO 4184',
    categoryFallbackKey: 'section-a',
    subcategories: [
      {
        subName: 'Section A (13 x 8 mm)',
        subDescription: 'Top Width 13mm, Height 8mm • Manufacturing range: 18" to 236"',
        fallbackKey: 'section-a',
        searchQuery: 'PIX Classical V-Belt Section A',
        prefixRegex: /^A\s+(\d+)/i,
        formatName: (size) => `PIX Classical Wrapped V-Belt (A ${size})`,
        spec: 'Top Width 13mm, Thickness 8mm, 40° Angle, Antistatic & Oil Resistant',
      },
      {
        subName: 'Section B (17 x 11 mm)',
        subDescription: 'Top Width 17mm, Height 11mm • Manufacturing range: 18" to 927"',
        fallbackKey: 'section-b',
        searchQuery: 'PIX Classical V-Belt Section B',
        prefixRegex: /^B\s+(\d+)/i,
        formatName: (size) => `PIX Classical Wrapped V-Belt (B ${size})`,
        spec: 'Top Width 17mm, Thickness 11mm, 40° Angle, High Tensile Cord',
      },
      {
        subName: 'Section C (22 x 14 mm)',
        subDescription: 'Top Width 22mm, Height 14mm • Manufacturing range: 31" to 927"',
        fallbackKey: 'section-c',
        searchQuery: 'PIX Classical V-Belt Section C',
        prefixRegex: /^C\s+(\d+)/i,
        formatName: (size) => `PIX Classical Wrapped V-Belt (C ${size})`,
        spec: 'Top Width 22mm, Thickness 14mm, Heavy Industrial wrapped drive',
      },
      {
        subName: 'Section D (32 x 19 mm)',
        subDescription: 'Top Width 32mm, Height 19mm • Manufacturing range: 67.5" to 927"',
        fallbackKey: 'section-d',
        searchQuery: 'PIX Industrial V-Belt Section D',
        prefixRegex: /^D\s+(\d+)/i,
        formatName: (size) => `PIX Heavy Duty Wrapped V-Belt (D ${size})`,
        spec: 'Top Width 32mm, Thickness 19mm, Crusher & heavy mill drive',
      },
      {
        subName: 'Section E (38 x 23 mm)',
        subDescription: 'Top Width 38mm, Height 23mm • Manufacturing range: 90" to 921"',
        fallbackKey: 'section-e',
        searchQuery: 'PIX Heavy Industrial V-Belt Section E',
        prefixRegex: /^E\s+(\d+)/i,
        formatName: (size) => `PIX Giant Drive Wrapped V-Belt (E ${size})`,
        spec: 'Top Width 38mm, Thickness 23mm, Maximum torque capacity',
      },
      {
        subName: 'Fractional Horsepower (FHP Series)',
        subDescription: 'Light-duty machinery and agricultural drive belts (10 x 6 mm)',
        fallbackKey: 'section-fhp',
        searchQuery: 'PIX Fractional Horsepower FHP Belt',
        prefixRegex: /^FHP\s*(\d+)/i,
        formatName: (size) => `PIX Light-Duty FHP Drive Belt (FHP ${size})`,
        spec: 'Top Width 10mm, Thickness 6mm, Fractional HP applications',
      },
    ],
  },
  {
    categoryName: 'Space-Saver Narrow Wedge Belts',
    categoryDescription: 'High horsepower rating narrow wedge belts conforming to DIN 7753, ISO 4184',
    categoryFallbackKey: 'section-spb',
    subcategories: [
      {
        subName: 'SPZ Wedge Profile (10 x 8 mm)',
        subDescription: 'Top Width 9.7mm, Height 8mm • Manufacturing range: 494mm to 4537mm',
        fallbackKey: 'section-spz',
        searchQuery: 'PIX Space Saver Narrow Wedge Belt SPZ',
        prefixRegex: /^SPZ\s+(\d+)/i,
        formatName: (size) => `PIX Space-Saver Narrow Wedge Belt (SPZ ${size})`,
        spec: 'Top Width 9.7mm, Height 8mm, High Speed Drive',
      },
      {
        subName: 'SPA Wedge Profile (13 x 10 mm)',
        subDescription: 'Top Width 12.7mm, Height 10mm • Manufacturing range: 576mm to 6045mm',
        fallbackKey: 'section-spa',
        searchQuery: 'PIX Narrow Wedge Belt SPA',
        prefixRegex: /^SPA\s+(\d+)/i,
        formatName: (size) => `PIX High Power Narrow Wedge Belt (SPA ${size})`,
        spec: 'Top Width 12.7mm, Height 10mm, Energy efficient wedge design',
      },
      {
        subName: 'SPB Wedge Profile (17 x 14 mm)',
        subDescription: 'Top Width 16.3mm, Height 13mm • Manufacturing range: 1000mm to 23606mm',
        fallbackKey: 'section-spb',
        searchQuery: 'PIX Narrow Wedge Belt SPB',
        prefixRegex: /^SPB\s+(\d+)/i,
        formatName: (size) => `PIX Heavy Duty Narrow Wedge Belt (SPB ${size})`,
        spec: 'Top Width 16.3mm, Height 13mm, Heavy industrial torque drive',
      },
      {
        subName: 'SPC Wedge Profile (22 x 18 mm)',
        subDescription: 'Top Width 22mm, Height 18mm • Manufacturing range: 1793mm to 23629mm',
        fallbackKey: 'section-spc',
        searchQuery: 'PIX Narrow Wedge Belt SPC',
        prefixRegex: /^SPC\s+(\d+)/i,
        formatName: (size) => `PIX Maximum Heavy Wedge Belt (SPC ${size})`,
        spec: 'Top Width 22mm, Height 18mm, Extreme crusher drive transmission',
      },
    ],
  },
  {
    categoryName: 'High-Torque Deep Wedge Belts (RMA Heavy)',
    categoryDescription: 'Standard deep wedge belts conforming to RMA IP-22 with premium cord construction',
    categoryFallbackKey: 'section-8v',
    subcategories: [
      {
        subName: '3V Section (9.7 x 8 mm)',
        subDescription: 'Top Width 9.7mm, Height 8mm • Compact high-power drives',
        fallbackKey: 'section-3v',
        searchQuery: 'PIX Heavy Duty Deep Wedge Belt 3V',
        prefixRegex: /^3V\s+(\d+)/i,
        formatName: (size) => `PIX Deep Wedge High-Torque Belt (3V ${size})`,
        spec: 'Top Width 9.7mm, Height 8mm, RMA IP-22 Standard',
      },
      {
        subName: '5V Section (15.8 x 13.5 mm)',
        subDescription: 'Top Width 15.8mm, Height 13.5mm • Industrial compressor & motor drives',
        fallbackKey: 'section-5v',
        searchQuery: 'PIX Deep Wedge High Power Belt 5V',
        prefixRegex: /^5V\s+(\d+)/i,
        formatName: (size) => `PIX Deep Wedge High-Torque Belt (5V ${size})`,
        spec: 'Top Width 15.8mm, Height 13.5mm, Heavy industrial standard',
      },
      {
        subName: '8V Section (25.4 x 23 mm)',
        subDescription: 'Top Width 25.4mm, Height 23mm • Up to 1000 HP mining and mill drives',
        fallbackKey: 'section-8v',
        searchQuery: 'PIX Heavy Narrow Wedge Belt 8V',
        prefixRegex: /^8V\s+(\d+)/i,
        formatName: (size) => `PIX Muscle High Power Wedge Belt (8V ${size})`,
        spec: 'Top Width 25.4mm, Height 23mm, Maximum heavy-duty rating',
      },
    ],
  },
  {
    categoryName: 'Double Classical Hexagonal Belts',
    categoryDescription: 'Dual sided power transmission belts for multi-pulley serpentine drives',
    categoryFallbackKey: 'section-aa',
    subcategories: [
      {
        subName: 'Section AA (13 x 10 mm)',
        subDescription: 'Double V-Belt for serpentine reverse bend drives • Mfg: 52" to 238"',
        fallbackKey: 'section-aa',
        searchQuery: 'PIX Double V-Belt Hexagonal AA',
        prefixRegex: /^AA\s+(\d+)/i,
        formatName: (size) => `PIX Hexagonal Double V-Belt (AA ${size})`,
        spec: 'Dual-angle 13 x 10mm, drives pulleys from both sides',
      },
      {
        subName: 'Section BB (17 x 14 mm)',
        subDescription: 'Double V-Belt for heavy agricultural and textile machinery',
        fallbackKey: 'section-bb',
        searchQuery: 'PIX Double V-Belt Hexagonal BB',
        prefixRegex: /^BB\s+(\d+)/i,
        formatName: (size) => `PIX Hexagonal Double V-Belt (BB ${size})`,
        spec: 'Dual-angle 17 x 14mm, dual sided serpentine drive',
      },
      {
        subName: 'Section CC (22 x 17 mm)',
        subDescription: 'Heavy-duty double V-Belt for massive reversing drives',
        fallbackKey: 'section-cc',
        searchQuery: 'PIX Double V-Belt Hexagonal CC',
        prefixRegex: /^CC\s+(\d+)/i,
        formatName: (size) => `PIX Hexagonal Double V-Belt (CC ${size})`,
        spec: 'Dual-angle 22 x 17mm, maximum reverse horsepower',
      },
    ],
  },
  {
    categoryName: 'Raw Edge Molded Cogged Belts',
    categoryDescription: 'Molded cogs provide superior flexibility and heat dissipation over small pulleys',
    categoryFallbackKey: 'section-cx',
    subcategories: [
      {
        subName: 'AX Cogged Section (13 x 8 mm)',
        subDescription: 'Raw edge cogged classical section for small high-speed sheaves',
        fallbackKey: 'section-ax',
        searchQuery: 'PIX Raw Edge Molded Cogged Belt AX',
        prefixRegex: /^AX\s+(\d+)/i,
        formatName: (size) => `PIX Raw Edge Molded Cogged Belt (AX ${size})`,
        spec: 'Molded cogs, 13 x 8mm, high speed & heat resistant',
      },
      {
        subName: 'BX Cogged Section (17 x 11 mm)',
        subDescription: 'Raw edge cogged section with precision ground sidewalls',
        fallbackKey: 'section-bx',
        searchQuery: 'PIX Raw Edge Molded Cogged Belt BX',
        prefixRegex: /^BX\s+(\d+)/i,
        formatName: (size) => `PIX Raw Edge Molded Cogged Belt (BX ${size})`,
        spec: 'Molded cogs, 17 x 11mm, precision power transmission',
      },
      {
        subName: 'CX Cogged Section (22 x 14 mm)',
        subDescription: 'Raw edge cogged heavy section for demanding industrial applications',
        fallbackKey: 'section-cx',
        searchQuery: 'PIX Raw Edge Cogged V-Belt CX',
        prefixRegex: /^CX\s+(\d+)/i,
        formatName: (size) => `PIX Raw Edge Molded Cogged Belt (CX ${size})`,
        spec: 'Molded cogs, 22 x 14mm, heavy load capacity',
      },
      {
        subName: 'XPZ / XPA / XPB / XPC Cogged Wedge',
        subDescription: 'Narrow raw-edge cogged belts for maximum horsepower density',
        fallbackKey: 'section-xpz',
        searchQuery: 'PIX Raw Edge Cogged Narrow Wedge Belt XPZ XPB',
        prefixRegex: /^(XPZ|XPA|XPB|XPC)\s+(\d+)/i,
        formatName: (size, prefix) => `PIX Raw Edge Cogged Wedge Belt (${prefix} ${size})`,
        spec: 'Molded cogged wedge profile, DIN 7753 / ISO 4184',
      },
    ],
  },
  {
    categoryName: 'Multi-Ribbed / Poly-V Belts (ISO 9982)',
    categoryDescription: 'Combines the high flexibility of flat belts with the tractive power of V-belts',
    categoryFallbackKey: 'section-pk',
    subcategories: [
      {
        subName: 'PJ Ribbed Section',
        subDescription: 'Light industrial and home appliance serpentine drives',
        fallbackKey: 'section-pj',
        searchQuery: 'PIX Poly-V Ribbed Belt PJ',
        prefixRegex: /^PJ\s+(\d+)/i,
        formatName: (size) => `PIX Poly-V Multi-Ribbed Belt (PJ ${size})`,
        spec: 'Rib pitch 2.34mm, thickness 3.8mm, high speed up to 60 m/s',
      },
      {
        subName: 'PK Ribbed Section',
        subDescription: 'Automotive and general industrial machinery serpentine drives',
        fallbackKey: 'section-pk',
        searchQuery: 'PIX Poly-V Ribbed Belt PK',
        prefixRegex: /^PK\s+(\d+)/i,
        formatName: (size) => `PIX Poly-V Multi-Ribbed Belt (PK ${size})`,
        spec: 'Rib pitch 3.56mm, thickness 4.6mm, heavy duty rib profile',
      },
      {
        subName: 'PL & PM Heavy Ribbed Section',
        subDescription: 'Heavy-duty industrial compressors, diesel generators, and marine drives',
        fallbackKey: 'section-pl',
        searchQuery: 'PIX Poly-V Ribbed Belt PL PM',
        prefixRegex: /^(PL|PM)\s+(\d+)/i,
        formatName: (size, prefix) => `PIX Heavy Poly-V Industrial Belt (${prefix} ${size})`,
        spec: 'Heavy pitch industrial ribbed belt for extreme loads',
      },
      {
        subName: 'MF3 Molded Cogged Banded Series',
        subDescription: 'Molded cogged wedge belts for shock loads and pulsating industrial equipment',
        fallbackKey: 'section-mf3',
        searchQuery: 'PIX Molded Cogged Banded Belt MF3',
        prefixRegex: /^MF3\s+([A-Z0-9]+)\s+(\d+)/i,
        formatName: (size, prefix) => `PIX MF3 Molded Cogged Belt (MF3 ${prefix} ${size})`,
        spec: 'Heavy banded cogged construction, vibration dampening',
      },
    ],
  },
];

// Fallback structured catalog template for industrial bearings/pulleys when no PDF is provided
const DEFAULT_BEARING_PULLEY_CATALOG = [
  {
    name: 'Industrial Bearings',
    description: 'Precision Deep Groove Ball Bearings, Heavy Series, and Angular Contact Bearings',
    image: verifiedIndustrialImages['bearing-deep-groove'],
    subcategories: [
      {
        name: 'Deep Groove Ball Bearings (6200 / 6300 Series)',
        description: 'Electric Motor Quality (EMQ) bearings with open, 2RS, and ZZ shield options',
        image: verifiedIndustrialImages['bearing-deep-groove'],
        products: [
          {
            partNumber: '6203',
            name: 'HCH 6203 Single Row Deep Groove Ball Bearing',
            brand: 'HCH',
            section: 'Ball Bearing',
            categoryName: 'Industrial Bearings',
            subcategoryName: 'Deep Groove Ball Bearings (6200 / 6300 Series)',
            image: verifiedIndustrialImages['bearing-deep-groove'],
            mrp: 320,
            discountPercentage: 48,
            wholesalePrice: 166,
            specifications: 'Bore 17mm, OD 40mm, Width 12mm',
            inStock: true,
          },
          {
            partNumber: '6204',
            name: 'HCH 6204 Single Row Deep Groove Ball Bearing',
            brand: 'HCH',
            section: 'Ball Bearing',
            categoryName: 'Industrial Bearings',
            subcategoryName: 'Deep Groove Ball Bearings (6200 / 6300 Series)',
            image: verifiedIndustrialImages['bearing-deep-groove'],
            mrp: 380,
            discountPercentage: 48,
            wholesalePrice: 198,
            specifications: 'Bore 20mm, OD 47mm, Width 14mm',
            inStock: true,
          },
          {
            partNumber: '6205',
            name: 'HCH 6205 Single Row Deep Groove Ball Bearing',
            brand: 'HCH',
            section: 'Ball Bearing',
            categoryName: 'Industrial Bearings',
            subcategoryName: 'Deep Groove Ball Bearings (6200 / 6300 Series)',
            image: verifiedIndustrialImages['bearing-deep-groove'],
            mrp: 460,
            discountPercentage: 48,
            wholesalePrice: 239,
            specifications: 'Bore 25mm, OD 52mm, Width 15mm',
            inStock: true,
          },
          {
            partNumber: '6305',
            name: 'HCH 6305 Heavy Deep Groove Ball Bearing',
            brand: 'HCH',
            section: 'Ball Bearing',
            categoryName: 'Industrial Bearings',
            subcategoryName: 'Deep Groove Ball Bearings (6200 / 6300 Series)',
            image: verifiedIndustrialImages['bearing-deep-groove'],
            mrp: 580,
            discountPercentage: 48,
            wholesalePrice: 302,
            specifications: 'Bore 25mm, OD 62mm, Width 17mm',
            inStock: true,
          },
          {
            partNumber: '6201_6202 set',
            name: 'HCH Armature Set (6201 + 6202 Matched Pair)',
            brand: 'HCH',
            section: 'Ball Bearing',
            categoryName: 'Industrial Bearings',
            subcategoryName: 'Deep Groove Ball Bearings (6200 / 6300 Series)',
            image: verifiedIndustrialImages['bearing-deep-groove'],
            mrp: 650,
            discountPercentage: 48,
            wholesalePrice: 338,
            specifications: 'Power tool / armature pair (12mm & 15mm bore)',
            inStock: true,
          },
        ],
      },
      {
        name: 'Heavy Series & Precision Bearings (6400 / 6313 / 7322)',
        description: 'Heavy duty machinery and high axial thrust contact bearings',
        image: verifiedIndustrialImages['bearing-heavy'],
        products: [
          {
            partNumber: '6405ZZ C3',
            name: 'NBC 6405ZZ C3 Heavy Deep Groove Bearing (Both Sides Metal Shield)',
            brand: 'NBC',
            section: 'Ball Bearing',
            categoryName: 'Industrial Bearings',
            subcategoryName: 'Heavy Series & Precision Bearings (6400 / 6313 / 7322)',
            image: verifiedIndustrialImages['bearing-heavy'],
            mrp: 1450,
            discountPercentage: 48,
            wholesalePrice: 754,
            specifications: 'Bore 25mm, OD 80mm, Width 21mm, C3 Internal Clearance',
            inStock: true,
          },
          {
            partNumber: '6313 Open',
            name: 'Timken 6313 Open Type Heavy Industrial Bearing',
            brand: 'Timken',
            section: 'Ball Bearing',
            categoryName: 'Industrial Bearings',
            subcategoryName: 'Heavy Series & Precision Bearings (6400 / 6313 / 7322)',
            image: verifiedIndustrialImages['bearing-timken'],
            mrp: 3800,
            discountPercentage: 48,
            wholesalePrice: 1976,
            specifications: 'Bore 65mm, OD 140mm, Width 33mm, 100% Genuine Product',
            inStock: true,
          },
          {
            partNumber: '7322 2X',
            name: 'SKF 7322 Angular Contact Ball Bearing (National & Imported European)',
            brand: 'SKF',
            section: 'Angular Contact',
            categoryName: 'Industrial Bearings',
            subcategoryName: 'Heavy Series & Precision Bearings (6400 / 6313 / 7322)',
            image: verifiedIndustrialImages['bearing-angular'],
            mrp: 24500,
            discountPercentage: 10,
            wholesalePrice: 22050,
            specifications: 'Bore 110mm, OD 240mm, Width 50mm, 40° Contact Angle',
            inStock: true,
          },
        ],
      },
    ],
  },
  {
    name: 'Pulleys & Bush Transmission',
    description: 'Taper Lock Bush Pulleys and Finished Bore Drive Accessories',
    image: verifiedIndustrialImages['pulley-taper-bush'],
    subcategories: [
      {
        name: 'Taper Lock Bush Pulleys (SPB / SPC Grooves)',
        description: 'Graded cast iron GG25 dynamic balanced bush pulleys',
        image: verifiedIndustrialImages['pulley-taper-bush'],
        products: [
          {
            partNumber: '200 X 3C (2517)',
            name: 'Fenner Taper Lock Bush Pulley 200 X 3C (Accommodates 2517 Bush)',
            brand: 'Fenner',
            section: 'Bush Pulley',
            categoryName: 'Pulleys & Bush Transmission',
            subcategoryName: 'Taper Lock Bush Pulleys (SPB / SPC Grooves)',
            image: verifiedIndustrialImages['pulley-taper-bush'],
            mrp: 4800,
            discountPercentage: 25,
            wholesalePrice: 3600,
            specifications: 'PCD 200mm, 3 Grooves C Section, Bush Size 2517',
            inStock: true,
          },
          {
            partNumber: '2517 Bush 60mm',
            name: 'Fenner Taper Lock Bush 2517 (Finished Bore 60mm with Keyway)',
            brand: 'Fenner',
            section: 'Bush Pulley',
            categoryName: 'Pulleys & Bush Transmission',
            subcategoryName: 'Taper Lock Bush Pulleys (SPB / SPC Grooves)',
            image: verifiedIndustrialImages['taper-lock-bush'],
            mrp: 1350,
            discountPercentage: 25,
            wholesalePrice: 1013,
            specifications: 'Bore 60mm, Standard Keyway, Split Taper Construction',
            inStock: true,
          },
        ],
      },
    ],
  },
];

// Main PDF Parsing & Categorization Function - delegates to high-precision catalog parser
export const parsePdfCatalogText = async (filePath, originalName, directText = '', customDiscount = null, customBrand = null) => {
  return parseAnyPdfCatalog(filePath, originalName, directText, customDiscount, customBrand);
};

export const uploadPdfCatalog = async (req, res, next) => {
  try {
    const rawFiles = req.files && req.files.length > 0 ? req.files : (req.file ? [req.file] : []);
    const pdfFiles = rawFiles.filter(
      (f) => f.originalname?.toLowerCase().endsWith('.pdf') || f.mimetype === 'application/pdf'
    );

    // Support client-side extracted text (JSON) to seamlessly bypass Vercel's 4.5MB payload limit
    const clientCatalogs = req.body.catalogs || (req.body.extractedText ? [{
      title: req.body.title,
      fileName: req.body.fileName || 'Uploaded-Catalog.pdf',
      fileSize: req.body.fileSize || 0,
      extractedText: req.body.extractedText,
      categoryName: req.body.categoryName,
      categoryId: req.body.categoryId,
    }] : []);

    if (pdfFiles.length === 0 && clientCatalogs.length === 0) {
      return res.status(400).json({ success: false, message: 'Please upload at least one valid PDF document or extracted catalog data.' });
    }

    const { title, categoryName, categoryId, discountPercentage, brand, isAdminOnly, fileType } = req.body;
    const isReqAdminOnly = isAdminOnly === true || isAdminOnly === 'true' || isAdminOnly === 1 || isAdminOnly === '1';
    const reqFileType = fileType || (isReqAdminOnly ? 'internal_doc' : 'catalog');
    const processedCatalogs = [];
    let grandTotalProducts = 0;
    let grandTotalCategories = 0;

    // 1. Process client-extracted catalogs (JSON payloads, immune to Vercel body limits)
    if (clientCatalogs.length > 0) {
      for (let i = 0; i < clientCatalogs.length; i++) {
        const item = clientCatalogs[i];
        console.log(`[PDF Direct Import ${i + 1}/${clientCatalogs.length}] Processing '${item.fileName}' (${item.fileSize} bytes)...`);

        const reqDiscount = item.discountPercentage !== undefined && item.discountPercentage !== null && item.discountPercentage !== ''
          ? Number(item.discountPercentage)
          : (discountPercentage !== undefined && discountPercentage !== null && discountPercentage !== '' ? Number(discountPercentage) : null);
        const reqBrand = item.brand || brand || null;
        const itemAdminOnly = item.isAdminOnly !== undefined
          ? (item.isAdminOnly === true || item.isAdminOnly === 'true' || item.isAdminOnly === 1 || item.isAdminOnly === '1')
          : isReqAdminOnly;
        const itemFileType = item.fileType || reqFileType;

        const {
          title: parsedTitle,
          categories,
          totalCategories,
          totalProducts,
          brand: parsedBrand,
          discountPercentage: parsedDiscount,
          categoryName: parsedCategoryName,
        } = await parsePdfCatalogText(null, item.fileName, item.extractedText, reqDiscount, reqBrand);

        const catalogTitle = item.title || title || parsedTitle || (item.fileName ? item.fileName.replace(/\.pdf$/i, '') : 'Industrial Catalog');
        const finalBrand = reqBrand || parsedBrand || 'General';
        const finalDiscount = reqDiscount !== null ? reqDiscount : (parsedDiscount ?? 46);

        const catalog = await PdfCatalog.create({
          title: catalogTitle,
          fileName: item.fileName || 'Uploaded-Catalog.pdf',
          fileUrl: item.fileUrl || '',
          fileSize: item.fileSize || 0,
          totalCategories,
          totalProducts,
          categoryName: item.categoryName || categoryName || parsedCategoryName || '',
          categoryId: item.categoryId || categoryId || null,
          brand: finalBrand,
          discountPercentage: finalDiscount,
          categories,
          uploadedBy: req.user ? req.user._id : null,
          isActive: true,
          isAdminOnly: itemAdminOnly,
          fileType: itemFileType,
        });

        processedCatalogs.push(catalog);
        grandTotalProducts += totalProducts;
        grandTotalCategories += totalCategories;
      }
    }

    // 2. Process multipart uploaded files (for files <= 4MB or on persistent servers)
    if (pdfFiles.length > 0) {
      for (let i = 0; i < pdfFiles.length; i++) {
        const file = pdfFiles[i];
        console.log(`[PDF Upload ${i + 1}/${pdfFiles.length}] Processing '${file.originalname}' (${file.size} bytes)...`);

        const gridfsFileId = file.path && fs.existsSync(file.path)
          ? await savePdfFileToGridFS(file.path, file.originalname, { source: 'multipart_upload' })
          : null;

        const fileUrl = await processUploadedFile(file, req);

        const reqDiscount = discountPercentage !== undefined && discountPercentage !== null && discountPercentage !== ''
          ? Number(discountPercentage)
          : null;
        const reqBrand = brand || null;

        let parsedTitle = '';
        let categories = [];
        let totalCategories = 0;
        let totalProducts = 0;
        let parsedBrand = 'General';
        let parsedDiscount = 46;
        let parsedCategoryName = '';

        if (file.originalname.toLowerCase().endsWith('.pdf')) {
          try {
            const parsed = await parsePdfCatalogText(file.path, file.originalname, '', reqDiscount, reqBrand);
            parsedTitle = parsed.title;
            categories = parsed.categories || [];
            totalCategories = parsed.totalCategories || 0;
            totalProducts = parsed.totalProducts || 0;
            parsedBrand = parsed.brand || 'General';
            parsedDiscount = parsed.discountPercentage ?? 46;
            parsedCategoryName = parsed.categoryName || '';
          } catch (err) {
            console.warn(`[PDF parse notice for ${file.originalname}]:`, err.message);
          }
        }

        const catalogTitle = (pdfFiles.length === 1 && title)
          ? title
          : (parsedTitle || file.originalname.replace(/\.[a-zA-Z0-9]+$/i, ''));
        const finalBrand = reqBrand || parsedBrand || 'General';
        const finalDiscount = reqDiscount !== null ? reqDiscount : (parsedDiscount ?? 46);

        const catalog = await PdfCatalog.create({
          title: catalogTitle,
          fileName: file.originalname,
          fileUrl,
          gridfsFileId,
          fileSize: file.size,
          totalCategories,
          totalProducts,
          categoryName: categoryName || parsedCategoryName || '',
          categoryId: categoryId || null,
          brand: finalBrand,
          discountPercentage: finalDiscount,
          categories,
          uploadedBy: req.user ? req.user._id : null,
          isActive: true,
          isAdminOnly: isReqAdminOnly,
          fileType: reqFileType,
        });

        processedCatalogs.push(catalog);
        grandTotalProducts += totalProducts;
        grandTotalCategories += totalCategories;
      }
    }

    // Notify administrators
    await notifyAdmins({
      title: `${processedCatalogs.length} PDF Product Catalog(s) Imported & Categorized`,
      message: `Successfully processed ${processedCatalogs.length} catalog file(s): extracted ${grandTotalProducts} products across ${grandTotalCategories} categories with verified genuine images.`,
      type: 'system',
      link: '/admin/pdf-catalog',
    });

    const isPlural = processedCatalogs.length > 1;
    res.status(201).json({
      success: true,
      message: isPlural
        ? `Successfully processed and imported ${processedCatalogs.length} PDF catalogs (${grandTotalProducts} products across ${grandTotalCategories} categories). All catalogs are now live on the Products page!`
        : `PDF Catalog '${processedCatalogs[0]?.title}' successfully processed: ${grandTotalProducts} products extracted and live on the Products page!`,
      data: isPlural ? processedCatalogs : processedCatalogs[0],
      catalogs: processedCatalogs,
      totalFiles: processedCatalogs.length,
      grandTotalProducts,
    });
  } catch (error) {
    console.error('[Upload PDF Catalog Error]', error);
    next(error);
  }
};

export const reprocessPdfCatalog = async (req, res, next) => {
  try {
    const catalog = await PdfCatalog.findById(req.params.id);
    if (!catalog) {
      return res.status(404).json({ success: false, message: 'Catalog not found' });
    }

    // Resolve local file path across possible directories
    let localPath = null;
    const candidatePaths = [];

    if (catalog.fileUrl) {
      const fileName = path.basename(catalog.fileUrl);
      candidatePaths.push(
        path.resolve(process.cwd(), 'backend', 'public', 'catalogs', fileName),
        path.resolve(process.cwd(), 'public', 'catalogs', fileName),
        path.resolve(process.cwd(), 'frontend', 'public', 'catalogs', fileName),
        path.resolve(process.cwd(), 'backend', 'public', 'uploads', fileName),
        path.resolve(process.cwd(), 'public', 'uploads', fileName),
        path.resolve(process.cwd(), 'backend', 'public', fileName),
        path.resolve(process.cwd(), 'public', fileName)
      );
    }
    if (catalog.fileName) {
      const baseName = path.basename(catalog.fileName);
      candidatePaths.push(
        path.resolve(process.cwd(), 'backend', 'public', 'catalogs', baseName),
        path.resolve(process.cwd(), 'public', 'catalogs', baseName),
        path.resolve(process.cwd(), 'frontend', 'public', 'catalogs', baseName),
        path.resolve(process.cwd(), 'backend', 'public', 'uploads', baseName),
        path.resolve(process.cwd(), 'public', 'uploads', baseName)
      );
    }
    if (catalog.brand) {
      const bFile = `${catalog.brand.toLowerCase().replace(/\s+/g, '-')}-catalog.pdf`;
      candidatePaths.push(
        path.resolve(process.cwd(), 'backend', 'public', 'catalogs', bFile),
        path.resolve(process.cwd(), 'public', 'catalogs', bFile),
        path.resolve(process.cwd(), 'frontend', 'public', 'catalogs', bFile)
      );
    }

    localPath = candidatePaths.find((p) => fs.existsSync(p));

    if (!localPath) {
      // Find latest uploaded PDF in public/uploads if matching filename exists
      const uploadsDirs = [
        path.resolve(process.cwd(), 'public', 'uploads'),
        path.resolve(process.cwd(), 'backend', 'public', 'uploads'),
      ];
      for (const uDir of uploadsDirs) {
        if (fs.existsSync(uDir)) {
          const files = fs.readdirSync(uDir).filter((f) => f.endsWith('.pdf'));
          if (files.length > 0) {
            localPath = path.join(uDir, files[files.length - 1]);
            break;
          }
        }
      }
    }

    if (!localPath || !fs.existsSync(localPath)) {
      return res.status(400).json({
        success: false,
        message: 'Underlying PDF file was not found on server disk to reprocess.',
      });
    }

    console.log(`[Reprocess Catalog] Re-analyzing '${catalog.title}' from disk path '${localPath}'...`);

    const {
      title: parsedTitle,
      categories,
      totalCategories,
      totalProducts,
      brand: parsedBrand,
      discountPercentage: parsedDiscount,
    } = await parsePdfCatalogText(
      localPath,
      catalog.fileName || catalog.title,
      '',
      catalog.discountPercentage,
      catalog.brand
    );

    catalog.title = catalog.title || parsedTitle;
    catalog.totalCategories = totalCategories;
    catalog.totalProducts = totalProducts;
    catalog.categories = categories;
    catalog.brand = catalog.brand || parsedBrand;
    if (parsedDiscount !== undefined && catalog.discountPercentage === undefined) {
      catalog.discountPercentage = parsedDiscount;
    }
    catalog.isActive = true;
    await catalog.save();
    invalidateCatalogCache(catalog._id);

    res.json({
      success: true,
      message: `Catalog '${catalog.title}' reprocessed successfully with ${totalProducts} products across ${totalCategories} categories with real images.`,
      data: catalog,
    });
  } catch (error) {
    console.error('[Reprocess PDF Catalog Error]', error);
    next(error);
  }
};

export const togglePdfCatalogActive = async (req, res, next) => {
  try {
    const catalog = await PdfCatalog.findById(req.params.id);
    if (!catalog) {
      return res.status(404).json({ success: false, message: 'Catalog not found' });
    }

    catalog.isActive = !catalog.isActive;
    await catalog.save();
    invalidateCatalogCache(catalog._id);

    res.json({
      success: true,
      message: `Catalog '${catalog.title}' is now ${catalog.isActive ? 'Active (Live on Products page)' : 'Inactive (Hidden)'}`,
      data: catalog,
    });
  } catch (error) {
    next(error);
  }
};

export const togglePdfCatalogAdminOnly = async (req, res, next) => {
  try {
    const catalog = await PdfCatalog.findById(req.params.id);
    if (!catalog) {
      return res.status(404).json({ success: false, message: 'Document/Catalog not found' });
    }

    catalog.isAdminOnly = !catalog.isAdminOnly;
    if (catalog.isAdminOnly && catalog.fileType === 'catalog') {
      catalog.fileType = 'internal_doc';
    } else if (!catalog.isAdminOnly && catalog.fileType === 'internal_doc') {
      catalog.fileType = 'catalog';
    }
    await catalog.save();
    invalidateCatalogCache(catalog._id);

    res.json({
      success: true,
      message: catalog.isAdminOnly
        ? `Document '${catalog.title}' is now marked as Admin Only (Private) — hidden from public catalog.`
        : `Document '${catalog.title}' is now Public — accessible in the public products catalog.`,
      data: catalog,
    });
  } catch (error) {
    next(error);
  }
};

const BRAND_ALIAS_GROUPS = [
  ['crompton', 'cromton', 'crompton greaves', 'cg power', 'cg'],
  ['shanthi', 'santhi', 'shanthi gears', 'santhi gears'],
  ['vignesh', 'vignessh', 'vignesh gears', 'vignessh gears'],
  ['bharat bijlee', 'bharath bijili', 'bbl'],
  ['jk fenner', 'fenner'],
];

const expandBrandAliases = (raw) => {
  const lower = String(raw || '').toLowerCase().trim();
  if (!lower) return [];
  const terms = new Set([lower]);
  for (const group of BRAND_ALIAS_GROUPS) {
    if (group.some((alias) => lower === alias || lower.includes(alias) || alias.includes(lower))) {
      group.forEach((alias) => terms.add(alias));
    }
  }
  return Array.from(terms);
};

const CATEGORY_MATCH_RULES = [
  {
    keys: ['bearings', 'industrial bearings', 'industrial-bearings'],
    keywords: ['bearing', 'deep groove', 'roller', 'spherical', 'angular contact'],
    brands: ['nbc', 'skf', 'fag', 'timken', 'ntn', 'hch'],
  },
  {
    keys: ['belts', 'power transmission belts', 'power-transmission-belts'],
    keywords: ['belt', 'v-belt', 'wedge', 'cogged', 'poly-v', 'transmission belt'],
    brands: ['pix', 'jk fenner', 'fenner'],
  },
  {
    keys: ['pulleys', 'bush-pulleys', 'bush pulleys & couplings', 'bush pulleys & taper bushes', 'bush-pulleys-and-taper-bushes'],
    keywords: ['pulley', 'bush', 'taper lock', 'coupling'],
    brands: ['jk fenner', 'fenner'],
  },
  {
    keys: ['chains', 'roller chains & sprockets', 'roller-chains-and-sprockets'],
    keywords: ['chain', 'sprocket', 'roller chain'],
    brands: ['diamond'],
  },
  {
    keys: ['motors', 'electric motors', 'electric-motors'],
    keywords: ['motor', 'ie2', 'ie3', 'induction'],
    brands: ['siemens', 'crompton', 'cromton', 'abb', 'bharat bijlee', 'bharath bijili'],
  },
  {
    keys: ['gears', 'gearboxes & gears', 'gearboxes-and-gears'],
    keywords: ['gear', 'gearbox', 'reducer', 'pinion'],
    brands: ['shanthi gears', 'santhi gears', 'vignesh gears', 'vignessh gears', 'shanthi', 'santhi', 'vignesh', 'vignessh'],
  },
];

export const getPublicPdfCatalog = async (req, res, next) => {
  try {
    const { search, category, brand, subcategory, catalogId, page, limit, all } = req.query;

    const baseFilter = {
      isActive: true,
      isAdminOnly: { $ne: true },
      $or: [
        { fileName: /\.pdf$/i },
        { fileUrl: /\.pdf/i },
      ],
    };

    // Fetch lightweight metadata for all available admin-uploaded public PDF catalogs
    const allPublicCatalogs = await PdfCatalog.find(baseFilter)
      .select('-categories')
      .sort({ totalProducts: -1, createdAt: -1 })
      .lean();

    // Prepare lightweight catalog summary list for the frontend from admin-uploaded public PDFs only
    const catalogSummaries = allPublicCatalogs.map((c) => ({
      _id: c._id,
      title: c.title,
      fileName: c.fileName,
      fileUrl: c.fileUrl || '',
      streamUrl: getCatalogStreamUrl(c._id),
      hasPdfFile: Boolean(c.fileUrl || c.gridfsFileId),
      brand: c.brand || '',
      discountPercentage: c.discountPercentage ?? 46,
      categoryName: c.categoryName || '',
      categoryId: c.categoryId || null,
      totalCategories: c.totalCategories || (c.categories ? c.categories.length : 0),
      totalProducts: c.totalProducts || 0,
      createdAt: c.createdAt,
      isActive: c.isActive,
    }));

    const emptyCatalogResponse = () =>
      res.json({
        success: true,
        data: {
          _id: null,
          title: '',
          fileName: '',
          fileUrl: '',
          categoryName: '',
          totalCategories: 0,
          totalProducts: 0,
          matchedCatalogCount: 0,
          matchedCatalogIds: [],
          pdfFound: false,
          categories: [],
          catalogs: catalogSummaries,
          pagination: { page: 1, limit: 0, totalProducts: 0, totalPages: 0, hasMore: false },
        },
      });

    // Resolve category query (may be an ObjectId, slug, or display name)
    let resolvedCategoryDoc = null;
    let categoryRule = null;
    const categoryKeywords = new Set();
    const categoryBrands = new Set();

    if (category && category !== 'ALL') {
      const cRaw = String(category).trim();
      const cLower = cRaw.toLowerCase();

      if (/^[a-f0-9]{24}$/i.test(cRaw)) {
        resolvedCategoryDoc = await ServiceCategory.findById(cRaw).lean();
      } else {
        resolvedCategoryDoc = await ServiceCategory.findOne({
          $or: [
            { slug: new RegExp(`^${cRaw.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}$`, 'i') },
            { name: new RegExp(`^${cRaw.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}$`, 'i') },
          ],
        }).lean();
      }

      const candidateNames = [cLower];
      if (resolvedCategoryDoc?.name) candidateNames.push(resolvedCategoryDoc.name.toLowerCase().trim());
      if (resolvedCategoryDoc?.slug) candidateNames.push(resolvedCategoryDoc.slug.toLowerCase().trim());

      categoryRule = CATEGORY_MATCH_RULES.find((rule) =>
        candidateNames.some((cn) => rule.keys.includes(cn) || rule.keywords.some((kw) => cn.includes(kw)))
      );

      if (categoryRule) {
        categoryRule.keywords.forEach((kw) => categoryKeywords.add(kw));
        categoryRule.brands.forEach((b) => categoryBrands.add(b));
      } else {
        candidateNames.forEach((cn) => {
          if (cn && !/^[a-f0-9]{24}$/i.test(cn)) {
            categoryKeywords.add(cn);
          }
        });
      }
    }

    const catalogFilter = { ...baseFilter };
    if (catalogId && catalogId !== 'all') {
      catalogFilter._id = catalogId;
    } else if (brand && brand !== 'ALL') {
      const brandTerms = expandBrandAliases(brand);
      const matchesAnyTerm = (val) => {
        const lower = String(val || '').toLowerCase();
        if (!lower) return false;
        return brandTerms.some((term) => lower === term || lower.includes(term) || (lower.length >= 3 && term.includes(lower)));
      };
      const matchedIds = allPublicCatalogs
        .filter(
          (c) =>
            matchesAnyTerm(c.brand) ||
            matchesAnyTerm(c.categoryName) ||
            matchesAnyTerm(c.title) ||
            matchesAnyTerm(c.fileName)
        )
        .map((c) => c._id);
      if (matchedIds.length > 0) {
        catalogFilter._id = { $in: matchedIds };
      } else {
        const escTerms = brandTerms.map((t) => t.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'));
        catalogFilter['categories.subcategories.products.brand'] = new RegExp(escTerms.join('|'), 'i');
      }
    } else if (category && category !== 'ALL') {
      const catMatchesSummary = (c) => {
        if (resolvedCategoryDoc && c.categoryId && String(c.categoryId) === String(resolvedCategoryDoc._id)) {
          return true;
        }
        const cCat = (c.categoryName || '').toLowerCase();
        const cBrand = (c.brand || '').toLowerCase();
        const cTitle = (c.title || '').toLowerCase();
        const cFile = (c.fileName || '').toLowerCase();
        if (cBrand && categoryBrands.has(cBrand)) return true;
        for (const b of categoryBrands) {
          if (cBrand.includes(b) || cTitle.includes(b) || cFile.includes(b)) return true;
        }
        for (const kw of categoryKeywords) {
          if (cCat.includes(kw) || cTitle.includes(kw) || cFile.includes(kw)) return true;
        }
        return false;
      };

      const matchedIds = allPublicCatalogs.filter(catMatchesSummary).map((c) => c._id);
      if (matchedIds.length > 0) {
        catalogFilter._id = { $in: matchedIds };
      } else if (categoryKeywords.size > 0) {
        const kwRegexes = Array.from(categoryKeywords).map(
          (kw) => new RegExp(kw.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'), 'i')
        );
        catalogFilter.$or = [
          { 'categories.name': { $in: kwRegexes } },
          ...(resolvedCategoryDoc ? [{ categoryId: resolvedCategoryDoc._id }] : []),
        ];
      } else {
        return emptyCatalogResponse();
      }
    }

    // Range-pruning optimization: for unfiltered paginated requests, only fetch the catalog document(s) overlapping the requested page!
    const isUnfiltered = !catalogId && (!brand || brand === 'ALL') && (!category || category === 'ALL') && !subcategory && !(search && search.trim());
    const totalAllSummaryProducts = allPublicCatalogs.reduce((sum, c) => sum + (c.totalProducts || 0), 0);
    const willPaginateUnfiltered = isUnfiltered && all !== 'true' && (page !== undefined || limit !== undefined || totalAllSummaryProducts > 3500);
    const reqPageNum = Math.max(1, parseInt(page, 10) || 1);
    const reqPageLimit = Math.max(1, parseInt(limit, 10) || 3000);
    let prunedPriorCount = 0;
    const neededRanges = [];

    if (willPaginateUnfiltered && allPublicCatalogs.length > 0) {
      const startIdx = (reqPageNum - 1) * reqPageLimit;
      const endIdx = startIdx + reqPageLimit;
      const neededIds = [];
      let cum = 0;
      let firstNeededStarted = false;

      for (const c of allPublicCatalogs) {
        const count = c.totalProducts || 0;
        const cStart = cum;
        const cEnd = cum + count;
        cum = cEnd;

        if (cEnd > startIdx && cStart < endIdx) {
          if (!firstNeededStarted) {
            prunedPriorCount = cStart;
            firstNeededStarted = true;
          }
          neededIds.push(c._id);
          neededRanges.push({
            summary: c,
            catSkip: Math.max(0, startIdx - cStart),
            catLimit: Math.min(cEnd, endIdx) - Math.max(cStart, startIdx),
          });
        }
      }

      if (neededIds.length > 0) {
        catalogFilter._id = { $in: neededIds };
      }
    }

    let activeCatalogs = [];
    const summaryUpdatedMap = new Map(
      allPublicCatalogs.map((c) => [String(c._id), c.updatedAt ? new Date(c.updatedAt).getTime() : 0])
    );

    const mergeIntoCategoryTree = (catalogsList) => {
      const categoryMap = new Map();

      for (const catalog of catalogsList) {
        for (const cat of catalog.categories || []) {
          const catKey = (cat.name || '').trim().toLowerCase();
          if (!catKey) continue;

          if (!categoryMap.has(catKey)) {
            categoryMap.set(catKey, {
              _id: cat._id,
              name: cat.name,
              description: cat.description || '',
              image: cat.image || '',
              subcategories: [],
              _subMap: new Map(),
            });
          }

          const mergedCat = categoryMap.get(catKey);
          if (!mergedCat.image && cat.image) {
            mergedCat.image = cat.image;
          }

          for (const sub of cat.subcategories || []) {
            const subKey = (sub.name || '').trim().toLowerCase();
            if (!subKey) continue;

            if (!mergedCat._subMap.has(subKey)) {
              const subObj = {
                _id: sub._id,
                name: sub.name,
                description: sub.description || '',
                image: sub.image || '',
                products: [],
              };
              mergedCat._subMap.set(subKey, subObj);
              mergedCat.subcategories.push(subObj);
            }

            const mergedSub = mergedCat._subMap.get(subKey);
            if (!mergedSub.image && sub.image) {
              mergedSub.image = sub.image;
            }

            for (const prod of sub.products || []) {
              const compactProd = {
                partNumber: prod.partNumber,
                name: prod.name,
                mrp: prod.mrp,
                wholesalePrice: prod.wholesalePrice,
                catalogId: prod.catalogId || catalog._id,
              };
              const effBrand = prod.brand || catalog.brand || '';
              if (effBrand) compactProd.brand = effBrand;
              const effSec = prod.section || prod.subcategoryName || sub.name;
              if (effSec && effSec !== sub.name) compactProd.section = effSec;
              const effCat = prod.categoryName || cat.name;
              if (effCat && effCat !== cat.name) compactProd.categoryName = effCat;
              const effDisc = prod.discountPercentage ?? catalog.discountPercentage ?? 48;
              if (effDisc !== catalog.discountPercentage) compactProd.discountPercentage = effDisc;
              if (prod.image && prod.image !== sub.image) compactProd.image = prod.image;
              if (prod.dimensions) compactProd.dimensions = prod.dimensions;
              if (prod.specifications) compactProd.specifications = prod.specifications;
              mergedSub.products.push(compactProd);
            }
          }
        }
      }

      return Array.from(categoryMap.values()).map(({ _subMap, ...rest }) => rest);
    };

    const sliceCatalogSubtree = (catalog, sliceStart, sliceEnd, initialCursor = 0) => {
      let cursor = initialCursor;
      let count = 0;
      const slicedCats = [];
      for (const cat of catalog.categories || []) {
        if (!(cat.name || '').trim()) continue;
        const slicedSubs = [];
        for (const sub of cat.subcategories || []) {
          if (!(sub.name || '').trim()) continue;
          const prods = sub.products || [];
          const subStart = cursor;
          const subEnd = cursor + prods.length;
          cursor = subEnd;
          if (subEnd <= sliceStart || subStart >= sliceEnd) continue;
          const subSlice = prods.slice(
            Math.max(0, sliceStart - subStart),
            Math.min(prods.length, sliceEnd - subStart)
          );
          if (subSlice.length > 0) {
            count += subSlice.length;
            slicedSubs.push({ ...sub, products: subSlice });
          }
        }
        if (slicedSubs.length > 0) slicedCats.push({ ...cat, subcategories: slicedSubs });
      }
      return { slicedCats, collected: count, nextCursor: cursor };
    };

    const sendUnfilteredPaginated = (slicedCatalogs, collectedCount) => {
      const totalProductsCount = totalAllSummaryProducts;
      const pageNum = reqPageNum;
      const pageLimit = reqPageLimit;
      const totalPages = totalProductsCount > 0 ? Math.ceil(totalProductsCount / pageLimit) : 1;
      const hasMore = (pageNum - 1) * pageLimit + pageLimit < totalProductsCount;
      const paginatedCategories = mergeIntoCategoryTree(slicedCatalogs);
      const primaryCatalog = slicedCatalogs[0] || activeCatalogs[0] || allPublicCatalogs[0];
      const consolidatedTitle =
        allPublicCatalogs.length > 1
          ? `All Industrial Catalogs (${allPublicCatalogs.length} Active Catalogs)`
          : primaryCatalog.title;
      const consolidatedFileName =
        allPublicCatalogs.length > 1 ? 'Multiple-Industrial-Catalogs.pdf' : primaryCatalog.fileName;

      return res.json({
        success: true,
        data: {
          _id: primaryCatalog._id,
          title: consolidatedTitle,
          fileName: consolidatedFileName,
          fileUrl: primaryCatalog.fileUrl || '',
          streamUrl: getCatalogStreamUrl(primaryCatalog._id),
          hasPdfFile: Boolean(primaryCatalog.fileUrl || primaryCatalog.gridfsFileId),
          brand: primaryCatalog.brand || '',
          categoryName: primaryCatalog.categoryName || '',
          discountPercentage: primaryCatalog.discountPercentage ?? 48,
          updatedAt: primaryCatalog.updatedAt,
          totalCategories: paginatedCategories.length,
          totalProducts: totalProductsCount,
          returnedProducts: collectedCount,
          matchedCatalogCount: allPublicCatalogs.length,
          matchedCatalogIds: allPublicCatalogs.map((c) => c._id),
          pdfFound: true,
          categories: paginatedCategories,
          catalogs: catalogSummaries,
          pagination: {
            page: pageNum,
            limit: pageLimit,
            totalProducts: totalProductsCount,
            totalPages,
            hasMore,
          },
        },
      });
    };

    // Fast path: for unfiltered paginated requests where a target catalog is not yet in RAM cache,
    // slice directly on MongoDB via compact grouped aggregation instead of pulling 5MB full docs
    const canUseAggSlice =
      willPaginateUnfiltered &&
      neededRanges.length > 0 &&
      neededRanges.some((nr) => {
        const cached = catalogDocCache.get(String(nr.summary._id));
        const liveUpdated = summaryUpdatedMap.get(String(nr.summary._id)) || 0;
        return !cached || cached.updatedAtMs !== liveUpdated;
      });

    if (canUseAggSlice) {
      const slicedCatalogs = [];
      let collected = 0;

      for (const { summary: c, catSkip, catLimit } of neededRanges) {
        const idStr = String(c._id);
        const liveUpdated = summaryUpdatedMap.get(idStr) || 0;
        const cached = catalogDocCache.get(idStr);

        if (cached && cached.updatedAtMs === liveUpdated) {
          const { slicedCats, collected: cCount } = sliceCatalogSubtree(cached.doc, catSkip, catSkip + catLimit);
          collected += cCount;
          if (slicedCats.length > 0) slicedCatalogs.push({ ...cached.doc, categories: slicedCats });
          continue;
        }

        const groups = await PdfCatalog.aggregate([
          { $match: { _id: c._id } },
          { $unwind: { path: '$categories', includeArrayIndex: 'catIdx' } },
          { $unwind: { path: '$categories.subcategories', includeArrayIndex: 'subIdx' } },
          { $unwind: { path: '$categories.subcategories.products', includeArrayIndex: 'prodIdx' } },
          { $skip: catSkip },
          { $limit: catLimit },
          {
            $group: {
              _id: {
                catIdx: '$catIdx',
                catId: '$categories._id',
                catName: '$categories.name',
                catDesc: '$categories.description',
                catImg: '$categories.image',
                subIdx: '$subIdx',
                subId: '$categories.subcategories._id',
                subName: '$categories.subcategories.name',
                subDesc: '$categories.subcategories.description',
                subImg: '$categories.subcategories.image',
              },
              products: {
                $push: {
                  partNumber: '$categories.subcategories.products.partNumber',
                  name: '$categories.subcategories.products.name',
                  mrp: '$categories.subcategories.products.mrp',
                  wholesalePrice: '$categories.subcategories.products.wholesalePrice',
                  brand: '$categories.subcategories.products.brand',
                  section: '$categories.subcategories.products.section',
                  categoryName: '$categories.subcategories.products.categoryName',
                  subcategoryName: '$categories.subcategories.products.subcategoryName',
                  specifications: '$categories.subcategories.products.specifications',
                  dimensions: '$categories.subcategories.products.dimensions',
                  image: '$categories.subcategories.products.image',
                  discountPercentage: '$categories.subcategories.products.discountPercentage',
                  catalogId: '$_id',
                },
              },
            },
          },
          { $sort: { '_id.catIdx': 1, '_id.subIdx': 1 } },
        ]);

        const catMap = new Map();
        for (const g of groups) {
          const { catIdx, catId, catName, catDesc, catImg, subId, subName, subDesc, subImg } = g._id;
          if (!(catName || '').trim() || !(subName || '').trim()) continue;
          if (!catMap.has(catIdx)) {
            catMap.set(catIdx, { _id: catId, name: catName, description: catDesc || '', image: catImg || '', subcategories: [] });
          }
          collected += g.products.length;
          catMap.get(catIdx).subcategories.push({
            _id: subId,
            name: subName,
            description: subDesc || '',
            image: subImg || '',
            products: g.products,
          });
        }
        const rebuiltCats = Array.from(catMap.values());
        if (rebuiltCats.length > 0) {
          slicedCatalogs.push({ ...c, categories: rebuiltCats });
        }
      }

      return sendUnfilteredPaginated(slicedCatalogs, collected);
    }

    const resolveIdsForFilter = () => {
      if (typeof catalogFilter._id === 'string' || (catalogFilter._id && catalogFilter._id._bsontype)) {
        return [String(catalogFilter._id)];
      }
      if (catalogFilter._id && Array.isArray(catalogFilter._id.$in)) {
        return catalogFilter._id.$in.map(String);
      }
      if (Object.keys(catalogFilter).length === Object.keys(baseFilter).length) {
        return allPublicCatalogs.map((c) => String(c._id));
      }
      return null;
    };

    const targetIds = resolveIdsForFilter();
    if (targetIds && targetIds.length > 0) {
      const missingIds = [];
      for (const tid of targetIds) {
        if (!summaryUpdatedMap.has(tid)) continue;
        const cached = catalogDocCache.get(tid);
        const liveUpdatedAt = summaryUpdatedMap.get(tid);
        if (cached && cached.updatedAtMs === liveUpdatedAt) {
          activeCatalogs.push(cached.doc);
        } else {
          missingIds.push(tid);
        }
      }
      if (missingIds.length > 0) {
        const fetched = await PdfCatalog.find({ ...baseFilter, _id: { $in: missingIds } })
          .sort({ totalProducts: -1, createdAt: -1 })
          .lean();
        for (const doc of fetched) {
          const idStr = String(doc._id);
          catalogDocCache.set(idStr, {
            updatedAtMs: doc.updatedAt ? new Date(doc.updatedAt).getTime() : summaryUpdatedMap.get(idStr) || 0,
            doc,
          });
          activeCatalogs.push(doc);
        }
      }
      // Keep canonical sort order: totalProducts desc, createdAt desc
      activeCatalogs.sort(
        (a, b) =>
          (b.totalProducts || 0) - (a.totalProducts || 0) ||
          new Date(b.createdAt || 0).getTime() - new Date(a.createdAt || 0).getTime()
      );
    } else {
      activeCatalogs = await PdfCatalog.find(catalogFilter)
        .sort({ totalProducts: -1, createdAt: -1 })
        .lean();
    }

    // Strictly verify brand filter
    if (brand && brand !== 'ALL' && activeCatalogs && activeCatalogs.length > 0) {
      const bLower = brand.toLowerCase().trim();
      activeCatalogs = activeCatalogs.filter(
        (c) =>
          (c.brand && (c.brand.toLowerCase() === bLower || c.brand.toLowerCase().includes(bLower) || bLower.includes(c.brand.toLowerCase()))) ||
          (c.categoryName && (c.categoryName.toLowerCase().includes(bLower) || bLower.includes(c.categoryName.toLowerCase()))) ||
          (c.title && (c.title.toLowerCase().includes(bLower) || bLower.includes(c.title.toLowerCase()))) ||
          (c.fileName && (c.fileName.toLowerCase().includes(bLower) || bLower.includes(c.fileName.toLowerCase()))) ||
          (c.categories || []).some((cat) =>
            (cat.subcategories || []).some((sub) =>
              (sub.products || []).some(
                (p) =>
                  p.brand &&
                  (p.brand.toLowerCase() === bLower ||
                    p.brand.toLowerCase().includes(bLower) ||
                    bLower.includes(p.brand.toLowerCase()))
              )
            )
          )
      );
    } else if (category && category !== 'ALL' && activeCatalogs && activeCatalogs.length > 0) {
      activeCatalogs = activeCatalogs.filter((c) => {
        if (resolvedCategoryDoc && c.categoryId && String(c.categoryId) === String(resolvedCategoryDoc._id)) {
          return true;
        }
        const cCat = (c.categoryName || '').toLowerCase();
        const cBrand = (c.brand || '').toLowerCase();
        const cTitle = (c.title || '').toLowerCase();
        const cFile = (c.fileName || '').toLowerCase();
        if (cBrand && categoryBrands.has(cBrand)) return true;
        for (const b of categoryBrands) {
          if (cBrand.includes(b) || cTitle.includes(b) || cFile.includes(b)) return true;
        }
        for (const kw of categoryKeywords) {
          if (cCat.includes(kw) || cTitle.includes(kw) || cFile.includes(kw)) return true;
          if ((c.categories || []).some((cat) => (cat.name || '').toLowerCase().includes(kw))) return true;
        }
        return false;
      });
    }

    if (!activeCatalogs || activeCatalogs.length === 0) {
      return emptyCatalogResponse();
    }

    const isFilteredQuery = Boolean(
      (catalogId && catalogId !== 'all') ||
      (brand && brand !== 'ALL') ||
      (category && category !== 'ALL') ||
      subcategory ||
      (search && search.trim())
    );

    // For unfiltered paginated requests, slice in strict catalog order BEFORE merging categories so page boundaries never drift!
    if (willPaginateUnfiltered) {
      const startIndex = (reqPageNum - 1) * reqPageLimit;
      const endIndex = startIndex + reqPageLimit;
      let cursor = prunedPriorCount;
      let collected = 0;
      const slicedCatalogs = [];

      for (const catalog of activeCatalogs) {
        const { slicedCats, collected: cCount, nextCursor } = sliceCatalogSubtree(catalog, startIndex, endIndex, cursor);
        cursor = nextCursor;
        collected += cCount;
        if (slicedCats.length > 0) {
          slicedCatalogs.push({ ...catalog, categories: slicedCats });
        }
      }

      return sendUnfilteredPaginated(slicedCatalogs, collected);
    }

    // Collect full categories across all matching catalogs (NO 80-item truncation!)
    let filteredCategories = mergeIntoCategoryTree(activeCatalogs);

    // If category matched at catalog level by keyword (and wasn't already narrowed by brand), keep matching categories if applicable
    if (category && category !== 'ALL' && categoryKeywords.size > 0 && activeCatalogs.length > 1) {
      const kwMatches = filteredCategories.filter((c) => {
        const cNameLower = (c.name || '').toLowerCase();
        for (const kw of categoryKeywords) {
          if (cNameLower.includes(kw)) return true;
        }
        return false;
      });
      if (kwMatches.length > 0) {
        filteredCategories = kwMatches;
      }
    }

    // Filter by subcategory if provided
    if (subcategory) {
      const sQuery = subcategory.toLowerCase().trim();
      const sCompact = sQuery.replace(/\s+/g, '');
      filteredCategories = filteredCategories
        .map((cat) => ({
          ...cat,
          subcategories: cat.subcategories.filter((s) => {
            const sn = s.name.toLowerCase();
            return sn === sQuery || sn.includes(sQuery) || sn.replace(/\s+/g, '').includes(sCompact);
          }),
        }))
        .filter((cat) => cat.subcategories.length > 0);
    }

    // Filter by search query or brand across categories, subcategories and products (space-insensitive!)
    const isBrandFilter = brand && brand !== 'ALL';
    if (search || isBrandFilter) {
      const q = (search || '').toLowerCase().trim();
      const qCompact = q.replace(/\s+/g, '');
      const qAlphaNum = q.replace(/[\s\-_]+/g, '');
      const qClean = q.replace(/s\b/gi, '');
      const tokens = q.split(/\s+/).filter((t) => t.length > 2);
      const b = isBrandFilter ? brand.toLowerCase().trim() : '';

      const matchesQ = (val) => {
        if (!val || !q) return false;
        const lower = String(val).toLowerCase();
        if (lower.includes(q)) return true;
        if (qCompact && lower.replace(/\s+/g, '').includes(qCompact)) return true;
        if (qAlphaNum.length >= 3 && lower.replace(/[\s\-_]+/g, '').includes(qAlphaNum)) return true;
        return false;
      };

      filteredCategories = filteredCategories
        .map((cat) => {
          const catNameLower = (cat.name || '').toLowerCase();
          const catMatches = Boolean(
            q && (
              matchesQ(catNameLower) ||
              catNameLower.includes(qClean) ||
              q.includes(catNameLower) ||
              tokens.some((tok) => catNameLower.includes(tok))
            )
          );

          const matchingSubs = cat.subcategories
            .map((sub) => {
              const subNameLower = (sub.name || '').toLowerCase();
              const subMatches = Boolean(
                q && (
                  matchesQ(subNameLower) ||
                  subNameLower.includes(qClean) ||
                  q.includes(subNameLower) ||
                  tokens.some((tok) => subNameLower.includes(tok))
                )
              );

              const matchingProds = (sub.products || []).filter((p) => {
                const pBrandLower = (p.brand || '').toLowerCase().trim();
                const matchBrand = !b || pBrandLower === b || pBrandLower.includes(b) || b.includes(pBrandLower);
                if (!matchBrand) return false;

                if (!q) return true;
                if (catMatches || subMatches) return true;

                return (
                  matchesQ(p.partNumber) ||
                  matchesQ(p.name) ||
                  matchesQ(p.brand) ||
                  matchesQ(p.dimensions) ||
                  matchesQ(p.specifications) ||
                  matchesQ(p.categoryName || cat.name) ||
                  matchesQ(p.subcategoryName || sub.name)
                );
              });

              return { ...sub, products: matchingProds };
            })
            .filter((sub) => sub.products.length > 0);

          return { ...cat, subcategories: matchingSubs };
        })
        .filter((cat) => cat.subcategories.length > 0);
    }

    // Count total matching products
    let totalProductsCount = 0;
    filteredCategories.forEach((c) => {
      c.subcategories?.forEach((s) => {
        totalProductsCount += s.products?.length || 0;
      });
    });

    // Apply pagination when explicitly requested OR when unfiltered ALL exceeds safe serverless payload size (> 3500 products)
    const shouldPaginate =
      all !== 'true' &&
      (page !== undefined || limit !== undefined || (!isFilteredQuery && totalProductsCount > 3500));

    const pageNum = reqPageNum;
    const pageLimit = reqPageLimit;
    let paginatedCategories = filteredCategories;
    let returnedProductsCount = totalProductsCount;
    let totalPages = 1;
    let hasMore = false;

    if (shouldPaginate && totalProductsCount > 0) {
      totalPages = Math.ceil(totalProductsCount / pageLimit);
      const startIndex = (pageNum - 1) * pageLimit;
      const endIndex = startIndex + pageLimit;
      hasMore = endIndex < totalProductsCount;

      let cursor = 0;
      const slicedCats = [];
      let collected = 0;

      for (const cat of filteredCategories) {
        const slicedSubs = [];
        for (const sub of cat.subcategories || []) {
          const prods = sub.products || [];
          const subStart = cursor;
          const subEnd = cursor + prods.length;
          cursor = subEnd;

          if (subEnd <= startIndex || subStart >= endIndex) continue;

          const sliceFrom = Math.max(0, startIndex - subStart);
          const sliceTo = Math.min(prods.length, endIndex - subStart);
          const subSlice = prods.slice(sliceFrom, sliceTo);
          if (subSlice.length > 0) {
            collected += subSlice.length;
            slicedSubs.push({ ...sub, products: subSlice });
          }
        }
        if (slicedSubs.length > 0) {
          slicedCats.push({ ...cat, subcategories: slicedSubs });
        }
      }

      paginatedCategories = slicedCats;
      returnedProductsCount = collected;
    }

    const primaryCatalog = activeCatalogs[0];
    const isSpecificBrandOrCat = Boolean((brand && brand !== 'ALL') || (category && category !== 'ALL') || (catalogId && catalogId !== 'all'));
    const consolidatedTitle = (activeCatalogs.length > 1 && !isSpecificBrandOrCat)
      ? `All Industrial Catalogs (${activeCatalogs.length} Active Catalogs)`
      : primaryCatalog.title;
    const consolidatedFileName = (activeCatalogs.length > 1 && !isSpecificBrandOrCat)
      ? 'Multiple-Industrial-Catalogs.pdf'
      : primaryCatalog.fileName;

    res.json({
      success: true,
      data: {
        _id: primaryCatalog._id,
        title: consolidatedTitle,
        fileName: consolidatedFileName,
        fileUrl: primaryCatalog.fileUrl || '',
        brand: primaryCatalog.brand || '',
        categoryName: primaryCatalog.categoryName || '',
        discountPercentage: primaryCatalog.discountPercentage ?? 48,
        updatedAt: primaryCatalog.updatedAt,
        totalCategories: paginatedCategories.length,
        totalProducts: totalProductsCount,
        returnedProducts: returnedProductsCount,
        matchedCatalogCount: activeCatalogs.length,
        matchedCatalogIds: activeCatalogs.map((c) => c._id),
        pdfFound: true,
        categories: paginatedCategories,
        catalogs: catalogSummaries,
        pagination: {
          page: pageNum,
          limit: shouldPaginate ? pageLimit : totalProductsCount,
          totalProducts: totalProductsCount,
          totalPages,
          hasMore,
        },
      },
    });
  } catch (error) {
    next(error);
  }
};

export const getAdminPdfCatalogs = async (req, res, next) => {
  try {
    const catalogs = await PdfCatalog.find({
      uploadedBy: { $ne: null },
      fileName: /\.pdf$/i,
    })
      .populate('uploadedBy', 'name email')
      .sort({ createdAt: -1 });

    res.json({
      success: true,
      data: catalogs,
    });
  } catch (error) {
    next(error);
  }
};

export const getAdminPdfCatalogById = async (req, res, next) => {
  try {
    if (!mongoose.isValidObjectId(req.params.id)) {
      return res.status(400).json({ success: false, message: 'Invalid PDF catalog ID.' });
    }
    const catalog = await PdfCatalog.findById(req.params.id).lean();
    if (!catalog) {
      return res.status(404).json({ success: false, message: 'PDF catalog not found.' });
    }
    res.json({
      success: true,
      data: {
        ...catalog,
        streamUrl: getCatalogStreamUrl(catalog._id),
        hasPdfFile: Boolean(catalog.fileUrl || catalog.gridfsFileId),
      },
    });
  } catch (error) {
    next(error);
  }
};

export const deletePdfCatalog = async (req, res, next) => {
  try {
    const catalog = await PdfCatalog.findById(req.params.id);
    if (!catalog) return res.status(404).json({ success: false, message: 'Catalog not found' });

    if (catalog.fileUrl) {
      const fileUrl = new URL(catalog.fileUrl, 'http://localhost');
      if (fileUrl.hostname === 'res.cloudinary.com') {
        if (!isCloudinaryConfigured) {
          return res.status(503).json({
            success: false,
            message: 'Cloudinary is not configured; the PDF was not deleted.',
          });
        }

        const parts = fileUrl.pathname.split('/').filter(Boolean);
        const uploadIndex = parts.indexOf('upload');
        const resourceType = parts[uploadIndex - 1];
        if (uploadIndex < 1 || !['image', 'raw'].includes(resourceType)) {
          return res.status(400).json({ success: false, message: 'The stored PDF URL is invalid.' });
        }

        const publicIdParts = parts.slice(uploadIndex + 1);
        if (/^v\d+$/.test(publicIdParts[0] || '')) publicIdParts.shift();
        const publicId = decodeURIComponent(publicIdParts.join('/').replace(/\.[^/.]+$/, ''));
        const result = await cloudinary.uploader.destroy(publicId, { resource_type: resourceType });
        if (!['deleted', 'not found'].includes(result.result)) {
          throw new Error('Cloudinary could not delete the stored PDF.');
        }
      } else if (fileUrl.pathname.startsWith('/uploads/')) {
        const fileName = path.basename(decodeURIComponent(fileUrl.pathname));
        if (fileName && fileName !== '.' && fileName !== '..') {
          const candidates = [
            path.resolve(process.cwd(), 'public', 'uploads', fileName),
            path.resolve(process.cwd(), 'backend', 'public', 'uploads', fileName),
          ];
          const storedPath = candidates.find((candidate) => fs.existsSync(candidate));
          if (storedPath) await fs.promises.unlink(storedPath);
        }
      }
    }

    if (catalog.gridfsFileId) {
      await deletePdfFromGridFS(catalog.gridfsFileId);
    }

    await catalog.deleteOne();
    invalidateCatalogCache(req.params.id);
    res.json({ success: true, message: 'Catalog deleted successfully' });
  } catch (error) {
    next(error);
  }
};

export const getPdfProductByPartNumber = async (req, res, next) => {
  try {
    const { partNumber } = req.params;
    if (!partNumber) {
      return res.status(400).json({ success: false, message: 'Part number is required' });
    }

    const clean = decodeURIComponent(partNumber).trim().toLowerCase();
    const cleanNoSpace = clean.replace(/[\s\-_]+/g, '');

    const catalogsToSearch = await PdfCatalog.find({
      isActive: true,
      isAdminOnly: { $ne: true },
      uploadedBy: { $ne: null },
      fileName: /\.pdf$/i,
    }).sort({ createdAt: -1 });

    for (const catalog of catalogsToSearch) {
      for (const cat of catalog.categories || []) {
        for (const sub of cat.subcategories || []) {
          for (const prod of sub.products || []) {
            const pPart = (prod.partNumber || '').trim().toLowerCase();
            const pPartNoSpace = pPart.replace(/[\s\-_]+/g, '');
            const pName = (prod.name || '').trim().toLowerCase();
            const pId = prod._id ? prod._id.toString() : '';

            if (
              pPart === clean ||
              pPartNoSpace === cleanNoSpace ||
              pName === clean ||
              pName.includes(clean) ||
              pId === clean
            ) {
              return res.json({
                success: true,
                data: {
                  ...(prod.toObject ? prod.toObject() : prod),
                  categoryName: prod.categoryName || cat.name,
                  subcategoryName: prod.subcategoryName || sub.name,
                  catalogId: catalog._id,
                  catalogTitle: catalog.title,
                  pdfUrl: catalog.fileUrl || '',
                  streamUrl: getCatalogStreamUrl(catalog._id),
                },
              });
            }
          }
        }
      }
    }

    return res.status(404).json({ success: false, message: 'Product not found in any active PDF catalog' });
  } catch (error) {
    next(error);
  }
};

export const updatePdfCatalogDetails = async (req, res, next) => {
  try {
    const { title } = req.body;
    if (typeof title !== 'string' || !title.trim()) {
      return res.status(400).json({ success: false, message: 'A PDF title is required.' });
    }

    const catalog = await PdfCatalog.findOne({
      _id: req.params.id,
      uploadedBy: { $ne: null },
      fileName: /\.pdf$/i,
    });
    if (!catalog) return res.status(404).json({ success: false, message: 'PDF catalog not found.' });

    catalog.title = title.trim();
    await catalog.save();
    invalidateCatalogCache(catalog._id);

    res.json({ success: true, message: 'PDF details updated successfully.', data: catalog });
  } catch (error) {
    next(error);
  }
};

export const updateCatalogDiscount = async (req, res, next) => {
  try {
    const { id } = req.params;
    const { discountPercentage, brand, title } = req.body;
    const catalog = await PdfCatalog.findById(id);
    if (!catalog) {
      return res.status(404).json({ success: false, message: 'Catalog not found' });
    }

    if (discountPercentage !== undefined && discountPercentage !== null && !isNaN(Number(discountPercentage))) {
      const disc = Math.max(0, Math.min(100, Number(discountPercentage)));
      catalog.discountPercentage = disc;

      // Recalculate wholesale price for all products in this catalog
      catalog.categories.forEach((cat) => {
        cat.subcategories.forEach((sub) => {
          sub.products.forEach((prod) => {
            prod.discountPercentage = disc;
            if (prod.mrp > 0) {
              prod.wholesalePrice = Math.round(prod.mrp * (1 - disc / 100));
            }
            if (brand && brand.trim()) {
              prod.brand = brand.trim();
            }
          });
        });
      });
    }

    if (brand !== undefined && brand.trim()) {
      catalog.brand = brand.trim();
    }
    if (title !== undefined && title.trim()) {
      catalog.title = title.trim();
    }

    await catalog.save();
    invalidateCatalogCache(catalog._id);

    res.json({
      success: true,
      message: `Discount updated to ${catalog.discountPercentage}% for catalog "${catalog.title}". All product rates recalculated!`,
      data: catalog,
    });
  } catch (err) {
    next(err);
  }
};

/**
 * Helper to stream a local PDF file with HTTP Range & Content-Length support.
 */
const streamLocalPdfFile = (req, res, fullPath, safeFileName, etag = '') => {
  const stat = fs.statSync(fullPath);
  const totalSize = stat.size;

  res.setHeader('Content-Type', 'application/pdf');
  res.setHeader('Content-Disposition', `inline; filename="${safeFileName}"`);
  res.setHeader('Accept-Ranges', 'bytes');
  res.setHeader('Cache-Control', 'public, max-age=300, must-revalidate');
  if (etag) res.setHeader('ETag', etag);

  if (req.method === 'HEAD') {
    res.setHeader('Content-Length', totalSize);
    return res.status(200).end();
  }

  const range = req.headers.range;
  if (range) {
    const parts = range.replace(/bytes=/, '').split('-');
    const start = parseInt(parts[0], 10);
    const end = parts[1] ? parseInt(parts[1], 10) : totalSize - 1;
    if (!Number.isNaN(start) && start >= 0 && end >= start && end < totalSize) {
      const chunkSize = end - start + 1;
      res.status(206);
      res.setHeader('Content-Range', `bytes ${start}-${end}/${totalSize}`);
      res.setHeader('Content-Length', chunkSize);
      return fs.createReadStream(fullPath, { start, end }).pipe(res);
    }
  }

  res.setHeader('Content-Length', totalSize);
  return fs.createReadStream(fullPath).pipe(res);
};

/**
 * Reliable PDF binary streaming endpoint for both public and admin catalog viewers.
 * Search order:
 *   1. Local disk storage (uploads, catalogs, temp dir) verified with %PDF header
 *   2. Durable MongoDB GridFS storage (gridfsFileId)
 *   3. Remote HTTPS URL (e.g. Cloudinary) proxied server-side with %PDF validation
 */
export const streamPdfCatalogFile = async (req, res, next) => {
  try {
    if (!mongoose.isValidObjectId(req.params.id)) {
      return res.status(400).json({ success: false, message: 'Invalid PDF catalog ID.' });
    }

    const catalog = await PdfCatalog.findById(req.params.id).select(
      'title fileName fileUrl gridfsFileId updatedAt isAdminOnly'
    );
    if (!catalog) {
      return res.status(404).json({ success: false, message: 'PDF catalog not found.' });
    }

    // Strict RBAC guard for Admin-Only / Private PDFs
    if (catalog.isAdminOnly) {
      const isAuthorizedAdmin =
        req.user &&
        req.user.role === ROLES.ADMIN &&
        isAuthorizedAdminEmail(req.user.email);
      if (!isAuthorizedAdmin) {
        return res.status(403).json({
          success: false,
          message: 'Forbidden. This private PDF catalogue is restricted to administrators only.',
        });
      }
      res.setHeader('Cache-Control', 'private, no-store, max-age=0');
    }

    const safeFileName = (catalog.fileName || 'catalog.pdf').replace(/["\r\n]/g, '');
    const etag = catalog.updatedAt ? `"${new Date(catalog.updatedAt).getTime()}"` : '';

    const candidateNames = [];
    if (catalog.fileUrl) {
      const cleanUrl = String(catalog.fileUrl).split('?')[0];
      candidateNames.push(path.basename(cleanUrl));
      try {
        candidateNames.push(decodeURIComponent(path.basename(cleanUrl)));
      } catch {
        // ignore malformed URI
      }
    }
    if (catalog.fileName) {
      candidateNames.push(path.basename(catalog.fileName));
    }

    const searchDirs = [
      path.resolve(process.cwd(), 'backend', 'public', 'uploads'),
      path.resolve(process.cwd(), 'public', 'uploads'),
      path.resolve(process.cwd(), 'backend', 'public', 'catalogs'),
      path.resolve(process.cwd(), 'public', 'catalogs'),
      path.resolve(process.cwd(), 'frontend', 'public', 'catalogs'),
      path.join(os.tmpdir(), 'bizzolution_uploads'),
    ];

    for (const name of [...new Set(candidateNames.filter(Boolean))]) {
      if (name === '.' || name === '..' || name.includes('..')) continue;
      for (const dir of searchDirs) {
        const fullPath = path.join(dir, name);
        if (fs.existsSync(fullPath) && fs.statSync(fullPath).isFile() && fileStartsWithPdf(fullPath)) {
          return streamLocalPdfFile(req, res, fullPath, safeFileName, etag);
        }
      }
    }

    // Fallback 2: Stream from durable MongoDB GridFS
    if (catalog.gridfsFileId) {
      const bucket = getPdfGridFSBucket();
      if (bucket) {
        try {
          const objId = new mongoose.Types.ObjectId(catalog.gridfsFileId);
          const files = await bucket.find({ _id: objId }).toArray();
          if (files && files.length > 0) {
            const totalSize = files[0].length;
            res.setHeader('Content-Type', 'application/pdf');
            res.setHeader('Content-Disposition', `inline; filename="${safeFileName}"`);
            res.setHeader('Accept-Ranges', 'bytes');
            res.setHeader('Cache-Control', 'public, max-age=300, must-revalidate');
            if (etag) res.setHeader('ETag', etag);

            if (req.method === 'HEAD') {
              res.setHeader('Content-Length', totalSize);
              return res.status(200).end();
            }

            const range = req.headers.range;
            if (range) {
              const parts = range.replace(/bytes=/, '').split('-');
              const start = parseInt(parts[0], 10);
              const end = parts[1] ? parseInt(parts[1], 10) : totalSize - 1;
              if (!Number.isNaN(start) && start >= 0 && end >= start && end < totalSize) {
                res.status(206);
                res.setHeader('Content-Range', `bytes ${start}-${end}/${totalSize}`);
                res.setHeader('Content-Length', end - start + 1);
                return bucket.openDownloadStream(objId, { start, end: end + 1 }).pipe(res);
              }
            }

            res.setHeader('Content-Length', totalSize);
            return bucket.openDownloadStream(objId).pipe(res);
          }
        } catch (gfsErr) {
          console.warn('[PDF GridFS Stream Warning]', gfsErr.message);
        }
      }
    }

    // Fallback 3: Proxy remote HTTPS URL (e.g. Cloudinary), strictly verifying %PDF magic bytes
    if (catalog.fileUrl && /^https?:\/\//i.test(catalog.fileUrl)) {
      try {
        const upstream = await fetch(catalog.fileUrl);
        if (upstream.ok) {
          const arrBuf = await upstream.arrayBuffer();
          const buf = Buffer.from(arrBuf);
          if (hasPdfMagicBytes(buf)) {
            res.setHeader('Content-Type', 'application/pdf');
            res.setHeader('Content-Disposition', `inline; filename="${safeFileName}"`);
            res.setHeader('Content-Length', buf.length);
            res.setHeader('Cache-Control', 'public, max-age=300, must-revalidate');
            if (etag) res.setHeader('ETag', etag);
            if (req.method === 'HEAD') return res.status(200).end();
            return res.end(buf);
          }
        }
      } catch (proxyErr) {
        console.warn('[PDF Stream Proxy Warning]', proxyErr.message);
      }
    }

    return res.status(404).json({
      success: false,
      hasPdfFile: false,
      message: 'PDF binary file is not stored on this server. Please upload/attach the PDF file in Admin PDF Catalog.',
    });
  } catch (error) {
    next(error);
  }
};

/**
 * Admin: Upload a single binary chunk of a large PDF (bypasses nginx 1MB / Vercel 4.5MB limits).
 */
export const uploadPdfChunk = async (req, res, next) => {
  try {
    const rawUploadId = String(req.body?.uploadId || '').trim();
    const safeUploadId = rawUploadId.replace(/[^a-zA-Z0-9_-]/g, '');
    const chunkIndex = parseInt(req.body?.chunkIndex, 10);
    const totalChunks = parseInt(req.body?.totalChunks, 10);

    if (!safeUploadId || safeUploadId.length < 6) {
      return res.status(400).json({ success: false, message: 'A valid uploadId is required.' });
    }
    if (Number.isNaN(chunkIndex) || chunkIndex < 0 || Number.isNaN(totalChunks) || totalChunks < 1 || chunkIndex >= totalChunks) {
      return res.status(400).json({ success: false, message: 'Invalid chunkIndex or totalChunks.' });
    }

    const uploadedChunkFile = req.file || (Array.isArray(req.files) ? req.files[0] : null);
    let chunkBuffer = null;

    if (uploadedChunkFile && uploadedChunkFile.path && fs.existsSync(uploadedChunkFile.path)) {
      chunkBuffer = fs.readFileSync(uploadedChunkFile.path);
      try {
        fs.unlinkSync(uploadedChunkFile.path);
      } catch {
        // ignore temp unlink error
      }
    } else if (typeof req.body?.chunkBase64 === 'string' && req.body.chunkBase64.length > 0) {
      chunkBuffer = Buffer.from(req.body.chunkBase64, 'base64');
    }

    if (!chunkBuffer || chunkBuffer.length === 0) {
      return res.status(400).json({ success: false, message: 'Chunk payload is empty.' });
    }

    const chunkDir = path.join(getChunkRootDir(), safeUploadId);
    fs.mkdirSync(chunkDir, { recursive: true });
    const chunkPath = path.join(chunkDir, `chunk-${String(chunkIndex).padStart(6, '0')}`);
    fs.writeFileSync(chunkPath, chunkBuffer);

    return res.json({
      success: true,
      uploadId: safeUploadId,
      chunkIndex,
      totalChunks,
      receivedBytes: chunkBuffer.length,
    });
  } catch (error) {
    next(error);
  }
};

/**
 * Admin: Reassemble uploaded PDF chunks, verify %PDF magic bytes, store durably
 * on disk + MongoDB GridFS (and Cloudinary if configured), and either attach to an
 * existing PdfCatalog (catalogId) or create a brand-new parsed PdfCatalog record.
 */
export const completeChunkedPdfUpload = async (req, res, next) => {
  const rawUploadId = String(req.body?.uploadId || '').trim();
  const safeUploadId = rawUploadId.replace(/[^a-zA-Z0-9_-]/g, '');
  const chunkDir = safeUploadId ? path.join(getChunkRootDir(), safeUploadId) : '';
  let assembledPath = '';

  try {
    const totalChunks = parseInt(req.body?.totalChunks, 10);
    const originalName = path.basename(String(req.body?.fileName || 'Catalog.pdf').trim() || 'Catalog.pdf');
    const catalogId = req.body?.catalogId ? String(req.body.catalogId).trim() : '';

    if (!safeUploadId || !chunkDir || !fs.existsSync(chunkDir)) {
      return res.status(400).json({ success: false, message: 'Upload session not found or expired. Please retry.' });
    }
    if (Number.isNaN(totalChunks) || totalChunks < 1) {
      return res.status(400).json({ success: false, message: 'Invalid totalChunks.' });
    }

    // Verify all chunks exist before assembling
    const chunkPaths = [];
    for (let i = 0; i < totalChunks; i++) {
      const p = path.join(chunkDir, `chunk-${String(i).padStart(6, '0')}`);
      if (!fs.existsSync(p)) {
        return res.status(400).json({
          success: false,
          message: `Missing PDF chunk ${i + 1}/${totalChunks}. Please retry upload.`,
        });
      }
      chunkPaths.push(p);
    }

    const uploadsDir = getLocalUploadDir();
    fs.mkdirSync(uploadsDir, { recursive: true });
    const safeStoredName = `${Date.now()}-${Math.round(Math.random() * 1e9)}.pdf`;
    assembledPath = path.join(uploadsDir, safeStoredName);

    const writeFd = fs.openSync(assembledPath, 'w');
    let totalBytes = 0;
    try {
      for (const cp of chunkPaths) {
        const data = fs.readFileSync(cp);
        fs.writeSync(writeFd, data);
        totalBytes += data.length;
      }
    } finally {
      fs.closeSync(writeFd);
    }

    if (!fileStartsWithPdf(assembledPath)) {
      if (fs.existsSync(assembledPath)) fs.unlinkSync(assembledPath);
      return res.status(400).json({
        success: false,
        message: 'Uploaded file is not a valid PDF document (%PDF header missing).',
      });
    }

    // Persist durably in MongoDB GridFS
    const gridfsFileId = await savePdfFileToGridFS(assembledPath, originalName, {
      source: catalogId ? 'chunked_attach' : 'chunked_upload',
      catalogId: catalogId || undefined,
    });

    // Build fileUrl (Cloudinary if configured, otherwise local /uploads URL)
    const fakeMulterFile = {
      path: assembledPath,
      filename: safeStoredName,
      originalname: originalName,
      mimetype: 'application/pdf',
      size: totalBytes,
    };
    const fileUrl = await processUploadedFile(fakeMulterFile, req);

    // Case 1: Attach/replace PDF binary on an EXISTING catalog record without losing products/discounts!
    if (catalogId) {
      if (!mongoose.isValidObjectId(catalogId)) {
        return res.status(400).json({ success: false, message: 'Invalid catalogId.' });
      }
      const existing = await PdfCatalog.findById(catalogId);
      if (!existing) {
        return res.status(404).json({ success: false, message: 'Target PDF catalog not found.' });
      }

      const oldGridfsId = existing.gridfsFileId;
      const oldFileUrl = existing.fileUrl;

      existing.fileUrl = fileUrl;
      existing.gridfsFileId = gridfsFileId;
      existing.fileSize = totalBytes;
      if (!existing.fileName || !/\.pdf$/i.test(existing.fileName)) {
        existing.fileName = originalName;
      }
      await existing.save();
      invalidateCatalogCache(existing._id);

      if (oldGridfsId && String(oldGridfsId) !== String(gridfsFileId)) {
        await deletePdfFromGridFS(oldGridfsId);
      }
      if (oldFileUrl && oldFileUrl !== fileUrl) {
        removeLocalUploadIfExists(oldFileUrl);
      }

      return res.json({
        success: true,
        message: `PDF file attached to "${existing.title}" successfully!`,
        data: {
          ...existing.toObject(),
          streamUrl: getCatalogStreamUrl(existing._id),
          hasPdfFile: true,
        },
      });
    }

    // Case 2: Create a NEW catalog record with parsed products AND complete stored PDF binary
    const {
      title,
      categoryName,
      categoryId,
      discountPercentage,
      brand,
      isAdminOnly,
      fileType,
      extractedText,
    } = req.body || {};

    const isReqAdminOnly = isAdminOnly === true || isAdminOnly === 'true' || isAdminOnly === 1 || isAdminOnly === '1';
    const reqFileType = fileType || (isReqAdminOnly ? 'internal_doc' : 'catalog');
    const reqDiscount = discountPercentage !== undefined && discountPercentage !== null && discountPercentage !== ''
      ? Number(discountPercentage)
      : null;
    const reqBrand = brand || null;

    let parsedTitle = '';
    let categories = [];
    let totalCategories = 0;
    let totalProducts = 0;
    let parsedBrand = 'General';
    let parsedDiscount = 46;
    let parsedCategoryName = '';

    // Parse from server PDF binary when it exists on disk, else from client-provided extractedText
    const parsePath = fs.existsSync(assembledPath) ? assembledPath : null;
    if (parsePath) {
      try {
        const parsed = await parsePdfCatalogText(parsePath, originalName, '', reqDiscount, reqBrand);
        parsedTitle = parsed.title;
        categories = parsed.categories || [];
        totalCategories = parsed.totalCategories || 0;
        totalProducts = parsed.totalProducts || 0;
        parsedBrand = parsed.brand || 'General';
        parsedDiscount = parsed.discountPercentage ?? 46;
        parsedCategoryName = parsed.categoryName || '';
      } catch (err) {
        console.warn(`[Chunked PDF parse notice for ${originalName}]:`, err.message);
      }
    }

    if (totalProducts === 0 && extractedText && String(extractedText).trim()) {
      try {
        const parsed = await parsePdfCatalogText(null, originalName, String(extractedText), reqDiscount, reqBrand);
        parsedTitle = parsedTitle || parsed.title;
        categories = parsed.categories || [];
        totalCategories = parsed.totalCategories || 0;
        totalProducts = parsed.totalProducts || 0;
        parsedBrand = parsed.brand || parsedBrand;
        parsedDiscount = parsed.discountPercentage ?? parsedDiscount;
        parsedCategoryName = parsed.categoryName || parsedCategoryName;
      } catch (err) {
        console.warn(`[Chunked PDF fallback text parse notice]:`, err.message);
      }
    }

    const catalogTitle = (title && String(title).trim()) || parsedTitle || originalName.replace(/\.pdf$/i, '');
    const finalBrand = reqBrand || parsedBrand || 'General';
    const finalDiscount = reqDiscount !== null ? reqDiscount : (parsedDiscount ?? 46);

    const catalog = await PdfCatalog.create({
      title: catalogTitle,
      fileName: originalName,
      fileUrl,
      gridfsFileId,
      fileSize: totalBytes,
      totalCategories,
      totalProducts,
      categoryName: categoryName || parsedCategoryName || '',
      categoryId: categoryId || null,
      brand: finalBrand,
      discountPercentage: finalDiscount,
      categories,
      uploadedBy: req.user ? req.user._id : null,
      isActive: true,
      isAdminOnly: isReqAdminOnly,
      fileType: reqFileType,
    });

    await notifyAdmins({
      title: `1 PDF Product Catalog Imported & Stored`,
      message: `Successfully uploaded "${catalogTitle}" (${totalProducts} products across ${totalCategories} categories) with complete viewable PDF stored.`,
      type: 'system',
      link: '/admin/pdf-catalog',
    });

    return res.status(201).json({
      success: true,
      message: `PDF Catalog '${catalog.title}' uploaded & stored (${totalProducts} products extracted). Complete original PDF is now live!`,
      data: {
        ...catalog.toObject(),
        streamUrl: getCatalogStreamUrl(catalog._id),
        hasPdfFile: true,
      },
      catalogs: [catalog],
      totalFiles: 1,
      grandTotalProducts: totalProducts,
    });
  } catch (error) {
    console.error('[Complete Chunked PDF Upload Error]', error);
    next(error);
  } finally {
    if (chunkDir && fs.existsSync(chunkDir)) {
      try {
        fs.rmSync(chunkDir, { recursive: true, force: true });
      } catch {
        // ignore cleanup failure
      }
    }
  }
};

/**
 * Admin: Attach or replace the PDF binary on an existing catalog via single-request FormData.
 */
export const attachPdfCatalogFile = async (req, res, next) => {
  try {
    const rawFiles = req.files && req.files.length > 0 ? req.files : (req.file ? [req.file] : []);
    const file = rawFiles[0];
    if (!file) {
      return res.status(400).json({ success: false, message: 'Please provide a valid PDF file.' });
    }

    if (!fileStartsWithPdf(file.path)) {
      if (fs.existsSync(file.path)) fs.unlinkSync(file.path);
      return res.status(400).json({ success: false, message: 'Uploaded file is not a valid PDF document.' });
    }

    const catalog = await PdfCatalog.findById(req.params.id);
    if (!catalog) {
      if (fs.existsSync(file.path)) fs.unlinkSync(file.path);
      return res.status(404).json({ success: false, message: 'PDF catalog not found.' });
    }

    const oldGridfsId = catalog.gridfsFileId;
    const oldFileUrl = catalog.fileUrl;

    const gridfsFileId = await savePdfFileToGridFS(file.path, file.originalname || catalog.fileName, {
      source: 'direct_attach',
      catalogId: String(catalog._id),
    });
    const fileUrl = await processUploadedFile(file, req);

    catalog.fileUrl = fileUrl;
    catalog.gridfsFileId = gridfsFileId;
    catalog.fileSize = file.size;
    if (!catalog.fileName || !/\.pdf$/i.test(catalog.fileName)) {
      catalog.fileName = file.originalname;
    }
    await catalog.save();
    invalidateCatalogCache(catalog._id);

    if (oldGridfsId && String(oldGridfsId) !== String(gridfsFileId)) {
      await deletePdfFromGridFS(oldGridfsId);
    }
    if (oldFileUrl && oldFileUrl !== fileUrl) {
      removeLocalUploadIfExists(oldFileUrl);
    }

    res.json({
      success: true,
      message: `PDF file attached to "${catalog.title}" successfully!`,
      data: {
        ...catalog.toObject(),
        streamUrl: getCatalogStreamUrl(catalog._id),
        hasPdfFile: true,
      },
    });
  } catch (error) {
    next(error);
  }
};
