export const round2 = (value) => Math.round((Number(value || 0) + Number.EPSILON) * 100) / 100;

export function computeTotals({ subtotal, discount = 0, gstRate = 0 }) {
  const safeSubtotal = round2(Math.max(0, Number(subtotal || 0)));
  const safeDiscount = round2(Math.max(0, Number(discount || 0)));
  if (safeDiscount > safeSubtotal) {
    const err = new Error('Discount cannot exceed subtotal');
    err.statusCode = 400;
    throw err;
  }
  const safeGstRate = round2(Math.max(0, Math.min(100, Number(gstRate || 0))));
  const taxable = round2(safeSubtotal - safeDiscount);
  const gstAmount = round2((taxable * safeGstRate) / 100);
  const totalAmount = round2(taxable + gstAmount);

  return {
    subtotal: safeSubtotal,
    discount: safeDiscount,
    gstRate: safeGstRate,
    gstAmount,
    totalAmount,
  };
}

export function computePaymentState(totalAmount, paidAmount) {
  const total = round2(Math.max(0, Number(totalAmount || 0)));
  const paid = round2(Math.max(0, Number(paidAmount || 0)));

  if (paid > total + 0.01) {
    const err = new Error('Paid amount cannot exceed total amount');
    err.statusCode = 400;
    throw err;
  }

  const clampedPaid = Math.min(total, paid);
  const remainingAmount = round2(Math.max(0, total - clampedPaid));

  let paymentStatus = 'Unpaid';
  if (remainingAmount <= 0.01 && total >= 0) {
    paymentStatus = total === 0 && clampedPaid === 0 ? 'Paid' : 'Paid';
  } else if (clampedPaid > 0) {
    paymentStatus = 'Partial';
  }

  return {
    paidAmount: clampedPaid,
    remainingAmount,
    paymentStatus,
  };
}
