

const trimTrailingSlashes = (value) => value.replace(/\/+$/, '');

/** OData literal: strings are single-quoted, with internal quotes doubled. */
function encodeKeyValue(value) {
  if (typeof value === 'number' || typeof value === 'boolean') return String(value);
  return `'${String(value).replace(/'/g, "''")}'`;
}

/**
 * Append an OData query object as URL search parameters.
 * Keys are passed through unchanged (`$filter`, `$top`, ...), values are encoded.
 */
export function appendQuery(url, query) {
  if (!query) return url;

  const params = new URLSearchParams();
  for (const [key, value] of Object.entries(query)) {
    if (value === undefined || value === null) continue;
    params.set(key, String(value));
  }

  const queryString = params.toString();
  return queryString ? `${url}?${queryString}` : url;
}

/**
 * @param {object} bcConfig `config.bc`
 */
export function createUrlBuilder(bcConfig) {
  const baseUrl = trimTrailingSlashes(bcConfig.baseUrl ?? '');
  const soapUrl = trimTrailingSlashes(bcConfig.soapUrl ?? '');
  const { publisher, group, version } = bcConfig.api;
  const apiRoot = `${baseUrl}/api/${publisher}/${group}/${version}`;
  const odataRoot = `${baseUrl}/ODataV4`;

  function requireCompanyId() {
    if (!bcConfig.companyId) {
      throw new Error('BC_COMPANY_ID is not configured, cannot build a company-scoped API URL');
    }
    return bcConfig.companyId;
  }

  function requireCompanyName() {
    if (!bcConfig.companyName) {
      throw new Error('BC_COMPANY_NAME is not configured, cannot build an ODataV4 action URL');
    }
    return bcConfig.companyName;
  }

  /** `{base}/api/chukauniversity/admissions/v1.0/companies` — used to discover company ids. */
  function companiesCollectionUrl() {
    return `${apiRoot}/companies`;
  }

  /** `{base}/api/{publisher}/{group}/{version}/$metadata` — the authoritative contract. */
  function apiMetadataUrl() {
    return `${apiRoot}/$metadata`;
  }

  /** `{base}/ODataV4/$metadata` — lists the published web services and their actions. */
  function odataMetadataUrl() {
    return `${odataRoot}/$metadata`;
  }

  /**
   * A company-scoped entity set.
   *
   * @param {string} entitySet e.g. 'students', 'programmes'
   * @param {string|number|{field: string, value: string|number}[]} [key]
   *   Omit for a collection. A scalar produces `('CODE')` for single-key entities.
   *   An array produces named keys — required for composite keys such as
   *   unitRegistrations (Registration No. + Line No.) and invoiceLinks.
   */
  function apiPageUrl(entitySet, key) {
    const collectionUrl = `${apiRoot}/companies(${encodeURIComponent(requireCompanyId())})/${entitySet}`;
    if (key === undefined || key === null) return collectionUrl;

    if (Array.isArray(key)) {
      const segments = key
        .map(({ field, value }) => `${field}=${encodeKeyValue(value)}`)
        .join(',');
      return `${collectionUrl}(${segments})`;
    }

    return `${collectionUrl}(${encodeKeyValue(key)})`;
  }

  /**
   * An ODataV4 unbound action on a published operations codeunit.
   *
   * Each codeunit is published as its own web service, so the service name is an
   * input: 50122 (`admissionActions`) carries business operations, 50122
   * (`portalUsers`, BC_PORTAL_SERVICE) carries portal-account operations.
   *
   * @param {string} service published service name
   * @param {string} procedure AL procedure name, e.g. 'SubmitApplication'
   */
  function actionUrlFor(service, procedure) {
    if (!service) {
      throw new Error('A Business Central action service name is required');
    }
    return `${odataRoot}/${service}_${procedure}?company=${encodeURIComponent(
      requireCompanyName(),
    )}`;
  }

  /**
   * A published SOAP codeunit web service.
   *
   * `{SOAP root}/{company}/Codeunit/{service}`
   */
  function soapActionUrl(service) {
    if (!service) {
      throw new Error('A Business Central SOAP service name is required');
    }
    if (!soapUrl) {
      throw new Error('BC_SOAP_URL is not configured, cannot build a SOAP action URL');
    }
    return `${soapUrl}/${encodeURIComponent(requireCompanyName())}/Codeunit/${encodeURIComponent(service)}`;
  }

  /** Action on the business-operations codeunit (`BC_ACTION_SERVICE`). */
  function actionUrl(procedure) {
    if (!bcConfig.actionService) {
      throw new Error('BC_ACTION_SERVICE is not configured, cannot build an action URL');
    }
    return actionUrlFor(bcConfig.actionService, procedure);
  }

  /**
   * A standard Business Central API entity set (api/v2.0), used for the Customer
   * records that represent students. Separate from the custom AL pages because the
   * prefix is fixed by Microsoft rather than by our publisher/group/version.
   */
  function standardApiUrl(entitySet, key) {
    const collectionUrl = `${baseUrl}/api/v2.0/companies(${encodeURIComponent(
      requireCompanyId(),
    )})/${entitySet}`;
    if (key === undefined || key === null) return collectionUrl;
    return `${collectionUrl}(${encodeKeyValue(key)})`;
  }

  return {
    baseUrl,
    apiRoot,
    companiesCollectionUrl,
    apiMetadataUrl,
    odataMetadataUrl,
    apiPageUrl,
    actionUrl,
    actionUrlFor,
    soapActionUrl,
    standardApiUrl,
  };
}
