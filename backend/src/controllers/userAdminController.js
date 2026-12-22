import { User } from '../models/User.js';
import { Booking } from '../models/Booking.js';
import { Payment } from '../models/Payment.js';
import { ContactEnquiry } from '../models/ContactEnquiry.js';
import { ROLES } from '../config/constants.js';
import {
  QUOTATION_FILTER,
  syncMissingQuotationCustomers,
  buildQuotationSummaryMap,
} from '../services/customerDirectoryService.js';

const normalizeCategoryDiscounts = (raw) => {
  if (!Array.isArray(raw)) return [];
  const map = new Map();
  raw.forEach((entry) => {
    const category = String(entry?.category || '').trim();
    const discountPercentage = Number(entry?.discountPercentage);
    if (!category || !Number.isFinite(discountPercentage)) return;
    const clamped = Math.max(0, Math.min(100, discountPercentage));
    map.set(category.toLowerCase(), { category, discountPercentage: clamped });
  });
  return Array.from(map.values());
};

const syncCustomerTypeAcrossEnquiries = async (user) => {
  if (!user) return;
  const targetType = user.isNewUser === false ? 'existing' : 'new';
  const matchOr = [{ customer: user._id }];
  if (user.email) matchOr.push({ email: user.email.toLowerCase() });
  if (user.phone && String(user.phone).trim().length >= 6) {
    matchOr.push({ phone: String(user.phone).trim() });
  }
  await ContactEnquiry.updateMany({ $or: matchOr }, { $set: { customerType: targetType, customer: user._id } });
};

export const getAllCustomers = async (req, res, next) => {
  try {
    const { search, isActive, customerFilter, page = 1, limit = 10 } = req.query;

    // Automatically ensure every user who generated a quotation appears in the directory
    try {
      await syncMissingQuotationCustomers();
    } catch (syncErr) {
      console.warn('[Customer Directory Auto-Sync Notice]', syncErr.message);
    }

    const query = { role: ROLES.CUSTOMER };

    if (isActive !== undefined) {
      query.isActive = isActive === 'true';
    }

    if (customerFilter === 'new') {
      query.isNewUser = true;
    } else if (customerFilter === 'existing') {
      query.isNewUser = false;
    }

    if (search) {
      const searchCond = {
        $or: [
          { name: { $regex: search, $options: 'i' } },
          { email: { $regex: search, $options: 'i' } },
          { phone: { $regex: search, $options: 'i' } },
          { companyName: { $regex: search, $options: 'i' } },
          { gstin: { $regex: search, $options: 'i' } },
          { deliveryAddress: { $regex: search, $options: 'i' } },
          { transportDetails: { $regex: search, $options: 'i' } },
          { 'address.city': { $regex: search, $options: 'i' } },
        ],
      };
      if (query.$or) {
        query.$and = [{ $or: query.$or }, searchCond];
        delete query.$or;
      } else {
        query.$or = searchCond.$or;
      }
    }

    const pageNum = parseInt(page, 10) || 1;
    const limitNum = parseInt(limit, 10) || 10;

    // Fetch all matching customers so we can hydrate quotation activity and sort by most recent quotation/signup
    const allUsers = await User.find(query).lean();
    const quotationSummaryMap = await buildQuotationSummaryMap(allUsers);

    const enrichedUsers = allUsers
      .map((u) => {
        const qInfo = quotationSummaryMap.get(String(u._id)) || {
          quotationCount: 0,
          totalQuotedAmount: 0,
          latestQuotation: null,
          latestQuotationAt: null,
        };
        const userTs = u.createdAt ? new Date(u.createdAt).getTime() : 0;
        const quoteTs = qInfo.latestQuotationAt ? new Date(qInfo.latestQuotationAt).getTime() : 0;
        return {
          ...u,
          quotationCount: qInfo.quotationCount,
          totalQuotedAmount: qInfo.totalQuotedAmount,
          latestQuotation: qInfo.latestQuotation,
          latestActivityAt: Math.max(userTs, quoteTs),
        };
      })
      .sort((a, b) => b.latestActivityAt - a.latestActivityAt);

    const total = enrichedUsers.length;
    const skip = (pageNum - 1) * limitNum;
    const users = enrichedUsers.slice(skip, skip + limitNum);

    res.json({
      success: true,
      data: users,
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

export const getCustomerDetails = async (req, res, next) => {
  try {
    const user = await User.findById(req.params.id);
    if (!user) return res.status(404).json({ success: false, message: 'User not found' });

    const quoteMatchOr = [{ customer: user._id }];
    if (user.email) quoteMatchOr.push({ email: String(user.email).trim().toLowerCase() });
    if (
      user.email &&
      String(user.email).toLowerCase().endsWith('@balumuni-client.com') &&
      user.phone &&
      String(user.phone).trim().length >= 6
    ) {
      quoteMatchOr.push({ phone: String(user.phone).trim(), name: user.name });
    }

    const [bookings, payments, quotations] = await Promise.all([
      Booking.find({ customer: user._id }).sort({ createdAt: -1 }).limit(20),
      Payment.find({ customer: user._id }).sort({ createdAt: -1 }).limit(20),
      ContactEnquiry.find({
        ...QUOTATION_FILTER,
        $and: [{ $or: quoteMatchOr }],
      })
        .sort({ createdAt: -1 })
        .limit(50)
        .lean(),
    ]);

    res.json({
      success: true,
      data: {
        user,
        bookings,
        payments,
        quotations,
      },
    });
  } catch (error) {
    next(error);
  }
};

export const toggleCustomerStatus = async (req, res, next) => {
  try {
    const user = await User.findById(req.params.id);
    if (!user) return res.status(404).json({ success: false, message: 'User not found' });

    if (user.role === ROLES.ADMIN) {
      return res.status(400).json({ success: false, message: 'Cannot deactivate an administrator account' });
    }

    user.isActive = !user.isActive;
    await user.save();

    res.json({
      success: true,
      message: `Customer account ${user.isActive ? 'activated' : 'deactivated'} successfully`,
      data: user,
    });
  } catch (error) {
    next(error);
  }
};

export const updateCustomerRate = async (req, res, next) => {
  try {
    const { isNewUser, pricingTier, markupPercentage, customDiscountPercentage, isNonDiscount, categoryDiscounts } = req.body;
    const user = await User.findById(req.params.id);
    if (!user) return res.status(404).json({ success: false, message: 'User not found' });

    if (isNewUser !== undefined) user.isNewUser = Boolean(isNewUser);
    if (pricingTier !== undefined) user.pricingTier = pricingTier;
    if (markupPercentage !== undefined) user.markupPercentage = Number(markupPercentage) || 0;
    if (customDiscountPercentage !== undefined) user.customDiscountPercentage = Number(customDiscountPercentage) || 0;
    if (isNonDiscount !== undefined) user.isNonDiscount = Boolean(isNonDiscount);
    if (categoryDiscounts !== undefined) user.categoryDiscounts = normalizeCategoryDiscounts(categoryDiscounts);

    await user.save();
    await syncCustomerTypeAcrossEnquiries(user);

    res.json({
      success: true,
      message: 'Customer pricing rate updated and synced across enquiries, quotations & invoices',
      data: user,
    });
  } catch (error) {
    next(error);
  }
};

export const updateCustomerProfile = async (req, res, next) => {
  try {
    const user = await User.findById(req.params.id);
    if (!user) return res.status(404).json({ success: false, message: 'Customer not found' });

    const {
      name,
      companyName,
      gstin,
      phone,
      email,
      address,
      deliveryAddress,
      transportDetails,
      notes,
      isNewUser,
      isNonDiscount,
      pricingTier,
      customDiscountPercentage,
      markupPercentage,
      categoryDiscounts,
    } = req.body;

    if (name !== undefined && String(name).trim()) user.name = String(name).trim();
    if (companyName !== undefined) user.companyName = String(companyName).trim();
    if (gstin !== undefined) user.gstin = String(gstin).trim().toUpperCase();
    if (phone !== undefined) user.phone = String(phone).trim();
    if (email !== undefined && String(email).trim()) {
      const normalizedEmail = String(email).trim().toLowerCase();
      if (normalizedEmail !== user.email) {
        const dup = await User.findOne({ email: normalizedEmail, _id: { $ne: user._id } });
        if (dup) {
          return res.status(409).json({ success: false, message: 'Another customer already uses this email address.' });
        }
        user.email = normalizedEmail;
      }
    }
    if (address && typeof address === 'object') {
      user.address = {
        street: address.street ?? user.address?.street ?? '',
        city: address.city ?? user.address?.city ?? '',
        state: address.state ?? user.address?.state ?? '',
        postalCode: address.postalCode ?? user.address?.postalCode ?? '',
        country: address.country ?? user.address?.country ?? 'India',
      };
    }
    if (deliveryAddress !== undefined) user.deliveryAddress = String(deliveryAddress).trim();
    if (transportDetails !== undefined) user.transportDetails = String(transportDetails).trim();
    if (notes !== undefined) user.notes = String(notes).trim();
    if (isNewUser !== undefined) user.isNewUser = Boolean(isNewUser);
    if (isNonDiscount !== undefined) user.isNonDiscount = Boolean(isNonDiscount);
    if (pricingTier !== undefined) user.pricingTier = pricingTier;
    if (customDiscountPercentage !== undefined) user.customDiscountPercentage = Number(customDiscountPercentage) || 0;
    if (markupPercentage !== undefined) user.markupPercentage = Number(markupPercentage) || 0;
    if (categoryDiscounts !== undefined) user.categoryDiscounts = normalizeCategoryDiscounts(categoryDiscounts);

    await user.save();
    await syncCustomerTypeAcrossEnquiries(user);

    res.json({
      success: true,
      message: 'Customer details updated and synced across all sections',
      data: user,
    });
  } catch (error) {
    next(error);
  }
};
