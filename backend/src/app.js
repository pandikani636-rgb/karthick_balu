import express from 'express';
import cors from 'cors';
import helmet from 'helmet';
import morgan from 'morgan';
import path from 'path';
import { fileURLToPath } from 'url';
import rateLimit from 'express-rate-limit';

import { notFound, errorHandler } from './middleware/errorHandler.js';

// Route imports
import authRoutes from './routes/authRoutes.js';
import categoryRoutes from './routes/categoryRoutes.js';
import serviceRoutes from './routes/serviceRoutes.js';
import packageRoutes from './routes/packageRoutes.js';
import bookingRoutes from './routes/bookingRoutes.js';
import paymentRoutes from './routes/paymentRoutes.js';
import couponRoutes from './routes/couponRoutes.js';
import bannerRoutes from './routes/bannerRoutes.js';
import testimonialRoutes from './routes/testimonialRoutes.js';
import faqRoutes from './routes/faqRoutes.js';
import enquiryRoutes from './routes/enquiryRoutes.js';
import notificationRoutes from './routes/notificationRoutes.js';
import settingRoutes from './routes/settingRoutes.js';
import statsRoutes from './routes/statsRoutes.js';
import userRoutes from './routes/userRoutes.js';
import uploadRoutes from './routes/uploadRoutes.js';
import invoiceRoutes from './routes/invoiceRoutes.js';
import userUploadRoutes from './routes/userUploadRoutes.js';
import pdfCatalogRoutes from './routes/pdfCatalogRoutes.js';
import chatbotRoutes from './routes/chatbotRoutes.js';
import purchaseRoutes from './routes/purchaseRoutes.js';
import purchaseRecordRoutes from './routes/purchaseRecordRoutes.js';
import ticketBookingRoutes from './routes/ticketBookingRoutes.js';
import scrapPriceRoutes from './routes/scrapPriceRoutes.js';
import advertisementRoutes from './routes/advertisementRoutes.js';
import labourInsuranceRoutes from './routes/labourInsuranceRoutes.js';
import gearBusinessPageRoutes from './routes/gearBusinessPageRoutes.js';
import motorRoutes from './routes/motorRoutes.js';
import { seedDatabase } from './seed/seed.js';
import { connectDB } from './config/db.js';
import jwt from 'jsonwebtoken';
import { PdfCatalog } from './models/PdfCatalog.js';
import { User } from './models/User.js';
import { ROLES } from './config/constants.js';
import { isAuthorizedAdminEmail } from './config/ensureAdmin.js';

const app = express();

app.set('trust proxy', 1);

// Security Middlewares
app.use(
  helmet({
    crossOriginResourcePolicy: { policy: 'cross-origin' },
    frameguard: false,
    contentSecurityPolicy: false,
  })
);

// CORS configuration
const allowedOrigins = [
  'http://localhost:5173',
  'http://127.0.0.1:5173',
  process.env.FRONTEND_URL,
].filter(Boolean);

const corsOptions = {
  origin: (origin, callback) => {
    // Allow requests with no origin (like mobile apps, curl, Postman),
    // allow localhost, defined FRONTEND_URL, and any vercel preview deployment
    if (
      !origin ||
      allowedOrigins.includes(origin) ||
      origin.endsWith('.vercel.app') ||
      process.env.NODE_ENV !== 'production'
    ) {
      callback(null, true);
    } else {
      callback(new Error('Blocked by CORS policy'));
    }
  },
  credentials: true,
};

app.use(cors(corsOptions));
app.options('*', cors(corsOptions));

// Logger
if (process.env.NODE_ENV !== 'test') {
  app.use(morgan('dev'));
}

// Body parsers
app.use(express.json({ limit: '10mb' }));
app.use(express.urlencoded({ extended: true, limit: '10mb' }));

// Static files for local uploads fallback (supports backend/public and root public)
const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const backendPublicDir = path.resolve(__dirname, '..', 'public');
const cwdPublicDir = path.resolve(process.cwd(), 'public');

// Protect direct /uploads/<file> access for Admin-Only private PDF catalogues BEFORE any express.static middleware
app.use('/uploads', async (req, res, next) => {
  try {
    const requestedPath = decodeURIComponent(req.path || '');
    const fileName = path.basename(requestedPath);
    if (!fileName || fileName === '.' || fileName === '/' || !/\.pdf$/i.test(fileName)) {
      return next();
    }

    await connectDB();
    const escapedName = fileName.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
    const privateDoc = await PdfCatalog.exists({
      isAdminOnly: true,
      $or: [
        { fileName: new RegExp(`^${escapedName}$`, 'i') },
        { fileUrl: new RegExp(`${escapedName}(\\?|$)`, 'i') },
      ],
    });
    if (!privateDoc) {
      return next();
    }

    const authHeader = req.headers.authorization || '';
    const token = authHeader.startsWith('Bearer ') ? authHeader.split(' ')[1] : null;
    if (!token) {
      return res.status(403).json({
        success: false,
        message: 'Forbidden. Private admin PDF files cannot be accessed directly.',
      });
    }
    const decoded = jwt.verify(token, process.env.JWT_SECRET || 'bizzolution_jwt_super_secret_key_2026');
    const user = await User.findById(decoded.id).select('role email isActive');
    if (!user || !user.isActive || user.role !== ROLES.ADMIN || !isAuthorizedAdminEmail(user.email)) {
      return res.status(403).json({
        success: false,
        message: 'Forbidden. Authorized administrator access required.',
      });
    }
    res.setHeader('Cache-Control', 'private, no-store, max-age=0');
    return next();
  } catch {
    return res.status(403).json({
      success: false,
      message: 'Forbidden. Private admin PDF files cannot be accessed directly.',
    });
  }
});

app.use(express.static(backendPublicDir));
if (cwdPublicDir !== backendPublicDir) {
  app.use(express.static(cwdPublicDir));
}
app.use('/uploads', express.static(path.join(backendPublicDir, 'uploads')));
if (cwdPublicDir !== backendPublicDir) {
  app.use('/uploads', express.static(path.join(cwdPublicDir, 'uploads')));
}

// Rate Limiter for Authentication and Contact Forms
const authLimiter = rateLimit({
  windowMs: 15 * 60 * 1000, // 15 minutes
  max: 100, // limit each IP to 100 requests per windowMs
  standardHeaders: true,
  legacyHeaders: false,
  message: { success: false, message: 'Too many requests, please try again later.' },
});

// Ensure database connection across all serverless and persistent invocations
app.use(async (req, res, next) => {
  try {
    await connectDB();
  } catch (error) {
    console.error('[Database Connection Middleware Warning]', error.message);
  }
  next();
});

// API Routes Mounting
app.use('/api/v1/auth', authLimiter, authRoutes);
app.use('/api/v1/categories', categoryRoutes);
app.use('/api/v1/services', serviceRoutes);
app.use('/api/v1/packages', packageRoutes);
app.use('/api/v1/bookings', bookingRoutes);
app.use('/api/v1/payments', paymentRoutes);
app.use('/api/v1/coupons', couponRoutes);
app.use('/api/v1/banners', bannerRoutes);
app.use('/api/v1/testimonials', testimonialRoutes);
app.use('/api/v1/faqs', faqRoutes);
app.use('/api/v1/enquiries', enquiryRoutes);
app.use('/api/v1/notifications', notificationRoutes);
app.use('/api/v1/settings', settingRoutes);
app.use('/api/v1/stats', statsRoutes);
app.use('/api/v1/users', userRoutes);
app.use('/api/v1/uploads', uploadRoutes);
app.use('/api/v1/invoices', invoiceRoutes);
app.use('/api/v1/user-uploads', userUploadRoutes);
app.use('/api/v1/pdf-catalog', pdfCatalogRoutes);
app.use('/api/v1/chatbot', chatbotRoutes);
app.use('/api/v1/purchases', purchaseRoutes);
app.use('/api/v1/purchase-records', purchaseRecordRoutes);
app.use('/api/v1/ticket-bookings', ticketBookingRoutes);
app.use('/api/v1/scrap-prices', scrapPriceRoutes);
app.use('/api/v1/advertisements', advertisementRoutes);
app.use('/api/v1/labour-insurance', labourInsuranceRoutes);
app.use('/api/v1/business-pages', gearBusinessPageRoutes);
app.use('/api/v1/motors', motorRoutes);

// Root endpoint
app.get('/', (req, res) => {
  res.json({
    success: true,
    message: 'BizZolution Backend REST API is live and running successfully!',
    environment: process.env.NODE_ENV || 'production',
    healthCheck: '/api/v1/health',
    endpoints: '/api/v1',
  });
});

// Health check endpoint
app.get('/api/v1/health', (req, res) => {
  res.json({
    status: 'healthy',
    timestamp: new Date().toISOString(),
    service: 'BizZolution REST API',
  });
});

// Database Seed endpoint to populate all 13 collections into MongoDB Atlas
app.get('/api/v1/seed', async (req, res) => {
  try {
    const result = await seedDatabase();
    res.json(result);
  } catch (error) {
    res.status(500).json({
      success: false,
      message: 'Failed to seed database into MongoDB Atlas',
      error: error.message,
      troubleshooting: 'Please ensure 0.0.0.0/0 is whitelisted in MongoDB Atlas -> Network Access',
    });
  }
});



// Error handling
app.use(notFound);
app.use(errorHandler);

export default app;
