using Microsoft.AspNetCore.Authentication.Cookies;
using StudentPortal.Services;

var builder = WebApplication.CreateBuilder(args);

builder.Services.Configure<BusinessCentralOptions>(builder.Configuration.GetSection("BusinessCentral"));
builder.Services.AddHttpClient<BusinessCentralClient>()
    .ConfigurePrimaryHttpMessageHandler(() =>
    {
        var options = builder.Configuration.GetSection("BusinessCentral").Get<BusinessCentralOptions>() ?? new();
        var handler = new HttpClientHandler { PreAuthenticate = true };

        if (string.Equals(options.AuthMode, "basic", StringComparison.OrdinalIgnoreCase))
        {
            handler.Credentials = new System.Net.NetworkCredential(
                options.Username,
                string.IsNullOrWhiteSpace(options.AccessKey) ? options.Password : options.AccessKey);
        }
        else
        {
            handler.UseDefaultCredentials = true;
            handler.Credentials = System.Net.CredentialCache.DefaultCredentials;
        }

        return handler;
    });

builder.Services.AddScoped<PortalAccountService>();
builder.Services.AddScoped<StudentPortalService>();
builder.Services.AddSingleton<PasswordHasher>();
builder.Services.AddControllersWithViews();

builder.Services.AddAuthentication(CookieAuthenticationDefaults.AuthenticationScheme)
    .AddCookie(options =>
    {
        options.LoginPath = "/Account/Login";
        options.AccessDeniedPath = "/Account/Denied";
        options.Cookie.Name = "chuka.student.portal";
        options.ExpireTimeSpan = TimeSpan.FromHours(8);
        options.SlidingExpiration = true;
    });
builder.Services.AddAuthorization();

var app = builder.Build();

if (!app.Environment.IsDevelopment())
{
    app.UseExceptionHandler("/Home/Error");
}

app.UseStaticFiles();
app.UseRouting();
app.UseAuthentication();
app.UseAuthorization();

app.MapControllerRoute(
    name: "default",
    pattern: "{controller=Home}/{action=Index}/{id?}");

app.Run();
