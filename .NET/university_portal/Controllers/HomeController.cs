using System.Diagnostics;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using UniversityPortal.Models;
using UniversityPortal.Services;

namespace UniversityPortal.Controllers;

[Authorize]
public sealed class HomeController : Controller
{
    private readonly BusinessCentralClient _bc;

    public HomeController(BusinessCentralClient bc) => _bc = bc;

    public async Task<IActionResult> Index(CancellationToken cancellationToken)
    {
        var model = new DashboardViewModel();
        try
        {
            var applications = await _bc.GetListAsync("studentApplications", orderBy: "applicationDate desc", top: 500, cancellationToken: cancellationToken);
            var students = await _bc.GetListAsync("students", orderBy: "no", top: 500, cancellationToken: cancellationToken);
            model.Applications = applications.Select(ApplicationInfo.From).ToList();
            model.Students = students.Select(StudentInfo.From).ToList();

            try
            {
                var users = await _bc.GetListAsync("portalUsers", top: 500, cancellationToken: cancellationToken);
                model.PortalUsers = users.Count;
            }
            catch (Exception)
            {
                model.PortalUsers = 0;
            }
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
