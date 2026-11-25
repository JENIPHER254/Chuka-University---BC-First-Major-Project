using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using StudentPortal.Models;
using StudentPortal.Services;

namespace StudentPortal.Controllers;

[Authorize(Roles = "STUDENT")]
public sealed class ApplicationController : Controller
{
    private readonly StudentPortalService _portal;

    public ApplicationController(StudentPortalService portal) => _portal = portal;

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
}
