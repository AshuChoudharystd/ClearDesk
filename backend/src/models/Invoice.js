import mongoose from "mongoose";

const itemSchema = new mongoose.Schema(
  {
    description: { type: String, default: null },
    quantity: { type: Number, default: null },
    unitPrice: { type: Number, default: null },
    amount: { type: Number, default: null }
  },
  { _id: false }
);

const issueSchema = new mongoose.Schema(
  {
    code: { type: String, required: true },
    message: { type: String, required: true }
  },
  { _id: false }
);

const historySchema = new mongoose.Schema(
  {
    action: { type: String, required: true },
    note: { type: String, default: "" },
    at: { type: Date, default: Date.now }
  },
  { _id: false }
);

const invoiceSchema = new mongoose.Schema(
  {
    fileHash: {
      type: String,
      unique: true,
      sparse: true
    },
    invoiceNumber: { type: String, default: null },
    vendor: { type: String, default: null },
    date: { type: String, default: null },
    poNumber: { type: String, default: null },
    items: {
      type: [itemSchema],
      default: []
    },
    subtotal: { type: Number, default: null },
    tax: { type: Number, default: null },
    total: { type: Number, default: null },
    status: {
      type: String,
      enum: ["approved", "needs_review", "rejected"],
      default: "needs_review"
    },
    issues: {
      type: [issueSchema],
      default: []
    },
    history: {
      type: [historySchema],
      default: []
    },
    createdAt: {
      type: Date,
      default: Date.now
    }
  },
  {
    versionKey: false
  }
);

export const Invoice = mongoose.model("Invoice", invoiceSchema);
