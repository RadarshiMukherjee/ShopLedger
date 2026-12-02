'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const invoice = require('../lib/invoice');
const pricing = require('../lib/pricing');

function line(name, sku, hsn, price, qty, gstRate) {
  return { name, sku, hsn, price, qty, gstRate };
}

function assertCurrentFigures(order, expectedInvoice, expectedCheckout) {
  const invoiceFigures = invoice.computeInvoiceFigures(order);
  const checkoutFigures = pricing.computeTotals(order.items, order.coupon);

  assert.deepEqual({
    subtotal: invoiceFigures.subtotal,
    discount: invoiceFigures.discount,
    tax: invoiceFigures.tax,
    cgst: invoiceFigures.cgst,
    sgst: invoiceFigures.sgst,
    total: invoiceFigures.total,
    gstPercents: invoiceFigures.rows.map((row) => row.gstPercent),
    lineTaxes: invoiceFigures.rows.map((row) => row.lineTax)
  }, expectedInvoice);

  assert.deepEqual({
    subtotal: checkoutFigures.subtotal,
    discount: checkoutFigures.discount,
    tax: checkoutFigures.tax,
    total: checkoutFigures.total
  }, expectedCheckout);
}

test('CURRENT BEHAVIOUR: order #1001 invoice uses supplied 5% and 18% rates with no coupon', () => {
  const order = {
    id: 1001,
    coupon: '',
    items: [
      line('Assam CTC Masala Chai 250g', 'BEV-001', '0902', 140, 2, 18),
      line('Unpolished Toor Dal 1kg', 'GRN-002', '0713', 165, 2, 5)
    ]
  };

  assertCurrentFigures(order, {
    subtotal: 610,
    discount: 0,
    tax: 66.9,
    cgst: 33.45,
    sgst: 33.45,
    total: 676.9,
    gstPercents: [18, 5],
    lineTaxes: [50.4, 16.5]
  }, {
    subtotal: 610,
    discount: 0,
    tax: 66.9,
    total: 676.9
  });
});

test('INVOICE MATCHES CHECKOUT: order #1002 SAVE10 discount is applied before GST', () => {
  const order = {
    id: 1002,
    coupon: 'SAVE10',
    items: [
      line('Indrayani Basmati Rice 5kg', 'GRN-001', '1006', 640, 1, 5),
      line('Cold-Pressed Sunflower Oil 1L', 'OIL-001', '1512', 190, 2, 5)
    ]
  };

  assertCurrentFigures(order, {
    subtotal: 1020,
    discount: 102,
    tax: 45.9,
    cgst: 22.95,
    sgst: 22.95,
    total: 963.9,
    gstPercents: [5, 5],
    lineTaxes: [28.8, 17.1]
  }, {
    subtotal: 1020,
    discount: 102,
    tax: 45.9,
    total: 963.9
  });
});

test('INVOICE MATCHES CHECKOUT: order #1004 SAVE10 respects the ₹150 discount cap', () => {
  const order = {
    id: 1004,
    coupon: 'SAVE10',
    items: [
      line('Cold-Pressed Groundnut Oil 5L', 'OIL-002', '1508', 1120, 2, 5)
    ]
  };

  assertCurrentFigures(order, {
    subtotal: 2240,
    discount: 150,
    tax: 104.5,
    cgst: 52.25,
    sgst: 52.25,
    total: 2194.5,
    gstPercents: [5],
    lineTaxes: [104.5]
  }, {
    subtotal: 2240,
    discount: 150,
    tax: 104.5,
    total: 2194.5
  });
});

test('CURRENT BEHAVIOUR: order #1008 all 18% items and no coupon match checkout', () => {
  const order = {
    id: 1008,
    coupon: '',
    items: [
      line('Assam CTC Masala Chai 250g', 'BEV-001', '0902', 140, 1, 18),
      line('Kokum Sherbet Concentrate 750ml', 'BEV-003', '2106', 180, 2, 18)
    ]
  };

  assertCurrentFigures(order, {
    subtotal: 500,
    discount: 0,
    tax: 90,
    cgst: 45,
    sgst: 45,
    total: 590,
    gstPercents: [18, 18],
    lineTaxes: [25.2, 64.8]
  }, {
    subtotal: 500,
    discount: 0,
    tax: 90,
    total: 590
  });
});

test('invoice matches checkout HSN GST and capped coupon for order #1004', () => {
  const order = {
    id: 1004,
    coupon: 'SAVE10',
    items: [
      line('Cold-Pressed Groundnut Oil 5L', 'OIL-002', '1508', 1120, 2)
    ]
  };
  const checkoutFigures = pricing.computeTotals(order.items, order.coupon);
  const invoiceFigures = invoice.computeInvoiceFigures(order);

  assert.deepEqual({
    subtotal: invoiceFigures.subtotal,
    discount: invoiceFigures.discount,
    tax: invoiceFigures.tax,
    cgst: invoiceFigures.cgst,
    sgst: invoiceFigures.sgst,
    total: invoiceFigures.total,
    gstPercents: invoiceFigures.rows.map((row) => row.gstPercent),
    lineTaxes: invoiceFigures.rows.map((row) => row.lineTax)
  }, {
    subtotal: checkoutFigures.subtotal,
    discount: checkoutFigures.discount,
    tax: checkoutFigures.tax,
    cgst: checkoutFigures.cgst,
    sgst: checkoutFigures.sgst,
    total: checkoutFigures.total,
    gstPercents: [5],
    lineTaxes: [104.5]
  });
});
