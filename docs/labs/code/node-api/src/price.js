// Pure business logic. Easy to unit test because it needs no server.
function priceWithDiscount(price, percent) {
  if (!Number.isFinite(price) || price < 0) {
    throw new RangeError('price must be a number that is 0 or more');
  }
  if (!Number.isFinite(percent) || percent < 0 || percent > 100) {
    throw new RangeError('percent must be between 0 and 100');
  }
  return Math.round(price * (100 - percent)) / 100;
}

module.exports = { priceWithDiscount };
