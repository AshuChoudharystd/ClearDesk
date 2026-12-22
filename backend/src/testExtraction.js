import { readFile } from "node:fs/promises";
import path from "node:path";
import { extractInvoice } from "./services/extractInvoice.js";

const suppliedPath = process.argv[2];

if (!suppliedPath) {
  console.error("Usage: npm run extract -- ../samples/clean-paper-orbit.pdf");
  process.exit(1);
}

const pdfPath = path.resolve(process.cwd(), suppliedPath);
const pdfBuffer = await readFile(pdfPath);

if (!pdfBuffer.subarray(0, 4).equals(Buffer.from("%PDF"))) {
  console.error("The supplied file is not a PDF.");
  process.exit(1);
}

if (pdfBuffer.length > 5 * 1024 * 1024) {
  console.error("The PDF is larger than the 5 MB upload limit.");
  process.exit(1);
}

const invoice = await extractInvoice(pdfBuffer);
console.log(JSON.stringify(invoice, null, 2));
