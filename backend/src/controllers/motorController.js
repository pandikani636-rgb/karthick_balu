import { MotorEntry } from '../models/MotorEntry.js';
import { ContactEnquiry } from '../models/ContactEnquiry.js';
import { notifyAdmins } from '../services/notificationService.js';
import { buildUniqueEnquiryRef } from './enquiryController.js';
import { ensureCustomerInDirectory } from '../services/customerDirectoryService.js';
import { ENQUIRY_STATUS, ROLES } from '../config/constants.js';

const normalizeMaterialValue = (val) => {
  const s = String(val || '').trim();
  if (/^iron$/i.test(s) || /^cast\s*iron$/i.test(s)) return 'Cast Iron';
  if (/^alumin(i)?um$/i.test(s)) return 'Aluminium';
  return s;
};

const buildMotorSummaryDetails = (entry) => ({
  brand: entry.brand || '',
  type: entry.type || '',
  efficiency: entry.efficiency || '',
  pole: entry.pole || '',
  rpm: entry.rpm || '',
  material: entry.material || '',
  ip: entry.ip || '',
  frame: entry.frame || '',
  frameLength: entry.frameLength || '',
  ratingValue: entry.ratingValue || '',
  quantity: entry.quantity || 1,
  notes: entry.notes || '',
});

const buildMotorDescription = (entry) => {
  const parts = [
    entry.brand ? `Brand: ${entry.brand}` : '',
    `Type: ${entry.type}`,
    entry.ratingValue ? `Rating: ${entry.ratingValue}` : '',
    `Efficiency: ${entry.efficiency}`,
    `Pole: ${entry.pole}`,
    `RPM: ${entry.rpm}`,
    `Material: ${entry.material}`,
    `IP: ${entry.ip}`,
    `Frame: ${entry.frame}`,
    `Frame Length: ${entry.frameLength}`,
    `Qty: ${entry.quantity || 1}`,
  ].filter(Boolean);
  return parts.join(' | ');
};

export const createMotorEntry = async (req, res, next) => {
  try {
    const {
      brand = '',
      type,
      efficiency,
      pole,
      rpm,
      material,
      cast,
      ip,
      frame,
      frameLength,
      ratingValue = '',
      quantity = 1,
      companyName = '',
      customerName = '',
      customerPhone = '',
      customerEmail = '',
      notes = '',
    } = req.body;

    const resolvedMaterial = normalizeMaterialValue(material || cast);

    if (!type || !efficiency || !pole || !rpm || !resolvedMaterial || !ip || !frame || !frameLength) {
      return res.status(400).json({
        success: false,
        message: 'Please fill in all motor fields: Type, Efficiency, Pole, RPM, Material, IP, Frame, and Frame Length.',
      });
    }

    const finalQty = Math.max(1, Number(quantity) || 1);
    const finalCustomerName = String(customerName || req.user?.name || '').trim();
    const finalCompanyName = String(companyName || req.user?.companyName || '').trim();
    const finalPhone = String(customerPhone || req.user?.phone || '').trim();
    const finalEmail = String(customerEmail || req.user?.email || '').trim().toLowerCase();

    const entry = await MotorEntry.create({
      brand: String(brand || '').trim(),
      type: String(type).trim(),
      efficiency: String(efficiency).trim(),
      pole: String(pole).trim(),
      rpm: String(rpm).trim(),
      material: resolvedMaterial,
      ip: String(ip).trim(),
      frame: String(frame).trim(),
      frameLength: String(frameLength).trim(),
      ratingValue: String(ratingValue || '').trim(),
      quantity: finalQty,
      companyName: finalCompanyName,
      customerName: finalCustomerName,
      customerPhone: finalPhone,
      customerEmail: finalEmail,
      notes: String(notes || '').trim(),
      submittedBy: req.user?._id || null,
    });

    // Automatically sync to Enquiry & Quotation so uploaded motor data appears in Admin Quotation Page
    try {
      const refNums = await buildUniqueEnquiryRef(true);
      const motorDesc = buildMotorDescription(entry);
      const partLabel = `${entry.brand ? `${entry.brand} ` : ''}Motor ${entry.ratingValue || entry.type} ${entry.efficiency} ${entry.pole}P ${entry.frameLength}`.trim();
      const fallbackPhoneDigits = finalPhone.replace(/[^0-9]/g, '');
      const safeEmail =
        finalEmail && finalEmail.includes('@')
          ? finalEmail
          : fallbackPhoneDigits
          ? `${fallbackPhoneDigits}@motor-enquiry.balumuni.com`
          : `motor-${entry._id}@balumuni.com`;

      let customerId = req.user && req.user.role === ROLES.CUSTOMER ? req.user._id : null;
      let customerType = 'new';
      const customerDoc = await ensureCustomerInDirectory({
        name: finalCustomerName || finalCompanyName || 'Motor Customer',
        email: finalEmail || '',
        phone: finalPhone,
        companyName: finalCompanyName,
      }).catch(() => null);
      if (customerDoc && customerDoc.role === ROLES.CUSTOMER) {
        customerId = customerDoc._id;
        customerType = customerDoc.isNewUser === false ? 'existing' : 'new';
      }

      const linkedEnquiry = await ContactEnquiry.create({
        name: finalCustomerName || finalCompanyName || 'Motor Customer',
        email: safeEmail,
        phone: finalPhone,
        companyName: finalCompanyName,
        subject: `Motor Request: ${partLabel}`,
        message: `${motorDesc}${entry.notes ? `\nNotes: ${entry.notes}` : ''}`,
        enquiryType: 'rfq',
        enquiryNumber: refNums.enquiryNumber,
        quotationNumber: refNums.quotationNumber,
        quotationDate: new Date(),
        monthlySequence: refNums.monthlySequence,
        hasQuotation: true,
        enquiryDeleted: false,
        quotationDeleted: false,
        invoiceDeleted: false,
        customer: customerId,
        customerType,
        brand: entry.brand || 'Motors',
        partNumber: partLabel,
        quantity: finalQty,
        items: [
          {
            category: 'Motors',
            brand: entry.brand || 'Motors',
            partNumber: partLabel,
            name: `Motor (${entry.type} • ${entry.efficiency})`,
            description: motorDesc,
            hsn: '8501',
            quantity: finalQty,
            mrp: 0,
            discountPercentage: 0,
            rate: 0,
            amount: 0,
          },
        ],
        motorEntry: entry._id,
        motorDetails: buildMotorSummaryDetails(entry),
        internalNotes: entry.notes || '',
        status: ENQUIRY_STATUS.NEW,
      });

      entry.linkedEnquiry = linkedEnquiry._id;
      entry.quotationNumber = linkedEnquiry.quotationNumber;
      entry.enquiryNumber = linkedEnquiry.enquiryNumber;
      await entry.save();
    } catch (syncErr) {
      console.error('[Motor -> Quotation Sync Warning]', syncErr.message);
    }

    await notifyAdmins({
      title: `New Motor Entry (${entry.type} • ${entry.efficiency})`,
      message: `${entry.customerName || entry.companyName || 'User'} submitted motor specs: ${entry.pole} Pole, ${entry.rpm} RPM, ${entry.material}, IP ${entry.ip}, ${entry.frame} Frame (${entry.frameLength}).${entry.quotationNumber ? ` Quotation: ${entry.quotationNumber}` : ''}`,
      type: 'enquiry',
      link: '/admin/quotations',
    }).catch(() => {});

    res.status(201).json({
      success: true,
      message: 'Motor details submitted successfully and added to Quotations.',
      data: entry,
    });
  } catch (error) {
    next(error);
  }
};

export const getMotorEntries = async (req, res, next) => {
  try {
    const { search, type, efficiency, material, cast, frame, status, limit = 200 } = req.query;
    const query = {};

    if (type) query.type = type;
    if (efficiency) query.efficiency = efficiency;
    const filterMat = normalizeMaterialValue(material || cast);
    if (filterMat) query.material = filterMat;
    if (frame) query.frame = frame;
    if (status) query.status = status;

    if (search) {
      query.$or = [
        { brand: { $regex: search, $options: 'i' } },
        { ip: { $regex: search, $options: 'i' } },
        { frameLength: { $regex: search, $options: 'i' } },
        { companyName: { $regex: search, $options: 'i' } },
        { customerName: { $regex: search, $options: 'i' } },
        { customerPhone: { $regex: search, $options: 'i' } },
        { customerEmail: { $regex: search, $options: 'i' } },
        { ratingValue: { $regex: search, $options: 'i' } },
        { quotationNumber: { $regex: search, $options: 'i' } },
        { enquiryNumber: { $regex: search, $options: 'i' } },
      ];
    }

    const entries = await MotorEntry.find(query)
      .populate('linkedEnquiry', 'quotationNumber enquiryNumber status invoiceGenerated invoiceNumber')
      .sort({ createdAt: -1 })
      .limit(Number(limit) || 200);

    res.json({
      success: true,
      data: entries,
    });
  } catch (error) {
    next(error);
  }
};

export const updateMotorEntry = async (req, res, next) => {
  try {
    const entry = await MotorEntry.findById(req.params.id);
    if (!entry) {
      return res.status(404).json({ success: false, message: 'Motor entry not found.' });
    }

    const allowed = [
      'brand',
      'type',
      'efficiency',
      'pole',
      'rpm',
      'material',
      'ip',
      'frame',
      'frameLength',
      'ratingValue',
      'quantity',
      'companyName',
      'customerName',
      'customerPhone',
      'customerEmail',
      'notes',
      'status',
    ];
    allowed.forEach((field) => {
      if (req.body[field] !== undefined) {
        if (field === 'quantity') entry[field] = Math.max(1, Number(req.body[field]) || 1);
        else if (field === 'customerEmail') entry[field] = String(req.body[field] || '').trim().toLowerCase();
        else if (field === 'material') entry[field] = normalizeMaterialValue(req.body[field]);
        else entry[field] = String(req.body[field] || '').trim();
      }
    });
    if (req.body.material === undefined && req.body.cast !== undefined) {
      entry.material = normalizeMaterialValue(req.body.cast);
    }

    await entry.save();

    // Sync updates to linked ContactEnquiry / Quotation if present
    if (entry.linkedEnquiry) {
      try {
        const linked = await ContactEnquiry.findById(entry.linkedEnquiry);
        if (linked) {
          const motorDesc = buildMotorDescription(entry);
          const partLabel = `${entry.brand ? `${entry.brand} ` : ''}Motor ${entry.ratingValue || entry.type} ${entry.efficiency} ${entry.pole}P ${entry.frameLength}`.trim();
          if (entry.customerName) linked.name = entry.customerName;
          if (entry.companyName !== undefined) linked.companyName = entry.companyName;
          if (entry.customerPhone !== undefined) linked.phone = entry.customerPhone;
          if (entry.customerEmail && entry.customerEmail.includes('@')) linked.email = entry.customerEmail;
          linked.brand = entry.brand || 'Motors';
          linked.partNumber = partLabel;
          linked.quantity = entry.quantity || 1;
          linked.subject = `Motor Request: ${partLabel}`;
          linked.message = `${motorDesc}${entry.notes ? `\nNotes: ${entry.notes}` : ''}`;
          linked.motorDetails = buildMotorSummaryDetails(entry);
          if (Array.isArray(linked.items) && linked.items.length === 1 && linked.items[0].category === 'Motors') {
            linked.items[0].brand = entry.brand || 'Motors';
            linked.items[0].partNumber = partLabel;
            linked.items[0].name = `Motor (${entry.type} • ${entry.efficiency})`;
            linked.items[0].description = motorDesc;
            linked.items[0].quantity = entry.quantity || 1;
          }
          await linked.save();
        }
      } catch (syncErr) {
        console.warn('[Motor Update Sync Warning]', syncErr.message);
      }
    }

    res.json({
      success: true,
      message: 'Motor entry updated successfully.',
      data: entry,
    });
  } catch (error) {
    next(error);
  }
};

export const deleteMotorEntry = async (req, res, next) => {
  try {
    const entry = await MotorEntry.findByIdAndDelete(req.params.id);
    if (!entry) {
      return res.status(404).json({ success: false, message: 'Motor entry not found.' });
    }
    res.json({
      success: true,
      message: 'Motor entry deleted successfully.',
    });
  } catch (error) {
    next(error);
  }
};
