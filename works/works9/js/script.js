(function () {

    var STORAGE_KEY = 'sift_board_cards';

    var SEED_CARDS = [
        { title: '競合チャンネルAの構成', memo: '導入15秒以内に結論を提示。テンポが速く、字幕の情報量も多め。', tag: '競合分析', color: 'yellow', column: 'unsorted' },
        { title: '「時短家事」の関連キーワード', memo: '時短家事アプリ／家事 分担／共働き 家事／時短レシピ', tag: 'SEO', color: 'blue', column: 'adopted' },
        { title: 'サムネイルは顔+デカ文字が強い', memo: '再生数上位の動画はほぼ全て「表情のアップ＋3〜6文字」構成だった。', tag: '競合分析', color: 'yellow', column: 'adopted' },
        { title: '視聴者アンケートの声', memo: '「結論を先に言ってほしい」というコメントが複数見られた。', tag: '視聴者調査', color: 'pink', column: 'unsorted' },
        { title: 'LP参考：シンプルな料金表', memo: '3プラン比較、真ん中のプランを強調する定番パターン。', tag: 'LP参考', color: 'purple', column: 'onhold' },
        { title: 'BGMは著作権フリーの落ち着いた曲が多い', memo: 'テンポ早めの解説動画でも、BGMは意外と静か目。', tag: '競合分析', color: 'green', column: 'onhold' },
        { title: '「初心者向け」の需要が高い', memo: '検索ボリューム調査で「初心者」を含むキーワードのCTRが高かった。', tag: 'SEO', color: 'blue', column: 'unsorted' }
    ];

    var state = {
        cards: [],
        filterTag: null,
        searchQuery: ''
    };

    var el = {
        board: document.getElementById('board'),
        lists: {
            unsorted: document.getElementById('listUnsorted'),
            adopted: document.getElementById('listAdopted'),
            onhold: document.getElementById('listOnhold')
        },
        counts: {
            unsorted: document.getElementById('countUnsorted'),
            adopted: document.getElementById('countAdopted'),
            onhold: document.getElementById('countOnhold')
        },
        searchInput: document.getElementById('searchInput'),
        tagChips: document.getElementById('tagChips'),
        addBtn: document.getElementById('addBtn'),
        modalOverlay: document.getElementById('modalOverlay'),
        cardForm: document.getElementById('cardForm'),
        cancelBtn: document.getElementById('cancelBtn'),
        fieldTitle: document.getElementById('fieldTitle'),
        fieldMemo: document.getElementById('fieldMemo'),
        fieldTag: document.getElementById('fieldTag'),
        exportCsvBtn: document.getElementById('exportCsvBtn'),
        exportExcelBtn: document.getElementById('exportExcelBtn')
    };

    var COLUMN_NAMES = ['unsorted', 'adopted', 'onhold'];
    var COLUMN_LABELS = { unsorted: '未整理', adopted: '採用', onhold: '保留' };
    var COLOR_LABELS = { yellow: '黄', pink: 'ピンク', blue: '青', green: '緑', purple: '紫' };

    function uid() {
        return 'c' + Date.now().toString(36) + Math.floor(Math.random() * 10000).toString(36);
    }

    function loadCards() {
        try {
            var raw = localStorage.getItem(STORAGE_KEY);
            if (raw) return JSON.parse(raw);
        } catch (e) { /* 破損データは無視してシードから開始 */ }
        return SEED_CARDS.map(function (c) {
            return Object.assign({ id: uid() }, c);
        });
    }

    function saveCards() {
        try {
            localStorage.setItem(STORAGE_KEY, JSON.stringify(state.cards));
        } catch (e) { /* localStorage無効時は無視 */ }
    }

    function escapeHtml(str) {
        return String(str).replace(/[&<>"']/g, function (ch) {
            return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[ch];
        });
    }

    // ===== タグチップの再構築 =====
    function renderTagChips() {
        var tags = Array.from(new Set(state.cards.map(function (c) { return c.tag; }).filter(Boolean)));
        el.tagChips.innerHTML =
            '<button type="button" class="sf-tag-chip' + (state.filterTag === null ? ' is-active' : '') + '" data-tag="">すべて</button>' +
            tags.map(function (tag) {
                return '<button type="button" class="sf-tag-chip' + (state.filterTag === tag ? ' is-active' : '') + '" data-tag="' + escapeHtml(tag) + '">' + escapeHtml(tag) + '</button>';
            }).join('');
    }

    // ===== カード描画 =====
    function matchesFilter(card) {
        if (state.filterTag !== null && card.tag !== state.filterTag) return false;
        if (state.searchQuery) {
            var q = state.searchQuery.toLowerCase();
            var haystack = (card.title + ' ' + card.memo + ' ' + card.tag).toLowerCase();
            if (haystack.indexOf(q) === -1) return false;
        }
        return true;
    }

    function cardHtml(card) {
        var tilt = (card.id.charCodeAt(1) % 5 - 2) + 'deg';
        return '<div class="sf-card sf-color-' + card.color + '" draggable="true" data-id="' + card.id + '" style="--tilt:' + tilt + '">' +
            '<span class="sf-card-pin">📌</span>' +
            '<button type="button" class="sf-card-delete" data-delete="' + card.id + '" aria-label="削除">×</button>' +
            '<p class="sf-card-title">' + escapeHtml(card.title) + '</p>' +
            (card.memo ? '<p class="sf-card-memo">' + escapeHtml(card.memo) + '</p>' : '') +
            '<div class="sf-card-footer">' +
            (card.tag ? '<span class="sf-card-tag">#' + escapeHtml(card.tag) + '</span>' : '<span></span>') +
            '</div></div>';
    }

    function render() {
        COLUMN_NAMES.forEach(function (col) {
            var cardsInCol = state.cards.filter(function (c) { return c.column === col; });
            var visible = cardsInCol.filter(matchesFilter);
            el.counts[col].textContent = cardsInCol.length;

            if (cardsInCol.length === 0) {
                el.lists[col].innerHTML = '<p class="sf-empty-hint">ここにカードをドラッグ</p>';
            } else if (visible.length === 0) {
                el.lists[col].innerHTML = '<p class="sf-empty-hint">条件に一致するカードがありません</p>';
            } else {
                el.lists[col].innerHTML = visible.map(cardHtml).join('');
            }
        });
        renderTagChips();
    }

    // ===== カード追加モーダル =====
    function openModal() {
        el.modalOverlay.classList.add('is-open');
        el.fieldTitle.focus();
    }
    function closeModal() {
        el.modalOverlay.classList.remove('is-open');
        el.cardForm.reset();
    }

    el.addBtn.addEventListener('click', openModal);
    el.cancelBtn.addEventListener('click', closeModal);
    el.modalOverlay.addEventListener('click', function (e) {
        if (e.target === el.modalOverlay) closeModal();
    });

    el.cardForm.addEventListener('submit', function (e) {
        e.preventDefault();
        var title = el.fieldTitle.value.trim();
        if (!title) return;
        var color = el.cardForm.querySelector('input[name="color"]:checked').value;
        state.cards.push({
            id: uid(),
            title: title,
            memo: el.fieldMemo.value.trim(),
            tag: el.fieldTag.value.trim(),
            color: color,
            column: 'unsorted'
        });
        saveCards();
        render();
        closeModal();
    });

    // ===== カード削除 =====
    el.board.addEventListener('click', function (e) {
        var btn = e.target.closest('[data-delete]');
        if (!btn) return;
        var id = btn.dataset.delete;
        state.cards = state.cards.filter(function (c) { return c.id !== id; });
        saveCards();
        render();
    });

    // ===== 検索・タグ絞り込み =====
    el.searchInput.addEventListener('input', function () {
        state.searchQuery = el.searchInput.value.trim();
        render();
    });

    el.tagChips.addEventListener('click', function (e) {
        var chip = e.target.closest('.sf-tag-chip');
        if (!chip) return;
        var tag = chip.dataset.tag;
        state.filterTag = tag === '' ? null : tag;
        render();
    });

    // ===== ドラッグ&ドロップ =====
    var draggingId = null;

    el.board.addEventListener('dragstart', function (e) {
        var card = e.target.closest('.sf-card');
        if (!card) return;
        draggingId = card.dataset.id;
        card.classList.add('is-dragging');
        e.dataTransfer.effectAllowed = 'move';
        e.dataTransfer.setData('text/plain', draggingId);
    });

    el.board.addEventListener('dragend', function (e) {
        var card = e.target.closest('.sf-card');
        if (card) card.classList.remove('is-dragging');
        draggingId = null;
    });

    Object.keys(el.lists).forEach(function (col) {
        var list = el.lists[col];
        list.addEventListener('dragover', function (e) {
            e.preventDefault();
            e.dataTransfer.dropEffect = 'move';
            list.classList.add('is-dragover');
        });
        list.addEventListener('dragleave', function () {
            list.classList.remove('is-dragover');
        });
        list.addEventListener('drop', function (e) {
            e.preventDefault();
            list.classList.remove('is-dragover');
            var id = e.dataTransfer.getData('text/plain') || draggingId;
            var target = state.cards.find(function (c) { return c.id === id; });
            if (!target) return;
            target.column = col;
            saveCards();
            render();
        });
    });

    // ===== CSV / Excel 出力 =====
    function buildExportRows() {
        var ordered = COLUMN_NAMES.reduce(function (acc, col) {
            return acc.concat(state.cards.filter(function (c) { return c.column === col; }));
        }, []);
        return ordered.map(function (c) {
            return {
                '列': COLUMN_LABELS[c.column] || c.column,
                'タイトル': c.title,
                'メモ': c.memo,
                'タグ': c.tag,
                '色': COLOR_LABELS[c.color] || c.color
            };
        });
    }

    function downloadBlob(blob, filename) {
        var url = URL.createObjectURL(blob);
        var a = document.createElement('a');
        a.href = url;
        a.download = filename;
        document.body.appendChild(a);
        a.click();
        document.body.removeChild(a);
        URL.revokeObjectURL(url);
    }

    function exportCsv() {
        var rows = buildExportRows();
        if (rows.length === 0) return;
        var headers = Object.keys(rows[0]);
        var escapeCell = function (val) {
            var s = String(val == null ? '' : val);
            if (/[",\n]/.test(s)) s = '"' + s.replace(/"/g, '""') + '"';
            return s;
        };
        var lines = [headers.join(',')].concat(
            rows.map(function (row) { return headers.map(function (h) { return escapeCell(row[h]); }).join(','); })
        );
        // Excelで開いた際に文字化けしないようUTF-8 BOMを付与
        var csvContent = '﻿' + lines.join('\r\n');
        downloadBlob(new Blob([csvContent], { type: 'text/csv;charset=utf-8;' }), 'sift-cards.csv');
    }

    function exportExcel() {
        var rows = buildExportRows();
        if (rows.length === 0 || typeof XLSX === 'undefined') return;
        var worksheet = XLSX.utils.json_to_sheet(rows);
        worksheet['!cols'] = [{ wch: 8 }, { wch: 24 }, { wch: 40 }, { wch: 14 }, { wch: 8 }];
        var workbook = XLSX.utils.book_new();
        XLSX.utils.book_append_sheet(workbook, worksheet, 'Sift');
        XLSX.writeFile(workbook, 'sift-cards.xlsx');
    }

    el.exportCsvBtn.addEventListener('click', exportCsv);
    el.exportExcelBtn.addEventListener('click', exportExcel);

    // ===== 初期化 =====
    state.cards = loadCards();
    render();

})();
