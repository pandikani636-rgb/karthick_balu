import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';
import PDFDocument from 'pdfkit';
import { detectProductBrand, getProductImageUrl } from '../utils/productImages.js';
import { roundInvoiceAmount } from '../utils/numberUtils.js';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const MM = 72 / 25.4;
const mm = (val) => val * MM;

const safeText = (value) => String(value ?? '').replace(/[^\x20-\x7E]/g, ' ').trim();
const toAmount = (value) => {
  const amount = Number(value);
  return Number.isFinite(amount) ? roundInvoiceAmount(amount) : 0;
};

const formatDateDots = (rawDate) => {
  const d = rawDate ? new Date(rawDate) : new Date();
  if (Number.isNaN(d.getTime())) return '';
  const dd = String(d.getDate()).padStart(2, '0');
  const mmm = d.toLocaleString('en-US', { month: 'short' });
  const yyyy = d.getFullYear();
  return `${dd} ${mmm} ${yyyy}`;
};

const resolveItemDescription = (it) => {
  if (!it) return 'Industrial Part';
  const rawDesc = safeText(it.description);
  const cat = safeText(it.category);
  const part = safeText(it.partNumber);
  const name = safeText(it.name);

  if (rawDesc && cat && part) {
    const autoCombined = `${cat} ${part}`.trim().toLowerCase();
    const descLower = rawDesc.toLowerCase();
    if (descLower === autoCombined || descLower.startsWith(`${cat.toLowerCase()} `)) {
      return name || part || rawDesc.slice(cat.length).trim();
    }
  }

  return rawDesc || name || part || 'Industrial Part';
};

const numberToWords = (num) => {
  if (!num || Number.isNaN(num)) return 'Zero Rupees Only';
  const a = [
    '', 'One ', 'Two ', 'Three ', 'Four ', 'Five ', 'Six ', 'Seven ', 'Eight ', 'Nine ', 'Ten ',
    'Eleven ', 'Twelve ', 'Thirteen ', 'Fourteen ', 'Fifteen ', 'Sixteen ', 'Seventeen ', 'Eighteen ', 'Nineteen ',
  ];
  const b = ['', '', 'Twenty', 'Thirty', 'Forty', 'Fifty', 'Sixty', 'Seventy', 'Eighty', 'Ninety'];

  const inWords = (n) => {
    let str = '';
    if (n > 9999999) {
      str += inWords(Math.floor(n / 10000000)) + 'Crore ';
      n %= 10000000;
    }
    if (n > 99999) {
      str += inWords(Math.floor(n / 100000)) + 'Lakh ';
      n %= 100000;
    }
    if (n > 999) {
      str += inWords(Math.floor(n / 1000)) + 'Thousand ';
      n %= 1000;
    }
    if (n > 99) {
      str += inWords(Math.floor(n / 100)) + 'Hundred ';
      n %= 100;
    }
    if (n > 19) {
      str += b[Math.floor(n / 10)] + ' ' + a[n % 10];
    } else if (n > 0) {
      str += a[n];
    }
    return str;
  };

  const wholePart = Math.floor(num);
  const words = inWords(wholePart);
  return words ? `${words.trim().toUpperCase()} ONLY` : 'ZERO RUPEES ONLY';
};

const getEnquiryFormattedNumber = (doc) => {
  if (!doc) return '1/11/26';
  if (doc.enquiryNumber && String(doc.enquiryNumber).trim()) {
    return safeText(doc.enquiryNumber);
  }
  const createdAt = doc.createdAt ? new Date(doc.createdAt) : new Date();
  const month = createdAt.getMonth() + 1;
  const year = String(createdAt.getFullYear()).slice(-2);
  if (doc.monthlySequence) {
    return `${doc.monthlySequence}/${month}/${year}`;
  }
  const raw = String(doc.quotationNumber || doc.enquiryNumber || '');
  const match = raw.match(/(\d+)[/-](\d+)[/-](\d+)/);
  if (match) {
    return `${match[1]}/${match[2]}/${match[3]}`;
  }
  return `1/${month}/${year}`;
};

const PUBLIC_ROOT_CANDIDATES = [
  path.resolve(__dirname, '..', '..', 'public'),
  path.resolve(__dirname, '..', '..', '..', 'frontend', 'public'),
  path.resolve(process.cwd(), 'public'),
  path.resolve(process.cwd(), 'frontend', 'public'),
];

const PDFKIT_COMPAT_ASSET_FALLBACKS = {
  '/bannerImages/jkFenner.webp': ['/brands/individual/jk-fenner.png', '/belts/Fenner C 70 Classical V-Belt.jpg'],
  '/bannerImages/nbcandTapper role.webp': ['/bearings/img10.jpg', '/brands/individual/nbc.png'],
  '/bannerImages/pix.jpg': ['/belts/pix-section-c.jpg', '/brands/individual/pix.png'],
  '/bannerImages/skf.jpg': ['/brands/individual/skf.png', '/bearings/img1.jpg'],
  '/bannerImages/timken.jpg': ['/bearings/img3.jpg', '/brands/individual/timken.png'],
  '/bannerImages/fagSperhical.jpg': ['/brands/individual/fag.png', '/bearings/imgg14.jpg'],
  '/bannerImages/NTN.jpg': ['/brands/individual/ntn.png', '/bearings/imgg14.jpg'],
  '/bannerImages/diamondRollerChain.jpg': ['/brands/individual/diamond.png'],
  '/bannerImages/siemens.jpg': ['/brands/individual/siemens.png'],
  '/bannerImages/crompton.jpg': ['/brands/individual/crompton.png'],
  '/bannerImages/ABB.jpg': ['/brands/individual/abb-motors.png'],
  '/bannerImages/bharath Bijili.jpg': ['/brands/individual/bharat-bijlee.png'],
  '/bannerImages/santhiGears.jpg': ['/brands/individual/shanthi-gears.png'],
  '/bannerImages/vignesh Gears.jpg': ['/brands/individual/vignessh-gears.png'],
};

const resolveAssetBuffer = (assetPath) => {
  if (!assetPath) return null;

  if (typeof assetPath === 'string' && assetPath.startsWith('data:image/')) {
    const match = assetPath.match(/^data:image\/(png|jpe?g);base64,(.+)$/i);
    if (match) return Buffer.from(match[2], 'base64');
    return null;
  }

  const normalizedRel = String(assetPath).replace(/^\/+/, '');
  const candidateRelPaths = [];

  if (!/\.webp$/i.test(normalizedRel)) {
    candidateRelPaths.push(normalizedRel);
  }
  const fallbacks = PDFKIT_COMPAT_ASSET_FALLBACKS[`/${normalizedRel}`] || [];
  fallbacks.forEach((fb) => {
    candidateRelPaths.push(fb.replace(/^\/+/, ''));
  });

  for (const rel of candidateRelPaths) {
    for (const root of PUBLIC_ROOT_CANDIDATES) {
      const fullPath = path.join(root, rel);
      if (fs.existsSync(fullPath)) {
        try {
          return fs.readFileSync(fullPath);
        } catch {
          // continue searching fallback roots
        }
      }
    }
  }
  return null;
};

const resolveBackendAssetPath = (relativeFromSrc) => {
  const candidates = [
    path.resolve(__dirname, '..', relativeFromSrc),
    path.resolve(process.cwd(), 'src', relativeFromSrc),
    path.resolve(process.cwd(), 'backend', 'src', relativeFromSrc),
  ];
  for (const p of candidates) {
    if (fs.existsSync(p)) {
      try {
        return fs.readFileSync(p);
      } catch {
        // continue
      }
    }
  }
  return null;
};

const fetchRemoteOrLocalImageBuffer = async (urlOrPath) => {
  if (!urlOrPath) return null;
  if (/^https?:\/\//i.test(urlOrPath)) {
    try {
      const resp = await fetch(urlOrPath);
      if (!resp.ok) return null;
      const contentType = resp.headers.get('content-type') || '';
      if (!/image\/(png|jpe?g)/i.test(contentType)) return null;
      const arr = await resp.arrayBuffer();
      return Buffer.from(arr);
    } catch {
      return null;
    }
  }
  return resolveAssetBuffer(urlOrPath);
};

export const generateQuotationPdf = async (doc, options = {}) => {
  const mode = options.mode || (doc?.invoiceGenerated ? 'invoice' : 'quotation');
  const isInvoiceMode = mode === 'invoice' || Boolean(doc?.invoiceGenerated && mode !== 'quotation');
  const titleText = isInvoiceMode ? 'INVOICE' : 'QUOTATION';

  const formattedEnquiryNo = getEnquiryFormattedNumber(doc);
  const invoiceNumber = safeText(
    doc?.invoiceNumber || (isInvoiceMode ? `INV-${formattedEnquiryNo.replace(/\//g, '-')}` : '')
  );

  const customerName = safeText(doc?.companyName || doc?.name || doc?.customer?.name || 'SADHURAGIRI COIL');
  const customerAddress = safeText(
    doc?.deliveryLocation ||
      (doc?.customer?.address
        ? `${doc.customer.address.street || ''} ${doc.customer.address.city || ''}`.trim()
        : '') ||
      'SRIVILLIPUTHUR'
  );
  const customerPhone = safeText(doc?.phone || doc?.customer?.phone || '');
  const customerEmail = safeText(doc?.email || doc?.customer?.email || '');
  const customerGstin = safeText(doc?.gstin || '');

  const billingName = safeText(doc?.billingName || customerName);
  const billingAddress = safeText(doc?.billingAddress || customerAddress);
  const billingPhone = safeText(doc?.billingPhone || customerPhone);
  const billingGstin = safeText(doc?.billingGstin || customerGstin);

  const docBrandFallback =
    doc?.brand && !/all|multiple|industrial|manual|general/i.test(String(doc.brand))
      ? safeText(doc.brand)
      : '';

  const rawItems = Array.isArray(doc?.items) ? doc.items : [];
  let items = [];
  if (rawItems.length > 0) {
    const singleItemDoc = rawItems.length === 1;
    items = rawItems.map((it) => {
      const qty = toAmount(it.quantity) || 1;
      const mrp = toAmount(it.mrp) || toAmount(it.unitPrice);
      const disc = it.discountPercentage !== undefined ? toAmount(it.discountPercentage) : 48;
      const rate = it.rate !== undefined ? toAmount(it.rate) : Math.round(mrp * (1 - disc / 100));
      const amount = it.amount !== undefined ? toAmount(it.amount) : Math.round(rate * qty);
      const description = resolveItemDescription(it);
      const itemTextBrand = detectProductBrand({ ...it, name: description, description });
      const resolvedBrand =
        safeText(it.brand) || itemTextBrand || (singleItemDoc ? docBrandFallback : '') || '';
      const imageUrl = getProductImageUrl({
        ...it,
        brand: resolvedBrand,
        category: it.category || (singleItemDoc ? docBrandFallback : ''),
        name: description,
        description,
      });

      return {
        description,
        partNumber: safeText(it.partNumber),
        brand: resolvedBrand,
        imageUrl,
        hsn: safeText(it.hsn || '8482'),
        mrp,
        discountPercentage: disc,
        rate,
        quantity: qty,
        amount,
      };
    });
  } else {
    const qty = toAmount(doc?.quantity) || 1;
    const target = toAmount(doc?.approvedPrice || doc?.targetPrice) || 3900;
    const mrp = Math.round(target * 2);
    const fallbackDesc = doc?.partNumber
      ? safeText(`${doc.brand ? doc.brand + ' - ' : ''}${doc.partNumber}`)
      : '22213 EAKD -MAKE -NTN';
    const resolvedBrand = docBrandFallback || detectProductBrand(fallbackDesc);
    const imageUrl = getProductImageUrl({
      brand: resolvedBrand,
      partNumber: doc?.partNumber || '',
      name: fallbackDesc,
      description: fallbackDesc,
    });
    items = [
      {
        description: fallbackDesc,
        partNumber: safeText(doc?.partNumber),
        brand: resolvedBrand,
        imageUrl,
        hsn: '8482',
        mrp: mrp > 0 ? mrp : 7800,
        discountPercentage: 50,
        rate: target > 0 ? target : 3900,
        quantity: qty,
        amount: (target > 0 ? target : 3900) * qty,
      },
    ];
  }

  const deliveryCharge = toAmount(doc?.deliveryCharge);
  const subtotal = toAmount(doc?.subtotal) || items.reduce((acc, it) => acc + (it.amount || 0), 0);
  const itemsAndDeliveryTotal = subtotal + deliveryCharge;
  const taxRate = toAmount(doc?.taxRate) || 18;
  const taxAmount =
    toAmount(doc?.taxAmount) || Math.round(itemsAndDeliveryTotal * (taxRate / 100) * 100) / 100;
  const grandTotal =
    toAmount(doc?.totalAmount) || Math.round((itemsAndDeliveryTotal + taxAmount) * 100) / 100;

  const paymentTerms = safeText(doc?.paymentTerms || '7 DAYS CREDIT');
  const deliveryTerms = safeText(doc?.deliveryTerms || 'SELF TO SRIVIL');
  const activeDocDate = isInvoiceMode
    ? doc?.invoiceDate || doc?.quotationDate || doc?.issuedDate || doc?.createdAt || new Date()
    : doc?.quotationDate || doc?.invoiceDate || doc?.issuedDate || doc?.createdAt || new Date();
  const dateFormatted = formatDateDots(activeDocDate);

  const productImageEntries = (() => {
    if (items.length <= 12) {
      return items
        .filter((it) => Boolean(it.imageUrl))
        .map((it, idx) => {
          const shortTarget = (it.partNumber || it.description || 'Product').trim();
          const hasBrand = it.brand && shortTarget.toLowerCase().includes(it.brand.toLowerCase());
          const label = `#${idx + 1} ${it.brand && !hasBrand ? `${it.brand} ${shortTarget}` : shortTarget}`;
          return { imageUrl: it.imageUrl, label };
        });
    }
    const grouped = new Map();
    items.forEach((it, idx) => {
      if (!it.imageUrl) return;
      if (!grouped.has(it.imageUrl)) {
        grouped.set(it.imageUrl, {
          imageUrl: it.imageUrl,
          firstIdx: idx + 1,
          sampleLabel: it.brand || it.partNumber || it.description || 'Product',
          count: 1,
        });
      } else {
        grouped.get(it.imageUrl).count += 1;
      }
    });
    return Array.from(grouped.values()).map((entry) => ({
      imageUrl: entry.imageUrl,
      label:
        entry.count > 1
          ? `${entry.sampleLabel} (${entry.count} items)`
          : `#${entry.firstIdx} ${entry.sampleLabel}`,
    }));
  })();

  const rawCustomerImages = Array.isArray(doc?.customerImages) ? doc.customerImages : [];

  // Preload static & dynamic buffers
  const bufferCache = new Map();
  const getCachedBuffer = async (key, loader) => {
    if (!key) return null;
    if (!bufferCache.has(key)) {
      bufferCache.set(key, await loader());
    }
    return bufferCache.get(key);
  };

  const [logoBuffer, bannerBuffer, tamilBuffer, loadedProductImages, loadedCustomerImages] =
    await Promise.all([
      getCachedBuffer('/bm-logo.png', () => Promise.resolve(resolveAssetBuffer('/bm-logo.png'))),
      getCachedBuffer('/invoice-footer-banner.png', () =>
        Promise.resolve(resolveAssetBuffer('/invoice-footer-banner.png'))
      ),
      Promise.resolve(resolveBackendAssetPath(path.join('assets', 'tamil-tagline.png'))),
      Promise.all(
        productImageEntries.map(async (entry) => ({
          ...entry,
          buffer: await getCachedBuffer(entry.imageUrl, () =>
            fetchRemoteOrLocalImageBuffer(entry.imageUrl)
          ),
        }))
      ),
      Promise.all(
        rawCustomerImages
          .map((img) => (typeof img === 'string' ? img : img?.url))
          .filter(Boolean)
          .map(async (url) => ({
            url,
            buffer: await getCachedBuffer(url, () => fetchRemoteOrLocalImageBuffer(url)),
          }))
      ),
    ]);

  const validProductImages = loadedProductImages.filter((e) => Boolean(e.buffer));
  const validCustomerImages = loadedCustomerImages.filter((e) => Boolean(e.buffer));

  return new Promise((resolve, reject) => {
    const pdf = new PDFDocument({ size: 'A4', margin: 0, autoFirstPage: true });
    const chunks = [];
    pdf.on('data', (chunk) => chunks.push(chunk));
    pdf.on('error', reject);
    pdf.on('end', () => resolve(Buffer.concat(chunks)));

    const pageWidth = mm(210);
    const pageHeight = mm(297);
    const margin = mm(10);
    const docWidth = mm(190);
    const maroonColor = '#7D0038';
    const navyBlue = '#0F3D68';
    const borderColor = '#0F172A';

    // 1. Header Grid (10..40mm)
    const headerY = mm(10);
    const headerH = mm(30);
    const logoColW = docWidth / 3;
    const infoColX = margin + logoColW;
    const infoColW = docWidth - logoColW;

    pdf.lineWidth(mm(0.4)).strokeColor(borderColor);
    pdf.rect(margin, headerY, docWidth, headerH).stroke();
    pdf.moveTo(infoColX, headerY).lineTo(infoColX, headerY + headerH).stroke();

    if (logoBuffer) {
      try {
        pdf.image(logoBuffer, margin + mm(7), headerY + mm(3), {
          fit: [logoColW - mm(14), headerH - mm(6)],
          align: 'center',
          valign: 'center',
        });
      } catch {
        pdf.font('Times-Bold').fontSize(30).fillColor(navyBlue).text('BM', margin, headerY + mm(9), {
          width: logoColW,
          align: 'center',
        });
      }
    } else {
      pdf.font('Times-Bold').fontSize(30).fillColor(navyBlue).text('BM', margin, headerY + mm(9), {
        width: logoColW,
        align: 'center',
      });
    }

    pdf
      .font('Helvetica-Bold')
      .fontSize(15)
      .fillColor(navyBlue)
      .text('BALUMUNI AND ASSOCIATES', infoColX + mm(2), headerY + mm(4), {
        width: infoColW - mm(4),
        align: 'center',
      });

    pdf
      .font('Helvetica-Bold')
      .fontSize(7)
      .fillColor('#1E293B')
      .text(
        '45B/16 Noorullah Mall, Oothumalai Paradesimadam Street, Srivilliputtur, Virudhunagar Dist, Tamilnadu - 626125',
        infoColX + mm(5),
        headerY + mm(11.5),
        { width: infoColW - mm(10), align: 'center' }
      );

    const subBarY = headerY + mm(22.5);
    const gstinColW = infoColW * (5 / 12);
    const mailColX = infoColX + gstinColW;
    pdf.lineWidth(mm(0.35)).strokeColor(borderColor);
    pdf.moveTo(infoColX, subBarY).lineTo(margin + docWidth, subBarY).stroke();
    pdf.moveTo(mailColX, subBarY).lineTo(mailColX, headerY + headerH).stroke();

    pdf
      .font('Helvetica-Bold')
      .fontSize(7)
      .fillColor('#0F172A')
      .text('GSTIN: 33HONPK5547G2ZK', infoColX + mm(2.5), subBarY + mm(2.3), {
        width: gstinColW - mm(4),
        lineBreak: false,
      });
    pdf
      .font('Helvetica-Bold')
      .fontSize(7)
      .fillColor('#1E3A8A')
      .text('Mail : balumuniandassociates@gmail.com', mailColX + mm(2.5), subBarY + mm(2.3), {
        width: infoColW - gstinColW - mm(4),
        lineBreak: false,
      });

    // 2. Maroon Title Bar
    const titleBarY = headerY + headerH;
    const titleBarH = mm(8.5);
    pdf.rect(margin, titleBarY, docWidth, titleBarH).fillAndStroke(maroonColor, borderColor);
    pdf
      .rect(pageWidth / 2 - mm(24), titleBarY + mm(1.25), mm(48), mm(6))
      .fillAndStroke('#FFFFFF', borderColor);
    pdf
      .font('Helvetica-Bold')
      .fontSize(10.5)
      .fillColor(navyBlue)
      .text(titleText, pageWidth / 2 - mm(24), titleBarY + mm(2.3), {
        width: mm(48),
        align: 'center',
        lineBreak: false,
      });

    // 3. Details Section: 3 Equal Columns
    let startY = titleBarY + titleBarH;
    const midX = pageWidth / 2;
    const colW = docWidth / 3;
    const col1X = margin;
    const col2X = margin + colW;
    const col3X = margin + colW * 2;

    const measureAddressHeight = (partyName, partyAddress, partyPhone, partyGstin, extraEmail = '') => {
      let h = mm(9.5);
      pdf.font('Helvetica-Bold').fontSize(8);
      h += pdf.heightOfString(partyName.toUpperCase(), { width: colW - mm(5) }) + mm(1);
      pdf.font('Helvetica').fontSize(6.8);
      h += pdf.heightOfString(partyAddress.toUpperCase(), { width: colW - mm(5) }) + mm(1);
      if (partyPhone) h += mm(3.5);
      if (extraEmail) {
        h += pdf.heightOfString(`Email: ${extraEmail}`, { width: colW - mm(5) }) + mm(0.5);
      }
      if (partyGstin) h += mm(3.5);
      return h + mm(2);
    };

    const col1H = measureAddressHeight(billingName, billingAddress, billingPhone, billingGstin);
    const col2H = measureAddressHeight(
      customerName,
      customerAddress,
      customerPhone,
      customerGstin,
      !isInvoiceMode ? customerEmail : ''
    );

    const metaRows = [
      {
        label: 'Invoice No.:',
        value: isInvoiceMode ? invoiceNumber || 'INV-001' : invoiceNumber || '-',
        valueColor: navyBlue,
        mono: true,
      },
      { label: 'Date:', value: dateFormatted, valueColor: '#0F172A' },
      { label: 'Enq No.:', value: formattedEnquiryNo, valueColor: maroonColor },
      { label: 'Delivery:', value: deliveryTerms.toUpperCase(), valueColor: '#0F172A' },
    ];
    if (!isInvoiceMode) {
      metaRows.push({ label: 'Payment Term:', value: paymentTerms.toUpperCase(), valueColor: '#0F172A' });
    }

    const rowH = mm(isInvoiceMode ? 7 : 6);
    const detailsH = Math.max(mm(28), col1H, col2H, metaRows.length * rowH);
    const actualRowH = detailsH / metaRows.length;

    pdf.lineWidth(mm(0.35)).strokeColor(borderColor);
    pdf.rect(margin, startY, docWidth, detailsH).stroke();
    pdf.moveTo(col2X, startY).lineTo(col2X, startY + detailsH).stroke();
    pdf.moveTo(col3X, startY).lineTo(col3X, startY + detailsH).stroke();

    const drawAddressColumn = (x, label, partyName, partyAddress, partyPhone, partyGstin, extraEmail = '') => {
      let y = startY + mm(2.5);
      pdf.font('Helvetica-Bold').fontSize(7.5).fillColor(navyBlue).text(label, x + mm(2.5), y, {
        width: colW - mm(5),
      });
      y += mm(4.2);
      pdf.font('Helvetica-Bold').fontSize(8).fillColor('#0F172A').text(partyName.toUpperCase(), x + mm(2.5), y, {
        width: colW - mm(5),
      });
      y += pdf.heightOfString(partyName.toUpperCase(), { width: colW - mm(5) }) + mm(1);
      pdf.font('Helvetica').fontSize(6.8).fillColor('#334155').text(partyAddress.toUpperCase(), x + mm(2.5), y, {
        width: colW - mm(5),
      });
      y += pdf.heightOfString(partyAddress.toUpperCase(), { width: colW - mm(5) }) + mm(1);

      pdf.fillColor('#0F172A');
      if (partyPhone) {
        pdf.text(`Phone: ${partyPhone}`, x + mm(2.5), y, { width: colW - mm(5) });
        y += mm(3.5);
      }
      if (extraEmail) {
        pdf.text(`Email: ${extraEmail}`, x + mm(2.5), y, { width: colW - mm(5) });
        y += pdf.heightOfString(`Email: ${extraEmail}`, { width: colW - mm(5) }) + mm(0.5);
      }
      if (partyGstin) {
        pdf.font('Helvetica-Bold').text(`GSTIN: ${partyGstin}`, x + mm(2.5), y, { width: colW - mm(5) });
      }
    };

    drawAddressColumn(col1X, 'BILLING ADDRESS:', billingName, billingAddress, billingPhone, billingGstin);
    drawAddressColumn(
      col2X,
      'TO:',
      customerName,
      customerAddress,
      customerPhone,
      customerGstin,
      !isInvoiceMode ? customerEmail : ''
    );

    metaRows.forEach((row, idx) => {
      const ry = startY + idx * actualRowH;
      if (idx > 0) {
        pdf.moveTo(col3X, ry).lineTo(margin + docWidth, ry).stroke();
      }
      const textY = ry + actualRowH / 2 - mm(1.3);
      pdf.font('Helvetica-Bold').fontSize(7.2).fillColor('#0F172A');
      const labelText = `${row.label} `;
      const labelW = pdf.widthOfString(labelText);
      pdf.text(row.label, col3X + mm(2.5), textY, { lineBreak: false });
      pdf
        .font(row.mono ? 'Courier-Bold' : 'Helvetica-Bold')
        .fontSize(7.2)
        .fillColor(row.valueColor)
        .text(String(row.value || '-'), col3X + mm(2.5) + labelW, textY, {
          width: colW - mm(5) - labelW,
          lineBreak: false,
        });
    });

    startY += detailsH;

    // 4. Itemized Table (190mm exact width)
    const tableCols = [
      { header: 'SI No', width: mm(12), align: 'center', bold: true },
      { header: 'Description', width: mm(66), align: 'left', bold: true },
      { header: 'HSN', width: mm(16), align: 'center', bold: false },
      { header: 'MRP', width: mm(20), align: 'right', bold: false },
      { header: 'DISC%', width: mm(15), align: 'center', bold: true },
      { header: 'RATE', width: mm(20), align: 'right', bold: true },
      { header: 'QTY', width: mm(13), align: 'center', bold: true },
      { header: 'AMOUNT', width: mm(28), align: 'right', bold: true },
    ];

    const tableRows = items.map((it, idx) => [
      String(idx + 1),
      it.description.toUpperCase(),
      it.hsn || '8482',
      it.mrp ? String(it.mrp) : '-',
      `${it.discountPercentage}%`,
      String(it.rate || ''),
      String(it.quantity || 1),
      String(it.amount || ''),
    ]);

    if (deliveryCharge > 0) {
      tableRows.push(['', 'DELEVERY CHARGE', '', '', '', '', '1', String(deliveryCharge)]);
    }

    const fillerCount = Math.max(1, 4 - items.length);
    for (let i = 0; i < fillerCount; i += 1) {
      tableRows.push(['', '', '', '', '', '', '', '']);
    }

    const drawTableHeader = (yPos) => {
      const headerRowH = mm(7);
      let x = margin;
      pdf.lineWidth(mm(0.3)).strokeColor(borderColor);
      tableCols.forEach((col) => {
        pdf.rect(x, yPos, col.width, headerRowH).fillAndStroke(maroonColor, borderColor);
        pdf
          .font('Helvetica-Bold')
          .fontSize(7.5)
          .fillColor('#FFFFFF')
          .text(col.header, x + mm(1.5), yPos + mm(2), {
            width: col.width - mm(3),
            align: col.align === 'right' ? 'center' : col.align,
            lineBreak: false,
          });
        x += col.width;
      });
      return yPos + headerRowH;
    };

    let currentY = drawTableHeader(startY);

    tableRows.forEach((row) => {
      pdf.font('Helvetica-Bold').fontSize(7.5);
      const descH = row[1]
        ? pdf.heightOfString(row[1], { width: tableCols[1].width - mm(3.6) })
        : 0;
      const cellH = Math.max(mm(6.5), descH + mm(3.6));

      if (currentY + cellH > pageHeight - mm(12)) {
        pdf.addPage();
        currentY = drawTableHeader(mm(12));
      }

      let x = margin;
      pdf.lineWidth(mm(0.3)).strokeColor(borderColor);
      tableCols.forEach((col, cIdx) => {
        pdf.rect(x, currentY, col.width, cellH).stroke();
        const val = row[cIdx];
        if (val) {
          pdf
            .font(col.bold ? 'Helvetica-Bold' : 'Helvetica')
            .fontSize(7.5)
            .fillColor('#0F172A')
            .text(val, x + mm(1.8), currentY + mm(1.8), {
              width: col.width - mm(3.6),
              align: col.align,
            });
        }
        x += col.width;
      });

      currentY += cellH;
    });

    // Compute bottom section height dynamically to match BalumuniInvoice.jsx
    const productCols = 4;
    const productRowH = mm(18.5);
    const productRows = validProductImages.length
      ? Math.ceil(validProductImages.length / productCols)
      : 0;
    const productSectionH = productRows > 0 ? mm(5.5) + productRows * productRowH : 0;

    const custCols = 5;
    const custRowH = mm(15.5);
    const custRows = validCustomerImages.length
      ? Math.ceil(validCustomerImages.length / custCols)
      : 0;
    const custSectionH = custRows > 0 ? mm(5.5) + custRows * custRowH : 0;

    const bannerSectionH = bannerBuffer ? mm(22) : 0;
    const leftContentH = mm(15) + bannerSectionH + productSectionH + custSectionH + mm(17);
    const bottomH = Math.max(mm(56), leftContentH);

    // 5. Totals Box & 6. Amount in Words
    const totalsH = mm(17);
    const wordsH = mm(7.5);
    if (currentY + totalsH + wordsH + mm(4) > pageHeight - mm(10)) {
      pdf.addPage();
      currentY = mm(12);
    }

    const taxColW = (docWidth * 7) / 12;
    const totalColX = margin + taxColW;
    const totalColW = docWidth - taxColW;

    pdf.lineWidth(mm(0.35)).strokeColor(borderColor);
    pdf.rect(margin, currentY, docWidth, totalsH).stroke();
    pdf.moveTo(totalColX, currentY).lineTo(totalColX, currentY + totalsH).stroke();

    pdf
      .moveTo(margin + mm(2.5), currentY + mm(6.5))
      .lineTo(totalColX - mm(2.5), currentY + mm(6.5))
      .stroke();
    pdf.font('Helvetica-Bold').fontSize(7).fillColor('#0F172A');
    pdf.text('TAXABLE VALUE', margin + mm(3), currentY + mm(7.8), { lineBreak: false });
    pdf.text('IGST RATE', margin, currentY + mm(7.8), { width: taxColW, align: 'center', lineBreak: false });
    pdf.text('IGST AMOUNT', margin, currentY + mm(7.8), {
      width: taxColW - mm(3),
      align: 'right',
      lineBreak: false,
    });

    pdf.font('Courier-Bold').fontSize(8);
    pdf.text(String(itemsAndDeliveryTotal), margin + mm(3), currentY + mm(12.2), { lineBreak: false });
    pdf.text(`${taxRate}%`, margin, currentY + mm(12.2), {
      width: taxColW,
      align: 'center',
      lineBreak: false,
    });
    pdf.text(String(taxAmount), margin, currentY + mm(12.2), {
      width: taxColW - mm(3),
      align: 'right',
      lineBreak: false,
    });

    pdf
      .font('Helvetica-Bold')
      .fontSize(8)
      .fillColor('#0F172A')
      .text('TOTAL', totalColX + mm(3), currentY + mm(2.4), { lineBreak: false });
    pdf
      .font('Courier-Bold')
      .fontSize(9)
      .text(String(itemsAndDeliveryTotal), totalColX, currentY + mm(2.2), {
        width: totalColW - mm(3),
        align: 'right',
        lineBreak: false,
      });

    pdf.rect(totalColX, currentY + mm(7), totalColW, mm(10)).fillAndStroke(maroonColor, borderColor);
    pdf
      .font('Helvetica-Bold')
      .fontSize(8)
      .fillColor('#FFFFFF')
      .text('GRAND TOTAL', totalColX + mm(3), currentY + mm(10.5), { lineBreak: false });
    pdf
      .font('Courier-Bold')
      .fontSize(13.5)
      .text(String(grandTotal), totalColX, currentY + mm(9.5), {
        width: totalColW - mm(3),
        align: 'right',
        lineBreak: false,
      });

    // 6. Amount in Words
    const wordsY = currentY + totalsH;
    const wordsLabelW = (docWidth * 3) / 12;
    pdf.rect(margin, wordsY, wordsLabelW, wordsH).fillAndStroke(maroonColor, borderColor);
    pdf
      .font('Helvetica-Bold')
      .fontSize(7.2)
      .fillColor('#FFFFFF')
      .text('AMOUNT IN WORDS', margin, wordsY + mm(2.6), {
        width: wordsLabelW,
        align: 'center',
        lineBreak: false,
      });

    pdf
      .rect(margin + wordsLabelW, wordsY, docWidth - wordsLabelW, wordsH)
      .fillAndStroke('#F8FAFC', borderColor);
    pdf
      .font('Courier-Bold')
      .fontSize(7.8)
      .fillColor('#0F172A')
      .text(numberToWords(grandTotal), margin + wordsLabelW + mm(3), wordsY + mm(2.5), {
        width: docWidth - wordsLabelW - mm(6),
      });

    // 7. Declaration, Banner, Product Images, Customer Images, Delhivery & Bank Details
    const noticeH = mm(5.5);
    const tamilH = mm(9.5);
    let bottomY = wordsY + wordsH;
    if (bottomY + bottomH + noticeH + tamilH > pageHeight - mm(10)) {
      pdf.addPage();
      bottomY = mm(12);
    }

    pdf.lineWidth(mm(0.35)).strokeColor(borderColor);
    pdf.rect(margin, bottomY, docWidth, bottomH).fillAndStroke('#FFFFFF', borderColor);
    pdf.moveTo(midX, bottomY).lineTo(midX, bottomY + bottomH).stroke();

    let leftCursorY = bottomY + mm(2.5);
    pdf.font('Helvetica-Bold').fontSize(7.5).fillColor('#0F172A').text('Declaration:', margin + mm(3), leftCursorY);
    leftCursorY += mm(3.8);
    pdf
      .font('Helvetica')
      .fontSize(6.5)
      .fillColor('#475569')
      .text(
        `We declare that this ${titleText.toLowerCase()} shows the actual price of the goods described and that all particulars are true and correct.`,
        margin + mm(3),
        leftCursorY,
        { width: mm(88) }
      );
    leftCursorY += mm(6.8);

    const leftBoxW = midX - margin - mm(6);

    if (bannerBuffer) {
      try {
        pdf.image(bannerBuffer, margin + mm(3), leftCursorY, {
          fit: [leftBoxW, mm(21)],
          align: 'center',
          valign: 'center',
        });
        leftCursorY += mm(22.5);
      } catch {
        // ignore banner render issues
      }
    }

    if (validProductImages.length > 0) {
      pdf
        .lineWidth(mm(0.25))
        .strokeColor('#E2E8F0')
        .moveTo(margin + mm(3), leftCursorY)
        .lineTo(midX - mm(3), leftCursorY)
        .stroke();
      leftCursorY += mm(1.5);
      pdf
        .font('Helvetica-Bold')
        .fontSize(6.2)
        .fillColor(navyBlue)
        .text('PRODUCT IMAGES:', margin + mm(3), leftCursorY, { lineBreak: false });
      leftCursorY += mm(3.2);

      const cellGap = mm(2.2);
      const cellW = (leftBoxW - cellGap * (productCols - 1)) / productCols;
      const imgH = mm(11.5);

      validProductImages.forEach((entry, idx) => {
        const col = idx % productCols;
        const row = Math.floor(idx / productCols);
        const cx = margin + mm(3) + col * (cellW + cellGap);
        const cy = leftCursorY + row * productRowH;

        pdf
          .lineWidth(mm(0.2))
          .roundedRect(cx, cy, cellW, productRowH - mm(1.5), mm(1))
          .fillAndStroke('#FFFFFF', '#CBD5E1');
        try {
          pdf.image(entry.buffer, cx + mm(1), cy + mm(0.8), {
            fit: [cellW - mm(2), imgH - mm(1)],
            align: 'center',
            valign: 'center',
          });
        } catch {
          // ignore invalid image buffer
        }

        const rawLabel = safeText(entry.label).toUpperCase();
        const fittedLabel = rawLabel.length > 16 ? `${rawLabel.slice(0, 15)}...` : rawLabel;
        pdf
          .font('Helvetica-Bold')
          .fontSize(5)
          .fillColor('#334155')
          .text(fittedLabel, cx + mm(0.5), cy + imgH + mm(1.4), {
            width: cellW - mm(1),
            align: 'center',
            lineBreak: false,
          });
      });

      leftCursorY += productRows * productRowH + mm(1);
    }

    if (validCustomerImages.length > 0) {
      pdf
        .lineWidth(mm(0.25))
        .strokeColor('#E2E8F0')
        .moveTo(margin + mm(3), leftCursorY)
        .lineTo(midX - mm(3), leftCursorY)
        .stroke();
      leftCursorY += mm(1.5);
      pdf
        .font('Helvetica-Bold')
        .fontSize(6.2)
        .fillColor(navyBlue)
        .text('CUSTOMER UPLOADED PART IMAGES:', margin + mm(3), leftCursorY, { lineBreak: false });
      leftCursorY += mm(3.2);

      const custGap = mm(2);
      const thumbSize = mm(13.5);
      validCustomerImages.forEach((entry, idx) => {
        const col = idx % custCols;
        const row = Math.floor(idx / custCols);
        const cx = margin + mm(3) + col * (thumbSize + custGap);
        const cy = leftCursorY + row * custRowH;
        pdf
          .lineWidth(mm(0.2))
          .roundedRect(cx, cy, thumbSize, thumbSize, mm(1))
          .stroke('#CBD5E1');
        try {
          pdf.image(entry.buffer, cx + mm(0.5), cy + mm(0.5), {
            fit: [thumbSize - mm(1), thumbSize - mm(1)],
            align: 'center',
            valign: 'center',
          });
        } catch {
          // ignore
        }
      });
    }

    const paymentY = bottomY + bottomH - mm(15.8);
    pdf
      .font('Helvetica-Bold')
      .fontSize(6.5)
      .fillColor('#64748B')
      .text('PAYMENT:', margin + mm(3), paymentY + mm(1.2), { lineBreak: false });
    pdf.roundedRect(margin + mm(17), paymentY, mm(38), mm(4.2), mm(1)).fill('#DBEAFE');
    pdf
      .font('Helvetica-Bold')
      .fontSize(6.5)
      .fillColor('#1E3A8A')
      .text('Bank RTGS / NEFT / UPI', margin + mm(18.5), paymentY + mm(1.2), { lineBreak: false });

    const delhiveryY = bottomY + bottomH - mm(10.2);
    pdf.roundedRect(margin + mm(3), delhiveryY, leftBoxW, mm(8.8), mm(1.5)).fill('#0F172A');
    pdf
      .font('Helvetica-Bold')
      .fontSize(7.5)
      .fillColor('#FBBF24')
      .text('DELHIVERY', margin + mm(6), delhiveryY + mm(1.8), { lineBreak: false });
    pdf
      .font('Helvetica')
      .fontSize(6)
      .fillColor('#CBD5E1')
      .text('Express Pan-India Logistics', margin + mm(6), delhiveryY + mm(5.2), { lineBreak: false });

    // Right: Signatory & Bank Details
    const bankRows = [
      ['Bank Name:', 'Federal bank'],
      ['Name:', 'Balumuni And Associates'],
      ['A/C No.:', '25570200001934'],
      ['IFS Code:', 'FDRL0002557'],
      ['Branch:', 'Srivilliputhur'],
    ];
    const bankHeaderH = mm(6);
    const bankRowH = mm(6.4);
    const sigBoxH = bottomH - bankHeaderH - bankRows.length * bankRowH;

    pdf.lineWidth(mm(0.35)).strokeColor(borderColor);
    pdf.moveTo(midX, bottomY + sigBoxH).lineTo(margin + docWidth, bottomY + sigBoxH).stroke();
    pdf
      .font('Helvetica-Bold')
      .fontSize(8)
      .fillColor(navyBlue)
      .text('FOR BALUMUNI & ASSOCIATES', midX, bottomY + mm(3), {
        width: docWidth / 2,
        align: 'center',
        lineBreak: false,
      });
    pdf
      .font('Helvetica-Bold')
      .fontSize(7)
      .fillColor('#334155')
      .text('(Authorised Signatory)', midX, bottomY + sigBoxH - mm(5), {
        width: docWidth / 2,
        align: 'center',
        lineBreak: false,
      });

    pdf
      .rect(midX, bottomY + sigBoxH, docWidth / 2, bankHeaderH)
      .fillAndStroke('#E2E8F0', borderColor);
    pdf
      .font('Helvetica-Bold')
      .fontSize(7.2)
      .fillColor(navyBlue)
      .text('Bank Account Details', midX + mm(2.5), bottomY + sigBoxH + mm(2), { lineBreak: false });

    bankRows.forEach(([label, val], idx) => {
      const ry = bottomY + sigBoxH + bankHeaderH + idx * bankRowH;
      pdf.rect(midX, ry, docWidth / 2, bankRowH).fillAndStroke('#F8FAFC', borderColor);
      pdf
        .font('Helvetica-Bold')
        .fontSize(7)
        .fillColor('#334155')
        .text(label, midX + mm(2.5), ry + mm(2), { lineBreak: false });
      pdf
        .font(idx === 2 || idx === 3 ? 'Courier-Bold' : 'Helvetica-Bold')
        .fontSize(7)
        .fillColor('#0F172A')
        .text(val, midX + mm(36), ry + mm(2), { lineBreak: false });
    });

    // 8. Computer Generated Notice
    const noticeY = bottomY + bottomH;
    pdf.rect(margin, noticeY, docWidth, noticeH).fillAndStroke('#FFFFFF', borderColor);
    pdf
      .font('Helvetica')
      .fontSize(6.8)
      .fillColor('#475569')
      .text(`*This is Computer Generated ${titleText}`, margin, noticeY + mm(1.6), {
        width: docWidth,
        align: 'center',
        lineBreak: false,
      });

    // 9. Tamil Tagline Banner — Final row at the bottom
    const tamilY = noticeY + noticeH;
    pdf.rect(margin, tamilY, docWidth, tamilH).fillAndStroke('#FFFBEB', borderColor);
    if (tamilBuffer) {
      try {
        pdf.image(tamilBuffer, pageWidth / 2 - mm(48), tamilY + mm(1.8), {
          fit: [mm(96), mm(5.8)],
          align: 'center',
          valign: 'center',
        });
      } catch {
        // ignore
      }
    }

    pdf.end();
  });
};
