using System.Text.Json;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using UniversityPortal.Models;
using UniversityPortal.Services;

namespace UniversityPortal.Controllers;

[Authorize]
public sealed class ApplicationsController : Controller
{
    private readonly BusinessCentralClient _bc;

    public ApplicationsController(BusinessCentralClient bc) => _bc = bc;

    private bool CanIntake => User.IsInRole("ADMIN") || User.IsInRole("ADMISSIONS_OFFICER");
    private bool CanHod => User.IsInRole("ADMIN") || User.IsInRole("HOD");
    private bool CanDean => User.IsInRole("ADMIN") || User.IsInRole("DEAN");
    private bool CanRegistrar => User.IsInRole("ADMIN") || User.IsInRole("ADMISSIONS_OFFICER") || User.IsInRole("REGISTRAR");
    private bool CanSign => User.IsInRole("ADMIN") || User.IsInRole("VICE_CHANCELLOR");

    public async Task<IActionResult> Index(string? search, string? status, int page = 1, CancellationToken cancellationToken = default)
    {
        var model = new ApplicationsViewModel { Search = search ?? "", Status = status ?? "" };
        try
        {
            var items = await _bc.GetListAsync("studentApplications", orderBy: "applicationDate desc", top: 1000, cancellationToken: cancellationToken);
            var applications = items.Select(ApplicationInfo.From).ToList();

            if (!string.IsNullOrWhiteSpace(search))
                applications = applications.Where(a =>
                    a.No.Contains(search, StringComparison.OrdinalIgnoreCase) ||
                    a.FullName.Contains(search, StringComparison.OrdinalIgnoreCase) ||
                    a.Email.Contains(search, StringComparison.OrdinalIgnoreCase) ||
                    a.NationalIdNo.Contains(search, StringComparison.OrdinalIgnoreCase)).ToList();

            if (!string.IsNullOrWhiteSpace(status))
                applications = applications.Where(a => string.Equals(a.Status, status, StringComparison.OrdinalIgnoreCase)).ToList();

            ViewBag.Page = Math.Max(1, page);
            ViewBag.PageSize = 10;
            ViewBag.Total = applications.Count;
            model.Applications = applications.Skip((Math.Max(1, page) - 1) * 10).Take(10).ToList();
        }
        catch (Exception ex)
        {
            model.Error = Friendly.Message(ex);
        }
        return View(model);
    }

    public async Task<IActionResult> Details(string id, CancellationToken cancellationToken)
    {
        var model = new ApplicationDetailsViewModel();
        try
        {
            var item = await _bc.GetOneAsync("studentApplications", id, cancellationToken);
            if (item is null) return NotFound();
            model.Application = ApplicationInfo.From(item.Value);

            try
            {
                var programmes = await _bc.GetListAsync("programmes", BusinessCentralClient.FilterText("code", model.Application.ProgrammeCode), cancellationToken: cancellationToken);
                if (programmes.Count > 0) model.ProgrammeName = ProgrammeInfo.From(programmes[0]).Name;
            }
            catch (Exception) { /* the code remains visible if the name cannot be read */ }

            try
            {
                var studentNo = await _bc.PostActionAsync("StudentNoForApplication", new { applicationNo = id }, cancellationToken);
                model.StudentNo = studentNo?.ValueKind == JsonValueKind.String ? studentNo.Value.GetString() : null;
            }
            catch (Exception) { /* no student record yet */ }
        }
        catch (Exception ex)
        {
            model.Error = Friendly.Message(ex);
        }
        return View(model);
    }

    [HttpGet]
    public async Task<IActionResult> Create(CancellationToken cancellationToken)
    {
        if (!CanIntake) return Forbid();
        await LoadLookupsAsync(cancellationToken);
        return View(new NewApplicationForm());
    }

    [HttpPost]
    [ValidateAntiForgeryToken]
    public async Task<IActionResult> Create(NewApplicationForm form, CancellationToken cancellationToken)
    {
        if (!CanIntake) return Forbid();
        if (!ModelState.IsValid)
        {
            await LoadLookupsAsync(cancellationToken);
            return View(form);
        }

        try
        {
            var payload = new
            {
                firstName = form.FirstName.Trim(),
                middleName = form.MiddleName?.Trim(),
                lastName = form.LastName.Trim(),
                dateOfBirth = string.IsNullOrWhiteSpace(form.DateOfBirth) ? null : form.DateOfBirth,
                gender = form.Gender,
                nationalIdNo = form.NationalIdNo?.Trim(),
                passportNo = form.PassportNo?.Trim(),
                email = form.Email?.Trim(),
                phoneNo = form.PhoneNo?.Trim(),
                parentGuardianName = form.ParentGuardianName?.Trim(),
                parentGuardianPhone = form.ParentGuardianPhone?.Trim(),
                programmeCode = form.ProgrammeCode,
                academicYearCode = form.AcademicYearCode
            };

            var result = await _bc.PostActionAsync("CreateApplication", new { payloadJson = JsonSerializer.Serialize(payload) }, cancellationToken);
            var number = result?.ValueKind == JsonValueKind.String ? result.Value.GetString() : null;
            TempData["Success"] = $"Application {number} created as a Draft.";
            return number is null
                ? RedirectToAction(nameof(Index))
                : RedirectToAction(nameof(Details), new { id = number });
        }
        catch (Exception ex)
        {
            ModelState.AddModelError("", Friendly.Message(ex));
            await LoadLookupsAsync(cancellationToken);
            return View(form);
        }
    }

    [HttpPost]
    [ValidateAntiForgeryToken]
    public Task<IActionResult> Submit(string id, CancellationToken cancellationToken)
    {
        if (!CanIntake) return Task.FromResult<IActionResult>(Forbid());
        return RunAction("SubmitApplication", new { applicationNo = id }, $"Application {id} submitted for review.", cancellationToken);
    }

    [HttpPost]
    [ValidateAntiForgeryToken]
    public Task<IActionResult> ConfirmPayment(string id, PaymentForm form, CancellationToken cancellationToken)
    {
        if (!CanRegistrar) return Task.FromResult<IActionResult>(Forbid());
        return RunAction("ConfirmApplicationPayment", new
        {
            applicationNo = id,
            paymentCode = form.PaymentCode,
            paymentDate = form.PaymentDate,
            paymentAmount = form.PaymentAmount
        }, $"Application fee recorded for {id}.", cancellationToken);
    }

    [HttpPost]
    [ValidateAntiForgeryToken]
    public Task<IActionResult> ApproveHod(string id, DecisionForm form, CancellationToken cancellationToken)
    {
        if (!CanHod) return Task.FromResult<IActionResult>(Forbid());
        return RunAction("ApproveAsHOD", new { applicationNo = id, comments = form.Comments }, $"HOD approval recorded for {id}.", cancellationToken);
    }

    [HttpPost]
    [ValidateAntiForgeryToken]
    public Task<IActionResult> RejectHod(string id, DecisionForm form, CancellationToken cancellationToken)
    {
        if (!CanHod) return Task.FromResult<IActionResult>(Forbid());
        return RunAction("RejectAsHOD", new { applicationNo = id, reason = form.Comments }, $"Application {id} rejected by the HOD.", cancellationToken);
    }

    [HttpPost]
    [ValidateAntiForgeryToken]
    public Task<IActionResult> ApproveDean(string id, DecisionForm form, CancellationToken cancellationToken)
    {
        if (!CanDean) return Task.FromResult<IActionResult>(Forbid());
        return RunAction("ApproveAsDean", new { applicationNo = id, comments = form.Comments }, $"Dean approval recorded for {id}; the student was admitted.", cancellationToken);
    }

    [HttpPost]
    [ValidateAntiForgeryToken]
    public Task<IActionResult> RejectDean(string id, DecisionForm form, CancellationToken cancellationToken)
    {
        if (!CanDean) return Task.FromResult<IActionResult>(Forbid());
        return RunAction("RejectAsDean", new { applicationNo = id, reason = form.Comments }, $"Application {id} rejected by the Dean.", cancellationToken);
    }

    [HttpPost]
    [ValidateAntiForgeryToken]
    public Task<IActionResult> IssueLetter(string id, CancellationToken cancellationToken)
    {
        if (!CanRegistrar) return Task.FromResult<IActionResult>(Forbid());
        return RunAction("IssueAdmissionLetter", new { applicationNo = id }, $"Admission letter issued for {id}.", cancellationToken);
    }

    [HttpPost]
    [ValidateAntiForgeryToken]
    public Task<IActionResult> SignLetter(string id, CancellationToken cancellationToken)
    {
        if (!CanSign) return Task.FromResult<IActionResult>(Forbid());
        return RunAction("SignAdmissionLetter", new { applicationNo = id }, $"Admission letter signed for {id}.", cancellationToken);
    }

    private async Task<IActionResult> RunAction(string procedure, object payload, string success, CancellationToken cancellationToken)
    {
        try
        {
            await _bc.PostActionAsync(procedure, payload, cancellationToken);
            TempData["Success"] = success;
        }
        catch (Exception ex)
        {
            TempData["Error"] = Friendly.Message(ex);
        }

        var id = payload.GetType().GetProperty("applicationNo")?.GetValue(payload) as string;
        return string.IsNullOrWhiteSpace(id)
            ? RedirectToAction(nameof(Index))
            : RedirectToAction(nameof(Details), new { id });
    }

    private async Task LoadLookupsAsync(CancellationToken cancellationToken)
    {
        try
        {
            var programmes = await _bc.GetListAsync("programmes", orderBy: "name", top: 500, cancellationToken: cancellationToken);
            var years = await _bc.GetListAsync("academicYears", orderBy: "code desc", top: 100, cancellationToken: cancellationToken);
            ViewBag.Programmes = programmes.Select(ProgrammeInfo.From).Where(p => !p.Blocked).ToList();
            ViewBag.AcademicYears = years.Select(AcademicYearInfo.From).ToList();
        }
        catch (Exception ex)
        {
            ViewBag.LookupError = Friendly.Message(ex);
            ViewBag.Programmes = new List<ProgrammeInfo>();
            ViewBag.AcademicYears = new List<AcademicYearInfo>();
        }
    }
}
