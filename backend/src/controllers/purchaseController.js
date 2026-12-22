import { Supplier } from '../models/Supplier.js';
import { PurchaseInvoice } from '../models/PurchaseInvoice.js';
import { PurchaseCustomer } from '../models/PurchaseCustomer.js';
import { roundInvoiceAmount } from '../utils/numberUtils.js';

// Helper to recalculate supplier totals accurately
const recalculateSupplierTotals = async (supplierId) => {
  if (!supplierId) return;
  const invoices = await PurchaseInvoice.find({ supplier: supplierId, status: { $ne: 'Cancelled' } });
  const totalPurchases = invoices.reduce((acc, inv) => acc + (inv.grandTotal || 0), 0);
  const totalPaid = invoices.reduce((acc, inv) => acc + (inv.paidAmount || 0), 0);
  const balanceDue = Math.max(0, totalPurchases - totalPaid);

  await Supplier.findByIdAndUpdate(supplierId, {
    totalPurchases: roundInvoiceAmount(totalPurchases),
    totalPaid: roundInvoiceAmount(totalPaid),
    balanceDue: roundInvoiceAmount(balanceDue),
    invoiceCount: invoices.length,
  });
};

// ==========================================
// PURCHASE CUSTOMERS (B2B Buyer Details)
// ==========================================

export const getPurchaseCustomers = async (req, res, next) => {
  try {
    const { search, customerType, limit = 200 } = req.query;
    const query = {};
    if (customerType && ['new', 'existing', 'non_discount'].includes(customerType)) {
      query.customerType = customerType;
    }
    if (search) {
      query.$or = [
        { customerName: { $regex: search, $options: 'i' } },
        { companyName: { $regex: search, $options: 'i' } },
        { gstNumber: { $regex: search, $options: 'i' } },
        { email: { $regex: search, $options: 'i' } },
        { mobileNumber: { $regex: search, $options: 'i' } },
        { city: { $regex: search, $options: 'i' } },
        { transportDetails: { $regex: search, $options: 'i' } },
      ];
    }
    const customers = await PurchaseCustomer.find(query)
      .sort({ createdAt: -1 })
      .limit(Number(limit) || 200);
    res.json({ success: true, data: customers });
  } catch (error) {
    next(error);
  }
};

export const createPurchaseCustomer = async (req, res, next) => {
  try {
    const {
      customerName,
      companyName = '',
      gstNumber = '',
      email = '',
      mobileNumber = '',
      billingAddress = '',
      deliveryAddress = '',
      city = '',
      state = 'Tamil Nadu',
      pincode = '',
      country = 'India',
      transportDetails = '',
      customerType = 'new',
      notes = '',
    } = req.body;

    if (!customerName || !String(customerName).trim()) {
      return res.status(400).json({ success: false, message: 'Customer Name is required.' });
    }

    const cleanGst = String(gstNumber || '').trim().toUpperCase();
    const cleanEmail = String(email || '').trim().toLowerCase();
    const cleanMobile = String(mobileNumber || '').trim();

    // Prevent duplicate customer records by GSTIN, Email, or Mobile Number
    const dupConditions = [];
    if (cleanGst) dupConditions.push({ gstNumber: cleanGst });
    if (cleanEmail) dupConditions.push({ email: cleanEmail });
    if (cleanMobile) dupConditions.push({ mobileNumber: cleanMobile });

    if (dupConditions.length > 0) {
      const existing = await PurchaseCustomer.findOne({ $or: dupConditions });
      if (existing) {
        return res.status(409).json({
          success: false,
          message: `Duplicate customer detected: "${existing.customerName}" already has matching GST/Email/Mobile.`,
          data: existing,
        });
      }
    }

    const customer = await PurchaseCustomer.create({
      customerName: String(customerName).trim(),
      companyName: String(companyName || '').trim(),
      gstNumber: cleanGst,
      email: cleanEmail,
      mobileNumber: cleanMobile,
      billingAddress: String(billingAddress || '').trim(),
      deliveryAddress: String(deliveryAddress || '').trim(),
      city: String(city || '').trim(),
      state: String(state || 'Tamil Nadu').trim(),
      pincode: String(pincode || '').trim(),
      country: String(country || 'India').trim(),
      transportDetails: String(transportDetails || '').trim(),
      customerType: ['new', 'existing', 'non_discount'].includes(customerType) ? customerType : 'new',
      notes: String(notes || '').trim(),
    });

    res.status(201).json({
      success: true,
      message: 'Customer details saved successfully.',
      data: customer,
    });
  } catch (error) {
    next(error);
  }
};

export const updatePurchaseCustomer = async (req, res, next) => {
  try {
    const customer = await PurchaseCustomer.findById(req.params.id);
    if (!customer) {
      return res.status(404).json({ success: false, message: 'Customer record not found.' });
    }

    const fields = [
      'customerName',
      'companyName',
      'gstNumber',
      'email',
      'mobileNumber',
      'billingAddress',
      'deliveryAddress',
      'city',
      'state',
      'pincode',
      'country',
      'transportDetails',
      'customerType',
      'notes',
      'isActive',
    ];

    const cleanGst = req.body.gstNumber !== undefined ? String(req.body.gstNumber || '').trim().toUpperCase() : undefined;
    const cleanEmail = req.body.email !== undefined ? String(req.body.email || '').trim().toLowerCase() : undefined;
    const cleanMobile = req.body.mobileNumber !== undefined ? String(req.body.mobileNumber || '').trim() : undefined;

    const dupConditions = [];
    if (cleanGst && cleanGst !== customer.gstNumber) dupConditions.push({ gstNumber: cleanGst });
    if (cleanEmail && cleanEmail !== customer.email) dupConditions.push({ email: cleanEmail });
    if (cleanMobile && cleanMobile !== customer.mobileNumber) dupConditions.push({ mobileNumber: cleanMobile });

    if (dupConditions.length > 0) {
      const dup = await PurchaseCustomer.findOne({ _id: { $ne: customer._id }, $or: dupConditions });
      if (dup) {
        return res.status(409).json({
          success: false,
          message: `Duplicate record: "${dup.customerName}" already uses this GST/Email/Mobile.`,
        });
      }
    }

    fields.forEach((f) => {
      if (req.body[f] !== undefined) {
        if (f === 'gstNumber') customer.gstNumber = cleanGst;
        else if (f === 'email') customer.email = cleanEmail;
        else if (f === 'mobileNumber') customer.mobileNumber = cleanMobile;
        else if (f === 'isActive') customer.isActive = Boolean(req.body[f]);
        else customer[f] = String(req.body[f] || '').trim();
      }
    });

    await customer.save();
    res.json({
      success: true,
      message: 'Customer details updated successfully.',
      data: customer,
    });
  } catch (error) {
    next(error);
  }
};

export const deletePurchaseCustomer = async (req, res, next) => {
  try {
    const customer = await PurchaseCustomer.findByIdAndDelete(req.params.id);
    if (!customer) {
      return res.status(404).json({ success: false, message: 'Customer record not found.' });
    }
    res.json({ success: true, message: 'Customer record deleted successfully.' });
  } catch (error) {
    next(error);
  }
};

// ==========================================
// SUPPLIERS / VENDORS
// ==========================================

export const getSuppliers = async (req, res, next) => {
  try {
    const { search, category, status, sort = 'name', page = 1, limit = 50 } = req.query;
    const query = {};

    if (search) {
      query.$or = [
        { name: { $regex: search, $options: 'i' } },
        { supplierCode: { $regex: search, $options: 'i' } },
        { contactPerson: { $regex: search, $options: 'i' } },
        { phone: { $regex: search, $options: 'i' } },
        { gstin: { $regex: search, $options: 'i' } },
      ];
    }

    if (category) query.category = category;
    if (status) query.status = status;

    const skip = (Number(page) - 1) * Number(limit);
    const [suppliers, total] = await Promise.all([
      Supplier.find(query).sort(sort).skip(skip).limit(Number(limit)),
      Supplier.countDocuments(query),
    ]);

    res.status(200).json({
      success: true,
      data: suppliers,
      pagination: {
        page: Number(page),
        pages: Math.ceil(total / Number(limit)) || 1,
        total,
      },
    });
  } catch (error) {
    next(error);
  }
};

export const getSupplierById = async (req, res, next) => {
  try {
    const supplier = await Supplier.findById(req.params.id);
    if (!supplier) {
      return res.status(404).json({ success: false, message: 'Supplier not found' });
    }

    const invoices = await PurchaseInvoice.find({ supplier: supplier._id }).sort({ purchaseDate: -1 }).limit(20);

    res.status(200).json({
      success: true,
      data: {
        supplier,
        invoices,
      },
    });
  } catch (error) {
    next(error);
  }
};

export const createSupplier = async (req, res, next) => {
  try {
    const supplier = await Supplier.create(req.body);
    res.status(201).json({
      success: true,
      message: 'Supplier created successfully',
      data: supplier,
    });
  } catch (error) {
    next(error);
  }
};

export const updateSupplier = async (req, res, next) => {
  try {
    const supplier = await Supplier.findByIdAndUpdate(req.params.id, req.body, {
      new: true,
      runValidators: true,
    });
    if (!supplier) {
      return res.status(404).json({ success: false, message: 'Supplier not found' });
    }
    res.status(200).json({
      success: true,
      message: 'Supplier updated successfully',
      data: supplier,
    });
  } catch (error) {
    next(error);
  }
};

export const deleteSupplier = async (req, res, next) => {
  try {
    const invoiceCount = await PurchaseInvoice.countDocuments({ supplier: req.params.id });
    if (invoiceCount > 0) {
      return res.status(400).json({
        success: false,
        message: `Cannot delete supplier with ${invoiceCount} linked purchase invoices. Consider archiving or setting status to Inactive.`,
      });
    }

    const supplier = await Supplier.findByIdAndDelete(req.params.id);
    if (!supplier) {
      return res.status(404).json({ success: false, message: 'Supplier not found' });
    }

    res.status(200).json({
      success: true,
      message: 'Supplier deleted successfully',
    });
  } catch (error) {
    next(error);
  }
};

// ==========================================
// PURCHASE INVOICES & ORDERS
// ==========================================

export const getPurchaseInvoices = async (req, res, next) => {
  try {
    const {
      search,
      supplier,
      status,
      paymentStatus,
      startDate,
      endDate,
      sort = '-purchaseDate',
      page = 1,
      limit = 20,
    } = req.query;

    const query = {};

    if (search) {
      query.$or = [
        { purchaseNumber: { $regex: search, $options: 'i' } },
        { vendorInvoiceNumber: { $regex: search, $options: 'i' } },
        { supplierName: { $regex: search, $options: 'i' } },
        { 'items.itemName': { $regex: search, $options: 'i' } },
        { 'items.partNumber': { $regex: search, $options: 'i' } },
      ];
    }

    if (supplier) query.supplier = supplier;
    if (status) query.status = status;
    if (paymentStatus) query.paymentStatus = paymentStatus;

    if (startDate || endDate) {
      query.purchaseDate = {};
      if (startDate) query.purchaseDate.$gte = new Date(startDate);
      if (endDate) query.purchaseDate.$lte = new Date(endDate);
    }

    const skip = (Number(page) - 1) * Number(limit);
    const [invoices, total] = await Promise.all([
      PurchaseInvoice.find(query)
        .populate('supplier', 'name supplierCode phone gstin email address')
        .sort(sort)
        .skip(skip)
        .limit(Number(limit)),
      PurchaseInvoice.countDocuments(query),
    ]);

    res.status(200).json({
      success: true,
      data: invoices,
      pagination: {
        page: Number(page),
        pages: Math.ceil(total / Number(limit)) || 1,
        total,
      },
    });
  } catch (error) {
    next(error);
  }
};

export const getPurchaseInvoiceById = async (req, res, next) => {
  try {
    const invoice = await PurchaseInvoice.findById(req.params.id).populate(
      'supplier',
      'name supplierCode phone email gstin address bankDetails paymentTerms'
    );
    if (!invoice) {
      return res.status(404).json({ success: false, message: 'Purchase invoice not found' });
    }
    res.status(200).json({
      success: true,
      data: invoice,
    });
  } catch (error) {
    next(error);
  }
};

export const createPurchaseInvoice = async (req, res, next) => {
  try {
    const {
      supplier: supplierId,
      vendorInvoiceNumber,
      purchaseDate,
      dueDate,
      status = 'Received',
      paymentMethod = 'Bank Transfer / NEFT',
      items = [],
      shippingCost = 0,
      discount = 0,
      initialPayment = 0,
      notes = '',
      receivedBy = 'Karthick Kumar K',
    } = req.body;

    const supplierDoc = await Supplier.findById(supplierId);
    if (!supplierDoc) {
      return res.status(404).json({ success: false, message: 'Supplier not found' });
    }

    // Process line items and compute totals
    let calculatedSubtotal = 0;
    let calculatedTax = 0;

    const processedItems = items.map((item) => {
      const qty = Number(item.quantity) || 1;
      const price = Number(item.unitPrice) || 0;
      const lineSubtotal = qty * price;
      const rate = Number(item.taxRate) || 18;
      const itemTax = Math.round(((lineSubtotal * rate) / 100) * 100) / 100;
      const lineTotal = Math.round((lineSubtotal + itemTax) * 100) / 100;

      calculatedSubtotal += lineSubtotal;
      calculatedTax += itemTax;

      return {
        itemName: item.itemName,
        partNumber: item.partNumber || '',
        category: item.category || supplierDoc.category || 'Bearings',
        hsnCode: item.hsnCode || '8482',
        quantity: qty,
        unit: item.unit || 'NOS',
        unitPrice: price,
        taxRate: rate,
        taxAmount: itemTax,
        totalAmount: lineTotal,
      };
    });

    const parsedShipping = roundInvoiceAmount(Number(shippingCost) || 0);
    const parsedDiscount = roundInvoiceAmount(Number(discount) || 0);
    const roundedSub = roundInvoiceAmount(calculatedSubtotal);
    const roundedTax = roundInvoiceAmount(calculatedTax);
    const grandTotal = roundInvoiceAmount(roundedSub + roundedTax + parsedShipping - parsedDiscount);
    const initialPaid = Math.min(grandTotal, roundInvoiceAmount(Number(initialPayment) || 0));

    const payments = [];
    if (initialPaid > 0) {
      payments.push({
        amount: initialPaid,
        paymentDate: purchaseDate ? new Date(purchaseDate) : new Date(),
        method: paymentMethod,
        reference: req.body.paymentReference || 'Initial Advance/Settlement',
        notes: 'Initial recorded payment',
        recordedBy: receivedBy,
      });
    }

    const newInvoice = await PurchaseInvoice.create({
      supplier: supplierDoc._id,
      supplierName: supplierDoc.name,
      purchaseCustomer: req.body.purchaseCustomer || null,
      customerDetails: req.body.customerDetails || undefined,
      vendorInvoiceNumber: vendorInvoiceNumber || '',
      purchaseDate: purchaseDate ? new Date(purchaseDate) : new Date(),
      dueDate: dueDate ? new Date(dueDate) : new Date(Date.now() + 30 * 24 * 60 * 60 * 1000),
      status,
      items: processedItems,
      subtotal: Math.round(calculatedSubtotal * 100) / 100,
      taxAmount: Math.round(calculatedTax * 100) / 100,
      shippingCost: parsedShipping,
      discount: parsedDiscount,
      grandTotal,
      paidAmount: initialPaid,
      balanceDue: Math.max(0, grandTotal - initialPaid),
      paymentMethod,
      paymentReference: req.body.paymentReference || '',
      payments,
      notes,
      receivedBy,
      buyerAccountDetails: req.body.buyerAccountDetails || {
        accountHolderName: 'Balumuni and Associates (Karthick Kumar K)',
        bankName: 'State Bank of India',
        accountNumber: '38927163829',
        ifscCode: 'SBIN0000924',
        branch: 'Srivilliputtur Main',
        upiId: 'balumuni@oksbi',
      },
    });

    // Update supplier statistics
    await recalculateSupplierTotals(supplierDoc._id);

    const populated = await PurchaseInvoice.findById(newInvoice._id).populate('supplier');

    res.status(201).json({
      success: true,
      message: 'Purchase invoice created successfully',
      data: populated,
    });
  } catch (error) {
    next(error);
  }
};

export const updatePurchaseInvoice = async (req, res, next) => {
  try {
    const existing = await PurchaseInvoice.findById(req.params.id);
    if (!existing) {
      return res.status(404).json({ success: false, message: 'Purchase invoice not found' });
    }

    const { items, shippingCost, discount, status, vendorInvoiceNumber, dueDate, notes, purchaseDate } = req.body;

    if (items && Array.isArray(items)) {
      let calculatedSubtotal = 0;
      let calculatedTax = 0;

      const processedItems = items.map((item) => {
        const qty = Number(item.quantity) || 1;
        const price = Number(item.unitPrice) || 0;
        const lineSubtotal = qty * price;
        const rate = Number(item.taxRate) || 18;
        const itemTax = Math.round(((lineSubtotal * rate) / 100) * 100) / 100;
        const lineTotal = Math.round((lineSubtotal + itemTax) * 100) / 100;

        calculatedSubtotal += lineSubtotal;
        calculatedTax += itemTax;

        return {
          itemName: item.itemName,
          partNumber: item.partNumber || '',
          category: item.category || 'Bearings',
          hsnCode: item.hsnCode || '8482',
          quantity: qty,
          unit: item.unit || 'NOS',
          unitPrice: price,
          taxRate: rate,
          taxAmount: itemTax,
          totalAmount: lineTotal,
        };
      });

      const parsedShipping = shippingCost !== undefined ? Number(shippingCost) : existing.shippingCost;
      const parsedDiscount = discount !== undefined ? Number(discount) : existing.discount;
      const grandTotal = Math.round((calculatedSubtotal + calculatedTax + parsedShipping - parsedDiscount) * 100) / 100;

      existing.items = processedItems;
      existing.subtotal = Math.round(calculatedSubtotal * 100) / 100;
      existing.taxAmount = Math.round(calculatedTax * 100) / 100;
      existing.shippingCost = parsedShipping;
      existing.discount = parsedDiscount;
      existing.grandTotal = grandTotal;
      existing.balanceDue = Math.max(0, grandTotal - (existing.paidAmount || 0));
    }

    if (status) existing.status = status;
    if (vendorInvoiceNumber !== undefined) existing.vendorInvoiceNumber = vendorInvoiceNumber;
    if (dueDate) existing.dueDate = new Date(dueDate);
    if (purchaseDate) existing.purchaseDate = new Date(purchaseDate);
    if (notes !== undefined) existing.notes = notes;
    if (req.body.buyerAccountDetails) {
      existing.buyerAccountDetails = {
        ...existing.buyerAccountDetails,
        ...req.body.buyerAccountDetails,
      };
    }

    await existing.save();
    await recalculateSupplierTotals(existing.supplier);

    const updated = await PurchaseInvoice.findById(existing._id).populate('supplier');

    res.status(200).json({
      success: true,
      message: 'Purchase invoice updated successfully',
      data: updated,
    });
  } catch (error) {
    next(error);
  }
};

export const deletePurchaseInvoice = async (req, res, next) => {
  try {
    const invoice = await PurchaseInvoice.findByIdAndDelete(req.params.id);
    if (!invoice) {
      return res.status(404).json({ success: false, message: 'Purchase invoice not found' });
    }

    await recalculateSupplierTotals(invoice.supplier);

    res.status(200).json({
      success: true,
      message: 'Purchase invoice deleted successfully',
    });
  } catch (error) {
    next(error);
  }
};

export const recordPurchasePayment = async (req, res, next) => {
  try {
    const { amount, method = 'Bank Transfer / NEFT', reference = '', notes = '' } = req.body;
    const paymentAmount = Number(amount);

    if (!paymentAmount || paymentAmount <= 0) {
      return res.status(400).json({ success: false, message: 'Valid payment amount is required' });
    }

    const invoice = await PurchaseInvoice.findById(req.params.id);
    if (!invoice) {
      return res.status(404).json({ success: false, message: 'Purchase invoice not found' });
    }

    invoice.payments.push({
      amount: paymentAmount,
      paymentDate: new Date(),
      method,
      reference,
      payerAccount: req.body.payerAccount || '',
      payeeAccount: req.body.payeeAccount || '',
      notes,
      recordedBy: 'Karthick Kumar K',
    });

    invoice.paidAmount = Math.round(((invoice.paidAmount || 0) + paymentAmount) * 100) / 100;
    invoice.balanceDue = Math.max(0, Math.round((invoice.grandTotal - invoice.paidAmount) * 100) / 100);

    if (invoice.paidAmount >= invoice.grandTotal) {
      invoice.paymentStatus = 'Paid';
    } else {
      invoice.paymentStatus = 'Partially Paid';
    }

    await invoice.save();
    await recalculateSupplierTotals(invoice.supplier);

    const updated = await PurchaseInvoice.findById(invoice._id).populate('supplier');

    res.status(200).json({
      success: true,
      message: `Payment of ₹${paymentAmount.toLocaleString('en-IN')} recorded successfully`,
      data: updated,
    });
  } catch (error) {
    next(error);
  }
};

// ==========================================
// REPORTS & EXPENSE TRACKING
// ==========================================

export const getPurchaseReports = async (req, res, next) => {
  try {
    const { range = 'all' } = req.query;
    const query = { status: { $ne: 'Cancelled' } };

    if (range === 'month') {
      const now = new Date();
      const firstDay = new Date(now.getFullYear(), now.getMonth(), 1);
      query.purchaseDate = { $gte: firstDay };
    } else if (range === 'quarter') {
      const now = new Date();
      const threeMonthsAgo = new Date(now.getFullYear(), now.getMonth() - 3, 1);
      query.purchaseDate = { $gte: threeMonthsAgo };
    } else if (range === 'year') {
      const now = new Date();
      const firstDayOfYear = new Date(now.getFullYear(), 0, 1);
      query.purchaseDate = { $gte: firstDayOfYear };
    }

    const [invoices, suppliers] = await Promise.all([
      PurchaseInvoice.find(query).populate('supplier', 'name category city state'),
      Supplier.find({ status: 'Active' }),
    ]);

    const totalPurchases = invoices.reduce((acc, inv) => acc + (inv.grandTotal || 0), 0);
    const totalPaid = invoices.reduce((acc, inv) => acc + (inv.paidAmount || 0), 0);
    const totalOutstanding = Math.max(0, totalPurchases - totalPaid);

    // Category breakdown
    const categoryMap = {};
    invoices.forEach((inv) => {
      inv.items.forEach((item) => {
        const cat = item.category || 'Bearings';
        categoryMap[cat] = (categoryMap[cat] || 0) + (item.totalAmount || 0);
      });
    });

    const categorySpend = Object.keys(categoryMap).map((cat) => ({
      category: cat,
      amount: Math.round(categoryMap[cat] * 100) / 100,
    }));

    // Monthly expense breakdown (last 6 months)
    const monthNames = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
    const monthlyMap = {};

    invoices.forEach((inv) => {
      const d = new Date(inv.purchaseDate);
      const key = `${monthNames[d.getMonth()]} ${d.getFullYear()}`;
      monthlyMap[key] = (monthlyMap[key] || 0) + (inv.grandTotal || 0);
    });

    const monthlyExpenses = Object.keys(monthlyMap).map((month) => ({
      month,
      amount: Math.round(monthlyMap[month] * 100) / 100,
    }));

    // Top suppliers by spend
    const supplierSpendMap = {};
    invoices.forEach((inv) => {
      const sName = inv.supplierName || inv.supplier?.name || 'General Vendor';
      supplierSpendMap[sName] = (supplierSpendMap[sName] || 0) + (inv.grandTotal || 0);
    });

    const supplierRankings = Object.keys(supplierSpendMap)
      .map((name) => ({
        name,
        amount: Math.round(supplierSpendMap[name] * 100) / 100,
      }))
      .sort((a, b) => b.amount - a.amount)
      .slice(0, 8);

    // Status distribution
    const statusCounts = {
      received: invoices.filter((i) => i.status === 'Received').length,
      pending: invoices.filter((i) => i.status === 'Pending').length,
      inTransit: invoices.filter((i) => i.status === 'In Transit').length,
      paid: invoices.filter((i) => i.paymentStatus === 'Paid').length,
      partiallyPaid: invoices.filter((i) => i.paymentStatus === 'Partially Paid').length,
      unpaid: invoices.filter((i) => i.paymentStatus === 'Unpaid').length,
    };

    res.status(200).json({
      success: true,
      data: {
        summary: {
          totalPurchases: Math.round(totalPurchases * 100) / 100,
          totalPaid: Math.round(totalPaid * 100) / 100,
          totalOutstanding: Math.round(totalOutstanding * 100) / 100,
          totalInvoices: invoices.length,
          activeSuppliers: suppliers.length,
          averageOrderValue: invoices.length ? Math.round((totalPurchases / invoices.length) * 100) / 100 : 0,
        },
        categorySpend,
        monthlyExpenses,
        supplierRankings,
        statusCounts,
      },
    });
  } catch (error) {
    next(error);
  }
};
