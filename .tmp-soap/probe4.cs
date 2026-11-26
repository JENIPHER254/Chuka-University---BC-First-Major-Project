using System.Net;
using System.Net.Http;
using System.Text;
using System.Text.Json;
using System.Xml.Linq;

var handler = new HttpClientHandler { Credentials = CredentialCache.DefaultCredentials, PreAuthenticate = true };
using var http = new HttpClient(handler) { Timeout = TimeSpan.FromSeconds(60) };
const string odata = "http://localhost:7048/BC260";
const string soapRoot = "http://localhost:7047/BC260/WS/CRONUS%20Chuka%20University/Codeunit/";

using var companies = JsonDocument.Parse(await http.GetStringAsync($"{odata}/api/chukauniversity/admissions/v1.0/companies"));
var company = companies.RootElement.GetProperty("value").EnumerateArray()
    .First(c => c.GetProperty("name").GetString() == "CRONUS Chuka University");
var companyId = company.GetProperty("id").GetString();
Console.WriteLine($"company id resolved: {companyId}");

var api = $"{odata}/api/chukauniversity/admissions/v1.0/companies({companyId})";
foreach (var (set, query) in new[]
{
    ("programmes", "?$orderby=code&$top=2"),
    ("academicYears", "?$orderby=code%20desc&$top=2"),
    ("semesters", "?$orderby=code%20desc&$top=2"),
    ("units", "?$orderby=code&$top=2"),
    ("students", "?$orderby=no&$top=2"),
    ("studentApplications", "?$orderby=applicationDate%20desc&$top=2"),
    ("semesterRegistrations", "?$orderby=registrationDate%20desc&$top=2"),
    ("unitRegistrations", "?$top=2"),
    ("studentCharges", "?$orderby=chargeCode&$top=2"),
    ("invoiceLinks", "?$top=2"),
    ("portalUsers", "?$top=3")
})
{
    var r = await http.GetAsync(api + "/" + set + query);
    var body = await r.Content.ReadAsStringAsync();
    var count = r.IsSuccessStatusCode ? JsonDocument.Parse(body).RootElement.GetProperty("value").GetArrayLength() : -1;
    Console.WriteLine($"GET {set}: {(int)r.StatusCode} rows={count}");
}

using var users = JsonDocument.Parse(await http.GetStringAsync(api + "/portalUsers?$top=5"));
var emails = users.RootElement.GetProperty("value").EnumerateArray().Select(u => u.GetProperty("email").GetString()).ToList();
Console.WriteLine($"portal users sampled: {string.Join(", ", emails)}");

XNamespace soap = "http://schemas.xmlsoap.org/soap/envelope/";
var ns = "urn:microsoft-dynamics-schemas/codeunit/ChukaAdmissionsManagement";
var op = new XElement(XName.Get("GetPasswordHash", ns), new XElement(XName.Get("email", ns), emails.First()));
var envelope = new XDocument(new XDeclaration("1.0", "utf-8", null),
    new XElement(soap + "Envelope", new XAttribute(XNamespace.Xmlns + "soap", soap),
        new XElement(soap + "Body", op)));
using var content = new StringContent(envelope.ToString(), Encoding.UTF8, "text/xml");
using var req = new HttpRequestMessage(HttpMethod.Post, soapRoot + "ChukaAdmissionsManagement") { Content = content };
req.Headers.TryAddWithoutValidation("SOAPAction", $"\"{ns}:GetPasswordHash\"");
using var sr = await http.SendAsync(req);
var sx = await sr.Content.ReadAsStringAsync();
var hash = XDocument.Parse(sx).Descendants().FirstOrDefault(e => e.Name.LocalName == "return_value")?.Value;
Console.WriteLine($"SOAP GetPasswordHash: {(int)sr.StatusCode} scryptHash={hash?.StartsWith("scrypt$")} length={hash?.Length}");
