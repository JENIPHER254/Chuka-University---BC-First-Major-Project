using System.Diagnostics;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using StudentPortal.Models;
using StudentPortal.Services;

namespace StudentPortal.Controllers;

[Authorize(Roles = "STUDENT")]
public sealed class HomeController : Controller
{
    private readonly StudentPortalService _portal;

    public HomeController(StudentPortalService portal) => _portal = portal;

    public async Task<IActionResult> Index(CancellationToken cancellationToken)
    {
        var model = new StudentHomeViewModel();
        try
        {
            var email = User.FindFirst(System.Security.Claims.ClaimTypes.Email)?.Value ?? "";
            model.Overview = await _portal.LoadAsync(email, cancellationToken: cancellationToken);
        }
        catch (Exception ex)
        {
            model.Error = Friendly.Message(ex);
        }
        return View(model);
    }

    [AllowAnonymous]
    public IActionResult Error()
    {
        ViewData["RequestId"] = Activity.Current?.Id ?? HttpContext.TraceIdentifier;
        return View();
    }
}
