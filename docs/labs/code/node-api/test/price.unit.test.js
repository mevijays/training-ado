const { priceWithDiscount } = require('../src/price');

test('applies the discount', () => {
  expect(priceWithDiscount(200, 25)).toBe(150);
});

test('0 and 100 percent are allowed', () => {
  expect(priceWithDiscount(80, 0)).toBe(80);
  expect(priceWithDiscount(80, 100)).toBe(0);
});

test.each([[-1, 10], [NaN, 10], ['5', 10]])('rejects price %p', (price, percent) => {
  expect(() => priceWithDiscount(price, percent)).toThrow(RangeError);
});

test.each([-1, 101, '10'])('rejects percent %p', (percent) => {
  expect(() => priceWithDiscount(100, percent)).toThrow(RangeError);
});
