import test from 'node:test';
import assert from 'node:assert/strict';
import { allOf, contains, equals, odataString } from '../../shared/utils/odata.js';
import {
  invalidRecord,
  mapList,
  optionalDate,
  optionalText,
  requireInteger,
  requireNumber,
  requireText,
} from '../../shared/utils/mapping.js';
import { buildPage } from '../../shared/utils/page.js';

test('quotes and escapes OData strings', () => {
  assert.equal(odataString('Nursing'), "'Nursing'");
  assert.equal(odataString("O'Brien"), "'O''Brien'");
  assert.equal(odataString("x' or 1 eq 1 or name eq '"), "'x'' or 1 eq 1 or name eq '''");
});

test('builds equality clauses with the right literal type', () => {
  assert.equal(equals('code', '101'), "code eq '101'");
  assert.equal(equals('blocked', true), 'blocked eq true');
  assert.equal(equals('stage', 0), 'stage eq 0');
});

test('builds contains clauses', () => {
  assert.equal(contains('name', 'Computing'), "contains(name,'Computing')");
});

test('joins the clauses that were supplied and drops the rest', () => {
  assert.equal(allOf(undefined, 'a eq 1', undefined, 'b eq 2'), 'a eq 1 and b eq 2');
  assert.equal(allOf(undefined, undefined), undefined);
  assert.equal(allOf(), undefined);
});

test('a required value that BC omitted is an upstream contract error', () => {
  assert.throws(
    () => requireText({}, 'code', 'unit'),
    (error) => {
      assert.equal(error.status, 502);
      assert.equal(error.code, 'BC_INVALID_RESPONSE');
      assert.match(error.message, /invalid unit record \(code/);
      return true;
    },
  );

  assert.throws(() => requireInteger({ noOfStages: '4' }, 'noOfStages', 'programme'), /integer/);
  assert.throws(() => requireNumber({ amount: null }, 'amount', 'charge'), /number/);
});

test('optional values become null rather than a guess', () => {
  assert.equal(optionalText({ note: '' }, 'note'), null);
  assert.equal(optionalText({}, 'note'), null);
  assert.equal(optionalText({ note: 'x' }, 'note'), 'x');
});

test('dates must be YYYY-MM-DD or absent — never an ambiguous string', () => {
  assert.equal(optionalDate({ startDate: '2026-01-05' }, 'startDate', 'year'), '2026-01-05');
  assert.equal(optionalDate({ startDate: '' }, 'startDate', 'year'), null);
  assert.equal(optionalDate({}, 'startDate', 'year'), null);
  assert.throws(() => optionalDate({ startDate: '05/01/2026' }, 'startDate', 'year'), /YYYY-MM-DD/);
});

test('a collection that is not an array is rejected', () => {
  assert.deepEqual(mapList([1, 2], (value) => value * 2, 'things'), [2, 4]);
  assert.throws(() => mapList({ value: [] }, (v) => v, 'things'), /things collection/);
});

test('invalidRecord keeps the received keys for the server log', () => {
  const error = invalidRecord('unit', 'code missing', { name: 'x', blocked: false });

  assert.equal(error.code, 'BC_INVALID_RESPONSE');
  assert.deepEqual(error.details.receivedKeys, ['name', 'blocked']);
});

test('page metadata distinguishes a full page from a truncated walk', () => {
  assert.deepEqual(buildPage({ top: 2, skip: 0, returned: 2, truncated: false, bcPages: 1 }), {
    top: 2,
    skip: 0,
    returned: 2,
    hasMore: true,
    truncated: false,
    bcPages: 1,
  });

  assert.equal(
    buildPage({ top: 50, skip: 0, returned: 10, truncated: true, bcPages: 20 }).hasMore,
    false,
  );
});
