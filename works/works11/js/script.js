(function () {
    // ヘッダー: スクロールで影を付ける
    var header = document.querySelector('.ig-header');
    if (header) {
        window.addEventListener('scroll', function () {
            header.classList.toggle('is-scrolled', window.scrollY > 20);
        });
    }

    // モバイルメニューの開閉
    var menuBtn = document.getElementById('igMenuBtn');
    var mobileNav = document.getElementById('igMobileNav');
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
        '.ig-section-title',
        '.ig-concept-image',
        '.ig-concept-text',
        '.ig-point',
        '.ig-plan',
        '.ig-trainer',
        '.ig-voice',
        '.ig-faq-item'
    ];
    var revealEls = document.querySelectorAll(revealSelectors.join(','));
    revealEls.forEach(function (el) { el.classList.add('ig-reveal'); });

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
