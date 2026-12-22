import mongoose from "mongoose";
import { connectDB } from "./config/db.js";
import { PurchaseOrder } from "./models/PurchaseOrder.js";

const purchaseOrders = [
  {
    poNumber: "CD-PO-1001",
    vendor: "Paper Orbit Supplies",
    total: 11800
  },
  {
    poNumber: "CD-PO-1002",
    vendor: "Brightwell Tech Components",
    total: 27500
  },
  {
    poNumber: "CD-PO-1003",
    vendor: "Maple Peak Packaging",
    total: 8400
  },
  {
    poNumber: "CD-PO-1004",
    vendor: "Cobalt Stationery Works",
    total: 15650
  },
  {
    poNumber: "CD-PO-1005",
    vendor: "Saffron Ledger Services",
    total: 32000
  }
];

async function seed() {
  await connectDB();

  for (const purchaseOrder of purchaseOrders) {
    await PurchaseOrder.updateOne(
      { poNumber: purchaseOrder.poNumber },
      { $set: purchaseOrder },
      { upsert: true }
    );
  }

  console.log(`Seeded ${purchaseOrders.length} purchase orders.`);
  await mongoose.disconnect();
}

seed().catch(async (error) => {
  console.error("Seed failed:", error.message);
  await mongoose.disconnect();
  process.exit(1);
});
