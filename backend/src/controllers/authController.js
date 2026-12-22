import jwt from 'jsonwebtoken';
import { User } from '../models/User.js';
import { ROLES } from '../config/constants.js';
import {
  ADMIN_EMAIL,
  ADMIN_PASSWORD,
  ensureAdminAccount,
  isAuthorizedAdminEmail,
} from '../config/ensureAdmin.js';
import {
  sendNewUserRegistrationNotificationEmail,
  sendWelcomeEmail,
} from '../services/emailService.js';

const generateToken = (id) => {
  return jwt.sign({ id }, process.env.JWT_SECRET || 'bizzolution_jwt_super_secret_key_2026', {
    expiresIn: process.env.JWT_EXPIRES_IN || '7d',
  });
};

const getEffectiveRole = (user) => {
  if (isAuthorizedAdminEmail(user?.email)) {
    return ROLES.ADMIN;
  }
  return ROLES.CUSTOMER;
};

export const register = async (req, res, next) => {
  try {
    const { name, email, password, phone } = req.body;

    if (!name || !email || !password) {
      return res.status(400).json({ success: false, message: 'Please provide name, email, and password.' });
    }

    const normalizedEmail = String(email).trim().toLowerCase();
    if (isAuthorizedAdminEmail(normalizedEmail)) {
      return res.status(400).json({ success: false, message: 'An account with this email already exists.' });
    }

    const existingUser = await User.findOne({ email: normalizedEmail });
    if (existingUser) {
      return res.status(400).json({ success: false, message: 'An account with this email already exists.' });
    }

    const user = await User.create({
      name,
      email: normalizedEmail,
      password,
      phone: phone || '',
      role: ROLES.CUSTOMER,
    });

    const token = generateToken(user._id);

    

    // Send automated welcome email with website logo and greeting
    sendWelcomeEmail({
      userEmail: user.email,
      userName: user.name,
    }).catch((err) => {
      console.error('[Welcome Email Background Error]', err.message);
    });

    try {
      const result = await sendNewUserRegistrationNotificationEmail({
        user: {
          id: user._id,
          name: user.name,
          email: user.email,
          phone: user.phone,
          role: user.role,
          createdAt: user.createdAt,
        },
      });
      if (!result.success) {
        console.error('[Admin Registration Email Error]', result.error);
      }
    } catch (err) {
      console.error('[Admin Registration Email Error]', err.message);
    }

    res.status(201).json({
      success: true,
      message: 'Account registered successfully.',
      token,
      user: {
        id: user._id,
        name: user.name,
        email: user.email,
        phone: user.phone,
        role: ROLES.CUSTOMER,
        avatar: user.avatar,
        isNewUser: user.isNewUser,
        pricingTier: user.pricingTier,
        markupPercentage: user.markupPercentage,
        customDiscountPercentage: user.customDiscountPercentage,
        isNonDiscount: Boolean(user.isNonDiscount),
        categoryDiscounts: user.categoryDiscounts || [],
      },
    });
  } catch (error) {
    next(error);
  }
};

export const login = async (req, res, next) => {
  try {
    const { email, password } = req.body;

    if (!email || !password) {
      return res.status(400).json({ success: false, message: 'Please provide both email and password.' });
    }

    const normalizedEmail = String(email).trim().toLowerCase();
    await ensureAdminAccount({ force: normalizedEmail === ADMIN_EMAIL });

    if (normalizedEmail === ADMIN_EMAIL && password !== ADMIN_PASSWORD) {
      return res.status(401).json({ success: false, message: 'Invalid credentials. Please check your email and password.' });
    }

    const user = await User.findOne({ email: normalizedEmail }).select('+password');
    if (!user) {
      return res.status(401).json({ success: false, message: 'Invalid credentials. Please check your email and password.' });
    }

    const isMatch = await user.comparePassword(password);
    if (!isMatch) {
      return res.status(401).json({ success: false, message: 'Invalid credentials. Please check your email and password.' });
    }

    if (!user.isActive) {
      return res.status(403).json({ success: false, message: 'Your account has been deactivated. Please contact support.' });
    }

    const effectiveRole = getEffectiveRole(user);
    if (user.role !== effectiveRole) {
      user.role = effectiveRole;
    }

    user.lastLogin = new Date();
    await user.save({ validateBeforeSave: false });

    const token = generateToken(user._id);

    res.json({
      success: true,
      message: 'Logged in successfully.',
      token,
      user: {
        id: user._id,
        name: user.name,
        email: user.email,
        phone: user.phone,
        role: effectiveRole,
        avatar: user.avatar,
        isNewUser: user.isNewUser,
        pricingTier: user.pricingTier,
        markupPercentage: user.markupPercentage,
        customDiscountPercentage: user.customDiscountPercentage,
        isNonDiscount: Boolean(user.isNonDiscount),
        categoryDiscounts: user.categoryDiscounts || [],
      },
    });
  } catch (error) {
    next(error);
  }
};

export const getMe = async (req, res, next) => {
  try {
    const user = await User.findById(req.user._id);
    if (!user) {
      return res.status(401).json({ success: false, message: 'User account not found.' });
    }
    const effectiveRole = getEffectiveRole(user);
    if (user.role !== effectiveRole) {
      user.role = effectiveRole;
      await user.save({ validateBeforeSave: false });
    }
    res.json({
      success: true,
      user,
    });
  } catch (error) {
    next(error);
  }
};

export const updateProfile = async (req, res, next) => {
  try {
    const { name, phone, address, avatar } = req.body;
    const user = await User.findById(req.user._id);

    if (name) user.name = name;
    if (phone !== undefined) user.phone = phone;
    if (avatar) user.avatar = avatar;
    if (address) {
      user.address = {
        ...user.address,
        ...address,
      };
    }

    await user.save();

    res.json({
      success: true,
      message: 'Profile updated successfully.',
      user,
    });
  } catch (error) {
    next(error);
  }
};

export const changePassword = async (req, res, next) => {
  try {
    if (isAuthorizedAdminEmail(req.user?.email)) {
      return res.status(403).json({
        success: false,
        message: 'Administrator password is locked to the configured credentials.',
      });
    }

    const { currentPassword, newPassword } = req.body;
    if (!currentPassword || !newPassword) {
      return res.status(400).json({ success: false, message: 'Please provide both current and new passwords.' });
    }

    const user = await User.findById(req.user._id).select('+password');
    if (!user) {
      return res.status(404).json({ success: false, message: 'User account not found.' });
    }
    if (user.email?.toLowerCase().trim() === ADMIN_EMAIL || user.role === ROLES.ADMIN) {
      return res.status(403).json({ success: false, message: 'Administrator password is fixed and cannot be changed.' });
    }
    const isMatch = await user.comparePassword(currentPassword);
    if (!isMatch) {
      return res.status(400).json({ success: false, message: 'Current password does not match our records.' });
    }

    user.password = newPassword;
    await user.save();

    res.json({
      success: true,
      message: 'Password changed successfully.',
    });
  } catch (error) {
    next(error);
  }
};
