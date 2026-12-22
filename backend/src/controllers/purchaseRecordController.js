import { PurchaseRecord } from '../models/PurchaseRecord.js';
import { roundInvoiceAmount } from '../utils/numberUtils.js';

export const getPurchaseRecords = async (req, res, next) => {
  try {
    const { search, category, brand, paymentStatus, startDate, endDate, limit = 200 } = req.query;
    const query = {};

    if (category) query.productCategory = { $regex: `^${category}$`, $options: 'i' };
    if (brand) query.brand = { $regex: brand, $options: 'i' };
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
    const totalQuantity = records.reduce((sum, r) => sum + (Number(r.quantity) || 0), 0);

    res.json({
      success: true,
      data: records,
      summary: {
        totalRecords: records.length,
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
      productCategory,
      brand = '',
      partNumber = '',
      quantity,
      unit = 'NOS',
      unitPrice,
      supplierName,
      supplierPhone = '',
      supplierEmail = '',
      supplierGstin = '',
      supplierAddress = '',
      purchaseDate,
      invoiceNumber = '',
      invoiceDate,
      paymentStatus = 'Paid',
      paymentMode = 'Bank Transfer / NEFT',
      notes = '',
    } = req.body;

    if (!productName || !String(productName).trim()) {
      return res.status(400).json({ success: false, message: 'Product Name is required.' });
    }
    if (!productCategory || !String(productCategory).trim()) {
      return res.status(400).json({ success: false, message: 'Product Category is required.' });
    }
    if (!supplierName || !String(supplierName).trim()) {
      return res.status(400).json({ success: false, message: 'Supplier Name is required.' });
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
    const totalPrice = roundInvoiceAmount(qty * price);

    const record = await PurchaseRecord.create({
      productName: String(productName).trim(),
      productCategory: String(productCategory).trim(),
      brand: String(brand || '').trim(),
      partNumber: String(partNumber || '').trim(),
      quantity: qty,
      unit: String(unit || 'NOS').trim(),
      unitPrice: roundedUnitPrice,
      totalPrice,
      supplierName: String(supplierName).trim(),
      supplierPhone: String(supplierPhone || '').trim(),
      supplierEmail: String(supplierEmail || '').trim().toLowerCase(),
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

    res.status(201).json({
      success: true,
      message: 'Purchase record saved successfully.',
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
      'productCategory',
      'brand',
      'partNumber',
      'unit',
      'supplierName',
      'supplierPhone',
      'supplierEmail',
      'supplierGstin',
      'supplierAddress',
      'invoiceNumber',
      'paymentMode',
      'notes',
    ];
    strFields.forEach((f) => {
      if (req.body[f] !== undefined) {
        if (f === 'supplierGstin') record[f] = String(req.body[f] || '').trim().toUpperCase();
        else if (f === 'supplierEmail') record[f] = String(req.body[f] || '').trim().toLowerCase();
        else record[f] = String(req.body[f] || '').trim();
      }
    });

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
    const rawUnit = req.body.unitPrice !== undefined ? Number(req.body.unitPrice) : record.unitPrice;
    record.totalPrice = roundInvoiceAmount(record.quantity * rawUnit);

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
