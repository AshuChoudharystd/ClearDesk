const ROUNDING_TOLERANCE_RUPEES = 1;

function differsByMoreThanRoundingTolerance(left, right) {
  return Math.abs(left - right) > ROUNDING_TOLERANCE_RUPEES;
}

function hasNumber(value) {
  return typeof value === "number" && Number.isFinite(value);
}

function normaliseText(value) {
  return typeof value === "string" ? value.trim().toLowerCase() : "";
}

function addIssue(issues, code, message) {
  issues.push({ code, message });
}

export function validateInvoice(invoice, { purchaseOrder = null, isDuplicate = false } = {}) {
  const issues = [];

  for (const [field, label] of [
    ["invoiceNumber", "Invoice number"],
    ["vendor", "Vendor"],
    ["total", "Total"]
  ]) {
    if (invoice[field] === null || invoice[field] === undefined || invoice[field] === "") {
      addIssue(issues, "MISSING_FIELD", `${label} is missing.`);
    }
  }

  for (const item of invoice.items ?? []) {
    if (hasNumber(item.quantity) && hasNumber(item.unitPrice) && hasNumber(item.amount)) {
      const expectedAmount = item.quantity * item.unitPrice;
      if (differsByMoreThanRoundingTolerance(expectedAmount, item.amount)) {
        addIssue(
          issues,
          "ITEM_MATH",
          `Item "${item.description ?? "unknown"}" amount should be ${expectedAmount}, not ${item.amount}.`
        );
      }
    }
  }

  if (hasNumber(invoice.subtotal) && hasNumber(invoice.tax) && hasNumber(invoice.total)) {
    const expectedTotal = invoice.subtotal + invoice.tax;
    if (differsByMoreThanRoundingTolerance(expectedTotal, invoice.total)) {
      addIssue(
        issues,
        "TOTAL_MATH",
        `Subtotal plus tax should be ${expectedTotal}, not ${invoice.total}.`
      );
    }
  }

  if (isDuplicate) {
    addIssue(issues, "DUPLICATE", "An invoice with this vendor and invoice number already exists.");
  }

  if (!invoice.poNumber || !purchaseOrder) {
    addIssue(issues, "PO_NOT_FOUND", "The purchase order number is missing or unknown.");
  } else {
    const vendorMatches = normaliseText(invoice.vendor) === normaliseText(purchaseOrder.vendor);
    const totalMatches = hasNumber(invoice.total)
      && hasNumber(purchaseOrder.total)
      && !differsByMoreThanRoundingTolerance(invoice.total, purchaseOrder.total);

    if (!vendorMatches || !totalMatches) {
      addIssue(issues, "PO_MISMATCH", "The invoice vendor or total does not match its purchase order.");
    }
  }

  return issues;
}
