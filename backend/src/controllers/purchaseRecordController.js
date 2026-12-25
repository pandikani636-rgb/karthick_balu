import { PurchaseRecord } from '../models/PurchaseRecord.js';
import { ServiceCategory } from '../models/ServiceCategory.js';
import { sendEmail } from '../services/emailService.js';
import { roundInvoiceAmount } from '../utils/numberUtils.js';

const escapeRegex = (str) => String(str || '').replace(/[.*+?^${}()|[\]\\]/g, '\\$&');

const ensureCustomCategorySaved = async (categoryName) => {
  const cleaned = String(categoryName || '').trim();
  if (!cleaned) return '';
  const existing = await ServiceCategory.findOne({
    name: { $regex: `^${escapeRegex(cleaned)}$`, $options: 'i' },
  });
  if (existing) return existing.name;
  try {
    const created = await ServiceCategory.create({
      name: cleaned,
      description: `Added via Purchase Management`,
      isActive: true,
    });
    return created.name;
  } catch (err) {
    if (err.code === 11000) {
      const refetch = await ServiceCategory.findOne({
        name: { $regex: `^${escapeRegex(cleaned)}$`, $options: 'i' },
      });
      return refetch ? refetch.name : cleaned;
    }
    console.warn('[Custom Category Save Warning]', err.message);
    return cleaned;
  }
};

export const getPurchaseRecords = async (req, res, next) => {
  try {
    const { search, category, brand, paymentStatus, startDate, endDate, limit = 200 } = req.query;
    const query = {};

    if (category) {
      const catRegex = new RegExp(`^${escapeRegex(category)}$`, 'i');
      const looseRegex = new RegExp(escapeRegex(category), 'i');
      query.$and = query.$and || [];
      query.$and.push({
        $or: [
          { productCategory: catRegex },
          { productCategory: looseRegex },
          { brand: looseRegex },
          { productName: looseRegex },
          { supplierProducts: looseRegex },
        ],
      });
    }
    if (brand) query.brand = { $regex: escapeRegex(brand), $options: 'i' };
    if (req.query.supplier) {
      query.supplierName = { $regex: `^${escapeRegex(req.query.supplier)}$`, $options: 'i' };
    }
    if (paymentStatus) query.paymentStatus = paymentStatus;
    if (startDate || endDate) {
      query.purchaseDate = {};
      if (startDate) query.purchaseDate.$gte = new Date(startDate);
      if (endDate) {
        const end = new Date(endDate);
        end.setHours(23, 59, 59, 999);
        query.purchaseDate.$lte = end;
      }
    }
    if (search) {
      query.$or = [
        { productName: { $regex: search, $options: 'i' } },
        { companyName: { $regex: search, $options: 'i' } },
        { productCategory: { $regex: search, $options: 'i' } },
        { brand: { $regex: search, $options: 'i' } },
        { partNumber: { $regex: search, $options: 'i' } },
        { supplierName: { $regex: search, $options: 'i' } },
        { invoiceNumber: { $regex: search, $options: 'i' } },
      ];
    }

    const records = await PurchaseRecord.find(query)
      .sort({ purchaseDate: -1, createdAt: -1 })
      .limit(Number(limit) || 200);

    const totalSpend = roundInvoiceAmount(records.reduce((sum, r) => sum + (Number(r.totalPrice) || 0), 0));
    const totalGrossSpend = roundInvoiceAmount(
      records.reduce((sum, r) => sum + (Number(r.grossAmount) || Number(r.totalPrice) || 0), 0)
    );
    const totalDiscount = roundInvoiceAmount(
      records.reduce((sum, r) => sum + (Number(r.discountAmount) || 0), 0)
    );
    const totalQuantity = records.reduce((sum, r) => sum + (Number(r.quantity) || 0), 0);

    // Aggregate suppliers matching the current filtered records
    const supplierMap = new Map();
    for (const r of records) {
      const sName = String(r.supplierName || '').trim();
      if (!sName) continue;
      const key = sName.toLowerCase();
      if (!supplierMap.has(key)) {
        supplierMap.set(key, {
          supplierName: sName,
          companyName: r.companyName || '',
          supplierPhone: r.supplierPhone || '',
          supplierEmail: r.supplierEmail || '',
          supplierGstin: r.supplierGstin || '',
          orderCount: 0,
          totalSpend: 0,
          products: new Set(),
        });
      }
      const entry = supplierMap.get(key);
      entry.orderCount += 1;
      entry.totalSpend = roundInvoiceAmount(entry.totalSpend + (Number(r.totalPrice) || 0));
      if (r.productCategory) entry.products.add(r.productCategory);
      if (Array.isArray(r.supplierProducts)) {
        r.supplierProducts.forEach((p) => p && entry.products.add(p));
      }
    }
    const matchingSuppliers = Array.from(supplierMap.values()).map((s) => ({
      ...s,
      products: Array.from(s.products),
    }));

    res.json({
      success: true,
      data: records,
      matchingSuppliers,
      summary: {
        totalRecords: records.length,
        totalGrossSpend,
        totalDiscount,
        totalSpend,
        totalQuantity,
      },
    });
  } catch (error) {
    next(error);
  }
};

export const createPurchaseRecord = async (req, res, next) => {
  try {
    const {
      productName,
      companyName,
      productCategory,
      customCategory = '',
      brand = '',
      partNumber = '',
      quantity,
      unit = 'NOS',
      unitPrice,
      discountPercentage = 0,
      supplierName,
      supplierProducts = [],
      supplierPhone = '',
      supplierEmail = '',
      notificationEmail = '',
      supplierGstin = '',
      supplierAddress = '',
      purchaseDate,
      invoiceNumber = '',
      invoiceDate,
      paymentStatus = 'Paid',
      paymentMode = 'Bank Transfer / NEFT',
      notes = '',
    } = req.body;

    if (!companyName || !String(companyName).trim()) {
      return res.status(400).json({ success: false, message: 'Company Name is required.' });
    }
    if (!productName || !String(productName).trim()) {
      return res.status(400).json({ success: false, message: 'Product Name is required.' });
    }
    if (!productCategory || !String(productCategory).trim()) {
      return res.status(400).json({ success: false, message: 'Product Category is required.' });
    }
    if (!supplierName || !String(supplierName).trim()) {
      return res.status(400).json({ success: false, message: 'Supplier Name is required.' });
    }

    let finalCategory = String(productCategory).trim();
    if (/^others?$/i.test(finalCategory)) {
      const manualCat = String(customCategory || '').trim();
      if (!manualCat) {
        return res.status(400).json({ success: false, message: 'Please enter the new category name for Others.' });
      }
      finalCategory = await ensureCustomCategorySaved(manualCat);
    }

    const qty = Number(quantity);
    const price = Number(unitPrice);
    if (!Number.isFinite(qty) || qty <= 0) {
      return res.status(400).json({ success: false, message: 'Quantity must be greater than 0.' });
    }
    if (!Number.isFinite(price) || price < 0) {
      return res.status(400).json({ success: false, message: 'Unit Price must be 0 or greater.' });
    }

    const roundedUnitPrice = roundInvoiceAmount(price);
    const discPct = Math.max(0, Math.min(100, Number(discountPercentage) || 0));
    const grossAmount = roundInvoiceAmount(qty * price);
    const discountAmount = roundInvoiceAmount(grossAmount * (discPct / 100));
    const totalPrice = roundInvoiceAmount(Math.max(0, grossAmount - discountAmount));
    const cleanNotificationEmail = String(notificationEmail || supplierEmail || '').trim().toLowerCase();

    const normalizedSupplierProducts = Array.isArray(supplierProducts)
      ? [...new Set(supplierProducts.map((p) => String(p || '').trim()).filter((p) => p && !/^others?$/i.test(p)))]
      : [];
    if (finalCategory && !normalizedSupplierProducts.some((p) => p.toLowerCase() === finalCategory.toLowerCase())) {
      normalizedSupplierProducts.unshift(finalCategory);
    }

    const record = await PurchaseRecord.create({
      productName: String(productName).trim(),
      companyName: String(companyName).trim(),
      productCategory: finalCategory,
      brand: String(brand || '').trim(),
      partNumber: String(partNumber || '').trim(),
      quantity: qty,
      unit: String(unit || 'NOS').trim(),
      unitPrice: roundedUnitPrice,
      grossAmount,
      discountPercentage: discPct,
      discountAmount,
      totalPrice,
      supplierName: String(supplierName).trim(),
      supplierProducts: normalizedSupplierProducts,
      supplierPhone: String(supplierPhone || '').trim(),
      supplierEmail: String(supplierEmail || '').trim().toLowerCase(),
      notificationEmail: cleanNotificationEmail,
      supplierGstin: String(supplierGstin || '').trim().toUpperCase(),
      supplierAddress: String(supplierAddress || '').trim(),
      purchaseDate: purchaseDate ? new Date(purchaseDate) : new Date(),
      invoiceNumber: String(invoiceNumber || '').trim(),
      invoiceDate: invoiceDate ? new Date(invoiceDate) : null,
      paymentStatus: ['Paid', 'Pending', 'Partial'].includes(paymentStatus) ? paymentStatus : 'Paid',
      paymentMode: String(paymentMode || 'Bank Transfer / NEFT').trim(),
      notes: String(notes || '').trim(),
      createdBy: req.user?._id || null,
    });

    // Send email notification ONLY after successful database save
    let emailSent = false;
    if (cleanNotificationEmail && cleanNotificationEmail.includes('@')) {
      try {
        const emailResult = await sendEmail({
          to: cleanNotificationEmail,
          subject: `Purchase Entry Recorded: ${record.productName} (${record.companyName})`,
          html: `
            <div style="font-family: Arial, sans-serif; max-width: 620px; margin: 0 auto; border: 1px solid #CBD5E1; border-radius: 12px; overflow: hidden; color: #0F172A;">
              <div style="background: #0F172A; color: #FFFFFF; padding: 18px 22px;">
                <h2 style="margin: 0; font-size: 18px;">Purchase Entry Notification</h2>
                <p style="margin: 4px 0 0; font-size: 12px; color: #FCD34D;">Balumuni and Associates • Purchase Management</p>
              </div>
              <div style="padding: 20px;">
                <p style="font-size: 13px; margin-top: 0;">A new purchase entry has been successfully saved:</p>
                <table style="width: 100%; font-size: 12px; border-collapse: collapse; background: #F8FAFC; border: 1px solid #E2E8F0;">
                  <tr><td style="padding: 8px; border-bottom: 1px solid #E2E8F0; color: #64748B;">Company Name</td><td style="padding: 8px; border-bottom: 1px solid #E2E8F0; font-weight: bold;">${record.companyName}</td></tr>
                  <tr><td style="padding: 8px; border-bottom: 1px solid #E2E8F0; color: #64748B;">Product Name</td><td style="padding: 8px; border-bottom: 1px solid #E2E8F0; font-weight: bold;">${record.productName}</td></tr>
                  <tr><td style="padding: 8px; border-bottom: 1px solid #E2E8F0; color: #64748B;">Category</td><td style="padding: 8px; border-bottom: 1px solid #E2E8F0;">${record.productCategory}</td></tr>
                  <tr><td style="padding: 8px; border-bottom: 1px solid #E2E8F0; color: #64748B;">Brand / Part No.</td><td style="padding: 8px; border-bottom: 1px solid #E2E8F0;">${record.brand || '—'} ${record.partNumber ? `(${record.partNumber})` : ''}</td></tr>
                  <tr><td style="padding: 8px; border-bottom: 1px solid #E2E8F0; color: #64748B;">Quantity</td><td style="padding: 8px; border-bottom: 1px solid #E2E8F0; font-weight: bold;">${record.quantity} ${record.unit}</td></tr>
                  <tr><td style="padding: 8px; border-bottom: 1px solid #E2E8F0; color: #64748B;">Unit Price</td><td style="padding: 8px; border-bottom: 1px solid #E2E8F0;">₹${record.unitPrice.toLocaleString('en-IN')}</td></tr>
                  <tr><td style="padding: 8px; border-bottom: 1px solid #E2E8F0; color: #64748B;">Gross Amount</td><td style="padding: 8px; border-bottom: 1px solid #E2E8F0;">₹${record.grossAmount.toLocaleString('en-IN')}</td></tr>
                  <tr><td style="padding: 8px; border-bottom: 1px solid #E2E8F0; color: #64748B;">Discount (${record.discountPercentage}%)</td><td style="padding: 8px; border-bottom: 1px solid #E2E8F0; color: #B45309;">- ₹${record.discountAmount.toLocaleString('en-IN')}</td></tr>
                  <tr><td style="padding: 8px; border-bottom: 1px solid #E2E8F0; color: #64748B;">Final Total Price</td><td style="padding: 8px; border-bottom: 1px solid #E2E8F0; font-weight: bold; color: #047857;">₹${record.totalPrice.toLocaleString('en-IN')}</td></tr>
                  <tr><td style="padding: 8px; border-bottom: 1px solid #E2E8F0; color: #64748B;">Supplier</td><td style="padding: 8px; border-bottom: 1px solid #E2E8F0;">${record.supplierName}</td></tr>
                  <tr><td style="padding: 8px; border-bottom: 1px solid #E2E8F0; color: #64748B;">Invoice / Bill No.</td><td style="padding: 8px; border-bottom: 1px solid #E2E8F0;">${record.invoiceNumber || '—'}</td></tr>
                  <tr><td style="padding: 8px; color: #64748B;">Purchase Date</td><td style="padding: 8px;">${new Date(record.purchaseDate).toLocaleDateString('en-IN')}</td></tr>
                </table>
              </div>
            </div>
          `,
        });
        emailSent = Boolean(emailResult?.success);
      } catch (emailErr) {
        console.warn('[Purchase Email Error]', emailErr.message);
      }
    }

    res.status(201).json({
      success: true,
      emailSent,
      savedCategory: finalCategory,
      message: emailSent
        ? `Purchase record saved and notification email sent to ${cleanNotificationEmail}.`
        : 'Purchase record saved successfully.',
      data: record,
    });
  } catch (error) {
    next(error);
  }
};

export const updatePurchaseRecord = async (req, res, next) => {
  try {
    const record = await PurchaseRecord.findById(req.params.id);
    if (!record) {
      return res.status(404).json({ success: false, message: 'Purchase record not found.' });
    }

    const strFields = [
      'productName',
      'companyName',
      'brand',
      'partNumber',
      'unit',
      'supplierName',
      'supplierPhone',
      'supplierEmail',
      'notificationEmail',
      'supplierGstin',
      'supplierAddress',
      'invoiceNumber',
      'paymentMode',
      'notes',
    ];
    strFields.forEach((f) => {
      if (req.body[f] !== undefined) {
        if (f === 'supplierGstin') record[f] = String(req.body[f] || '').trim().toUpperCase();
        else if (f === 'supplierEmail' || f === 'notificationEmail') record[f] = String(req.body[f] || '').trim().toLowerCase();
        else record[f] = String(req.body[f] || '').trim();
      }
    });
    if (req.body.companyName !== undefined && !String(req.body.companyName).trim()) {
      return res.status(400).json({ success: false, message: 'Company Name is required.' });
    }
    if (req.body.productCategory !== undefined) {
      let nextCat = String(req.body.productCategory || '').trim();
      if (/^others?$/i.test(nextCat)) {
        const manualCat = String(req.body.customCategory || '').trim();
        if (!manualCat) {
          return res.status(400).json({ success: false, message: 'Please enter the new category name for Others.' });
        }
        nextCat = await ensureCustomCategorySaved(manualCat);
      }
      if (nextCat) record.productCategory = nextCat;
    }

    if (Array.isArray(req.body.supplierProducts)) {
      const cleaned = [
        ...new Set(
          req.body.supplierProducts
            .map((p) => String(p || '').trim())
            .filter((p) => p && !/^others?$/i.test(p))
        ),
      ];
      if (record.productCategory && !cleaned.some((p) => p.toLowerCase() === record.productCategory.toLowerCase())) {
        cleaned.unshift(record.productCategory);
      }
      record.supplierProducts = cleaned;
    }

    if (req.body.quantity !== undefined) {
      const qty = Number(req.body.quantity);
      if (!Number.isFinite(qty) || qty <= 0) {
        return res.status(400).json({ success: false, message: 'Quantity must be greater than 0.' });
      }
      record.quantity = qty;
    }
    if (req.body.unitPrice !== undefined) {
      const price = Number(req.body.unitPrice);
      if (!Number.isFinite(price) || price < 0) {
        return res.status(400).json({ success: false, message: 'Unit Price must be 0 or greater.' });
      }
      record.unitPrice = roundInvoiceAmount(price);
    }
    if (req.body.discountPercentage !== undefined) {
      const d = Number(req.body.discountPercentage);
      if (!Number.isFinite(d) || d < 0 || d > 100) {
        return res.status(400).json({ success: false, message: 'Discount Percentage must be between 0 and 100.' });
      }
      record.discountPercentage = d;
    }
    const rawUnit = req.body.unitPrice !== undefined ? Number(req.body.unitPrice) : record.unitPrice;
    const rawDisc = Number(record.discountPercentage) || 0;
    record.grossAmount = roundInvoiceAmount(record.quantity * rawUnit);
    record.discountAmount = roundInvoiceAmount(record.grossAmount * (rawDisc / 100));
    record.totalPrice = roundInvoiceAmount(Math.max(0, record.grossAmount - record.discountAmount));

    if (req.body.purchaseDate) record.purchaseDate = new Date(req.body.purchaseDate);
    if (req.body.invoiceDate !== undefined) {
      record.invoiceDate = req.body.invoiceDate ? new Date(req.body.invoiceDate) : null;
    }
    if (req.body.paymentStatus && ['Paid', 'Pending', 'Partial'].includes(req.body.paymentStatus)) {
      record.paymentStatus = req.body.paymentStatus;
    }

    await record.save();

    res.json({
      success: true,
      message: 'Purchase record updated successfully.',
      data: record,
    });
  } catch (error) {
    next(error);
  }
};

export const deletePurchaseRecord = async (req, res, next) => {
  try {
    const record = await PurchaseRecord.findByIdAndDelete(req.params.id);
    if (!record) {
      return res.status(404).json({ success: false, message: 'Purchase record not found.' });
    }
    res.json({
      success: true,
      message: 'Purchase record deleted successfully.',
    });
  } catch (error) {
    next(error);
  }
};
