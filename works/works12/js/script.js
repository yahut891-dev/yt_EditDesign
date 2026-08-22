(function () {
    // ヘッダー: スクロールで背景・文字色を切り替え
    var header = document.querySelector('.gs-header');
    if (header) {
        var updateHeader = function () {
            header.classList.toggle('is-scrolled', window.scrollY > 40);
        };
        window.addEventListener('scroll', updateHeader);
        updateHeader();
    }

    // モバイルメニューの開閉
    var menuBtn = document.getElementById('gsMenuBtn');
    var mobileNav = document.getElementById('gsMobileNav');
    if (menuBtn && mobileNav) {
        menuBtn.addEventListener('click', function () {
            mobileNav.classList.toggle('is-open');
        });
        mobileNav.querySelectorAll('a').forEach(function (link) {
            link.addEventListener('click', function () {
                mobileNav.classList.remove('is-open');
            });
        });
    }

    // スクロールで登場するアニメーション
    var revealSelectors = [
        '.gs-section-title',
        '.gs-concept-image',
        '.gs-concept-text',
        '.gs-menu-image',
        '.gs-menu-text',
        '.gs-gallery-grid img',
        '.gs-access-info',
        '.gs-access-map'
    ];
    var revealEls = document.querySelectorAll(revealSelectors.join(','));
    revealEls.forEach(function (el) { el.classList.add('gs-reveal'); });

    if ('IntersectionObserver' in window) {
        var observer = new IntersectionObserver(function (entries) {
            entries.forEach(function (entry) {
                if (entry.isIntersecting) {
                    entry.target.classList.add('is-visible');
                    observer.unobserve(entry.target);
                }
            });
        }, { threshold: 0.12 });
        revealEls.forEach(function (el) { observer.observe(el); });
    } else {
        revealEls.forEach(function (el) { el.classList.add('is-visible'); });
    }
})();
