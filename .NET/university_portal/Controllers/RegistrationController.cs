using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using UniversityPortal.Models;
using UniversityPortal.Services;

namespace UniversityPortal.Controllers;

[Authorize]
public sealed class RegistrationController : Controller
{
    private readonly BusinessCentralClient _bc;

    public RegistrationController(BusinessCentralClient bc) => _bc = bc;

    private bool CanRegister => User.IsInRole("ADMIN") || User.IsInRole("REGISTRAR") || User.IsInRole("ADMISSIONS_OFFICER");

    public async Task<IActionResult> Index(string? studentNo, string? semesterCode, CancellationToken cancellationToken)
    {
        var model = new RegistrationViewModel { StudentNo = studentNo ?? "", SemesterCode = semesterCode ?? "" };
        try
        {
            var registrationsTask = _bc.GetListAsync("semesterRegistrations", orderBy: "registrationDate desc", top: 500, cancellationToken: cancellationToken);
            var studentsTask = _bc.GetListAsync("students", orderBy: "no", top: 1000, cancellationToken: cancellationToken);
            var semestersTask = _bc.GetListAsync("semesters", orderBy: "code desc", top: 100, cancellationToken: cancellationToken);
            await Task.WhenAll(registrationsTask, studentsTask, semestersTask);

            var registrations = (await registrationsTask).Select(RegistrationInfo.From).ToList();
            model.Students = (await studentsTask).Select(StudentInfo.From).ToList();
            model.Semesters = (await semestersTask).Select(SemesterInfo.From).ToList();

            if (!string.IsNullOrWhiteSpace(studentNo))
                registrations = registrations.Where(r => r.StudentNo.Equals(studentNo, StringComparison.OrdinalIgnoreCase)).ToList();
            if (!string.IsNullOrWhiteSpace(semesterCode))
                registrations = registrations.Where(r => r.SemesterCode.Equals(semesterCode, StringComparison.OrdinalIgnoreCase)).ToList();

            model.Registrations = registrations;
        }
        catch (Exception ex)
        {
            model.Error = Friendly.Message(ex);
        }
        return View(model);
    }

    public async Task<IActionResult> Details(string id, CancellationToken cancellationToken)
    {
        try
        {
            var item = await _bc.GetOneAsync("semesterRegistrations", id, cancellationToken);
            if (item is null) return NotFound();
            var registration = RegistrationInfo.From(item.Value);

            var lines = await _bc.GetListAsync("unitRegistrations", BusinessCentralClient.FilterText("registrationNo", id), cancellationToken: cancellationToken);
            registration.Units.AddRange(lines.Select(UnitRegistrationInfo.From));

            ViewBag.Units = (await _bc.GetListAsync("units", orderBy: "code", top: 500, cancellationToken: cancellationToken))
                .Select(UnitInfo.From).Where(u => !u.Blocked).ToList();
            ViewBag.Student = (await _bc.GetListAsync("students", BusinessCentralClient.FilterText("no", registration.StudentNo), cancellationToken: cancellationToken))
                .Select(StudentInfo.From).FirstOrDefault();
            ViewBag.ProgrammeName = "";
            try
            {
                var programmes = await _bc.GetListAsync("programmes", BusinessCentralClient.FilterText("code", registration.ProgrammeCode), cancellationToken: cancellationToken);
                if (programmes.Count > 0) ViewBag.ProgrammeName = ProgrammeInfo.From(programmes[0]).Name;
            }
            catch (Exception) { }

            return View(registration);
        }
        catch (Exception ex)
        {
            TempData["Error"] = Friendly.Message(ex);
            return RedirectToAction(nameof(Index));
        }
    }

    [HttpPost]
    [ValidateAntiForgeryToken]
    public async Task<IActionResult> Create(NewRegistrationForm form, CancellationToken cancellationToken)
    {
        if (!CanRegister) return Forbid();
        try
        {
            var result = await _bc.PostActionAsync("CreateSemesterRegistration", new
            {
                studentNo = form.StudentNo.Trim(),
                semesterCode = form.SemesterCode.Trim()
            }, cancellationToken);

            var number = result?.ValueKind == System.Text.Json.JsonValueKind.String ? result.Value.GetString() : null;
            TempData["Success"] = $"Registration {number} opened.";
            return number is null ? RedirectToAction(nameof(Index)) : RedirectToAction(nameof(Details), new { id = number });
        }
        catch (Exception ex)
        {
            TempData["Error"] = Friendly.Message(ex);
            return RedirectToAction(nameof(Index), new { studentNo = form.StudentNo, semesterCode = form.SemesterCode });
        }
    }

    [HttpPost]
    [ValidateAntiForgeryToken]
    public async Task<IActionResult> RegisterUnit(RegisterUnitForm form, CancellationToken cancellationToken)
    {
        if (!CanRegister) return Forbid();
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
        return RedirectToAction(nameof(Details), new { id = form.RegistrationNo });
    }

    [HttpPost]
    [ValidateAntiForgeryToken]
    public async Task<IActionResult> Commit(string id, CancellationToken cancellationToken)
    {
        if (!CanRegister) return Forbid();
        try
        {
            await _bc.PostActionAsync("CommitRegistration", new { registrationNo = id }, cancellationToken);
            TempData["Success"] = $"Registration {id} committed.";
        }
        catch (Exception ex)
        {
            TempData["Error"] = Friendly.Message(ex);
        }
        return RedirectToAction(nameof(Details), new { id });
    }
}
