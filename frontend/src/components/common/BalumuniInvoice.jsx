import React, { useRef } from 'react';
import { Printer, Download, FileText, Send, CheckCircle2, ShieldCheck, Mail, Phone, Image as ImageIcon, Pencil } from 'lucide-react';
import { formatCurrency, formatDate, roundInvoiceAmount } from '../../utils/formatters';
import { useSite } from '../../context/SiteContext';
import { getAssetUrl } from '../../services/api';
import { detectProductBrand, getProductImageUrl } from '../../utils/productImages';
import { jsPDF } from 'jspdf';
import autoTable from 'jspdf-autotable';
import bmLogoAsset from '../../assets/bm-logo.png';

/**
 * Resolve clean item description — ensures the exact product/unit chosen by the user is shown,
 * stripping auto-concatenated parent category prefixes (e.g. "Power Transmission Belts NBC 1208").
 */
const resolveItemDescription = (it) => {
  if (!it) return 'Industrial Part';
  const rawDesc = String(it.description || '').trim();
  const cat = String(it.category || '').trim();
  const part = String(it.partNumber || '').trim();
  const name = String(it.name || '').trim();

  if (rawDesc && cat && part) {
    const autoCombined = `${cat} ${part}`.trim().toLowerCase();
    const descLower = rawDesc.toLowerCase();
    if (descLower === autoCombined || descLower.startsWith(`${cat.toLowerCase()} `)) {
      return name || part || rawDesc.slice(cat.length).trim();
    }
  }

  return rawDesc || name || part || 'Industrial Part';
};

/**
 * Number to Indian Words converter
 */
const numberToWords = (num) => {
  if (!num || isNaN(num)) return 'Zero Rupees Only';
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

/**
 * Normalize image URL (handles spaces in local filenames without double-encoding)
 */
const normalizeImageSrc = (url) => {
  if (!url) return '';
  if (url.startsWith('data:') || url.startsWith('blob:')) return url;
  try {
    return encodeURI(decodeURI(url));
  } catch {
    return encodeURI(url);
  }
};

/**
 * Utility to load an image URL as Base64 Data URL for jsPDF embedding
 */
const loadImageBase64 = (url) => {
  const drawImgToPng = (img) => {
    const canvas = document.createElement('canvas');
    canvas.width = img.naturalWidth || img.width;
    canvas.height = img.naturalHeight || img.height;
    if (!canvas.width || !canvas.height) return null;
    const ctx = canvas.getContext('2d');
    ctx.drawImage(img, 0, 0);
    return {
      dataUrl: canvas.toDataURL('image/png'),
      width: canvas.width,
      height: canvas.height,
    };
  };

  const loadElement = (src, useCors) =>
    new Promise((resolve) => {
      const img = new Image();
      if (useCors) img.crossOrigin = 'Anonymous';
      img.onload = () => {
        try {
          resolve(drawImgToPng(img));
        } catch (err) {
          console.warn('Canvas export error:', err);
          resolve(null);
        }
      };
      img.onerror = () => resolve(null);
      img.src = src;
    });

  return (async () => {
    if (typeof window === 'undefined' || !url) return null;
    const safeUrl = normalizeImageSrc(url);
    const direct = await loadElement(safeUrl, true);
    if (direct) return direct;

    // Fallback via fetch -> blob URL for assets with spaces or CORS restrictions
    try {
      const resp = await fetch(safeUrl);
      if (!resp.ok) return null;
      const blob = await resp.blob();
      const objUrl = URL.createObjectURL(blob);
      try {
        return await loadElement(objUrl, false);
      } finally {
        URL.revokeObjectURL(objUrl);
      }
    } catch {
      return null;
    }
  })();
};

/**
 * Render crisp high-DPI text as PNG Data URL (preserves custom Google Fonts like Cinzel & Tamil Unicode in jsPDF)
 */
const renderTextImage = ({
  text,
  font,
  color = '#0F3D68',
  widthPx = 1400,
  heightPx = 120,
  align = 'center',
  letterSpacing = '0px',
}) => {
  if (typeof document === 'undefined') return null;
  try {
    const canvas = document.createElement('canvas');
    canvas.width = widthPx;
    canvas.height = heightPx;
    const ctx = canvas.getContext('2d');
    if (!ctx) return null;
    ctx.clearRect(0, 0, widthPx, heightPx);
    ctx.font = font;
    ctx.fillStyle = color;
    ctx.textBaseline = 'middle';
    if ('letterSpacing' in ctx) {
      ctx.letterSpacing = letterSpacing;
    }
    if (align === 'left') {
      ctx.textAlign = 'left';
      ctx.fillText(text, 4, heightPx / 2);
    } else if (align === 'right') {
      ctx.textAlign = 'right';
      ctx.fillText(text, widthPx - 4, heightPx / 2);
    } else {
      ctx.textAlign = 'center';
      ctx.fillText(text, widthPx / 2, heightPx / 2);
    }
    return {
      dataUrl: canvas.toDataURL('image/png'),
      width: widthPx,
      height: heightPx,
    };
  } catch (err) {
    console.warn('Text canvas render error:', err);
    return null;
  }
};

/**
 * Pixel-Perfect Balumuni & Associates Quotation & Invoice Component
 * Matches user's exact Excel and Image Reference (media_1795703293848_0a3134c3.png)
 */
export const BalumuniInvoice = ({
  data,
  invoice,
  enquiry,
  quotation,
  mode = 'quotation', // 'quotation' | 'invoice'
  onPrint,
  onClose,
  onGenerateInvoice,
  onSendEmail,
  onEdit,
  isCustomerView = false,
}) => {
  const invoicePrintRef = useRef(null);
  const { settings } = useSite();
  const navbarLogoSrc = getAssetUrl(settings?.logo || '/bm-logo.png') || '/bm-logo.png';
  const doc = data || invoice || enquiry || quotation;
  if (!doc) return null;

  const isInvoiceMode =
    mode === 'invoice' ||
    (mode !== 'quotation' && mode !== 'quotation_only' && Boolean(doc.invoiceGenerated));
  const titleText = isInvoiceMode ? 'INVOICE' : 'QUOTATION';

  // Format Sequential Enquiry Number in user's requested format: {nth Quotation}/{nth Month}/{2-digit Year}
  // strictly matching user requirement: e.g. 1/11/26 or 1/10/26 (or custom edited enquiryNumber if set)
  const getEnquiryFormattedNumber = (d) => {
    if (!d) return '1/11/26';
    if (d.enquiryNumber && String(d.enquiryNumber).trim()) {
      return String(d.enquiryNumber).trim();
    }
    const createdAt = d.createdAt ? new Date(d.createdAt) : new Date();
    const month = createdAt.getMonth() + 1;
    const year = String(createdAt.getFullYear()).slice(-2);

    if (d.monthlySequence) {
      return `${d.monthlySequence}/${month}/${year}`;
    }
    const raw = d.quotationNumber || d.enquiryNumber || '';
    const match = raw.match(/(\d+)[/-](\d+)[/-](\d+)/);
    if (match) {
      return `${match[1]}/${match[2]}/${match[3]}`;
    }
    return `1/${month}/${year}`;
  };

  const createdDt = doc.createdAt ? new Date(doc.createdAt) : new Date();
  const padMonth = String(createdDt.getMonth() + 1).padStart(2, '0');
  const fullYear = String(createdDt.getFullYear());
  const padSeq = String(doc.monthlySequence || 1).padStart(3, '0');
  const formattedEnquiryNo = getEnquiryFormattedNumber(doc);
  const rawQuotationNumber = doc.quotationNumber || `QUO-${padSeq}-${padMonth}-${fullYear}`;
  const invoiceNumber = doc.invoiceNumber || (isInvoiceMode ? `INV-${padSeq}-${padMonth}-${fullYear}` : '');

  // Extract Customer / Party Info (To)
  const customerName = doc.companyName || doc.name || doc.customer?.name || 'SADHURAGIRI COIL';
  const customerAddress = doc.deliveryLocation || (doc.customer?.address ? `${doc.customer.address.street || ''} ${doc.customer.address.city || ''}`.trim() : '') || 'SRIVILLIPUTHUR';
  const customerPhone = doc.phone || doc.customer?.phone || '';
  const customerEmail = doc.email || doc.customer?.email || '';
  const customerGstin = doc.gstin || '';

  // Billing Address (defaults to To details unless separately edited)
  const billingName = doc.billingName || customerName;
  const billingAddress = doc.billingAddress || customerAddress;
  const billingPhone = doc.billingPhone || customerPhone;
  const billingGstin = doc.billingGstin || customerGstin;

  // Company Details (From)
  const companyDetails = {
    name: 'BALUMUNI AND ASSOCIATES',
    address: '45B/16 Noorullah Mall, Oothumalai Paradesimadam Street, Srivilliputtur, Virudhunagar Dist, Tamilnadu - 626125',
    phone: '+91 74184 23238',
    email: 'balumuniandassociates@gmail.com',
    gstin: '33HONPK5547G2ZK',
  };

  // Standardize Items Table
  const docBrandFallback =
    doc.brand && !/all|multiple|industrial|manual|general/i.test(String(doc.brand))
      ? String(doc.brand).trim()
      : '';

  let items = [];
  if (Array.isArray(doc.items) && doc.items.length > 0) {
    const singleItemDoc = doc.items.length === 1;
    items = doc.items.map((it) => {
      const qty = Number(it.quantity) || 1;
      const mrp = roundInvoiceAmount(Number(it.mrp) || Number(it.unitPrice) || 0);
      const disc = it.discountPercentage !== undefined ? Number(it.discountPercentage) : 48;
      const rate = it.rate !== undefined ? roundInvoiceAmount(it.rate) : roundInvoiceAmount(mrp * (1 - disc / 100));
      const amount = it.amount !== undefined ? roundInvoiceAmount(it.amount) : roundInvoiceAmount(rate * qty);
      const description = resolveItemDescription(it);
      const itemTextBrand = detectProductBrand({
        ...it,
        name: description,
        description,
      });
      const resolvedBrand =
        it.brand ||
        itemTextBrand ||
        (singleItemDoc ? docBrandFallback : '') ||
        '';
      const imageUrl = getProductImageUrl({
        ...it,
        brand: resolvedBrand,
        category: it.category || (singleItemDoc ? docBrandFallback : ''),
        name: description,
        description,
      });
      return {
        description,
        partNumber: it.partNumber || '',
        brand: resolvedBrand,
        imageUrl,
        hsn: it.hsn || '8482',
        mrp,
        discountPercentage: disc,
        rate,
        quantity: qty,
        amount,
      };
    });
  } else {
    const qty = Number(doc.quantity) || 1;
    const target = Number(doc.approvedPrice || doc.targetPrice) || 3900;
    const mrp = Math.round(target * 2);
    const fallbackDesc = doc.partNumber
      ? `${doc.brand ? doc.brand + ' - ' : ''}${doc.partNumber}`
      : '22213 EAKD -MAKE -NTN';
    const resolvedBrand = docBrandFallback || detectProductBrand(fallbackDesc);
    const imageUrl = getProductImageUrl({
      brand: resolvedBrand,
      partNumber: doc.partNumber || '',
      name: fallbackDesc,
      description: fallbackDesc,
    });
    items = [
      {
        description: fallbackDesc,
        partNumber: doc.partNumber || '',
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

  // Build Product Images list (1-to-1 for <= 12 items; deduplicated by image for huge multi-page quotes)
  const productImageEntries = (() => {
    if (items.length <= 12) {
      return items
        .filter((it) => Boolean(it.imageUrl))
        .map((it, idx) => {
          const shortTarget = (it.partNumber || it.description || 'Product').trim();
          const hasBrandInTarget =
            it.brand && shortTarget.toLowerCase().includes(it.brand.toLowerCase());
          const label = `#${idx + 1} ${
            it.brand && !hasBrandInTarget ? `${it.brand} ${shortTarget}` : shortTarget
          }`;
          return {
            imageUrl: it.imageUrl,
            brand: it.brand || '',
            label,
          };
        });
    }
    const grouped = new Map();
    items.forEach((it, idx) => {
      if (!it.imageUrl) return;
      const key = it.imageUrl;
      if (!grouped.has(key)) {
        grouped.set(key, {
          imageUrl: it.imageUrl,
          brand: it.brand || '',
          firstIdx: idx + 1,
          sampleLabel: it.brand || it.partNumber || it.description || 'Product',
          count: 1,
        });
      } else {
        grouped.get(key).count += 1;
      }
    });
    return Array.from(grouped.values()).map((entry) => ({
      imageUrl: entry.imageUrl,
      brand: entry.brand,
      label:
        entry.count > 1
          ? `${entry.sampleLabel} (${entry.count} items)`
          : `#${entry.firstIdx} ${entry.sampleLabel}`,
    }));
  })();

  const deliveryCharge = roundInvoiceAmount(Number(doc.deliveryCharge) || 0);
  const subtotal = roundInvoiceAmount(doc.subtotal || items.reduce((acc, it) => acc + (it.amount || 0), 0));
  const itemsAndDeliveryTotal = roundInvoiceAmount(subtotal + deliveryCharge);
  const taxRate = Number(doc.taxRate) || 18;
  const taxAmount = roundInvoiceAmount(
    doc.taxAmount !== undefined && doc.taxAmount !== null && Number(doc.taxAmount) > 0
      ? Number(doc.taxAmount)
      : itemsAndDeliveryTotal * (taxRate / 100)
  );
  const grandTotal = roundInvoiceAmount(itemsAndDeliveryTotal + taxAmount);

  const paymentTerms = doc.paymentTerms || '7 DAYS CREDIT';
  const deliveryTerms = doc.deliveryTerms || 'SELF TO SRIVIL';
  const activeDocDate = isInvoiceMode
    ? (doc.invoiceDate || doc.quotationDate || doc.issuedDate || doc.createdAt || new Date())
    : (doc.quotationDate || doc.invoiceDate || doc.issuedDate || doc.createdAt || new Date());
  const dateFormatted = formatDate(activeDocDate).replace(/\//g, '.');
  const enqDateFormatted = formatDate(doc.createdAt || doc.issuedDate || new Date()).replace(/\//g, '.');

  // Customer images if attached
  const customerImages = Array.isArray(doc.customerImages) ? doc.customerImages : [];

  const handlePrint = async () => {
    if (onPrint) {
      onPrint();
      return;
    }

    const sourceEl = invoicePrintRef.current;
    if (!sourceEl || typeof document === 'undefined') {
      window.print();
      return;
    }

    try {
      if (document.fonts && document.fonts.ready) {
        await document.fonts.ready;
      }
    } catch (_) {}

    // Remove any leftover print container
    const existingRoot = document.getElementById('balumuni-print-root');
    if (existingRoot) existingRoot.remove();

    const printRoot = document.createElement('div');
    printRoot.id = 'balumuni-print-root';

    const clonedDoc = sourceEl.cloneNode(true);
    clonedDoc.classList.remove('shadow-xl');
    printRoot.appendChild(clonedDoc);
    document.body.appendChild(printRoot);
    document.body.classList.add('balumuni-printing');

    // Wait for all images inside the print clone (logo, footer banner, customer images) to be ready
    const clonedImages = Array.from(clonedDoc.querySelectorAll('img'));
    await Promise.all(
      clonedImages.map(
        (img) =>
          new Promise((resolve) => {
            if (img.complete && img.naturalWidth > 0) return resolve();
            const done = () => resolve();
            img.addEventListener('load', done, { once: true });
            img.addEventListener('error', done, { once: true });
            setTimeout(done, 1500);
          })
      )
    );

    let cleaned = false;
    const cleanup = () => {
      if (cleaned) return;
      cleaned = true;
      document.body.classList.remove('balumuni-printing');
      const el = document.getElementById('balumuni-print-root');
      if (el) el.remove();
      window.removeEventListener('afterprint', cleanup);
    };

    window.addEventListener('afterprint', cleanup);

    window.requestAnimationFrame(() => {
      window.requestAnimationFrame(() => {
        window.print();
      });
    });
  };

  /**
   * High-Resolution jsPDF Download strictly matching the Soft Copy & Print Layout
   */
  const handleDownloadPdf = async () => {
    try {
      if (typeof document !== 'undefined' && document.fonts && document.fonts.ready) {
        await document.fonts.ready;
      }
    } catch (_) {}

    const pdf = new jsPDF({
      orientation: 'portrait',
      unit: 'mm',
      format: 'a4',
    });

    const pageWidth = pdf.internal.pageSize.getWidth(); // 210mm
    const margin = 10;
    const docWidth = pageWidth - margin * 2; // 190mm
    const maroonColor = [125, 0, 56]; // #7D0038
    const navyBlue = [15, 61, 104]; // #0F3D68
    const borderColor = [15, 23, 42]; // #0F172A

    pdf.setDrawColor(...borderColor);
    pdf.setLineWidth(0.4);

    // 1. Header Grid (10..40mm): col-span-4 (63.33mm) Logo | col-span-8 (126.67mm) Company Info
    const headerY = 10;
    const headerH = 30;
    const logoColW = docWidth / 3; // 63.33mm (col-span-4)
    const infoColX = margin + logoColW; // 73.33mm
    const infoColW = docWidth - logoColW; // 126.67mm (col-span-8)
    const infoCenterX = infoColX + infoColW / 2; // 136.67mm

    pdf.rect(margin, headerY, docWidth, headerH);
    pdf.line(infoColX, headerY, infoColX, headerY + headerH);

    // Company logo matching the Navigation Bar logo (with bundled fallback)
    const bmLogoData =
      (await loadImageBase64(navbarLogoSrc)) ||
      (await loadImageBase64(bmLogoAsset)) ||
      (await loadImageBase64('/bm-logo.png'));
    if (bmLogoData && bmLogoData.width && bmLogoData.height) {
      const maxLogoW = logoColW - 14;
      const maxLogoH = headerH - 6;
      const ratio = Math.min(maxLogoW / bmLogoData.width, maxLogoH / bmLogoData.height);
      const drawW = bmLogoData.width * ratio;
      const drawH = bmLogoData.height * ratio;
      pdf.addImage(
        bmLogoData.dataUrl,
        'PNG',
        margin + (logoColW - drawW) / 2,
        headerY + (headerH - drawH) / 2,
        drawW,
        drawH
      );
    } else {
      pdf.setFont('times', 'bold');
      pdf.setFontSize(34);
      pdf.setTextColor(...navyBlue);
      pdf.text('BM', margin + logoColW / 2, headerY + 19, { align: 'center' });
    }

    // Company Name in exact Invoice/Quotation Font Family (Inter / sans-serif)
    pdf.setFont('helvetica', 'bold');
    pdf.setFontSize(15.5);
    pdf.setTextColor(...navyBlue);
    pdf.text('BALUMUNI AND ASSOCIATES', infoCenterX, headerY + 9, { align: 'center' });

    // Company Address centered below Company Name
    pdf.setFont('helvetica', 'bold');
    pdf.setFontSize(7.2);
    pdf.setTextColor(30, 41, 59);
    pdf.text(
      '45B/16 Noorullah Mall, Oothumalai Paradesimadam Street, Srivilliputtur, Virudhunagar Dist, Tamilnadu - 626125',
      infoCenterX,
      headerY + 14.5,
      { align: 'center', maxWidth: infoColW - 10 }
    );

    // Sub-bar ONLY inside Right 2/3 Column (5:7 split for GSTIN | Mail so neither overlaps borders)
    const subBarY = headerY + 22.5;
    const gstinColW = infoColW * (5 / 12); // 52.78mm
    const mailColX = infoColX + gstinColW; // 126.11mm
    pdf.setLineWidth(0.35);
    pdf.line(infoColX, subBarY, margin + docWidth, subBarY);
    pdf.line(mailColX, subBarY, mailColX, headerY + headerH);

    pdf.setFont('helvetica', 'bold');
    pdf.setFontSize(7);
    pdf.setTextColor(15, 23, 42);
    pdf.text('GSTIN: 33HONPK5547G2ZK', infoColX + 2.5, subBarY + 5);
    pdf.setTextColor(30, 58, 138);
    pdf.text('Mail : balumuniandassociates@gmail.com', mailColX + 2.5, subBarY + 5);

    // 2. Maroon Title Bar: QUOTATION or INVOICE
    const titleBarY = headerY + headerH; // 40mm
    const titleBarH = 8.5;
    pdf.setFillColor(...maroonColor);
    pdf.rect(margin, titleBarY, docWidth, titleBarH, 'FD');

    pdf.setFillColor(255, 255, 255);
    pdf.setDrawColor(...borderColor);
    pdf.rect(pageWidth / 2 - 24, titleBarY + 1.25, 48, 6, 'FD');
    pdf.setFont('helvetica', 'bold');
    pdf.setFontSize(10.5);
    pdf.setTextColor(...navyBlue);
    pdf.text(titleText, pageWidth / 2, titleBarY + 5.6, { align: 'center' });

    // 3. Details Section: 3 Equal Columns (Billing Address | To | Right Meta: Invoice No, Date, Enq No, Delivery)
    let startY = titleBarY + titleBarH; // 48.5mm
    const midX = pageWidth / 2; // 105mm (used by bottom declaration/bank section)
    const colW = docWidth / 3; // 63.33mm per column
    const col1X = margin; // 10mm
    const col2X = margin + colW; // 73.33mm
    const col3X = margin + colW * 2; // 136.67mm

    pdf.setDrawColor(...borderColor);
    pdf.setLineWidth(0.35);

    const measureAddressColumn = (partyName, partyAddress, partyPhone, partyGstin, extraEmail = '') => {
      let h = 4.8 + 4.5;
      pdf.setFont('helvetica', 'bold');
      pdf.setFontSize(8.2);
      const nameLines = pdf.splitTextToSize(String(partyName || '').toUpperCase(), colW - 5);
      h += nameLines.length * 3.8;

      pdf.setFont('helvetica', 'normal');
      pdf.setFontSize(6.8);
      const addrLines = pdf.splitTextToSize(String(partyAddress || '').toUpperCase(), colW - 5);
      h += addrLines.length * 3.2 + 0.8;

      if (partyPhone) h += 3.5;
      if (extraEmail) {
        const emailLines = pdf.splitTextToSize(`Email: ${extraEmail}`, colW - 5);
        h += emailLines.length * 3.2;
      }
      if (partyGstin) h += 3.5;
      return { h: h + 1.8, nameLines, addrLines };
    };

    const col1Layout = measureAddressColumn(billingName, billingAddress, billingPhone, billingGstin);
    const col2Layout = measureAddressColumn(
      customerName,
      customerAddress,
      customerPhone,
      customerGstin,
      !isInvoiceMode ? customerEmail : ''
    );

    const metaRows = [
      {
        label: 'Invoice No.:',
        value: isInvoiceMode ? (invoiceNumber || 'INV-001') : (invoiceNumber || '—'),
        valueColor: navyBlue,
        mono: true,
      },
      { label: 'Date:', value: dateFormatted, valueColor: [15, 23, 42] },
      { label: 'Enq No.:', value: formattedEnquiryNo, valueColor: maroonColor },
      { label: 'Delivery:', value: deliveryTerms.toUpperCase(), valueColor: [15, 23, 42] },
    ];
    if (!isInvoiceMode) {
      metaRows.push({ label: 'Payment Term:', value: paymentTerms.toUpperCase(), valueColor: [15, 23, 42] });
    }

    const rowH = isInvoiceMode ? 7 : 6;
    const detailsH = Math.max(28, col1Layout.h, col2Layout.h, metaRows.length * rowH);
    const actualRowH = detailsH / metaRows.length;

    pdf.rect(margin, startY, docWidth, detailsH);
    pdf.line(col2X, startY, col2X, startY + detailsH);
    pdf.line(col3X, startY, col3X, startY + detailsH);

    const drawAddressColumn = (x, label, layout, partyPhone, partyGstin, extraEmail = '') => {
      let y = startY + 4.8;
      pdf.setFont('helvetica', 'bold');
      pdf.setFontSize(7.5);
      pdf.setTextColor(...navyBlue);
      pdf.text(label, x + 2.5, y);

      y += 4.5;
      pdf.setFont('helvetica', 'bold');
      pdf.setFontSize(8.2);
      pdf.setTextColor(15, 23, 42);
      pdf.text(layout.nameLines, x + 2.5, y);
      y += layout.nameLines.length * 3.8;

      pdf.setFont('helvetica', 'normal');
      pdf.setFontSize(6.8);
      pdf.setTextColor(51, 65, 85);
      pdf.text(layout.addrLines, x + 2.5, y);
      y += layout.addrLines.length * 3.2 + 0.8;

      pdf.setTextColor(15, 23, 42);
      if (partyPhone) {
        pdf.text(`Phone: ${partyPhone}`, x + 2.5, y);
        y += 3.5;
      }
      if (extraEmail) {
        const emailLines = pdf.splitTextToSize(`Email: ${extraEmail}`, colW - 5);
        pdf.text(emailLines, x + 2.5, y);
        y += emailLines.length * 3.2;
      }
      if (partyGstin) {
        pdf.setFont('helvetica', 'bold');
        pdf.text(`GSTIN: ${partyGstin}`, x + 2.5, y);
      }
    };

    // Column 1: Billing Address
    drawAddressColumn(col1X, 'BILLING ADDRESS:', col1Layout, billingPhone, billingGstin);
    // Column 2: To
    drawAddressColumn(
      col2X,
      'TO:',
      col2Layout,
      customerPhone,
      customerGstin,
      !isInvoiceMode ? customerEmail : ''
    );

    // Column 3: Right Side Meta Rows (Invoice No., Date, Enq No., Delivery)
    metaRows.forEach((row, idx) => {
      const ry = startY + idx * actualRowH;
      if (idx > 0) {
        pdf.line(col3X, ry, margin + docWidth, ry);
      }
      const textY = ry + actualRowH / 2 + 1.2;
      pdf.setFont('helvetica', 'bold');
      pdf.setFontSize(7.2);
      pdf.setTextColor(15, 23, 42);
      pdf.text(row.label, col3X + 2.5, textY);

      const labelW = pdf.getTextWidth(`${row.label} `);
      pdf.setFont(row.mono ? 'courier' : 'helvetica', 'bold');
      pdf.setFontSize(7.2);
      pdf.setTextColor(...row.valueColor);
      pdf.text(String(row.value || '—'), col3X + 2.5 + labelW, textY, {
        maxWidth: colW - 5 - labelW,
      });
    });

    startY += detailsH;

    // 4. Itemized Table using autoTable (190mm exact width)
    const tableHeaders = [['SI No', 'Description', 'HSN', 'MRP', 'DISC%', 'RATE', 'QTY', 'AMOUNT']];
    const tableRows = items.map((it, idx) => [
      String(idx + 1),
      String(it.description || '').toUpperCase(),
      it.hsn || '8482',
      it.mrp ? String(it.mrp) : '—',
      `${it.discountPercentage}%`,
      String(it.rate || ''),
      String(it.quantity || 1),
      String(it.amount || ''),
    ]);

    if (deliveryCharge > 0) {
      tableRows.push(['', 'DELEVERY CHARGE', '', '', '', '', '1', String(deliveryCharge)]);
    }

    const fillerCount = Math.max(1, 4 - items.length);
    for (let i = 0; i < fillerCount; i++) {
      tableRows.push(['', '', '', '', '', '', '', '']);
    }

    autoTable(pdf, {
      startY: startY,
      head: tableHeaders,
      body: tableRows,
      theme: 'grid',
      styles: {
        fontSize: 7.5,
        cellPadding: 1.8,
        lineColor: borderColor,
        lineWidth: 0.3,
        textColor: [15, 23, 42],
        minCellHeight: 6.5,
      },
      headStyles: {
        fillColor: maroonColor,
        textColor: [255, 255, 255],
        fontStyle: 'bold',
        halign: 'center',
      },
      columnStyles: {
        0: { halign: 'center', cellWidth: 12, fontStyle: 'bold' },
        1: { halign: 'left', cellWidth: 66, fontStyle: 'bold' },
        2: { halign: 'center', cellWidth: 16 },
        3: { halign: 'right', cellWidth: 20 },
        4: { halign: 'center', cellWidth: 15, fontStyle: 'bold' },
        5: { halign: 'right', cellWidth: 20, fontStyle: 'bold' },
        6: { halign: 'center', cellWidth: 13, fontStyle: 'bold' },
        7: { halign: 'right', cellWidth: 28, fontStyle: 'bold' },
      },
      margin: { left: margin, right: margin },
    });

    let finalY = pdf.lastAutoTable.finalY || 155;
    const pageHeight = pdf.internal.pageSize.getHeight(); // 297mm

    // Preload footer banner, product images, and customer uploaded images in parallel
    const imagePromiseCache = new Map();
    const loadCachedImage = (url) => {
      if (!url) return Promise.resolve(null);
      const key = normalizeImageSrc(url);
      if (!imagePromiseCache.has(key)) {
        imagePromiseCache.set(key, loadImageBase64(key));
      }
      return imagePromiseCache.get(key);
    };

    const [bannerData, loadedProductImages, loadedCustomerImages] = await Promise.all([
      loadCachedImage('/invoice-footer-banner.png'),
      Promise.all(
        productImageEntries.map(async (entry) => ({
          ...entry,
          imgData: await loadCachedImage(entry.imageUrl),
        }))
      ),
      Promise.all(
        customerImages
          .map((img) => (typeof img === 'string' ? img : img?.url))
          .filter(Boolean)
          .map(async (rawUrl) => ({
            url: rawUrl,
            imgData: await loadCachedImage(getAssetUrl(rawUrl) || rawUrl),
          }))
      ),
    ]);

    const validProductImages = loadedProductImages.filter((entry) => entry.imgData?.dataUrl);
    const validCustomerImages = loadedCustomerImages.filter((entry) => entry.imgData?.dataUrl);

    const productCols = 4;
    const productRowH = 18.5;
    const productRows = validProductImages.length
      ? Math.ceil(validProductImages.length / productCols)
      : 0;
    const productSectionH = productRows > 0 ? 5.5 + productRows * productRowH : 0;

    const custCols = 5;
    const custRowH = 15.5;
    const custRows = validCustomerImages.length
      ? Math.ceil(validCustomerImages.length / custCols)
      : 0;
    const custSectionH = custRows > 0 ? 5.5 + custRows * custRowH : 0;

    const bannerSectionH = bannerData && bannerData.width && bannerData.height ? 22 : 0;
    const leftContentH = 15 + bannerSectionH + productSectionH + custSectionH + 17;
    const bottomH = Math.max(56, leftContentH);

    // Ensure Totals & Amount in Words don't get cut off at page bottom
    const totalsH = 17;
    const wordsH = 7.5;
    if (finalY + totalsH + wordsH + 4 > pageHeight - 10) {
      pdf.addPage();
      finalY = 12;
    }

    // 5. Totals Box (7/12 left tax summary | 5/12 right TOTAL + GRAND TOTAL)
    const taxColW = (docWidth * 7) / 12; // 110.83mm
    const totalColX = margin + taxColW; // 120.83mm
    const totalColW = docWidth - taxColW; // 79.17mm

    pdf.setDrawColor(...borderColor);
    pdf.setLineWidth(0.35);
    pdf.rect(margin, finalY, docWidth, totalsH);
    pdf.line(totalColX, finalY, totalColX, finalY + totalsH);

    // Left Tax Summary
    pdf.line(margin + 2.5, finalY + 6.5, totalColX - 2.5, finalY + 6.5);
    pdf.setFont('helvetica', 'bold');
    pdf.setFontSize(7);
    pdf.setTextColor(15, 23, 42);
    pdf.text('TAXABLE VALUE', margin + 3, finalY + 10.2);
    pdf.text('IGST RATE', margin + taxColW / 2, finalY + 10.2, { align: 'center' });
    pdf.text('IGST AMOUNT', totalColX - 3, finalY + 10.2, { align: 'right' });

    pdf.setFont('courier', 'bold');
    pdf.setFontSize(8);
    pdf.text(String(itemsAndDeliveryTotal), margin + 3, finalY + 14.8);
    pdf.text(`${taxRate}%`, margin + taxColW / 2, finalY + 14.8, { align: 'center' });
    pdf.text(String(taxAmount), totalColX - 3, finalY + 14.8, { align: 'right' });

    // Right TOTAL & GRAND TOTAL
    pdf.setFont('helvetica', 'bold');
    pdf.setFontSize(8);
    pdf.text('TOTAL', totalColX + 3, finalY + 4.8);
    pdf.setFont('courier', 'bold');
    pdf.setFontSize(9);
    pdf.text(String(itemsAndDeliveryTotal), margin + docWidth - 3, finalY + 4.8, { align: 'right' });

    pdf.setFillColor(...maroonColor);
    pdf.rect(totalColX, finalY + 7, totalColW, 10, 'FD');
    pdf.setFont('helvetica', 'bold');
    pdf.setFontSize(8);
    pdf.setTextColor(255, 255, 255);
    pdf.text('GRAND TOTAL', totalColX + 3, finalY + 13.3);
    pdf.setFont('courier', 'bold');
    pdf.setFontSize(14);
    pdf.text(String(grandTotal), margin + docWidth - 3, finalY + 13.8, { align: 'right' });

    // 6. Amount in Words Row (3/12 maroon label + 9/12 value)
    const wordsY = finalY + totalsH;
    const wordsLabelW = (docWidth * 3) / 12; // 47.5mm
    pdf.setFillColor(...maroonColor);
    pdf.rect(margin, wordsY, wordsLabelW, wordsH, 'FD');
    pdf.setTextColor(255, 255, 255);
    pdf.setFont('helvetica', 'bold');
    pdf.setFontSize(7.2);
    pdf.text('AMOUNT IN WORDS', margin + wordsLabelW / 2, wordsY + 4.8, { align: 'center' });

    pdf.setFillColor(248, 250, 252);
    pdf.rect(margin + wordsLabelW, wordsY, docWidth - wordsLabelW, wordsH, 'FD');
    pdf.setTextColor(15, 23, 42);
    pdf.setFont('courier', 'bold');
    pdf.setFontSize(7.8);
    pdf.text(numberToWords(grandTotal), margin + wordsLabelW + 3, wordsY + 4.8, {
      maxWidth: docWidth - wordsLabelW - 6,
    });

    // 7. Declaration, Official Partners/Delhivery Image, Product Images & Bank Details (50/50 split)
    const noticeH = 5.5;
    const tamilH = 9.5;
    let bottomY = wordsY + wordsH;
    if (bottomY + bottomH + noticeH + tamilH > pageHeight - 10) {
      pdf.addPage();
      bottomY = 12;
    }

    pdf.setFillColor(255, 255, 255);
    pdf.setDrawColor(...borderColor);
    pdf.setLineWidth(0.35);
    pdf.rect(margin, bottomY, docWidth, bottomH, 'D');
    pdf.line(midX, bottomY, midX, bottomY + bottomH);

    // Left: Declaration + Banner Image + Product Images + Customer Images + Payment & Delhivery Card
    let leftCursorY = bottomY + 4.5;
    pdf.setFont('helvetica', 'bold');
    pdf.setFontSize(7.5);
    pdf.setTextColor(15, 23, 42);
    pdf.text('Declaration:', margin + 3, leftCursorY);
    leftCursorY += 4;
    pdf.setFont('helvetica', 'normal');
    pdf.setFontSize(6.5);
    pdf.setTextColor(71, 85, 105);
    pdf.text(
      `We declare that this ${titleText.toLowerCase()} shows the actual price of the goods described and that all particulars are true and correct.`,
      margin + 3,
      leftCursorY,
      { maxWidth: 88 }
    );
    leftCursorY += 6.5;

    const leftBoxW = midX - margin - 6;

    // Place official partners & fleet image directly in the space below Declaration
    if (bannerData && bannerData.width && bannerData.height) {
      const maxBannerH = 21;
      const ratio = Math.min(leftBoxW / bannerData.width, maxBannerH / bannerData.height);
      const bannerW = bannerData.width * ratio;
      const bannerH = bannerData.height * ratio;
      pdf.addImage(
        bannerData.dataUrl,
        'PNG',
        margin + 3 + (leftBoxW - bannerW) / 2,
        leftCursorY + (maxBannerH - bannerH) / 2,
        bannerW,
        bannerH
      );
      leftCursorY += maxBannerH + 1.5;
    }

    // Product Images Grid (Brand & Product Matched)
    if (validProductImages.length > 0) {
      pdf.setDrawColor(226, 232, 240);
      pdf.setLineWidth(0.25);
      pdf.line(margin + 3, leftCursorY, midX - 3, leftCursorY);
      leftCursorY += 3.5;
      pdf.setFont('helvetica', 'bold');
      pdf.setFontSize(6.2);
      pdf.setTextColor(...navyBlue);
      pdf.text('PRODUCT IMAGES:', margin + 3, leftCursorY);
      leftCursorY += 1.8;

      const cellGap = 2.2;
      const cellW = (leftBoxW - cellGap * (productCols - 1)) / productCols;
      const imgH = 11.5;

      validProductImages.forEach((entry, idx) => {
        const col = idx % productCols;
        const row = Math.floor(idx / productCols);
        const cx = margin + 3 + col * (cellW + cellGap);
        const cy = leftCursorY + row * productRowH;

        pdf.setFillColor(255, 255, 255);
        pdf.setDrawColor(203, 213, 225);
        pdf.setLineWidth(0.2);
        pdf.roundedRect(cx, cy, cellW, productRowH - 1.5, 1, 1, 'FD');

        const { dataUrl, width, height } = entry.imgData;
        const ratio = Math.min((cellW - 2) / width, (imgH - 1) / height);
        const drawW = width * ratio;
        const drawH = height * ratio;
        pdf.addImage(
          dataUrl,
          'PNG',
          cx + (cellW - drawW) / 2,
          cy + 0.8 + (imgH - drawH) / 2,
          drawW,
          drawH
        );

        pdf.setFont('helvetica', 'bold');
        pdf.setFontSize(5);
        pdf.setTextColor(51, 65, 85);
        const rawLabel = String(entry.label || '').toUpperCase();
        const fittedLabel =
          rawLabel.length > 16 ? `${rawLabel.slice(0, 15)}…` : rawLabel;
        pdf.text(fittedLabel, cx + cellW / 2, cy + imgH + 3.2, {
          align: 'center',
          maxWidth: cellW - 1.5,
        });
      });

      leftCursorY += productRows * productRowH + 1;
    }

    // Customer Uploaded Images Grid if present
    if (validCustomerImages.length > 0) {
      pdf.setDrawColor(226, 232, 240);
      pdf.setLineWidth(0.25);
      pdf.line(margin + 3, leftCursorY, midX - 3, leftCursorY);
      leftCursorY += 3.5;
      pdf.setFont('helvetica', 'bold');
      pdf.setFontSize(6.2);
      pdf.setTextColor(...navyBlue);
      pdf.text('CUSTOMER UPLOADED PART IMAGES:', margin + 3, leftCursorY);
      leftCursorY += 1.8;

      const custGap = 2;
      const thumbSize = 13.5;
      validCustomerImages.forEach((entry, idx) => {
        const col = idx % custCols;
        const row = Math.floor(idx / custCols);
        const cx = margin + 3 + col * (thumbSize + custGap);
        const cy = leftCursorY + row * custRowH;
        pdf.setDrawColor(203, 213, 225);
        pdf.setLineWidth(0.2);
        pdf.roundedRect(cx, cy, thumbSize, thumbSize, 1, 1, 'D');
        const { dataUrl, width, height } = entry.imgData;
        const ratio = Math.min((thumbSize - 1) / width, (thumbSize - 1) / height);
        const drawW = width * ratio;
        const drawH = height * ratio;
        pdf.addImage(
          dataUrl,
          'PNG',
          cx + (thumbSize - drawW) / 2,
          cy + (thumbSize - drawH) / 2,
          drawW,
          drawH
        );
      });
    }

    const paymentY = bottomY + bottomH - 15.8;
    pdf.setFont('helvetica', 'bold');
    pdf.setFontSize(6.5);
    pdf.setTextColor(100, 116, 139);
    pdf.text('PAYMENT:', margin + 3, paymentY + 3);
    pdf.setFillColor(219, 234, 254);
    pdf.roundedRect(margin + 17, paymentY, 38, 4.2, 1, 1, 'F');
    pdf.setTextColor(30, 58, 138);
    pdf.text('Bank RTGS / NEFT / UPI', margin + 18.5, paymentY + 3);

    // Dark Delhivery Box matching Soft Copy
    const delhiveryY = bottomY + bottomH - 10.2;
    pdf.setFillColor(15, 23, 42);
    pdf.roundedRect(margin + 3, delhiveryY, leftBoxW, 8.8, 1.5, 1.5, 'F');
    pdf.setFont('helvetica', 'bold');
    pdf.setFontSize(7.5);
    pdf.setTextColor(251, 191, 36);
    pdf.text('DELHIVERY', margin + 6, delhiveryY + 4);
    pdf.setFont('helvetica', 'normal');
    pdf.setFontSize(6);
    pdf.setTextColor(203, 213, 225);
    pdf.text('Express Pan-India Logistics', margin + 6, delhiveryY + 7.4);

    // Right: Signatory & Bank Details
    const bankRows = [
      ['Bank Name:', 'Federal bank'],
      ['Name:', 'Balumuni And Associates'],
      ['A/C No.:', '25570200001934'],
      ['IFS Code:', 'FDRL0002557'],
      ['Branch:', 'Srivilliputhur'],
    ];
    const bankHeaderH = 6;
    const bankRowH = 6.4;
    const sigBoxH = bottomH - bankHeaderH - bankRows.length * bankRowH;
    pdf.setDrawColor(...borderColor);
    pdf.setLineWidth(0.35);
    pdf.line(midX, bottomY + sigBoxH, margin + docWidth, bottomY + sigBoxH);
    pdf.setFont('helvetica', 'bold');
    pdf.setFontSize(8);
    pdf.setTextColor(...navyBlue);
    pdf.text('FOR BALUMUNI & ASSOCIATES', midX + docWidth / 4, bottomY + 5.5, { align: 'center' });
    pdf.setFontSize(7);
    pdf.setTextColor(51, 65, 85);
    pdf.text('(Authorised Signatory)', midX + docWidth / 4, bottomY + sigBoxH - 3, { align: 'center' });

    // Bank Account Details Table
    pdf.setFillColor(226, 232, 240);
    pdf.rect(midX, bottomY + sigBoxH, docWidth / 2, bankHeaderH, 'FD');
    pdf.setFont('helvetica', 'bold');
    pdf.setFontSize(7.2);
    pdf.setTextColor(...navyBlue);
    pdf.text('Bank Account Details', midX + 2.5, bottomY + sigBoxH + 4.1);

    bankRows.forEach(([label, val], idx) => {
      const ry = bottomY + sigBoxH + bankHeaderH + idx * bankRowH;
      pdf.setFillColor(248, 250, 252);
      pdf.rect(midX, ry, docWidth / 2, bankRowH, 'FD');
      pdf.setFont('helvetica', 'bold');
      pdf.setFontSize(7);
      pdf.setTextColor(51, 65, 85);
      pdf.text(label, midX + 2.5, ry + 4.3);
      pdf.setFont(idx === 2 || idx === 3 ? 'courier' : 'helvetica', 'bold');
      pdf.setTextColor(15, 23, 42);
      pdf.text(val, midX + 36, ry + 4.3);
    });

    // 8. Computer Generated Notice
    const noticeY = bottomY + bottomH;
    pdf.setFillColor(255, 255, 255);
    pdf.rect(margin, noticeY, docWidth, noticeH, 'D');
    pdf.setFont('helvetica', 'normal');
    pdf.setFontSize(6.8);
    pdf.setTextColor(71, 85, 105);
    pdf.text(`*This is Computer Generated ${titleText}`, pageWidth / 2, noticeY + 3.8, { align: 'center' });

    // 9. Tamil Tagline Banner — Final row at the bottom (nothing shown below this)
    const tamilY = noticeY + noticeH;
    pdf.setFillColor(255, 251, 235);
    pdf.rect(margin, tamilY, docWidth, tamilH, 'FD');
    const tamilImg = renderTextImage({
      text: 'உங்கள் நம்பிக்கையில் எங்கள் பயணம்!',
      font: '900 36px "Inter", "Nirmala UI", "Latha", sans-serif',
      color: '#7D0038',
      widthPx: 1200,
      heightPx: 72,
      align: 'center',
    });
    if (tamilImg) {
      const tw = 96;
      const th = tw * (tamilImg.height / tamilImg.width);
      pdf.addImage(tamilImg.dataUrl, 'PNG', pageWidth / 2 - tw / 2, tamilY + (tamilH - th) / 2, tw, th);
    }

    pdf.save(`${titleText}_${formattedEnquiryNo.replace(/\//g, '-')}.pdf`);
  };

  return (
    <div className="space-y-0">
      {/* Top Action Toolbar — Flush sticky header with solid background so scrolled text never peeks behind */}
      <div className="sticky top-0 z-20 flex flex-wrap justify-between items-center bg-slate-100 px-4 py-3 border-b border-slate-300 shadow-sm print:hidden gap-3">
        <div className="flex items-center gap-2">
          <span className="w-2.5 h-2.5 rounded-full bg-emerald-500 animate-pulse" />
          <span className="text-xs font-black text-navy uppercase tracking-wider">
            Official Balumuni &amp; Associates {titleText} Format
          </span>
          <span className="text-[11px] font-mono font-bold bg-white px-2 py-0.5 rounded border border-slate-300 text-primary">
            Enq No.: {formattedEnquiryNo}
          </span>
          {isInvoiceMode && invoiceNumber && (
            <span className="text-[11px] font-mono font-bold bg-emerald-50 px-2 py-0.5 rounded border border-emerald-300 text-emerald-900">
              #{invoiceNumber}
            </span>
          )}
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {/* Admin Edit Details Trigger */}
          {!isCustomerView && onEdit && (
            <button
              type="button"
              onClick={onEdit}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-slate-800 text-white font-black text-xs hover:bg-slate-700 transition-smooth shadow-xs cursor-pointer"
              title={`Edit ${titleText} Details`}
            >
              <Pencil className="w-3.5 h-3.5" />
              <span>Edit {titleText}</span>
            </button>
          )}

          {/* Admin Invoice Generation Trigger (Req 10) */}
          {!isCustomerView && !isInvoiceMode && onGenerateInvoice && (
            <button
              type="button"
              onClick={onGenerateInvoice}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-emerald-700 text-white font-black text-xs hover:bg-emerald-800 transition-smooth shadow-xs cursor-pointer"
              title="Generate Official Invoice from this Quotation"
            >
              <FileText className="w-3.5 h-3.5" />
              <span>Generate Invoice</span>
            </button>
          )}

          {/* Admin Email Trigger (Req 11) */}
          {!isCustomerView && onSendEmail && (
            <button
              type="button"
              onClick={onSendEmail}
              className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl bg-blue-700 text-white font-bold text-xs hover:bg-blue-800 transition-smooth shadow-xs cursor-pointer"
              title="Send to Customer via Email"
            >
              <Send className="w-3.5 h-3.5" />
              <span>Send Email</span>
            </button>
          )}

          {/* Print Button */}
          <button
            type="button"
            onClick={handlePrint}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-navy text-accent font-bold text-xs hover:bg-primary hover:text-white transition-smooth shadow-xs cursor-pointer"
          >
            <Printer className="w-3.5 h-3.5" />
            <span>Print {titleText}</span>
          </button>

          {/* Download PDF Button */}
          <button
            type="button"
            onClick={handleDownloadPdf}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-amber-500 hover:bg-amber-400 text-slate-950 font-black text-xs transition-smooth shadow-xs cursor-pointer"
          >
            <Download className="w-3.5 h-3.5" />
            <span>Download PDF</span>
          </button>

          {onClose && (
            <button
              type="button"
              onClick={onClose}
              className="px-3 py-2 rounded-xl bg-white border border-slate-300 text-xs font-bold text-slate-700 hover:bg-slate-50 transition-smooth cursor-pointer"
            >
              Close
            </button>
          )}
        </div>
      </div>

      {/* Main Printable Document Layout matching Soft Copy & Print 1:1 */}
      <div
        ref={invoicePrintRef}
        className="balumuni-printable-doc bg-white border-2 border-slate-900 text-slate-950 font-sans p-4 sm:p-5 print:p-3 rounded-none shadow-xl max-w-4xl mx-auto print:shadow-none print:max-w-none select-text"
      >
        
        {/* Top Header Grid */}
        <div className="grid grid-cols-12 border-2 border-slate-900">
          {/* Company Logo Box matching Navigation Bar Logo */}
          <div className="col-span-4 p-3 print:p-2 flex flex-col justify-center items-center border-r-2 border-slate-900 bg-white">
            <img
              src={navbarLogoSrc}
              alt={settings?.siteName || 'Balumuni and Associates Logo'}
              className="h-14 sm:h-16 print:h-14 w-auto object-contain mx-auto"
              onError={(e) => {
                e.target.onerror = null;
                e.target.src = bmLogoAsset;
              }}
            />
          </div>

          {/* Company Details Right Header */}
          <div className="col-span-8 flex flex-col justify-between">
            <div className="p-2 sm:p-3 print:p-2 text-center space-y-1">
              <h1 className="font-sans text-lg sm:text-[22px] print:text-[20px] font-black text-[#0F3D68] tracking-wide uppercase leading-tight">
                BALUMUNI AND ASSOCIATES
              </h1>
              <p className="text-[10px] sm:text-xs print:text-[10.5px] font-bold text-slate-800 leading-tight max-w-lg mx-auto">
                45B/16 Noorullah Mall, Oothumalai Paradesimadam Street, Srivilliputtur, Virudhunagar Dist, Tamilnadu – 626125
              </p>
            </div>

            {/* GSTIN and Mail Bar (5:7 split so neither GSTIN nor Mail ever collides) */}
            <div className="border-t-2 border-slate-900 grid grid-cols-12 text-[10px] sm:text-[11px] print:text-[10px] font-bold bg-white">
              <div className="col-span-5 p-1.5 pl-2.5 border-r-2 border-slate-900 whitespace-nowrap">
                GSTIN: <span className="font-mono font-bold">33HONPK5547G2ZK</span>
              </div>
              <div className="col-span-7 p-1.5 pl-2.5 text-blue-900 break-words">
                Mail : <span className="underline">balumuniandassociates@gmail.com</span>
              </div>
            </div>
          </div>
        </div>

        {/* Maroon Title Bar with Inset White Box (QUOTATION / INVOICE) */}
        <div className="bg-[#7D0038] py-1 border-x-2 border-b-2 border-slate-900 flex justify-center items-center">
          <div className="bg-white px-8 py-0.5 border border-slate-900 shadow-xs">
            <h2 className="text-base sm:text-lg print:text-base font-black text-[#0F3D68] tracking-widest uppercase">
              {titleText}
            </h2>
          </div>
        </div>

        {/* Details Section: Three Column Layout (Billing Address | To | Invoice/Date/Enq/Delivery) */}
        <div className="grid grid-cols-12 border-x-2 border-b-2 border-slate-900 text-xs">
          {/* Column 1: Billing Address */}
          <div className="col-span-4 p-3 print:p-2.5 border-r-2 border-slate-900 space-y-1">
            <p className="font-black text-xs text-[#0F3D68] uppercase tracking-wider">Billing Address:</p>
            <p className="font-extrabold text-sm text-slate-950 uppercase">{billingName}</p>
            <p className="text-[11px] text-slate-700 leading-snug uppercase">{billingAddress}</p>
            {billingPhone && <p className="text-[11px] text-slate-800">Phone: {billingPhone}</p>}
            {billingGstin && (
              <p className="text-[11px] text-slate-800">
                GSTIN: <strong className="font-mono">{billingGstin}</strong>
              </p>
            )}
          </div>

          {/* Column 2: To */}
          <div className="col-span-4 p-3 print:p-2.5 border-r-2 border-slate-900 space-y-1">
            <p className="font-black text-xs text-[#0F3D68] uppercase tracking-wider">To:</p>
            <p className="font-extrabold text-sm text-slate-950 uppercase">{customerName}</p>
            <p className="text-[11px] text-slate-700 leading-snug uppercase">{customerAddress}</p>
            {customerPhone && <p className="text-[11px] text-slate-800">Phone: {customerPhone}</p>}
            {!isInvoiceMode && customerEmail && (
              <p className="text-[11px] text-slate-600 break-all">
                Email:{' '}
                <a href={`mailto:${customerEmail}`} className="text-primary hover:underline font-medium">
                  {customerEmail}
                </a>
              </p>
            )}
            {customerGstin && (
              <p className="text-[11px] text-slate-800">
                GSTIN: <strong className="font-mono">{customerGstin}</strong>
              </p>
            )}
          </div>

          {/* Column 3: Right Side Meta Details */}
          <div className="col-span-4 divide-y divide-slate-900 text-[11px] flex flex-col justify-between">
            <div className="p-2 print:p-1.5 flex-1 flex items-center gap-1.5">
              <span className="font-bold whitespace-nowrap">Invoice No.:</span>
              <span className="font-mono font-bold text-navy break-all">
                {isInvoiceMode ? (invoiceNumber || 'INV-001') : (invoiceNumber || '—')}
              </span>
            </div>
            <div className="p-2 print:p-1.5 flex-1 flex items-center gap-1.5">
              <span className="font-bold whitespace-nowrap">Date:</span>
              <span className="font-semibold text-slate-900">{dateFormatted}</span>
            </div>
            <div className="p-2 print:p-1.5 flex-1 flex items-center gap-1.5">
              <span className="font-bold whitespace-nowrap">Enq No.:</span>
              <span className="font-bold text-[#7D0038]">{formattedEnquiryNo}</span>
            </div>
            <div className="p-2 print:p-1.5 flex-1 flex items-center gap-1.5">
              <span className="font-bold whitespace-nowrap">Delivery:</span>
              <span className="uppercase font-medium text-slate-900">{deliveryTerms}</span>
            </div>
            {!isInvoiceMode && (
              <div className="p-2 print:p-1.5 flex-1 flex items-center gap-1.5">
                <span className="font-bold whitespace-nowrap">Payment Term:</span>
                <span className="uppercase font-medium text-slate-900">{paymentTerms}</span>
              </div>
            )}
          </div>
        </div>

        {/* Itemized Table matching Reference Image 3: SI No, Description, HSN, MRP, DISC%, RATE, QTY, AMOUNT */}
        <div className="border-x-2 border-b-2 border-slate-900 overflow-x-auto print:overflow-visible">
          <table className="w-full text-left text-xs border-collapse">
            <thead>
              <tr className="bg-[#7D0038] text-white font-black text-center border-b-2 border-slate-900">
                <th className="py-2 px-2 border-r border-white/40 w-12">SI No</th>
                <th className="py-2 px-3 border-r border-white/40 text-left">Description</th>
                <th className="py-2 px-2 border-r border-white/40 w-16">HSN</th>
                <th className="py-2 px-3 border-r border-white/40 text-right w-20">MRP</th>
                <th className="py-2 px-2 border-r border-white/40 w-16">DISC%</th>
                <th className="py-2 px-3 border-r border-white/40 text-right w-20">RATE</th>
                <th className="py-2 px-2 border-r border-white/40 w-12">QTY</th>
                <th className="py-2 px-3 text-right w-24">AMOUNT</th>
              </tr>
            </thead>
            <tbody className="divide-y border-slate-900 font-medium text-slate-900">
              {items.map((item, idx) => (
                <tr key={idx} className="border-b border-slate-900">
                  <td className="py-2 px-2 text-center border-r border-slate-900 font-bold">{idx + 1}</td>
                  <td className="py-2 px-3 border-r border-slate-900 font-bold text-darkText uppercase">
                    {item.description}
                  </td>
                  <td className="py-2 px-2 text-center border-r border-slate-900 font-mono text-[11px]">{item.hsn || '8482'}</td>
                  <td className="py-2 px-3 text-right border-r border-slate-900 font-mono">
                    {item.mrp ? item.mrp : '—'}
                  </td>
                  <td className="py-2 px-2 text-center border-r border-slate-900 font-bold text-amber-800">
                    {item.discountPercentage}%
                  </td>
                  <td className="py-2 px-3 text-right border-r border-slate-900 font-mono font-bold">
                    {item.rate}
                  </td>
                  <td className="py-2 px-2 text-center border-r border-slate-900 font-bold">{item.quantity}</td>
                  <td className="py-2 px-3 text-right font-mono font-black text-slate-950">
                    {item.amount}
                  </td>
                </tr>
              ))}

              {/* Delivery Charge Row if applicable */}
              {deliveryCharge > 0 && (
                <tr className="border-b border-slate-900">
                  <td className="py-2 px-2 text-center border-r border-slate-900 font-bold">&nbsp;</td>
                  <td className="py-2 px-3 border-r border-slate-900 font-bold uppercase text-slate-800">
                    DELEVERY CHARGE
                  </td>
                  <td className="border-r border-slate-900">&nbsp;</td>
                  <td className="border-r border-slate-900">&nbsp;</td>
                  <td className="border-r border-slate-900">&nbsp;</td>
                  <td className="border-r border-slate-900">&nbsp;</td>
                  <td className="py-2 px-2 text-center border-r border-slate-900 font-bold">1</td>
                  <td className="py-2 px-3 text-right font-mono font-bold text-slate-950">
                    {deliveryCharge}
                  </td>
                </tr>
              )}

              {/* Filler Rows to maintain exact ledger height matching Image 3 */}
              {[...Array(Math.max(1, 4 - items.length))].map((_, i) => (
                <tr key={`filler-${i}`} className="border-b border-slate-900 h-8">
                  <td className="border-r border-slate-900">&nbsp;</td>
                  <td className="border-r border-slate-900">&nbsp;</td>
                  <td className="border-r border-slate-900">&nbsp;</td>
                  <td className="border-r border-slate-900">&nbsp;</td>
                  <td className="border-r border-slate-900">&nbsp;</td>
                  <td className="border-r border-slate-900">&nbsp;</td>
                  <td className="border-r border-slate-900">&nbsp;</td>
                  <td>&nbsp;</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>

        {/* Totals Section */}
        <div className="grid grid-cols-12 border-x-2 border-b-2 border-slate-900 text-xs">
          {/* Left Tax Summary */}
          <div className="col-span-7 border-r-2 border-slate-900 p-2 flex flex-col justify-end">
            <div className="grid grid-cols-3 border-t border-slate-900 pt-1 text-[11px] whitespace-nowrap">
              <div className="font-bold">TAXABLE VALUE</div>
              <div className="font-bold text-center">IGST RATE</div>
              <div className="font-bold text-right">IGST AMOUNT</div>
            </div>
            <div className="grid grid-cols-3 text-xs font-mono font-bold pt-1 whitespace-nowrap">
              <div>{itemsAndDeliveryTotal}</div>
              <div className="text-center">{taxRate}%</div>
              <div className="text-right">{taxAmount}</div>
            </div>
          </div>

          {/* Right Subtotal & Maroon Grand Total Box */}
          <div className="col-span-5 flex flex-col justify-between">
            <div className="p-2 flex justify-between items-center font-bold border-b border-slate-900">
              <span className="uppercase tracking-wider">TOTAL</span>
              <span className="font-mono text-sm">{itemsAndDeliveryTotal}</span>
            </div>

            {/* Grand Total Box (Deep Maroon Background, White Text) */}
            <div className="bg-[#7D0038] text-white p-3 flex items-center justify-between">
              <span className="text-xs font-black tracking-widest uppercase">GRAND TOTAL</span>
              <span className="text-2xl font-black font-mono tracking-tight text-white">
                {grandTotal}
              </span>
            </div>
          </div>
        </div>

        {/* AMOUNT IN WORDS */}
        <div className="grid grid-cols-12 border-x-2 border-b-2 border-slate-900 text-xs">
          <div className="col-span-3 bg-[#7D0038] text-white p-2 font-black text-center flex items-center justify-center border-r-2 border-slate-900 text-[11px]">
            AMOUNT IN WORDS
          </div>
          <div className="col-span-9 p-2 font-black text-slate-900 flex items-center bg-slate-50 text-xs uppercase font-mono">
            {numberToWords(grandTotal)}
          </div>
        </div>

        {/* Declaration, Delhivery Fleet & Bank Details */}
        <div className="grid grid-cols-12 border-x-2 border-b-2 border-slate-900 text-xs">
          {/* Left Declaration, Embedded Official Banner Image & Fleet */}
          <div className="col-span-6 p-3 print:p-2 border-r-2 border-slate-900 flex flex-col justify-between space-y-2">
            <div>
              <p className="font-bold text-slate-950 underline text-[11px]">Declaration:</p>
              <p className="text-[10px] text-slate-600 mt-1 leading-snug">
                We declare that this {titleText.toLowerCase()} shows the actual price of the goods described and that all particulars are true and correct.
              </p>
            </div>

            {/* Official Partners & Delhivery Fleet Image placed in the space below Declaration */}
            <div className="my-1 flex items-center justify-center bg-white rounded border border-slate-200 p-1">
              <img
                src="/invoice-footer-banner.png"
                alt="Balumuni Official Services & Delhivery Fleet"
                className="w-full max-h-28 print:max-h-24 object-contain mx-auto"
              />
            </div>

            {/* Product Images Gallery (Matched by Brand & Product) */}
            {productImageEntries.length > 0 && (
              <div className="pt-2 border-t border-slate-200">
                <span className="text-[10px] font-bold text-navy uppercase block mb-1">
                  Product Images:
                </span>
                <div className="grid grid-cols-4 gap-1.5">
                  {productImageEntries.map((entry, i) => (
                    <div
                      key={i}
                      className="rounded-lg border border-slate-300 bg-white p-1 flex flex-col items-center text-center overflow-hidden"
                    >
                      <div className="w-full h-12 flex items-center justify-center overflow-hidden">
                        <img
                          src={normalizeImageSrc(entry.imageUrl)}
                          alt={entry.label}
                          className="w-full h-full object-contain"
                        />
                      </div>
                      <span className="text-[8px] font-bold text-slate-700 uppercase leading-tight truncate w-full mt-0.5">
                        {entry.label}
                      </span>
                    </div>
                  ))}
                </div>
              </div>
            )}

            {/* Customer Uploaded Images Gallery if present (Req 5 & 8) */}
            {customerImages.length > 0 && (
              <div className="pt-2 border-t border-slate-200">
                <span className="text-[10px] font-bold text-navy uppercase block mb-1">
                  Customer Uploaded Part Images:
                </span>
                <div className="flex items-center gap-2 overflow-x-auto py-1">
                  {customerImages.map((img, i) => {
                    const custUrl = getAssetUrl(typeof img === 'string' ? img : img?.url) || '';
                    return (
                      <a
                        key={i}
                        href={custUrl}
                        target="_blank"
                        rel="noreferrer"
                        className="w-14 h-14 rounded-lg border border-slate-300 overflow-hidden shrink-0 group relative bg-slate-100"
                      >
                        <img src={custUrl} alt="Part" className="w-full h-full object-cover group-hover:scale-105 transition-transform" />
                      </a>
                    );
                  })}
                </div>
              </div>
            )}

            {/* Logistics & Payment Fleet Banner matching Image 3 */}
            <div className="space-y-1.5 pt-2 border-t border-slate-200">
              <div className="flex items-center gap-2">
                <span className="text-[10px] font-bold text-slate-500 uppercase">Payment:</span>
                <span className="px-1.5 py-0.5 rounded bg-blue-100 text-blue-900 text-[9px] font-black">Bank RTGS / NEFT / UPI</span>
              </div>
              <div className="bg-gradient-to-r from-slate-900 via-slate-800 to-slate-900 text-white rounded-lg p-2 flex items-center justify-between shadow-2xs">
                <div className="flex items-center gap-2">
                  <span className="text-base">🚚</span>
                  <div>
                    <span className="font-black text-amber-400 tracking-wider text-xs block">DELHIVERY</span>
                    <span className="text-[9px] text-slate-300 block">Express Pan-India Logistics</span>
                  </div>
                </div>
                <div className="flex items-center gap-2 text-sm opacity-80">
                  <span>✈️</span>
                  <span>🚆</span>
                  <span>🚛</span>
                </div>
              </div>
            </div>
          </div>

          {/* Right Signatory & Bank Details */}
          <div className="col-span-6 flex flex-col justify-between">
            {/* For Balumuni & Associates Signatory Box */}
            <div className="p-3 print:p-2 text-center border-b-2 border-slate-900 space-y-4 print:space-y-3">
              <p className="font-black text-xs text-navy uppercase">
                For Balumuni &amp; Associates
              </p>
              <div className="h-6 print:h-4" />
              <p className="font-bold text-[11px] text-slate-700">
                (Authorised Signatory)
              </p>
            </div>

            {/* Bank Account Details Table matching Image 3 */}
            <div className="divide-y border-slate-900 text-[11px] bg-slate-50">
              <div className="p-1.5 font-bold text-navy bg-slate-200">
                Bank Account Details
              </div>
              <div className="grid grid-cols-12 p-1 pl-2">
                <span className="col-span-5 font-bold text-slate-700">Bank Name:</span>
                <span className="col-span-7 font-extrabold text-slate-950">Federal bank</span>
              </div>
              <div className="grid grid-cols-12 p-1 pl-2">
                <span className="col-span-5 font-bold text-slate-700">Name:</span>
                <span className="col-span-7 font-extrabold text-slate-950">Balumuni And Associates</span>
              </div>
              <div className="grid grid-cols-12 p-1 pl-2">
                <span className="col-span-5 font-bold text-slate-700">A/C No.:</span>
                <span className="col-span-7 font-mono font-black text-slate-950">25570200001934</span>
              </div>
              <div className="grid grid-cols-12 p-1 pl-2">
                <span className="col-span-5 font-bold text-slate-700">IFS Code:</span>
                <span className="col-span-7 font-mono font-bold text-slate-950">FDRL0002557</span>
              </div>
              <div className="grid grid-cols-12 p-1 pl-2">
                <span className="col-span-5 font-bold text-slate-700">Branch:</span>
                <span className="col-span-7 font-extrabold text-slate-950">Srivilliputhur</span>
              </div>
            </div>
          </div>
        </div>

        {/* Computer Generated Notice */}
        <div className="py-1 text-center text-[10px] text-slate-600 font-semibold border-x-2 border-slate-900 bg-white">
          *This is Computer Generated {titleText}
        </div>

        {/* Tamil Tagline at the Very Bottom (Nothing rendered below this) */}
        <div className="border-x-2 border-b-2 border-slate-900 bg-gradient-to-r from-amber-50 via-white to-amber-50 py-2 print:py-1.5 px-4 text-center">
          <p className="text-base sm:text-lg print:text-base font-black text-[#7D0038] tracking-wide font-sans">
            உங்கள் நம்பிக்கையில் எங்கள் பயணம்!
          </p>
        </div>

      </div>
    </div>
  );
};
