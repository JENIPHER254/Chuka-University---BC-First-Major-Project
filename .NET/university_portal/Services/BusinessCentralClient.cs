using System.Net.Http.Headers;
using System.Text;
using System.Text.Json;
using System.Xml.Linq;
using Microsoft.Extensions.Options;

namespace UniversityPortal.Services;

public sealed class BusinessCentralException : Exception
{
    public BusinessCentralException(string message) : base(message) { }
}

/// <summary>
/// The single Business Central integration point. Writes are SOAP envelopes to
/// <c>{BaseUrl}/{company}/Codeunit/{service}</c>. Reads use the SOAP
/// <c>ReadRecords</c> procedure when it is deployed; while it is not, setting
/// <c>ODataBaseUrl</c> bridges reads over the published API pages so the portal
/// remains usable. Remove <c>ODataBaseUrl</c> to make reads SOAP-only.
/// </summary>
public sealed class BusinessCentralClient
{
    private readonly HttpClient _http;
    private readonly BusinessCentralOptions _options;
    private readonly ILogger<BusinessCentralClient> _logger;
    private readonly JsonSerializerOptions _json = new(JsonSerializerDefaults.Web);
    private readonly SemaphoreSlim _companyLock = new(1, 1);
    private string? _companyId;

    public BusinessCentralClient(HttpClient http, IOptions<BusinessCentralOptions> options, ILogger<BusinessCentralClient> logger)
    {
        _http = http;
        _options = options.Value;
        _logger = logger;
        _http.Timeout = TimeSpan.FromSeconds(30);
        _http.BaseAddress = new Uri(_options.BaseUrl.TrimEnd('/') + "/");
    }

    private bool UsesODataReads => !string.IsNullOrWhiteSpace(_options.ODataBaseUrl);

    public async Task<List<JsonElement>> GetListAsync(string entitySet, string? filter = null, string? orderBy = null, int? top = null, CancellationToken cancellationToken = default)
    {
        if (UsesODataReads)
            return await GetODataListAsync(entitySet, filter, orderBy, top, cancellationToken);

        var (filterField, filterValue) = ParseFilter(filter);
        var items = await ReadRecordsAsync(entitySet, filterField, filterValue, cancellationToken);

        if (!string.IsNullOrWhiteSpace(orderBy))
        {
            var parts = orderBy.Split(' ', StringSplitOptions.RemoveEmptyEntries);
            var property = parts[0];
            var descending = parts.Length > 1 && string.Equals(parts[1], "desc", StringComparison.OrdinalIgnoreCase);
            items.Sort((left, right) => Compare(left, right, property, descending));
        }

        return top is > 0 && items.Count > top.Value ? items.Take(top.Value).ToList() : items;
    }

    /// <summary>
    /// Reads one record by its entity key. The key field is the same one the
    /// API page declared as its OData key; SOAP has no key addressing, so the
    /// read procedure filters instead.
    /// </summary>
    public async Task<JsonElement?> GetOneAsync(string entitySet, string key, CancellationToken cancellationToken = default)
    {
        if (UsesODataReads)
            return await GetODataOneAsync(entitySet, key, cancellationToken);

        var items = await ReadRecordsAsync(entitySet, KeyFieldFor(entitySet), key, cancellationToken);
        return items.Count == 0 ? null : items[0];
    }

    private async Task<List<JsonElement>> GetODataListAsync(string entitySet, string? filter, string? orderBy, int? top, CancellationToken cancellationToken)
    {
        var url = new StringBuilder(await ODataPrefix(entitySet));
        var query = new List<string>();
        if (!string.IsNullOrWhiteSpace(filter)) query.Add("$filter=" + Uri.EscapeDataString(filter));
        if (!string.IsNullOrWhiteSpace(orderBy)) query.Add("$orderby=" + Uri.EscapeDataString(orderBy));
        if (top is > 0) query.Add("$top=" + top);
        if (query.Count > 0) url.Append('?').Append(string.Join('&', query));

        using var response = await _http.GetAsync(url.ToString(), cancellationToken);
        var body = await response.Content.ReadAsStringAsync(cancellationToken);
        if (!response.IsSuccessStatusCode) throw ODataError(response, body);

        using var document = JsonDocument.Parse(body);
        if (!document.RootElement.TryGetProperty("value", out var value) || value.ValueKind != JsonValueKind.Array)
            return new List<JsonElement>();
        return value.EnumerateArray().Select(item => item.Clone()).ToList();
    }

    private async Task<JsonElement?> GetODataOneAsync(string entitySet, string key, CancellationToken cancellationToken)
    {
        var url = $"{await ODataPrefix(entitySet)}({ODataText(key)})";
        using var response = await _http.GetAsync(url, cancellationToken);
        if (response.StatusCode == System.Net.HttpStatusCode.NotFound) return null;

        var body = await response.Content.ReadAsStringAsync(cancellationToken);
        if (!response.IsSuccessStatusCode) throw ODataError(response, body);
        using var document = JsonDocument.Parse(body);
        return document.RootElement.Clone();
    }

    private async Task<string> ODataPrefix(string entitySet)
    {
        var companyId = await ODataCompanyIdAsync();
        var root = _options.ODataBaseUrl.TrimEnd('/');
        return $"{root}/api/{_options.ApiPublisher}/{_options.ApiGroup}/{_options.ApiVersion}/companies({companyId})/{entitySet}";
    }

    private async Task<string> ODataCompanyIdAsync()
    {
        if (_companyId is not null) return _companyId;

        await _companyLock.WaitAsync();
        try
        {
            if (_companyId is not null) return _companyId;

            var root = _options.ODataBaseUrl.TrimEnd('/');
            var url = $"{root}/api/{_options.ApiPublisher}/{_options.ApiGroup}/{_options.ApiVersion}/companies";
            using var response = await _http.GetAsync(url);
            var body = await response.Content.ReadAsStringAsync();
            if (!response.IsSuccessStatusCode) throw ODataError(response, body);

            using var document = JsonDocument.Parse(body);
            var companies = document.RootElement.TryGetProperty("value", out var value)
                ? value.EnumerateArray().Select(item => item.Clone()).ToList()
                : new List<JsonElement>();

            var match = companies.FirstOrDefault(company =>
                company.TryGetProperty("name", out var name) &&
                string.Equals(name.GetString()?.Trim(), _options.CompanyName.Trim(), StringComparison.OrdinalIgnoreCase));
            if (match.ValueKind == JsonValueKind.Undefined && companies.Count == 1)
            {
                match = companies[0];
                _logger.LogWarning("Configured company not found; using the only company in Business Central");
            }

            if (match.ValueKind == JsonValueKind.Undefined || !match.TryGetProperty("id", out var id))
                throw new BusinessCentralException("The Business Central company could not be resolved. Check BusinessCentral:CompanyName.");

            _companyId = id.GetString();
            if (string.IsNullOrWhiteSpace(_companyId))
                throw new BusinessCentralException("Business Central returned an incomplete company record.");
            return _companyId;
        }
        finally
        {
            _companyLock.Release();
        }
    }

    private static string ODataText(string value) => "'" + value.Replace("'", "''") + "'";

    private BusinessCentralException ODataError(HttpResponseMessage response, string body)
    {
        var message = $"Business Central returned {(int)response.StatusCode}.";
        try
        {
            using var document = JsonDocument.Parse(body);
            if (document.RootElement.TryGetProperty("error", out var error))
            {
                if (error.TryGetProperty("message", out var errorMessage) && errorMessage.GetString() is { Length: > 0 } text)
                    message = text;
                else if (error.TryGetProperty("code", out var code) && code.GetString() is { Length: > 0 } codeText)
                    message = codeText;
            }
        }
        catch (JsonException)
        {
            if (!string.IsNullOrWhiteSpace(body)) message = body.Length > 500 ? body[..500] : body;
        }

        _logger.LogWarning("Business Central read failed: {Message}", message);
        return new BusinessCentralException(message);
    }

    public async Task<JsonElement?> PostActionAsync(string service, string procedure, object payload, CancellationToken cancellationToken = default)
    {
        var text = await CallAsync(service, procedure, payload, cancellationToken);
        if (text is null) return null;

        // Procedures that return Text may return JSON (CreatePublicApplication);
        // keep that an object/array instead of wrapping it in a JSON string.
        var trimmed = text.TrimStart();
        if (trimmed.StartsWith('{') || trimmed.StartsWith('['))
        {
            try
            {
                using var document = JsonDocument.Parse(text);
                return document.RootElement.Clone();
            }
            catch (JsonException)
            {
                // Not JSON after all; fall through to the string form.
            }
        }

        return JsonSerializer.SerializeToElement(text);
    }

    public Task<JsonElement?> PostActionAsync(string procedure, object payload, CancellationToken cancellationToken = default)
        => PostActionAsync(_options.ActionService, procedure, payload, cancellationToken);

    private async Task<List<JsonElement>> ReadRecordsAsync(string entitySet, string? filterField, string? filterValue, CancellationToken cancellationToken)
    {
        var text = await CallAsync(_options.ActionService, "ReadRecords", new
        {
            entityName = entitySet,
            filterField = filterField ?? "",
            filterValue = filterValue ?? ""
        }, cancellationToken);

        if (string.IsNullOrWhiteSpace(text)) return new List<JsonElement>();

        using var document = JsonDocument.Parse(text);
        if (document.RootElement.ValueKind != JsonValueKind.Array) return new List<JsonElement>();
        return document.RootElement.EnumerateArray().Select(item => item.Clone()).ToList();
    }

    /// <summary>
    /// Sends one SOAP request and returns the procedure's <c>return_value</c>,
    /// or null when the procedure returns nothing.
    /// </summary>
    private async Task<string?> CallAsync(string service, string procedure, object payload, CancellationToken cancellationToken)
    {
        var company = _options.CompanyName?.Trim();
        if (string.IsNullOrWhiteSpace(company))
            throw new BusinessCentralException("BusinessCentral:CompanyName must be set for the SOAP endpoint.");

        var ns = $"urn:microsoft-dynamics-schemas/codeunit/{service}";
        var url = $"{Uri.EscapeDataString(company)}/Codeunit/{Uri.EscapeDataString(service)}";

        var body = new XElement(XName.Get(procedure, ns));
        var parameters = JsonSerializer.SerializeToElement(payload, _json);
        // The WSDL names parameters in camel case (applicationNo, payloadJson),
        // matching the payload property names.
        foreach (var parameter in parameters.EnumerateObject())
            body.Add(new XElement(XName.Get(parameter.Name, ns), ScalarText(parameter.Value)));

        XNamespace soap = "http://schemas.xmlsoap.org/soap/envelope/";
        var envelope = new XDocument(
            new XDeclaration("1.0", "utf-8", null),
            new XElement(soap + "Envelope",
                new XAttribute(XNamespace.Xmlns + "soap", soap),
                new XElement(soap + "Body", body)));

        using var content = new StringContent(envelope.ToString(), Encoding.UTF8);
        content.Headers.ContentType = new MediaTypeHeaderValue("text/xml") { CharSet = "utf-8" };

        using var request = new HttpRequestMessage(HttpMethod.Post, url) { Content = content };
        request.Headers.TryAddWithoutValidation("SOAPAction", $"\"{ns}:{procedure}\"");

        using var response = await _http.SendAsync(request, cancellationToken);
        var xml = await response.Content.ReadAsStringAsync(cancellationToken);
        if (!response.IsSuccessStatusCode) throw Error(response, xml);

        return ExtractResult(xml, procedure);
    }

    private static string? ExtractResult(string xml, string procedure)
    {
        if (string.IsNullOrWhiteSpace(xml)) return null;

        var document = XDocument.Parse(xml);
        var result = document.Descendants().FirstOrDefault(element => element.Name.LocalName == procedure + "_Result");
        var value = result?.Elements().FirstOrDefault(element => element.Name.LocalName == "return_value");
        return value?.Value;
    }

    private static string ScalarText(JsonElement value) => value.ValueKind switch
    {
        JsonValueKind.String => value.GetString() ?? "",
        JsonValueKind.True => "true",
        JsonValueKind.False => "false",
        JsonValueKind.Null or JsonValueKind.Undefined => "",
        _ => value.GetRawText()
    };

    private static (string? Field, string? Value) ParseFilter(string? filter)
    {
        if (string.IsNullOrWhiteSpace(filter)) return (null, null);

        var marker = filter.IndexOf(" eq ", StringComparison.OrdinalIgnoreCase);
        if (marker < 0) return (null, null);

        var field = filter[..marker].Trim();
        var literal = filter[(marker + 4)..].Trim();
        if (literal.Length >= 2 && literal[0] == '\'' && literal[^1] == '\'')
            literal = literal[1..^1].Replace("''", "'");
        return (field, literal);
    }

    private static int Compare(JsonElement left, JsonElement right, string property, bool descending)
    {
        var result = string.Compare(left.Text(property) ?? "", right.Text(property) ?? "", StringComparison.OrdinalIgnoreCase);
        return descending ? -result : result;
    }

    private static string KeyFieldFor(string entitySet) => entitySet.ToLowerInvariant() switch
    {
        "students" => "no",
        "studentapplications" => "applicationNo",
        "semesterregistrations" => "registrationNo",
        "portalusers" => "email",
        "programmes" => "code",
        "units" => "code",
        "academicyears" => "code",
        "semesters" => "code",
        _ => throw new BusinessCentralException($"No SOAP key field is known for '{entitySet}'.")
    };

    private BusinessCentralException Error(HttpResponseMessage response, string body)
    {
        var message = $"Business Central returned {(int)response.StatusCode}.";
        try
        {
            var document = XDocument.Parse(body);
            var fault = document.Descendants().FirstOrDefault(element => element.Name.LocalName == "faultstring")?.Value;
            if (string.IsNullOrWhiteSpace(fault))
                fault = document.Descendants().FirstOrDefault(element => element.Name.LocalName == "Message")?.Value;
            if (!string.IsNullOrWhiteSpace(fault)) message = fault;
        }
        catch (System.Xml.XmlException)
        {
            if (!string.IsNullOrWhiteSpace(body)) message = body.Length > 500 ? body[..500] : body;
        }

        _logger.LogWarning("Business Central SOAP request failed: {Message}", message);
        return new BusinessCentralException(message);
    }

    public static string FilterText(string field, string? value)
        => string.IsNullOrWhiteSpace(value) ? "" : $"{field} eq {FilterLiteral(value)}";

    private static string FilterLiteral(string value) => "'" + value.Replace("'", "''") + "'";
}

public static class BcValue
{
    public static string? Text(this JsonElement element, string name)
    {
        if (!element.TryGetProperty(name, out var value)) return null;
        return value.ValueKind switch
        {
            JsonValueKind.String => value.GetString(),
            JsonValueKind.Number => value.ToString(),
            JsonValueKind.True => "true",
            JsonValueKind.False => "false",
            _ => null
        };
    }

    public static decimal? Number(this JsonElement element, string name)
    {
        if (!element.TryGetProperty(name, out var value)) return null;
        if (value.ValueKind == JsonValueKind.Number && value.TryGetDecimal(out var number)) return number;
        return decimal.TryParse(value.ToString(), out var parsed) ? parsed : null;
    }

    public static bool? Flag(this JsonElement element, string name)
    {
        if (!element.TryGetProperty(name, out var value)) return null;
        return value.ValueKind switch
        {
            JsonValueKind.True => true,
            JsonValueKind.False => false,
            _ => null
        };
    }
}
