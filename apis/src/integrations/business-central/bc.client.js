import { appendQuery, createUrlBuilder } from './bc.urls.js';
import { createTransport } from './bc.transport.js';
import {
  mapBcError,
  mapBcTransportError,
  notConfiguredError,
  unexpectedResponse,
} from './bc.errors.js';
import { followPages } from './bc.pagination.js';
import { buildSoapEnvelope, extractSoapFault, extractSoapResult } from './bc.soap.js';

const WRITABLE_MASTER_DATA = new Set([
  'programmes',
  'academicYears',
  'semesters',
  'units',
  'studentCharges',
]);

const EDITABLE_ACADEMIC_MASTER_DATA = new Set([
  'programmes',
  'academicYears',
  'semesters',
  'units',
]);

/**
 * The single place that talks HTTP to Business Central.
 *
 * Responsibilities kept here (and deliberately out of services/controllers):
 *  - route construction (delegated to bc.urls.js)
 *  - transport and authentication (delegated to bc.transport.js — fetch/basic or NTLM)
 *  - request timeouts, JSON serialisation/parsing, response-shape validation
 *  - error translation (delegated to bc.errors.js)
 *  - OData pagination (delegated to bc.pagination.js)
 *  - correlation ids in logs, never credentials or payloads
 *
 * Both the transport and `fetchImpl` are injectable, which is how the whole
 * integration is tested without a live Business Central server or a domain
 * controller.
 *
 * Retry policy is intentionally absent: automatic retries are added in Phase 8,
 * for idempotent GETs only. Retrying a `postAction` blindly could submit an
 * application or generate an invoice twice.
 *
 * @param {object} options
 * @param {object} options.bc `config.bc`
 * @param {object} options.logger
 * @param {object} [options.transport] Pre-built transport (tests, custom auth)
 * @param {typeof fetch} [options.fetchImpl] Used by the default basic transport
 */
export function createBcClient({ bc, logger, transport, fetchImpl }) {
  const urls = createUrlBuilder(bc);
  // A transport abstracts HOW a request reaches BC (fetch/basic, NTLM, or a test
  // double); the client owns what the request means and what comes back.
  const channel = transport ?? createTransport({ bc, fetchImpl });

  function missingSettings() {
    const missing = [];
    if (!bc.baseUrl) missing.push('BC_BASE_URL');
    if (bc.actionProtocol === 'soap' && !bc.soapUrl) missing.push('BC_SOAP_URL');
    if (!bc.companyId) missing.push('BC_COMPANY_ID');
    if (!bc.companyName) missing.push('BC_COMPANY_NAME');
    if (!bc.username) missing.push('BC_USERNAME');
    if (bc.authMode === 'ntlm') {
      if (bc.password === undefined || bc.password === null) {
        missing.push('BC_PASSWORD');
      }
    } else if (!bc.accessKey) {
      missing.push('BC_ACCESS_KEY');
    }
    return missing;
  }

  function assertConfigured() {
    const missing = missingSettings();
    if (missing.length > 0) throw notConfiguredError(missing);
  }

  /** Query strings can carry personal data (e.g. an ID number filter) — log paths only. */
  function pathOf(url) {
    return url.split('?')[0];
  }

  function tryParseJson(text) {
    if (!text) return { parsed: true, value: null };
    try {
      return { parsed: true, value: JSON.parse(text) };
    } catch {
      return { parsed: false, value: undefined };
    }
  }

  /**
   * One HTTP round trip, including any authentication handshake the transport needs.
   *
   * @returns {Promise<{ status: number, headers: object, body: unknown }>}
   */
  async function request({
    method = 'GET',
    url,
    body,
    headers = {},
    timeoutMs = bc.timeoutMs,
    resourceType = 'api',
    expect = 'json',
    requestId,
  }) {
    assertConfigured();

    const startedAt = process.hrtime.bigint();
    let response;

    try {
      response = await channel.send({
        method,
        url,
        headers,
        body: body === undefined ? undefined : JSON.stringify(body),
        timeoutMs,
      });
    } catch (error) {
      const mapped = mapBcTransportError(error, {
        method,
        url: pathOf(url),
        timeoutMs,
      });
      logger.error('business central request failed', {
        requestId,
        method,
        path: pathOf(url),
        code: mapped.code,
      });
      throw mapped;
    }

    const { status, headers: responseHeaders, bodyText } = response;
    const { parsed, value } = tryParseJson(bodyText);
    const durationMs = Math.round(Number(process.hrtime.bigint() - startedAt) / 1e6);

    if (status < 200 || status >= 300) {
      const mapped = mapBcError({
        status,
        method,
        url: pathOf(url),
        // Keep raw text when BC answers with HTML (proxy/gateway errors).
        body: parsed ? value : bodyText.slice(0, 1000),
        resourceType,
      });
      logger.error('business central rejected the request', {
        requestId,
        method,
        path: pathOf(url),
        status,
        code: mapped.code,
        durationMs,
      });
      throw mapped;
    }

    logger.debug('business central request', {
      requestId,
      method,
      path: pathOf(url),
      status,
      durationMs,
    });

    if (expect === 'text') {
      return { status, headers: responseHeaders, body: bodyText };
    }

    if (!parsed) {
      throw unexpectedResponse('Business Central did not return valid JSON', {
        status,
        path: pathOf(url),
      });
    }

    return { status, headers: responseHeaders, body: value };
  }

  /**
   * Raw text read, for endpoints that answer XML rather than JSON — the
   * `$metadata` documents the probe script uses to verify the contract.
   */
  async function getText(url, { requestId, timeoutMs } = {}) {
    const { body, status } = await request({
      url,
      requestId,
      timeoutMs,
      expect: 'text',
      headers: { accept: 'application/xml, text/plain, */*' },
    });
    return { status, text: body };
  }

  /**
   * Read one record by key.
   * `key` is a scalar for single-key entities or `[{ field, value }]` for
   * composite keys such as unitRegistrations.
   */
  async function getOne(entitySet, key, { query, requestId, timeoutMs } = {}) {
    // Checked before building the URL: the builder needs the company id, and a
    // programming error there would otherwise surface as an unexplained 500.
    assertConfigured();
    const url = appendQuery(urls.apiPageUrl(entitySet, key), query);
    const { body } = await request({ url, requestId, timeoutMs });
    return body;
  }

  /**
   * Create a record through a writable AL API page.
   *
   * Only five entity sets allow insert (programmes, academicYears, semesters,
   * units, studentCharges); the rest are business records whose state changes are
   * AL operations, so there is no generic write path for them.
   *
   * Returns the record Business Central stored, not the payload that was sent: AL
   * applies its own defaults, and echoing the request would show values BC may
   * not hold. A duplicate key comes back as 409 and is mapped to CONFLICT.
   */
  async function create(entitySet, body, { requestId, timeoutMs } = {}) {
    assertWritableMasterData(entitySet);
    assertConfigured();
    const url = urls.apiPageUrl(entitySet);
    const { status, body: created } = await request({
      method: 'POST',
      url,
      body,
      requestId,
      timeoutMs,
    });

    return { status, record: created };
  }

  /**
   * Update one record on an explicitly writable master-data API page. BC requires
   * If-Match for OData updates; "*" is safe here because this integration does not
   * currently expose ETags to callers.
   */
  async function update(entitySet, key, body, { requestId, timeoutMs } = {}) {
    assertEditableAcademicMasterData(entitySet);
    assertConfigured();
    const url = urls.apiPageUrl(entitySet, key);

    await request({
      method: 'PATCH',
      url,
      body,
      headers: { 'if-match': '*' },
      requestId,
      timeoutMs,
    });

    const { body: record } = await request({ url, requestId, timeoutMs });
    return record;
  }

  /** Delete one record from an explicitly writable master-data API page. */
  async function deleteOne(entitySet, key, { requestId, timeoutMs } = {}) {
    assertEditableAcademicMasterData(entitySet);
    assertConfigured();
    const url = urls.apiPageUrl(entitySet, key);

    const { status } = await request({
      method: 'DELETE',
      url,
      headers: { 'if-match': '*' },
      requestId,
      timeoutMs,
    });

    return { status };
  }

  function assertWritableMasterData(entitySet) {
    if (!WRITABLE_MASTER_DATA.has(entitySet)) {
      throw new Error(`Business Central entity set "${entitySet}" is not writable master data`);
    }
  }

  function assertEditableAcademicMasterData(entitySet) {
    if (!EDITABLE_ACADEMIC_MASTER_DATA.has(entitySet)) {
      throw new Error(`Business Central entity set "${entitySet}" is not editable academic master data`);
    }
  }

  /**
   * Read every page of a collection, following `@odata.nextLink`.
   * Returns `{ items, truncated, pages }` so callers can disclose partial results.
   */
  async function getAll(entitySet, { query, maxPages = bc.maxPages, requestId, timeoutMs } = {}) {
    assertConfigured();
    const url = appendQuery(urls.apiPageUrl(entitySet), query);
    const first = await request({ url, requestId, timeoutMs });

    return followPages(
      (nextUrl) => request({ url: nextUrl, requestId, timeoutMs }),
      { url, body: first.body },
      { maxPages },
    );
  }

  /**
   * Call an ODataV4 unbound action on the published operations codeunit.
   *
   * Returns `{ status, value }`: procedures that return a value (e.g.
   * CreateSemesterRegistration -> registration No.) answer with `{ value }`;
   * void procedures (e.g. SubmitApplication) answer 204 with no body, and
   * `value` is undefined.
   */
  async function postAction(procedure, payload = {}, { requestId, timeoutMs } = {}) {
    return postActionFor(bc.actionService, procedure, payload, { requestId, timeoutMs });
  }

  /**
   * Call an ODataV4 unbound action on a *named* published codeunit web service.
   *
   * Portal-account operations are published under a second service name
   * (`BC_PORTAL_SERVICE`) of the same codeunit 50122, so the caller must name the
   * service explicitly instead of relying on config.
   */
  async function postActionFor(service, procedure, payload = {}, { requestId, timeoutMs } = {}) {
    assertConfigured();
    if (bc.actionProtocol === 'soap') {
      const url = urls.soapActionUrl(service);
      const envelope = buildSoapEnvelope(service, procedure, payload);
      const namespace = `urn:microsoft-dynamics-schemas/codeunit/${service}`;
      const startedAt = process.hrtime.bigint();

      let response;
      try {
        response = await channel.send({
          method: 'POST',
          url,
          headers: {
            'content-type': 'text/xml; charset=utf-8',
            accept: 'text/xml',
            SOAPAction: `"${namespace}:${procedure}"`,
          },
          body: envelope,
          timeoutMs: timeoutMs ?? bc.timeoutMs,
        });
      } catch (error) {
        throw mapBcTransportError(error, {
          method: 'POST',
          url: pathOf(url),
          timeoutMs: timeoutMs ?? bc.timeoutMs,
        });
      }

      const durationMs = Math.round(Number(process.hrtime.bigint() - startedAt) / 1e6);
      if (response.status < 200 || response.status >= 300) {
        const soapFault = extractSoapFault(response.bodyText);
        throw mapBcError({
          status: response.status,
          method: 'POST',
          url: pathOf(url),
          body: soapFault ? { message: soapFault } : response.bodyText,
          resourceType: 'action',
        });
      }

      logger.debug('business central SOAP request', {
        requestId,
        method: 'POST',
        path: pathOf(url),
        status: response.status,
        durationMs,
      });
      return {
        status: response.status,
        value: extractSoapResult(response.bodyText, procedure),
        headers: response.headers,
      };
    }

    const url = urls.actionUrlFor(service, procedure);
    const { status, body, headers: responseHeaders } = await request({
      method: 'POST',
      url,
      body: payload,
      resourceType: 'action',
      requestId,
      timeoutMs,
    });

    const value = body && typeof body === 'object' && 'value' in body ? body.value : undefined;

    return { status, value, headers: responseHeaders };
  }

  /** Read one record from a STANDARD BC API v2.0 entity set (e.g. `customers`). */
  async function getStandardOne(entitySet, key, { query, requestId, timeoutMs } = {}) {
    assertConfigured();
    const url = appendQuery(urls.standardApiUrl(entitySet, key), query);
    const { body } = await request({ url, requestId, timeoutMs });
    return body;
  }

  /** Read a STANDARD BC API v2.0 collection, following `@odata.nextLink`. */
  async function getAllStandard(entitySet, { query, maxPages = bc.maxPages, requestId, timeoutMs } = {}) {
    assertConfigured();
    const url = appendQuery(urls.standardApiUrl(entitySet), query);
    const first = await request({ url, requestId, timeoutMs });

    return followPages(
      (nextUrl) => request({ url: nextUrl, requestId, timeoutMs }),
      { url, body: first.body },
      { maxPages },
    );
  }

  return {
    request,
    getText,
    getOne,
    getAll,
    create,
    update,
    deleteOne,
    postAction,
    postActionFor,
    getStandardOne,
    getAllStandard,
    urls,
    assertConfigured,
  };
}
