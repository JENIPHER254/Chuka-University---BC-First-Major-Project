using System.ComponentModel.DataAnnotations;

namespace UniversityPortal.Models;

public sealed class LoginForm
{
    [Required(ErrorMessage = "Email address is required.")]
    [EmailAddress(ErrorMessage = "Enter a valid email address.")]
    public string Email { get; set; } = "";

    [Required(ErrorMessage = "Password is required.")]
    public string Password { get; set; } = "";

    public bool RememberMe { get; set; }
    public string? ReturnUrl { get; set; }
}

public sealed class NewApplicationForm
{
    [Required] public string FirstName { get; set; } = "";
    public string? MiddleName { get; set; }
    [Required] public string LastName { get; set; } = "";
    public string? DateOfBirth { get; set; }
    public string Gender { get; set; } = "Not Specified";
    public string? NationalIdNo { get; set; }
    public string? PassportNo { get; set; }
    [EmailAddress] public string? Email { get; set; }
    public string? PhoneNo { get; set; }
    public string? ParentGuardianName { get; set; }
    public string? ParentGuardianPhone { get; set; }
    [Required] public string ProgrammeCode { get; set; } = "";
    [Required] public string AcademicYearCode { get; set; } = "";
}

public sealed class PaymentForm
{
    [Required] public string PaymentCode { get; set; } = "";
    [Required] public string PaymentDate { get; set; } = DateTime.Today.ToString("yyyy-MM-dd");
    [Range(0.01, double.MaxValue, ErrorMessage = "Amount must be greater than zero.")]
    public decimal PaymentAmount { get; set; }
}

public sealed class DecisionForm
{
    public string Comments { get; set; } = "";
}

public sealed class NewRegistrationForm
{
    [Required] public string StudentNo { get; set; } = "";
    [Required] public string SemesterCode { get; set; } = "";
}

public sealed class RegisterUnitForm
{
    [Required] public string RegistrationNo { get; set; } = "";
    [Required] public string UnitCode { get; set; } = "";
    [Range(1, 3)] public int Stage { get; set; } = 1;
}

public sealed class DashboardViewModel
{
    public List<ApplicationInfo> Applications { get; set; } = new();
    public List<StudentInfo> Students { get; set; } = new();
    public int PortalUsers { get; set; }
    public string? Error { get; set; }
}

public sealed class ApplicationsViewModel
{
    public List<ApplicationInfo> Applications { get; set; } = new();
    public string Search { get; set; } = "";
    public string Status { get; set; } = "";
    public string? Error { get; set; }
}

public sealed class ApplicationDetailsViewModel
{
    public ApplicationInfo Application { get; set; } = new();
    public string ProgrammeName { get; set; } = "";
    public string? StudentNo { get; set; }
    public string? Error { get; set; }
}

public sealed class StudentsViewModel
{
    public List<StudentInfo> Students { get; set; } = new();
    public string Search { get; set; } = "";
    public string? Error { get; set; }
}

public sealed class RegistrationViewModel
{
    public List<RegistrationInfo> Registrations { get; set; } = new();
    public List<StudentInfo> Students { get; set; } = new();
    public List<SemesterInfo> Semesters { get; set; } = new();
    public List<UnitInfo> Units { get; set; } = new();
    public string StudentNo { get; set; } = "";
    public string SemesterCode { get; set; } = "";
    public string? Error { get; set; }
}

public sealed class SetupViewModel
{
    public List<ProgrammeInfo> Programmes { get; set; } = new();
    public List<AcademicYearInfo> AcademicYears { get; set; } = new();
    public List<SemesterInfo> Semesters { get; set; } = new();
    public List<UnitInfo> Units { get; set; } = new();
    public List<ChargeInfo> Charges { get; set; } = new();
    public List<PortalAccount> Users { get; set; } = new();
    public string? Error { get; set; }
}

public static class Friendly
{
    public static string Message(Exception exception) => exception switch
    {
        UniversityPortal.Services.BusinessCentralException => exception.Message,
        HttpRequestException => "Business Central could not be reached. Check the connection settings and that the server is running.",
        TaskCanceledException => "Business Central did not respond in time. Try again.",
        _ => exception.Message
    };
}
