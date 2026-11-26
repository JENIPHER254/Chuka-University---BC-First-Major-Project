import test from 'node:test';
import assert from 'node:assert/strict';
import { appendQuery, createUrlBuilder } from '../../integrations/business-central/bc.urls.js';
import { createTestBcConfig, TEST_COMPANY_ID } from '../fixtures/bc.fixtures.js';

const API_ROOT = 'http://localhost:7048/BC260/api/chukauniversity/admissions/v1.0';
const COMPANY_ROOT = `${API_ROOT}/companies(${TEST_COMPANY_ID})`;

test('builds company-scoped API collection URLs', () => {
  const urls = createUrlBuilder(createTestBcConfig());

  assert.equal(urls.apiPageUrl('students'), `${COMPANY_ROOT}/students`);
  assert.equal(urls.apiPageUrl('studentApplications'), `${COMPANY_ROOT}/studentApplications`);
});

test('quotes and escapes string keys', () => {
  const urls = createUrlBuilder(createTestBcConfig());

  assert.equal(urls.apiPageUrl('programmes', 'TUITION01'), `${COMPANY_ROOT}/programmes('TUITION01')`);
  assert.equal(urls.apiPageUrl('programmes', "O'Brien"), `${COMPANY_ROOT}/programmes('O''Brien')`);
});

test('uses named key pairs for composite-key entities', () => {
  const urls = createUrlBuilder(createTestBcConfig());
  const url = urls.apiPageUrl('unitRegistrations', [
    { field: 'Registration No.', value: 'REG0001' },
    { field: 'Line No.', value: 10000 },
  ]);

  assert.equal(
    url,
    `${COMPANY_ROOT}/unitRegistrations(Registration No.='REG0001',Line No.=10000)`,
  );
});

test('builds ODataV4 unbound action URLs with an encoded company name', () => {
  const urls = createUrlBuilder(createTestBcConfig());

  assert.equal(
    urls.actionUrl('SubmitApplication'),
    'http://localhost:7048/BC260/ODataV4/admissionActions_SubmitApplication?company=Chuka%20University',
  );
});

test('builds SOAP codeunit URLs with an encoded company name and service', () => {
  const urls = createUrlBuilder(createTestBcConfig());

  assert.equal(
    urls.soapActionUrl('ChukaAdmissionsManagement'),
    'http://localhost:7047/BC260/WS/Chuka%20University/Codeunit/ChukaAdmissionsManagement',
  );
});

test('normalises a trailing slash on the base URL', () => {
  const urls = createUrlBuilder(
    createTestBcConfig({ baseUrl: 'http://localhost:7048/BC260/' }),
  );

  assert.equal(urls.apiPageUrl('units'), `${COMPANY_ROOT}/units`);
});

test('fails loudly when the identifier its URL family needs is missing', () => {
  const withoutCompanyId = createUrlBuilder(createTestBcConfig({ companyId: undefined }));
  assert.throws(() => withoutCompanyId.apiPageUrl('students'), /BC_COMPANY_ID/);

  const withoutCompanyName = createUrlBuilder(createTestBcConfig({ companyName: undefined }));
  assert.throws(() => withoutCompanyName.actionUrl('SubmitApplication'), /BC_COMPANY_NAME/);
});

test('builds the metadata and company-discovery URLs used by the probe script', () => {
  const urls = createUrlBuilder(createTestBcConfig());

  assert.equal(urls.apiMetadataUrl(), `${API_ROOT}/$metadata`);
  assert.equal(urls.odataMetadataUrl(), 'http://localhost:7048/BC260/ODataV4/$metadata');
  assert.equal(urls.companiesCollectionUrl(), `${API_ROOT}/companies`);
});

test('appends OData query parameters safely', () => {
  assert.equal(
    appendQuery('http://x/students', { $filter: "status eq 'Submitted'", $top: 50 }),
    'http://x/students?%24filter=status+eq+%27Submitted%27&%24top=50',
  );

  assert.equal(appendQuery('http://x/students', undefined), 'http://x/students');
  assert.equal(appendQuery('http://x/students', { $top: null }), 'http://x/students');
});
