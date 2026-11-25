(function () {
    var sidebar = document.getElementById('sidebar');
    var menuButton = document.getElementById('menu-button');
    var mobileClose = document.getElementById('mobile-close');
    if (menuButton && sidebar) menuButton.addEventListener('click', function () { sidebar.classList.add('sidebar-open'); });
    if (mobileClose && sidebar) mobileClose.addEventListener('click', function () { sidebar.classList.remove('sidebar-open'); });

    var userButton = document.getElementById('user-menu-button');
    var userMenu = document.getElementById('user-menu');
    var backdrop = document.getElementById('user-menu-backdrop');
    function closeMenu() {
        if (!userMenu) return;
        userMenu.hidden = true;
        if (backdrop) backdrop.hidden = true;
        if (userButton) userButton.setAttribute('aria-expanded', 'false');
    }
    if (userButton && userMenu) {
        userButton.addEventListener('click', function () {
            var open = userMenu.hidden;
            userMenu.hidden = !open;
            if (backdrop) backdrop.hidden = !open;
            userButton.setAttribute('aria-expanded', String(open));
        });
    }
    if (backdrop) backdrop.addEventListener('click', closeMenu);

    document.querySelectorAll('[data-toggle]').forEach(function (button) {
        button.addEventListener('click', function () {
            var target = document.getElementById(button.getAttribute('data-toggle'));
            if (target) target.hidden = !target.hidden;
        });
    });
})();
