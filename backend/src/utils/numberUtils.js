/**
 * Standard invoice rounding rule:
 * - Decimal values below 0.5: round down using Math.floor
 * - Decimal values equal to or above 0.5: round up using Math.ceil
 */
export const roundInvoiceAmount = (value) => {
  const num = Number(value);
  if (!Number.isFinite(num)) return 0;
  const isNegative = num < 0;
  const absVal = Math.abs(num);
  const fractional = absVal - Math.floor(absVal);
  const roundedAbs = fractional >= 0.5 ? Math.ceil(absVal) : Math.floor(absVal);
  return isNegative ? -roundedAbs : roundedAbs;
};
