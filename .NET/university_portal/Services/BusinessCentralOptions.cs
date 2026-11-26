namespace UniversityPortal.Services;

public sealed class BusinessCentralOptions
{
    /// <summary>SOAP root, e.g. http://localhost:7047/BC260/WS.</summary>
    public string BaseUrl { get; set; } = "http://localhost:7047/BC260/WS";
    public string CompanyName { get; set; } = "";
    /// <summary>OData API root used for reads while ReadRecords is not deployed; empty means reads use SOAP.</summary>
    public string ODataBaseUrl { get; set; } = "";
    public string ApiPublisher { get; set; } = "chukauniversity";
    public string ApiGroup { get; set; } = "admissions";
    public string ApiVersion { get; set; } = "v1.0";

    /// <summary>Name the codeunit is published under in Business Central.</summary>
    public string ActionService { get; set; } = "ChukaAdmissionsManagement";
    public string AuthMode { get; set; } = "ntlm";
    public string Username { get; set; } = "";
    public string Password { get; set; } = "";
    public string AccessKey { get; set; } = "";
}
