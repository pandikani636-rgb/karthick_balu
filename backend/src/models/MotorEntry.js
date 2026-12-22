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
      enum: ['KW', 'HP'],
    },
    efficiency: {
      type: String,
      required: [true, 'Motor Efficiency is required'],
      enum: ['IE2', 'IE3', 'IE4', 'IE5'],
    },
    pole: {
      type: String,
      required: [true, 'Motor Pole is required'],
      enum: ['2', '4', '6', '8'],
    },
    rpm: {
      type: String,
      required: [true, 'Motor RPM is required'],
      enum: ['150', '1000', '1500', '30000'],
    },
    material: {
      type: String,
      required: [true, 'Motor Material is required'],
      enum: ['Cast Iron', 'Aluminium'],
    },
    ip: {
      type: String,
      required: [true, 'IP value is required'],
      trim: true,
    },
    frame: {
      type: String,
      required: [true, 'Frame type is required'],
      enum: ['Foot', 'Flange'],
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
