import test from 'node:test';
import assert from 'node:assert/strict';
import {
  buildProgrammeFilter,
  createProgrammesService,
} from '../../modules/academic/programmes/programmes.service.js';

const programmeRecord = {
  code: '101',
  name: 'Nursing',
  qualificationLevel: 'Degree',
  noOfStages: 4,
  blocked: false,
  upfrontPaymentPct: 50,
};

function fakeResource({ items = [], truncated = false, pages = 1, one = programmeRecord } = {}) {
  const calls = [];
  return {
    calls,
    async list(options) {
      calls.push({ method: 'list', options });
      return { items, truncated, pages };
    },
    async getByCode(code) {
      calls.push({ method: 'getByCode', code });
      return one;
    },
  };
}

test('builds an OData filter only from the options that were supplied', () => {
  assert.equal(buildProgrammeFilter({}), undefined);
  assert.equal(buildProgrammeFilter({ blocked: true }), 'blocked eq true');
  assert.equal(
    buildProgrammeFilter({ blocked: false, qualificationLevel: 'Degree' }),
    "blocked eq false and qualificationLevel eq 'Degree'",
  );
  assert.equal(buildProgrammeFilter({ search: 'Nursing' }), "contains(name,'Nursing')");
});

test('escapes quotes so search input cannot break or extend the filter', () => {
  assert.equal(
    buildProgrammeFilter({ search: "O'Brien" }),
    "contains(name,'O''Brien')",
  );
  assert.equal(
    buildProgrammeFilter({ qualificationLevel: "x' or blocked eq false or name eq '" }),
    "qualificationLevel eq 'x'' or blocked eq false or name eq '''",
  );
});

test('passes only the filter, top and skip down to the resource', async () => {
  const resource = fakeResource({ items: [programmeRecord] });
  const service = createProgrammesService({ resource });

  await service.list({ top: 10, skip: 20, blocked: true });

  assert.deepEqual(resource.calls[0], {
    method: 'list',
    options: { filter: 'blocked eq true', top: 10, skip: 20 },
  });
});

test('reports paging state without pretending a full page is the whole result', async () => {
  const service = createProgrammesService({
    resource: fakeResource({ items: [programmeRecord, programmeRecord] }),
  });

  const result = await service.list({ top: 2, skip: 0 });

  assert.equal(result.items.length, 2);
  assert.equal(result.page.hasMore, true);
  assert.equal(result.page.truncated, false);
  assert.equal(result.page.returned, 2);
});

test('surfaces a capped @odata.nextLink walk as truncated', async () => {
  const service = createProgrammesService({
    resource: fakeResource({ items: [programmeRecord], truncated: true, pages: 20 }),
  });

  const result = await service.list({ top: 50, skip: 0 });

  assert.equal(result.page.truncated, true);
  assert.equal(result.page.bcPages, 20);
});

test('maps a single programme and passes the code through unchanged', async () => {
  const resource = fakeResource();
  const service = createProgrammesService({ resource });

  const programme = await service.getByCode('101');

  assert.equal(programme.code, '101');
  assert.deepEqual(resource.calls[0], { method: 'getByCode', code: '101' });
});
