import { createHash } from "node:crypto";
import { Router } from "express";
import multer from "multer";
import { Invoice } from "../models/Invoice.js";
import { PurchaseOrder } from "../models/PurchaseOrder.js";
import { extractInvoice } from "../services/extractInvoice.js";
import { validateInvoice } from "../services/validateInvoice.js";

const MAX_PDF_SIZE_BYTES = 5 * 1024 * 1024;
const upload = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: MAX_PDF_SIZE_BYTES }
});

export const invoicesRouter = Router();

function isPdf(file) {
  return file?.mimetype === "application/pdf"
    && file.buffer.subarray(0, 4).equals(Buffer.from("%PDF"));
}

function createFileHash(buffer) {
  return createHash("sha256").update(buffer).digest("hex");
}

invoicesRouter.post("/", upload.single("invoice"), async (req, res, next) => {
  try {
    if (!req.file) {
      return res.status(400).json({ error: "Attach a PDF in the invoice field." });
    }

    if (!isPdf(req.file)) {
      return res.status(400).json({ error: "Only valid PDF files are accepted." });
    }

    const fileHash = createFileHash(req.file.buffer);
    const existingFile = await Invoice.findOne({ fileHash });

    if (existingFile) {
      return res.status(200).json({
        cached: true,
        message: "This PDF was already processed; Gemini was not called again.",
        invoice: existingFile
      });
    }

    const extractedInvoice = await extractInvoice(req.file.buffer);
    const invoiceData = {
      ...extractedInvoice,
      items: extractedInvoice.items ?? []
    };

    const [purchaseOrder, duplicate] = await Promise.all([
      invoiceData.poNumber ? PurchaseOrder.findOne({ poNumber: invoiceData.poNumber }) : null,
      invoiceData.vendor && invoiceData.invoiceNumber
        ? Invoice.exists({ vendor: invoiceData.vendor, invoiceNumber: invoiceData.invoiceNumber })
        : null
    ]);

    const issues = validateInvoice(invoiceData, {
      purchaseOrder,
      isDuplicate: Boolean(duplicate)
    });
    const status = issues.length === 0 ? "approved" : "needs_review";

    const invoice = await Invoice.create({
      ...invoiceData,
      fileHash,
      status,
      issues,
      history: [{
        action: "uploaded",
        note: status === "approved" ? "Automatically approved after validation." : "Uploaded and sent for review."
      }]
    });

    return res.status(201).json({ cached: false, invoice });
  } catch (error) {
    return next(error);
  }
});

invoicesRouter.get("/", async (req, res, next) => {
  try {
    const { status } = req.query;
    const allowedStatuses = ["approved", "needs_review", "rejected"];

    if (status && !allowedStatuses.includes(status)) {
      return res.status(400).json({ error: "status must be approved, needs_review, or rejected." });
    }

    const invoices = await Invoice.find(status ? { status } : {}).sort({ createdAt: -1 });
    return res.json({ invoices });
  } catch (error) {
    return next(error);
  }
});

invoicesRouter.patch("/:id/decision", async (req, res, next) => {
  try {
    const { decision, note = "" } = req.body;

    if (!["approved", "rejected"].includes(decision)) {
      return res.status(400).json({ error: "decision must be approved or rejected." });
    }

    if (typeof note !== "string") {
      return res.status(400).json({ error: "note must be a string." });
    }

    const invoice = await Invoice.findById(req.params.id);

    if (!invoice) {
      return res.status(404).json({ error: "Invoice not found." });
    }

    if (invoice.status !== "needs_review") {
      return res.status(409).json({ error: "Only invoices that need review can be decided manually." });
    }

    invoice.status = decision;
    invoice.history.push({
      action: `manually_${decision}`,
      note
    });
    await invoice.save();

    return res.json({ invoice });
  } catch (error) {
    return next(error);
  }
});
