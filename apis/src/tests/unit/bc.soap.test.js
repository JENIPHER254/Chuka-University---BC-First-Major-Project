import test from 'node:test';
import assert from 'node:assert/strict';
import {
  buildSoapEnvelope,
  extractSoapFault,
  extractSoapResult,
} from '../../integrations/business-central/bc.soap.js';

test('builds a SOAP envelope and SOAPAction namespace', () => {
  const xml = buildSoapEnvelope('ChukaAdmissionsManagement', 'GetPasswordHash', {
    email: 'student@example.com',
  });

  assert.match(xml, /<GetPasswordHash xmlns="urn:microsoft-dynamics-schemas\/codeunit\/ChukaAdmissionsManagement">/);
  assert.match(xml, /<email xmlns="urn:microsoft-dynamics-schemas\/codeunit\/ChukaAdmissionsManagement">student@example\.com<\/email>/);
});

test('escapes SOAP parameter values', () => {
  const xml = buildSoapEnvelope('ChukaAdmissionsManagement', 'SubmitApplication', {
    payloadJson: '{"name":"A & B","amount":1}',
  });

  assert.match(xml, /A &amp; B/);
  assert.doesNotMatch(xml, /<amount>/);
});

test('extracts a SOAP return value', () => {
  const xml = '<soap:Envelope xmlns:soap="http://schemas.xmlsoap.org/soap/envelope/"><soap:Body><GetPasswordHash_Result xmlns="urn:microsoft-dynamics-schemas/codeunit/ChukaAdmissionsManagement"><return_value>HASH&amp;VALUE</return_value></GetPasswordHash_Result></soap:Body></soap:Envelope>';

  assert.equal(extractSoapResult(xml, 'GetPasswordHash'), 'HASH&VALUE');
});

test('extracts SOAP faults', () => {
  const xml = '<soap:Envelope><soap:Body><soap:Fault><faultstring>Setup incomplete</faultstring></soap:Fault></soap:Body></soap:Envelope>';

  assert.equal(extractSoapFault(xml), 'Setup incomplete');
});
