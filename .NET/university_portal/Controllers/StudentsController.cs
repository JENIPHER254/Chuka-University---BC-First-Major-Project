using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using UniversityPortal.Models;
using UniversityPortal.Services;

namespace UniversityPortal.Controllers;

[Authorize]
public sealed class StudentsController : Controller
{
    private readonly BusinessCentralClient _bc;

    public StudentsController(BusinessCentralClient bc) => _bc = bc;

    public async Task<IActionResult> Index(string? search, CancellationToken cancellationToken)
    {
        var model = new StudentsViewModel { Search = search ?? "" };
        try
        {
            var items = await _bc.GetListAsync("students", orderBy: "no", top: 1000, cancellationToken: cancellationToken);
            var students = items.Select(StudentInfo.From).ToList();
            if (!string.IsNullOrWhiteSpace(search))
                students = students.Where(s =>
                    s.No.Contains(search, StringComparison.OrdinalIgnoreCase) ||
                    s.FullName.Contains(search, StringComparison.OrdinalIgnoreCase) ||
                    s.Email.Contains(search, StringComparison.OrdinalIgnoreCase) ||
                    s.NationalIdNo.Contains(search, StringComparison.OrdinalIgnoreCase)).ToList();

            ViewBag.Total = students.Count;
            model.Students = students;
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
            var item = await _bc.GetOneAsync("students", id, cancellationToken);
            if (item is null) return NotFound();
            var student = StudentInfo.From(item.Value);

            try
            {
                var programmes = await _bc.GetListAsync("programmes", BusinessCentralClient.FilterText("code", student.ProgrammeCode), cancellationToken: cancellationToken);
                ViewBag.ProgrammeName = programmes.Count > 0 ? ProgrammeInfo.From(programmes[0]).Name : "";
            }
            catch (Exception) { ViewBag.ProgrammeName = ""; }

            return View(student);
        }
        catch (Exception ex)
        {
            TempData["Error"] = Friendly.Message(ex);
            return RedirectToAction(nameof(Index));
        }
    }
}
