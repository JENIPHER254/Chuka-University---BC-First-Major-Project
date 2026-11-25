using System.ComponentModel.DataAnnotations;

namespace StudentPortal.Models;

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

public sealed class StudentApplicationForm
{
    [Required(ErrorMessage = "Enter your full name.")]
    public string FullName { get; set; } = "";

    [Required(ErrorMessage = "Email address is required.")]
    [EmailAddress(ErrorMessage = "Enter a valid email address.")]
    public string Email { get; set; } = "";

    [Required(ErrorMessage = "Choose a password.")]
    [MinLength(8, ErrorMessage = "Use at least 8 characters.")]
    public string Password { get; set; } = "";

    [Required(ErrorMessage = "Confirm your password.")]
    [Compare(nameof(Password), ErrorMessage = "The two passwords do not match.")]
    public string ConfirmPassword { get; set; } = "";

    [Required(ErrorMessage = "Enter your first name.")]
    public string FirstName { get; set; } = "";
    public string? MiddleName { get; set; }

    [Required(ErrorMessage = "Enter your last name.")]
    public string LastName { get; set; } = "";

    [Required(ErrorMessage = "Enter your date of birth.")]
    public string DateOfBirth { get; set; } = "";

    [Required(ErrorMessage = "Select your gender.")]
    public string Gender { get; set; } = "";

    [Required(ErrorMessage = "Select your nationality.")]
    public string Nationality { get; set; } = "";

    [Required(ErrorMessage = "Enter your national ID or passport number.")]
    public string NationalIdNo { get; set; } = "";

    [Required(ErrorMessage = "Enter a valid phone number.")]
    [MinLength(9, ErrorMessage = "Enter a valid phone number.")]
    public string PhoneNo { get; set; } = "";

    [Required(ErrorMessage = "Enter your residential address.")]
    public string Address { get; set; } = "";

    [Required(ErrorMessage = "Enter the next of kin name.")]
    public string NextOfKinName { get; set; } = "";

    [Required(ErrorMessage = "Enter a valid next of kin phone number.")]
    [MinLength(9, ErrorMessage = "Enter a valid next of kin phone number.")]
    public string NextOfKinPhone { get; set; } = "";

    [Required(ErrorMessage = "Select a programme.")]
    public string ProgrammeCode { get; set; } = "";

    [Required(ErrorMessage = "Select an intake.")]
    public string Intake { get; set; } = "";

    [Required(ErrorMessage = "Select the academic year.")]
    public string AcademicYearCode { get; set; } = "";
}

public sealed class NewRegistrationForm
{
    [Required(ErrorMessage = "Select a semester.")]
    public string SemesterCode { get; set; } = "";
}

public sealed class RegisterUnitForm
{
    [Required] public string RegistrationNo { get; set; } = "";
    [Required(ErrorMessage = "Select a unit.")] public string UnitCode { get; set; } = "";
    [Range(1, 3)] public int Stage { get; set; } = 1;
}

public sealed class RegistrationReceived
{
    public string ApplicationNo { get; set; } = "";
    public string CustomerNo { get; set; } = "";
    public string Email { get; set; } = "";
    public string FirstName { get; set; } = "";
    public string ProgrammeCode { get; set; } = "";
    public string AcademicYearCode { get; set; } = "";
    public string? AccountError { get; set; }
}

public sealed class StudentHomeViewModel
{
    public StudentPortalOverview Overview { get; set; } = new();
    public string? Error { get; set; }
}

public sealed class StudentPortalOverview
{
    public PortalAccount? Account { get; set; }
    public List<ApplicationInfo> Applications { get; set; } = new();
    public List<StudentInfo> Students { get; set; } = new();
    public List<RegistrationInfo> Registrations { get; set; } = new();
    public List<InvoiceLinkInfo> Invoices { get; set; } = new();
    public List<ChargeInfo> Charges { get; set; } = new();
    public List<SemesterInfo> Semesters { get; set; } = new();
    public List<UnitInfo> Units { get; set; } = new();
    public List<string> Warnings { get; set; } = new();

    public ApplicationInfo? Application => Applications.FirstOrDefault();
    public StudentInfo? Admission => Students.FirstOrDefault();
}

public static class Friendly
{
    public static string Message(Exception exception) => exception switch
    {
        StudentPortal.Services.BusinessCentralException => exception.Message,
        HttpRequestException => "Business Central could not be reached. Check the connection settings and that the server is running.",
        TaskCanceledException => "Business Central did not respond in time. Try again.",
        _ => exception.Message
    };
}
