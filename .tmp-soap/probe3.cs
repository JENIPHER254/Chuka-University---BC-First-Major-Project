using System.Net;
using System.Net.Http;
using System.Text;
using System.Xml.Linq;

var handler = new HttpClientHandler { Credentials = CredentialCache.DefaultCredentials, PreAuthenticate = true };
using var http = new HttpClient(handler) { Timeout = TimeSpan.FromSeconds(60) };
const string root = "http://localhost:7047/BC260/WS/CRONUS%20Chuka%20University/Codeunit/";

async Task Probe(string service, string procedure, params (string Name, string Value)[] args)
{
    XNamespace soap = "http://schemas.xmlsoap.org/soap/envelope/";
    var ns = $"urn:microsoft-dynamics-schemas/codeunit/{service}";
    var op = new XElement(XName.Get(procedure, ns));
    foreach (var arg in args) op.Add(new XElement(XName.Get(arg.Name, ns), arg.Value));
    var envelope = new XDocument(new XDeclaration("1.0", "utf-8", null),
        new XElement(soap + "Envelope",
            new XAttribute(XNamespace.Xmlns + "soap", soap),
            new XElement(soap + "Body", op)));
    using var content = new StringContent(envelope.ToString(), Encoding.UTF8, "text/xml");
    using var req = new HttpRequestMessage(HttpMethod.Post, root + service) { Content = content };
    req.Headers.TryAddWithoutValidation("SOAPAction", $"\"{ns}:{procedure}\"");
    using var r = await http.SendAsync(req);
    var xml = await r.Content.ReadAsStringAsync();
    var value = XDocument.Parse(xml).Descendants()
        .FirstOrDefault(e => e.Name.LocalName == procedure + "_Result")?
        .Elements().FirstOrDefault(e => e.Name.LocalName == "return_value")?.Value;
    var fault = XDocument.Parse(xml).Descendants().FirstOrDefault(e => e.Name.LocalName == "faultstring")?.Value;
    Console.WriteLine($"{procedure}: {(int)r.StatusCode} value={(value is null ? "<none>" : $"[{value}]")} fault={(fault ?? "<none>")}");
}

await Probe("ChukaAdmissionsManagement", "GetPasswordHash", ("email", "no-such-probe-user@example.com"));
await Probe("CHUKARegistrationManagement", "UnitInProgrammeExists", ("programmeCode", "NOPE"), ("unitCode", "NOPE"));
await Probe("CHUKASetupManagement", "GetRegistrationNoSeries");
await Probe("ChukaAdmissionsManagement", "ReadRecords", ("entityName", "programmes"), ("filterField", ""), ("filterValue", ""));
