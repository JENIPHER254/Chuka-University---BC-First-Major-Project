using System.Security.Claims;
using Microsoft.AspNetCore.Authentication;
using Microsoft.AspNetCore.Authentication.Cookies;
using Microsoft.AspNetCore.Mvc;
using UniversityPortal.Models;
using UniversityPortal.Services;

namespace UniversityPortal.Controllers;

public sealed class AccountController : Controller
{
    private readonly PortalAccountService _accounts;

    public AccountController(PortalAccountService accounts) => _accounts = accounts;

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

            if (account.RoleCode == "STUDENT")
            {
                ModelState.AddModelError("", "This is a student account. Use the Student Portal to sign in.");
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

    [HttpPost]
    [ValidateAntiForgeryToken]
    public async Task<IActionResult> Logout()
    {
        await HttpContext.SignOutAsync(CookieAuthenticationDefaults.AuthenticationScheme);
        return RedirectToAction(nameof(Login));
    }

    public IActionResult Denied() => View();
}
