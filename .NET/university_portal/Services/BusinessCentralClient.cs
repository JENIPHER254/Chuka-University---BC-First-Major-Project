using System.Net.Http.Json;
using System.Text;
using System.Text.Json;
using Microsoft.Extensions.Options;

namespace UniversityPortal.Services;

public sealed class BusinessCentralException : Exception
{
    public BusinessCentralException(string message) : base(message) { }
}

/// <summary>
/// The single Business Central integration point. Reads use the published
/// chukauniversity API pages; writes use the [ServiceEnabled] procedures on the
/// published codeunits as OData V4 actions (the same procedures the SOAP
/// endpoint exposes, which this deployment does not currently serve).
/// </summary>
public sealed class BusinessCentralClient
{
    private readonly HttpClient _http;
    private readonly BusinessCentralOptions _options;
    private readonly ILogger<BusinessCentralClient> _logger;
    private readonly JsonSerializerOptions _json = new(JsonSerializerDefaults.Web);
    private string? _companyId;
    private string? _companyName;
    private readonly SemaphoreSlim _companyLock = new(1, 1);

    public BusinessCentralClient(HttpClient http, IOptions<BusinessCentralOptions> options, ILogger<BusinessCentralClient> logger)
    {
        _http = http;
        _options = options.Value;
        _logger = logger;
        _http.Timeout = TimeSpan.FromSeconds(30);
        _http.BaseAddress = new Uri(_options.BaseUrl.TrimEnd('/') + "/");
    }

    public async Task<List<JsonElement>> GetListAsync(string entitySet, string? filter = null, string? orderBy = null, int? top = null, CancellationToken cancellationToken = default)
    {
        var url = new StringBuilder($"api/{_options.ApiPublisher}/{_options.ApiGroup}/{_options.ApiVersion}/companies({await CompanyIdAsync()})/{entitySet}");
        var query = new List<string>();
        if (!string.IsNullOrWhiteSpace(filter)) query.Add("$filter=" + Uri.EscapeDataString(filter));
        if (!string.IsNullOrWhiteSpace(orderBy)) query.Add("$orderby=" + Uri.EscapeDataString(orderBy));
        if (top is > 0) query.Add("$top=" + top);
        if (query.Count > 0) url.Append('?').Append(string.Join('&', query));

        using var response = await _http.GetAsync(url.ToString(), cancellationToken);
        var body = await response.Content.ReadAsStringAsync(cancellationToken);
        if (!response.IsSuccessStatusCode) throw Error(response, body);

        using var document = JsonDocument.Parse(body);
        if (!document.RootElement.TryGetProperty("value", out var value) || value.ValueKind != JsonValueKind.Array)
            return new List<JsonElement>();

        return value.EnumerateArray().Select(item => item.Clone()).ToList();
    }

    public async Task<JsonElement?> GetOneAsync(string entitySet, string key, CancellationToken cancellationToken = default)
    {
        var url = $"api/{_options.ApiPublisher}/{_options.ApiGroup}/{_options.ApiVersion}/companies({await CompanyIdAsync()})/{entitySet}({ODataText(key)})";
        using var response = await _http.GetAsync(url, cancellationToken);
        if (response.StatusCode == System.Net.HttpStatusCode.NotFound) return null;

        var body = await response.Content.ReadAsStringAsync(cancellationToken);
        if (!response.IsSuccessStatusCode) throw Error(response, body);
        using var document = JsonDocument.Parse(body);
        return document.RootElement.Clone();
    }

    public async Task<JsonElement?> PostActionAsync(string service, string procedure, object payload, CancellationToken cancellationToken = default)
    {
        var url = $"ODataV4/{service}_{procedure}?company={Uri.EscapeDataString(await CompanyNameAsync())}";
        using var content = JsonContent.Create(payload, options: _json);
        using var response = await _http.PostAsync(url, content, cancellationToken);
        var body = await response.Content.ReadAsStringAsync(cancellationToken);
        if (!response.IsSuccessStatusCode) throw Error(response, body);
        if (string.IsNullOrWhiteSpace(body)) return null;

        using var document = JsonDocument.Parse(body);
        return document.RootElement.TryGetProperty("value", out var value) ? value.Clone() : null;
    }

    public Task<JsonElement?> PostActionAsync(string procedure, object payload, CancellationToken cancellationToken = default)
        => PostActionAsync(_options.ActionService, procedure, payload, cancellationToken);

    public async Task<string> CompanyNameAsync()
    {
        await EnsureCompanyAsync();
        return _companyName!;
    }

    private async Task<string> CompanyIdAsync()
    {
        await EnsureCompanyAsync();
        return _companyId!;
    }

    /// <summary>
    /// Resolves the company once: the configured GUID wins; otherwise the name is
    /// matched against the companies endpoint. Actions require the company name, so
    /// the canonical name from Business Central is used rather than a guess.
    /// </summary>
    private async Task EnsureCompanyAsync()
    {
        if (_companyId is not null && _companyName is not null) return;

        await _companyLock.WaitAsync();
        try
        {
            if (_companyId is not null && _companyName is not null) return;

            if (!string.IsNullOrWhiteSpace(_options.CompanyId) && !string.IsNullOrWhiteSpace(_options.CompanyName))
            {
                _companyId = _options.CompanyId;
                _companyName = _options.CompanyName;
                return;
            }

            var url = $"api/{_options.ApiPublisher}/{_options.ApiGroup}/{_options.ApiVersion}/companies";
            using var response = await _http.GetAsync(url);
            var body = await response.Content.ReadAsStringAsync();
            if (!response.IsSuccessStatusCode) throw Error(response, body);

            using var document = JsonDocument.Parse(body);
            var companies = document.RootElement.TryGetProperty("value", out var value)
                ? value.EnumerateArray().Select(item => item.Clone()).ToList()
                : new List<JsonElement>();

            JsonElement? match = null;
            if (!string.IsNullOrWhiteSpace(_options.CompanyId))
                match = companies.FirstOrDefault(company =>
                    company.TryGetProperty("id", out var id) &&
                    string.Equals(id.GetString(), _options.CompanyId, StringComparison.OrdinalIgnoreCase));
            if (match is null && !string.IsNullOrWhiteSpace(_options.CompanyName))
                match = companies.FirstOrDefault(company =>
                    company.TryGetProperty("name", out var name) &&
                    string.Equals(name.GetString()?.Trim(), _options.CompanyName.Trim(), StringComparison.OrdinalIgnoreCase));

            if (match is null && companies.Count == 1)
            {
                match = companies[0];
                _logger.LogWarning("Configured company not found; using the only company in Business Central");
            }

            if (match is null)
                throw new BusinessCentralException(
                    "The Business Central company could not be resolved. Set BusinessCentral:CompanyId or BusinessCentral:CompanyName.");

            _companyId = match.Value.TryGetProperty("id", out var idProperty) ? idProperty.GetString() : null;
            _companyName = match.Value.TryGetProperty("name", out var nameProperty) ? nameProperty.GetString() : null;

            if (string.IsNullOrWhiteSpace(_companyId) || string.IsNullOrWhiteSpace(_companyName))
                throw new BusinessCentralException("Business Central returned an incomplete company record.");
        }
        finally
        {
            _companyLock.Release();
        }
    }

    private static string ODataText(string value) => "'" + value.Replace("'", "''") + "'";

    public static string FilterText(string field, string? value)
        => string.IsNullOrWhiteSpace(value) ? "" : $"{field} eq {ODataText(value)}";

    private BusinessCentralException Error(HttpResponseMessage response, string body)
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

        _logger.LogWarning("Business Central request failed: {Message}", message);
        return new BusinessCentralException(message);
    }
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
