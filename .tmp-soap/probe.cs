using System.Net;
using System.Net.Http;

var handler = new HttpClientHandler { Credentials = CredentialCache.DefaultCredentials, PreAuthenticate = true };
using var http = new HttpClient(handler) { Timeout = TimeSpan.FromSeconds(60) };
var url = "http://localhost:7047/BC260/WS/CRONUS%20Chuka%20University/Codeunit/ChukaAdmissionsManagement?wsdl";
var resp = await http.GetAsync(url);
Console.WriteLine($"status={(int)resp.StatusCode}");
var body = await resp.Content.ReadAsStringAsync();
Console.WriteLine($"length={body.Length}");
await File.WriteAllTextAsync("wsdl.xml", body);
