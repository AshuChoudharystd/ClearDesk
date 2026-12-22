import { mkdir, writeFile } from "node:fs/promises";
import path from "node:path";
import { fileURLToPath } from "node:url";

const currentDirectory = path.dirname(fileURLToPath(import.meta.url));
const samplesDirectory = path.resolve(currentDirectory, "../../samples");

function escapePdfText(value) {
  return String(value)
    .replaceAll("\\", "\\\\")
    .replaceAll("(", "\\(")
    .replaceAll(")", "\\)");
}

function makePdf(lines) {
  const textCommands = lines
    .map((line, index) => `BT /F1 11 Tf 50 ${780 - index * 18} Td (${escapePdfText(line)}) Tj ET`)
    .join("\n");
  const objects = [
    "<< /Type /Catalog /Pages 2 0 R >>",
    "<< /Type /Pages /Kids [3 0 R] /Count 1 >>",
    "<< /Type /Page /Parent 2 0 R /MediaBox [0 0 612 792] /Resources << /Font << /F1 4 0 R >> >> /Contents 5 0 R >>",
    "<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica >>",
    `<< /Length ${Buffer.byteLength(textCommands, "utf8")} >>\nstream\n${textCommands}\nendstream`
  ];

  let output = "%PDF-1.4\n";
  const offsets = [0];
  objects.forEach((object, index) => {
    offsets.push(Buffer.byteLength(output, "utf8"));
    output += `${index + 1} 0 obj\n${object}\nendobj\n`;
  });

  const xrefOffset = Buffer.byteLength(output, "utf8");
  output += `xref\n0 ${objects.length + 1}\n0000000000 65535 f \n`;
  offsets.slice(1).forEach((offset) => {
    output += `${String(offset).padStart(10, "0")} 00000 n \n`;
  });
  output += `trailer\n<< /Size ${objects.length + 1} /Root 1 0 R >>\nstartxref\n${xrefOffset}\n%%EOF\n`;
  return Buffer.from(output, "utf8");
}

const invoices = [
  {
    filename: "clean-paper-orbit.pdf",
    lines: [
      "INVOICE", "Vendor: Paper Orbit Supplies", "Invoice Number: INV-1001", "Invoice Date: 2026-12-23", "PO Number: CD-PO-1001",
      "Item: Copy Paper | Quantity: 100 | Unit Price: 100 | Amount: 10000", "Item: Delivery | Quantity: 1 | Unit Price: 1000 | Amount: 1000",
      "Subtotal: 11000", "Tax: 800", "Total: 11800"
    ]
  },
  {
    filename: "clean-brightwell.pdf",
    lines: [
      "INVOICE", "Vendor: Brightwell Tech Components", "Invoice Number: INV-2001", "Invoice Date: 2026-12-23", "PO Number: CD-PO-1002",
      "Item: Network Adapter | Quantity: 25 | Unit Price: 1000 | Amount: 25000", "Subtotal: 25000", "Tax: 2500", "Total: 27500"
    ]
  },
  {
    filename: "wrong-maths.pdf",
    lines: [
      "INVOICE", "Vendor: Maple Peak Packaging", "Invoice Number: INV-3001", "Invoice Date: 2026-12-23", "PO Number: CD-PO-1003",
      "Item: Cardboard Box | Quantity: 100 | Unit Price: 80 | Amount: 7000", "Subtotal: 7000", "Tax: 1400", "Total: 8400"
    ]
  },
  {
    filename: "unknown-po.pdf",
    lines: [
      "INVOICE", "Vendor: Paper Orbit Supplies", "Invoice Number: INV-4001", "Invoice Date: 2026-12-23", "PO Number: CD-PO-9999",
      "Item: Labels | Quantity: 20 | Unit Price: 100 | Amount: 2000", "Subtotal: 2000", "Tax: 180", "Total: 2180"
    ]
  },
  {
    filename: "po-mismatch.pdf",
    lines: [
      "INVOICE", "Vendor: Cobalt Stationery Works", "Invoice Number: INV-5001", "Invoice Date: 2026-12-23", "PO Number: CD-PO-1004",
      "Item: Office Set | Quantity: 1 | Unit Price: 15000 | Amount: 15000", "Subtotal: 15000", "Tax: 0", "Total: 15000"
    ]
  },
  {
    filename: "duplicate-paper-orbit.pdf",
    lines: [
      "INVOICE", "Vendor: Paper Orbit Supplies", "Invoice Number: INV-1001", "Invoice Date: 2026-12-23", "PO Number: CD-PO-1001",
      "Item: Copy Paper | Quantity: 100 | Unit Price: 100 | Amount: 10000", "Item: Delivery | Quantity: 1 | Unit Price: 1000 | Amount: 1000",
      "Subtotal: 11000", "Tax: 800", "Total: 11800", "This is a second invented copy for duplicate testing."
    ]
  }
];

await mkdir(samplesDirectory, { recursive: true });
await Promise.all(
  invoices.map(({ filename, lines }) => writeFile(path.join(samplesDirectory, filename), makePdf(lines)))
);

console.log(`Created ${invoices.length} invented invoice PDFs in ${samplesDirectory}`);
