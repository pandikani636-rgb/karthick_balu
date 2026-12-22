import express from 'express';
import {
  createMotorEntry,
  getMotorEntries,
  updateMotorEntry,
  deleteMotorEntry,
} from '../controllers/motorController.js';
import { authenticate, authorize, optionalAuthenticate } from '../middleware/auth.js';
import { ROLES } from '../config/constants.js';

const router = express.Router();

// Public submission from dedicated Motor Details page
router.post('/', optionalAuthenticate, createMotorEntry);

// Admin panel management
router.get('/', authenticate, authorize(ROLES.ADMIN, ROLES.STAFF), getMotorEntries);
router.put('/:id', authenticate, authorize(ROLES.ADMIN, ROLES.STAFF), updateMotorEntry);
router.delete('/:id', authenticate, authorize(ROLES.ADMIN), deleteMotorEntry);

export default router;
