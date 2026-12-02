import test from "node:test";
import assert from "node:assert/strict";
import {
  computeLineTotal,
  computeInvoiceTotals,
  formatInr,
  formatInvoiceDate,
} from "./billing.ts";

test("computeLineTotal multiplies quantity and rate safely", () => {
  assert.equal(computeLineTotal(2, 5000), 10000);
  assert.equal(computeLineTotal(-1, 5000), 0);
});

test("computeInvoiceTotals calculates subtotal, discount, GST, and total", () => {
  const items = [
    { quantity: 1, unit_rate: 45000 },
    { quantity: 1, unit_rate: 8000 },
    { quantity: 2, unit_rate: 5000 },
  ];
  const withGst = computeInvoiceTotals(items, true, 18, 0);
  assert.equal(withGst.subtotal, 63000);
  assert.equal(withGst.tax_amount, 11340);
  assert.equal(withGst.total_amount, 74340);

  const withoutGst = computeInvoiceTotals(items, false, 18, 3000);
  assert.equal(withoutGst.subtotal, 63000);
  assert.equal(withoutGst.tax_amount, 0);
  assert.equal(withoutGst.total_amount, 60000);
});

test("formatInr formats Indian numbering with rupee symbol", () => {
  assert.equal(formatInr(74340), "₹74,340");
  assert.equal(formatInr(45000, false), "45,000");
});

test("formatInvoiceDate formats ISO dates cleanly", () => {
  assert.equal(formatInvoiceDate("2026-12-02"), "02 Dec 2026");
});
