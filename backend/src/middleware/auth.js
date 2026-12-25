import jwt from 'jsonwebtoken';
import { User } from '../models/User.js';
import { ROLES } from '../config/constants.js';
import { isAuthorizedAdminEmail } from '../config/ensureAdmin.js';

export const authenticate = async (req, res, next) => {
  try {
    let token = null;

    // 1. Check Bearer token in Authorization header
    if (req.headers.authorization && req.headers.authorization.startsWith('Bearer ')) {
      token = req.headers.authorization.split(' ')[1];
    }

    if (!token) {
      return res.status(401).json({
        success: false,
        message: 'Authentication required. Please log in to continue.',
      });
    }

    // Verify token
    const decoded = jwt.verify(token, process.env.JWT_SECRET || 'bizzolution_jwt_super_secret_key_2026');
    const user = await User.findById(decoded.id).select('-password');

    if (!user) {
      return res.status(401).json({
        success: false,
        message: 'User account associated with this token no longer exists.',
      });
    }

    if (!user.isActive) {
      return res.status(403).json({
        success: false,
        message: 'Your account has been deactivated. Please contact support.',
      });
    }

    // Only the designated admin email may hold elevated admin/staff privileges
    if ((user.role === ROLES.ADMIN || user.role === ROLES.STAFF) && !isAuthorizedAdminEmail(user.email)) {
      user.role = ROLES.CUSTOMER;
    }

    req.user = user;
    next();
  } catch (error) {
    if (error.name === 'JsonWebTokenError' || error.name === 'TokenExpiredError') {
      return res.status(401).json({
        success: false,
        message: 'Invalid or expired session token. Please log in again.',
      });
    }
    next(error);
  }
};

// Role-based access control
export const authorize = (...roles) => {
  return (req, res, next) => {
    if (!req.user || !roles.includes(req.user.role)) {
      return res.status(403).json({
        success: false,
        message: 'Forbidden. You do not have permission to perform this action.',
      });
    }
    if (
      (req.user.role === ROLES.ADMIN || req.user.role === ROLES.STAFF) &&
      !isAuthorizedAdminEmail(req.user.email)
    ) {
      return res.status(403).json({
        success: false,
        message: 'Forbidden. Only the authorized administrator account can access this resource.',
      });
    }
    next();
  };
};

// Optional authentication (for public uploads/quotes where logged in user is captured if available)
export const optionalAuthenticate = async (req, res, next) => {
  try {
    let token = null;
    if (req.headers.authorization && req.headers.authorization.startsWith('Bearer ')) {
      token = req.headers.authorization.split(' ')[1];
    }
    if (token) {
      const decoded = jwt.verify(token, process.env.JWT_SECRET || 'bizzolution_jwt_super_secret_key_2026');
      const user = await User.findById(decoded.id).select('-password');
      if (user && user.isActive) {
        if ((user.role === ROLES.ADMIN || user.role === ROLES.STAFF) && !isAuthorizedAdminEmail(user.email)) {
          user.role = ROLES.CUSTOMER;
        }
        req.user = user;
      }
    }
    next();
  } catch (error) {
    // If token is invalid or expired, continue as guest
    next();
  }
};
