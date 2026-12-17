import express from 'express';
import {
  getGearBusinessPage,
  updateGearBusinessPage,
} from '../controllers/gearBusinessPageController.js';
import { authenticate, authorize } from '../middleware/auth.js';
import { ROLES } from '../config/constants.js';

const router = express.Router();

router.get('/:businessKey', getGearBusinessPage);
router.put('/:businessKey', authenticate, authorize(ROLES.ADMIN), updateGearBusinessPage);

export default router;
