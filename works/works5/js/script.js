document.addEventListener('DOMContentLoaded', () => {
    const header = document.getElementById('kz-header');

    window.addEventListener('scroll', () => {
        if (window.scrollY > 40) {
            header.classList.add('is-scrolled');
        } else {
            header.classList.remove('is-scrolled');
        }
    });

    // ナビクリックでスムーズスクロール後にフォーカスを移す（アクセシビリティ簡易対応）
    document.querySelectorAll('.kz-nav a[href^="#"]').forEach((link) => {
        link.addEventListener('click', (e) => {
            const targetId = link.getAttribute('href');
            const target = document.querySelector(targetId);
            if (target) {
                e.preventDefault();
                target.scrollIntoView({ behavior: 'smooth' });
            }
        });
    });
});
