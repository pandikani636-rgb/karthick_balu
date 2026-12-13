import React, { useState, useEffect, useMemo } from 'react';
import { Link } from 'react-router-dom';
import {
  Search,
  Layers,
  Sparkles,
  ShieldCheck,
  Truck,
  CheckCircle2,
  FileText,
  FileSpreadsheet,
  ArrowRight,
  ExternalLink,
  ChevronRight,
  ChevronDown,
  ShoppingBag,
  BadgePercent,
  Check,
  X,
  Eye,
  SlidersHorizontal,
  AlertCircle,
  RotateCcw,
  UploadCloud,
  HelpCircle,
  Trash2,
  Plus,
  Minus,
  Printer,
  Download,
} from 'lucide-react';
import api, { getAssetUrl } from '../../services/api';
import { useAuth } from '../../context/AuthContext';
import { useSite } from '../../context/SiteContext';
import { useLanguage } from '../../context/LanguageContext';
import { formatCurrency } from '../../utils/formatters';
import { Button } from './Button';
import { Spinner } from './Spinner';
import { showSuccessAlert, showErrorAlert, showToast } from '../../utils/alerts';
import { contentService } from '../../services/contentService';
import { BalumuniInvoice } from './BalumuniInvoice';
import pixBeltsData from '../../data/pixBeltsCatalogData.json';

// Authentic technical profile image map for every section in the PDF
export const getSectionImage = (sectionName = '') => {
  const norm = (sectionName || '').toLowerCase().trim();
  if (!norm) return '/belts/pix-section-c.jpg';

  // Section D (32 x 19 mm) Heavy Duty wrapped V-belt
  if (norm.includes('section d') || norm.includes('32 x 19') || norm === 'd') {
    return '/belts/pix-section-d.jpg';
  }
  // Section E (38 x 23 mm) Heavy Crusher Drive
  if (norm.includes('section e') || norm.includes('38 x 23') || norm === 'e') {
    return '/belts/pix-section-e.jpg';
  }
  // Section C (22 x 14 mm) & Section CC Classical wrapped V-belt
  if (norm.includes('section cc') || norm.includes('22 x 17') || norm.includes('cx')) {
    return '/belts/pix-section-c.jpg';
  }
  if (norm.includes('section c') || norm.includes('22 x 14') || norm === 'c') {
    return '/belts/pix-section-c.jpg';
  }
  // Section B (17 x 11 mm) & Section BB
  if (norm.includes('section bb') || norm.includes('17 x 14') || norm.includes('bx')) {
    return '/belts/pix-section-b.jpg';
  }
  if (norm.includes('section b') || norm.includes('17 x 11') || norm === 'b') {
    return '/belts/pix-section-b.jpg';
  }
  // Section A (13 x 8 mm), Section AA, FHP
  if (norm.includes('section aa') || norm.includes('13 x 10') || norm.includes('ax')) {
    return '/belts/pix-section-a.jpg';
  }
  if (norm.includes('section a') || norm.includes('13 x 8') || norm.includes('fhp') || norm === 'a') {
    return '/belts/pix-section-a.jpg';
  }
  // 3V, 5V, 8V Narrow Heavy Duty Cogged Belts
  if (norm.includes('3v') || norm.includes('5v') || norm.includes('8v')) {
    return '/belts/PIX 8V-1900 Heavy Duty V-Belt.jpg';
  }
  // Wedge Belts
  if (norm.includes('spz') || norm.includes('spa') || norm.includes('spb')) {
    return '/belts/PIX SPC 2360 Wedge Belt.jpg';
  }
  if (norm.includes('spc') || norm.includes('xpz') || norm.includes('xpa') || norm.includes('xpb') || norm.includes('xpc')) {
    return '/belts/PIX SPC PT 3150 Power Transmission.jpg';
  }
  // Industrial Bearings
  if (norm.includes('deep groove') || norm.includes('ball bearing')) {
    return '/bearings/img10.jpg';
  }
  if (norm.includes('taper') || norm.includes('roller')) {
    return '/bannerImages/nbcandTapper role.webp';
  }
  if (norm.includes('spherical')) {
    return '/bearings/img3.jpg';
  }
  if (norm.includes('angular')) {
    return '/bearings/img1.jpg';
  }
  // Machinery & Drives
  if (norm.includes('pulley') || norm.includes('bush')) {
    return '/bannerImages/img4.jpg';
  }
  if (norm.includes('motor')) {
    return '/bannerImages/siemens.jpg';
  }
  if (norm.includes('gear')) {
    return '/bannerImages/santhiGears.jpg';
  }

  return SECTION_IMAGE_MAP[norm] || '/belts/pix-section-c.jpg';
};

const SECTION_IMAGE_MAP = {
  'section a': '/belts/pix-section-a.jpg',
  'section a (13 x 8 mm)': '/belts/pix-section-a.jpg',
  'section b': '/belts/pix-section-b.jpg',
  'section b (17 x 11 mm)': '/belts/pix-section-b.jpg',
  'section c': '/belts/pix-section-c.jpg',
  'section c (22 x 14 mm)': '/belts/pix-section-c.jpg',
  'section d': '/belts/pix-section-d.jpg',
  'section d (32 x 19 mm)': '/belts/pix-section-d.jpg',
  'section e': '/belts/pix-section-e.jpg',
  'section e (38 x 23 mm)': '/belts/pix-section-e.jpg',
  'fractional horsepower (fhp series)': '/belts/pix-section-a.jpg',
  'section aa': '/belts/pix-section-a.jpg',
  'section aa (13 x 10 mm)': '/belts/pix-section-a.jpg',
  'section bb': '/belts/pix-section-b.jpg',
  'section bb (17 x 14 mm)': '/belts/pix-section-b.jpg',
  'section cc': '/belts/pix-section-c.jpg',
  'section cc (22 x 17 mm)': '/belts/pix-section-c.jpg',
  'spz wedge profile (10 x 8 mm)': '/belts/PIX SPC 2360 Wedge Belt.jpg',
  'spa wedge profile (13 x 10 mm)': '/belts/PIX SPC 2360 Wedge Belt.jpg',
  'spb wedge profile (17 x 14 mm)': '/belts/PIX SPC 2360 Wedge Belt.jpg',
  'spc wedge profile (22 x 18 mm)': '/belts/PIX SPC PT 3150 Power Transmission.jpg',
  '3v section (9.7 x 8 mm)': '/belts/PIX 8V-1900 Heavy Duty V-Belt.jpg',
  '5v section (15.8 x 13.5 mm)': '/belts/PIX 8V-1900 Heavy Duty V-Belt.jpg',
  '8v section': '/belts/PIX 8V-1900 Heavy Duty V-Belt.jpg',
  '8v section (25.4 x 23 mm)': '/belts/PIX 8V-1900 Heavy Duty V-Belt.jpg',
  '8v section (25.4 x 23 mm, mfg. range: 86.5" to 933.5")': '/belts/PIX 8V-1900 Heavy Duty V-Belt.jpg',
  'ax cogged section (13 x 8 mm)': '/belts/pix-section-a.jpg',
  'bx cogged section (17 x 11 mm)': '/belts/pix-section-b.jpg',
  'cx cogged section (22 x 14 mm)': '/belts/pix-section-c.jpg',
  'xpz / xpa / xpb / xpc cogged wedge': '/belts/PIX SPC PT 3150 Power Transmission.jpg',
  'deep groove ball bearings': '/bearings/img10.jpg',
  'taper roller bearings': '/bannerImages/nbcandTapper role.webp',
  'spherical roller bearings': '/bearings/img3.jpg',
  'angular contact bearings': '/bearings/img1.jpg',
  'heavy series & precision bearings': '/bearings/img3.jpg',
  'taper lock bush pulleys': '/bannerImages/img4.jpg',
  'electric motors': '/bannerImages/siemens.jpg',
  'industrial gears': '/bannerImages/santhiGears.jpg',
};

// Section specifications & pitch calculation rules
const SECTION_SPEC_MAP = {
  'section a': {
    profile: '13mm Top Width × 8mm Thickness',
    angle: '40° V-Angle',
    pitchFactor: 'Pitch Length = Inside Length + 30mm',
    application: 'Industrial Machinery, Compressors, Lathes, Textile Mills',
  },
  'section b': {
    profile: '17mm Top Width × 11mm Thickness',
    angle: '40° V-Angle',
    pitchFactor: 'Pitch Length = Inside Length + 43mm',
    application: 'Heavy Crushers, Industrial Blowers, Machine Tools',
  },
  'section c': {
    profile: '22mm Top Width × 14mm Thickness',
    angle: '40° V-Angle',
    pitchFactor: 'Pitch Length = Inside Length + 58mm',
    application: 'Heavy Duty Power Transmission, Mining, Cement Mills',
  },
  'section d': {
    profile: '32mm Top Width × 19mm Thickness',
    angle: '40° V-Angle',
    pitchFactor: 'Pitch Length = Inside Length + 75mm',
    application: 'Severe Shock Loads, Marine Drives, Sugar Plant Crushers',
  },
  'section e': {
    profile: '38mm Top Width × 23mm Thickness',
    angle: '40° V-Angle',
    pitchFactor: 'Pitch Length = Inside Length + 80mm',
    application: 'Massive Industrial Mill Drives, Stone Crushers, Marine Engines',
  },
  'section bb': {
    profile: '17mm Top Width × 14mm Thickness',
    angle: 'Hexagonal Double V Profile',
    pitchFactor: 'Effective Pitch at Mid-Plane Pitch Line',
    application: 'Serpentine Drives, Rice Mills, Textile Carding Machines',
  },
  'spz': {
    profile: '10mm Top Width × 8mm Thickness',
    angle: '38° Wedge Angle',
    pitchFactor: 'High-speed compact wedge drives',
    application: 'Automotive Auxiliaries, Compact High-Speed Drives',
  },
  'spa': {
    profile: '13mm Top Width × 10mm Thickness',
    angle: '38° Wedge Angle',
    pitchFactor: 'Medium high-torque narrow drives',
    application: 'Pumps, Generators, Industrial Fans',
  },
  'spb': {
    profile: '16mm Top Width × 13mm Thickness',
    angle: '38° Wedge Angle',
    pitchFactor: 'Heavy narrow wedge drives',
    application: 'Rock Crushers, Heavy Conveyors, Hammer Mills',
  },
  'spc': {
    profile: '22mm Top Width × 18mm Thickness',
    angle: '38° Wedge Angle',
    pitchFactor: 'Maximum power transmission wedge',
    application: 'Steel Mills, Heavy Mining, Ball Mills, Turbines',
  },
  '8v': {
    profile: '25.4mm Top Width × 23mm Thickness | Mfg. range: 86.5" to 933.5"',
    angle: '38° Deep Wedge Angle',
    pitchFactor: 'Ultra heavy space-saver drive',
    application: 'Extrusion Presses, Oil Field Rigs, Heavy Crushers',
  },
  'deep groove ball bearings': {
    profile: 'Single Row Deep Groove Radial Ball Geometry',
    angle: 'Concentric Deep Raceways, Low Friction Torque',
    pitchFactor: 'IS 6455 / ISO 15 Dimension Series (EMQ Quality)',
    application: 'Electric Motors, Machine Tools, Pumps, Gearboxes, High-RPM Shafts',
  },
  'tapered roller bearings': {
    profile: 'Conical Tapered Roller Cup & Cone Matched Assembly',
    angle: 'Tapered Contact Angle for Combined Heavy Radial & Thrust Loads',
    pitchFactor: 'ISO 355 / ANSI ABMA Metric & Inch Series Tolerances',
    application: 'Automotive Axles, Mill Reduction Drives, Crushers, Wheel Hubs',
  },
};

// Flexible Part Number & Size Matcher: handles b25 -> B 25, bb60 -> BB 60, spc2360 -> SPC 2360, 6204, etc.
export const matchPartNumber = (partNumber, query) => {
  if (!partNumber || !query) return false;

  const pRaw = partNumber.trim().toLowerCase();
  const qRaw = query.trim().toLowerCase();

  // 1. Direct substring match
  if (pRaw.includes(qRaw)) return true;

  // 2. Whitespace & hyphen stripped exact / inclusion match
  const pClean = pRaw.replace(/[\s\-_./]+/g, '');
  const qClean = qRaw.replace(/[\s\-_./]+/g, '');

  if (pClean === qClean || pClean.includes(qClean) || qClean.includes(pClean)) {
    return true;
  }

  // 3. Number only matching (e.g. typing "25" matches "B 25", "2360" matches "SPC 2360")
  const qNums = qRaw.match(/\d+/g);
  const pNums = pRaw.match(/\d+/g);
  if (qNums && pNums && qNums.join('') === pNums.join('')) {
    return true;
  }

  return false;
};

// Verified standard catalog configurations for primary stocked makes (when no custom PDF is uploaded)
const STANDARD_BRAND_CATALOGS = {
  nbc: {
    title: 'NBC Bearings Official Industrial Price List & Catalog',
    fileName: 'NBC-Industrial-Bearings-Price-List.pdf',
    fileUrl: '/sample-catalog.pdf',
    brand: 'NBC',
    discountPercentage: 48,
    sections: [
      {
        name: 'Deep Groove Ball Bearings (6200 / 6300 Series)',
        categoryName: 'Industrial Bearings',
        image: '/bearings/img10.jpg',
        description: 'Electric Motor Quality (EMQ) precision radial ball bearings manufactured by NBC (NEI Ltd.)',
        products: [
          {
            partNumber: '6204',
            name: 'NBC 6204 Single Row Deep Groove Ball Bearing',
            brand: 'NBC',
            section: 'Deep Groove Ball Bearing',
            categoryName: 'Industrial Bearings',
            subcategoryName: 'Deep Groove Ball Bearings (6200 / 6300 Series)',
            image: '/bearings/img10.jpg',
            mrp: 240,
            discountPercentage: 48,
            wholesalePrice: 125,
            specifications: 'Bore 20mm, OD 47mm, Width 14mm • Standard Radial Motor Quality',
            inStock: true,
          },
          {
            partNumber: '6205',
            name: 'NBC 6205 Single Row Deep Groove Ball Bearing',
            brand: 'NBC',
            section: 'Deep Groove Ball Bearing',
            categoryName: 'Industrial Bearings',
            subcategoryName: 'Deep Groove Ball Bearings (6200 / 6300 Series)',
            image: '/bearings/img10.jpg',
            mrp: 310,
            discountPercentage: 48,
            wholesalePrice: 161,
            specifications: 'Bore 25mm, OD 52mm, Width 15mm • Electric Motor Quality (EMQ)',
            inStock: true,
          },
          {
            partNumber: '6305',
            name: 'NBC 6305 Heavy Series Radial Ball Bearing',
            brand: 'NBC',
            section: 'Deep Groove Ball Bearing',
            categoryName: 'Industrial Bearings',
            subcategoryName: 'Deep Groove Ball Bearings (6200 / 6300 Series)',
            image: '/bearings/img10.jpg',
            mrp: 490,
            discountPercentage: 48,
            wholesalePrice: 255,
            specifications: 'Bore 25mm, OD 62mm, Width 17mm • High Dynamic Load Rating',
            inStock: true,
          },
          {
            partNumber: '6308',
            name: 'NBC 6308 Heavy Duty Radial Bearing',
            brand: 'NBC',
            section: 'Deep Groove Ball Bearing',
            categoryName: 'Industrial Bearings',
            subcategoryName: 'Deep Groove Ball Bearings (6200 / 6300 Series)',
            image: '/bearings/img10.jpg',
            mrp: 780,
            discountPercentage: 48,
            wholesalePrice: 406,
            specifications: 'Bore 40mm, OD 90mm, Width 23mm • C3 Internal Clearance',
            inStock: true,
          },
          {
            partNumber: '6405ZZ C3',
            name: 'NBC 6405ZZ C3 Heavy Deep Groove Bearing (Both Sides Metal Shield)',
            brand: 'NBC',
            section: 'Deep Groove Ball Bearing',
            categoryName: 'Industrial Bearings',
            subcategoryName: 'Deep Groove Ball Bearings (6200 / 6300 Series)',
            image: '/bearings/img10.jpg',
            mrp: 1450,
            discountPercentage: 48,
            wholesalePrice: 754,
            specifications: 'Bore 25mm, OD 80mm, Width 21mm, C3 Internal Clearance',
            inStock: true,
          },
        ],
      },
      {
        name: 'Tapered Roller Bearings (Metric & Imperial)',
        categoryName: 'Industrial Bearings',
        image: '/bannerImages/nbcandTapper role.webp',
        description: 'High capacity cup and cone matched assemblies for heavy shock loads and gearbox shafts',
        products: [
          {
            partNumber: 'LM 11949/10',
            name: 'NBC LM 11949/10 Precision Tapered Roller Bearing (Cup & Cone)',
            brand: 'NBC',
            section: 'Tapered Roller Bearing',
            categoryName: 'Industrial Bearings',
            subcategoryName: 'Tapered Roller Bearings (Metric & Imperial)',
            image: '/bannerImages/nbcandTapper role.webp',
            mrp: 980,
            discountPercentage: 48,
            wholesalePrice: 510,
            specifications: 'Bore 19.05mm, OD 45.237mm, Width 15.494mm • Matched Cup & Cone',
            inStock: true,
          },
          {
            partNumber: '30205',
            name: 'NBC 30205 Metric Tapered Roller Bearing',
            brand: 'NBC',
            section: 'Tapered Roller Bearing',
            categoryName: 'Industrial Bearings',
            subcategoryName: 'Tapered Roller Bearings (Metric & Imperial)',
            image: '/bannerImages/nbcandTapper role.webp',
            mrp: 890,
            discountPercentage: 48,
            wholesalePrice: 463,
            specifications: 'Bore 25mm, OD 52mm, Width 16.25mm • High Radial & Axial Capacity',
            inStock: true,
          },
          {
            partNumber: '32007',
            name: 'NBC 32007 Tapered Roller Bearing',
            brand: 'NBC',
            section: 'Tapered Roller Bearing',
            categoryName: 'Industrial Bearings',
            subcategoryName: 'Tapered Roller Bearings (Metric & Imperial)',
            image: '/bannerImages/nbcandTapper role.webp',
            mrp: 1120,
            discountPercentage: 48,
            wholesalePrice: 582,
            specifications: 'Bore 35mm, OD 62mm, Width 18mm • Precision Ground Raceways',
            inStock: true,
          },
          {
            partNumber: '32208',
            name: 'NBC 32208 Heavy Duty Tapered Roller Bearing',
            brand: 'NBC',
            section: 'Tapered Roller Bearing',
            categoryName: 'Industrial Bearings',
            subcategoryName: 'Tapered Roller Bearings (Metric & Imperial)',
            image: '/bannerImages/nbcandTapper role.webp',
            mrp: 1650,
            discountPercentage: 48,
            wholesalePrice: 858,
            specifications: 'Bore 40mm, OD 80mm, Width 24.75mm • Heavy Gearbox & Mill Application',
            inStock: true,
          },
          {
            partNumber: '32210',
            name: 'NBC 32210 Heavy Duty Tapered Roller Bearing',
            brand: 'NBC',
            section: 'Tapered Roller Bearing',
            categoryName: 'Industrial Bearings',
            subcategoryName: 'Tapered Roller Bearings (Metric & Imperial)',
            image: '/bannerImages/nbcandTapper role.webp',
            mrp: 2150,
            discountPercentage: 48,
            wholesalePrice: 1118,
            specifications: 'Bore 50mm, OD 90mm, Width 24.75mm • Premium NEI OEM Construction',
            inStock: true,
          },
        ],
      },
    ],
  },
  timken: {
    title: 'TIMKEN India Master Bearing Price List',
    fileName: 'TIMKEN-India-Master-Bearing-Price-List.pdf',
    fileUrl: '/sample-catalog.pdf',
    brand: 'Timken',
    discountPercentage: 48,
    sections: [
      {
        name: 'Timken Heavy Series & Open Type Bearings',
        categoryName: 'Industrial Bearings',
        image: '/bearings/img3.jpg',
        description: 'Timken heavy shaft and machinery bearings with extreme dynamic load tolerances',
        products: [
          {
            partNumber: '6313',
            name: 'Timken 6313 Open Type Heavy Industrial Bearing',
            brand: 'Timken',
            section: 'Ball Bearing',
            categoryName: 'Industrial Bearings',
            subcategoryName: 'Timken Heavy Series & Open Type Bearings',
            image: '/bearings/img3.jpg',
            mrp: 3800,
            discountPercentage: 48,
            wholesalePrice: 1976,
            specifications: 'Bore 65mm, OD 140mm, Width 33mm, 100% Genuine Product',
            inStock: true,
          },
          {
            partNumber: '6310-2RS',
            name: 'Timken 6310-2RS Heavy Duty Sealed Ball Bearing',
            brand: 'Timken',
            section: 'Ball Bearing',
            categoryName: 'Industrial Bearings',
            subcategoryName: 'Timken Heavy Series & Open Type Bearings',
            image: '/bearings/img3.jpg',
            mrp: 2200,
            discountPercentage: 48,
            wholesalePrice: 1144,
            specifications: 'Bore 50mm, OD 110mm, Width 27mm, Nitrile Rubber Sealed',
            inStock: true,
          },
        ],
      },
      {
        name: 'Timken Tapered Roller Bearings (TS Series)',
        categoryName: 'Industrial Bearings',
        image: '/bearings/img3.jpg',
        description: 'World-renowned Timken tapered roller cup and cone matched sets',
        products: [
          {
            partNumber: 'SET4',
            name: 'Timken SET4 Precision Tapered Roller Bearing (LM11949 / LM11910)',
            brand: 'Timken',
            section: 'Tapered Roller Bearing',
            categoryName: 'Industrial Bearings',
            subcategoryName: 'Timken Tapered Roller Bearings (TS Series)',
            image: '/bearings/img3.jpg',
            mrp: 1850,
            discountPercentage: 48,
            wholesalePrice: 962,
            specifications: 'Bore 19.05mm, OD 45.237mm, Width 16.637mm • Genuine Timken USA',
            inStock: true,
          },
          {
            partNumber: 'SET14',
            name: 'Timken SET14 Heavy Tapered Roller Bearing Set (L68149 / L68110)',
            brand: 'Timken',
            section: 'Tapered Roller Bearing',
            categoryName: 'Industrial Bearings',
            subcategoryName: 'Timken Tapered Roller Bearings (TS Series)',
            image: '/bearings/img3.jpg',
            mrp: 2350,
            discountPercentage: 48,
            wholesalePrice: 1222,
            specifications: 'Bore 34.988mm, OD 59.131mm, Width 15.875mm',
            inStock: true,
          },
        ],
      },
    ],
  },
  skf: {
    title: 'SKF Industrial Bearings Master Price List',
    fileName: 'SKF-Industrial-Bearings-Price-List.pdf',
    fileUrl: '/sample-catalog.pdf',
    brand: 'SKF',
    discountPercentage: 10,
    sections: [
      {
        name: 'SKF Explorer Deep Groove Ball Bearings',
        categoryName: 'Industrial Bearings',
        image: '/bearings/img1.jpg',
        description: 'Genuine Swedish / European SKF Explorer precision ball bearings',
        products: [
          {
            partNumber: '6205-2RSH',
            name: 'SKF 6205-2RSH Explorer Deep Groove Ball Bearing',
            brand: 'SKF',
            section: 'Ball Bearing',
            categoryName: 'Industrial Bearings',
            subcategoryName: 'SKF Explorer Deep Groove Ball Bearings',
            image: '/bearings/img1.jpg',
            mrp: 520,
            discountPercentage: 10,
            wholesalePrice: 468,
            specifications: 'Bore 25mm, OD 52mm, Width 15mm, Contact Rubber Seals Both Sides',
            inStock: true,
          },
          {
            partNumber: '6308-2Z',
            name: 'SKF 6308-2Z Metal Shielded Radial Ball Bearing',
            brand: 'SKF',
            section: 'Ball Bearing',
            categoryName: 'Industrial Bearings',
            subcategoryName: 'SKF Explorer Deep Groove Ball Bearings',
            image: '/bearings/img1.jpg',
            mrp: 1350,
            discountPercentage: 10,
            wholesalePrice: 1215,
            specifications: 'Bore 40mm, OD 90mm, Width 23mm, High-RPM Low Friction',
            inStock: true,
          },
        ],
      },
      {
        name: 'SKF Angular Contact Ball Bearings (7000 Series)',
        categoryName: 'Industrial Bearings',
        image: '/bearings/img1.jpg',
        description: 'High axial thrust matched pairs with 40° contact angles',
        products: [
          {
            partNumber: '7322 2X',
            name: 'SKF 7322 2X Angular Contact Ball Bearing (National & Imported European)',
            brand: 'SKF',
            section: 'Angular Contact',
            categoryName: 'Industrial Bearings',
            subcategoryName: 'SKF Angular Contact Ball Bearings (7000 Series)',
            image: '/bearings/img1.jpg',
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
  'jk fenner': {
    title: 'JK Fenner Power Transmission & Bush Pulley Price List',
    fileName: 'JK-Fenner-Pulley-Price-List.pdf',
    fileUrl: '/sample-catalog.pdf',
    brand: 'JK Fenner',
    discountPercentage: 25,
    sections: [
      {
        name: 'Fenner Dynamic Taper Lock Bush Pulleys',
        categoryName: 'Bush Pulleys & Taper Bushes',
        image: '/bannerImages/img4.jpg',
        description: 'Cast iron dynamically balanced pulleys for SPZ, SPA, SPB, and SPC belts',
        products: [
          {
            partNumber: 'SPB 160-2',
            name: 'Fenner 2-Groove SPB Dynamic Taper Bush Pulley',
            brand: 'Fenner',
            section: 'Taper Lock Bush Pulley',
            categoryName: 'Bush Pulleys & Taper Bushes',
            subcategoryName: 'Fenner Dynamic Taper Lock Bush Pulleys',
            image: '/bannerImages/img4.jpg',
            mrp: 1850,
            discountPercentage: 25,
            wholesalePrice: 1388,
            specifications: 'Cast Iron GG25, Dynamically Balanced up to 30m/s',
            inStock: true,
          },
          {
            partNumber: 'SPC 250-3',
            name: 'Fenner 3-Groove SPC Heavy Transmission Pulley',
            brand: 'Fenner',
            section: 'Taper Lock Bush Pulley',
            categoryName: 'Bush Pulleys & Taper Bushes',
            subcategoryName: 'Fenner Dynamic Taper Lock Bush Pulleys',
            image: '/bannerImages/img4.jpg',
            mrp: 3450,
            discountPercentage: 25,
            wholesalePrice: 2588,
            specifications: 'Heavy Industrial 3-Groove Pulley for 2517/3020 Bushes',
            inStock: true,
          },
        ],
      },
      {
        name: 'Fenner Precision Taper Lock Bushes',
        categoryName: 'Bush Pulleys & Taper Bushes',
        image: '/bannerImages/img4.jpg',
        description: 'Finished metric bore taper bushes with keyways',
        products: [
          {
            partNumber: '2517-45',
            name: 'Fenner 2517 Precision Taper Lock Bush (45mm)',
            brand: 'Fenner',
            section: 'Taper Lock Bush',
            categoryName: 'Bush Pulleys & Taper Bushes',
            subcategoryName: 'Fenner Precision Taper Lock Bushes',
            image: '/bannerImages/img4.jpg',
            mrp: 850,
            discountPercentage: 25,
            wholesalePrice: 638,
            specifications: 'Finished Metric Bore 45mm with Keyway',
            inStock: true,
          },
        ],
      },
    ],
  },
};

export const InteractivePdfSectionViewer = ({
  initialSearch = '',
  selectedBrand = '',
  onSelectBrand,
  selectedCategory = '',
  categories = [],
  onSelectCategory,
  onCategoryDetected,
}) => {
  const { user, isAuthenticated } = useAuth();
  const { settings } = useSite();
  const { isTamil, t } = useLanguage();

  const defaultTaxRate = Number(settings?.defaultTaxRate) || 18;
  const existingUserDiscount = Number(settings?.existingUserDiscountPercentage) || 48;
  const newUserDiscount = Number(settings?.newUserDiscountPercentage) || 40;

  // Active Discount Percentage based on User Status:
  // Existing User: Has created account (or designated by Admin) -> existingUserDiscount
  // New User: Guest or visitor without account -> newUserDiscount
  const isExistingUser = Boolean(isAuthenticated && user && !user.isNewUser);
  const activeDiscountPercentage = isExistingUser
    ? (user?.customDiscountPercentage > 0 ? user.customDiscountPercentage : existingUserDiscount)
    : newUserDiscount;

  const [serverCatalogs, setServerCatalogs] = useState([]);
  const [selectedCatalog, setSelectedCatalog] = useState(null);
  const [sectionsList, setSectionsList] = useState([]);
  const [activeSectionName, setActiveSectionName] = useState('');

  // Search input state: User types in searchInput; search executes on Enter or clicking Search button
  const [searchInputValue, setSearchInputValue] = useState(initialSearch);
  const [submittedSearchQuery, setSubmittedSearchQuery] = useState(initialSearch);

  const [selectedProduct, setSelectedProduct] = useState(null);
  const [loading, setLoading] = useState(true);

  // View PDF embed vs Table
  const [showPdfDocEmbed, setShowPdfDocEmbed] = useState(false);

  // Products Cart & Quotation Generation
  const [cartItems, setCartItems] = useState([]);
  const [isOrderModalOpen, setIsOrderModalOpen] = useState(false);
  const [orderQuantity, setOrderQuantity] = useState(1);
  const [orderForm, setOrderForm] = useState({
    name: user?.name || '',
    phone: user?.phone || '',
    email: user?.email || '',
    companyName: user?.companyName || '',
    deliveryLocation: user?.address?.city || '',
    gstin: user?.gstin || '',
    notes: '',
  });
  const [customerImageFiles, setCustomerImageFiles] = useState([]);
  const [customerImagePreviews, setCustomerImagePreviews] = useState([]);
  const [orderSubmitting, setOrderSubmitting] = useState(false);
  const [generatedQuotation, setGeneratedQuotation] = useState(null);
  const [isQuotationViewModalOpen, setIsQuotationViewModalOpen] = useState(false);

  // Determine active category details from selectedCategory prop
  const activeCategoryObj = useMemo(() => {
    if (!selectedCategory) return null;
    return (
      categories?.find(
        (c) => c._id === selectedCategory || c.name === selectedCategory || c.slug === selectedCategory
      ) || null
    );
  }, [selectedCategory, categories]);

  const activeCategoryName = activeCategoryObj?.name || (typeof selectedCategory === 'string' ? selectedCategory : '');

  // Sync external search prop if parent updates it
  useEffect(() => {
    if (initialSearch !== undefined) {
      setSearchInputValue(initialSearch);
      setSubmittedSearchQuery(initialSearch);
    }
  }, [initialSearch]);

  // Load PDF Catalogs from backend API
  useEffect(() => {
    const loadCatalogs = async () => {
      setLoading(true);
      try {
        const res = await api.get('/pdf-catalog');
        const raw = res?.data?.data || res?.data || res;
        const catalogList = raw?.catalogs || (raw?.categories ? [raw] : []);
        setServerCatalogs(catalogList);
      } catch (err) {
        console.error('[InteractivePdfSectionViewer Error]', err);
      } finally {
        setLoading(false);
      }
    };

    loadCatalogs();
  }, []);

  // =========================================================================
  // REQUIREMENT: Brand & Category PDF & Section Resolution
  // 1. If user clicks any brand from Blue Card (e.g. Timken, PIX, SKF, NBC, FAG, etc.):
  //    - Find matching catalog from serverCatalogs (or pixBeltsData for PIX)
  //    - If found: show that brand's PDF products, prices, and discounts!
  //    - If NOT found: show "PDF Not Found" (NO Tanglish!)
  // 2. If no brand clicked ("All Brands"), resolve by selected category or default master catalog
  // =========================================================================
  const { hasUploadedPdf, categorySections, effectiveCatalog, brandDiscount } = useMemo(() => {
    const brandLower = (selectedBrand || '').trim().toLowerCase();
    const catNameLower = activeCategoryName.toLowerCase().trim();
    const catId = activeCategoryObj?._id || selectedCategory;

    // A. USER CLICKED A SPECIFIC BRAND IN THE BLUE CARD (e.g. NBC, Timken, PIX, SKF, Fenner, etc.)
    if (brandLower) {
      // 1. Helper function to test if a string contains the brand as an independent word/token
      const brandTokenRegex = new RegExp(`(^|[^a-z0-9])${brandLower}([^a-z0-9]|$)`, 'i');

      const isMatchingBrand = (str) => {
        if (!str || typeof str !== 'string') return false;
        const s = str.trim().toLowerCase();
        if (s === brandLower) return true;
        return brandTokenRegex.test(s);
      };

      // 2. First, check if Admin uploaded a catalog dedicated specifically to this brand
      let dedicatedCatalogs = serverCatalogs.filter((c) => {
        if (!c.isActive) return false;
        const cBrand = (c.brand || '').trim().toLowerCase();
        const cTitle = (c.title || '').trim().toLowerCase();
        const cFile = (c.fileName || '').trim().toLowerCase();

        if (cBrand && isMatchingBrand(cBrand)) return true;
        if (cTitle && isMatchingBrand(cTitle)) return true;
        if (cFile && isMatchingBrand(cFile)) return true;
        return false;
      });

      // 3. If no dedicated catalog, check if any active catalog contains products matching this brand
      if (dedicatedCatalogs.length === 0) {
        dedicatedCatalogs = serverCatalogs.filter((c) => {
          if (!c.isActive || !Array.isArray(c.categories)) return false;
          return c.categories.some((cat) =>
            (cat.subcategories || []).some((sub) =>
              (sub.products || []).some((p) => isMatchingBrand(p.brand) || isMatchingBrand(p.name))
            )
          );
        });
      }

      // 4. Extract ONLY the products and sections that strictly belong to this brand!
      // (NEVER include Timken products when NBC is selected, and vice versa)
      const matchingSections = [];
      let primaryCatalog = dedicatedCatalogs[0] || null;

      for (const cat of dedicatedCatalogs) {
        for (const c of cat.categories || []) {
          for (const sub of c.subcategories || []) {
            const prods = (sub.products || []).filter(
              (p) => isMatchingBrand(p.brand) || isMatchingBrand(p.name)
            );
            if (prods.length > 0) {
              matchingSections.push({
                name: sub.name,
                categoryName: c.name,
                image: getSectionImage(sub.name) || sub.image || (brandLower === 'nbc' ? '/bannerImages/nbcandTapper role.webp' : '/bearings/img10.jpg'),
                description: sub.description || '',
                products: prods, // Strictly filtered to this brand!
              });
            }
          }
        }
      }

      // If we found matching sections & products from Admin's uploaded catalogs:
      if (matchingSections.length > 0) {
        const brandDiscounts = settings?.brandDiscounts || {};
        const configDiscount = brandDiscounts[selectedBrand] ?? (brandLower === 'skf' ? 10 : (brandLower.includes('pulley') ? 25 : 48));
        const effectiveDiscount = primaryCatalog?.discountPercentage ?? configDiscount;

        const effectiveTitle = primaryCatalog?.title && isMatchingBrand(primaryCatalog.title)
          ? primaryCatalog.title
          : `${selectedBrand} Official Price List & Catalog`;

        return {
          hasUploadedPdf: true,
          categorySections: matchingSections,
          effectiveCatalog: {
            ...primaryCatalog,
            title: effectiveTitle,
            brand: selectedBrand,
            discountPercentage: effectiveDiscount,
          },
          brandDiscount: effectiveDiscount,
        };
      }

      // 5. If no custom PDF uploaded yet for this brand, check verified standard catalog data
      const standardCatalog = STANDARD_BRAND_CATALOGS[brandLower] ||
        (brandLower.includes('fenner') ? STANDARD_BRAND_CATALOGS['jk fenner'] : null);

      if (standardCatalog) {
        const brandDiscounts = settings?.brandDiscounts || {};
        const configDiscount = brandDiscounts[selectedBrand] ?? standardCatalog.discountPercentage;

        return {
          hasUploadedPdf: true,
          categorySections: standardCatalog.sections,
          effectiveCatalog: {
            title: standardCatalog.title,
            fileName: standardCatalog.fileName,
            fileUrl: standardCatalog.fileUrl,
            brand: selectedBrand,
            discountPercentage: configDiscount,
          },
          brandDiscount: configDiscount,
        };
      }

      // 6. Special fallback for PIX: PIX belts data if no custom PIX catalog uploaded
      if (brandLower === 'pix') {
        const extractedBelts = [];
        (pixBeltsData.categories || []).forEach((cat) => {
          (cat.subcategories || []).forEach((sub) => {
            extractedBelts.push({
              name: sub.name,
              categoryName: cat.name,
              image: getSectionImage(sub.name) || sub.image || '/belts/pix-section-c.jpg',
              description: sub.description || '',
              products: sub.products || [],
            });
          });
        });

        return {
          hasUploadedPdf: true,
          categorySections: extractedBelts,
          effectiveCatalog: {
            title: pixBeltsData.title || 'PIX Industrial Belts Master Price List',
            fileName: pixBeltsData.fileName || 'PIX-Industrial-Belts-Price-List.pdf',
            fileUrl: pixBeltsData.fileUrl || '/sample-catalog.pdf',
            brand: 'PIX',
            discountPercentage: 48,
          },
          brandDiscount: 48,
        };
      }

      // 7. If no catalog and no products found for this clicked brand (e.g. FAG, NTN, etc. if not yet uploaded):
      // Return false -> Strictly renders clean "PDF Not Found" for this brand!
      // Absolutely NO showing Timken or any other brand!
      return {
        hasUploadedPdf: false,
        categorySections: [],
        effectiveCatalog: null,
        brandDiscount: null,
      };
    }

    // B. "All Brands (14 Makes)" / Category resolution
    const isAllCategories = !selectedCategory;
    const isBeltsCategory =
      !selectedCategory ||
      catNameLower.includes('belt') ||
      catNameLower.includes('v-belt') ||
      catNameLower.includes('power transmission');
    const isBearingsCategory = catNameLower.includes('bearing');
    const isPulleysCategory = catNameLower.includes('pulley') || catNameLower.includes('bush');

    // Check if admin uploaded an explicit catalog in serverCatalogs
    const uploadedForCategory = serverCatalogs.find((c) => {
      if (!c.isActive) return false;
      const titleLower = (c.title || '').toLowerCase();
      const fileLower = (c.fileName || '').toLowerCase();
      const cName = (c.categoryName || '').toLowerCase();

      if (catId && c.categoryId && c.categoryId.toString() === catId.toString()) return true;
      if (cName && cName === catNameLower) return true;

      if (isBearingsCategory && (titleLower.includes('bearing') || fileLower.includes('bearing'))) return true;
      if (isPulleysCategory && (titleLower.includes('pulley') || fileLower.includes('pulley'))) return true;
      if (catNameLower && (titleLower.includes(catNameLower) || fileLower.includes(catNameLower))) return true;

      return false;
    });

    if (uploadedForCategory && uploadedForCategory.categories?.length > 0) {
      const extracted = [];
      uploadedForCategory.categories.forEach((cat) => {
        (cat.subcategories || []).forEach((sub) => {
          extracted.push({
            name: sub.name,
            categoryName: cat.name,
            image: getSectionImage(sub.name) || sub.image || '/belts/pix-section-c.jpg',
            description: sub.description || '',
            products: sub.products || [],
          });
        });
      });

      return {
        hasUploadedPdf: true,
        categorySections: extracted,
        effectiveCatalog: uploadedForCategory,
        brandDiscount: uploadedForCategory.discountPercentage ?? (isPulleysCategory ? 25 : 48),
      };
    }

    // Default to PIX master catalog for belts / all categories
    if (isBeltsCategory) {
      const extractedBelts = [];
      (pixBeltsData.categories || []).forEach((cat) => {
        (cat.subcategories || []).forEach((sub) => {
          extractedBelts.push({
            name: sub.name,
            categoryName: cat.name,
            image: getSectionImage(sub.name) || sub.image || '/belts/pix-section-c.jpg',
            description: sub.description || '',
            products: sub.products || [],
          });
        });
      });

      return {
        hasUploadedPdf: true,
        categorySections: extractedBelts,
        effectiveCatalog: {
          title: pixBeltsData.title || 'PIX Industrial Belts Master Price List',
          fileName: pixBeltsData.fileName || 'PIX-Industrial-Belts-Price-List.pdf',
          fileUrl: pixBeltsData.fileUrl || '/sample-catalog.pdf',
          brand: 'PIX',
          discountPercentage: 48,
        },
        brandDiscount: 48,
      };
    }

    if (isBearingsCategory) {
      return {
        hasUploadedPdf: true,
        categorySections: STANDARD_BRAND_CATALOGS.nbc.sections,
        effectiveCatalog: {
          title: 'Industrial Bearings Master Price List & Catalog',
          fileName: 'Industrial-Bearings-Catalog.pdf',
          fileUrl: '/sample-catalog.pdf',
          brand: 'NBC & SKF',
          discountPercentage: 48,
        },
        brandDiscount: 48,
      };
    }

    if (isPulleysCategory) {
      return {
        hasUploadedPdf: true,
        categorySections: STANDARD_BRAND_CATALOGS['jk fenner'].sections,
        effectiveCatalog: {
          title: 'Industrial Pulleys & Taper Bushes Price List',
          fileName: 'Fenner-Pulleys-Catalog.pdf',
          fileUrl: '/sample-catalog.pdf',
          brand: 'Fenner',
          discountPercentage: 25,
        },
        brandDiscount: 25,
      };
    }

    return {
      hasUploadedPdf: false,
      categorySections: [],
      effectiveCatalog: null,
      brandDiscount: null,
    };
  }, [selectedBrand, selectedCategory, activeCategoryName, activeCategoryObj, serverCatalogs, settings?.brandDiscounts]);

  // Sync sections and catalog state
  useEffect(() => {
    setSectionsList(categorySections);
    setSelectedCatalog(effectiveCatalog);

    if (categorySections.length > 0) {
      const currentSec = categorySections.find((s) => s.name === activeSectionName);
      const prodMatchesBrand = selectedProduct && (!selectedBrand || (selectedProduct.brand || '').toLowerCase() === selectedBrand.toLowerCase());

      if (!currentSec || !prodMatchesBrand) {
        setActiveSectionName(categorySections[0].name);
        setSelectedProduct(categorySections[0].products?.[0] || null);
      }
    } else {
      setActiveSectionName('');
      setSelectedProduct(null);
    }
  }, [categorySections, effectiveCatalog, selectedBrand]);

  // Current active section
  const currentSection = useMemo(() => {
    if (sectionsList.length === 0) return null;
    return (
      sectionsList.find((s) => s.name === activeSectionName) ||
      sectionsList[0] ||
      null
    );
  }, [sectionsList, activeSectionName]);

  // Handle Search Submission (triggers on Enter or clicking the Search button)
  const handleSearchSubmit = (e) => {
    if (e) e.preventDefault();
    const query = searchInputValue.trim();
    setSubmittedSearchQuery(query);

    if (!query) return;

    // 1. Check if searched part is in the current section
    const inCurrent = (currentSection?.products || []).find((p) =>
      matchPartNumber(p.partNumber, query) || matchPartNumber(p.name, query)
    );

    if (inCurrent) {
      setSelectedProduct(inCurrent);
      return;
    }

    // 2. Check other sections in this PDF and auto-switch
    for (const sec of sectionsList) {
      const found = (sec.products || []).find((p) =>
        matchPartNumber(p.partNumber, query) || matchPartNumber(p.name, query)
      );
      if (found) {
        setActiveSectionName(sec.name);
        setSelectedProduct(found);
        return;
      }
    }

    // 3. Cross-category search: if not found in current category, search across other categories
    let foundInOther = null;
    let targetCatName = '';

    if (pixBeltsData?.categories) {
      for (const cat of pixBeltsData.categories) {
        for (const sub of cat.subcategories || []) {
          for (const prod of sub.products || []) {
            if (matchPartNumber(prod.partNumber, query) || matchPartNumber(prod.name, query)) {
              foundInOther = prod;
              targetCatName = 'Power Transmission Belts';
              break;
            }
          }
          if (foundInOther) break;
        }
        if (foundInOther) break;
      }
    }

    if (foundInOther && targetCatName && onSelectCategory) {
      const catObj = categories?.find(
        (c) => c.name.toLowerCase() === targetCatName.toLowerCase() || targetCatName.toLowerCase().includes(c.name.toLowerCase())
      );
      onSelectCategory(catObj ? catObj._id : '');
      setSelectedProduct(foundInOther);
      showToast(`Switched to ${targetCatName} for "${query}"`);
    }
  };

  // Filtered products list based on SUBMITTED search query
  const filteredProducts = useMemo(() => {
    if (!currentSection) return [];
    const q = submittedSearchQuery.trim();
    if (!q) return currentSection.products || [];

    // Search in current section
    const inCurrent = (currentSection.products || []).filter(
      (p) => matchPartNumber(p.partNumber, q) || matchPartNumber(p.name, q)
    );

    if (inCurrent.length > 0) return inCurrent;

    // Search across ALL sections in this category/PDF
    for (const sec of sectionsList) {
      const found = (sec.products || []).filter(
        (p) => matchPartNumber(p.partNumber, q) || matchPartNumber(p.name, q)
      );
      if (found.length > 0) {
        return found;
      }
    }

    return [];
  }, [currentSection, submittedSearchQuery, sectionsList]);

  // Cross-category search fallback when query is not in the active category
  const crossCategoryMatches = useMemo(() => {
    const q = submittedSearchQuery.trim();
    if (!q || filteredProducts.length > 0) return [];

    const results = [];

    // 1. Search PIX Belts
    if (pixBeltsData?.categories) {
      for (const cat of pixBeltsData.categories) {
        for (const sub of cat.subcategories || []) {
          for (const prod of sub.products || []) {
            if (matchPartNumber(prod.partNumber, q) || matchPartNumber(prod.name, q)) {
              results.push({
                ...prod,
                categoryName: 'Power Transmission Belts',
                subcategoryName: sub.name,
              });
              if (results.length >= 8) break;
            }
          }
          if (results.length >= 8) break;
        }
        if (results.length >= 8) break;
      }
    }

    // 2. Search standard bearings & pulleys
    if (results.length === 0) {
      const allStandard = [
        { partNumber: '6203', name: 'HCH 6203 Single Row Deep Groove Ball Bearing', brand: 'HCH', mrp: 320, discountPercentage: 48, wholesalePrice: 166, categoryName: 'Industrial Bearings', subcategoryName: 'Deep Groove Ball Bearings' },
        { partNumber: '6204', name: 'NBC 6204 Deep Groove Ball Bearing', brand: 'NBC', mrp: 240, discountPercentage: 48, wholesalePrice: 125, categoryName: 'Industrial Bearings', subcategoryName: 'Deep Groove Ball Bearings' },
        { partNumber: '6205', name: 'NBC 6205 Deep Groove Ball Bearing', brand: 'NBC', mrp: 310, discountPercentage: 48, wholesalePrice: 161, categoryName: 'Industrial Bearings', subcategoryName: 'Deep Groove Ball Bearings' },
        { partNumber: '6308', name: 'NBC 6308 Heavy Duty Radial Bearing', brand: 'NBC', mrp: 780, discountPercentage: 48, wholesalePrice: 406, categoryName: 'Industrial Bearings', subcategoryName: 'Deep Groove Ball Bearings' },
        { partNumber: '7322 2X', name: 'SKF 7322 2X High Precision Angular Contact Bearing', brand: 'SKF', mrp: 6500, discountPercentage: 10, wholesalePrice: 5850, categoryName: 'Industrial Bearings', subcategoryName: 'Heavy Series & Precision' },
        { partNumber: '6313', name: 'Timken 6313 Open Type Deep Groove Bearing', brand: 'Timken', mrp: 2100, discountPercentage: 48, wholesalePrice: 1092, categoryName: 'Industrial Bearings', subcategoryName: 'Heavy Series & Precision' },
        { partNumber: 'SPB 160-2', name: 'Fenner 2-Groove SPB Dynamic Taper Bush Pulley', brand: 'Fenner', mrp: 1850, discountPercentage: 25, wholesalePrice: 1388, categoryName: 'Bush Pulleys & Taper Bushes', subcategoryName: 'Taper Lock Bush Pulleys' },
        { partNumber: 'SPC 250-3', name: 'Fenner 3-Groove SPC Heavy Transmission Pulley', brand: 'Fenner', mrp: 3450, discountPercentage: 25, wholesalePrice: 2588, categoryName: 'Bush Pulleys & Taper Bushes', subcategoryName: 'Taper Lock Bush Pulleys' },
        { partNumber: '2517-45', name: 'Fenner 2517 Precision Taper Lock Bush (45mm)', brand: 'Fenner', mrp: 850, discountPercentage: 25, wholesalePrice: 638, categoryName: 'Bush Pulleys & Taper Bushes', subcategoryName: 'Taper Lock Bush Pulleys' },
      ];
      for (const item of allStandard) {
        if (matchPartNumber(item.partNumber, q) || matchPartNumber(item.name, q)) {
          results.push(item);
        }
      }
    }

    return results;
  }, [submittedSearchQuery, filteredProducts]);

  // Update selectedProduct when filteredProducts changes
  useEffect(() => {
    if (filteredProducts.length > 0) {
      const exists = filteredProducts.some(
        (p) => (p.partNumber || '').toLowerCase() === (selectedProduct?.partNumber || '').toLowerCase()
      );
      if (!exists) {
        setSelectedProduct(filteredProducts[0]);
      }
    }
  }, [filteredProducts]);

  // Pricing calculations - Calculates price after discount (MRP minus admin-configured discount %) + GST
  const pricingDetails = useMemo(() => {
    if (!selectedProduct) return null;

    const mrp = Number(selectedProduct.mrp) || Number(selectedProduct.wholesalePrice) || 0;
    const effectiveDiscount = Number(selectedProduct.discountPercentage) > 0
      ? Number(selectedProduct.discountPercentage)
      : (Number(effectiveCatalog?.discountPercentage) > 0
          ? Number(effectiveCatalog.discountPercentage)
          : (brandDiscount ? Number(brandDiscount) : activeDiscountPercentage));

    const discountAmount = Math.round((mrp * effectiveDiscount) / 100);
    const unitPrice = selectedProduct.wholesalePrice > 0 && selectedProduct.discountPercentage === effectiveDiscount
      ? selectedProduct.wholesalePrice
      : Math.max(1, mrp - discountAmount);

    const subtotal = unitPrice * orderQuantity;
    const gstRate = defaultTaxRate / 100;
    const gstAmount = Math.round(subtotal * gstRate);
    const totalWithGst = subtotal + gstAmount;

    return {
      mrp,
      discountPercentage: effectiveDiscount,
      discountAmount,
      unitPrice,
      wholesaleUnitPrice: unitPrice,
      isExistingUser,
      rateLabel: `Special Wholesale Offer (${effectiveDiscount}% OFF)`,
      taxRate: defaultTaxRate,
      subtotal,
      gstAmount,
      totalWithGst,
    };
  }, [selectedProduct, orderQuantity, activeDiscountPercentage, defaultTaxRate, isExistingUser, effectiveCatalog, brandDiscount]);

  // Section specifications
  const sectionSpec = useMemo(() => {
    if (!currentSection) return null;
    const key = currentSection.name.toLowerCase();

    // Match section profile keys
    for (const [k, spec] of Object.entries(SECTION_SPEC_MAP)) {
      if (key.includes(k) || k.includes(key)) {
        return spec;
      }
    }

    return {
      profile: 'Standard Industrial Profile',
      angle: 'IS/BS/DIN Standard Compliant',
      pitchFactor: 'High-torque power transmission design',
      application: 'Continuous Factory Operations, Motors & Reduction Drives',
    };
  }, [currentSection]);

  // Section profile image
  const allocatedImage = useMemo(() => {
    if (!currentSection) return '/belts/pix-section-c.jpg';
    return getSectionImage(currentSection.name) || currentSection.image || '/belts/pix-section-c.jpg';
  }, [currentSection]);

  // Cart Management Functions (Req 3 & 5)
  const handleAddToCart = (product, qty = 1) => {
    if (!product) return;
    const disc = pricingDetails?.discountPercentage || activeDiscountPercentage;
    const mrp = pricingDetails?.mrp || product.mrp || 1000;
    const rate = Math.round(mrp * (1 - disc / 100));
    const amount = rate * qty;

    setCartItems((prev) => {
      const existingIdx = prev.findIndex((i) => i.partNumber === product.partNumber);
      if (existingIdx >= 0) {
        const updated = [...prev];
        const newQty = updated[existingIdx].quantity + qty;
        updated[existingIdx] = {
          ...updated[existingIdx],
          quantity: newQty,
          amount: updated[existingIdx].rate * newQty,
        };
        return updated;
      }
      return [
        ...prev,
        {
          category: currentSection?.name || activeCategoryName || product.brand || 'Industrial Parts',
          partNumber: product.partNumber,
          name: product.name,
          description: `${product.brand ? product.brand + ' - ' : ''}${product.partNumber}`,
          hsn: '8482',
          quantity: qty,
          mrp,
          discountPercentage: disc,
          rate,
          amount,
        },
      ];
    });
    showToast(`Added ${product.partNumber} to Quotation Cart (${qty} unit)`);
  };

  const handleRemoveFromCart = (index) => {
    setCartItems((prev) => prev.filter((_, idx) => idx !== index));
  };

  const handleClearCart = () => {
    setCartItems([]);
  };

  const handleUpdateCartQty = (index, delta) => {
    setCartItems((prev) => {
      const updated = [...prev];
      if (!updated[index]) return prev;
      const newQty = updated[index].quantity + delta;
      if (newQty <= 0) {
        return updated.filter((_, idx) => idx !== index);
      }
      updated[index] = {
        ...updated[index],
        quantity: newQty,
        amount: updated[index].rate * newQty,
      };
      return updated;
    });
  };

  // Image Upload handler inside quotation form
  const handleQuotationImageUpload = (e) => {
    const files = Array.from(e.target.files || []);
    if (!files.length) return;
    setCustomerImageFiles((prev) => [...prev, ...files]);
    const previews = files.map((file) => URL.createObjectURL(file));
    setCustomerImagePreviews((prev) => [...prev, ...previews]);
  };

  const handleRemoveImage = (index) => {
    setCustomerImageFiles((prev) => prev.filter((_, idx) => idx !== index));
    setCustomerImagePreviews((prev) => prev.filter((_, idx) => idx !== index));
  };

  // Generate Quotation Submit
  const handleGenerateQuotationSubmit = async (e) => {
    e.preventDefault();
    if (!orderForm.name || !orderForm.phone) {
      showErrorAlert('Missing Information', 'Please provide your full name and contact phone number.');
      return;
    }

    // Determine items for quotation: cart items or currently selected product
    let itemsToQuote = [];
    if (cartItems.length > 0) {
      itemsToQuote = cartItems;
    } else if (selectedProduct) {
      const disc = pricingDetails?.discountPercentage || activeDiscountPercentage;
      const mrp = pricingDetails?.mrp || selectedProduct.mrp || 1000;
      const rate = Math.round(mrp * (1 - disc / 100));
      itemsToQuote = [
        {
          category: currentSection?.name || activeCategoryName || selectedProduct.brand || 'Industrial Parts',
          partNumber: selectedProduct.partNumber,
          name: selectedProduct.name,
          description: selectedProduct.name || selectedProduct.partNumber || `${selectedProduct.brand ? selectedProduct.brand + ' - ' : ''}${selectedProduct.partNumber}`,
          hsn: '8482',
          quantity: orderQuantity,
          mrp,
          discountPercentage: disc,
          rate,
          amount: rate * orderQuantity,
        },
      ];
    } else {
      showErrorAlert('Empty Quotation', 'Please select a product or add items to your quotation cart.');
      return;
    }

    setOrderSubmitting(true);
    try {
      // Upload any customer images first
      let uploadedCustomerImages = [];
      for (const file of customerImageFiles) {
        try {
          const imgFormData = new FormData();
          imgFormData.append('image', file);
          imgFormData.append('customerName', orderForm.name);
          imgFormData.append('contactPerson', orderForm.name);
          imgFormData.append('phone', orderForm.phone);
          imgFormData.append('email', orderForm.email);
          imgFormData.append('companyName', orderForm.companyName);
          imgFormData.append('city', orderForm.deliveryLocation);
          imgFormData.append('gstNumber', orderForm.gstin);
          const upRes = await api.post('/user-uploads', imgFormData);
          if (upRes.data?.success && upRes.data.data?.imageUrl) {
            uploadedCustomerImages.push({
              url: upRes.data.data.imageUrl,
              filename: file.name,
              uploadedAt: new Date(),
            });
          }
        } catch (imgErr) {
          console.warn('[Image upload warning]', imgErr.message);
        }
      }

      const subtotal = itemsToQuote.reduce((acc, it) => acc + (it.amount || 0), 0);
      const taxRate = 18;
      const taxAmount = Math.round((subtotal * (taxRate / 100)) * 100) / 100;
      const totalAmount = Math.round((subtotal + taxAmount) * 100) / 100;

      const payload = {
        name: orderForm.name,
        phone: orderForm.phone,
        email: orderForm.email || `${orderForm.phone.replace(/[^0-9]/g, '')}@balumuni-client.com`,
        subject: `Quotation Request: ${itemsToQuote.map((it) => it.partNumber).join(', ')}`,
        message: `Quotation generated from Products Catalog Section Explorer.\nItems: ${itemsToQuote.length} line items.\nDelivery City: ${orderForm.deliveryLocation}\nNotes: ${orderForm.notes || 'None'}`,
        enquiryType: 'rfq',
        companyName: orderForm.companyName,
        deliveryLocation: orderForm.deliveryLocation,
        gstin: orderForm.gstin,
        brand: itemsToQuote[0]?.category || selectedProduct?.brand || 'Industrial Spares',
        partNumber: itemsToQuote.map((it) => it.partNumber).join(', '),
        quantity: itemsToQuote.reduce((acc, it) => acc + it.quantity, 0),
        targetPrice: subtotal,
        approvedPrice: totalAmount,
        items: itemsToQuote,
        subtotal,
        taxRate,
        taxAmount,
        totalAmount,
        paymentTerms: '7 DAYS CREDIT',
        deliveryTerms: orderForm.deliveryLocation ? `DOORSTEP TO ${orderForm.deliveryLocation.toUpperCase()}` : 'SELF TO SRIVIL',
        customerImages: uploadedCustomerImages,
      };

      const res = await contentService.submitEnquiry(payload);
      if (res.success) {
        setIsOrderModalOpen(false);
        setCartItems([]);
        setGeneratedQuotation(res.data);
        setIsQuotationViewModalOpen(true);
        showToast(`Quotation #${res.data?.quotationNumber || 'Generated'} created successfully!`);
      }
    } catch (err) {
      showErrorAlert('Quotation Failed', err.message || 'Unable to generate quotation request');
    } finally {
      setOrderSubmitting(false);
    }
  };

  if (loading) {
    return (
      <div className="py-16 flex flex-col items-center justify-center gap-3 bg-white rounded-3xl border border-slate-200">
        <Spinner size="lg" />
        <p className="text-xs font-bold text-slate-500">Loading verified PDF Catalog Sections &amp; Data...</p>
      </div>
    );
  }

  // =========================================================================
  // REQUIREMENT: If no PDF has been uploaded and no sections exist for this selection,
  // display clean "PDF Not Found" (NO Tanglish as requested!)
  // =========================================================================
  if (!hasUploadedPdf || categorySections.length === 0) {
    const filterTitle = selectedBrand || activeCategoryName || 'This Selection';
    return (
      <div className="bg-white rounded-3xl border-2 border-dashed border-slate-300 shadow-xl p-8 sm:p-12 text-center space-y-6 animate-fadeIn">
        <div className="w-20 h-20 mx-auto rounded-3xl bg-slate-100 border border-slate-200 flex items-center justify-center text-slate-500 shadow-inner">
          <FileText className="w-10 h-10 text-slate-400" />
        </div>

        <div className="space-y-2 max-w-xl mx-auto">
          <span className="inline-block text-[11px] font-black uppercase tracking-wider text-slate-700 bg-slate-100 px-3.5 py-1 rounded-full border border-slate-300">
            PDF Not Found
          </span>
          <h2 className="text-2xl sm:text-3xl font-black text-navy tracking-tight">
            PDF Not Found
          </h2>
          <p className="text-xs sm:text-sm text-slate-600 leading-relaxed font-medium">
            No official manufacturer PDF price list or catalog has been uploaded for <strong className="text-navy font-black">{filterTitle}</strong> yet.
          </p>
          <p className="text-xs text-slate-400">
            Once uploaded via the Admin Panel, all products, part numbers, and discounted rates will automatically appear here.
          </p>
        </div>

        {/* Action Buttons */}
        <div className="flex flex-wrap items-center justify-center gap-3 pt-2">
          {user?.role === 'admin' && (
            <Link to="/admin/pdf-catalog">
              <button
                type="button"
                className="px-5 py-3 rounded-2xl bg-navy hover:bg-slate-800 text-white text-xs font-black shadow-md transition-all flex items-center gap-2 cursor-pointer"
              >
                <UploadCloud className="w-4 h-4 text-emerald-400" />
                <span>Upload PDF for {filterTitle} in Admin</span>
              </button>
            </Link>
          )}

          <Link to={`/rfq?brand=${encodeURIComponent(selectedBrand || '')}&category=${encodeURIComponent(activeCategoryName || '')}`}>
            <button
              type="button"
              className="px-5 py-3 rounded-2xl bg-primary hover:bg-primary-dark text-white text-xs font-black shadow-md transition-all flex items-center gap-2 cursor-pointer"
            >
              <ShoppingBag className="w-4 h-4" />
              <span>Submit RFQ for {filterTitle}</span>
            </button>
          </Link>

          {(selectedBrand || selectedCategory) && (
            <button
              type="button"
              onClick={() => {
                if (onSelectBrand) onSelectBrand('');
                if (onSelectCategory) onSelectCategory('');
              }}
              className="px-5 py-3 rounded-2xl bg-blue-50 hover:bg-blue-100 text-blue-700 text-xs font-bold border border-blue-200 transition-all flex items-center gap-2 cursor-pointer"
            >
              <RotateCcw className="w-4 h-4" />
              <span>Explore Available Catalogs</span>
            </button>
          )}

          <Link to="/contact">
            <button
              type="button"
              className="px-5 py-3 rounded-2xl bg-slate-100 hover:bg-slate-200 text-slate-700 text-xs font-bold border border-slate-300 transition-all flex items-center gap-2 cursor-pointer"
            >
              <HelpCircle className="w-4 h-4" />
              <span>Contact Sales Desk</span>
            </button>
          </Link>
        </div>
      </div>
    );
  }

  return (
    <div className="bg-white rounded-3xl border border-blue-200 shadow-xl p-6 sm:p-8 space-y-6">
      {/* 1. Header Banner */}
      <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4 border-b border-slate-100 pb-5">
        <div>
          <div className="flex items-center gap-2">
            <span className="p-1.5 rounded-xl bg-blue-100 text-primary">
              <FileSpreadsheet className="w-4 h-4" />
            </span>
            <span className="text-xs font-black uppercase tracking-wider text-blue-700">
              Interactive Manufacturer PDF Catalog &amp; Section Explorer
            </span>
          </div>
          <h2 className="text-2xl sm:text-3xl font-black text-navy mt-1 tracking-tight">
            {activeCategoryName ? `${activeCategoryName} Catalog` : selectedCatalog?.title || 'Manufacturer Price List & Catalog Explorer'}
          </h2>
          <p className="text-xs text-slate-500 mt-1 max-w-3xl">
            Choose any section below to see its allocated technical profile. Search any size from the PDF (e.g. B 25, BB 60, A 18, SPC 2360) and buy directly with your wholesale rate!
          </p>
        </div>

        {/* Pricing Tier Banner Indicator */}
        <div className="shrink-0 flex items-center gap-2">
          {isExistingUser ? (
            <span className="px-3.5 py-1.5 rounded-xl text-xs font-black bg-emerald-50 text-emerald-900 border border-emerald-300 shadow-xs flex items-center gap-1.5">
              <Sparkles className="w-3.5 h-3.5 text-emerald-600" />
              <span>Existing User Offer: {activeDiscountPercentage}% OFF Applied</span>
            </span>
          ) : (
            <span className="px-3.5 py-1.5 rounded-xl text-xs font-bold bg-amber-50 text-amber-900 border border-amber-300 shadow-xs flex items-center gap-1.5">
              <BadgePercent className="w-3.5 h-3.5 text-amber-600" />
              <span>New User Offer: {activeDiscountPercentage}% OFF (Login for Existing User Rates)</span>
            </span>
          )}
        </div>
      </div>

      {/* PDF Status Notice Banner if No PDF uploaded for this category */}
      {!hasUploadedPdf && (
        <div className="p-3.5 rounded-2xl bg-amber-50/90 border border-amber-300 text-xs flex flex-col sm:flex-row sm:items-center justify-between gap-3 shadow-2xs">
          <div className="flex items-center gap-2">
            <AlertCircle className="w-4 h-4 text-amber-600 shrink-0" />
            <span className="text-amber-950 font-black">
              Official PDF Not Uploaded for {activeCategoryName || 'this category'}
            </span>
            <span className="text-amber-800 font-medium hidden md:inline">
              — Showing standard verified OEM parts below. Admin can upload the official catalog PDF in Admin Panel.
            </span>
          </div>
          {user?.role === 'admin' && (
            <Link
              to="/admin/pdf-catalog"
              className="text-[11px] font-black text-amber-900 underline hover:text-amber-950 shrink-0"
            >
              Upload PDF in Admin →
            </Link>
          )}
        </div>
      )}

      {/* 2. Interactive Section Pills (Section A, B, C, D, E, BB, SPZ, SPA, SPB, SPC, 8V...) */}
      <div className="space-y-2">
        <div className="flex items-center justify-between">
          <span className="text-xs font-bold text-slate-700 uppercase tracking-wider flex items-center gap-1.5">
            <Layers className="w-3.5 h-3.5 text-primary" />
            <span>Select PDF Section:</span>
          </span>
          <span className="text-[11px] text-slate-400 font-semibold">
            {sectionsList.length} Sections Available ({sectionsList.reduce((acc, s) => acc + (s.products?.length || 0), 0)} Verified Sizes)
          </span>
        </div>

        <div className="flex items-center gap-2 overflow-x-auto pb-2 scrollbar-thin">
          {sectionsList.map((sec) => {
            const isSelected = sec.name === activeSectionName;
            return (
              <button
                key={sec.name}
                type="button"
                onClick={() => {
                  setActiveSectionName(sec.name);
                  // Reset search when user clicks a section pill to show full section
                  setSubmittedSearchQuery('');
                  setSearchInputValue('');
                  if (onCategoryDetected && sec.categoryName) {
                    onCategoryDetected(sec.categoryName);
                  }
                }}
                className={`px-4 py-2.5 rounded-2xl text-xs font-black whitespace-nowrap transition-all flex items-center gap-2 shrink-0 cursor-pointer ${
                  isSelected
                    ? 'bg-blue-700 text-white shadow-md ring-2 ring-blue-500/40 scale-[1.02]'
                    : 'bg-slate-100 text-slate-700 hover:bg-slate-200 hover:text-slate-900'
                }`}
              >
                <span>{sec.name}</span>
                <span
                  className={`text-[10px] px-1.5 py-0.2 rounded-full font-bold ${
                    isSelected ? 'bg-white/20 text-white' : 'bg-slate-200 text-slate-700'
                  }`}
                >
                  {sec.products?.length || 0}
                </span>
              </button>
            );
          })}
        </div>
      </div>

      {/* 3. Main Split Workspace: Left Column (Allocated Image + Specs + Price + Place Order), Right Column (Search Bar + PDF Viewer / Product Details) */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start pt-2">
        {/* ===================== LEFT COLUMN (5 Cols): Allocated Section Image + Product Details + Price + Order Option ===================== */}
        <div className="lg:col-span-5 space-y-5 bg-slate-50 p-6 rounded-3xl border border-slate-200/90 shadow-sm">
          {/* Header of Section */}
          <div className="flex items-center justify-between border-b border-slate-200 pb-3">
            <div>
              <span className="text-[10px] font-black uppercase tracking-wider text-primary block">
                {currentSection?.categoryName || activeCategoryName || 'Power Transmission Belts'}
              </span>
              <h3 className="text-xl font-black text-navy">{currentSection?.name}</h3>
            </div>
            <span className="text-[10px] font-mono font-bold bg-white px-2 py-0.5 rounded border border-slate-200 text-slate-700">
              Allocated Profile
            </span>
          </div>

          {/* Allocated Section Image */}
          <div className="relative h-56 sm:h-64 rounded-2xl overflow-hidden bg-white border border-slate-200/80 shadow-xs p-4 flex items-center justify-center group">
            <img
              src={allocatedImage}
              alt={currentSection?.name || 'Section Profile Image'}
              className="max-h-full max-w-full object-contain group-hover:scale-105 transition-transform duration-500"
              onError={(e) => {
                e.target.onerror = null;
                e.target.src = getSectionImage(currentSection?.name);
              }}
            />
            <span className="absolute bottom-2.5 left-2.5 bg-slate-900/80 backdrop-blur-md text-white text-[10px] font-bold px-2.5 py-1 rounded-lg">
              Official Technical Profile
            </span>
          </div>

          {/* Section Details & Specs */}
          {sectionSpec && (
            <div className="p-3.5 bg-white rounded-2xl border border-slate-200 space-y-1.5 text-xs">
              <span className="text-[10px] uppercase font-black text-slate-400 block tracking-wider">
                Section Specifications:
              </span>
              <div className="grid grid-cols-2 gap-2 text-[11px]">
                <div>
                  <span className="text-slate-500 block">Profile:</span>
                  <span className="font-bold text-darkText">{sectionSpec.profile}</span>
                </div>
                <div>
                  <span className="text-slate-500 block">V-Angle:</span>
                  <span className="font-bold text-darkText">{sectionSpec.angle}</span>
                </div>
                <div className="col-span-2">
                  <span className="text-slate-500 block">Calculation Factor:</span>
                  <span className="font-mono font-bold text-primary">{sectionSpec.pitchFactor}</span>
                </div>
              </div>
            </div>
          )}

          {/* Selected Product Pricing Card from PDF */}
          {selectedProduct ? (
            <div className="p-4 rounded-2xl bg-white border-2 border-primary/30 shadow-md space-y-3">
              <div className="flex items-start justify-between gap-2">
                <div>
                  <span className="text-[10px] font-black uppercase tracking-wider text-amber-700 bg-amber-50 px-2 py-0.5 rounded border border-amber-200">
                    {selectedProduct.brand || 'PIX'}
                  </span>
                  <h4 className="text-lg font-black text-navy mt-1">
                    {selectedProduct.partNumber}
                  </h4>
                  <p className="text-xs text-slate-600 line-clamp-1">{selectedProduct.name}</p>
                </div>
                <span className="text-[10px] font-bold text-emerald-700 bg-emerald-50 px-2 py-0.5 rounded border border-emerald-200 whitespace-nowrap">
                  In Stock
                </span>
              </div>

              {/* Price Breakdown - Pure MRP Rate */}
              {pricingDetails && (
                <div className="p-3 rounded-xl bg-blue-50/50 border border-blue-100 space-y-1.5">
                  <div className="flex items-center justify-between text-xs">
                    <span className="text-slate-700 font-bold">Official Catalog MRP:</span>
                    <span className="text-base font-black text-navy font-mono">
                      {formatCurrency(pricingDetails.mrp)}
                    </span>
                  </div>

                  <div className="flex items-center justify-between text-xs text-slate-500 pt-1 border-t border-slate-200/60">
                    <span>Subtotal ({orderQuantity} {orderQuantity > 1 ? 'Units' : 'Unit'}):</span>
                    <span className="font-mono font-bold text-slate-800">
                      {formatCurrency(pricingDetails.subtotal)}
                    </span>
                  </div>

                  <div className="flex items-center justify-between text-xs text-slate-500">
                    <span>GST (+18% B2B Input Credit):</span>
                    <span className="font-mono font-semibold text-slate-700">
                      +{formatCurrency(pricingDetails.gstAmount)}
                    </span>
                  </div>

                  <div className="flex items-center justify-between text-sm pt-1.5 border-t border-blue-200 font-black">
                    <span className="text-navy">Total Payable:</span>
                    <span className="text-primary font-mono text-base font-black">
                      {formatCurrency(pricingDetails.totalWithGst)}
                    </span>
                  </div>
                </div>
              )}

              {/* Quantity Selector & Place Order Button */}
              <div className="space-y-2 pt-1">
                <div className="flex items-center justify-between text-xs font-bold text-slate-700">
                  <span>Order Quantity:</span>
                  <div className="flex items-center border border-slate-300 rounded-xl bg-white overflow-hidden shadow-2xs">
                    <button
                      type="button"
                      onClick={() => setOrderQuantity(Math.max(1, orderQuantity - 1))}
                      className="px-2.5 py-1 text-slate-600 hover:bg-slate-100 font-black cursor-pointer"
                    >
                      -
                    </button>
                    <span className="px-3 py-1 font-mono font-bold text-navy">{orderQuantity}</span>
                    <button
                      type="button"
                      onClick={() => setOrderQuantity(orderQuantity + 1)}
                      className="px-2.5 py-1 text-slate-600 hover:bg-slate-100 font-black cursor-pointer"
                    >
                      +
                    </button>
                  </div>
                </div>

                {/* Add to Cart & Generate Quotation Buttons (Req 3) */}
                <div className="grid grid-cols-2 gap-2">
                  <button
                    type="button"
                    onClick={() => handleAddToCart(selectedProduct, orderQuantity)}
                    className="py-3 px-2 rounded-xl bg-slate-100 hover:bg-slate-200 text-navy font-bold text-xs shadow-xs transition-all flex items-center justify-center gap-1.5 border border-slate-300 cursor-pointer active:scale-[0.99]"
                    title="Add to Quotation Cart"
                  >
                    <ShoppingBag className="w-4 h-4 text-primary" />
                    <span>Add to Cart</span>
                  </button>

                  <button
                    type="button"
                    onClick={() => setIsOrderModalOpen(true)}
                    className="py-3 px-2 rounded-xl bg-amber-500 hover:bg-amber-400 text-slate-950 font-black text-xs shadow-md transition-all flex items-center justify-center gap-1.5 cursor-pointer hover:shadow-lg active:scale-[0.99]"
                    title="Generate official B2B quotation"
                  >
                    <FileText className="w-4 h-4 text-slate-950" />
                    <span>Generate Quotation</span>
                  </button>
                </div>

                {/* View Full Product Specs Page */}
                <Link
                  to={`/services/${encodeURIComponent(selectedProduct.partNumber)}`}
                  className="w-full py-2.5 rounded-xl bg-slate-100 hover:bg-slate-200 text-navy font-bold text-xs flex items-center justify-center gap-1.5 border border-slate-300 transition-all cursor-pointer mt-1"
                >
                  <span>View Complete Specs &amp; Technical Details</span>
                  <ArrowRight className="w-3.5 h-3.5" />
                </Link>
              </div>
            </div>
          ) : (
            <div className="p-6 bg-white rounded-2xl border border-dashed border-slate-300 text-center text-xs text-slate-400">
              Select or search any part number to view assigned price &amp; order.
            </div>
          )}
        </div>

        {/* ===================== RIGHT COLUMN (7 Cols): Search Bar + PDF Viewer / Product Details ===================== */}
        <div className="lg:col-span-7 space-y-4">
          {/* Top Search Bar over the PDF Data */}
          <div className="bg-slate-50 p-4 rounded-3xl border border-slate-200/90 shadow-sm space-y-3">
            <div className="flex items-center justify-between">
              <span className="text-xs font-black text-navy uppercase tracking-wider flex items-center gap-1.5">
                <Search className="w-3.5 h-3.5 text-primary" />
                <span>Search Product Code or Number in this PDF:</span>
              </span>
              {submittedSearchQuery ? (
                <span className="text-xs font-bold text-primary bg-blue-50 px-2.5 py-0.5 rounded-full border border-blue-200">
                  {filteredProducts.length} Match{filteredProducts.length !== 1 ? 'es' : ''} Found
                </span>
              ) : (
                <span className="text-xs font-medium text-slate-400">
                  {currentSection?.products?.length || 0} sizes in this section
                </span>
              )}
            </div>

            {/* Search Input with Search Icon and Search Button */}
            <form onSubmit={handleSearchSubmit} className="flex items-center gap-2">
              <div className="relative flex-1">
                <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-3" />
                <input
                  type="text"
                  placeholder="Enter part / size (e.g. b25, B 25, BB 60, A 18, SPC 2360) and press Enter or Search..."
                  value={searchInputValue}
                  onChange={(e) => setSearchInputValue(e.target.value)}
                  className="w-full pl-10 pr-9 py-2.5 rounded-2xl border border-slate-300 text-xs font-bold text-navy focus:outline-none focus:ring-2 focus:ring-primary bg-white shadow-2xs"
                />
                {searchInputValue && (
                  <button
                    type="button"
                    onClick={() => {
                      setSearchInputValue('');
                      setSubmittedSearchQuery('');
                    }}
                    className="absolute right-3 top-2.5 text-slate-400 hover:text-slate-600 cursor-pointer"
                    title="Clear search"
                  >
                    <X className="w-4 h-4" />
                  </button>
                )}
              </div>

              {/* Dedicated Search Button */}
              <button
                type="submit"
                className="px-4 py-2.5 rounded-2xl bg-primary hover:bg-primary-dark text-white text-xs font-black flex items-center gap-1.5 shadow-sm transition-all cursor-pointer active:scale-95 shrink-0"
              >
                <Search className="w-3.5 h-3.5" />
                <span>Search</span>
              </button>
            </form>

            {/* Toggle PDF Document Embed vs Data View */}
            {selectedCatalog?.fileUrl ? (
              <div className="flex items-center justify-between pt-1 text-xs">
                <span className="text-slate-500 font-medium">Original Manufacturer PDF:</span>
                <button
                  type="button"
                  onClick={() => setShowPdfDocEmbed(!showPdfDocEmbed)}
                  className="text-primary hover:underline font-bold inline-flex items-center gap-1 cursor-pointer"
                >
                  <FileText className="w-3.5 h-3.5" />
                  <span>{showPdfDocEmbed ? 'Switch to Data View' : 'Scroll Official PDF Document'}</span>
                </button>
              </div>
            ) : (
              <div className="flex items-center justify-between pt-1 text-xs">
                <span className="text-slate-500 font-medium">Original Manufacturer PDF:</span>
                <span className="text-amber-800 font-bold bg-amber-50 px-2.5 py-0.5 rounded-lg border border-amber-200 flex items-center gap-1 text-[11px]">
                  <AlertCircle className="w-3 h-3 text-amber-600" />
                  PDF Not Uploaded
                </span>
              </div>
            )}
          </div>

          {/* Embedded PDF Document Viewer if toggled */}
          {showPdfDocEmbed && selectedCatalog?.fileUrl ? (
            <div className="bg-white rounded-3xl border border-slate-200 shadow-md p-3 space-y-2 animate-fadeIn">
              <div className="flex items-center justify-between px-2">
                <span className="text-xs font-bold text-slate-700">Official PDF Document Viewer:</span>
              </div>
              <div className="w-full h-96 rounded-2xl overflow-hidden border border-slate-200 bg-slate-100">
                <iframe
                  src={`${getAssetUrl(selectedCatalog.fileUrl)}#toolbar=0&navpanes=0&scrollbar=1`}
                  title="PDF Catalog Viewer"
                  width="100%"
                  height="100%"
                  className="w-full h-full"
                />
              </div>
            </div>
          ) : showPdfDocEmbed && !selectedCatalog?.fileUrl ? (
            <div className="bg-amber-50 rounded-3xl border border-amber-200 p-6 text-center space-y-2">
              <FileText className="w-8 h-8 text-amber-600 mx-auto" />
              <h4 className="text-sm font-bold text-amber-900">PDF Document Not Uploaded</h4>
              <p className="text-xs text-amber-700 max-w-md mx-auto">
                Admin has not uploaded the official manufacturer PDF price list for {activeCategoryName || 'this category'}. Verified parts are listed in the table below.
              </p>
              <button
                type="button"
                onClick={() => setShowPdfDocEmbed(false)}
                className="mt-2 px-3.5 py-1.5 bg-amber-600 hover:bg-amber-700 text-white rounded-xl text-xs font-bold cursor-pointer transition-all"
              >
                Switch to Data View
              </button>
            </div>
          ) : (
            /* =========================================================================
                REQUIREMENT: When a product/size is searched, show ONLY that product's details below with Price & Buy button!
               ========================================================================= */
            <div className="bg-white rounded-3xl border border-slate-200/90 shadow-sm overflow-hidden space-y-1">
              {/* Header Bar */}
              <div className="p-3.5 bg-slate-100/90 border-b border-slate-200 flex items-center justify-between gap-2">
                <div>
                  <span className="text-xs font-black text-slate-700 uppercase tracking-wider block">
                    {submittedSearchQuery
                      ? `Search Result: ${filteredProducts.length} Matching Part${filteredProducts.length !== 1 ? 's' : ''}`
                      : `Detailed Products List — ${currentSection?.name}`}
                  </span>
                  <span className="text-[10px] text-slate-500 font-medium">
                    {submittedSearchQuery
                      ? `Showing exact verified details for "${submittedSearchQuery}" from the PDF catalog.`
                      : `Showing ${filteredProducts.length} verified sizes. Click any size to view specs & order.`}
                  </span>
                </div>

                {submittedSearchQuery && (
                  <button
                    type="button"
                    onClick={() => {
                      setSubmittedSearchQuery('');
                      setSearchInputValue('');
                    }}
                    className="text-[11px] font-bold text-rose-600 hover:text-rose-700 hover:underline flex items-center gap-1 cursor-pointer shrink-0"
                  >
                    <RotateCcw className="w-3 h-3" />
                    <span>View All Sizes</span>
                  </button>
                )}
              </div>

              {/* SEARCH RESULT: When searched part is in another category */}
              {submittedSearchQuery && filteredProducts.length === 0 && crossCategoryMatches.length > 0 ? (
                <div className="p-5 space-y-4">
                  <div className="p-3 bg-blue-50 border border-blue-200 rounded-2xl flex flex-col sm:flex-row items-center justify-between gap-3 text-xs">
                    <div className="flex items-center gap-2">
                      <Sparkles className="w-4 h-4 text-primary shrink-0" />
                      <span className="text-navy font-bold">
                        Part "{submittedSearchQuery}" found in <strong>{crossCategoryMatches[0].categoryName}</strong>!
                      </span>
                    </div>
                    {onSelectCategory && (
                      <button
                        type="button"
                        onClick={() => {
                          const catObj = categories?.find(
                            (c) =>
                              c.name.toLowerCase() === crossCategoryMatches[0].categoryName?.toLowerCase() ||
                              crossCategoryMatches[0].categoryName?.toLowerCase().includes(c.name.toLowerCase())
                          );
                          onSelectCategory(catObj ? catObj._id : '');
                        }}
                        className="px-3.5 py-1.5 rounded-xl bg-primary hover:bg-primary-dark text-white font-black transition-all cursor-pointer whitespace-nowrap shadow-xs"
                      >
                        Switch to {crossCategoryMatches[0].categoryName} Catalog →
                      </button>
                    )}
                  </div>

                  <div className="p-4 rounded-2xl bg-white border border-slate-200 shadow-sm space-y-3">
                    <div className="flex items-start justify-between gap-2">
                      <div>
                        <div className="flex items-center gap-2">
                          <span className="text-xs font-black uppercase tracking-wider text-primary bg-blue-50 px-2 py-0.5 rounded border border-blue-200">
                            {crossCategoryMatches[0].brand || 'PIX'}
                          </span>
                          <span className="text-xs font-bold text-emerald-700 bg-emerald-100 px-2 py-0.5 rounded-full border border-emerald-300">
                            Available in {crossCategoryMatches[0].categoryName}
                          </span>
                        </div>
                        <h3 className="text-2xl font-black text-navy mt-1">
                          <Link
                            to={`/services/${encodeURIComponent(crossCategoryMatches[0].partNumber)}`}
                            className="hover:text-primary hover:underline"
                          >
                            {crossCategoryMatches[0].partNumber}
                          </Link>
                        </h3>
                        <p className="text-xs font-bold text-slate-700">
                          {crossCategoryMatches[0].name}
                        </p>
                      </div>
                      <span className="text-xs font-mono font-bold bg-slate-100 px-2.5 py-1 rounded-xl border border-slate-200 text-slate-700">
                        {crossCategoryMatches[0].subcategoryName}
                      </span>
                    </div>

                    {crossCategoryMatches[0].specifications && (
                      <p className="text-xs text-slate-600 bg-slate-50 p-2.5 rounded-xl border border-slate-200">
                        <strong>Spec / Range:</strong> {crossCategoryMatches[0].specifications}
                      </p>
                    )}

                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-1">
                      <div className="p-3 bg-slate-50 rounded-xl border border-slate-200 flex flex-col justify-center">
                        <span className="text-[11px] font-bold text-slate-500 uppercase tracking-wider block">
                          Official Catalog MRP
                        </span>
                        <div className="flex items-baseline gap-2 mt-0.5">
                          <span className="text-xl font-black text-navy font-mono">
                            {formatCurrency(crossCategoryMatches[0].mrp)}
                          </span>
                          <span className="text-[11px] font-semibold text-slate-500">+18% GST</span>
                        </div>
                      </div>

                      <div className="flex flex-col justify-between gap-2 p-3 bg-slate-50 rounded-xl border border-slate-200">
                        <div className="flex items-center justify-between text-xs font-bold text-slate-700">
                          <span>Order Quantity:</span>
                          <div className="flex items-center border border-slate-300 rounded-lg overflow-hidden bg-white">
                            <button
                              type="button"
                              onClick={() => setOrderQuantity(Math.max(1, orderQuantity - 1))}
                              className="px-2 py-0.5 text-slate-600 hover:bg-slate-100 font-black cursor-pointer"
                            >
                              -
                            </button>
                            <span className="px-2.5 py-0.5 font-mono text-navy font-bold">{orderQuantity}</span>
                            <button
                              type="button"
                              onClick={() => setOrderQuantity(orderQuantity + 1)}
                              className="px-2 py-0.5 text-slate-600 hover:bg-slate-100 font-black cursor-pointer"
                            >
                              +
                            </button>
                          </div>
                        </div>

                        <div className="grid grid-cols-2 gap-2">
                          <button
                            type="button"
                            onClick={() => handleAddToCart(crossCategoryMatches[0], orderQuantity)}
                            className="py-2.5 rounded-xl bg-slate-100 hover:bg-slate-200 text-navy font-bold text-xs shadow-2xs transition-all flex items-center justify-center gap-1 cursor-pointer border border-slate-300"
                          >
                            <ShoppingBag className="w-3.5 h-3.5 text-primary" />
                            <span>Add to Cart</span>
                          </button>
                          <button
                            type="button"
                            onClick={() => {
                              setSelectedProduct(crossCategoryMatches[0]);
                              setIsOrderModalOpen(true);
                            }}
                            className="py-2.5 rounded-xl bg-amber-500 hover:bg-amber-400 text-slate-950 font-black text-xs shadow-sm transition-all flex items-center justify-center gap-1 cursor-pointer hover:shadow-md"
                          >
                            <FileText className="w-3.5 h-3.5" />
                            <span>Generate Quotation</span>
                          </button>
                        </div>
                      </div>
                    </div>

                    <div className="pt-1">
                      <Link
                        to={`/services/${encodeURIComponent(crossCategoryMatches[0].partNumber)}`}
                        className="w-full py-2 rounded-xl bg-slate-100 hover:bg-slate-200 text-navy font-bold text-xs flex items-center justify-center gap-1.5 border border-slate-300 transition-all cursor-pointer"
                      >
                        <span>Open Full Product Page &amp; Detailed Specs</span>
                        <ArrowRight className="w-3.5 h-3.5" />
                      </Link>
                    </div>
                  </div>
                </div>
              ) : submittedSearchQuery && filteredProducts.length === 0 ? (
                <div className="p-8 text-center space-y-4">
                  <div className="w-12 h-12 mx-auto rounded-2xl bg-rose-50 border border-rose-200 flex items-center justify-center text-rose-500">
                    <AlertCircle className="w-6 h-6" />
                  </div>
                  <div className="space-y-1">
                    <p className="text-sm font-black text-slate-800">
                      Size / Part # "{submittedSearchQuery}" not found in this PDF catalog.
                    </p>
                    <p className="text-xs text-slate-500 max-w-md mx-auto">
                      This number does not exist in the active catalog for {activeCategoryName || currentSection?.name}. Please verify the size code (e.g. B 25, BB 60, A 18, SPC 2360) or request a custom quotation below.
                    </p>
                  </div>
                  <div className="flex items-center justify-center gap-2 pt-2">
                    <Link to={`/rfq?partNumber=${encodeURIComponent(submittedSearchQuery)}`}>
                      <button
                        type="button"
                        className="px-4 py-2 rounded-xl bg-primary hover:bg-primary-dark text-white text-xs font-bold shadow-xs cursor-pointer"
                      >
                        Submit RFQ for "{submittedSearchQuery}"
                      </button>
                    </Link>
                    <button
                      type="button"
                      onClick={() => {
                        setSubmittedSearchQuery('');
                        setSearchInputValue('');
                      }}
                      className="px-4 py-2 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-700 text-xs font-bold border border-slate-300 cursor-pointer"
                    >
                      Clear Search
                    </button>
                  </div>
                </div>
              ) : submittedSearchQuery && filteredProducts.length === 1 ? (
                /* EXACT SINGLE MATCH: Show ONLY that product's detailed order card with Price & Buy button */
                <div className="p-5 space-y-4">
                  <div className="p-4 rounded-2xl bg-blue-50/70 border border-blue-200 space-y-3">
                    <div className="flex items-start justify-between gap-2">
                      <div>
                        <div className="flex items-center gap-2">
                          <span className="text-xs font-black uppercase tracking-wider text-primary bg-white px-2 py-0.5 rounded border border-blue-200">
                            {filteredProducts[0].brand || 'PIX'}
                          </span>
                          <span className="text-xs font-bold text-emerald-700 bg-emerald-100 px-2 py-0.5 rounded-full border border-emerald-300">
                            Exact Match Found in PDF
                          </span>
                        </div>
                        <h3 className="text-2xl font-black text-navy mt-1">
                          <Link
                            to={`/services/${encodeURIComponent(filteredProducts[0].partNumber)}`}
                            className="hover:text-primary hover:underline"
                          >
                            {filteredProducts[0].partNumber}
                          </Link>
                        </h3>
                        <p className="text-xs font-bold text-slate-700">
                          {filteredProducts[0].name}
                        </p>
                      </div>
                      <span className="text-xs font-mono font-bold bg-white px-2.5 py-1 rounded-xl border border-slate-200 text-slate-700">
                        {filteredProducts[0].subcategoryName || currentSection?.name}
                      </span>
                    </div>

                    {/* Specifications */}
                    {filteredProducts[0].specifications && (
                      <p className="text-xs text-slate-600 bg-white p-2.5 rounded-xl border border-slate-200">
                        <strong>Spec / Range:</strong> {filteredProducts[0].specifications}
                      </p>
                    )}

                    {/* Price & Buy Action */}
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-1">
                      <div className="p-3 bg-white rounded-xl border border-slate-200 flex flex-col justify-center">
                        <span className="text-[11px] font-bold text-slate-500 uppercase tracking-wider block">
                          Official Catalog MRP
                        </span>
                        <div className="flex items-baseline gap-2 mt-0.5">
                          <span className="text-xl font-black text-navy font-mono">
                            {formatCurrency(filteredProducts[0].mrp)}
                          </span>
                          <span className="text-[11px] font-semibold text-slate-500">+18% GST</span>
                        </div>
                      </div>

                      <div className="flex flex-col justify-between gap-2 p-3 bg-white rounded-xl border border-slate-200">
                        <div className="flex items-center justify-between text-xs font-bold text-slate-700">
                          <span>Order Quantity:</span>
                          <div className="flex items-center border border-slate-300 rounded-lg overflow-hidden">
                            <button
                              type="button"
                              onClick={() => setOrderQuantity(Math.max(1, orderQuantity - 1))}
                              className="px-2 py-0.5 text-slate-600 hover:bg-slate-100 font-black cursor-pointer"
                            >
                              -
                            </button>
                            <span className="px-2.5 py-0.5 font-mono text-navy font-bold">{orderQuantity}</span>
                            <button
                              type="button"
                              onClick={() => setOrderQuantity(orderQuantity + 1)}
                              className="px-2 py-0.5 text-slate-600 hover:bg-slate-100 font-black cursor-pointer"
                            >
                              +
                            </button>
                          </div>
                        </div>

                        <div className="grid grid-cols-2 gap-2">
                          <button
                            type="button"
                            onClick={() => handleAddToCart(filteredProducts[0], orderQuantity)}
                            className="py-2.5 rounded-xl bg-slate-100 hover:bg-slate-200 text-navy font-bold text-xs shadow-2xs transition-all flex items-center justify-center gap-1 cursor-pointer border border-slate-300"
                          >
                            <ShoppingBag className="w-3.5 h-3.5 text-primary" />
                            <span>Add to Cart</span>
                          </button>
                          <button
                            type="button"
                            onClick={() => {
                              setSelectedProduct(filteredProducts[0]);
                              setIsOrderModalOpen(true);
                            }}
                            className="py-2.5 rounded-xl bg-amber-500 hover:bg-amber-400 text-slate-950 font-black text-xs shadow-sm transition-all flex items-center justify-center gap-1 cursor-pointer hover:shadow-md"
                          >
                            <FileText className="w-3.5 h-3.5" />
                            <span>Generate Quotation</span>
                          </button>
                        </div>
                      </div>
                    </div>

                    <div className="pt-2">
                      <Link
                        to={`/services/${encodeURIComponent(filteredProducts[0].partNumber)}`}
                        className="w-full py-2 rounded-xl bg-white hover:bg-slate-50 text-navy font-bold text-xs flex items-center justify-center gap-1.5 border border-slate-300 transition-all cursor-pointer shadow-2xs"
                      >
                        <span>Open Full Product Page &amp; Detailed Specs</span>
                        <ArrowRight className="w-3.5 h-3.5" />
                      </Link>
                    </div>
                  </div>
                </div>
              ) : (
                /* TABLE VIEW: Displays sizes (either all sizes in section, or multiple search matches) */
                <div className="max-h-[460px] overflow-y-auto scrollbar-thin">
                  <table className="w-full text-left text-xs border-collapse">
                    <thead className="sticky top-0 bg-slate-50 text-slate-700 font-black uppercase tracking-wider border-b border-slate-200 shadow-2xs z-10">
                      <tr>
                        <th className="py-2.5 px-3">Part #</th>
                        <th className="py-2.5 px-3">Make</th>
                        <th className="py-2.5 px-3">Description / Spec</th>
                        <th className="py-2.5 px-3 text-right">Price ({brandDiscount || effectiveCatalog?.discountPercentage || activeDiscountPercentage}% OFF)</th>
                        <th className="py-2.5 px-3 text-center">Action</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100">
                      {filteredProducts.map((p) => {
                        const isSelected = selectedProduct?.partNumber === p.partNumber;
                        const productMrp = Number(p.mrp) || Number(p.wholesalePrice) || 0;
                        const itemDiscount = Number(p.discountPercentage) > 0
                          ? Number(p.discountPercentage)
                          : (Number(effectiveCatalog?.discountPercentage) > 0
                              ? Number(effectiveCatalog.discountPercentage)
                              : (brandDiscount ? Number(brandDiscount) : activeDiscountPercentage));
                        const discountAmt = Math.round((productMrp * itemDiscount) / 100);
                        const finalUnitPrice = p.wholesalePrice > 0 && p.discountPercentage === itemDiscount
                          ? p.wholesalePrice
                          : Math.max(1, productMrp - discountAmt);

                        return (
                          <tr
                            key={p.partNumber}
                            onClick={() => setSelectedProduct(p)}
                            className={`transition-colors cursor-pointer group ${
                              isSelected
                                ? 'bg-blue-50/90 font-bold'
                                : 'hover:bg-slate-50'
                            }`}
                          >
                            <td className="py-2.5 px-3 font-mono font-black text-navy whitespace-nowrap">
                              <Link
                                to={`/services/${encodeURIComponent(p.partNumber)}`}
                                onClick={(e) => e.stopPropagation()}
                                className="flex items-center gap-1.5 hover:text-primary hover:underline"
                                title={`Open details for ${p.partNumber}`}
                              >
                                {isSelected && (
                                  <span className="w-1.5 h-1.5 rounded-full bg-primary" />
                                )}
                                <span>{p.partNumber}</span>
                                <ExternalLink className="w-3 h-3 text-slate-400 opacity-60 group-hover:opacity-100" />
                              </Link>
                            </td>
                            <td className="py-2.5 px-3 whitespace-nowrap">
                              <span className="px-1.5 py-0.5 rounded text-[10px] font-bold bg-slate-100 text-slate-700">
                                {p.brand || 'PIX'}
                              </span>
                            </td>
                            <td className="py-2.5 px-3 text-slate-600 max-w-[220px] truncate">
                              <Link
                                to={`/services/${encodeURIComponent(p.partNumber)}`}
                                onClick={(e) => e.stopPropagation()}
                                className="hover:text-primary hover:underline"
                                title={p.name || p.specifications || currentSection?.name}
                              >
                                {p.name || p.specifications || currentSection?.name}
                              </Link>
                            </td>
                            <td className="py-2.5 px-3 text-right whitespace-nowrap">
                              <div className="flex flex-col items-end">
                                <div className="flex items-center gap-1.5">
                                  <span className="text-[11px] line-through text-slate-400 font-mono">
                                    {formatCurrency(productMrp)}
                                  </span>
                                  <span className="px-1.5 py-0.2 rounded text-[10px] font-black bg-emerald-100 text-emerald-800 border border-emerald-200">
                                    -{itemDiscount}%
                                  </span>
                                </div>
                                <span className="font-mono font-black text-navy text-sm">
                                  {formatCurrency(finalUnitPrice)}
                                </span>
                              </div>
                            </td>
                            <td className="py-2.5 px-3 text-center whitespace-nowrap">
                              <div className="flex items-center justify-center gap-1.5">
                                <button
                                  type="button"
                                  onClick={(e) => {
                                    e.stopPropagation();
                                    handleAddToCart(p, 1);
                                  }}
                                  className="px-2.5 py-1.5 rounded-lg bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-bold cursor-pointer shadow-xs transition-all active:scale-95 flex items-center gap-1"
                                  title="Add to quotation cart"
                                >
                                  <Plus className="w-3.5 h-3.5" />
                                  <span>Add</span>
                                </button>
                                <button
                                  type="button"
                                  onClick={(e) => {
                                    e.stopPropagation();
                                    setSelectedProduct(p);
                                    setIsOrderModalOpen(true);
                                  }}
                                  className="px-3 py-1.5 rounded-lg bg-primary hover:bg-primary-dark text-white text-xs font-black cursor-pointer shadow-2xs transition-all active:scale-95"
                                  title="Generate quotation for this item"
                                >
                                  Quote
                                </button>
                              </div>
                            </td>
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>
                </div>
              )}
            </div>
          )}
        </div>
      </div>

      {/* 4. Products Page — Quotation Cart & Details Below PDF Content (Requirement 3) */}
      {cartItems.length > 0 && (
        <div className="mt-8 bg-white rounded-3xl border-2 border-primary/20 shadow-xl overflow-hidden animate-fadeIn">
          {/* Cart Header */}
          <div className="bg-gradient-to-r from-navy via-slate-900 to-navy text-white px-6 py-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-b border-slate-700">
            <div className="flex items-center gap-3">
              <div className="w-10 h-10 rounded-2xl bg-amber-500/20 text-amber-400 flex items-center justify-center font-black">
                <ShoppingBag className="w-5 h-5" />
              </div>
              <div>
                <div className="flex items-center gap-2">
                  <h3 className="text-base sm:text-lg font-black tracking-wide uppercase">
                    Quotation Cart
                  </h3>
                  <span className="px-2.5 py-0.5 rounded-full text-xs font-black bg-amber-400 text-slate-950">
                    {cartItems.length} {cartItems.length === 1 ? 'Product' : 'Products'}
                  </span>
                </div>
                <p className="text-xs text-slate-400">
                  Products selected for official quotation generation and instant PDF download.
                </p>
              </div>
            </div>

            <div className="flex items-center gap-2 self-end sm:self-center">
              <button
                type="button"
                onClick={handleClearCart}
                className="px-3 py-1.5 rounded-xl border border-rose-500/40 text-rose-300 hover:bg-rose-500/10 text-xs font-bold transition-all flex items-center gap-1 cursor-pointer"
              >
                <Trash2 className="w-3.5 h-3.5" />
                <span>Clear Cart</span>
              </button>
              <button
                type="button"
                onClick={() => setIsOrderModalOpen(true)}
                className="px-4 py-2 rounded-xl bg-amber-500 hover:bg-amber-400 text-slate-950 font-black text-xs shadow-md transition-all flex items-center gap-1.5 cursor-pointer hover:shadow-lg active:scale-95"
              >
                <FileText className="w-4 h-4 text-slate-950" />
                <span>Generate Quotation</span>
              </button>
            </div>
          </div>

          {/* Cart Items Table */}
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse text-xs">
              <thead>
                <tr className="bg-slate-50 border-b border-slate-200 text-slate-600 font-bold uppercase tracking-wider text-[11px]">
                  <th className="py-3 px-4 w-12 text-center">#</th>
                  <th className="py-3 px-4">Product Details</th>
                  <th className="py-3 px-4">Category / Brand</th>
                  <th className="py-3 px-4 text-right">MRP</th>
                  <th className="py-3 px-4 text-center">Discount</th>
                  <th className="py-3 px-4 text-right">Rate</th>
                  <th className="py-3 px-4 text-center w-32">Quantity</th>
                  <th className="py-3 px-4 text-right">Amount</th>
                  <th className="py-3 px-4 text-center w-16">Action</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {cartItems.map((item, idx) => (
                  <tr key={`${item.partNumber}-${idx}`} className="hover:bg-slate-50/80 transition-colors">
                    <td className="py-3 px-4 text-center font-bold text-slate-400 font-mono">
                      {idx + 1}
                    </td>
                    <td className="py-3 px-4">
                      <span className="font-mono font-black text-navy block text-sm">
                        {item.partNumber}
                      </span>
                      <span className="text-slate-600 font-medium line-clamp-1">
                        {item.name}
                      </span>
                    </td>
                    <td className="py-3 px-4">
                      <span className="px-2 py-0.5 rounded text-[11px] font-bold bg-blue-50 text-blue-700 border border-blue-200 inline-block">
                        {item.category || 'Standard'}
                      </span>
                    </td>
                    <td className="py-3 px-4 text-right font-mono text-slate-400 line-through">
                      {formatCurrency(item.mrp)}
                    </td>
                    <td className="py-3 px-4 text-center">
                      <span className="px-2 py-0.5 rounded text-[10px] font-black bg-emerald-100 text-emerald-800 border border-emerald-200">
                        -{item.discountPercentage}%
                      </span>
                    </td>
                    <td className="py-3 px-4 text-right font-mono font-bold text-navy">
                      {formatCurrency(item.rate)}
                    </td>
                    <td className="py-3 px-4">
                      <div className="flex items-center justify-center gap-1.5">
                        <button
                          type="button"
                          onClick={() => handleUpdateCartQty(idx, -1)}
                          className="w-7 h-7 rounded-lg border border-slate-300 hover:bg-slate-200 text-slate-700 flex items-center justify-center font-bold cursor-pointer transition-colors"
                        >
                          <Minus className="w-3.5 h-3.5" />
                        </button>
                        <span className="w-8 text-center font-mono font-black text-navy text-sm">
                          {item.quantity}
                        </span>
                        <button
                          type="button"
                          onClick={() => handleUpdateCartQty(idx, 1)}
                          className="w-7 h-7 rounded-lg border border-slate-300 hover:bg-slate-200 text-slate-700 flex items-center justify-center font-bold cursor-pointer transition-colors"
                        >
                          <Plus className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    </td>
                    <td className="py-3 px-4 text-right font-mono font-black text-primary text-sm">
                      {formatCurrency(item.amount)}
                    </td>
                    <td className="py-3 px-4 text-center">
                      <button
                        type="button"
                        onClick={() => handleRemoveFromCart(idx)}
                        className="p-1.5 rounded-lg text-slate-400 hover:text-rose-600 hover:bg-rose-50 transition-colors cursor-pointer"
                        title="Remove item"
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          {/* Cart Summary & Grand Total (Requirement 3) */}
          <div className="p-6 bg-slate-50 border-t border-slate-200 flex flex-col md:flex-row items-center justify-between gap-6">
            <div className="text-xs text-slate-500 space-y-1 max-w-md">
              <div className="flex items-center gap-1.5 font-bold text-slate-700">
                <CheckCircle2 className="w-4 h-4 text-emerald-600" />
                <span>All prices quoted are backed by Balumuni & Associates Official Dealer Warranty.</span>
              </div>
              <p>
                Click "Generate Quotation" to enter delivery address, attach nameplate/sample photos, and get an official downloadable PDF quotation.
              </p>
            </div>

            <div className="w-full md:w-auto bg-white p-4 sm:p-5 rounded-2xl border border-slate-200 shadow-sm flex flex-col gap-2 min-w-[300px]">
              {(() => {
                const sub = cartItems.reduce((acc, it) => acc + (it.amount || 0), 0);
                const tax = Math.round((sub * 0.18) * 100) / 100;
                const grand = Math.round((sub + tax) * 100) / 100;
                return (
                  <>
                    <div className="flex justify-between items-center text-xs text-slate-600">
                      <span>Subtotal (Excl. Tax):</span>
                      <span className="font-mono font-bold">{formatCurrency(sub)}</span>
                    </div>
                    <div className="flex justify-between items-center text-xs text-slate-600">
                      <span>Applicable GST (18%):</span>
                      <span className="font-mono font-bold text-slate-700">{formatCurrency(tax)}</span>
                    </div>
                    <div className="flex justify-between items-center text-xs text-slate-600">
                      <span>Logistics / Delhivery:</span>
                      <span className="font-bold text-emerald-700">INCLUDED / TO-PAY</span>
                    </div>
                    <div className="border-t border-slate-200 pt-2 flex justify-between items-baseline">
                      <span className="text-sm font-black text-navy uppercase">Grand Total:</span>
                      <span className="text-xl font-mono font-black text-amber-500">
                        {formatCurrency(grand)}
                      </span>
                    </div>
                    <button
                      type="button"
                      onClick={() => setIsOrderModalOpen(true)}
                      className="mt-2 w-full py-3 rounded-xl bg-amber-500 hover:bg-amber-400 text-slate-950 font-black text-sm shadow-md transition-all flex items-center justify-center gap-2 cursor-pointer hover:shadow-lg active:scale-95"
                    >
                      <FileText className="w-4 h-4 text-slate-950" />
                      <span>Generate Quotation (PDF)</span>
                    </button>
                  </>
                );
              })()}
            </div>
          </div>
        </div>
      )}

      {/* Official B2B Quotation Generation Modal */}
      {isOrderModalOpen && (selectedProduct || cartItems.length > 0) && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/70 backdrop-blur-xs animate-fadeIn overflow-y-auto">
          <div className="bg-white rounded-3xl max-w-xl w-full p-6 sm:p-8 shadow-2xl border border-slate-200 space-y-5 my-8">
            <div className="flex items-start justify-between border-b border-slate-100 pb-3">
              <div>
                <span className="text-[10px] font-black uppercase tracking-wider text-amber-600 bg-amber-50 px-2 py-0.5 rounded border border-amber-200 inline-block">
                  Balumuni and Associates • Quotation Request
                </span>
                <h3 className="text-xl font-black text-navy mt-1">
                  Generate Official B2B Quotation
                </h3>
                <p className="text-xs text-slate-500">
                  A sequential ENQ No will be assigned with current month & year.
                </p>
              </div>
              <button
                type="button"
                onClick={() => setIsOrderModalOpen(false)}
                className="p-1 rounded-lg hover:bg-slate-100 text-slate-400 hover:text-slate-600 cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            {/* Products Summary in Modal */}
            <div className="p-3.5 bg-slate-50 rounded-2xl border border-slate-200 space-y-2 text-xs">
              <span className="text-[10px] text-slate-400 block font-bold uppercase tracking-wider">
                Quotation Items Summary:
              </span>
              {cartItems.length > 0 ? (
                <div className="space-y-1.5 max-h-36 overflow-y-auto pr-1">
                  {cartItems.map((it, idx) => (
                    <div key={idx} className="flex items-center justify-between py-1 border-b border-slate-200/60 last:border-0">
                      <div>
                        <span className="font-mono font-bold text-navy">{it.partNumber}</span>
                        <span className="text-slate-500 text-[11px] block">{it.name}</span>
                      </div>
                      <div className="text-right">
                        <span className="font-mono font-bold text-slate-700">{it.quantity} x {formatCurrency(it.rate)}</span>
                        <span className="block font-mono font-black text-primary text-xs">{formatCurrency(it.amount)}</span>
                      </div>
                    </div>
                  ))}
                </div>
              ) : selectedProduct ? (
                <div className="flex items-center justify-between">
                  <div>
                    <span className="font-mono font-bold text-navy">{selectedProduct.partNumber}</span>
                    <span className="text-slate-500 text-[11px] block">{selectedProduct.name}</span>
                    <span className="text-[10px] font-black text-emerald-700 bg-emerald-100 px-1.5 py-0.2 rounded inline-block mt-0.5">
                      -{pricingDetails?.discountPercentage || activeDiscountPercentage}% Wholesale Discount
                    </span>
                  </div>
                  <div className="text-right">
                    <span className="text-[10px] text-slate-400 block">Estimate for {orderQuantity} unit(s):</span>
                    <span className="font-mono font-black text-primary text-sm">
                      {formatCurrency(pricingDetails?.totalWithGst || (selectedProduct.mrp * orderQuantity))}
                    </span>
                  </div>
                </div>
              ) : null}
            </div>

            {/* Quotation Form */}
            <form onSubmit={handleGenerateQuotationSubmit} className="space-y-3.5 text-xs">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div className="space-y-1">
                  <label className="font-bold text-slate-700">Contact Person Name *</label>
                  <input
                    type="text"
                    required
                    value={orderForm.name}
                    onChange={(e) => setOrderForm({ ...orderForm, name: e.target.value })}
                    className="w-full px-3 py-2 rounded-xl border border-slate-300 focus:ring-2 focus:ring-primary focus:outline-none font-medium"
                    placeholder="e.g. Ramesh Kumar"
                  />
                </div>
                <div className="space-y-1">
                  <label className="font-bold text-slate-700">Contact Phone Number *</label>
                  <input
                    type="tel"
                    required
                    value={orderForm.phone}
                    onChange={(e) => setOrderForm({ ...orderForm, phone: e.target.value })}
                    className="w-full px-3 py-2 rounded-xl border border-slate-300 focus:ring-2 focus:ring-primary focus:outline-none font-medium"
                    placeholder="e.g. 9876543210"
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div className="space-y-1">
                  <label className="font-bold text-slate-700">Company / Factory Name</label>
                  <input
                    type="text"
                    value={orderForm.companyName}
                    onChange={(e) => setOrderForm({ ...orderForm, companyName: e.target.value })}
                    className="w-full px-3 py-2 rounded-xl border border-slate-300 focus:ring-2 focus:ring-primary focus:outline-none font-medium"
                    placeholder="e.g. Sri Balaji Mills Pvt Ltd"
                  />
                </div>
                <div className="space-y-1">
                  <label className="font-bold text-slate-700">Delivery City / Hub</label>
                  <input
                    type="text"
                    value={orderForm.deliveryLocation}
                    onChange={(e) => setOrderForm({ ...orderForm, deliveryLocation: e.target.value })}
                    className="w-full px-3 py-2 rounded-xl border border-slate-300 focus:ring-2 focus:ring-primary focus:outline-none font-medium"
                    placeholder="e.g. Madurai, Coimbatore, Chennai"
                  />
                </div>
              </div>

              <div className="space-y-1">
                <label className="font-bold text-slate-700">Email Address (For PDF Quotation Delivery)</label>
                <input
                  type="email"
                  value={orderForm.email}
                  onChange={(e) => setOrderForm({ ...orderForm, email: e.target.value })}
                  className="w-full px-3 py-2 rounded-xl border border-slate-300 focus:ring-2 focus:ring-primary focus:outline-none font-medium"
                  placeholder="e.g. procurement@balajimills.com"
                />
              </div>

              {/* Customer Image Upload (Requirement 5 & 8) */}
              <div className="space-y-1.5">
                <label className="font-bold text-slate-700 flex items-center justify-between">
                  <span>Upload Reference Images / Part Nameplates (Optional)</span>
                  <span className="text-[10px] text-slate-400 font-normal">PNG, JPG up to 5MB</span>
                </label>
                <div className="border-2 border-dashed border-slate-300 rounded-2xl p-3 text-center hover:border-primary/50 transition-colors bg-slate-50/50">
                  <input
                    type="file"
                    multiple
                    accept="image/*"
                    onChange={handleQuotationImageUpload}
                    id="quotation-image-upload"
                    className="hidden"
                  />
                  <label
                    htmlFor="quotation-image-upload"
                    className="cursor-pointer flex flex-col items-center justify-center gap-1 text-slate-600 hover:text-primary"
                  >
                    <UploadCloud className="w-6 h-6 text-slate-400" />
                    <span className="text-xs font-bold">Click to attach photos</span>
                    <span className="text-[10px] text-slate-400">Photos will be included in quotation & visible to Admin</span>
                  </label>
                </div>

                {customerImagePreviews.length > 0 && (
                  <div className="flex flex-wrap gap-2 pt-1">
                    {customerImagePreviews.map((preview, pIdx) => (
                      <div key={pIdx} className="relative w-14 h-14 rounded-lg overflow-hidden border border-slate-200 group">
                        <img src={preview} alt="Upload preview" className="w-full h-full object-cover" />
                        <button
                          type="button"
                          onClick={() => handleRemoveImage(pIdx)}
                          className="absolute inset-0 bg-black/50 text-white flex items-center justify-center opacity-0 group-hover:opacity-100 transition-opacity cursor-pointer"
                        >
                          <X className="w-4 h-4" />
                        </button>
                      </div>
                    ))}
                  </div>
                )}
              </div>

              <div className="space-y-1">
                <label className="font-bold text-slate-700">Special Notes / Urgent Dispatch Request</label>
                <textarea
                  rows={2}
                  value={orderForm.notes}
                  onChange={(e) => setOrderForm({ ...orderForm, notes: e.target.value })}
                  className="w-full px-3 py-2 rounded-xl border border-slate-300 focus:ring-2 focus:ring-primary focus:outline-none font-medium text-xs"
                  placeholder="Need immediate Delhivery dispatch or specific brand clearance certificate..."
                />
              </div>

              <div className="pt-2 flex items-center justify-end gap-2">
                <button
                  type="button"
                  onClick={() => setIsOrderModalOpen(false)}
                  className="px-4 py-2.5 rounded-xl border border-slate-300 text-slate-600 font-bold hover:bg-slate-50 cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={orderSubmitting}
                  className="px-6 py-2.5 rounded-xl bg-amber-500 hover:bg-amber-400 text-slate-950 font-black shadow-md transition-all flex items-center gap-1.5 cursor-pointer disabled:opacity-60"
                >
                  {orderSubmitting ? <Spinner size="sm" /> : <FileText className="w-4 h-4 text-slate-950" />}
                  <span>Generate Official Quotation</span>
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Generated Quotation View Modal with Print & PDF Download (Requirement 5 & 6) */}
      {isQuotationViewModalOpen && generatedQuotation && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-2 sm:p-4 bg-slate-950/80 backdrop-blur-md overflow-y-auto animate-fadeIn">
          <div className="relative w-full max-w-4xl my-auto">
            <BalumuniInvoice
              data={generatedQuotation}
              mode="quotation"
              onClose={() => setIsQuotationViewModalOpen(false)}
            />
          </div>
        </div>
      )}
    </div>
  );
};
