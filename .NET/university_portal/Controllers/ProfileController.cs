using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using UniversityPortal.Models;
using UniversityPortal.Services;

namespace UniversityPortal.Controllers;

[Authorize]
public sealed class ProfileController : Controller
{
    private readonly PortalAccountService _accounts;

    public ProfileController(PortalAccountService accounts) => _accounts = accounts;

    public async Task<IActionResult> Index(CancellationToken cancellationToken)
    {
        var email = User.FindFirst(System.Security.Claims.ClaimTypes.Email)?.Value ?? "";
        PortalAccount? account = null;
        try
        {
            account = await _accounts.FindAsync(email, cancellationToken);
        }
        catch (Exception ex)
        {
            ViewBag.Error = Friendly.Message(ex);
        }

        return View(account ?? new PortalAccount
        {
            Email = email,
            Name = User.Identity?.Name ?? "",
            Role = User.FindFirst("DisplayRole")?.Value ?? "",
            RoleCode = User.FindFirst(System.Security.Claims.ClaimTypes.Role)?.Value ?? "",
            CustomerNo = User.FindFirst("CustomerNo")?.Value ?? "",
        });
    }
}
