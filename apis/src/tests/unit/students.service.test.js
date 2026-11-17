import test from 'node:test';
import assert from 'node:assert/strict';
import { createStudentsService } from '../../modules/students/students.service.js';

function record(index) {
  return { no: `ADM${String(index).padStart(4, '0')}`, blocked: false };
}

test('listAll walks every page instead of stopping at the first 100', async () => {
  const records = Array.from({ length: 101 }, (_, index) => record(index + 1));
  const requests = [];
  const resource = {
    async list({ top, skip }) {
      requests.push({ top, skip });
      return { items: records.slice(skip, skip + top), truncated: false, pages: 1 };
    },
  };

  const result = await createStudentsService({ resource }).listAll({});

  assert.equal(result.count, 101);
  assert.equal(result.items.length, 101);
  assert.equal(result.truncated, false);
  assert.deepEqual(requests, [
    { top: 100, skip: 0 },
    { top: 100, skip: 100 },
  ]);
});

test('listAll stops at a short page and keeps the filter', async () => {
  const requests = [];
  const resource = {
    async list({ filter, top, skip }) {
      requests.push({ filter, top, skip });
      return { items: [record(1)], truncated: false, pages: 1 };
    },
  };

  const result = await createStudentsService({ resource }).listAll({ programmeCode: '101' });

  assert.equal(result.count, 1);
  assert.equal(requests.length, 1);
  assert.equal(requests[0].filter, "programmeCode eq '101'");
});
