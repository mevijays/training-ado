/** Price after a discount in percent, rounded to two decimals. */
function discount(price, percent) {
  if (!Number.isFinite(price) || price < 0) throw new RangeError('price must be 0 or more');
  if (!Number.isFinite(percent) || percent < 0 || percent > 100) throw new RangeError('percent must be 0 to 100');
  return Math.round(price * (100 - percent)) / 100;
}

module.exports = { discount };
