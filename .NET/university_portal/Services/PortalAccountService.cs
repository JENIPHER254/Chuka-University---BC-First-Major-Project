using System.Text.Json;
using UniversityPortal.Models;

namespace UniversityPortal.Services;

public sealed class PortalAccountService
{
    private readonly BusinessCentralClient _bc;
    private readonly PasswordHasher _passwords;
    private readonly ILogger<PortalAccountService> _logger;

    public PortalAccountService(BusinessCentralClient bc, PasswordHasher passwords, ILogger<PortalAccountService> logger)
    {
        _bc = bc;
        _passwords = passwords;
        _logger = logger;
    }

    public async Task<PortalAccount?> FindAsync(string email, CancellationToken cancellationToken = default)
    {
        if (string.IsNullOrWhiteSpace(email)) return null;
        var items = await _bc.GetListAsync("portalUsers", BusinessCentralClient.FilterText("email", email.Trim().ToLowerInvariant()), cancellationToken: cancellationToken);
        return items.Count == 0 ? null : PortalAccount.From(items[0]);
    }

    /// <summary>
    /// Verifies a password against the scrypt hash stored by AL codeunit 50122.
    /// Returns null for every credential failure, so the caller cannot reveal
    /// whether an email exists.
    /// </summary>
    public async Task<PortalAccount?> AuthenticateAsync(string email, string password, CancellationToken cancellationToken = default)
    {
        var account = await FindAsync(email, cancellationToken);
        if (account is null) return null;

        var hashElement = await _bc.GetPasswordHashAsync(email.Trim().ToLowerInvariant(), cancellationToken);
        var hash = hashElement?.ValueKind == JsonValueKind.String ? hashElement.Value.GetString() : null;
        if (!PasswordHasher.IsHash(hash) || !_passwords.Verify(password, hash!)) return null;

        if (!account.Active && account.RoleCode != "STUDENT") return null;

        try
        {
            await _bc.TouchLastLoginAsync(account.Email, cancellationToken);
        }
        catch (Exception ex)
        {
            _logger.LogWarning(ex, "Could not record the last sign-in time");
        }

        return account;
    }

    public async Task CreateStudentAccountAsync(string email, string name, string phone, string customerNo, string password, CancellationToken cancellationToken = default)
    {
        var payload = new
        {
            email = email.Trim().ToLowerInvariant(),
            name = name.Trim(),
            role = "STUDENT",
            department = "",
            faculty = "",
            phoneNo = phone ?? "",
            customerNo = customerNo ?? "",
            active = true
        };

        await _bc.PostActionAsync("CreatePortalUser", new { payloadJson = JsonSerializer.Serialize(payload) }, cancellationToken);
        await _bc.PostActionAsync("SetPasswordCredential", new
        {
            email = payload.email,
            passwordHash = _passwords.Hash(password)
        }, cancellationToken);
    }
}

public static class PortalActions
{
    public static Task<JsonElement?> GetPasswordHashAsync(this BusinessCentralClient bc, string email, CancellationToken ct = default)
        => bc.PostActionAsync("GetPasswordHash", new { email }, ct);

    public static Task<JsonElement?> TouchLastLoginAsync(this BusinessCentralClient bc, string email, CancellationToken ct = default)
        => bc.PostActionAsync("TouchLastLogin", new { email }, ct);
}
