import test from 'node:test';
import assert from 'node:assert/strict';
import { toProgramme, toProgrammeList } from '../../modules/academic/programmes/programmes.mapper.js';

const bcRecord = {
  '@odata.etag': 'W/"x"',
  code: '101',
  name: 'Bachelor of Science in Computer Science',
  qualificationLevel: 'Degree',
  noOfStages: 4,
  blocked: false,
  upfrontPaymentPct: 0,
};

test('maps a BC programme record onto the API contract', () => {
  assert.deepEqual(toProgramme(bcRecord), {
    code: '101',
    name: 'Bachelor of Science in Computer Science',
    qualificationLevel: 'Degree',
    noOfStages: 4,
    blocked: false,
    upfrontPaymentPct: 0,
  });
});

test('does not leak @odata metadata into the API response', () => {
  assert.equal('@odata.etag' in toProgramme(bcRecord), false);
});

test('keeps types exact — no string-to-number coercion', () => {
  const mapped = toProgramme({ ...bcRecord, noOfStages: 4, upfrontPaymentPct: 50 });

  assert.equal(mapped.noOfStages, 4);
  assert.equal(mapped.upfrontPaymentPct, 50);
  assert.equal(typeof mapped.noOfStages, 'number');
});

test('accepts an uninitialised qualification level as null instead of inventing one', () => {
  assert.equal(toProgramme({ ...bcRecord, qualificationLevel: '' }).qualificationLevel, null);
  assert.equal(toProgramme({ ...bcRecord, qualificationLevel: undefined }).qualificationLevel, null);
});

test('rejects a record missing a value AL guarantees, rather than defaulting it', () => {
  for (const field of ['code', 'noOfStages', 'upfrontPaymentPct']) {
    const record = { ...bcRecord };
    delete record[field];

    assert.throws(
      () => toProgramme(record),
      (error) => {
        assert.equal(error.status, 502);
        assert.equal(error.code, 'BC_INVALID_RESPONSE');
        assert.match(error.message, new RegExp(field));
        return true;
      },
      `expected missing ${field} to be rejected`,
    );
  }
});

test('rejects a malformed record instead of returning a half-empty object', () => {
  assert.throws(() => toProgramme(null), /invalid programme record/);
  assert.throws(() => toProgramme({ ...bcRecord, noOfStages: '4' }), /noOfStages/);
  assert.throws(() => toProgrammeList({ value: [] }), /programmes collection/);
});

test('treats an empty programme name as valid data', () => {
  assert.equal(toProgramme({ ...bcRecord, name: '' }).name, '');
});

test('maps a list', () => {
  const mapped = toProgrammeList([bcRecord, { ...bcRecord, code: '102' }]);

  assert.equal(mapped.length, 2);
  assert.equal(mapped[1].code, '102');
});
