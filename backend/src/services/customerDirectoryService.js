import crypto from 'crypto';
import { User } from '../models/User.js';
import { ContactEnquiry } from '../models/ContactEnquiry.js';
import { ROLES } from '../config/constants.js';

export const QUOTATION_FILTER = {
  quotationDeleted: { $ne: true },
  $or: [
    { hasQuotation: true },
    { quotationNumber: { $exists: true, $ne: '' } },
    { enquiryType: { $in: ['rfq', 'bulk_order'] } },
  ],
};

const normalizePhoneDigits = (phone = '') => String(phone || '').replace(/\D/g, '').slice(-10);

const isSyntheticEmail = (email = '') =>
  String(email || '').trim().toLowerCase().endsWith('@balumuni-client.com');

const isPlaceholderSystemEmail = (email = '') => {
  const lower = String(email || '').trim().toLowerCase();
  return !lower || lower === 'sales@balumuni.com';
};

/**
 * Ensures any customer submitting or receiving a quotation exists in the
 * Customer Directory (User collection with role: 'customer').
 * - Handles both email-based and phone-only customers.
 * - Never modifies or downgrades admin/staff accounts.
 * - Fills missing profile fields (phone, companyName, gstin, deliveryAddress, transportDetails)
 *   without overwriting existing admin-edited values.
 */
export const ensureCustomerInDirectory = async ({
  name,
  email,
  phone = '',
  companyName = '',
  gstin = '',
  deliveryLocation = '',
  transportDetails = '',
  createdAt = null,
}) => {
  const rawEmail = String(email || '').trim().toLowerCase();
  const cleanPhone = String(phone || '').trim();
  const phoneDigits = normalizePhoneDigits(cleanPhone);

  let targetEmail = rawEmail;
  if (isPlaceholderSystemEmail(targetEmail) || !targetEmail.includes('@')) {
    if (phoneDigits.length >= 6) {
      targetEmail = `${phoneDigits}@balumuni-client.com`;
    } else {
      return null;
    }
  }

  // Never alter or collide with admin/staff accounts
  let existing = await User.findOne({ email: targetEmail });
  if (existing) {
    if (existing.role !== ROLES.CUSTOMER) {
      return existing;
    }
    let changed = false;
    if (!existing.phone && cleanPhone) {
      existing.phone = cleanPhone;
      changed = true;
    }
    if (!existing.companyName && String(companyName || '').trim()) {
      existing.companyName = String(companyName).trim();
      changed = true;
    }
    if (!existing.gstin && String(gstin || '').trim()) {
      existing.gstin = String(gstin).trim().toUpperCase();
      changed = true;
    }
    if (!existing.deliveryAddress && String(deliveryLocation || '').trim()) {
      existing.deliveryAddress = String(deliveryLocation).trim();
      changed = true;
    }
    if (!existing.transportDetails && String(transportDetails || '').trim()) {
      existing.transportDetails = String(transportDetails).trim();
      changed = true;
    }
    if (changed) {
      await existing.save();
    }
    return existing;
  }

  // If this is a phone-only quotation, reuse an existing customer matching exact phone + name
  if (isSyntheticEmail(targetEmail) && phoneDigits.length >= 10) {
    const cleanName = String(name || '').trim().toLowerCase();
    const samePhoneUsers = await User.find({
      role: ROLES.CUSTOMER,
      phone: { $regex: `${phoneDigits}$` },
    }).limit(5);
    const exactMatch = samePhoneUsers.find(
      (u) => cleanName && String(u.name || '').trim().toLowerCase() === cleanName
    );
    if (exactMatch) {
      return exactMatch;
    }
  }

  try {
    const payload = {
      name: String(name || 'Customer').trim().slice(0, 100) || 'Customer',
      email: targetEmail,
      password: crypto.randomBytes(16).toString('hex'),
      phone: cleanPhone,
      role: ROLES.CUSTOMER,
      companyName: String(companyName || '').trim(),
      gstin: String(gstin || '').trim().toUpperCase(),
      deliveryAddress: String(deliveryLocation || '').trim(),
      transportDetails: String(transportDetails || '').trim(),
      isNewUser: true,
      pricingTier: 'new_user',
      isActive: true,
    };
    const created = await User.create(payload);
    if (createdAt && created._id) {
      const parsedDate = new Date(createdAt);
      if (!Number.isNaN(parsedDate.getTime())) {
        await User.updateOne({ _id: created._id }, { $set: { createdAt: parsedDate } });
      }
    }
    return created;
  } catch (err) {
    if (err.code === 11000) {
      return User.findOne({ email: targetEmail });
    }
    console.warn('[Auto Customer Directory Sync Warning]', err.message);
    return null;
  }
};

/**
 * Idempotently scans all active quotations in ContactEnquiry and guarantees
 * each quotation's user exists in the Customer Directory and is linked via `customer`.
 */
export const syncMissingQuotationCustomers = async () => {
  const unlinkedOrAll = await ContactEnquiry.find({
    ...QUOTATION_FILTER,
    customer: null,
  })
    .select('name email phone companyName gstin deliveryLocation transportDetails customerType createdAt')
    .sort({ createdAt: 1 })
    .lean();

  if (!unlinkedOrAll.length) {
    return { scanned: 0, linked: 0, created: 0 };
  }

  const existingUsers = await User.find({}).select('_id email role').lean();
  const knownByEmail = new Map(existingUsers.map((u) => [String(u.email || '').toLowerCase(), u]));

  let linked = 0;
  let created = 0;

  for (const q of unlinkedOrAll) {
    const emailBefore = String(q.email || '').trim().toLowerCase();
    const hadUser = emailBefore && knownByEmail.has(emailBefore);

    const userDoc = await ensureCustomerInDirectory({
      name: q.name,
      email: q.email,
      phone: q.phone,
      companyName: q.companyName,
      gstin: q.gstin,
      deliveryLocation: q.deliveryLocation,
      transportDetails: q.transportDetails,
      createdAt: q.createdAt,
    });

    if (userDoc && userDoc._id) {
      if (!hadUser && userDoc.role === ROLES.CUSTOMER) {
        created += 1;
        knownByEmail.set(String(userDoc.email || '').toLowerCase(), userDoc);
      }
      if (userDoc.role === ROLES.CUSTOMER) {
        await ContactEnquiry.updateOne(
          { _id: q._id },
          {
            $set: {
              customer: userDoc._id,
              customerType: userDoc.isNewUser === false ? 'existing' : 'new',
            },
          }
        );
        linked += 1;
      }
    }
  }

  return { scanned: unlinkedOrAll.length, linked, created };
};

/**
 * Builds a Map of customerId -> quotation summary + list for fast Customer Directory hydration.
 */
export const buildQuotationSummaryMap = async (users = []) => {
  const summaryMap = new Map();
  if (!users.length) return summaryMap;

  const userIds = users.map((u) => u._id);
  const userEmails = users
    .map((u) => String(u.email || '').trim().toLowerCase())
    .filter(Boolean);
  const userIdSet = new Set(userIds.map(String));
  const userIdByEmail = new Map(
    users.map((u) => [String(u.email || '').trim().toLowerCase(), String(u._id)])
  );

  const quotations = await ContactEnquiry.find({
    ...QUOTATION_FILTER,
    $and: [
      {
        $or: [
          { customer: { $in: userIds } },
          { email: { $in: userEmails } },
        ],
      },
    ],
  })
    .select(
      '_id name email phone quotationNumber enquiryNumber totalAmount approvedPrice targetPrice status partNumber items customer createdAt quotationDate'
    )
    .sort({ createdAt: -1 })
    .lean();

  for (const q of quotations) {
    const byId = q.customer && userIdSet.has(String(q.customer)) ? String(q.customer) : null;
    const byEmail = q.email ? userIdByEmail.get(String(q.email).trim().toLowerCase()) : null;
    const key = byId || byEmail;
    if (!key) continue;

    const amount = Number(q.totalAmount || q.approvedPrice || q.targetPrice || 0);
    const itemsCount = Array.isArray(q.items) ? q.items.length : 0;
    const qDate = q.quotationDate || q.createdAt;

    if (!summaryMap.has(key)) {
      summaryMap.set(key, {
        quotationCount: 0,
        totalQuotedAmount: 0,
        latestQuotation: null,
        latestQuotationAt: null,
      });
    }

    const entry = summaryMap.get(key);
    entry.quotationCount += 1;
    entry.totalQuotedAmount += amount;
    if (!entry.latestQuotation) {
      entry.latestQuotation = {
        _id: q._id,
        quotationNumber: q.quotationNumber || q.enquiryNumber || 'QUO',
        enquiryNumber: q.enquiryNumber || '',
        totalAmount: amount,
        status: q.status || 'new',
        partNumber: q.partNumber || '',
        itemsCount,
        createdAt: qDate,
      };
      entry.latestQuotationAt = qDate;
    }
  }

  return summaryMap;
};
