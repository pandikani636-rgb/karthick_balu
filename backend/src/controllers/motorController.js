import { MotorEntry } from '../models/MotorEntry.js';
import { notifyAdmins } from '../services/notificationService.js';

const normalizeMaterialValue = (val) => {
  const s = String(val || '').trim();
  if (/^iron$/i.test(s) || /^cast\s*iron$/i.test(s)) return 'Cast Iron';
  if (/^alumin(i)?um$/i.test(s)) return 'Aluminium';
  return s;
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
      customerName = '',
      customerPhone = '',
      customerEmail = '',
      notes = '',
    } = req.body;

    const resolvedMaterial = normalizeMaterialValue(material || cast);

    if (!type || !efficiency || !pole || !rpm || !resolvedMaterial || !ip || !frame || !frameLength) {
      return res.status(400).json({
        success: false,
        message: 'Please fill in all required motor fields: Type, Efficiency, Pole, RPM, Material, IP, Frame, and Frame Length.',
      });
    }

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
      quantity: Math.max(1, Number(quantity) || 1),
      customerName: String(customerName || req.user?.name || '').trim(),
      customerPhone: String(customerPhone || req.user?.phone || '').trim(),
      customerEmail: String(customerEmail || req.user?.email || '').trim().toLowerCase(),
      notes: String(notes || '').trim(),
      submittedBy: req.user?._id || null,
    });

    await notifyAdmins({
      title: `New Motor Entry (${entry.type} • ${entry.efficiency})`,
      message: `${entry.customerName || 'User'} submitted motor specs: ${entry.pole} Pole, ${entry.rpm} RPM, ${entry.material}, IP ${entry.ip}, ${entry.frame} Frame (${entry.frameLength}).`,
      type: 'enquiry',
      link: '/admin/motors',
    }).catch(() => {});

    res.status(201).json({
      success: true,
      message: 'Motor details submitted successfully.',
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
        { customerName: { $regex: search, $options: 'i' } },
        { customerPhone: { $regex: search, $options: 'i' } },
        { customerEmail: { $regex: search, $options: 'i' } },
        { ratingValue: { $regex: search, $options: 'i' } },
      ];
    }

    const entries = await MotorEntry.find(query)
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
