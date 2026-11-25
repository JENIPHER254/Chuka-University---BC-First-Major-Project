using System.Text;
using System.Text.Json;

var handler = new HttpClientHandler { PreAuthenticate = true, UseDefaultCredentials = true, Credentials = System.Net.CredentialCache.DefaultCredentials };
using var http = new HttpClient(handler);
const string root = "http://localhost:7048/BC260";
const string company = "CRONUS Chuka University";
const string email = "codebuff.test.student@example.com";
const string name = "Codebuff Test Student";
const string mode = args.FirstOrDefault() ?? "setup";

async Task<string> Action(string procedure, string json)
{
    var url = $"{root}/ODataV4/ChukaAdmissionsManagement_{procedure}?company={Uri.EscapeDataString(company)}";
    using var content = new StringContent(json, Encoding.UTF8, "application/json");
    using var response = await http.PostAsync(url, content);
    var body = await response.Content.ReadAsStringAsync();
    Console.WriteLine($"{procedure}: {(int)response.StatusCode} {body}");
    return body;
}

if (mode == "setup")
{
    var hash = Environment.GetEnvironmentVariable("TEST_HASH") ?? "";
    if (!hash.StartsWith("scrypt$")) throw new Exception("TEST_HASH missing");
    var payload = JsonSerializer.Serialize(new { email, name, role = "STUDENT", active = true });
    await Action("CreatePortalUser", JsonSerializer.Serialize(new { payloadJson = payload }));
    await Action("SetPasswordCredential", JsonSerializer.Serialize(new { email, passwordHash = hash }));
}
else
{
    var payload = JsonSerializer.Serialize(new { email, name, role = "STUDENT", active = false });
    await Action("UpdatePortalUser", JsonSerializer.Serialize(new { currentEmail = email, payloadJson = payload }));
}

using var page = JsonDocument.Parse(await http.GetStringAsync(
    $"{root}/api/chukauniversity/admissions/v1.0/companies(84b8d720-fcd1-f111-bce0-ee5c689504c1)/portalUsers?$filter=email eq '{email}'"));
Console.WriteLine(page.RootElement.GetProperty("value").ToString());
