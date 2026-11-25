using System.Globalization;
using System.Text.Json;
using UniversityPortal.Services;

namespace UniversityPortal.Models;

public sealed class PortalAccount
{
    public string Email { get; init; } = "";
    public string Name { get; init; } = "";
    public string RoleCode { get; init; } = "";
    public string Role { get; init; } = "";
    public string Department { get; init; } = "";
    public string Faculty { get; init; } = "";
    public string CustomerNo { get; init; } = "";
    public bool Active { get; init; } = true;

    public static PortalAccount From(JsonElement item) => new()
    {
        Email = item.Text("email") ?? "",
        Name = item.Text("name") ?? "",
        RoleCode = item.Text("role") ?? "",
        Role = RoleLabels.Display(item.Text("role")),
        Department = item.Text("department") ?? "",
        Faculty = item.Text("faculty") ?? "",
        CustomerNo = item.Text("customerNo") ?? "",
        Active = item.Flag("active") ?? true,
    };

    public IEnumerable<System.Security.Claims.Claim> Claims() => new[]
    {
        new System.Security.Claims.Claim(System.Security.Claims.ClaimTypes.Email, Email),
        new System.Security.Claims.Claim(System.Security.Claims.ClaimTypes.Role, RoleCode),
        new System.Security.Claims.Claim("DisplayRole", Role),
        new System.Security.Claims.Claim("CustomerNo", CustomerNo),
    };
}

public static class RoleLabels
{
    public static string Display(string? role) => (role ?? "").ToUpperInvariant() switch
    {
        "ADMIN" => "System Administrator",
        "ADMISSIONS_OFFICER" => "Admissions Officer",
        "HOD" => "Head of Department",
        "DEAN" => "Dean",
        "REGISTRAR" => "Registrar",
        "FINANCE" => "Finance Officer",
        "STUDENT" => "Student",
        "LECTURER" => "Lecturer",
        "VICE_CHANCELLOR" => "Vice-Chancellor",
        _ => "Portal User"
    };
}

public sealed class ApplicationInfo
{
    public string No { get; init; } = "";
    public string FirstName { get; init; } = "";
    public string MiddleName { get; init; } = "";
    public string LastName { get; init; } = "";
    public string FullName => string.Join(' ', new[] { FirstName, MiddleName, LastName }.Where(x => !string.IsNullOrWhiteSpace(x)));
    public string Gender { get; init; } = "";
    public string DateOfBirth { get; init; } = "";
    public string NationalIdNo { get; init; } = "";
    public string PassportNo { get; init; } = "";
    public string Email { get; init; } = "";
    public string PhoneNo { get; init; } = "";
    public string ParentGuardianName { get; init; } = "";
    public string ParentGuardianPhone { get; init; } = "";
    public string ProgrammeCode { get; init; } = "";
    public string AcademicYearCode { get; init; } = "";
    public string ApplicationDate { get; init; } = "";
    public string FeeStatus { get; init; } = "";
    public string PaymentCode { get; init; } = "";
    public string PaymentDate { get; init; } = "";
    public decimal? PaymentAmount { get; init; }
    public string Status { get; init; } = "Draft";
    public string HodApprovedBy { get; init; } = "";
    public string HodApprovalDate { get; init; } = "";
    public string HodComments { get; init; } = "";
    public string DeanApprovedBy { get; init; } = "";
    public string DeanApprovalDate { get; init; } = "";
    public string DeanComments { get; init; } = "";
    public string RejectionReason { get; init; } = "";
    public bool LetterIssued { get; init; }
    public bool LetterSigned { get; init; }
    public string LetterIssuedDate { get; init; } = "";
    public string LetterSignedDate { get; init; } = "";

    public bool FeeCleared => FeeStatus is "Paid" or "Waived";
    public string Initials => string.Concat(new[] { FirstName, LastName }.Where(x => !string.IsNullOrWhiteSpace(x)).Select(x => x[0])).ToUpperInvariant();

    public static ApplicationInfo From(JsonElement item) => new()
    {
        No = item.Text("applicationNo") ?? "",
        FirstName = item.Text("firstName") ?? "",
        MiddleName = item.Text("middleName") ?? "",
        LastName = item.Text("lastName") ?? "",
        Gender = item.Text("gender") ?? "",
        DateOfBirth = item.Text("dateOfBirth") ?? "",
        NationalIdNo = item.Text("nationalIdNo") ?? "",
        PassportNo = item.Text("passportNo") ?? "",
        Email = item.Text("email") ?? "",
        PhoneNo = item.Text("phoneNo") ?? "",
        ParentGuardianName = item.Text("parentGuardianName") ?? "",
        ParentGuardianPhone = item.Text("parentGuardianPhone") ?? "",
        ProgrammeCode = item.Text("programmeCode") ?? "",
        AcademicYearCode = item.Text("academicYearCode") ?? "",
        ApplicationDate = item.Text("applicationDate") ?? "",
        FeeStatus = item.Text("applicationFeeStatus") ?? "",
        PaymentCode = item.Text("paymentCode") ?? "",
        PaymentDate = item.Text("paymentDate") ?? "",
        PaymentAmount = item.Number("paymentAmount"),
        Status = item.Text("status") ?? "Draft",
        HodApprovedBy = item.Text("hodApprovedBy") ?? "",
        HodApprovalDate = item.Text("hodApprovalDate") ?? "",
        HodComments = item.Text("hodComments") ?? "",
        DeanApprovedBy = item.Text("deanApprovedBy") ?? "",
        DeanApprovalDate = item.Text("deanApprovalDate") ?? "",
        DeanComments = item.Text("deanComments") ?? "",
        RejectionReason = item.Text("rejectionReason") ?? "",
        LetterIssued = item.Flag("admissionLetterIssued") ?? false,
        LetterSigned = item.Flag("admissionLetterSigned") ?? false,
        LetterIssuedDate = item.Text("admissionLetterIssuedDate") ?? "",
        LetterSignedDate = item.Text("admissionLetterSignedDate") ?? "",
    };
}

public sealed class StudentInfo
{
    public string No { get; init; } = "";
    public string FirstName { get; init; } = "";
    public string MiddleName { get; init; } = "";
    public string LastName { get; init; } = "";
    public string FullName => string.Join(' ', new[] { FirstName, MiddleName, LastName }.Where(x => !string.IsNullOrWhiteSpace(x)));
    public string Email { get; init; } = "";
    public string PhoneNo { get; init; } = "";
    public string Gender { get; init; } = "";
    public string NationalIdNo { get; init; } = "";
    public string ProgrammeCode { get; init; } = "";
    public string AcademicYearCode { get; init; } = "";
    public string ApplicationNo { get; init; } = "";
    public string AdmissionDate { get; init; } = "";
    public string AdmissionStatus { get; init; } = "";
    public bool Blocked { get; init; }
    public string Initials => string.Concat(new[] { FirstName, LastName }.Where(x => !string.IsNullOrWhiteSpace(x)).Select(x => x[0])).ToUpperInvariant();

    public static StudentInfo From(JsonElement item) => new()
    {
        No = item.Text("no") ?? "",
        FirstName = item.Text("firstName") ?? "",
        MiddleName = item.Text("middleName") ?? "",
        LastName = item.Text("lastName") ?? "",
        Email = item.Text("email") ?? "",
        PhoneNo = item.Text("phoneNo") ?? "",
        Gender = item.Text("gender") ?? "",
        NationalIdNo = item.Text("nationalIdNo") ?? "",
        ProgrammeCode = item.Text("programmeCode") ?? "",
        AcademicYearCode = item.Text("academicYearCode") ?? "",
        ApplicationNo = item.Text("applicationNo") ?? "",
        AdmissionDate = item.Text("admissionDate") ?? "",
        AdmissionStatus = item.Text("admissionStatus") ?? "",
        Blocked = item.Flag("blocked") ?? false,
    };
}

public sealed class ProgrammeInfo
{
    public string Code { get; init; } = "";
    public string Name { get; init; } = "";
    public string QualificationLevel { get; init; } = "";
    public bool Blocked { get; init; }

    public static ProgrammeInfo From(JsonElement item) => new()
    {
        Code = item.Text("code") ?? "",
        Name = item.Text("name") ?? "",
        QualificationLevel = item.Text("qualificationLevel") ?? "",
        Blocked = item.Flag("blocked") ?? false,
    };
}

public sealed class AcademicYearInfo
{
    public string Code { get; init; } = "";
    public string Description { get; init; } = "";
    public string StartDate { get; init; } = "";
    public string EndDate { get; init; } = "";

    public static AcademicYearInfo From(JsonElement item) => new()
    {
        Code = item.Text("code") ?? "",
        Description = item.Text("description") ?? "",
        StartDate = item.Text("startDate") ?? "",
        EndDate = item.Text("endDate") ?? "",
    };
}

public sealed class SemesterInfo
{
    public string Code { get; init; } = "";
    public string Description { get; init; } = "";
    public string AcademicYearCode { get; init; } = "";
    public string StartDate { get; init; } = "";
    public string EndDate { get; init; } = "";

    public static SemesterInfo From(JsonElement item) => new()
    {
        Code = item.Text("code") ?? "",
        Description = item.Text("description") ?? "",
        AcademicYearCode = item.Text("academicYearCode") ?? "",
        StartDate = item.Text("startDate") ?? "",
        EndDate = item.Text("endDate") ?? "",
    };
}

public sealed class UnitInfo
{
    public string Code { get; init; } = "";
    public string Name { get; init; } = "";
    public decimal? CreditHours { get; init; }
    public bool Blocked { get; init; }

    public static UnitInfo From(JsonElement item) => new()
    {
        Code = item.Text("code") ?? "",
        Name = item.Text("name") ?? "",
        CreditHours = item.Number("creditHours"),
        Blocked = item.Flag("blocked") ?? false,
    };
}

public sealed class RegistrationInfo
{
    public string No { get; init; } = "";
    public string StudentNo { get; init; } = "";
    public string ProgrammeCode { get; init; } = "";
    public string SemesterCode { get; init; } = "";
    public string RegistrationDate { get; init; } = "";
    public string Status { get; init; } = "";
    public List<UnitRegistrationInfo> Units { get; init; } = new();

    public static RegistrationInfo From(JsonElement item) => new()
    {
        No = item.Text("registrationNo") ?? "",
        StudentNo = item.Text("studentNo") ?? "",
        ProgrammeCode = item.Text("programmeCode") ?? "",
        SemesterCode = item.Text("semesterCode") ?? "",
        RegistrationDate = item.Text("registrationDate") ?? "",
        Status = item.Text("status") ?? "",
    };
}

public sealed class UnitRegistrationInfo
{
    public string RegistrationNo { get; init; } = "";
    public int LineNo { get; init; }
    public string UnitCode { get; init; } = "";
    public int Stage { get; init; }
    public bool Mandatory { get; init; }
    public string Status { get; init; } = "";

    public static UnitRegistrationInfo From(JsonElement item) => new()
    {
        RegistrationNo = item.Text("registrationNo") ?? "",
        LineNo = int.TryParse(item.Text("lineNo"), out var line) ? line : 0,
        UnitCode = item.Text("unitCode") ?? "",
        Stage = int.TryParse(item.Text("stage"), out var stage) ? stage : 0,
        Mandatory = item.Flag("mandatory") ?? false,
        Status = item.Text("status") ?? "",
    };
}

public sealed class ChargeInfo
{
    public string Code { get; init; } = "";
    public string Description { get; init; } = "";
    public decimal? Amount { get; init; }
    public string ProgrammeCode { get; init; } = "";
    public string SemesterCode { get; init; } = "";
    public bool Mandatory { get; init; }

    public static ChargeInfo From(JsonElement item) => new()
    {
        Code = item.Text("chargeCode") ?? "",
        Description = item.Text("description") ?? "",
        Amount = item.Number("amount"),
        ProgrammeCode = item.Text("programmeCode") ?? "",
        SemesterCode = item.Text("semesterCode") ?? "",
        Mandatory = item.Flag("mandatory") ?? false,
    };
}

public sealed class InvoiceLinkInfo
{
    public string StudentNo { get; init; } = "";
    public string ChargeCode { get; init; } = "";
    public string SemesterCode { get; init; } = "";
    public string InvoiceNo { get; init; } = "";
    public decimal? Amount { get; init; }
    public string InvoiceDate { get; init; } = "";
    public bool Credited { get; init; }

    public static InvoiceLinkInfo From(JsonElement item) => new()
    {
        StudentNo = item.Text("studentNo") ?? "",
        ChargeCode = item.Text("chargeCode") ?? "",
        SemesterCode = item.Text("semesterCode") ?? "",
        InvoiceNo = item.Text("invoiceNo") ?? "",
        Amount = item.Number("amount"),
        InvoiceDate = item.Text("invoiceDate") ?? "",
        Credited = item.Flag("credited") ?? false,
    };
}

public static class Display
{
    public static string Date(string? value)
    {
        if (string.IsNullOrWhiteSpace(value)) return "—";
        if (DateTime.TryParse(value, CultureInfo.InvariantCulture, DateTimeStyles.None, out var date))
            return date.Year <= 1 ? "—" : date.ToString("dd MMM yyyy", CultureInfo.InvariantCulture);
        return value;
    }

    public static string Money(decimal? value)
        => value is null ? "—" : "KES " + value.Value.ToString("N2", CultureInfo.InvariantCulture);

    public static string StatusTone(string? status) => (status ?? "").ToLowerInvariant() switch
    {
        "approved" or "registered" or "active" or "admitted" or "letter signed" => "green",
        "rejected" or "cancelled" or "blocked" => "red",
        "draft" or "open" => "neutral",
        _ => "amber"
    };
}
