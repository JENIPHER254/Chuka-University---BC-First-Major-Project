/**
 * Test fixtures for the Business Central integration.
 *
 * The fake fetch is the mechanism that lets every unit and integration test run
 * without a live BC260 server: the client takes `fetchImpl` as an argument, and
 * tests hand it a function that records calls and returns canned OData payloads.
 */

export const TEST_COMPANY_ID = '11111111-2222-3333-4444-555555555555';
export const TEST_ACCESS_KEY = 'test-access-key-should-never-be-logged';

export function createTestBcConfig(overrides = {}) {
  return {
    baseUrl: 'http://localhost:7048/BC260',
    soapUrl: 'http://localhost:7047/BC260/WS',
    actionProtocol: 'odata',
    companyId: TEST_COMPANY_ID,
    companyName: 'Chuka University',
    authMode: 'basic',
    username: 'svc.api@chuka.ac.ke',
    accessKey: TEST_ACCESS_KEY,
    api: { publisher: 'chukauniversity', group: 'admissions', version: 'v1.0' },
    actionService: 'admissionActions',
    timeoutMs: 5000,
    maxPages: 5,
    configured: true,
    ...overrides,
  };
}

/** Build a fetch that returns queued responses (or calls a handler) and records calls. */
export function createFakeFetch(handler) {
  const calls = [];

  const fetchImpl = async (url, options = {}) => {
    const request = { url: String(url), options };
    calls.push(request);

    const response =
      typeof handler === 'function' ? await handler(request.url, options) : handler.shift();

    if (!response) throw new Error(`Unexpected request in test: ${request.url}`);
    return response;
  };

  return { fetchImpl, calls };
}

export function jsonResponse(body, { status = 200 } = {}) {
  return new Response(body === undefined ? null : JSON.stringify(body), {
    status,
    headers: { 'content-type': 'application/json' },
  });
}

export function emptyResponse({ status = 204 } = {}) {
  return new Response(null, { status });
}

export function bcErrorResponse(status, { code = 'BadRequest', message } = {}) {
  return jsonResponse({ error: { code, message } }, { status });
}

/** Business Central collection page, optionally with a continuation link. */
export function odataCollection(value, nextLink) {
  return {
    '@odata.context': `http://localhost:7048/BC260/api/chukauniversity/admissions/v1.0/$metadata#${'students'}`,
    value,
    ...(nextLink ? { '@odata.nextLink': nextLink } : {}),
  };
}

/** Action response for a procedure that returns a value (e.g. a registration no.). */
export function actionValueResponse(value) {
  return {
    '@odata.context': 'http://localhost:7048/BC260/ODataV4/$metadata#Edm.String',
    value,
  };
}
