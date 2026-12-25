import mongoose from 'mongoose';

const purchaseRecordSchema = new mongoose.Schema(
  {
    productName: {
      type: String,
      required: [true, 'Product Name is required'],
      trim: true,
    },
    companyName: {
      type: String,
      required: [true, 'Company Name is required'],
      trim: true,
      index: true,
    },
    productCategory: {
      type: String,
      required: [true, 'Product Category is required'],
      trim: true,
      index: true,
    },
    brand: {
      type: String,
      trim: true,
      default: '',
      index: true,
    },
    partNumber: {
      type: String,
      trim: true,
      default: '',
    },
    quantity: {
      type: Number,
      required: [true, 'Quantity is required'],
      min: [0.01, 'Quantity must be greater than 0'],
    },
    unit: {
      type: String,
      trim: true,
      default: 'NOS',
    },
    unitPrice: {
      type: Number,
      required: [true, 'Unit Price is required'],
      min: [0, 'Unit Price cannot be negative'],
    },
    grossAmount: {
      type: Number,
      default: 0,
      min: [0, 'Gross Amount cannot be negative'],
    },
    discountPercentage: {
      type: Number,
      default: 0,
      min: [0, 'Discount Percentage cannot be negative'],
      max: [100, 'Discount Percentage cannot exceed 100'],
    },
    discountAmount: {
      type: Number,
      default: 0,
      min: [0, 'Discount Amount cannot be negative'],
    },
    totalPrice: {
      type: Number,
      required: true,
      min: [0, 'Total Price cannot be negative'],
    },
    supplierName: {
      type: String,
      required: [true, 'Supplier Name is required'],
      trim: true,
      index: true,
    },
    supplierProducts: {
      type: [String],
      default: [],
      index: true,
    },
    supplierPhone: {
      type: String,
      trim: true,
      default: '',
    },
    supplierEmail: {
      type: String,
      trim: true,
      lowercase: true,
      default: '',
    },
    notificationEmail: {
      type: String,
      trim: true,
      lowercase: true,
      default: '',
    },
    supplierGstin: {
      type: String,
      trim: true,
      uppercase: true,
      default: '',
    },
    supplierAddress: {
      type: String,
      trim: true,
      default: '',
    },
    purchaseDate: {
      type: Date,
      required: true,
      default: Date.now,
      index: true,
    },
    invoiceNumber: {
      type: String,
      trim: true,
      default: '',
      index: true,
    },
    invoiceDate: {
      type: Date,
      default: null,
    },
    paymentStatus: {
      type: String,
      enum: ['Paid', 'Pending', 'Partial'],
      default: 'Paid',
      index: true,
    },
    paymentMode: {
      type: String,
      trim: true,
      default: 'Bank Transfer / NEFT',
    },
    notes: {
      type: String,
      trim: true,
      default: '',
    },
    createdBy: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      default: null,
    },
  },
  {
    timestamps: true,
  }
);

export const PurchaseRecord = mongoose.model('PurchaseRecord', purchaseRecordSchema);
