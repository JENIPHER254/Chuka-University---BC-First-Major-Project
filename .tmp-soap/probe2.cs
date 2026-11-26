using System.Net;
using System.Net.Http;
using System.Text;
using System.Xml.Linq;

var handler = new HttpClientHandler { Credentials = CredentialCache.DefaultCredentials, PreAuthenticate = true };
using var http = new HttpClient(handler) { Timeout = TimeSpan.FromSeconds(60) };
const string root = "http://localhost:7047/BC260/WS/CRONUS%20Chuka%20University/Codeunit/";

async Task<string> Wsdl(string service)
{
    var r = await http.GetAsync(root + service + "?wsdl");
    var b = await r.Content.ReadAsStringAsync();
    if ((int)r.StatusCode != 200) return $"{service}: status {(int)r.StatusCode}";
    var ops = XDocument.Parse(b).Descendants()
        .Where(e => e.Name.LocalName == "operation" && e.Parent?.Name.LocalName == "portType")
        .Select(e => e.Attribute("name")?.Value).ToList();
    return $"{service}: {ops.Count} ops -> {string.Join(", ", ops)}";
}

async Task Call(string service, string procedure, string parameters, string bodyInner)
{
    XNamespace soap = "http://schemas.xmlsoap.org/soap/envelope/";
    var ns = $"urn:microsoft-dynamics-schemas/codeunit/{service}";
    var envelope = new XDocument(new XDeclaration("1.0", "utf-8", null),
        new XElement(soap + "Envelope",
            new XAttribute(XNamespace.Xmlns + "soap", soap),
            new XElement(soap + "Body",
                new XElement(XName.Get(procedure, ns), parameters))));
    using var content = new StringContent(envelope.ToString(), Encoding.UTF8, "text/xml");
    using var req = new HttpRequestMessage(HttpMethod.Post, root + service) { Content = content };
    req.Headers.TryAddWithoutValidation("SOAPAction", $"\"{ns}:{procedure}\"");
    using var r = await http.SendAsync(req);
    var b = await r.Content.ReadAsStringAsync();
    Console.WriteLine($"POST {procedure}: {(int)r.StatusCode}");
    Console.WriteLine(b.Length > 900 ? b[..900] : b);
}

foreach (var s in new[] { "ChukaAdmissionsManagement", "CHUKARegistrationManagement", "CHUKASetupManagement" })
    Console.WriteLine(await Wsdl(s));

Console.WriteLine("---- GetPasswordHash probe ----");
await Call("ChukaAdmissionsManagement", "GetPasswordHash", "<email>no-such-probe-user@example.com</email>", "");
Console.WriteLine("---- ReadRecords probe ----");
await Call("ChukaAdmissionsManagement", "ReadRecords",
    "<entityName>programmes</entityName><filterField></filterField><filterValue></filterValue>", "");
