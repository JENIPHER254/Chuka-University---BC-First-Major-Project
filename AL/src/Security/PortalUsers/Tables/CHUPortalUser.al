/// <summary>
/// Module 12. Portal account for the university web application.
///
/// This table is NOT a replacement for the standard Business Central "User" table
/// and must never be written into it: these rows are accounts for the separate
/// Node.js portal, and Business Central's own users, Entra/Windows authentication
/// and permission sets are untouched by design.
///
/// Field notes:
///  - "Id" is a generated GUID: a stable identifier that survives an email change
///    and is what the API puts in the token's `sub` claim.
///  - "Email" is the login identifier and the page/API key, so it is unique.
///  - "Password Hash" holds the Node-generated scrypt string
///    (`scrypt$N$r$p$salt$key`). AL never hashes or verifies it — BC 26.18's
///    Cryptography Management offers only SHA-family hashes and keyed hashes, not
///    scrypt/PBKDF2 — so this field is opaque credential material. It is excluded
///    from the API page and is only readable through codeunit 50193's
///    privileged procedure.
///  - "Token Version" is the revocation counter carried in every JWT. Logging out,
///    disabling the account, changing its role or its password raises it, which
///    ends every token already issued for the account.
///  - "Customer No." links a student portal account to the standard Customer that
///    represents that student. Creating an account never creates a customer.
/// </summary>
table 50176 "CHU Portal User"
{
    Caption = 'Portal User';
    DataClassification = CustomerContent;
    LookupPageId = "CHU Portal Users";
    DrillDownPageId = "CHU Portal Users";

    fields
    {
        field(1; Id; Guid)
        {
            Caption = 'Id';
            DataClassification = SystemMetadata;
        }
        field(10; Email; Text[80])
        {
            Caption = 'Email';
            DataClassification = EndUserIdentifiableInformation;
        }
        field(11; Name; Text[100])
        {
            Caption = 'Name';
            DataClassification = EndUserIdentifiableInformation;
        }
        field(12; Role; Enum "CHU Portal Role")
        {
            Caption = 'Role';
            DataClassification = EndUserIdentifiableInformation;
        }
        field(13; Department; Text[100])
        {
            Caption = 'Department';
            DataClassification = EndUserIdentifiableInformation;
        }
        field(14; Faculty; Text[100])
        {
            Caption = 'Faculty';
            DataClassification = EndUserIdentifiableInformation;
        }
        field(15; "Phone No."; Text[30])
        {
            Caption = 'Phone No.';
            DataClassification = EndUserIdentifiableInformation;
        }
        field(16; Active; Boolean)
        {
            Caption = 'Active';
            InitValue = true;
        }
        field(17; "Customer No."; Code[20])
        {
            Caption = 'Customer No.';
            TableRelation = Customer;
            DataClassification = EndUserIdentifiableInformation;

            trigger OnValidate()
            begin
                // A portal account is never allowed to reference a missing customer:
                // that would be the one place a student account could point at nothing.
                ValidateIfCustomerExists("Customer No.");
            end;
        }
        field(20; "Password Hash"; Text[2048])
        {
            Caption = 'Password Hash';
            DataClassification = SystemMetadata;
        }
        field(21; "Password Changed At"; DateTime)
        {
            Caption = 'Password Changed At';
            DataClassification = SystemMetadata;
        }
        field(22; "Token Version"; Integer)
        {
            Caption = 'Token Version';
        }
        field(23; "Last Login At"; DateTime)
        {
            Caption = 'Last Login At';
            DataClassification = EndUserIdentifiableInformation;
        }
        field(24; "Created At"; DateTime)
        {
            Caption = 'Created At';
            DataClassification = SystemMetadata;
        }
    }

    keys
    {
        key(PK; Id)
        {
            Clustered = true;
        }
        key(EmailKey; Email)
        {
        }
    }

    trigger OnInsert()
    begin
        if IsNullGuid(Id) then
            Id := CreateGuid();
        if Email <> '' then
            Email := LowerCase(Email);
        if "Customer No." <> '' then
            ValidateIfCustomerExists("Customer No.");
        if "Created At" = 0DT then
            "Created At" := CurrentDateTime();
    end;

    trigger OnModify()
    begin
        if Email <> '' then
            Email := LowerCase(Email);
    end;

    local procedure ValidateIfCustomerExists(CustomerNo: Code[20])
    var
        Customer: Record Customer;
    begin
        if CustomerNo = '' then
            exit;
        if not Customer.Get(CustomerNo) then
            Error('Customer %1 does not exist. Create the customer record first; a portal account never creates one.', CustomerNo);
    end;
}
