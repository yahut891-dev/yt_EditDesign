// DOMが完全に読み込まれてからスクリプトを実行
document.addEventListener('DOMContentLoaded', () => {

    // --- モバイルメニューの開閉 ---
    const mobileMenuButton = document.getElementById('mobile-menu-button');
    const mobileMenu = document.getElementById('mobile-menu');
    
    if (mobileMenuButton && mobileMenu) {
        mobileMenuButton.addEventListener('click', () => {
            mobileMenu.classList.toggle('hidden');
        });
    }

    // --- スクロールに応じたフェードインアニメーション ---
    const faders = document.querySelectorAll('.fade-in');
    const appearOptions = {
        threshold: 0.2, // 20%表示されたら
        rootMargin: "0px 0px -50px 0px" // 少し早めに発火させる
    };

    const appearOnScroll = new IntersectionObserver(function(entries, observer) {
        entries.forEach(entry => {
            if (!entry.isIntersecting) {
                return;
            }
            entry.target.classList.add('visible');
            observer.unobserve(entry.target);
        });
    }, appearOptions);

    faders.forEach(fader => {
        appearOnScroll.observe(fader);
    });

    // --- ヒーローセクションの背景画像切り替え ---
    const heroSection = document.querySelector('.hero-bg');
    const heroImages = [
        'images/hero-1.jpg',
        'images/hero-2.jpg',
        'images/hero-3.jpg'
    ];
    let currentImageIndex = 0;

    if (heroSection) {
        // 初期画像をセット
        heroSection.style.backgroundImage = `url('${heroImages[0]}')`;

        setInterval(() => {
            currentImageIndex = (currentImageIndex + 1) % heroImages.length;
            
            // フェードアウト
            heroSection.style.opacity = '0';

            // フェードアウト後に画像を切り替えてフェードイン
            setTimeout(() => {
                heroSection.style.backgroundImage = `url('${heroImages[currentImageIndex]}')`;
                heroSection.style.opacity = '1';
            }, 500); // CSSのtransition時間と合わせる

        }, 10000); // 10秒ごとに切り替え
    }
});
