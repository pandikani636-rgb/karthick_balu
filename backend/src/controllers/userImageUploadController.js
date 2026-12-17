import { UserImageUpload } from '../models/UserImageUpload.js';
import { ContactEnquiry } from '../models/ContactEnquiry.js';
import { processUploadedFile } from '../middleware/upload.js';
import { notifyAdmins, createNotification } from '../services/notificationService.js';

const getBusinessKeyFromBrand = (brand) => {
  const normalizedBrand = String(brand || '').toLowerCase().replace(/[^a-z]/g, '');
  if (normalizedBrand === 'santhigears' || normalizedBrand === 'shanthigears') {
    return 'santhi-gears';
  }
  if (normalizedBrand === 'vigneshgears' || normalizedBrand === 'vignesshgears') {
    return 'vignesh-gears';
  }
  return 'other';
};

export const uploadUserImage = async (req, res, next) => {
  try {
    if (!req.file) {
      return res.status(400).json({ success: false, message: 'Please upload an image file.' });
    }

    const {
      name = '',
      companyName = '',
      customerName = '',
      contactPerson = '',
      customerEmail = '',
      email = '',
      customerPhone = '',
      phone = '',
      city = '',
      location = '',
      gstNumber = '',
      businessKey = '',
      brand = '',
      quantity = 1,
      partNumber = '',
      partNotes = '',
      notes = '',
      width,
      height,
    } = req.body;

    // Validate 20 Megapixels maximum limit
    const imgWidth = Number(width) || 0;
    const imgHeight = Number(height) || 0;
    const totalPixels = imgWidth * imgHeight;
    const megapixels = totalPixels > 0 ? Math.round((totalPixels / 1000000) * 10) / 10 : 0;

    if (totalPixels > 20000000) {
      return res.status(400).json({
        success: false,
        message: `Image resolution exceeds maximum allowed limit of 20 Megapixels. Uploaded: ${megapixels} MP (${imgWidth}x${imgHeight}px).`,
      });
    }

    const brandBusinessKey = getBusinessKeyFromBrand(brand);
    const uploadBusinessKey = businessKey || brandBusinessKey;
    if (!['santhi-gears', 'vignesh-gears', 'other'].includes(uploadBusinessKey)) {
      return res.status(400).json({ success: false, message: 'Please select a valid gear type.' });
    }
    if (uploadBusinessKey !== brandBusinessKey) {
      return res.status(400).json({ success: false, message: 'Gear type must match the selected brand.' });
    }

    const uploadQuantity = Number(quantity);
    if (!Number.isInteger(uploadQuantity) || uploadQuantity < 1) {
      return res.status(400).json({ success: false, message: 'Quantity must be a whole number greater than zero.' });
    }

    const fileUrl = await processUploadedFile(req.file, req);

    const personName = name || contactPerson || customerName || (req.user ? req.user.name : 'Guest Customer');
    const userEmail = email || customerEmail || (req.user ? req.user.email : '');
    const userPhone = phone || customerPhone || (req.user ? req.user.phone : '');
    const loc = location || city || 'Srivilliputtur / Tamil Nadu';
    const noteText = notes || partNotes || '';

    const record = await UserImageUpload.create({
      user: req.user ? req.user._id : null,
      companyName: companyName.trim(),
      businessKey: uploadBusinessKey,
      brand: brand.trim(),
      quantity: uploadQuantity,
      partNumber: partNumber.trim(),
      customerName: personName,
      contactPerson: personName,
      customerEmail: userEmail,
      customerPhone: userPhone,
      gstNumber: gstNumber.trim(),
      city: loc,
      imageUrl: fileUrl,
      originalFileName: req.file.originalname,
      fileSize: req.file.size,
      dimensions: {
        width: imgWidth,
        height: imgHeight,
        megapixels,
      },
      status: 'pending',
      partNotes: noteText,
    });

    // Notify administrators safely
    try {
      await notifyAdmins({
        title: 'New User Part Image Upload',
        message: `${personName} uploaded a part specification photo (${megapixels > 0 ? megapixels + ' MP' : req.file.originalname}) from ${loc}.`,
        type: 'system',
        link: '/admin/user-uploads',
      });
    } catch (notifErr) {
      console.warn('[Notification Error]:', notifErr.message);
    }

    res.status(201).json({
      success: true,
      message: 'Part image uploaded and verified successfully.',
      data: record,
    });
  } catch (error) {
    next(error);
  }
};

export const getMyUserUploads = async (req, res, next) => {
  try {
    const uploads = await UserImageUpload.find({ user: req.user._id })
      .sort({ createdAt: -1 })
      .select('user imageUrl originalFileName status createdAt');

    res.json({ success: true, data: uploads });
  } catch (error) {
    next(error);
  }
};

export const getPublicGearImages = async (req, res, next) => {
  try {
    const { businessKey } = req.params;
    if (!['santhi-gears', 'vignesh-gears'].includes(businessKey)) {
      return res.status(404).json({ success: false, message: 'Gear business page not found.' });
    }

    const uploads = await UserImageUpload.find({ businessKey, isPublic: true })
      .sort({ createdAt: -1 })
      .limit(24)
      .select('imageUrl createdAt')
      .lean();

    res.json({
      success: true,
      data: uploads.map(({ _id, imageUrl, createdAt }) => ({ _id, imageUrl, createdAt })),
    });
  } catch (error) {
    next(error);
  }
};

export const getAdminUserUploads = async (req, res, next) => {
  try {
    const { status, city, search, businessKey, page = 1, limit = 50 } = req.query;
    const query = {};
    const andConditions = [];

    if (status && status !== 'all') {
      query.status = status;
    }

    if (businessKey && !['santhi-gears', 'vignesh-gears', 'other'].includes(businessKey)) {
      return res.status(400).json({ success: false, message: 'Please select a valid gear type filter.' });
    }

    if (businessKey === 'other') {
      andConditions.push({
        $or: [{ businessKey: 'other' }, { businessKey: { $exists: false } }],
      });
    } else if (businessKey) {
      query.businessKey = businessKey;
    }

    if (city && city !== 'all') {
      query.city = { $regex: city, $options: 'i' };
    }

    if (search) {
      andConditions.push({ $or: [
        { customerName: { $regex: search, $options: 'i' } },
        { customerEmail: { $regex: search, $options: 'i' } },
        { customerPhone: { $regex: search, $options: 'i' } },
        { city: { $regex: search, $options: 'i' } },
        { partNotes: { $regex: search, $options: 'i' } },
      ] });
    }

    if (andConditions.length) {
      query.$and = andConditions;
    }

    const pageNum = parseInt(page, 10) || 1;
    const limitNum = parseInt(limit, 10) || 50;
    const skip = (pageNum - 1) * limitNum;

    const [uploads, total, enquiriesWithImages] = await Promise.all([
      UserImageUpload.find(query).populate('user', 'name email phone avatar').sort({ createdAt: -1 }).skip(skip).limit(limitNum),
      UserImageUpload.countDocuments(query),
      ContactEnquiry.find({ 'customerImages.0': { $exists: true } }).sort({ createdAt: -1 }).limit(30),
    ]);

    // Format any customerImages from ContactEnquiry into unified upload cards
    const mappedEnquiryUploads = [];
    enquiriesWithImages.forEach((eq) => {
      (eq.customerImages || []).forEach((cImg, idx) => {
        mappedEnquiryUploads.push({
          _id: `${eq._id}_img_${idx}`,
          customerName: eq.name,
          contactPerson: eq.name,
          customerEmail: eq.email,
          customerPhone: eq.phone,
          companyName: eq.companyName,
          city: eq.deliveryLocation || 'Srivilliputtur',
          imageUrl: cImg.url,
          originalFileName: cImg.filename || `Quotation-Photo-${eq.quotationNumber || 'RFQ'}.jpg`,
          partNotes: `Quotation #${eq.quotationNumber || 'N/A'}: ${eq.partNumber || eq.subject || 'Industrial component spec'}`,
          status: eq.status === 'approved' ? 'reviewed' : 'pending',
          businessKey: getBusinessKeyFromBrand(eq.brand),
          brand: eq.brand || '',
          quantity: eq.quantity || 1,
          partNumber: eq.partNumber || '',
          createdAt: cImg.uploadedAt || eq.createdAt,
          quotationId: eq._id,
        });
      });
    });

    // Merge direct UserImageUpload records with Enquiry customer images
    const filteredEnquiryUploads = businessKey
      ? mappedEnquiryUploads.filter((upload) => upload.businessKey === businessKey)
      : mappedEnquiryUploads;
    const combinedUploads = [...uploads, ...filteredEnquiryUploads].sort(
      (a, b) => new Date(b.createdAt) - new Date(a.createdAt)
    );

    res.json({
      success: true,
      data: combinedUploads,
      pagination: {
        total: total + filteredEnquiryUploads.length,
        page: pageNum,
        pages: Math.ceil((total + filteredEnquiryUploads.length) / limitNum),
        limit: limitNum,
      },
    });
  } catch (error) {
    next(error);
  }
};

export const updateUserUploadStatus = async (req, res, next) => {
  try {
    const { status, adminNotes, quotedAmount, isPublic } = req.body;
    const record = await UserImageUpload.findById(req.params.id);

    if (!record) {
      return res.status(404).json({ success: false, message: 'Upload record not found' });
    }

    if (isPublic !== undefined) {
      if (typeof isPublic !== 'boolean') {
        return res.status(400).json({ success: false, message: 'Public display approval must be true or false.' });
      }
      if (isPublic && !['santhi-gears', 'vignesh-gears'].includes(record.businessKey)) {
        return res.status(400).json({ success: false, message: 'Only Santhi Gears or Vignesh Gears photos can be published.' });
      }
      if (isPublic && (status || record.status) === 'rejected') {
        return res.status(400).json({ success: false, message: 'Rejected photos cannot be published.' });
      }
      record.isPublic = isPublic;
    }

    if (status) record.status = status;
    if (adminNotes !== undefined) record.adminNotes = adminNotes;
    if (quotedAmount !== undefined) record.quotedAmount = Number(quotedAmount) || 0;

    await record.save();

    // If user is registered, notify them
    if (record.user) {
      await createNotification({
        recipient: record.user,
        title: `Part Specification Review: ${status.toUpperCase()}`,
        message: `Your uploaded image specification has been reviewed. Status: ${status}${quotedAmount ? ` | Quoted Rate: ₹${quotedAmount}` : ''}.`,
        type: 'system',
        link: '/customer/profile',
      });
    }

    res.json({
      success: true,
      message: 'Upload status updated successfully',
      data: record,
    });
  } catch (error) {
    next(error);
  }
};

export const deleteUserUpload = async (req, res, next) => {
  try {
    const record = await UserImageUpload.findByIdAndDelete(req.params.id);
    if (!record) return res.status(404).json({ success: false, message: 'Upload record not found' });
    res.json({ success: true, message: 'Upload record deleted successfully' });
  } catch (error) {
    next(error);
  }
};
