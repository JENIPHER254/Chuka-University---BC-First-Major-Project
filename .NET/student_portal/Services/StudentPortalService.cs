using StudentPortal.Models;

namespace StudentPortal.Services;

/// <summary>
/// Reads only the signed-in applicant's records: the application is matched by
/// the portal account email, and everything else hangs off the resulting customer
/// or student number. There is no local copy of student data.
/// </summary>
public sealed class StudentPortalService
{
    private readonly BusinessCentralClient _bc;
    private readonly PortalAccountService _accounts;

    public StudentPortalService(BusinessCentralClient bc, PortalAccountService accounts)
    {
        _bc = bc;
        _accounts = accounts;
    }

    public async Task<StudentPortalOverview> LoadAsync(string email, bool includeLookups = false, CancellationToken cancellationToken = default)
    {
        var overview = new StudentPortalOverview();
        overview.Account = await _accounts.FindAsync(email, cancellationToken);

        var applications = await _bc.GetListAsync("studentApplications",
            BusinessCentralClient.FilterText("email", email),
            orderBy: "applicationDate desc", top: 50, cancellationToken: cancellationToken);
        overview.Applications = applications.Select(ApplicationInfo.From).ToList();

        if (overview.Account?.CustomerNo is { Length: > 0 } customerNo)
        {
            try
            {
                var student = await _bc.GetOneAsync("students", customerNo, cancellationToken);
                if (student is not null) overview.Students.Add(StudentInfo.From(student.Value));
            }
            catch (Exception ex)
            {
                overview.Warnings.Add("The student record could not be read: " + ex.Message);
            }
        }
        else
        {
            try
            {
                var students = await _bc.GetListAsync("students", BusinessCentralClient.FilterText("email", email), top: 10, cancellationToken: cancellationToken);
                overview.Students = students.Select(StudentInfo.From).ToList();
            }
            catch (Exception ex)
            {
                overview.Warnings.Add("The student record could not be read: " + ex.Message);
            }
        }

        if (overview.Applications.Count == 0 && overview.Admission is { ApplicationNo.Length: > 0 } admission)
        {
            try
            {
                var application = await _bc.GetOneAsync("studentApplications", admission.ApplicationNo, cancellationToken);
                if (application is not null) overview.Applications.Add(ApplicationInfo.From(application.Value));
            }
            catch (Exception) { }
        }

        foreach (var student in overview.Students)
        {
            try
            {
                var registrations = await _bc.GetListAsync("semesterRegistrations", BusinessCentralClient.FilterText("studentNo", student.No), top: 50, cancellationToken: cancellationToken);
                foreach (var item in registrations)
                {
                    var registration = RegistrationInfo.From(item);
                    try
                    {
                        var lines = await _bc.GetListAsync("unitRegistrations", BusinessCentralClient.FilterText("registrationNo", registration.No), cancellationToken: cancellationToken);
                        registration.Units.AddRange(lines.Select(UnitRegistrationInfo.From));
                    }
                    catch (Exception ex)
                    {
                        overview.Warnings.Add($"Units for {registration.No} could not be read: {ex.Message}");
                    }
                    overview.Registrations.Add(registration);
                }

                var invoices = await _bc.GetListAsync("invoiceLinks", BusinessCentralClient.FilterText("studentNo", student.No), top: 200, cancellationToken: cancellationToken);
                overview.Invoices = invoices.Select(InvoiceLinkInfo.From).ToList();
            }
            catch (Exception ex)
            {
                overview.Warnings.Add("Registration and fee information could not be loaded: " + ex.Message);
            }
        }

        if (includeLookups)
        {
            try
            {
                var semesters = await _bc.GetListAsync("semesters", orderBy: "code desc", top: 100, cancellationToken: cancellationToken);
                var units = await _bc.GetListAsync("units", orderBy: "code", top: 500, cancellationToken: cancellationToken);
                overview.Semesters = semesters.Select(SemesterInfo.From).ToList();
                overview.Units = units.Select(UnitInfo.From).Where(u => !u.Blocked).ToList();
            }
            catch (Exception ex)
            {
                overview.Warnings.Add("Semester and unit lists could not be loaded: " + ex.Message);
            }
        }

        return overview;
    }

    public async Task<(List<ProgrammeInfo> Programmes, List<AcademicYearInfo> Years)> CatalogAsync(CancellationToken cancellationToken = default)
    {
        var programmes = await _bc.GetListAsync("programmes", orderBy: "name", top: 500, cancellationToken: cancellationToken);
        var years = await _bc.GetListAsync("academicYears", orderBy: "code desc", top: 100, cancellationToken: cancellationToken);
        return (
            programmes.Select(ProgrammeInfo.From).Where(p => !p.Blocked).ToList(),
            years.Select(AcademicYearInfo.From).ToList());
    }
}
