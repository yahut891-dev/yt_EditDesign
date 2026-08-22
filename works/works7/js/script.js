$(function () {

    // ===== ピン留めギャラリー：スクロール位置に応じてクロスフェード =====
    var $pin = $('#pb-pin');
    var $slides = $pin.find('.pb-pin-slide');
    var slideCount = $slides.length;
    var currentIndex = 0;
    var ticking = false;

    function updatePinGallery() {
        var pinTop = $pin.offset().top;
        var pinHeight = $pin.outerHeight();
        var scrollY = $(window).scrollTop();
        var viewportH = $(window).height();

        var progress = (scrollY - pinTop) / (pinHeight - viewportH);
        progress = Math.max(0, Math.min(1, progress));

        var index = Math.floor(progress * slideCount);
        if (index >= slideCount) index = slideCount - 1;

        if (index !== currentIndex) {
            $slides.eq(currentIndex).removeClass('is-active');
            $slides.eq(index).addClass('is-active');
            currentIndex = index;
        }
        ticking = false;
    }

    $(window).on('scroll', function () {
        if (!ticking) {
            window.requestAnimationFrame(updatePinGallery);
            ticking = true;
        }
    });

    // ===== ヘッダー：スクロールで背景を強調 =====
    var $header = $('#pb-header');
    $(window).on('scroll', function () {
        $header.toggleClass('is-scrolled', $(window).scrollTop() > 40);
    });

    // ===== カートに追加ボタンの簡易フィードバック =====
    $('.pb-cart-btn').on('click', function () {
        var $btn = $(this);
        if ($btn.hasClass('is-added')) return;
        var originalText = $btn.text();
        $btn.addClass('is-added').text('追加しました');
        setTimeout(function () {
            $btn.removeClass('is-added').text(originalText);
        }, 1600);
    });

    // ===== ナビリンクのスムーススクロール =====
    $('.pb-nav a, .pb-logo').on('click', function (e) {
        var href = $(this).attr('href');
        if (href && href.charAt(0) === '#') {
            var $target = $(href);
            if ($target.length) {
                e.preventDefault();
                $('html, body').animate({ scrollTop: $target.offset().top }, 700);
            }
        }
    });

});
