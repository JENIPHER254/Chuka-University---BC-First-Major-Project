/// <summary>
/// Module 12. Portal account operations for the Node.js API.
///
/// This codeunit is the only write path to table 50176. It is published as its own
/// web service (NOT on codeunit 50193 — that surface is business operations), and
/// its permission is granted solely through permission set 50162 "CHU Portal API",
/// which is assigned to the integration's service account. No portal role
/// permission set includes it, so a portal account can never reach it, and it has
/// nothing to do with the standard Business Central "User" table.
///
/// Password handling: AL never hashes or verifies a password. BC 26.18 exposes
/// SHA-family hashes and keyed hashes through "Cryptography Management", but no
/// scrypt/PBKDF2, so the Node API does the KDF and this codeunit stores the
/// resulting opaque string. `GetPasswordHash` is the single read of that material;
/// the API page does not include the field.
/// </summary>
codeunit 50161 "CHU Portal User Management"
{
    Access = Public;

    /// <summary>
    /// Creates a portal account from a complete JSON payload and returns its GUID.
    /// No password is accepted here: a new account cannot authenticate until a
    /// credential is set through SetPasswordCredential (bootstrap script, password
    /// change or password reset), so an account can never be born with a known
    /// default password.
    /// </summary>
    [ServiceEnabled]
    procedure CreatePortalUser(PayloadJson: Text): Text
    var
        PortalUser: Record "CHU Portal User";
        Payload: JsonObject;
        Email: Text;
    begin
        if PayloadJson.Trim() = '' then
            Error('The portal user payload is empty.');
        if not Payload.ReadFrom(PayloadJson) then
            Error('The portal user payload is not a valid JSON object.');

        Email := NormalizeEmail(RequireText(Payload, 'email'));

        PortalUser.SetRange(Email, Email);
        if not PortalUser.IsEmpty() then
            Error('A portal account for %1 already exists.', Email);

        PortalUser.Init();
        PortalUser.Email := Email;
        PortalUser.Name := CopyStr(RequireText(Payload, 'name'), 1, 100);
        PortalUser.Role := ResolveRole(RequireText(Payload, 'role'));
        PortalUser.Department := CopyStr(OptionalText(Payload, 'department'), 1, 100);
        PortalUser.Faculty := CopyStr(OptionalText(Payload, 'faculty'), 1, 100);
        PortalUser."Phone No." := CopyStr(OptionalText(Payload, 'phoneNo'), 1, 30);
        PortalUser."Customer No." := CopyStr(OptionalText(Payload, 'customerNo'), 1, 20);
        PortalUser.Active := OptionalBoolean(Payload, 'active', true);

        // Empty until a credential is set. Stated explicitly so the intent survives
        // a future "default password" shortcut.
        PortalUser."Password Hash" := '';
        PortalUser.Insert(true);

        exit(Format(PortalUser.Id));
    end;

    /// <summary>
    /// Applies a complete profile payload to an existing account, identified by its
    /// current email. The API reads the record, merges the caller's fields and sends
    /// the whole payload, so an omitted field here means "clear it", not "leave it".
    ///
    /// A role or status change raises the token version: a demoted or disabled user
    /// must not keep acting on a token that still carries the old authority.
    /// </summary>
    [ServiceEnabled]
    procedure UpdatePortalUser(CurrentEmail: Text; PayloadJson: Text)
    var
        PortalUser: Record "CHU Portal User";
        Payload: JsonObject;
        PreviousRole: Enum "CHU Portal Role";
        WasActive: Boolean;
    begin
        if PayloadJson.Trim() = '' then
            Error('The portal user payload is empty.');
        if not Payload.ReadFrom(PayloadJson) then
            Error('The portal user payload is not a valid JSON object.');
        if not GetByEmail(NormalizeEmail(CurrentEmail), PortalUser) then
            Error('No portal account exists for %1.', CurrentEmail);

        PreviousRole := PortalUser.Role;
        WasActive := PortalUser.Active;

        PortalUser.Email := UniqueEmail(RequireText(Payload, 'email'), PortalUser.Id);
        PortalUser.Name := CopyStr(RequireText(Payload, 'name'), 1, 100);
        PortalUser.Role := ResolveRole(RequireText(Payload, 'role'));
        PortalUser.Department := CopyStr(OptionalText(Payload, 'department'), 1, 100);
        PortalUser.Faculty := CopyStr(OptionalText(Payload, 'faculty'), 1, 100);
        PortalUser."Phone No." := CopyStr(OptionalText(Payload, 'phoneNo'), 1, 30);
        PortalUser."Customer No." := CopyStr(OptionalText(Payload, 'customerNo'), 1, 20);
        PortalUser.Active := OptionalBoolean(Payload, 'active', PortalUser.Active);

        if (PortalUser.Role <> PreviousRole) or (PortalUser.Active <> WasActive) then
            PortalUser."Token Version" := PortalUser."Token Version" + 1;

        PortalUser.Modify(true);
    end;

    /// <summary>
    /// Stores a new credential. The hash must be the Node-generated scrypt string;
    /// anything else is refused so a plaintext password can never be parked in this
    /// field. Setting a credential ends every existing session.
    /// </summary>
    [ServiceEnabled]
    procedure SetPasswordCredential(Email: Text; PasswordHash: Text)
    var
        PortalUser: Record "CHU Portal User";
    begin
        if not IsScryptHash(PasswordHash) then
            Error('The password credential is not a scrypt hash and was not stored.');

        if not GetByEmail(NormalizeEmail(Email), PortalUser) then
            Error('No portal account exists for %1.', Email);

        PortalUser."Password Hash" := PasswordHash;
        PortalUser."Password Changed At" := CurrentDateTime();
        PortalUser."Token Version" := PortalUser."Token Version" + 1;
        PortalUser.Modify(true);
    end;

    /// <summary>
    /// Ends every token already issued for the account (logout). Returns the new
    /// version, or -1 when there is no such account.
    /// </summary>
    [ServiceEnabled]
    procedure BumpTokenVersion(Email: Text): Integer
    var
        PortalUser: Record "CHU Portal User";
    begin
        if not GetByEmail(NormalizeEmail(Email), PortalUser) then
            exit(-1);

        PortalUser."Token Version" := PortalUser."Token Version" + 1;
        PortalUser.Modify(true);
        exit(PortalUser."Token Version");
    end;

    /// <summary>
    /// The stored scrypt hash, or '' when the account does not exist. This is the
    /// only procedure that returns credential material; it exists so the API can
    /// verify a password, and it is reachable only with permission set 50162.
    /// </summary>
    [ServiceEnabled]
    procedure GetPasswordHash(Email: Text): Text
    var
        PortalUser: Record "CHU Portal User";
    begin
        if not GetByEmail(NormalizeEmail(Email), PortalUser) then
            exit('');
        exit(PortalUser."Password Hash");
    end;

    /// <summary>
    /// Records a successful sign-in. Failure here must never block a login that has
    /// already been verified, so the API treats this as best-effort.
    /// </summary>
    [ServiceEnabled]
    procedure TouchLastLogin(Email: Text)
    var
        PortalUser: Record "CHU Portal User";
    begin
        if not GetByEmail(NormalizeEmail(Email), PortalUser) then
            exit;
        PortalUser."Last Login At" := CurrentDateTime();
        PortalUser.Modify(true);
    end;

    local procedure GetByEmail(Email: Text; var PortalUser: Record "CHU Portal User"): Boolean
    begin
        if Email = '' then
            exit(false);
        PortalUser.Reset();
        PortalUser.SetRange(Email, Email);
        exit(PortalUser.FindFirst());
    end;

    /// <summary>
    /// Normalises and validates the login identifier. Lowercasing here means the
    /// unique key and the API's lookups agree regardless of how BC or a page user
    /// typed it.
    /// </summary>
    local procedure NormalizeEmail(Email: Text): Text
    var
        Value: Text;
    begin
        Value := CopyStr(LowerCase(Email.Trim()), 1, 80);
        if StrPos(Value, '@') < 2 then
            Error('%1 is not a valid email address.', Email);
        exit(Value);
    end;

    /// <summary>Rejects a duplicate email while allowing an account to keep its own.</summary>
    local procedure UniqueEmail(Email: Text; CurrentId: Guid): Text
    var
        PortalUser: Record "CHU Portal User";
        Value: Text;
    begin
        Value := NormalizeEmail(Email);
        PortalUser.SetRange(Email, Value);
        if PortalUser.FindSet() then
            if PortalUser.Id <> CurrentId then
                Error('A portal account for %1 already exists.', Value);
        exit(Value);
    end;

    /// <summary>
    /// Maps the API's role code onto the enum. Unknown values are refused rather
    /// than silently defaulted, because a wrong default here is a wrong role.
    /// </summary>
    local procedure ResolveRole(RoleText: Text): Enum "CHU Portal Role"
    var
        Role: Enum "CHU Portal Role";
    begin
        case UpperCase(RoleText.Trim()) of
            'ADMIN':
                exit(Role::ADMIN);
            'ADMISSIONS_OFFICER':
                exit(Role::ADMISSIONS_OFFICER);
            'HOD':
                exit(Role::HOD);
            'DEAN':
                exit(Role::DEAN);
            'REGISTRAR':
                exit(Role::REGISTRAR);
            'FINANCE':
                exit(Role::FINANCE);
            'STUDENT':
                exit(Role::STUDENT);
            'LECTURER':
                exit(Role::LECTURER);
            'VICE_CHANCELLOR':
                exit(Role::VICE_CHANCELLOR);
            else
                Error('%1 is not a portal role.', RoleText);
        end;
    end;

    /// <summary>
    /// Shape check for the scrypt string produced by the API:
    /// `scrypt$N$r$p$saltBase64$keyBase64`. This is not a security check — the KDF
    /// parameters are validated by the verifier — it stops a plaintext password or a
    /// half-written value from being stored.
    /// </summary>
    local procedure IsScryptHash(PasswordHash: Text): Boolean
    begin
        if StrLen(PasswordHash) < 100 then
            exit(false);
        exit(CopyStr(PasswordHash, 1, 7) = 'scrypt$');
    end;

    local procedure RequireText(Payload: JsonObject; FieldName: Text): Text
    var
        Value: Text;
    begin
        Value := OptionalText(Payload, FieldName);
        if Value = '' then
            Error('Field %1 is required.', FieldName);
        exit(Value);
    end;

    local procedure OptionalText(Payload: JsonObject; FieldName: Text): Text
    var
        Token: JsonToken;
        Value: JsonValue;
        TextValue: Text;
    begin
        if not Payload.Get(FieldName, Token) then
            exit('');
        if not Token.IsValue() then
            exit('');
        Value := Token.AsValue();
        if not TryGetText(Value, TextValue) then
            exit('');
        exit(TextValue.Trim());
    end;

    [TryFunction]
    local procedure TryGetText(Value: JsonValue; var TextValue: Text)
    begin
        TextValue := Value.AsText();
    end;

    local procedure OptionalBoolean(Payload: JsonObject; FieldName: Text; DefaultValue: Boolean): Boolean
    var
        Token: JsonToken;
        Value: JsonValue;
        BoolValue: Boolean;
    begin
        if not Payload.Get(FieldName, Token) then
            exit(DefaultValue);
        if not Token.IsValue() then
            exit(DefaultValue);
        Value := Token.AsValue();
        if not TryGetBoolean(Value, BoolValue) then
            exit(DefaultValue);
        exit(BoolValue);
    end;

    [TryFunction]
    local procedure TryGetBoolean(Value: JsonValue; var BoolValue: Boolean)
    begin
        BoolValue := Value.AsBoolean();
    end;
}
