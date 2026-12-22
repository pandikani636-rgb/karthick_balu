import express from 'express';
import {
  getPurchaseRecords,
  createPurchaseRecord,
  updatePurchaseRecord,
  deletePurchaseRecord,
} from '../controllers/purchaseRecordController.js';
import { authenticate, authorize } from '../middleware/auth.js';
import { ROLES } from '../config/constants.js';

const router = express.Router();

router.use(authenticate, authorize(ROLES.ADMIN, ROLES.STAFF));

router.route('/')
  .get(getPurchaseRecords)
  .post(createPurchaseRecord);

router.route('/:id')
  .put(updatePurchaseRecord)
  .delete(deletePurchaseRecord);

export default router;
