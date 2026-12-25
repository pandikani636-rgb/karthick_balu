import mongoose from 'mongoose';

const motorEntrySchema = new mongoose.Schema(
  {
    brand: {
      type: String,
      trim: true,
      default: '',
    },
    type: {
      type: String,
      required: [true, 'Motor Type is required'],
      trim: true,
    },
    efficiency: {
      type: String,
      required: [true, 'Motor Efficiency is required'],
      trim: true,
    },
    pole: {
      type: String,
      required: [true, 'Motor Pole is required'],
      trim: true,
    },
    rpm: {
      type: String,
      required: [true, 'Motor RPM is required'],
      trim: true,
    },
    material: {
      type: String,
      required: [true, 'Motor Material is required'],
      trim: true,
    },
    ip: {
      type: String,
      required: [true, 'IP value is required'],
      trim: true,
    },
    frame: {
      type: String,
      required: [true, 'Frame type is required'],
      trim: true,
    },
    frameLength: {
      type: String,
      required: [true, 'Frame Length is required'],
      trim: true,
    },
    ratingValue: {
      type: String,
      trim: true,
      default: '',
    },
    quantity: {
      type: Number,
      default: 1,
      min: 1,
    },
    companyName: {
      type: String,
      trim: true,
      default: '',
    },
    customerName: {
      type: String,
      trim: true,
      default: '',
    },
    customerPhone: {
      type: String,
      trim: true,
      default: '',
    },
    customerEmail: {
      type: String,
      trim: true,
      lowercase: true,
      default: '',
    },
    notes: {
      type: String,
      trim: true,
      default: '',
    },
    status: {
      type: String,
      enum: ['new', 'reviewed', 'quoted', 'closed'],
      default: 'new',
      index: true,
    },
    linkedEnquiry: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'ContactEnquiry',
      default: null,
      index: true,
    },
    quotationNumber: {
      type: String,
      trim: true,
      default: '',
    },
    enquiryNumber: {
      type: String,
      trim: true,
      default: '',
    },
    submittedBy: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      default: null,
    },
  },
  {
    timestamps: true,
  }
);

export const MotorEntry = mongoose.model('MotorEntry', motorEntrySchema);
