using System.Security.Cryptography;
using System.Text;
using Org.BouncyCastle.Crypto.Generators;

namespace UniversityPortal.Services;

/// <summary>
/// Verifies and creates the `scrypt$N$r$p$salt$key` hashes already stored in
/// Business Central (table 50176). BC only stores the opaque string; the KDF runs here.
/// </summary>
public sealed class PasswordHasher
{
    public string Hash(string password)
    {
        var salt = RandomNumberGenerator.GetBytes(16);
        var key = SCrypt.Generate(Encoding.UTF8.GetBytes(password), salt, 16384, 8, 1, 64);
        return $"scrypt$16384$8$1${Convert.ToBase64String(salt)}${Convert.ToBase64String(key)}";
    }

    public bool Verify(string password, string storedHash)
    {
        try
        {
            var parts = storedHash.Split('$');
            if (parts.Length != 6 || parts[0] != "scrypt") return false;

            var n = int.Parse(parts[1]);
            var r = int.Parse(parts[2]);
            var p = int.Parse(parts[3]);
            var salt = Convert.FromBase64String(parts[4]);
            var expected = Convert.FromBase64String(parts[5]);
            if (expected.Length == 0) return false;

            var actual = SCrypt.Generate(Encoding.UTF8.GetBytes(password), salt, n, r, p, expected.Length);
            return CryptographicOperations.FixedTimeEquals(actual, expected);
        }
        catch (Exception)
        {
            return false;
        }
    }

    public static bool IsHash(string? value)
        => !string.IsNullOrWhiteSpace(value) && value.StartsWith("scrypt$", StringComparison.Ordinal) && value.Length >= 100;
}
