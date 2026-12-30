const test = require('node:test');
const assert = require('node:assert');
const { discount } = require('..');

test('calculates the discount', () => assert.equal(discount(100, 10), 90));
test('refuses more than 100 percent', () => assert.throws(() => discount(100, 101), RangeError));
