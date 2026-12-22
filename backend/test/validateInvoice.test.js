import test from "node:test";
import assert from "node:assert/strict";
import { validateInvoice } from "../src/services/validateInvoice.js";

const matchingPurchaseOrder = {
  poNumber: "CD-PO-1001",
  vendor: "Paper Orbit Supplies",
  total: 11800
};

function validInvoice(overrides = {}) {
  return {
    invoiceNumber: "INV-1001",
    vendor: "Paper Orbit Supplies",
    poNumber: "CD-PO-1001",
    items: [
      { description: "Copy Paper", quantity: 100, unitPrice: 100, amount: 10000 },
      { description: "Delivery", quantity: 1, unitPrice: 1000, amount: 1000 }
    ],
    subtotal: 11000,
    tax: 800,
    total: 11800,
    ...overrides
  };
}

function issueCodes(invoice, options) {
  return validateInvoice(invoice, options).map((issue) => issue.code);
}

test("accepts a clean invoice", () => {
  assert.deepEqual(issueCodes(validInvoice(), { purchaseOrder: matchingPurchaseOrder }), []);
});

test("flags a missing invoice number", () => {
  assert.deepEqual(
    issueCodes(validInvoice({ invoiceNumber: null }), { purchaseOrder: matchingPurchaseOrder }),
    ["MISSING_FIELD"]
  );
});

test("flags a missing vendor", () => {
  assert.deepEqual(
    issueCodes(validInvoice({ vendor: null }), { purchaseOrder: matchingPurchaseOrder }),
    ["MISSING_FIELD", "PO_MISMATCH"]
  );
});

test("flags a missing total", () => {
  assert.deepEqual(
    issueCodes(validInvoice({ total: null }), { purchaseOrder: matchingPurchaseOrder }),
    ["MISSING_FIELD", "PO_MISMATCH"]
  );
});

test("allows an item rounding difference of one rupee", () => {
  const invoice = validInvoice({
    items: [{ description: "Copy Paper", quantity: 100, unitPrice: 100, amount: 10001 }]
  });

  assert.deepEqual(issueCodes(invoice, { purchaseOrder: matchingPurchaseOrder }), []);
});

test("flags item maths beyond the one-rupee tolerance", () => {
  const invoice = validInvoice({
    items: [{ description: "Copy Paper", quantity: 100, unitPrice: 100, amount: 9998 }]
  });

  assert.deepEqual(issueCodes(invoice, { purchaseOrder: matchingPurchaseOrder }), ["ITEM_MATH"]);
});

test("allows a total rounding difference of one rupee", () => {
  assert.deepEqual(
    issueCodes(validInvoice({ total: 11799 }), { purchaseOrder: { ...matchingPurchaseOrder, total: 11799 } }),
    [],
  );
});

test("flags total maths beyond the one-rupee tolerance", () => {
  assert.deepEqual(
    issueCodes(validInvoice({ total: 11798 }), { purchaseOrder: { ...matchingPurchaseOrder, total: 11798 } }),
    ["TOTAL_MATH"]
  );
});

test("flags a duplicate vendor and invoice number", () => {
  assert.deepEqual(
    issueCodes(validInvoice(), { purchaseOrder: matchingPurchaseOrder, isDuplicate: true }),
    ["DUPLICATE"]
  );
});

test("flags a missing purchase order number", () => {
  assert.deepEqual(
    issueCodes(validInvoice({ poNumber: null }), { purchaseOrder: null }),
    ["PO_NOT_FOUND"]
  );
});

test("flags an unknown purchase order", () => {
  assert.deepEqual(
    issueCodes(validInvoice({ poNumber: "CD-PO-9999" }), { purchaseOrder: null }),
    ["PO_NOT_FOUND"]
  );
});

test("flags a vendor that does not match the purchase order", () => {
  assert.deepEqual(
    issueCodes(validInvoice({ vendor: "Other Vendor" }), { purchaseOrder: matchingPurchaseOrder }),
    ["PO_MISMATCH"]
  );
});

test("flags a total that does not match the purchase order", () => {
  assert.deepEqual(
    issueCodes(validInvoice({ total: 11700 }), { purchaseOrder: matchingPurchaseOrder }),
    ["TOTAL_MATH", "PO_MISMATCH"]
  );
});
