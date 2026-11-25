using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using UniversityPortal.Models;
using UniversityPortal.Services;

namespace UniversityPortal.Controllers;

[Authorize]
public sealed class SetupController : Controller
{
    private readonly BusinessCentralClient _bc;

    public SetupController(BusinessCentralClient bc) => _bc = bc;

    public async Task<IActionResult> Index(CancellationToken cancellationToken)
    {
        var model = new SetupViewModel();
        try
        {
            var programmesTask = _bc.GetListAsync("programmes", orderBy: "code", top: 500, cancellationToken: cancellationToken);
            var yearsTask = _bc.GetListAsync("academicYears", orderBy: "code desc", top: 100, cancellationToken: cancellationToken);
            var semestersTask = _bc.GetListAsync("semesters", orderBy: "code desc", top: 100, cancellationToken: cancellationToken);
            var unitsTask = _bc.GetListAsync("units", orderBy: "code", top: 1000, cancellationToken: cancellationToken);
            var chargesTask = _bc.GetListAsync("studentCharges", orderBy: "chargeCode", top: 500, cancellationToken: cancellationToken);
            await Task.WhenAll(programmesTask, yearsTask, semestersTask, unitsTask, chargesTask);

            model.Programmes = (await programmesTask).Select(ProgrammeInfo.From).ToList();
            model.AcademicYears = (await yearsTask).Select(AcademicYearInfo.From).ToList();
            model.Semesters = (await semestersTask).Select(SemesterInfo.From).ToList();
            model.Units = (await unitsTask).Select(UnitInfo.From).ToList();
            model.Charges = (await chargesTask).Select(ChargeInfo.From).ToList();

            if (User.IsInRole("ADMIN"))
            {
                try
                {
                    var users = await _bc.GetListAsync("portalUsers", orderBy: "name", top: 500, cancellationToken: cancellationToken);
                    model.Users = users.Select(PortalAccount.From).ToList();
                }
                catch (Exception)
                {
                    model.Users = new List<PortalAccount>();
                }
            }
        }
        catch (Exception ex)
        {
            model.Error = Friendly.Message(ex);
        }
        return View(model);
    }
}
