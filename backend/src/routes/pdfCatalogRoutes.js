import express from 'express';
import {
  uploadPdfCatalog,
  getPublicPdfCatalog,
  getAdminPdfCatalogs,
  getAdminPdfCatalogById,
  deletePdfCatalog,
  reprocessPdfCatalog,
  getPdfProductByPartNumber,
  togglePdfCatalogActive,
  togglePdfCatalogAdminOnly,
  updateCatalogDiscount,
  updatePdfCatalogDetails,
  streamPdfCatalogFile,
  uploadPdfChunk,
  completeChunkedPdfUpload,
  attachPdfCatalogFile,
} from '../controllers/pdfCatalogController.js';
import { upload } from '../middleware/upload.js';
import { authenticate, authorize, optionalAuthenticate } from '../middleware/auth.js';
import { ROLES } from '../config/constants.js';

const router = express.Router();

// Public route to view categorized PDF data with search across all active catalogs
router.get('/', getPublicPdfCatalog);

// Public route to view a specific PDF catalog product by part number
router.get('/product/:partNumber', getPdfProductByPartNumber);

// Reliable binary PDF streaming endpoint (enforces strict admin-only RBAC for private PDFs)
router.get('/:id/file', optionalAuthenticate, streamPdfCatalogFile);

// Admin PDF Catalog Management - accepts single or multiple PDF files
router.post('/upload', authenticate, authorize(ROLES.ADMIN), upload.any(), uploadPdfCatalog);
router.post('/admin/upload-chunk', authenticate, authorize(ROLES.ADMIN), upload.single('chunk'), uploadPdfChunk);
router.post('/admin/complete-upload', authenticate, authorize(ROLES.ADMIN), completeChunkedPdfUpload);
router.post('/admin/:id/file', authenticate, authorize(ROLES.ADMIN), upload.any(), attachPdfCatalogFile);
router.post('/admin/reprocess/:id', authenticate, authorize(ROLES.ADMIN), reprocessPdfCatalog);
router.patch('/admin/toggle-active/:id', authenticate, authorize(ROLES.ADMIN), togglePdfCatalogActive);
router.patch('/admin/toggle-admin-only/:id', authenticate, authorize(ROLES.ADMIN), togglePdfCatalogAdminOnly);
router.patch('/admin/update-discount/:id', authenticate, authorize(ROLES.ADMIN), updateCatalogDiscount);
router.patch('/admin/:id', authenticate, authorize(ROLES.ADMIN), updatePdfCatalogDetails);
router.get('/admin/:id', authenticate, authorize(ROLES.ADMIN), getAdminPdfCatalogById);
router.get('/admin', authenticate, authorize(ROLES.ADMIN), getAdminPdfCatalogs);
router.delete('/admin/:id', authenticate, authorize(ROLES.ADMIN), deletePdfCatalog);

export default router;
