import { User } from '../models/User.js';
import { ROLES } from './constants.js';

export const ADMIN_EMAIL = 'balumuniandassociates@gmail.com';
export const ADMIN_PASSWORD = 'balumuni$987654';

let adminSyncPromise = null;

export const isAuthorizedAdminEmail = (email) =>
  typeof email === 'string' && email.trim().toLowerCase() === ADMIN_EMAIL;

/**
 * Ensures only the configured admin account holds the admin role and removes
 * legacy demo admin credentials. Runs once per process unless forced.
 */
export const ensureAdminAccount = async ({ force = false } = {}) => {
  if (!force && adminSyncPromise) {
    return adminSyncPromise;
  }

  const syncTask = (async () => {
    // Remove legacy demo admin account so default credentials no longer work
    await User.deleteMany({ email: 'admin@bizzolution.com' });

    // Ensure no unauthorized account retains admin or staff privileges
    await User.updateMany(
      { role: { $in: [ROLES.ADMIN, ROLES.STAFF] }, email: { $ne: ADMIN_EMAIL } },
      { $set: { role: ROLES.CUSTOMER } }
    );

    const existingAdmin = await User.findOne({ email: ADMIN_EMAIL }).select('+password');

    if (!existingAdmin) {
      await User.create({
        name: 'Balumuni and Associates (Admin)',
        email: ADMIN_EMAIL,
        password: ADMIN_PASSWORD,
        phone: '+91 74184 23238',
        role: ROLES.ADMIN,
        isActive: true,
        isEmailVerified: true,
        isNewUser: false,
        pricingTier: 'existing_standard',
        markupPercentage: 0,
        address: {
          street: '45B/16 Noorullah Mall, Oothumalai Paradesimadam Street',
          city: 'Srivilliputtur',
          state: 'Tamil Nadu',
          postalCode: '626125',
          country: 'India',
        },
      });
      return;
    }

    let needsSave = false;
    if (existingAdmin.role !== ROLES.ADMIN) {
      existingAdmin.role = ROLES.ADMIN;
      needsSave = true;
    }
    const isConfiguredPassword = await existingAdmin.comparePassword(ADMIN_PASSWORD);
    if (!isConfiguredPassword) {
      existingAdmin.password = ADMIN_PASSWORD;
      needsSave = true;
    }
    if (!existingAdmin.isActive) {
      existingAdmin.isActive = true;
      needsSave = true;
    }
    if (!existingAdmin.isEmailVerified) {
      existingAdmin.isEmailVerified = true;
      needsSave = true;
    }

    if (needsSave) {
      await existingAdmin.save();
    }
  })().catch((err) => {
    adminSyncPromise = null;
    throw err;
  });

  adminSyncPromise = syncTask;
  return syncTask;
};
