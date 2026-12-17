import PDFDocument from 'pdfkit';

const safeText = (value) => String(value ?? '').replace(/[^\x20-\x7E]/g, ' ').trim();
const toAmount = (value) => {
  const amount = Number(value);
  return Number.isFinite(amount) ? amount : 0;
};

export const generateQuotationPdf = (quotation) =>
  new Promise((resolve, reject) => {
    const pdf = new PDFDocument({ size: 'A4', margin: 40 });
    const chunks = [];
    pdf.on('data', (chunk) => chunks.push(chunk));
    pdf.on('error', reject);
    pdf.on('end', () => resolve(Buffer.concat(chunks)));

    const quotationNumber = safeText(quotation.quotationNumber || quotation._id || 'N/A');
    const products = Array.isArray(quotation.items) ? quotation.items : [];
    const items = products.length
      ? products.map((item) => {
          const quantity = toAmount(item.quantity) || 1;
          const rate = toAmount(item.rate ?? item.mrp);
          return {
            description: safeText(item.description || item.name || item.partNumber || 'Industrial part'),
            hsn: safeText(item.hsn || '8482'),
            quantity,
            rate,
            amount: toAmount(item.amount) || rate * quantity,
          };
        })
      : [{
          description: safeText(quotation.partNumber || quotation.subject || 'Industrial part'),
          hsn: '8482',
          quantity: toAmount(quotation.quantity) || 1,
          rate: toAmount(quotation.approvedPrice || quotation.targetPrice),
          amount: toAmount(quotation.subtotal || quotation.approvedPrice || quotation.targetPrice),
        }];

    pdf.fillColor('#0f3d68')
      .font('Helvetica-Bold')
      .fontSize(18)
      .text('BALUMUNI AND ASSOCIATES', { align: 'center' });
    pdf.fillColor('#334155')
      .font('Helvetica')
      .fontSize(8)
      .text('45B/16 Noorullah Mall, Srivilliputtur, Tamil Nadu - 626125', { align: 'center' })
      .text('Phone: +91 74184 23238  |  balumuniandassociates@gmail.com', { align: 'center' });
    pdf.moveDown(0.8);
    pdf.fillColor('#7d0038')
      .font('Helvetica-Bold')
      .fontSize(16)
      .text('QUOTATION', { align: 'center' });
    pdf.moveDown(0.8);

    const date = quotation.quotationDate || quotation.createdAt || new Date();
    const customerDetails = [
      `Quotation No.: ${quotationNumber}`,
      `Date: ${new Date(date).toLocaleDateString('en-IN')}`,
      `Customer: ${safeText(quotation.companyName || quotation.name || 'Customer')}`,
      `Email: ${safeText(quotation.email)}`,
      `Phone: ${safeText(quotation.phone || 'N/A')}`,
      `Delivery: ${safeText(quotation.deliveryLocation || quotation.deliveryTerms || 'N/A')}`,
    ];
    pdf.fillColor('#0f172a').font('Helvetica').fontSize(9);
    customerDetails.forEach((detail) => pdf.text(detail));
    pdf.moveDown(1);

    const columns = [
      { title: 'No.', width: 28, align: 'center' },
      { title: 'Product / Description', width: 220, align: 'left' },
      { title: 'HSN', width: 48, align: 'center' },
      { title: 'Qty', width: 42, align: 'right' },
      { title: 'Rate (Rs.)', width: 75, align: 'right' },
      { title: 'Amount (Rs.)', width: 102, align: 'right' },
    ];
    const tableX = pdf.page.margins.left;
    const tableWidth = columns.reduce((total, column) => total + column.width, 0);

    const drawTableHeader = () => {
      const y = pdf.y;
      pdf.save().fillColor('#e2e8f0').rect(tableX, y, tableWidth, 24).fill().restore();
      pdf.font('Helvetica-Bold').fontSize(8).fillColor('#0f172a');
      let x = tableX;
      columns.forEach((column) => {
        pdf.text(column.title, x + 4, y + 8, {
          width: column.width - 8,
          align: column.align,
          lineBreak: false,
        });
        x += column.width;
      });
      pdf.moveTo(tableX, y + 24).lineTo(tableX + tableWidth, y + 24).strokeColor('#94a3b8').stroke();
      pdf.y = y + 24;
    };

    drawTableHeader();
    items.forEach((item, index) => {
      pdf.font('Helvetica').fontSize(8);
      const descriptionHeight = pdf.heightOfString(item.description, {
        width: columns[1].width - 10,
        lineGap: 1,
      });
      const rowHeight = Math.max(24, descriptionHeight + 12);
      const bottom = pdf.page.height - pdf.page.margins.bottom;
      if (pdf.y + rowHeight > bottom) {
        pdf.addPage();
        drawTableHeader();
      }

      const y = pdf.y;
      pdf.moveTo(tableX, y + rowHeight)
        .lineTo(tableX + tableWidth, y + rowHeight)
        .strokeColor('#cbd5e1')
        .stroke();
      const values = [
        String(index + 1),
        item.description,
        item.hsn,
        String(item.quantity),
        item.rate.toFixed(2),
        item.amount.toFixed(2),
      ];
      let x = tableX;
      values.forEach((value, valueIndex) => {
        const column = columns[valueIndex];
        pdf.fillColor('#0f172a')
          .font('Helvetica')
          .fontSize(8)
          .text(value, x + 4, y + 6, {
            width: column.width - 8,
            align: column.align,
            lineGap: 1,
          });
        x += column.width;
      });
      pdf.y = y + rowHeight;
    });

    const subtotal = toAmount(quotation.subtotal) || items.reduce((sum, item) => sum + item.amount, 0);
    const deliveryCharge = toAmount(quotation.deliveryCharge);
    const taxRate = toAmount(quotation.taxRate) || 18;
    const taxableAmount = subtotal + deliveryCharge;
    const taxAmount = toAmount(quotation.taxAmount) || Math.round(taxableAmount * taxRate) / 100;
    const totalAmount = toAmount(quotation.totalAmount) || taxableAmount + taxAmount;
    const summaryHeight = deliveryCharge ? 108 : 84;
    if (pdf.y + summaryHeight > pdf.page.height - pdf.page.margins.bottom) {
      pdf.addPage();
    }

    pdf.moveDown(0.6);
    const summaryX = tableX + tableWidth - 210;
    const summaryWidth = 210;
    const summaryRows = [
      ['Subtotal', subtotal],
      ...(deliveryCharge ? [['Delivery', deliveryCharge]] : []),
      [`GST (${taxRate}%)`, taxAmount],
      ['Grand Total', totalAmount],
    ];
    summaryRows.forEach(([label, amount], index) => {
      if (index === summaryRows.length - 1) {
        pdf.save().fillColor('#7d0038').rect(summaryX, pdf.y, summaryWidth, 24).fill().restore();
        pdf.fillColor('#ffffff').font('Helvetica-Bold').fontSize(10);
      } else {
        pdf.fillColor('#0f172a').font('Helvetica').fontSize(9);
      }
      const y = pdf.y + 6;
      pdf.text(label, summaryX + 8, y, { width: 115 });
      pdf.text(`Rs. ${toAmount(amount).toFixed(2)}`, summaryX + 123, y, {
        width: 79,
        align: 'right',
      });
      pdf.y += 24;
    });

    pdf.moveDown(0.8)
      .fillColor('#334155')
      .font('Helvetica')
      .fontSize(8)
      .text(`Payment terms: ${safeText(quotation.paymentTerms || '7 DAYS CREDIT')}`)
      .text(`Delivery terms: ${safeText(quotation.deliveryTerms || 'SELF TO SRIVIL')}`);

    pdf.end();
  });
