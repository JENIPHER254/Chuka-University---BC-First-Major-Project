function xmlEscape(value) {
  return String(value)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&apos;');
}

function xmlText(value) {
  if (value === null || value === undefined) return '';
  if (typeof value === 'boolean') return value ? 'true' : 'false';
  if (typeof value === 'object') return JSON.stringify(value);
  return String(value);
}

export function buildSoapEnvelope(service, procedure, payload = {}) {
  const namespace = `urn:microsoft-dynamics-schemas/codeunit/${service}`;
  const parameters = Object.entries(payload)
    .filter(([, value]) => value !== undefined)
    .map(([name, value]) =>
      `<${name} xmlns="${namespace}">${xmlEscape(xmlText(value))}</${name}>`)
    .join('');

  return `<?xml version="1.0" encoding="utf-8"?><soap:Envelope xmlns:soap="http://schemas.xmlsoap.org/soap/envelope/"><soap:Body><${procedure} xmlns="${namespace}">${parameters}</${procedure}></soap:Body></soap:Envelope>`;
}

function decodeXmlText(value) {
  return value
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>')
    .replace(/&quot;/g, '"')
    .replace(/&apos;/g, "'")
    .replace(/&amp;/g, '&');
}

export function extractSoapResult(xml, procedure) {
  if (!xml) return undefined;
  const result = xml.match(new RegExp(`<[^:>]*:?${procedure}_Result(?:\\s[^>]*)?>([\\s\\S]*?)<\\/[^:>]*:?${procedure}_Result>`));
  if (!result) return undefined;
  const value = result[1].match(/<[^:>]*:?return_value(?:\s[^>]*)?>([\s\S]*?)<\/[^:>]*:?return_value>/);
  return value ? decodeXmlText(value[1].trim()) : undefined;
}

export function extractSoapFault(xml) {
  if (!xml) return undefined;
  const fault = xml.match(/<(?:[^:>]+:)?faultstring(?:\s[^>]*)?>([\s\S]*?)<\/(?:[^:>]+:)?faultstring>/i);
  if (fault) return decodeXmlText(fault[1].trim());
  const detail = xml.match(/<(?:[^:>]+:)?detail(?:\s[^>]*)?>([\s\S]*?)<\/(?:[^:>]+:)?detail>/i);
  return detail ? decodeXmlText(detail[1].replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' ').trim()) : undefined;
}
