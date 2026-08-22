(function () {

    var STORAGE_KEY = 'rota_data_v1';

    var SHIFT_CYCLE = ['off', 'early', 'late', 'full'];
    var SHIFT_LABELS = { off: '休', early: '早', late: '遅', full: '通' };
    var SHIFT_HOURS = { off: 0, early: 4, late: 5, full: 8 };
    var SHIFT_HOUR_COVERAGE = { off: [], early: [], late: [], full: [] };
    var HOURS = [];
    var DAY_LABELS = ['月', '火', '水', '木', '金', '土', '日'];
    var DOW_LABELS_SUN_FIRST = ['日', '月', '火', '水', '木', '金', '土'];
    var STAFF_COLORS = ['#e07a5f', '#81b29a', '#f2cc8f', '#3d5a80', '#9c89b8', '#5f9ea0', '#c97b8f'];

    var REQUEST_PREF_LABELS = { none: '希望なし', off: '休み希望', early: '早番希望', late: '遅番希望', full: '通し希望' };
    var REQUEST_PREF_CYCLE = ['none', 'off', 'early', 'late', 'full'];
    var DOW_OPTIONS = ['月', '火', '水', '木', '金', '土', '日'];

    var SEED_STAFF = ['田中', '佐藤', '鈴木', '高橋', '伊藤'];
    var SEED_SHIFTS = {
        '田中': ['early', 'early', 'late', 'off', 'early', 'late', 'early'],
        '佐藤': ['late', 'off', 'early', 'early', 'off', 'early', 'off'],
        '鈴木': ['off', 'early', 'off', 'late', 'late', 'off', 'off'],
        '高橋': ['early', 'late', 'early', 'off', 'early', 'off', 'off'],
        '伊藤': ['off', 'off', 'late', 'early', 'off', 'late', 'off']
    };

    function pad2(n) { return String(n).padStart(2, '0'); }

    function getMonday(date) {
        var d = new Date(date);
        var day = d.getDay();
        var diff = (day === 0 ? -6 : 1 - day);
        d.setDate(d.getDate() + diff);
        d.setHours(0, 0, 0, 0);
        return d;
    }

    function firstOfMonth(date) {
        var d = new Date(date);
        d.setDate(1);
        d.setHours(0, 0, 0, 0);
        return d;
    }

    function addDays(date, n) {
        var d = new Date(date);
        d.setDate(d.getDate() + n);
        return d;
    }

    function addMonths(date, n) {
        var d = new Date(date);
        d.setMonth(d.getMonth() + n);
        return d;
    }

    function isSameDate(a, b) {
        return a.getFullYear() === b.getFullYear() && a.getMonth() === b.getMonth() && a.getDate() === b.getDate();
    }

    function dayIndexMonFirst(date) {
        var d = date.getDay();
        return d === 0 ? 6 : d - 1;
    }

    function dateKey(date) {
        return date.getFullYear() + '-' + pad2(date.getMonth() + 1) + '-' + pad2(date.getDate());
    }

    function monthKeyOf(date) {
        return date.getFullYear() + '-' + pad2(date.getMonth() + 1);
    }

    function parseDateKey(key) {
        var parts = key.split('-').map(Number);
        return new Date(parts[0], parts[1] - 1, parts[2]);
    }

    function parseMonthKey(key) {
        var parts = key.split('-').map(Number);
        return new Date(parts[0], parts[1] - 1, 1);
    }

    function formatShort(date) {
        return date.getFullYear() + '/' + pad2(date.getMonth() + 1) + '/' + pad2(date.getDate());
    }

    function uid() {
        return 's' + Date.now().toString(36) + Math.floor(Math.random() * 10000).toString(36);
    }

    function timeToDecimal(t) {
        var parts = String(t).split(':').map(Number);
        return parts[0] + (parts[1] || 0) / 60;
    }

    // ===== シフト時間モデルの再計算（設定変更・読み込み時に呼ぶ） =====
    function recomputeShiftModel() {
        var es = timeToDecimal(state.settings.earlyStart);
        var ee = timeToDecimal(state.settings.earlyEnd);
        var ls = timeToDecimal(state.settings.lateStart);
        var le = timeToDecimal(state.settings.lateEnd);

        SHIFT_HOURS.early = Math.max(0, ee - es);
        SHIFT_HOURS.late = Math.max(0, le - ls);
        SHIFT_HOURS.full = Math.max(0, le - es);

        var startBlock = Math.floor(Math.min(es, ls));
        var endBlock = Math.ceil(Math.max(ee, le));
        HOURS.length = 0;
        for (var h = startBlock; h < endBlock; h++) HOURS.push(h);

        function coverageFor(rangeStart, rangeEnd) {
            return HOURS.filter(function (h) { return h + 1 > rangeStart && h < rangeEnd; });
        }
        SHIFT_HOUR_COVERAGE.off = [];
        SHIFT_HOUR_COVERAGE.early = coverageFor(es, ee);
        SHIFT_HOUR_COVERAGE.late = coverageFor(ls, le);
        SHIFT_HOUR_COVERAGE.full = coverageFor(es, le);
    }

    function updateLegendLabels() {
        document.getElementById('legendEarly').textContent = state.settings.earlyStart + '-' + state.settings.earlyEnd;
        document.getElementById('legendLate').textContent = state.settings.lateStart + '-' + state.settings.lateEnd;
        document.getElementById('legendFull').textContent = state.settings.earlyStart + '-' + state.settings.lateEnd;
    }

    // ===== 状態 =====
    var state = {
        minStaff: 2,
        staff: [],
        schedules: {},
        requests: [],
        notes: { month: {}, week: {}, day: {} },
        settings: { earlyStart: '09:00', earlyEnd: '13:00', lateStart: '13:00', lateEnd: '18:00' },
        weekStart: getMonday(new Date()),
        monthCursor: firstOfMonth(new Date()),
        selectedDate: (function () { var d = new Date(); d.setHours(0, 0, 0, 0); return d; })(),
        viewMode: 'month'
    };

    var SEED_PREFERRED_OFF = { '田中': null, '佐藤': 2, '鈴木': null, '高橋': 6, '伊藤': null };

    function buildSeed() {
        state.staff = SEED_STAFF.map(function (name, i) {
            return { id: uid(), name: name, color: STAFF_COLORS[i % STAFF_COLORS.length], preferredOff: SEED_PREFERRED_OFF[name] != null ? SEED_PREFERRED_OFF[name] : null };
        });
        var key = dateKey(state.weekStart);
        var scheduleForWeek = {};
        state.staff.forEach(function (s) {
            scheduleForWeek[s.id] = (SEED_SHIFTS[s.name] || ['off', 'off', 'off', 'off', 'off', 'off', 'off']).slice();
        });
        state.schedules[key] = scheduleForWeek;

        var monthKey = monthKeyOf(state.weekStart);
        var wedDate = dateKey(addDays(state.weekStart, 2));
        var satDate = dateKey(addDays(state.weekStart, 5));
        var monDate = dateKey(state.weekStart);
        var friDate = dateKey(addDays(state.weekStart, 4));

        var tanakaPrefs = {};
        tanakaPrefs[wedDate] = 'off';
        tanakaPrefs[satDate] = 'early';

        var watanabePrefs = {};
        watanabePrefs[monDate] = 'early';
        watanabePrefs[friDate] = 'early';

        state.requests = [
            { id: uid(), name: '田中', monthKey: monthKey, prefs: tanakaPrefs, submittedAt: new Date(Date.now() - 3600 * 1000).toISOString(), applied: false },
            { id: uid(), name: '渡辺', monthKey: monthKey, prefs: watanabePrefs, submittedAt: new Date(Date.now() - 7200 * 1000).toISOString(), applied: false }
        ];

        state.notes.week[key] = '土曜は棚卸しのため、通常より1名多く配置予定。';
    }

    function loadState() {
        try {
            var raw = localStorage.getItem(STORAGE_KEY);
            if (raw) {
                var parsed = JSON.parse(raw);
                state.minStaff = parsed.minStaff != null ? parsed.minStaff : 2;
                state.staff = parsed.staff || [];
                state.schedules = parsed.schedules || {};
                state.requests = parsed.requests || [];
                state.notes = parsed.notes || { month: {}, week: {}, day: {} };
                state.settings = parsed.settings || state.settings;
                if (state.staff.length > 0) return;
            }
        } catch (e) { /* 破損データは無視してシードから開始 */ }
        buildSeed();
    }

    function saveState() {
        try {
            localStorage.setItem(STORAGE_KEY, JSON.stringify({
                minStaff: state.minStaff,
                staff: state.staff,
                schedules: state.schedules,
                requests: state.requests,
                notes: state.notes,
                settings: state.settings
            }));
        } catch (e) { /* localStorage無効時は無視 */ }
    }

    // 編集・保存を伴う週スケジュール取得（週表示・希望反映用）
    function ensureWeekSchedule(key) {
        if (!state.schedules[key]) state.schedules[key] = {};
        state.staff.forEach(function (s) {
            if (!state.schedules[key][s.id]) {
                state.schedules[key][s.id] = ['off', 'off', 'off', 'off', 'off', 'off', 'off'];
            }
        });
        return state.schedules[key];
    }

    // 保存しない読み取り専用の週スケジュール取得（月表示・日表示の集計用）
    function getScheduleReadOnly(key) {
        var existing = state.schedules[key];
        var result = {};
        state.staff.forEach(function (s) {
            result[s.id] = (existing && existing[s.id]) ? existing[s.id] : ['off', 'off', 'off', 'off', 'off', 'off', 'off'];
        });
        return result;
    }

    function escapeHtml(str) {
        return String(str).replace(/[&<>"']/g, function (ch) {
            return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[ch];
        });
    }

    // ===== DOM要素 =====
    var el = {
        viewToggle: document.getElementById('viewToggle'),
        viewMonth: document.getElementById('viewMonth'),
        viewWeek: document.getElementById('viewWeek'),
        viewDay: document.getElementById('viewDay'),
        periodLabel: document.getElementById('periodLabel'),
        prevBtn: document.getElementById('prevBtn'),
        nextBtn: document.getElementById('nextBtn'),
        monthGrid: document.getElementById('monthGrid'),
        monthNote: document.getElementById('monthNote'),
        weekNote: document.getElementById('weekNote'),
        dayNote: document.getElementById('dayNote'),
        headRow: document.getElementById('headRow'),
        tableBody: document.getElementById('tableBody'),
        footRow: document.getElementById('footRow'),
        dayHeadRow: document.getElementById('dayHeadRow'),
        dayTableBody: document.getElementById('dayTableBody'),
        dayFootRow: document.getElementById('dayFootRow'),
        addStaffBtn: document.getElementById('addStaffBtn'),
        modalOverlay: document.getElementById('modalOverlay'),
        staffForm: document.getElementById('staffForm'),
        staffNameInput: document.getElementById('staffNameInput'),
        staffPreferredOffInput: document.getElementById('staffPreferredOffInput'),
        cancelStaffBtn: document.getElementById('cancelStaffBtn'),
        exportCsvBtn: document.getElementById('exportCsvBtn'),
        exportExcelBtn: document.getElementById('exportExcelBtn'),
        addRequestBtn: document.getElementById('addRequestBtn'),
        requestModalOverlay: document.getElementById('requestModalOverlay'),
        requestForm: document.getElementById('requestForm'),
        requestNameInput: document.getElementById('requestNameInput'),
        requestMonthGrid: document.getElementById('requestMonthGrid'),
        requestTargetMonth: document.getElementById('requestTargetMonth'),
        cancelRequestBtn: document.getElementById('cancelRequestBtn'),
        requestsList: document.getElementById('requestsList'),
        settingsBtn: document.getElementById('settingsBtn'),
        settingsModalOverlay: document.getElementById('settingsModalOverlay'),
        settingsForm: document.getElementById('settingsForm'),
        settingMinStaff: document.getElementById('settingMinStaff'),
        settingEarlyStart: document.getElementById('settingEarlyStart'),
        settingEarlyEnd: document.getElementById('settingEarlyEnd'),
        settingLateStart: document.getElementById('settingLateStart'),
        settingLateEnd: document.getElementById('settingLateEnd'),
        settingStaffCount: document.getElementById('settingStaffCount'),
        staffPrefList: document.getElementById('staffPrefList'),
        cancelSettingsBtn: document.getElementById('cancelSettingsBtn'),
        backupExportCsvBtn: document.getElementById('backupExportCsvBtn'),
        backupExportExcelBtn: document.getElementById('backupExportExcelBtn'),
        backupImportBtn: document.getElementById('backupImportBtn'),
        backupFileInput: document.getElementById('backupFileInput')
    };

    // ===== 表示モード切り替え =====
    function switchView(mode) {
        state.viewMode = mode;
        el.viewToggle.querySelectorAll('.rt-view-btn').forEach(function (b) {
            b.classList.toggle('is-active', b.dataset.view === mode);
        });
        el.viewMonth.hidden = mode !== 'month';
        el.viewWeek.hidden = mode !== 'week';
        el.viewDay.hidden = mode !== 'day';
        renderCurrentView();
    }

    function renderCurrentView() {
        if (state.viewMode === 'week') renderWeek();
        else if (state.viewMode === 'day') renderDay();
        else renderMonth();
    }

    el.viewToggle.addEventListener('click', function (e) {
        var btn = e.target.closest('.rt-view-btn');
        if (!btn) return;
        switchView(btn.dataset.view);
    });

    el.prevBtn.addEventListener('click', function () {
        if (state.viewMode === 'week') state.weekStart = addDays(state.weekStart, -7);
        else if (state.viewMode === 'month') state.monthCursor = addMonths(state.monthCursor, -1);
        else state.selectedDate = addDays(state.selectedDate, -1);
        renderCurrentView();
    });

    el.nextBtn.addEventListener('click', function () {
        if (state.viewMode === 'week') state.weekStart = addDays(state.weekStart, 7);
        else if (state.viewMode === 'month') state.monthCursor = addMonths(state.monthCursor, 1);
        else state.selectedDate = addDays(state.selectedDate, 1);
        renderCurrentView();
    });

    // ===== 月表示 =====
    function renderMonth() {
        var cursor = state.monthCursor;
        el.periodLabel.textContent = cursor.getFullYear() + '年' + (cursor.getMonth() + 1) + '月';

        var firstDay = firstOfMonth(cursor);
        var startOffset = dayIndexMonFirst(firstDay);
        var gridStart = addDays(firstDay, -startOffset);
        var today = new Date(); today.setHours(0, 0, 0, 0);

        var html = DAY_LABELS.map(function (l) { return '<div class="rt-month-dow">' + l + '</div>'; }).join('');

        for (var i = 0; i < 42; i++) {
            var date = addDays(gridStart, i);
            var isOutside = date.getMonth() !== firstDay.getMonth();
            var wk = dateKey(getMonday(date));
            var schedule = getScheduleReadOnly(wk);
            var dIdx = dayIndexMonFirst(date);
            var workingStaff = state.staff.filter(function (s) { return schedule[s.id][dIdx] !== 'off'; });
            var count = workingStaff.length;
            var understaffed = count < state.minStaff;
            var isToday = isSameDate(date, today);

            var namesHtml = '';
            if (workingStaff.length > 0) {
                var shown = workingStaff.slice(0, 3);
                namesHtml = '<div class="rt-month-names">' +
                    shown.map(function (s) { return '<span class="rt-month-name" style="color:' + s.color + '">' + escapeHtml(s.name) + '</span>'; }).join('') +
                    (workingStaff.length > 3 ? '<span class="rt-month-name-more">+' + (workingStaff.length - 3) + '</span>' : '') +
                    '</div>';
            }

            html += '<div class="rt-month-cell' + (isOutside ? ' is-outside' : '') + (understaffed ? ' is-understaffed' : '') + (isToday ? ' is-today' : '') + '" data-date="' + dateKey(date) + '">' +
                '<div class="rt-month-date">' + date.getDate() + '</div>' +
                '<div class="rt-month-count">' + count + '/' + state.minStaff + '人' + (understaffed ? ' ⚠' : '') + '</div>' +
                namesHtml +
                '</div>';
        }
        el.monthGrid.innerHTML = html;
        el.monthNote.value = state.notes.month[monthKeyOf(cursor)] || '';
    }

    el.monthGrid.addEventListener('click', function (e) {
        var cell = e.target.closest('.rt-month-cell');
        if (!cell) return;
        state.selectedDate = parseDateKey(cell.dataset.date);
        switchView('day');
    });

    el.monthNote.addEventListener('change', function () {
        var key = monthKeyOf(state.monthCursor);
        state.notes.month[key] = el.monthNote.value;
        saveState();
    });

    // ===== 週表示（編集可能なシフト表） =====
    function renderWeek() {
        var key = dateKey(state.weekStart);
        var schedule = ensureWeekSchedule(key);
        var weekEnd = addDays(state.weekStart, 6);
        el.periodLabel.textContent = formatShort(state.weekStart) + ' 〜 ' + formatShort(weekEnd);

        var dayCounts = DAY_LABELS.map(function (_, dayIdx) {
            return state.staff.reduce(function (n, s) {
                return n + (schedule[s.id][dayIdx] !== 'off' ? 1 : 0);
            }, 0);
        });

        el.headRow.innerHTML = '<th class="rt-col-staff">スタッフ</th>' +
            DAY_LABELS.map(function (label, i) {
                var understaffed = dayCounts[i] < state.minStaff;
                return '<th><div class="rt-day-head' + (understaffed ? ' is-understaffed' : '') + '">' +
                    '<span class="rt-day-name">' + label + '</span>' +
                    '<span class="rt-day-count">' + dayCounts[i] + '人' + (understaffed ? ' ⚠' : '') + '</span>' +
                    '</div></th>';
            }).join('') +
            '<th class="rt-col-total">週合計</th>';

        if (state.staff.length === 0) {
            el.tableBody.innerHTML = '<tr><td colspan="9" style="padding:24px;color:#8a97a3;">スタッフを追加してください</td></tr>';
        } else {
            el.tableBody.innerHTML = state.staff.map(function (s) {
                var shifts = schedule[s.id];
                var totalHours = shifts.reduce(function (sum, sh) { return sum + SHIFT_HOURS[sh]; }, 0);
                return '<tr data-staff="' + s.id + '">' +
                    '<td class="rt-col-staff"><div class="rt-staff-row-name">' +
                    '<span class="rt-staff-dot" style="background:' + s.color + '"></span>' +
                    '<span>' + escapeHtml(s.name) + '</span>' +
                    '<button type="button" class="rt-staff-delete" data-delete-staff="' + s.id + '" aria-label="削除">×</button>' +
                    '</div></td>' +
                    shifts.map(function (sh, dayIdx) {
                        var isPreferredOff = s.preferredOff === dayIdx;
                        var conflict = isPreferredOff && sh !== 'off';
                        return '<td class="rt-shift-cell" data-staff="' + s.id + '" data-day="' + dayIdx + '">' +
                            '<span class="rt-chip rt-shift-' + sh + '">' + SHIFT_LABELS[sh] + '</span>' +
                            (isPreferredOff ? '<span class="rt-pref-off-mark' + (conflict ? ' is-conflict' : '') + '" title="基本の休み希望曜日">★</span>' : '') +
                            '</td>';
                    }).join('') +
                    '<td class="rt-col-total">' + Math.round(totalHours * 10) / 10 + 'h</td>' +
                    '</tr>';
            }).join('');
        }

        var grandTotalHours = state.staff.reduce(function (sum, s) {
            return sum + schedule[s.id].reduce(function (a, sh) { return a + SHIFT_HOURS[sh]; }, 0);
        }, 0);
        el.footRow.innerHTML = '<td class="rt-foot-label">稼働人数</td>' +
            dayCounts.map(function (c) {
                var understaffed = c < state.minStaff;
                return '<td' + (understaffed ? ' class="is-understaffed"' : '') + '>' + c + '人</td>';
            }).join('') +
            '<td>' + Math.round(grandTotalHours * 10) / 10 + 'h</td>';

        el.weekNote.value = state.notes.week[key] || '';
    }

    el.weekNote.addEventListener('change', function () {
        var key = dateKey(state.weekStart);
        state.notes.week[key] = el.weekNote.value;
        saveState();
    });

    // ===== 日表示（時間帯別の内訳・読み取り専用） =====
    function renderDay() {
        var date = state.selectedDate;
        el.periodLabel.textContent = formatShort(date) + '（' + DOW_LABELS_SUN_FIRST[date.getDay()] + '）';

        var wk = dateKey(getMonday(date));
        var schedule = getScheduleReadOnly(wk);
        var dIdx = dayIndexMonFirst(date);

        el.dayHeadRow.innerHTML = '<th class="rt-col-staff">スタッフ</th>' +
            HOURS.map(function (h) { return '<th class="rt-hour-head">' + h + ':00</th>'; }).join('');

        if (state.staff.length === 0) {
            el.dayTableBody.innerHTML = '<tr><td colspan="' + (HOURS.length + 1) + '" style="padding:24px;color:#8a97a3;">スタッフを追加してください</td></tr>';
        } else {
            el.dayTableBody.innerHTML = state.staff.map(function (s) {
                var shift = schedule[s.id][dIdx];
                var coverage = SHIFT_HOUR_COVERAGE[shift];
                return '<tr>' +
                    '<td class="rt-col-staff"><div class="rt-staff-row-name">' +
                    '<span class="rt-staff-dot" style="background:' + s.color + '"></span>' +
                    '<span>' + escapeHtml(s.name) + '</span></div></td>' +
                    HOURS.map(function (h) {
                        var working = coverage.indexOf(h) !== -1;
                        return '<td class="rt-hour-cell' + (working ? '' : ' is-off') + '">' + (working ? '●' : '―') + '</td>';
                    }).join('') +
                    '</tr>';
            }).join('');
        }

        var hourCounts = HOURS.map(function (h) {
            return state.staff.reduce(function (n, s) {
                var shift = schedule[s.id][dIdx];
                return n + (SHIFT_HOUR_COVERAGE[shift].indexOf(h) !== -1 ? 1 : 0);
            }, 0);
        });
        el.dayFootRow.innerHTML = '<td class="rt-foot-label">稼働人数</td>' +
            hourCounts.map(function (c) {
                var understaffed = c < state.minStaff;
                return '<td' + (understaffed ? ' class="is-understaffed"' : '') + '>' + c + '人</td>';
            }).join('');

        el.dayNote.value = state.notes.day[dateKey(date)] || '';
    }

    el.dayNote.addEventListener('change', function () {
        var key = dateKey(state.selectedDate);
        state.notes.day[key] = el.dayNote.value;
        saveState();
    });

    // ===== シフトセルのクリックで状態を循環（週表示のみ） =====
    el.tableBody.addEventListener('click', function (e) {
        var deleteBtn = e.target.closest('[data-delete-staff]');
        if (deleteBtn) {
            var staffId = deleteBtn.dataset.deleteStaff;
            state.staff = state.staff.filter(function (s) { return s.id !== staffId; });
            Object.keys(state.schedules).forEach(function (k) { delete state.schedules[k][staffId]; });
            saveState();
            renderCurrentView();
            return;
        }

        var cell = e.target.closest('.rt-shift-cell');
        if (!cell) return;
        var key = dateKey(state.weekStart);
        var schedule = ensureWeekSchedule(key);
        var sId = cell.dataset.staff;
        var dayIdx = parseInt(cell.dataset.day, 10);
        var current = schedule[sId][dayIdx];
        var nextIdx = (SHIFT_CYCLE.indexOf(current) + 1) % SHIFT_CYCLE.length;
        schedule[sId][dayIdx] = SHIFT_CYCLE[nextIdx];
        saveState();
        renderWeek();
    });

    // ===== スタッフ追加 =====
    function openModal() { el.modalOverlay.classList.add('is-open'); el.staffNameInput.focus(); }
    function closeModal() { el.modalOverlay.classList.remove('is-open'); el.staffForm.reset(); }

    el.addStaffBtn.addEventListener('click', openModal);
    el.cancelStaffBtn.addEventListener('click', closeModal);
    el.modalOverlay.addEventListener('click', function (e) {
        if (e.target === el.modalOverlay) closeModal();
    });

    el.staffForm.addEventListener('submit', function (e) {
        e.preventDefault();
        var name = el.staffNameInput.value.trim();
        if (!name) return;
        var offVal = el.staffPreferredOffInput.value;
        var newStaff = { id: uid(), name: name, color: STAFF_COLORS[state.staff.length % STAFF_COLORS.length], preferredOff: offVal === '' ? null : parseInt(offVal, 10) };
        state.staff.push(newStaff);
        saveState();
        renderCurrentView();
        closeModal();
    });

    // ===== 設定（最低必要人数・早番/遅番の時間・スタッフ別の休み希望曜日） =====
    function renderStaffPrefList() {
        if (state.staff.length === 0) {
            el.staffPrefList.innerHTML = '<p style="font-size:0.78rem;color:var(--rt-text-dim);">スタッフが登録されていません。</p>';
            return;
        }
        el.staffPrefList.innerHTML = state.staff.map(function (s) {
            var options = '<option value="">なし</option>' + DOW_OPTIONS.map(function (label, i) {
                return '<option value="' + i + '"' + (s.preferredOff === i ? ' selected' : '') + '>' + label + '</option>';
            }).join('');
            return '<div class="rt-staff-pref-row" data-staff-pref="' + s.id + '">' +
                '<span class="rt-staff-dot" style="background:' + s.color + '"></span>' +
                '<span class="rt-staff-pref-name">' + escapeHtml(s.name) + '</span>' +
                '<select>' + options + '</select>' +
                '</div>';
        }).join('');
    }

    el.staffPrefList.addEventListener('change', function (e) {
        var row = e.target.closest('[data-staff-pref]');
        if (!row) return;
        var staff = state.staff.find(function (s) { return s.id === row.dataset.staffPref; });
        if (!staff) return;
        var val = row.querySelector('select').value;
        staff.preferredOff = val === '' ? null : parseInt(val, 10);
        saveState();
        renderCurrentView();
    });

    el.settingsBtn.addEventListener('click', function () {
        el.settingMinStaff.value = state.minStaff;
        el.settingEarlyStart.value = state.settings.earlyStart;
        el.settingEarlyEnd.value = state.settings.earlyEnd;
        el.settingLateStart.value = state.settings.lateStart;
        el.settingLateEnd.value = state.settings.lateEnd;
        el.settingStaffCount.textContent = state.staff.length;
        renderStaffPrefList();
        el.settingsModalOverlay.classList.add('is-open');
    });
    el.cancelSettingsBtn.addEventListener('click', function () {
        el.settingsModalOverlay.classList.remove('is-open');
    });
    el.settingsModalOverlay.addEventListener('click', function (e) {
        if (e.target === el.settingsModalOverlay) el.settingsModalOverlay.classList.remove('is-open');
    });

    el.settingsForm.addEventListener('submit', function (e) {
        e.preventDefault();
        var v = parseInt(el.settingMinStaff.value, 10);
        state.minStaff = isNaN(v) ? 0 : Math.max(0, v);
        state.settings.earlyStart = el.settingEarlyStart.value || state.settings.earlyStart;
        state.settings.earlyEnd = el.settingEarlyEnd.value || state.settings.earlyEnd;
        state.settings.lateStart = el.settingLateStart.value || state.settings.lateStart;
        state.settings.lateEnd = el.settingLateEnd.value || state.settings.lateEnd;
        recomputeShiftModel();
        updateLegendLabels();
        saveState();
        renderCurrentView();
        el.settingsModalOverlay.classList.remove('is-open');
    });

    // ===== 希望シフト登録（月単位） =====
    var requestPrefsDraft = {};
    var requestTargetMonthDate = null;

    function currentContextMonth() {
        if (state.viewMode === 'week') return firstOfMonth(state.weekStart);
        if (state.viewMode === 'day') return firstOfMonth(state.selectedDate);
        return state.monthCursor;
    }

    function buildRequestMonthGrid() {
        var firstDay = firstOfMonth(requestTargetMonthDate);
        var startOffset = dayIndexMonFirst(firstDay);
        var gridStart = addDays(firstDay, -startOffset);

        var html = DAY_LABELS.map(function (l) { return '<div class="rt-month-dow">' + l + '</div>'; }).join('');
        for (var i = 0; i < 42; i++) {
            var date = addDays(gridStart, i);
            var isOutside = date.getMonth() !== firstDay.getMonth();
            var key = dateKey(date);
            var pref = requestPrefsDraft[key] || 'none';
            html += '<div class="rt-req-month-cell' + (isOutside ? ' is-outside' : '') + '" data-date="' + key + '">' +
                '<span class="rt-req-month-date">' + date.getDate() + '</span>' +
                '<span class="rt-chip rt-req-pref-chip rt-shift-' + pref + '">' + (pref === 'none' ? '-' : SHIFT_LABELS[pref]) + '</span>' +
                '</div>';
        }
        el.requestMonthGrid.innerHTML = html;
    }

    el.requestMonthGrid.addEventListener('click', function (e) {
        var cell = e.target.closest('.rt-req-month-cell');
        if (!cell || cell.classList.contains('is-outside')) return;
        var key = cell.dataset.date;
        var current = requestPrefsDraft[key] || 'none';
        var nextIdx = (REQUEST_PREF_CYCLE.indexOf(current) + 1) % REQUEST_PREF_CYCLE.length;
        var next = REQUEST_PREF_CYCLE[nextIdx];
        if (next === 'none') delete requestPrefsDraft[key];
        else requestPrefsDraft[key] = next;
        buildRequestMonthGrid();
    });

    function openRequestModal() {
        requestTargetMonthDate = currentContextMonth();
        el.requestTargetMonth.textContent = requestTargetMonthDate.getFullYear() + '年' + (requestTargetMonthDate.getMonth() + 1) + '月';
        requestPrefsDraft = {};
        buildRequestMonthGrid();
        el.requestModalOverlay.classList.add('is-open');
        el.requestNameInput.value = '';
        el.requestNameInput.focus();
    }
    function closeRequestModal() { el.requestModalOverlay.classList.remove('is-open'); }

    el.addRequestBtn.addEventListener('click', openRequestModal);
    el.cancelRequestBtn.addEventListener('click', closeRequestModal);
    el.requestModalOverlay.addEventListener('click', function (e) {
        if (e.target === el.requestModalOverlay) closeRequestModal();
    });

    el.requestForm.addEventListener('submit', function (e) {
        e.preventDefault();
        var name = el.requestNameInput.value.trim();
        if (!name) return;
        state.requests.push({
            id: uid(),
            name: name,
            monthKey: monthKeyOf(requestTargetMonthDate),
            prefs: Object.assign({}, requestPrefsDraft),
            submittedAt: new Date().toISOString(),
            applied: false
        });
        saveState();
        renderRequests();
        closeRequestModal();
    });

    function renderRequests() {
        if (state.requests.length === 0) {
            el.requestsList.innerHTML = '<p class="rt-requests-empty">まだ希望シフトの登録はありません。</p>';
            return;
        }
        var sorted = state.requests.slice().sort(function (a, b) { return b.submittedAt.localeCompare(a.submittedAt); });
        el.requestsList.innerHTML = sorted.map(function (r) {
            var monthDate = parseMonthKey(r.monthKey);
            var dateKeys = Object.keys(r.prefs).sort();
            var prefsHtml = dateKeys.length === 0
                ? '<span class="rt-request-pref">希望日なし</span>'
                : dateKeys.map(function (dk) {
                    var d = parseDateKey(dk);
                    return '<span class="rt-request-pref has-pref">' + (d.getMonth() + 1) + '/' + d.getDate() + ':' + (REQUEST_PREF_LABELS[r.prefs[dk]] || r.prefs[dk]) + '</span>';
                }).join('');
            return '<div class="rt-request-card" data-request="' + r.id + '">' +
                '<span class="rt-request-name">' + escapeHtml(r.name) + (r.applied ? '<br><small style="font-weight:400;color:#6b7c8c;">反映済み</small>' : '') + '</span>' +
                '<span class="rt-request-week">' + monthDate.getFullYear() + '年' + (monthDate.getMonth() + 1) + '月</span>' +
                '<div class="rt-request-prefs">' + prefsHtml + '</div>' +
                '<div class="rt-request-actions">' +
                '<button type="button" class="rt-btn rt-btn-primary" data-apply="' + r.id + '">' + (r.applied ? '再反映' : '反映') + '</button>' +
                '<button type="button" class="rt-btn" data-delete-request="' + r.id + '">削除</button>' +
                '</div></div>';
        }).join('');
    }

    function applyRequest(reqId) {
        var req = state.requests.find(function (r) { return r.id === reqId; });
        if (!req) return;

        var staff = state.staff.find(function (s) { return s.name === req.name; });
        if (!staff) {
            staff = { id: uid(), name: req.name, color: STAFF_COLORS[state.staff.length % STAFF_COLORS.length], preferredOff: null };
            state.staff.push(staff);
        }
        Object.keys(req.prefs).forEach(function (dk) {
            var pref = req.prefs[dk];
            if (!SHIFT_LABELS[pref]) return;
            var date = parseDateKey(dk);
            var wk = dateKey(getMonday(date));
            var dIdx = dayIndexMonFirst(date);
            var schedule = ensureWeekSchedule(wk);
            schedule[staff.id][dIdx] = pref;
        });
        req.applied = true;

        saveState();
        renderRequests();
        renderCurrentView();
    }

    el.requestsList.addEventListener('click', function (e) {
        var applyBtn = e.target.closest('[data-apply]');
        if (applyBtn) { applyRequest(applyBtn.dataset.apply); return; }
        var delBtn = e.target.closest('[data-delete-request]');
        if (delBtn) {
            state.requests = state.requests.filter(function (r) { return r.id !== delBtn.dataset.deleteRequest; });
            saveState();
            renderRequests();
        }
    });

    // ===== CSV / Excel 出力（週表示で選択中の週のみ） =====
    function buildExportRows() {
        var key = dateKey(state.weekStart);
        var schedule = ensureWeekSchedule(key);
        return state.staff.map(function (s) {
            var shifts = schedule[s.id];
            var row = { 'スタッフ': s.name };
            DAY_LABELS.forEach(function (label, i) {
                row[label] = SHIFT_LABELS[shifts[i]];
            });
            row['週合計(h)'] = Math.round(shifts.reduce(function (sum, sh) { return sum + SHIFT_HOURS[sh]; }, 0) * 10) / 10;
            return row;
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

    function csvEscape(val) {
        var s = String(val == null ? '' : val);
        if (/[",\n]/.test(s)) s = '"' + s.replace(/"/g, '""') + '"';
        return s;
    }
    function csvRow(arr) { return arr.map(csvEscape).join(','); }

    function exportCsv() {
        var rows = buildExportRows();
        if (rows.length === 0) return;
        var headers = Object.keys(rows[0]);
        var lines = [headers.join(',')].concat(
            rows.map(function (row) { return headers.map(function (h) { return csvEscape(row[h]); }).join(','); })
        );
        var csvContent = '﻿' + lines.join('\r\n');
        downloadBlob(new Blob([csvContent], { type: 'text/csv;charset=utf-8;' }), 'rota-' + dateKey(state.weekStart) + '.csv');
    }

    function exportExcel() {
        var rows = buildExportRows();
        if (rows.length === 0 || typeof XLSX === 'undefined') return;
        var worksheet = XLSX.utils.json_to_sheet(rows);
        worksheet['!cols'] = [{ wch: 12 }].concat(DAY_LABELS.map(function () { return { wch: 6 }; })).concat([{ wch: 10 }]);
        var workbook = XLSX.utils.book_new();
        XLSX.utils.book_append_sheet(workbook, worksheet, 'Rota');
        XLSX.writeFile(workbook, 'rota-' + dateKey(state.weekStart) + '.xlsx');
    }

    el.exportCsvBtn.addEventListener('click', exportCsv);
    el.exportExcelBtn.addEventListener('click', exportExcel);

    // ===== バックアップ（全データ）出力・読み込み =====
    function exportBackupCsv() {
        var lines = [];

        lines.push('#SETTINGS');
        lines.push(csvRow(['minStaff', 'earlyStart', 'earlyEnd', 'lateStart', 'lateEnd']));
        lines.push(csvRow([state.minStaff, state.settings.earlyStart, state.settings.earlyEnd, state.settings.lateStart, state.settings.lateEnd]));
        lines.push('');

        lines.push('#STAFF');
        lines.push(csvRow(['id', 'name', 'color', 'preferredOff']));
        state.staff.forEach(function (s) { lines.push(csvRow([s.id, s.name, s.color, s.preferredOff == null ? '' : s.preferredOff])); });
        lines.push('');

        lines.push('#SCHEDULES');
        lines.push(csvRow(['weekKey', 'staffId', 'staffName'].concat(DAY_LABELS)));
        Object.keys(state.schedules).forEach(function (wk) {
            var sched = state.schedules[wk];
            Object.keys(sched).forEach(function (staffId) {
                var staffObj = state.staff.find(function (s) { return s.id === staffId; });
                lines.push(csvRow([wk, staffId, staffObj ? staffObj.name : ''].concat(sched[staffId])));
            });
        });
        lines.push('');

        lines.push('#REQUESTS');
        lines.push(csvRow(['id', 'name', 'monthKey', 'submittedAt', 'applied', 'prefsJson']));
        state.requests.forEach(function (r) {
            lines.push(csvRow([r.id, r.name, r.monthKey, r.submittedAt, r.applied ? '1' : '0', JSON.stringify(r.prefs)]));
        });
        lines.push('');

        lines.push('#NOTES');
        lines.push(csvRow(['scope', 'key', 'text']));
        ['month', 'week', 'day'].forEach(function (scope) {
            Object.keys(state.notes[scope] || {}).forEach(function (key) {
                lines.push(csvRow([scope, key, state.notes[scope][key]]));
            });
        });

        var csvContent = '﻿' + lines.join('\r\n');
        downloadBlob(new Blob([csvContent], { type: 'text/csv;charset=utf-8;' }), 'rota-backup-' + dateKey(new Date()) + '.csv');
    }

    function exportBackupExcel() {
        if (typeof XLSX === 'undefined') return;
        var wb = XLSX.utils.book_new();

        var settingsRows = [{ minStaff: state.minStaff, earlyStart: state.settings.earlyStart, earlyEnd: state.settings.earlyEnd, lateStart: state.settings.lateStart, lateEnd: state.settings.lateEnd }];
        XLSX.utils.book_append_sheet(wb, XLSX.utils.json_to_sheet(settingsRows), 'Settings');

        var staffRows = state.staff.map(function (s) { return { id: s.id, name: s.name, color: s.color, preferredOff: s.preferredOff == null ? '' : s.preferredOff }; });
        XLSX.utils.book_append_sheet(wb, XLSX.utils.json_to_sheet(staffRows), 'Staff');

        var scheduleRows = [];
        Object.keys(state.schedules).forEach(function (wk) {
            var sched = state.schedules[wk];
            Object.keys(sched).forEach(function (staffId) {
                var staffObj = state.staff.find(function (s) { return s.id === staffId; });
                var row = { weekKey: wk, staffId: staffId, staffName: staffObj ? staffObj.name : '' };
                DAY_LABELS.forEach(function (label, i) { row[label] = sched[staffId][i]; });
                scheduleRows.push(row);
            });
        });
        XLSX.utils.book_append_sheet(wb, XLSX.utils.json_to_sheet(scheduleRows), 'Schedules');

        var requestRows = state.requests.map(function (r) {
            return { id: r.id, name: r.name, monthKey: r.monthKey, submittedAt: r.submittedAt, applied: r.applied ? 1 : 0, prefsJson: JSON.stringify(r.prefs) };
        });
        XLSX.utils.book_append_sheet(wb, XLSX.utils.json_to_sheet(requestRows), 'Requests');

        var noteRows = [];
        ['month', 'week', 'day'].forEach(function (scope) {
            Object.keys(state.notes[scope] || {}).forEach(function (key) {
                noteRows.push({ scope: scope, key: key, text: state.notes[scope][key] });
            });
        });
        XLSX.utils.book_append_sheet(wb, XLSX.utils.json_to_sheet(noteRows), 'Notes');

        XLSX.writeFile(wb, 'rota-backup-' + dateKey(new Date()) + '.xlsx');
    }

    function parseCsvLine(line) {
        var result = [];
        var cur = '';
        var inQuotes = false;
        for (var i = 0; i < line.length; i++) {
            var ch = line[i];
            if (inQuotes) {
                if (ch === '"') {
                    if (line[i + 1] === '"') { cur += '"'; i++; }
                    else inQuotes = false;
                } else cur += ch;
            } else {
                if (ch === '"') inQuotes = true;
                else if (ch === ',') { result.push(cur); cur = ''; }
                else cur += ch;
            }
        }
        result.push(cur);
        return result;
    }

    function emptyBackupResult() {
        return {
            minStaff: 2,
            settings: { earlyStart: '09:00', earlyEnd: '13:00', lateStart: '13:00', lateEnd: '18:00' },
            staff: [], schedules: {}, requests: [], notes: { month: {}, week: {}, day: {} }
        };
    }

    function parseBackupCsv(text) {
        text = text.replace(/^﻿/, '');
        var lines = text.split(/\r\n|\n/);
        var sections = {};
        var current = null;
        lines.forEach(function (line) {
            if (line.indexOf('#') === 0) {
                current = line.slice(1).trim();
                sections[current] = [];
            } else if (current && line !== '') {
                sections[current].push(line);
            }
        });

        var result = emptyBackupResult();

        if (sections.SETTINGS && sections.SETTINGS.length >= 2) {
            var headers = parseCsvLine(sections.SETTINGS[0]);
            var vals = parseCsvLine(sections.SETTINGS[1]);
            var obj = {};
            headers.forEach(function (h, i) { obj[h] = vals[i]; });
            result.minStaff = parseInt(obj.minStaff, 10) || 0;
            result.settings = { earlyStart: obj.earlyStart, earlyEnd: obj.earlyEnd, lateStart: obj.lateStart, lateEnd: obj.lateEnd };
        }

        if (sections.STAFF) {
            sections.STAFF.slice(1).forEach(function (line) {
                var cols = parseCsvLine(line);
                if (!cols[0]) return;
                result.staff.push({ id: cols[0], name: cols[1], color: cols[2], preferredOff: cols[3] === '' || cols[3] == null ? null : parseInt(cols[3], 10) });
            });
        }

        if (sections.SCHEDULES) {
            sections.SCHEDULES.slice(1).forEach(function (line) {
                var cols = parseCsvLine(line);
                var wk = cols[0], staffId = cols[1];
                if (!wk || !staffId) return;
                if (!result.schedules[wk]) result.schedules[wk] = {};
                result.schedules[wk][staffId] = cols.slice(3, 10);
            });
        }

        if (sections.REQUESTS) {
            sections.REQUESTS.slice(1).forEach(function (line) {
                var cols = parseCsvLine(line);
                if (!cols[0]) return;
                var prefs = {};
                try { prefs = JSON.parse(cols[5] || '{}'); } catch (e) { /* 破損データは無視 */ }
                result.requests.push({
                    id: cols[0], name: cols[1], monthKey: cols[2],
                    submittedAt: cols[3], applied: cols[4] === '1',
                    prefs: prefs
                });
            });
        }

        if (sections.NOTES) {
            sections.NOTES.slice(1).forEach(function (line) {
                var cols = parseCsvLine(line);
                var scope = cols[0], key = cols[1], text2 = cols[2];
                if (!scope || !key) return;
                if (!result.notes[scope]) result.notes[scope] = {};
                result.notes[scope][key] = text2;
            });
        }

        return result;
    }

    function parseBackupExcel(arrayBuffer) {
        var wb = XLSX.read(arrayBuffer, { type: 'array' });
        var result = emptyBackupResult();

        if (wb.Sheets.Settings) {
            var rows = XLSX.utils.sheet_to_json(wb.Sheets.Settings);
            if (rows[0]) {
                result.minStaff = parseInt(rows[0].minStaff, 10) || 0;
                result.settings = { earlyStart: String(rows[0].earlyStart), earlyEnd: String(rows[0].earlyEnd), lateStart: String(rows[0].lateStart), lateEnd: String(rows[0].lateEnd) };
            }
        }
        if (wb.Sheets.Staff) {
            XLSX.utils.sheet_to_json(wb.Sheets.Staff).forEach(function (row) {
                if (!row.id) return;
                result.staff.push({ id: String(row.id), name: row.name, color: row.color, preferredOff: row.preferredOff === undefined || row.preferredOff === '' ? null : parseInt(row.preferredOff, 10) });
            });
        }
        if (wb.Sheets.Schedules) {
            XLSX.utils.sheet_to_json(wb.Sheets.Schedules).forEach(function (row) {
                if (!row.weekKey || !row.staffId) return;
                var wk = String(row.weekKey), staffId = String(row.staffId);
                if (!result.schedules[wk]) result.schedules[wk] = {};
                result.schedules[wk][staffId] = DAY_LABELS.map(function (l) { return row[l] || 'off'; });
            });
        }
        if (wb.Sheets.Requests) {
            XLSX.utils.sheet_to_json(wb.Sheets.Requests).forEach(function (row) {
                if (!row.id) return;
                var prefs = {};
                try { prefs = JSON.parse(row.prefsJson || '{}'); } catch (e) { /* 破損データは無視 */ }
                result.requests.push({
                    id: String(row.id), name: row.name, monthKey: String(row.monthKey),
                    submittedAt: row.submittedAt, applied: row.applied == 1,
                    prefs: prefs
                });
            });
        }
        if (wb.Sheets.Notes) {
            XLSX.utils.sheet_to_json(wb.Sheets.Notes).forEach(function (row) {
                if (!row.scope || !row.key) return;
                if (!result.notes[row.scope]) result.notes[row.scope] = {};
                result.notes[row.scope][row.key] = row.text || '';
            });
        }
        return result;
    }

    function applyBackupResult(result) {
        if (!window.confirm('現在のデータを上書きしてバックアップを復元します。よろしいですか？')) {
            el.backupFileInput.value = '';
            return;
        }
        state.minStaff = result.minStaff;
        state.settings = result.settings;
        state.staff = result.staff;
        state.schedules = result.schedules;
        state.requests = result.requests;
        state.notes = result.notes;
        recomputeShiftModel();
        updateLegendLabels();
        saveState();
        switchView(state.viewMode);
        renderRequests();
        el.backupFileInput.value = '';
    }

    el.backupExportCsvBtn.addEventListener('click', exportBackupCsv);
    el.backupExportExcelBtn.addEventListener('click', exportBackupExcel);
    el.backupImportBtn.addEventListener('click', function () { el.backupFileInput.click(); });

    el.backupFileInput.addEventListener('change', function () {
        var file = el.backupFileInput.files[0];
        if (!file) return;
        var isExcel = /\.xlsx$|\.xls$/i.test(file.name);
        var reader = new FileReader();
        reader.onload = function (e) {
            var result = isExcel ? parseBackupExcel(e.target.result) : parseBackupCsv(e.target.result);
            applyBackupResult(result);
        };
        if (isExcel) reader.readAsArrayBuffer(file);
        else reader.readAsText(file, 'utf-8');
    });

    // ===== 初期化 =====
    loadState();
    recomputeShiftModel();
    updateLegendLabels();
    switchView(state.viewMode);
    renderRequests();

})();
