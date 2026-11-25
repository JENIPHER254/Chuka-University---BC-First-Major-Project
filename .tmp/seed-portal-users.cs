using System.Text;
using System.Text.Json;

// Seeds the four demo portal accounts the sidebar verification script signs in with.
// Reads the scrypt hash from TEST_HASH (produced by apis/src/shared/auth/password.js)
// so the credential matches the portal's PasswordHasher exactly.
var handler = new HttpClientHandler { PreAuthenticate = true, UseDefaultCredentials = true, Credentials = System.Net.CredentialCache.DefaultCredentials };
using var http = new HttpClient(handler) { Timeout = TimeSpan.FromSeconds(60) };
const string root = "http://localhost:7048/BC260";
const string company = "CRONUS Chuka University";

var hash = Environment.GetEnvironmentVariable("TEST_HASH") ?? "";
if (!hash.StartsWith("scrypt$")) throw new Exception("TEST_HASH is missing or not a scrypt hash");

var users = new (string Email, string Name, string Role)[]
{
    ("admin@chuka.ac.ke", "Portal Admin", "ADMIN"),
    ("registrar@chuka.ac.ke", "Portal Registrar", "REGISTRAR"),
    ("finance@chuka.ac.ke", "Portal Finance Officer", "FINANCE"),
    ("student@chuka.ac.ke", "Portal Student", "STUDENT"),
};

async Task<(int Status, string Body)> Action(string procedure, string json)
{
    var url = $"{root}/ODataV4/ChukaAdmissionsManagement_{procedure}?company={Uri.EscapeDataString(company)}";
    using var content = new StringContent(json, Encoding.UTF8, "application/json");
    using var response = await http.PostAsync(url, content);
    return ((int)response.StatusCode, await response.Content.ReadAsStringAsync());
}

foreach (var user in users)
{
    var existing = await http.GetStringAsync(
        $"{root}/api/chukauniversity/admissions/v1.0/companies(84b8d720-fcd1-f111-bce0-ee5c689504c1)/portalUsers?$filter=email eq '{user.Email}'");
    using var page = JsonDocument.Parse(existing);
    var found = page.RootElement.GetProperty("value").GetArrayLength() > 0;

    if (!found)
    {
        var payload = "{\"email\":\"" + user.Email + "\",\"name\":\"" + user.Name + "\",\"role\":\"" + user.Role +
            "\",\"department\":\"\",\"faculty\":\"\",\"phoneNo\":\"\",\"customerNo\":\"\",\"active\":true}";
        var created = await Action("CreatePortalUser",
            "{\"payloadJson\":\"" + JsonEncodedText.Encode(payload).Value + "\"}");
        Console.WriteLine($"create {user.Email}: {created.Status} {created.Body}");
    }
    else
    {
        Console.WriteLine($"exists {user.Email}");
    }

    var password = await Action("SetPasswordCredential",
        $$"""{"email":"{{user.Email}}","passwordHash":"{{hash}}"}""");
    Console.WriteLine($"password {user.Email}: {password.Status} {(password.Body.Length > 200 ? password.Body[..200] : password.Body)}");
}
