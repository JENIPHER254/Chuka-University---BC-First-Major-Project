namespace UniversityPortal.Services;

public sealed class BusinessCentralOptions
{
    public string BaseUrl { get; set; } = "http://localhost:7048/BC260";
    public string CompanyName { get; set; } = "";
    public string CompanyId { get; set; } = "";
    public string ActionService { get; set; } = "ChukaAdmissionsManagement";
    public string PortalService { get; set; } = "ChukaAdmissionsManagement";
    public string ApiPublisher { get; set; } = "chukauniversity";
    public string ApiGroup { get; set; } = "admissions";
    public string ApiVersion { get; set; } = "v1.0";
    public string AuthMode { get; set; } = "ntlm";
    public string Username { get; set; } = "";
    public string Password { get; set; } = "";
    public string AccessKey { get; set; } = "";
}
