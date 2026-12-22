import { ContactEnquiry } from '../models/ContactEnquiry.js';
import { User } from '../models/User.js';
import { notifyAdmins, createNotification } from '../services/notificationService.js';
import {
  sendEmail,
  sendQuotationRequestNotificationEmail,
} from '../services/emailService.js';
import { generateQuotationPdf } from '../services/quotationPdfService.js';
import { ENQUIRY_STATUS, ROLES } from '../config/constants.js';
import { roundInvoiceAmount } from '../utils/numberUtils.js';
import { resolveCustomerCategoryDiscount } from '../services/pricingService.js';

const buildUniqueEnquiryRef = async () => {
  const now = new Date();
  const month = now.getMonth() + 1;
  const year = String(now.getFullYear()).slice(-2);
  const startOfMonth = new Date(now.getFullYear(), now.getMonth(), 1);
  const countThisMonth = await ContactEnquiry.countDocuments({
    createdAt: { $gte: startOfMonth },
  });
  let seq = countThisMonth + 1;
  let candidateEnq = `${seq}/${month}/${year}`;
  while (await ContactEnquiry.exists({ enquiryNumber: candidateEnq })) {
    seq += 1;
    candidateEnq = `${seq}/${month}/${year}`;
  }
  return {
    monthlySequence: seq,
    month,
    year,
    enquiryNumber: candidateEnq,
    quotationNumber: `QT-${seq}-${month}-${year}`,
  };
};

export const submitEnquiry = async (req, res, next) => {
  try {
    const {
      name,
      email,
      phone,
      subject,
      message,
      enquiryType = 'general',
      companyName,
      gstin,
      deliveryLocation,
      brand,
      partNumber,
      quantity,
      targetPrice,
    } = req.body;

    if (!name || !email || !subject || !message) {
      return res.status(400).json({ success: false, message: 'Please provide all required fields' });
    }

    const isRfq = enquiryType === 'rfq' || enquiryType === 'bulk_order';
    const refNums = await buildUniqueEnquiryRef();
    const enquiryNumber = refNums.enquiryNumber;
    const monthlySequence = refNums.monthlySequence;
    const quotationNumber = isRfq ? refNums.quotationNumber : '';

    // Try finding customer account by token or email
    let customerId = req.user ? req.user._id : null;
    let userDoc = null;
    if (customerId) {
      userDoc = await User.findById(customerId).select('isNewUser pricingTier isNonDiscount customDiscountPercentage categoryDiscounts');
    } else if (email) {
      userDoc = await User.findOne({ email: email.toLowerCase() }).select('isNewUser pricingTier isNonDiscount customDiscountPercentage categoryDiscounts');
      if (userDoc) customerId = userDoc._id;
    }

    // Determine New vs Existing customer (synced with Discount Management)
    let customerType = req.body.customerType;
    if (!['new', 'existing'].includes(customerType)) {
      if (userDoc) {
        customerType = userDoc.isNewUser === false ? 'existing' : 'new';
      } else {
        const priorEnquiry = await ContactEnquiry.exists({ email: email.toLowerCase() });
        customerType = priorEnquiry ? 'existing' : 'new';
      }
    }

    // Items array & pricing calculations (using customer category-wise discount + floor/ceil rounding)
    let quotationItems = [];
    if (Array.isArray(req.body.items) && req.body.items.length > 0) {
      quotationItems = req.body.items.map((it) => {
        const qty = Number(it.quantity) || 1;
        const mrp = roundInvoiceAmount(Number(it.mrp) || Number(it.unitPrice) || 0);
        const rawDisc = it.discountPercentage !== undefined ? Number(it.discountPercentage) : 48;
        const itemCategoryKey = it.brand || it.category || brand || '';
        const assignedDisc = userDoc
          ? resolveCustomerCategoryDiscount(userDoc, itemCategoryKey, rawDisc)
          : rawDisc;
        const disc = Number.isFinite(assignedDisc) ? assignedDisc : rawDisc;
        const rate = userDoc && (userDoc.isNonDiscount || userDoc.categoryDiscounts?.length > 0 || userDoc.customDiscountPercentage > 0)
          ? roundInvoiceAmount(mrp * (1 - disc / 100))
          : it.rate !== undefined
          ? roundInvoiceAmount(it.rate)
          : roundInvoiceAmount(mrp * (1 - disc / 100));
        const amount = roundInvoiceAmount(rate * qty);
        return {
          category: it.category || brand || '',
          brand: it.brand || brand || '',
          image: it.image || '',
          partNumber: it.partNumber || partNumber || '',
          name: it.name || it.partNumber || '',
          description: it.description || it.name || it.partNumber || '',
          hsn: it.hsn || '8482',
          quantity: qty,
          mrp,
          discountPercentage: disc,
          rate,
          amount,
        };
      });
    } else if (partNumber) {
      const qty = quantity ? Number(quantity) : 1;
      const target = targetPrice ? Number(targetPrice) : 0;
      const mrp = target > 0 ? roundInvoiceAmount(target) : 1000;
      const disc = userDoc
        ? resolveCustomerCategoryDiscount(userDoc, brand || '', 48)
        : 48;
      const rate = roundInvoiceAmount(mrp * (1 - disc / 100));
      quotationItems = [
        {
          category: brand || 'Industrial Spares',
          brand: brand || '',
          image: '',
          partNumber: partNumber,
          name: partNumber,
          description: `${brand ? brand + ' - ' : ''}${partNumber}`,
          hsn: '8482',
          quantity: qty,
          mrp,
          discountPercentage: disc,
          rate,
          amount: roundInvoiceAmount(rate * qty),
        },
      ];
    }

    const subtotal = roundInvoiceAmount(
      quotationItems.reduce((acc, it) => acc + (it.amount || 0), 0) || (targetPrice ? Number(targetPrice) : 0)
    );
    const deliveryCharge = roundInvoiceAmount(Number(req.body.deliveryCharge) || 0);
    const taxRate = Number(req.body.taxRate) || 18;
    const taxAmount = roundInvoiceAmount((subtotal + deliveryCharge) * (taxRate / 100));
    const totalAmount = roundInvoiceAmount(subtotal + deliveryCharge + taxAmount);

    // Attach any customer images passed in request
    const customerImages = Array.isArray(req.body.customerImages) ? req.body.customerImages : [];

    const enquiry = await ContactEnquiry.create({
      name,
      email: email.toLowerCase(),
      phone: phone || '',
      subject,
      message,
      enquiryType,
      enquiryNumber,
      quotationNumber,
      monthlySequence,
      customer: customerId,
      customerType,
      companyName: companyName || '',
      gstin: gstin || '',
      deliveryLocation: deliveryLocation || '',
      brand: brand || '',
      partNumber: partNumber || (quotationItems[0]?.partNumber || ''),
      quantity: quantity ? Number(quantity) : (quotationItems.reduce((acc, it) => acc + it.quantity, 0) || 1),
      targetPrice: roundInvoiceAmount(targetPrice ? Number(targetPrice) : subtotal),
      approvedPrice: roundInvoiceAmount(targetPrice ? Number(targetPrice) : subtotal),
      items: quotationItems,
      subtotal,
      deliveryCharge,
      taxRate,
      taxAmount,
      totalAmount,
      paymentTerms: req.body.paymentTerms || '7 DAYS CREDIT',
      deliveryTerms: req.body.deliveryTerms || 'SELF TO SRIVIL',
      customerImages,
      status: ENQUIRY_STATUS.NEW,
    });

    // Notify administrators
    await notifyAdmins({
      title: isRfq ? `New B2B RFQ / Quotation #${quotationNumber}` : 'New Customer Enquiry',
      message: `${name} (${companyName || email}) submitted ${isRfq ? `Quotation request for ${partNumber || 'Bulk parts'}` : `enquiry: "${subject}"`}`,
      type: 'enquiry',
      link: `/admin/enquiries`,
    });

    if (isRfq) {
      try {
        const emailResult = await sendQuotationRequestNotificationEmail({ quotation: enquiry });
        if (!emailResult.success) {
          console.error('[Admin Quotation Email Error]', emailResult.error);
        }
      } catch (error) {
        console.error('[Admin Quotation Email Error]', error.message);
      }
    }

    // If customer is known, send confirmation notification
    if (customerId) {
      await createNotification({
        recipient: customerId,
        title: isRfq ? 'Quotation Request Received' : 'Enquiry Received',
        message: isRfq
          ? `Your quotation request #${quotationNumber} has been received. Our sales desk is reviewing pricing.`
          : `We received your inquiry regarding "${subject}".`,
        type: 'enquiry',
        link: '/customer/quotations',
      });
    }

    res.status(201).json({
      success: true,
      message: isRfq
        ? `Quotation request #${quotationNumber} submitted successfully. Our team will review and approve pricing within 1 hour.`
        : 'Thank you! Your enquiry has been received. Our team will get back to you shortly.',
      data: {
        id: enquiry._id,
        status: enquiry.status,
      },
    });
  } catch (error) {
    next(error);
  }
};

export const getEnquiries = async (req, res, next) => {
  try {
    const { status, type, search, page = 1, limit = 10 } = req.query;
    const query = {};

    if (status && Object.values(ENQUIRY_STATUS).includes(status)) {
      query.status = status;
    }

    if (type) {
      if (type === 'rfq') {
        query.enquiryType = { $in: ['rfq', 'bulk_order'] };
      } else {
        query.enquiryType = type;
      }
    }

    if (req.query.invoiceGenerated !== undefined) {
      query.invoiceGenerated = req.query.invoiceGenerated === 'true';
    }

    if (req.query.customerType && ['new', 'existing'].includes(req.query.customerType)) {
      query.customerType = req.query.customerType;
    }

    if (req.query.hasQuotation === 'true') {
      query.$and = query.$and || [];
      query.$and.push({
        $or: [
          { enquiryType: { $in: ['rfq', 'bulk_order'] } },
          { quotationNumber: { $exists: true, $ne: '' } },
          { status: ENQUIRY_STATUS.APPROVED },
        ],
      });
    }

    if (search) {
      query.$or = [
        { name: { $regex: search, $options: 'i' } },
        { email: { $regex: search, $options: 'i' } },
        { subject: { $regex: search, $options: 'i' } },
        { quotationNumber: { $regex: search, $options: 'i' } },
        { enquiryNumber: { $regex: search, $options: 'i' } },
        { invoiceNumber: { $regex: search, $options: 'i' } },
        { partNumber: { $regex: search, $options: 'i' } },
        { companyName: { $regex: search, $options: 'i' } },
      ];
    }

    const pageNum = parseInt(page, 10) || 1;
    const limitNum = parseInt(limit, 10) || 10;
    const skip = (pageNum - 1) * limitNum;

    const now = new Date();
    const startOfMonth = new Date(now.getFullYear(), now.getMonth(), 1);

    const [enquiries, total, thisMonthTotal] = await Promise.all([
      ContactEnquiry.find(query)
        .populate('customer', 'name email phone avatar isNewUser pricingTier isNonDiscount categoryDiscounts')
        .sort({ createdAt: -1 })
        .skip(skip)
        .limit(limitNum),
      ContactEnquiry.countDocuments(query),
      ContactEnquiry.countDocuments({
        ...query,
        createdAt: { $gte: startOfMonth },
      }),
    ]);

    const normalizedEnquiries = enquiries.map((enq) => {
      const obj = enq.toObject();
      if (obj.customer && typeof obj.customer === 'object' && obj.customer.isNewUser !== undefined) {
        obj.customerType = obj.customer.isNewUser === false ? 'existing' : 'new';
      }
      return obj;
    });

    res.json({
      success: true,
      data: normalizedEnquiries,
      thisMonthTotal,
      pagination: {
        total,
        page: pageNum,
        pages: Math.ceil(total / limitNum),
        limit: limitNum,
      },
    });
  } catch (error) {
    next(error);
  }
};

export const approveQuotation = async (req, res, next) => {
  try {
    const { approvedPrice, adminNotes, replyMessage } = req.body;
    const enquiry = await ContactEnquiry.findById(req.params.id);

    if (!enquiry) {
      return res.status(404).json({ success: false, message: 'Quotation not found' });
    }

    if (enquiry.status === ENQUIRY_STATUS.APPROVED && enquiry.quotationNumber && req.body.forceResend !== true) {
      return res.json({
        success: true,
        alreadyApproved: true,
        emailSent: false,
        message: `Enquiry already approved with Quotation #${enquiry.quotationNumber}.`,
        data: enquiry,
      });
    }

    // Ensure unique linked enquiryNumber and quotationNumber upon approval
    if (!enquiry.enquiryNumber || !enquiry.quotationNumber) {
      const refNums = await buildUniqueEnquiryRef();
      if (!enquiry.enquiryNumber) enquiry.enquiryNumber = refNums.enquiryNumber;
      if (!enquiry.monthlySequence) enquiry.monthlySequence = refNums.monthlySequence;
      if (!enquiry.quotationNumber) {
        const cleanEnq = String(enquiry.enquiryNumber).replace(/\//g, '-');
        enquiry.quotationNumber = `QT-${cleanEnq}`;
      }
    }

    if (!enquiry.quotationDate) {
      enquiry.quotationDate = new Date();
    }

    // Ensure quotation is visible in Quotation Management
    enquiry.status = ENQUIRY_STATUS.APPROVED;
    if (approvedPrice !== undefined) enquiry.approvedPrice = roundInvoiceAmount(Number(approvedPrice) || 0);
    if (adminNotes) enquiry.internalNotes = adminNotes;
    if (replyMessage) enquiry.replyMessage = replyMessage;
    enquiry.approvedAt = enquiry.approvedAt || new Date();

    // Ensure rounded totals
    if (enquiry.totalAmount) enquiry.totalAmount = roundInvoiceAmount(enquiry.totalAmount);
    if (enquiry.taxAmount) enquiry.taxAmount = roundInvoiceAmount(enquiry.taxAmount);
    if (enquiry.subtotal) enquiry.subtotal = roundInvoiceAmount(enquiry.subtotal);

    await enquiry.save();

    let quotationPdf = null;
    try {
      quotationPdf = await generateQuotationPdf(enquiry, { mode: 'quotation' });
    } catch (pdfErr) {
      console.warn('[Quotation PDF Gen Warning]', pdfErr.message);
    }

    // 1. Send customer in-app notification
    if (enquiry.customer) {
      await createNotification({
        recipient: enquiry.customer,
        title: 'Your enquiry has been approved!',
        message: `Enquiry #${enquiry.enquiryNumber} has been approved and Quotation #${enquiry.quotationNumber} has been generated.`,
        type: 'enquiry',
        link: '/customer/quotations',
      });
    }

    // 2. Email customer AFTER successful save with BOTH Enquiry Number & Quotation Number
    const approvedDisplayAmt = roundInvoiceAmount(enquiry.totalAmount || enquiry.approvedPrice || enquiry.targetPrice || 0);
    const emailResult = await sendEmail({
      to: enquiry.email,
      subject: `Enquiry Approved & Quotation Generated - ${enquiry.quotationNumber} (Enq: ${enquiry.enquiryNumber})`,
      html: `
        <div style="font-family: Arial, sans-serif; padding: 20px; color: #111827; max-width: 640px; margin: 0 auto; border: 1px solid #E2E8F0; border-radius: 12px;">
          <h2 style="color: #16A34A; margin-top: 0;">Your Enquiry Has Been Approved!</h2>
          <p>Dear <strong>${enquiry.name}</strong>,</p>
          <p>We are pleased to inform you that your enquiry has been approved and your official quotation has been generated by Balumuni &amp; Associates.</p>
          <div style="background: #F8FAFC; border: 1px solid #E2E8F0; padding: 16px; border-radius: 8px; margin: 16px 0;">
            <p style="margin: 6px 0;"><strong>Enquiry Number:</strong> ${enquiry.enquiryNumber || 'N/A'}</p>
            <p style="margin: 6px 0;"><strong>Quotation Number:</strong> ${enquiry.quotationNumber || 'N/A'}</p>
            <p style="margin: 6px 0;"><strong>Customer Type:</strong> ${enquiry.customerType === 'existing' ? 'Existing Customer' : 'New Customer'}</p>
            <p style="margin: 6px 0;"><strong>Subject / Items:</strong> ${enquiry.partNumber || enquiry.subject || 'N/A'}</p>
            <p style="margin: 6px 0;"><strong>Quotation Amount:</strong> ₹${approvedDisplayAmt.toLocaleString('en-IN')}</p>
            ${replyMessage ? `<p style="margin: 6px 0;"><strong>Note:</strong> ${replyMessage}</p>` : ''}
          </div>
          ${quotationPdf ? '<p>Your official quotation PDF is attached to this email.</p>' : ''}
          <p>உங்கள் நம்பிக்கையில் எங்கள் பயணம்!</p>
          <p>Best regards,<br>Balumuni &amp; Associates Sales Desk</p>
        </div>
      `,
      attachments: quotationPdf
        ? [{
            filename: `Quotation_${String(enquiry.quotationNumber || enquiry._id).replace(/[\\/]/g, '-')}.pdf`,
            content: quotationPdf,
            contentType: 'application/pdf',
          }]
        : [],
    });

    res.json({
      success: true,
      emailSent: emailResult.success,
      message: emailResult.success
        ? `Enquiry #${enquiry.enquiryNumber} approved, Quotation #${enquiry.quotationNumber} generated and emailed to customer.`
        : `Enquiry #${enquiry.enquiryNumber} approved and Quotation #${enquiry.quotationNumber} generated, but customer email could not be delivered.`,
      data: enquiry,
    });
  } catch (error) {
    next(error);
  }
};

export const rejectQuotation = async (req, res, next) => {
  try {
    const { reason = 'Quotation could not be approved at this time', adminNotes } = req.body;
    const enquiry = await ContactEnquiry.findById(req.params.id);

    if (!enquiry) {
      return res.status(404).json({ success: false, message: 'Quotation not found' });
    }

    enquiry.status = ENQUIRY_STATUS.REJECTED;
    enquiry.rejectionReason = reason;
    if (adminNotes) enquiry.internalNotes = adminNotes;
    enquiry.rejectedAt = new Date();
    await enquiry.save();

    // 1. Send customer in-app notification
    if (enquiry.customer) {
      await createNotification({
        recipient: enquiry.customer,
        title: 'Quotation Status Update',
        message: `Your quotation ${enquiry.quotationNumber ? '#' + enquiry.quotationNumber : ''} status was updated to Rejected: ${reason}`,
        type: 'enquiry',
        link: '/customer/quotations',
      });
    }

    // 2. Email customer
    await sendEmail({
      to: enquiry.email,
      subject: `Quotation Status Update - ${enquiry.quotationNumber || enquiry.subject}`,
      html: `
        <div style="font-family: Arial, sans-serif; padding: 20px; color: #111827;">
          <h2 style="color: #DC2626;">Quotation Status Update</h2>
          <p>Dear <strong>${enquiry.name}</strong>,</p>
          <p>Your quotation request ${enquiry.quotationNumber ? '#' + enquiry.quotationNumber : ''} could not be approved for the following reason:</p>
          <blockquote style="background: #FEE2E2; border-left: 4px solid #DC2626; padding: 12px; margin: 16px 0;">
            ${reason}
          </blockquote>
          <p>Please contact our sales desk for alternative part recommendations.</p>
          <p>Best regards,<br>Balumuni & Associates</p>
        </div>
      `,
    });

    res.json({
      success: true,
      message: 'Quotation status updated to rejected and customer notified',
      data: enquiry,
    });
  } catch (error) {
    next(error);
  }
};

export const getMyCustomerQuotations = async (req, res, next) => {
  try {
    const userEmail = req.user.email ? req.user.email.toLowerCase() : '';
    const userPhone = req.user.phone || '';

    const orConditions = [{ customer: req.user._id }];
    if (userEmail) {
      orConditions.push({ email: userEmail });
    }
    if (userPhone) {
      orConditions.push({ phone: userPhone });
    }

    const quotations = await ContactEnquiry.find({
      $and: [
        { $or: orConditions },
        { enquiryType: { $in: ['rfq', 'bulk_order'] } },
        { status: ENQUIRY_STATUS.APPROVED },
      ],
    }).sort({ createdAt: -1 });

    res.json({
      success: true,
      data: quotations,
    });
  } catch (error) {
    next(error);
  }
};

export const updateEnquiryStatus = async (req, res, next) => {
  try {
    const { status, internalNotes, replyMessage } = req.body;
    if (status === ENQUIRY_STATUS.APPROVED && req.user.role !== ROLES.ADMIN) {
      return res.status(403).json({ success: false, message: 'Only an administrator can approve quotations' });
    }

    const enquiry = await ContactEnquiry.findById(req.params.id);

    if (!enquiry) {
      return res.status(404).json({ success: false, message: 'Enquiry not found' });
    }

    if (status) enquiry.status = status;
    if (internalNotes !== undefined) enquiry.internalNotes = internalNotes;

    if (replyMessage) {
      enquiry.replyMessage = replyMessage;
      enquiry.repliedAt = new Date();

      // Send email to customer
      await sendEmail({
        to: enquiry.email,
        subject: `Response regarding your enquiry: ${enquiry.subject}`,
        html: `
          <div style="font-family: Arial, sans-serif; padding: 20px;">
            <p>Dear <strong>${enquiry.name}</strong>,</p>
            <p>Thank you for contacting BizZolution. Here is our response to your enquiry:</p>
            <blockquote style="background: #F1F5F9; border-left: 4px solid #2563EB; padding: 12px; margin: 16px 0;">
              ${replyMessage}
            </blockquote>
            <p>Best regards,<br>The BizZolution Support Team</p>
          </div>
        `,
      });
    }

    await enquiry.save();

    res.json({
      success: true,
      message: 'Enquiry updated successfully',
      data: enquiry,
    });
  } catch (error) {
    next(error);
  }
};

export const deleteEnquiry = async (req, res, next) => {
  try {
    const enquiry = await ContactEnquiry.findByIdAndDelete(req.params.id);
    if (!enquiry) return res.status(404).json({ success: false, message: 'Enquiry not found' });
    res.json({ success: true, message: 'Enquiry deleted successfully' });
  } catch (error) {
    next(error);
  }
};

/**
 * Admin Manually Creates Quotation
 */
export const adminCreateQuotation = async (req, res, next) => {
  try {
    const {
      name,
      email,
      phone,
      companyName,
      gstin,
      deliveryLocation,
      items = [],
      deliveryCharge = 0,
      paymentTerms = '7 DAYS CREDIT',
      deliveryTerms = 'SELF TO SRIVIL',
      notes = '',
      status = 'approved',
    } = req.body;

    if (!name || (!email && !phone)) {
      return res.status(400).json({ success: false, message: 'Please provide customer name and phone or email' });
    }

    const now = new Date();
    const month = now.getMonth() + 1;
    const year = String(now.getFullYear()).slice(-2);
    const startOfMonth = new Date(now.getFullYear(), now.getMonth(), 1);
    const countThisMonth = await ContactEnquiry.countDocuments({
      enquiryType: { $in: ['rfq', 'bulk_order'] },
      createdAt: { $gte: startOfMonth },
    });
    const monthlySequence = countThisMonth + 1;
    const quotationNumber = `${monthlySequence}/${month}/${year}`;

    // Lookup customer user if exists
    let customerId = null;
    if (email) {
      const existingUser = await User.findOne({ email: email.toLowerCase() });
      if (existingUser) customerId = existingUser._id;
    }

    const formattedItems = (items || []).map((it) => {
      const qty = Number(it.quantity) || 1;
      const mrp = Number(it.mrp) || 0;
      const disc = it.discountPercentage !== undefined ? Number(it.discountPercentage) : 48;
      const rate = it.rate !== undefined ? Number(it.rate) : Math.round(mrp * (1 - disc / 100));
      const amount = it.amount !== undefined ? Number(it.amount) : Math.round(rate * qty);
      return {
        category: it.category || 'Industrial Bearings',
        brand: it.brand || '',
        image: it.image || '',
        partNumber: it.partNumber || 'PART-001',
        name: it.name || it.partNumber || 'Industrial Part',
        description: it.description || `${it.category || ''} ${it.partNumber || ''}`.trim(),
        hsn: it.hsn || '8482',
        quantity: qty,
        mrp,
        discountPercentage: disc,
        rate,
        amount,
      };
    });

    const subtotal = roundInvoiceAmount(formattedItems.reduce((acc, it) => acc + (it.amount || 0), 0));
    const delCharge = roundInvoiceAmount(Number(deliveryCharge) || 0);
    const taxRate = 18;
    const taxAmount = roundInvoiceAmount((subtotal + delCharge) * (taxRate / 100));
    const totalAmount = roundInvoiceAmount(subtotal + delCharge + taxAmount);

    const quotation = await ContactEnquiry.create({
      name,
      email: (email || `${(phone || '').replace(/[^0-9]/g, '')}@balumuni-client.com`).toLowerCase(),
      phone: phone || '',
      subject: `Admin Generated Quotation: ${quotationNumber}`,
      message: `Quotation created manually by sales administration.\nNotes: ${notes}`,
      enquiryType: 'rfq',
      quotationNumber,
      monthlySequence,
      customer: customerId,
      companyName: companyName || '',
      gstin: gstin || '',
      deliveryLocation: deliveryLocation || '',
      brand: formattedItems[0]?.category || 'Industrial Supplies',
      partNumber: formattedItems.map((it) => it.partNumber).join(', '),
      quantity: formattedItems.reduce((acc, it) => acc + it.quantity, 0) || 1,
      targetPrice: totalAmount,
      approvedPrice: totalAmount,
      items: formattedItems,
      subtotal,
      deliveryCharge: delCharge,
      taxRate,
      taxAmount,
      totalAmount,
      paymentTerms,
      deliveryTerms,
      internalNotes: notes,
      status: status || 'approved',
      approvedAt: status === 'approved' ? new Date() : null,
    });

    res.status(201).json({
      success: true,
      message: `Quotation ENQ No: ${quotationNumber} created successfully.`,
      data: quotation,
    });
  } catch (error) {
    next(error);
  }
};

export const adminCreateManualInvoice = async (req, res, next) => {
  try {
    const {
      name,
      email,
      phone,
      companyName,
      gstin,
      deliveryLocation,
      items = [],
      deliveryCharge = 0,
      taxRate = 18,
      paymentTerms = '7 DAYS CREDIT',
      deliveryTerms = 'SELF TO SRIVIL',
      notes = '',
    } = req.body;

    const normalizedEmail = String(email || '').trim().toLowerCase() || 'sales@balumuni.com';
    if (!name || !name.trim()) {
      return res.status(400).json({
        success: false,
        message: 'Please provide the customer name.',
      });
    }

    if (!Array.isArray(items) || items.length === 0) {
      return res.status(400).json({ success: false, message: 'Add at least one invoice item.' });
    }

    const invalidItem = items.some((item) => {
      const description = String(item.description || item.name || '').trim();
      const quantity = Number(item.quantity);
      const rate = Number(item.rate);
      return !description || !Number.isFinite(quantity) || quantity <= 0 || !Number.isFinite(rate) || rate < 0;
    });
    if (invalidItem) {
      return res.status(400).json({
        success: false,
        message: 'Each item needs a description, a positive quantity, and a valid unit rate.',
      });
    }

    const deliveryAmount = Number(deliveryCharge);
    const parsedTaxRate = Number(taxRate);
    if (!Number.isFinite(deliveryAmount) || deliveryAmount < 0 || !Number.isFinite(parsedTaxRate) || parsedTaxRate < 0 || parsedTaxRate > 100) {
      return res.status(400).json({ success: false, message: 'Provide valid delivery charge and tax rate values.' });
    }

    const formattedItems = items.map((item) => {
      const description = String(item.description || item.name).trim();
      const quantity = Number(item.quantity);
      const rate = Math.round(Number(item.rate) * 100) / 100;
      const amount = Math.round(quantity * rate * 100) / 100;
      return {
        category: String(item.category || 'Manual Invoice'),
        brand: String(item.brand || ''),
        image: String(item.image || ''),
        partNumber: String(item.partNumber || ''),
        name: description,
        description,
        hsn: String(item.hsn || '8482'),
        quantity,
        mrp: rate,
        discountPercentage: 0,
        rate,
        amount,
      };
    });

    const subtotal = roundInvoiceAmount(formattedItems.reduce((sum, item) => sum + item.amount, 0));
    const roundedDelivery = roundInvoiceAmount(deliveryAmount);
    const taxAmount = roundInvoiceAmount(((subtotal + roundedDelivery) * parsedTaxRate) / 100);
    const totalAmount = roundInvoiceAmount(subtotal + roundedDelivery + taxAmount);
    const now = new Date();
    const month = now.getMonth() + 1;
    const year = String(now.getFullYear()).slice(-2);
    const startOfMonth = new Date(now.getFullYear(), now.getMonth(), 1);
    const monthlySequence = (await ContactEnquiry.countDocuments({
      enquiryType: { $in: ['rfq', 'bulk_order'] },
      createdAt: { $gte: startOfMonth },
    })) + 1;
    const invoiceNumber = `INV-MAN-${now.getFullYear()}${String(month).padStart(2, '0')}-${String(monthlySequence).padStart(4, '0')}`;
    const existingUser = await User.findOne({ email: normalizedEmail });

    const invoice = await ContactEnquiry.create({
      name: String(name).trim(),
      email: normalizedEmail,
      phone: String(phone || '').trim(),
      subject: `Manual Tax Invoice ${invoiceNumber}`,
      message: String(notes || 'Invoice created manually by an administrator.'),
      enquiryType: 'rfq',
      quotationNumber: `MAN-${monthlySequence}-${month}-${year}`,
      monthlySequence,
      customer: existingUser?._id || null,
      companyName: String(companyName || '').trim(),
      gstin: String(gstin || '').trim(),
      deliveryLocation: String(deliveryLocation || '').trim(),
      brand: 'Manual Invoice',
      partNumber: formattedItems.map((item) => item.partNumber || item.name).join(', '),
      quantity: formattedItems.reduce((sum, item) => sum + item.quantity, 0),
      targetPrice: subtotal,
      approvedPrice: totalAmount,
      items: formattedItems,
      subtotal,
      deliveryCharge: deliveryAmount,
      taxRate: parsedTaxRate,
      taxAmount,
      totalAmount,
      paymentTerms: String(paymentTerms || '7 DAYS CREDIT').trim(),
      deliveryTerms: String(deliveryTerms || 'SELF TO SRIVIL').trim(),
      invoiceGenerated: true,
      invoiceNumber,
      invoiceDate: now,
      approvedAt: now,
      status: ENQUIRY_STATUS.APPROVED,
      internalNotes: String(notes || ''),
    });

    res.status(201).json({
      success: true,
      message: `Manual invoice ${invoiceNumber} created successfully.`,
      data: invoice,
    });
  } catch (error) {
    next(error);
  }
};

/**
 * Admin Updates / Edits Quotation Details
 */
export const updateQuotation = async (req, res, next) => {
  try {
    const enquiry = await ContactEnquiry.findById(req.params.id);
    if (!enquiry) {
      return res.status(404).json({ success: false, message: 'Quotation not found' });
    }

    const {
      name,
      companyName,
      email,
      phone,
      gstin,
      deliveryLocation,
      billingName,
      billingAddress,
      billingPhone,
      billingGstin,
      subject,
      message,
      enquiryType,
      brand,
      partNumber,
      quantity,
      targetPrice,
      quotationNumber,
      enquiryNumber,
      quotationDate,
      invoiceNumber,
      invoiceDate,
      items,
      deliveryCharge,
      taxRate,
      paymentTerms,
      deliveryTerms,
      status,
      approvedPrice,
      internalNotes,
      replyMessage,
    } = req.body;

    if (name && name.trim()) enquiry.name = name.trim();
    if (companyName !== undefined) enquiry.companyName = companyName;
    if (email && email.trim()) enquiry.email = email.trim().toLowerCase();
    if (phone !== undefined) enquiry.phone = phone;
    if (gstin !== undefined) enquiry.gstin = gstin;
    if (deliveryLocation !== undefined) enquiry.deliveryLocation = deliveryLocation;
    if (billingName !== undefined) enquiry.billingName = billingName;
    if (billingAddress !== undefined) enquiry.billingAddress = billingAddress;
    if (billingPhone !== undefined) enquiry.billingPhone = billingPhone;
    if (billingGstin !== undefined) enquiry.billingGstin = billingGstin;
    if (subject !== undefined && String(subject).trim()) enquiry.subject = String(subject).trim();
    if (message !== undefined && String(message).trim()) enquiry.message = String(message).trim();
    if (enquiryType !== undefined && ['general', 'rfq', 'bulk_order', 'ticket_booking', 'travel_booking'].includes(enquiryType)) {
      enquiry.enquiryType = enquiryType;
    }
    if (brand !== undefined) enquiry.brand = String(brand).trim();
    if (partNumber !== undefined && !Array.isArray(items)) enquiry.partNumber = String(partNumber).trim();
    if (quantity !== undefined && !Array.isArray(items)) {
      const parsedQty = Number(quantity);
      if (Number.isFinite(parsedQty) && parsedQty >= 0) enquiry.quantity = parsedQty;
    }
    if (targetPrice !== undefined && !Array.isArray(items)) {
      const parsedTarget = Number(targetPrice);
      if (Number.isFinite(parsedTarget) && parsedTarget >= 0) enquiry.targetPrice = parsedTarget;
    }
    if (quotationNumber !== undefined) enquiry.quotationNumber = quotationNumber;
    if (enquiryNumber !== undefined) enquiry.enquiryNumber = enquiryNumber;
    if (quotationDate !== undefined) {
      enquiry.quotationDate = quotationDate ? new Date(quotationDate) : null;
    }
    if (invoiceNumber !== undefined) {
      enquiry.invoiceNumber = invoiceNumber;
      if (invoiceNumber && !enquiry.invoiceGenerated) {
        enquiry.invoiceGenerated = true;
      }
    }
    if (invoiceDate !== undefined) {
      enquiry.invoiceDate = invoiceDate ? new Date(invoiceDate) : null;
    }
    if (paymentTerms !== undefined) enquiry.paymentTerms = paymentTerms;
    if (deliveryTerms !== undefined) enquiry.deliveryTerms = deliveryTerms;
    if (internalNotes !== undefined) enquiry.internalNotes = internalNotes;
    if (replyMessage !== undefined) enquiry.replyMessage = replyMessage;

    if (status && Object.values(ENQUIRY_STATUS).includes(status)) {
      enquiry.status = status;
      if (status === 'approved' && !enquiry.approvedAt) {
        enquiry.approvedAt = new Date();
      }
    }

    if (Array.isArray(items)) {
      enquiry.items = items.map((it) => {
        const qty = Number(it.quantity) || 1;
        const mrp = Number(it.mrp) || 0;
        const disc = it.discountPercentage !== undefined ? Number(it.discountPercentage) : 48;
        const rate = it.rate !== undefined ? Number(it.rate) : Math.round(mrp * (1 - disc / 100));
        const amount = it.amount !== undefined ? Number(it.amount) : Math.round(rate * qty);
        return {
          category: it.category || '',
          brand: it.brand || '',
          image: it.image || '',
          partNumber: it.partNumber || '',
          name: it.name || it.description || it.partNumber || '',
          description: it.description || it.name || `${it.category || ''} ${it.partNumber || ''}`.trim(),
          hsn: it.hsn || '8482',
          quantity: qty,
          mrp,
          discountPercentage: disc,
          rate,
          amount,
        };
      });

      const subtotal = roundInvoiceAmount(enquiry.items.reduce((acc, it) => acc + (it.amount || 0), 0));
      const delCharge = roundInvoiceAmount(deliveryCharge !== undefined ? Number(deliveryCharge) : (enquiry.deliveryCharge || 0));
      const tRate = taxRate !== undefined ? Number(taxRate) : (enquiry.taxRate || 18);
      const taxAmount = roundInvoiceAmount((subtotal + delCharge) * (tRate / 100));
      const totalAmount = roundInvoiceAmount(subtotal + delCharge + taxAmount);

      enquiry.subtotal = subtotal;
      enquiry.deliveryCharge = delCharge;
      enquiry.taxRate = tRate;
      enquiry.taxAmount = taxAmount;
      enquiry.totalAmount = totalAmount;
      enquiry.approvedPrice = totalAmount;
      enquiry.partNumber = enquiry.items.map((i) => i.partNumber || i.name).filter(Boolean).join(', ');
      enquiry.quantity = enquiry.items.reduce((acc, it) => acc + it.quantity, 0) || 1;
    } else if (deliveryCharge !== undefined || taxRate !== undefined) {
      const delCharge = roundInvoiceAmount(deliveryCharge !== undefined ? Number(deliveryCharge) : (enquiry.deliveryCharge || 0));
      const tRate = taxRate !== undefined ? Number(taxRate) : (enquiry.taxRate || 18);
      const subtotal = roundInvoiceAmount(enquiry.subtotal || 0);
      enquiry.deliveryCharge = delCharge;
      enquiry.taxRate = tRate;
      enquiry.taxAmount = roundInvoiceAmount((subtotal + delCharge) * (tRate / 100));
      enquiry.totalAmount = roundInvoiceAmount(subtotal + delCharge + enquiry.taxAmount);
    }

    if (approvedPrice !== undefined && !Array.isArray(items)) {
      enquiry.approvedPrice = Number(approvedPrice);
    }

    await enquiry.save();

    res.json({
      success: true,
      message: 'Quotation details updated successfully',
      data: enquiry,
    });
  } catch (error) {
    next(error);
  }
};

/**
 * Admin Generates Invoice from an Existing Quotation
 */
export const generateInvoiceFromQuotation = async (req, res, next) => {
  try {
    const enquiry = await ContactEnquiry.findById(req.params.id);
    if (!enquiry) {
      return res.status(404).json({ success: false, message: 'Quotation not found' });
    }

    if (enquiry.invoiceGenerated && enquiry.invoiceNumber) {
      return res.json({
        success: true,
        alreadyGenerated: true,
        message: `Invoice #${enquiry.invoiceNumber} already exists for Quotation #${enquiry.quotationNumber || enquiry.enquiryNumber}.`,
        data: enquiry,
      });
    }

    const sourceEnqNo = (enquiry.enquiryNumber || enquiry.quotationNumber || '1').trim();
    const cleanNum = sourceEnqNo.replace(/\//g, '-');
    let invoiceNumber = `INV-${cleanNum}`;
    let dupSuffix = 1;
    while (await ContactEnquiry.exists({ _id: { $ne: enquiry._id }, invoiceNumber })) {
      invoiceNumber = `INV-${cleanNum}-${dupSuffix++}`;
    }

    // Round totals consistently using floor/ceil rule before finalizing invoice
    if (Array.isArray(enquiry.items) && enquiry.items.length > 0) {
      enquiry.items = enquiry.items.map((it) => {
        const qty = Number(it.quantity) || 1;
        const rate = roundInvoiceAmount(it.rate || 0);
        const amount = roundInvoiceAmount(it.amount || rate * qty);
        return { ...(it.toObject ? it.toObject() : it), rate, amount };
      });
      enquiry.subtotal = roundInvoiceAmount(enquiry.items.reduce((acc, it) => acc + (it.amount || 0), 0));
    } else if (enquiry.subtotal) {
      enquiry.subtotal = roundInvoiceAmount(enquiry.subtotal);
    }
    enquiry.deliveryCharge = roundInvoiceAmount(enquiry.deliveryCharge || 0);
    const tRate = Number(enquiry.taxRate) || 18;
    enquiry.taxAmount = roundInvoiceAmount((enquiry.subtotal + enquiry.deliveryCharge) * (tRate / 100));
    enquiry.totalAmount = roundInvoiceAmount(enquiry.subtotal + enquiry.deliveryCharge + enquiry.taxAmount);
    enquiry.approvedPrice = enquiry.totalAmount;

    enquiry.invoiceGenerated = true;
    enquiry.invoiceNumber = invoiceNumber;
    if (!enquiry.invoiceDate) {
      enquiry.invoiceDate = new Date();
    }
    if (enquiry.status !== ENQUIRY_STATUS.APPROVED) {
      enquiry.status = ENQUIRY_STATUS.APPROVED;
      if (!enquiry.approvedAt) enquiry.approvedAt = new Date();
    }
    await enquiry.save();

    res.json({
      success: true,
      message: `Invoice #${invoiceNumber} successfully generated from Quotation #${enquiry.quotationNumber || enquiry.enquiryNumber}.`,
      data: enquiry,
    });
  } catch (error) {
    next(error);
  }
};

/**
 * Send Quotation Email to Customer (with optional PDF attachment)
 */
export const sendQuotationEmail = async (req, res, next) => {
  try {
    const enquiry = await ContactEnquiry.findById(req.params.id);
    if (!enquiry) {
      return res.status(404).json({ success: false, message: 'Quotation not found' });
    }

    const { recipientEmail, customSubject, customMessage, pdfBase64, isInvoice = false } = req.body;
    const targetEmail = recipientEmail || enquiry.email;

    if (!targetEmail || !targetEmail.includes('@')) {
      return res.status(400).json({ success: false, message: 'Valid recipient email address is required' });
    }

    const docType = isInvoice ? 'Tax Invoice' : 'Quotation';
    const docNumber = isInvoice
      ? (enquiry.invoiceNumber || `INV-${enquiry.quotationNumber?.replace(/\//g, '-')}`)
      : `ENQ No: ${enquiry.quotationNumber || 'N/A'}`;

    const attachments = [];
    const pdfBuffer = pdfBase64
      ? Buffer.from(pdfBase64.replace(/^data:application\/pdf(?:;[^,]*)?;base64,/i, ''), 'base64')
      : await generateQuotationPdf(enquiry, { mode: isInvoice ? 'invoice' : 'quotation' });
    const attachmentNum = isInvoice
      ? (enquiry.invoiceNumber || enquiry.quotationNumber || 'Doc')
      : (enquiry.quotationNumber || 'Doc');
    attachments.push({
      filename: `${docType.replace(/\s+/g, '_')}_${String(attachmentNum).replace(/\//g, '-')}.pdf`,
      content: pdfBuffer,
      contentType: 'application/pdf',
    });

    const subject = customSubject || `Official ${docType} ${docNumber} - Balumuni and Associates`;
    const htmlBody = `
      <div style="font-family: Arial, sans-serif; max-width: 650px; margin: 0 auto; color: #0F172A; border: 1px solid #CBD5E1; border-radius: 12px; overflow: hidden;">
        <div style="background: #1E3A8A; color: white; padding: 20px; text-align: center;">
          <h1 style="margin: 0; font-size: 20px; text-transform: uppercase; letter-spacing: 1px;">BALUMUNI AND ASSOCIATES</h1>
          <p style="margin: 4px 0 0; font-size: 12px; color: #93C5FD;">Industrial Power Transmission & Bearings</p>
          <p style="margin: 2px 0 0; font-size: 11px; color: #FCD34D;">GSTIN: 33HONPK5547G2ZK | Srivilliputtur, Tamil Nadu</p>
        </div>
        <div style="padding: 24px;">
          <p style="font-size: 14px; margin-top: 0;">Dear <strong>${enquiry.name || 'Valued Client'}</strong>,</p>
          <p style="font-size: 13px; line-height: 1.6; color: #334155;">
            ${customMessage || `Please find attached your official ${docType} <strong>${docNumber}</strong> from Balumuni and Associates.`}
          </p>
          <div style="background: #F8FAFC; border: 1px solid #E2E8F0; border-radius: 8px; padding: 16px; margin: 16px 0;">
            <p style="margin: 0 0 8px; font-size: 13px;"><strong>${docType} Details:</strong></p>
            <table style="width: 100%; font-size: 12px; border-collapse: collapse;">
              <tr><td style="padding: 4px 0; color: #64748B;">Document Number:</td><td style="font-weight: bold;">${docNumber}</td></tr>
              <tr><td style="padding: 4px 0; color: #64748B;">Total Amount:</td><td style="font-weight: bold; font-size: 14px; color: #1E3A8A;">₹${enquiry.totalAmount || enquiry.approvedPrice || enquiry.targetPrice || 0}</td></tr>
              <tr><td style="padding: 4px 0; color: #64748B;">Delivery Terms:</td><td>${enquiry.deliveryTerms || 'SELF TO SRIVIL'}</td></tr>
              <tr><td style="padding: 4px 0; color: #64748B;">Payment Terms:</td><td>${enquiry.paymentTerms || '7 DAYS CREDIT'}</td></tr>
            </table>
          </div>
          <p style="font-size: 12px; color: #64748B;">Official PDF document is attached for your records and procurement approval.</p>
          <p style="font-size: 13px; font-weight: bold; color: #7D0038; margin: 20px 0 8px;">உங்கள் நம்பிக்கையில் எங்கள் பயணம்!</p>
          <p style="font-size: 12px; color: #0F172A; margin: 0;">Warm regards,<br><strong>Balumuni and Associates</strong><br>Phone: +91 74184 23238<br>Email: balumuniandassociates@gmail.com</p>
        </div>
      </div>
    `;

    const emailResult = await sendEmail({
      to: targetEmail,
      subject,
      html: htmlBody,
      attachments,
    });

    res.json({
      success: true,
      message: `Email with ${docType} PDF successfully sent to ${targetEmail}`,
      emailResult,
    });
  } catch (error) {
    next(error);
  }
};

/**
 * Get Comprehensive Quotation Stats for Dashboard & Overview
 */
export const getQuotationStats = async (req, res, next) => {
  try {
    const now = new Date();
    const startOfMonth = new Date(now.getFullYear(), now.getMonth(), 1);

    const [totalQuotations, thisMonthTotal, approvedCount, pendingCount, invoiceGeneratedCount] = await Promise.all([
      ContactEnquiry.countDocuments({ enquiryType: { $in: ['rfq', 'bulk_order'] } }),
      ContactEnquiry.countDocuments({
        enquiryType: { $in: ['rfq', 'bulk_order'] },
        createdAt: { $gte: startOfMonth },
      }),
      ContactEnquiry.countDocuments({
        enquiryType: { $in: ['rfq', 'bulk_order'] },
        status: 'approved',
      }),
      ContactEnquiry.countDocuments({
        enquiryType: { $in: ['rfq', 'bulk_order'] },
        status: 'new',
      }),
      ContactEnquiry.countDocuments({
        enquiryType: { $in: ['rfq', 'bulk_order'] },
        invoiceGenerated: true,
      }),
    ]);

    res.json({
      success: true,
      data: {
        totalQuotations,
        thisMonthTotal,
        approvedCount,
        pendingCount,
        invoiceGeneratedCount,
      },
    });
  } catch (error) {
    next(error);
  }
};
