using System.Security.Claims;
using System.Text.Json;
using Microsoft.AspNetCore.Authentication;
using Microsoft.AspNetCore.Authentication.Cookies;
using Microsoft.AspNetCore.Mvc;
using StudentPortal.Models;
using StudentPortal.Services;

namespace StudentPortal.Controllers;

public sealed class AccountController : Controller
{
    private readonly PortalAccountService _accounts;
    private readonly StudentPortalService _portal;
    private readonly BusinessCentralClient _bc;

    public AccountController(PortalAccountService accounts, StudentPortalService portal, BusinessCentralClient bc)
    {
        _accounts = accounts;
        _portal = portal;
        _bc = bc;
    }

    [HttpGet]
    public IActionResult Login(string? returnUrl = null)
    {
        if (User.Identity?.IsAuthenticated == true) return RedirectToAction("Index", "Home");
        return View(new LoginForm { ReturnUrl = returnUrl });
    }

    [HttpPost]
    [ValidateAntiForgeryToken]
    public async Task<IActionResult> Login(LoginForm form, CancellationToken cancellationToken)
    {
        if (!ModelState.IsValid) return View(form);

        try
        {
            var account = await _accounts.AuthenticateAsync(form.Email, form.Password, cancellationToken);
            if (account is null)
            {
                ModelState.AddModelError("", "Invalid email or password.");
                return View(form);
            }

            if (account.RoleCode != "STUDENT")
            {
                ModelState.AddModelError("", "This account is not a student account. Use the University Portal to sign in.");
                return View(form);
            }

            var identity = new ClaimsIdentity(
                new[] { new Claim(ClaimTypes.Name, account.Name) }.Concat(account.Claims()),
                CookieAuthenticationDefaults.AuthenticationScheme);

            await HttpContext.SignInAsync(
                CookieAuthenticationDefaults.AuthenticationScheme,
                new ClaimsPrincipal(identity),
                new AuthenticationProperties
                {
                    IsPersistent = form.RememberMe,
                    ExpiresUtc = DateTimeOffset.UtcNow.AddHours(form.RememberMe ? 24 * 7 : 8)
                });

            if (!string.IsNullOrWhiteSpace(form.ReturnUrl) && Url.IsLocalUrl(form.ReturnUrl))
                return Redirect(form.ReturnUrl);

            return RedirectToAction("Index", "Home");
        }
        catch (Exception ex)
        {
            ModelState.AddModelError("", Friendly.Message(ex));
            return View(form);
        }
    }

    [HttpGet]
    public async Task<IActionResult> Register(CancellationToken cancellationToken)
    {
        if (User.Identity?.IsAuthenticated == true) return RedirectToAction("Index", "Home");
        await LoadCatalogAsync(cancellationToken);
        return View(new StudentApplicationForm());
    }

    [HttpPost]
    [ValidateAntiForgeryToken]
    public async Task<IActionResult> Register(StudentApplicationForm form, CancellationToken cancellationToken)
    {
        if (User.Identity?.IsAuthenticated == true) return RedirectToAction("Index", "Home");
        if (!ModelState.IsValid)
        {
            await LoadCatalogAsync(cancellationToken);
            return View(form);
        }

        try
        {
            var existing = await _accounts.FindAsync(form.Email, cancellationToken);
            if (existing is not null)
            {
                ModelState.AddModelError("Email", "A portal account already exists for this email. Sign in to track your application.");
                await LoadCatalogAsync(cancellationToken);
                return View(form);
            }

            var payload = new
            {
                firstName = form.FirstName.Trim(),
                middleName = string.IsNullOrWhiteSpace(form.MiddleName) ? null : form.MiddleName.Trim(),
                lastName = form.LastName.Trim(),
                dateOfBirth = form.DateOfBirth,
                gender = form.Gender,
                nationalIdNo = form.NationalIdNo.Trim(),
                email = form.Email.Trim(),
                phoneNo = form.PhoneNo.Trim(),
                parentGuardianName = form.NextOfKinName.Trim(),
                parentGuardianPhone = form.NextOfKinPhone.Trim(),
                programmeCode = form.ProgrammeCode,
                academicYearCode = form.AcademicYearCode
            };

            var result = await _bc.PostActionAsync("CreatePublicApplication", new
            {
                payloadJson = JsonSerializer.Serialize(payload)
            }, cancellationToken);

            var resultText = result?.ValueKind == JsonValueKind.String ? result.Value.GetString() : null;
            if (string.IsNullOrWhiteSpace(resultText))
                throw new BusinessCentralException("Business Central did not return the new application number.");

            using var document = JsonDocument.Parse(resultText);
            var applicationNo = document.RootElement.TryGetProperty("applicationNo", out var appNo) ? appNo.GetString() ?? "" : "";
            var customerNo = document.RootElement.TryGetProperty("customerNo", out var custNo) ? custNo.GetString() ?? "" : "";

            string? accountError = null;
            try
            {
                await _accounts.CreateStudentAccountAsync(form.Email, form.FullName, form.PhoneNo, customerNo, form.Password, cancellationToken);
            }
            catch (Exception ex)
            {
                accountError = "Your application was created, but the portal account could not be set up: " + Friendly.Message(ex);
            }

            return View("RegisterReceived", new RegistrationReceived
            {
                ApplicationNo = applicationNo,
                CustomerNo = customerNo,
                Email = form.Email,
                FirstName = form.FirstName,
                ProgrammeCode = form.ProgrammeCode,
                AcademicYearCode = form.AcademicYearCode,
                AccountError = accountError
            });
        }
        catch (Exception ex)
        {
            ModelState.AddModelError("", Friendly.Message(ex));
            await LoadCatalogAsync(cancellationToken);
            return View(form);
        }
    }

    [HttpPost]
    [ValidateAntiForgeryToken]
    public async Task<IActionResult> Logout()
    {
        await HttpContext.SignOutAsync(CookieAuthenticationDefaults.AuthenticationScheme);
        return RedirectToAction(nameof(Login));
    }

    public IActionResult Denied() => View();

    private async Task LoadCatalogAsync(CancellationToken cancellationToken)
    {
        try
        {
            var (programmes, years) = await _portal.CatalogAsync(cancellationToken);
            ViewBag.Programmes = programmes;
            ViewBag.AcademicYears = years;
        }
        catch (Exception ex)
        {
            ViewBag.CatalogError = Friendly.Message(ex);
            ViewBag.Programmes = new List<ProgrammeInfo>();
            ViewBag.AcademicYears = new List<AcademicYearInfo>();
        }
    }
}
