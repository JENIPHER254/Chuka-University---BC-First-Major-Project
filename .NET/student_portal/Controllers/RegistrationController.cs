using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using StudentPortal.Models;
using StudentPortal.Services;

namespace StudentPortal.Controllers;

[Authorize(Roles = "STUDENT")]
public sealed class RegistrationController : Controller
{
    private readonly StudentPortalService _portal;
    private readonly BusinessCentralClient _bc;

    public RegistrationController(StudentPortalService portal, BusinessCentralClient bc)
    {
        _portal = portal;
        _bc = bc;
    }

    public async Task<IActionResult> Index(CancellationToken cancellationToken)
    {
        var model = new StudentHomeViewModel();
        try
        {
            var email = User.FindFirst(System.Security.Claims.ClaimTypes.Email)?.Value ?? "";
            model.Overview = await _portal.LoadAsync(email, includeLookups: true, cancellationToken);
        }
        catch (Exception ex)
        {
            model.Error = Friendly.Message(ex);
        }
        return View(model);
    }

    [HttpPost]
    [ValidateAntiForgeryToken]
    public async Task<IActionResult> Create(NewRegistrationForm form, CancellationToken cancellationToken)
    {
        try
        {
            var email = User.FindFirst(System.Security.Claims.ClaimTypes.Email)?.Value ?? "";
            var overview = await _portal.LoadAsync(email, cancellationToken: cancellationToken);
            var student = overview.Admission;
            if (student is null)
            {
                TempData["Error"] = "Registration opens after admission.";
                return RedirectToAction(nameof(Index));
            }

            var result = await _bc.PostActionAsync("CreateSemesterRegistration", new
            {
                studentNo = student.No,
                semesterCode = form.SemesterCode
            }, cancellationToken);
            var number = result?.ValueKind == System.Text.Json.JsonValueKind.String ? result.Value.GetString() : null;
            TempData["Success"] = $"Registration {number} opened for {form.SemesterCode}.";
        }
        catch (Exception ex)
        {
            TempData["Error"] = Friendly.Message(ex);
        }
        return RedirectToAction(nameof(Index));
    }

    [HttpPost]
    [ValidateAntiForgeryToken]
    public async Task<IActionResult> RegisterUnit(RegisterUnitForm form, CancellationToken cancellationToken)
    {
        try
        {
            await _bc.PostActionAsync("RegisterUnit", new
            {
                registrationNo = form.RegistrationNo,
                unitCode = form.UnitCode,
                stage = form.Stage
            }, cancellationToken);
            TempData["Success"] = $"Unit {form.UnitCode} added to {form.RegistrationNo}.";
        }
        catch (Exception ex)
        {
            TempData["Error"] = Friendly.Message(ex);
        }
        return RedirectToAction(nameof(Index));
    }

    [HttpPost]
    [ValidateAntiForgeryToken]
    public async Task<IActionResult> Commit(string id, CancellationToken cancellationToken)
    {
        try
        {
            await _bc.PostActionAsync("CommitRegistration", new { registrationNo = id }, cancellationToken);
            TempData["Success"] = $"Registration {id} committed.";
        }
        catch (Exception ex)
        {
            TempData["Error"] = Friendly.Message(ex);
        }
        return RedirectToAction(nameof(Index));
    }
}
