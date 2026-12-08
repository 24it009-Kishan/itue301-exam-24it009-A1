/**
 * Calculates courier charge in INR, rounded to the nearest rupee.
 * Standard = 50 + (20 * weightKg)
 * Express = (50 + 20 * weightKg) * 1.5
 */
const calculateCharge = (weightKg, serviceType) => {
  const baseCharge = 50 + 20 * Number(weightKg);
  const total = serviceType === 'express' ? baseCharge * 1.5 : baseCharge;
  return Math.round(total);
};

module.exports = {
  calculateCharge,
};
