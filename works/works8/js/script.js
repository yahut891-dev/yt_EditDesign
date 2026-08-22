(function () {

    var PAGES = ['/', '/about', '/blog/seo-tips', '/contact', '/pricing', '/blog/design-trends', '/works', '/blog/tool-review'];
    var REFERRERS = ['Google検索', 'Instagram', 'X (Twitter)', '直接アクセス', 'YouTube', 'はてなブックマーク', 'Facebook'];
    var REGIONS = ['東京', '大阪', '愛知', '福岡', '北海道', '神奈川', '海外'];
    var DEVICES = ['PC', 'PC', 'モバイル', 'モバイル', 'モバイル', 'タブレット'];

    var state = {
        paused: false,
        filter: 'all',
        targetDomain: 'example.com',
        activeUsers: 32,
        historyActive: [],
        historyRequests: [],
        pv: 0,
        uu: 0,
        bounce: 42,
        duration: 165, // 秒
        log: [],
        lastDelta: 0
    };

    var MAX_HISTORY = 60;
    var MAX_LOG = 300;
    var MAX_VISIBLE_LOG = 50;
    var STORAGE_KEY = 'pulse_target_domain';

    // ===== 対象URLの文字列から、疑似的な初期値をドメインごとに再現できるようにするハッシュ =====
    function hashString(str) {
        var hash = 0;
        for (var i = 0; i < str.length; i++) {
            hash = (hash * 31 + str.charCodeAt(i)) >>> 0;
        }
        return hash;
    }

    function parseTargetInput(raw) {
        var value = (raw || '').trim();
        if (!value) return null;
        if (!/^https?:\/\//i.test(value)) value = 'https://' + value;
        try {
            var u = new URL(value);
            if (!u.hostname) return null;
            return u.hostname.replace(/^www\./, '');
        } catch (e) {
            return null;
        }
    }

    function pick(arr) { return arr[Math.floor(Math.random() * arr.length)]; }

    function randomStep(min, max) {
        return Math.floor(Math.random() * (max - min + 1)) + min;
    }

    function formatTime(date) {
        var h = String(date.getHours()).padStart(2, '0');
        var m = String(date.getMinutes()).padStart(2, '0');
        var s = String(date.getSeconds()).padStart(2, '0');
        return h + ':' + m + ':' + s;
    }

    function formatDuration(sec) {
        var m = Math.floor(sec / 60);
        var s = Math.floor(sec % 60);
        return m + ':' + String(s).padStart(2, '0');
    }

    function deviceClass(device) {
        if (device === 'PC') return 'is-pc';
        if (device === 'モバイル') return 'is-mobile';
        return 'is-tablet';
    }

    // ===== DOM要素 =====
    var el = {
        activeCount: document.getElementById('activeCount'),
        activeDelta: document.getElementById('activeDelta'),
        sparkActive: document.getElementById('sparkActive'),
        sparkRequests: document.getElementById('sparkRequests'),
        statPv: document.getElementById('statPv'),
        statUu: document.getElementById('statUu'),
        statBounce: document.getElementById('statBounce'),
        statDuration: document.getElementById('statDuration'),
        logList: document.getElementById('logList'),
        pauseBtn: document.getElementById('pauseBtn'),
        filterGroup: document.getElementById('filterGroup'),
        statusDot: document.getElementById('statusDot'),
        statusLabel: document.getElementById('statusLabel'),
        clock: document.getElementById('clock'),
        targetValue: document.getElementById('targetValue'),
        targetForm: document.getElementById('targetForm'),
        targetInput: document.getElementById('targetInput'),
        targetError: document.getElementById('targetError')
    };

    // ===== スパークライン描画（自作SVG、Chart.js不使用） =====
    function drawSpark(svgEl, data, color) {
        if (data.length < 2) { svgEl.innerHTML = ''; return; }
        var w = 300, h = 80;
        var max = Math.max.apply(null, data);
        var min = Math.min.apply(null, data);
        var range = (max - min) || 1;
        var stepX = w / (MAX_HISTORY - 1);
        var startX = w - (data.length - 1) * stepX;

        var points = data.map(function (v, i) {
            var x = startX + i * stepX;
            var y = h - ((v - min) / range) * (h - 10) - 5;
            return x.toFixed(1) + ',' + y.toFixed(1);
        });

        var lastPoint = points[points.length - 1].split(',');

        svgEl.innerHTML =
            '<polyline points="' + points.join(' ') + '" fill="none" stroke="' + color + '" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" />' +
            '<circle cx="' + lastPoint[0] + '" cy="' + lastPoint[1] + '" r="3.5" fill="' + color + '" />';
    }

    // ===== ログ描画 =====
    function renderLog() {
        var filtered = state.log.filter(function (entry) {
            return state.filter === 'all' || entry.device === state.filter;
        }).slice(-MAX_VISIBLE_LOG);

        el.logList.innerHTML = filtered.map(function (entry) {
            return '<div class="ps-log-entry">' +
                '<span class="ps-log-time">' + entry.time + '</span>' +
                '<span class="ps-log-device ' + deviceClass(entry.device) + '">' + entry.device + '</span>' +
                '<span class="ps-log-region">' + entry.region + '</span>' +
                '<span class="ps-log-page">' + entry.page + ' <span class="ps-log-referrer">via ' + entry.referrer + '</span></span>' +
                '</div>';
        }).join('');
    }

    // ===== 1ティック分の状態更新 =====
    function tick() {
        var now = new Date();
        el.clock.textContent = formatTime(now);

        if (state.paused) return;

        // このティックで発生するイベント数（平均1.3件/秒程度）
        var eventCount = pick([0, 1, 1, 1, 2, 2, 3]);
        for (var i = 0; i < eventCount; i++) {
            var device = pick(DEVICES);
            var path = pick(PAGES);
            var entry = {
                time: formatTime(now),
                device: device,
                page: path === '/' ? state.targetDomain : state.targetDomain + path,
                referrer: pick(REFERRERS),
                region: pick(REGIONS)
            };
            state.log.push(entry);
            state.pv++;
            if (Math.random() < 0.28) state.uu++;
        }
        if (state.log.length > MAX_LOG) {
            state.log.splice(0, state.log.length - MAX_LOG);
        }

        // アクティブユーザー数（ランダムウォーク）
        var delta = randomStep(-2, 2);
        state.activeUsers = Math.max(12, Math.min(70, state.activeUsers + delta));
        state.lastDelta = delta;

        // 直帰率・平均滞在時間（ランダムウォーク）
        state.bounce = Math.max(25, Math.min(65, state.bounce + (Math.random() * 1.6 - 0.8)));
        state.duration = Math.max(60, Math.min(390, state.duration + randomStep(-6, 6)));

        // 履歴更新
        state.historyActive.push(state.activeUsers);
        if (state.historyActive.length > MAX_HISTORY) state.historyActive.shift();

        state.historyRequests.push(eventCount);
        if (state.historyRequests.length > MAX_HISTORY) state.historyRequests.shift();

        render();
    }

    function render() {
        el.activeCount.textContent = state.activeUsers;
        el.activeDelta.textContent = (state.lastDelta > 0 ? '+' : '') + state.lastDelta;
        el.statPv.textContent = state.pv.toLocaleString();
        el.statUu.textContent = state.uu.toLocaleString();
        el.statBounce.textContent = state.bounce.toFixed(1) + '%';
        el.statDuration.textContent = formatDuration(state.duration);

        drawSpark(el.sparkActive, state.historyActive, '#35e0a1');
        drawSpark(el.sparkRequests, state.historyRequests, '#6fd1ff');

        renderLog();
    }

    // ===== 監視対象の切り替え =====
    function resetForNewTarget(domain) {
        var hash = hashString(domain);
        state.targetDomain = domain;
        state.activeUsers = 20 + (hash % 40);
        state.bounce = 30 + (hash % 30);
        state.duration = 90 + (hash % 200);
        state.pv = 0;
        state.uu = 0;
        state.log = [];
        state.historyActive = [];
        state.historyRequests = [];

        for (var i = 0; i < 20; i++) {
            state.historyActive.push(Math.max(12, Math.min(70, state.activeUsers + randomStep(-4, 4))));
            state.historyRequests.push(pick([0, 1, 1, 2]));
        }

        el.targetValue.textContent = domain;
        try { localStorage.setItem(STORAGE_KEY, domain); } catch (e) { /* localStorage無効時は無視 */ }

        render();
    }

    el.targetForm.addEventListener('submit', function (e) {
        e.preventDefault();
        var domain = parseTargetInput(el.targetInput.value);
        if (!domain) {
            el.targetError.textContent = '有効なURLを入力してください（例: https://example.com）';
            return;
        }
        el.targetError.textContent = '';
        resetForNewTarget(domain);
    });

    // ===== 操作：一時停止 / 再開 =====
    el.pauseBtn.addEventListener('click', function () {
        state.paused = !state.paused;
        el.pauseBtn.textContent = state.paused ? '再開' : '一時停止';
        el.pauseBtn.classList.toggle('is-paused', state.paused);
        el.statusDot.classList.toggle('is-paused', state.paused);
        el.statusLabel.textContent = state.paused ? '一時停止中' : '稼働中';
    });

    // ===== 操作：デバイスフィルタ =====
    el.filterGroup.addEventListener('click', function (e) {
        var btn = e.target.closest('.ps-filter-btn');
        if (!btn) return;
        el.filterGroup.querySelectorAll('.ps-filter-btn').forEach(function (b) {
            b.classList.remove('is-active');
        });
        btn.classList.add('is-active');
        state.filter = btn.dataset.filter;
        renderLog();
    });

    // ===== 初期化：前回の監視対象があれば復元、なければデフォルトURLで開始 =====
    var savedDomain = null;
    try { savedDomain = localStorage.getItem(STORAGE_KEY); } catch (e) { /* localStorage無効時は無視 */ }
    var initialDomain = savedDomain || 'example.com';
    el.targetInput.value = 'https://' + initialDomain;
    resetForNewTarget(initialDomain);

    setInterval(tick, 1000);

})();
