/// <summary>
/// Module 12. Portal application roles.
///
/// These are the roles of the *web portal*, not Business Central permission sets.
/// The names are identical to the API's role constants so the account row, the
/// JWT claim and the route gates share one vocabulary. Nothing here grants any
/// Business Central permission: a portal account cannot sign in to BC.
///
/// LECTURER and VICE_CHANCELLOR exist because the existing User Management screen
/// offers them. Neither has a data surface in the API yet, so an account with
/// either role can sign in but is authorised for nothing beyond /auth/me.
/// </summary>
enum 50113 "CHU Portal Role"
{
    Extensible = true;

    value(0; ADMIN)
    {
        Caption = 'Administrator';
    }
    value(1; ADMISSIONS_OFFICER)
    {
        Caption = 'Admissions Officer';
    }
    value(2; HOD)
    {
        Caption = 'Head of Department';
    }
    value(3; DEAN)
    {
        Caption = 'Dean';
    }
    value(4; REGISTRAR)
    {
        Caption = 'Registrar';
    }
    value(5; FINANCE)
    {
        Caption = 'Finance Officer';
    }
    value(6; STUDENT)
    {
        Caption = 'Student';
    }
    value(7; LECTURER)
    {
        Caption = 'Lecturer';
    }
    value(8; VICE_CHANCELLOR)
    {
        Caption = 'Vice-Chancellor';
    }
}
