import { z } from "zod";
import { extractFromPdf } from "./llm/index.js";

const nullableText = z.string().nullable();
const nullableMoney = z.number().nullable();

export const invoiceExtractionSchema = z.object({
  invoiceNumber: nullableText,
  vendor: nullableText,
  date: nullableText,
  poNumber: nullableText,
  items: z.array(
    z.object({
      description: nullableText,
      quantity: nullableMoney,
      unitPrice: nullableMoney,
      amount: nullableMoney
    })
  ).nullable(),
  subtotal: nullableMoney,
  tax: nullableMoney,
  total: nullableMoney
});

export async function extractInvoice(pdfBuffer) {
  return extractFromPdf(pdfBuffer, invoiceExtractionSchema);
}
