import mongoose from "mongoose";

const purchaseOrderSchema = new mongoose.Schema(
  {
    poNumber: {
      type: String,
      required: true,
      unique: true,
      trim: true
    },
    vendor: {
      type: String,
      required: true,
      trim: true
    },
    total: {
      type: Number,
      required: true,
      min: 0
    }
  },
  {
    versionKey: false
  }
);

export const PurchaseOrder = mongoose.model("PurchaseOrder", purchaseOrderSchema);
