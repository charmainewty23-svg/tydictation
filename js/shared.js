/* LearniTY Dictation — shared app shell.
   Moved verbatim out of the old single inline <script> in index.html.
   Loaded first, so it owns the constants, Supabase client, auth/session,
   form helpers, small text helpers, changeView() and window.onload.
   Feature files below may be referenced from here; they only run later. */

        const SPREADSHEET_ID = '1HY-fkzE7K6cYY5ZHgFVIubhzhSyMWpofjKLnEvjllwU';
        const SHEET_NAMES = ["charity", "entertainment", "environmental issues", "family", "fashion", "festivals", "food and restaurants", "health", "housing", "law and order", "modern communication", "people", "animals and pets", "school", "Shopping", "social affairs", "MTR stations", "sports", "exam focus", "basics"];

        // Display-only label overrides (Sheet tab names stay untouched).
        const TOPIC_LABELS = { "basics": "Basics", "New Vocab": "New Vocab", "My Notebook": "My Notebook", "Error Book": "Error Book" };
        function topicLabel(name) { return TOPIC_LABELS[name] || name; }
        const NEW_VOCAB = 'New Vocab';
        const MY_NOTEBOOK = 'My Notebook';
        const ERROR_BOOK = 'Error Book';
        const SCHOOL_DOMAIN = "@lstyoungkhl.edu.hk";
        const ADMIN_EMAIL = "tywong@lstyoungkhl.edu.hk";
        // Extra approved Google accounts for testing. Keep this list short;
        // everyone else must use the school domain. These accounts still
        // appear as Unassigned unless their Google display name starts with
        // a class code such as 4C.
        const ALLOWED_EXTRA_EMAILS = [
            "lokmingyuen@gmail.com",
            "t44@wbss.edu.hk"
        ];

        function isAllowedLoginEmail(email) {
            const value = String(email || "").trim().toLowerCase();
            if (!value) return false;
            if (value.endsWith(SCHOOL_DOMAIN)) return true;
            return ALLOWED_EXTRA_EMAILS.indexOf(value) !== -1;
        }

        function isForcedUnassignedEmail(email) {
            return ALLOWED_EXTRA_EMAILS.indexOf(String(email || "").trim().toLowerCase()) !== -1;
        }

        // Supabase init
        const sb = window.supabase.createClient(
            "https://mggnwzirjmibreimrwiq.supabase.co",
            "eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6Im1nZ253emlyam1pYnJlaW1yd2lxIiwicm9sZSI6ImFub24iLCJpYXQiOjE3ODk0NTg5MDUsImV4cCI6MjEwNTAzNDkwNX0.sxCPETSvMivX0L5ILBlIH07kJ6Ebz0OloHTSgD9I8l4"
        );

        let currentUser = null;
        let currentSubCategory = '';
        const GUEST_PASSWORD = '0203';
        const GUEST_SESSION_KEY = 'learniTY_guest_session';
        const GUEST_BLOCKED_VIEWS = ['leaderboard-view', 'admin-view', 'my-records-view'];
        let guestSession = false;

        // --- Bottom tab bar -------------------------------------------------
        // Exactly five tabs. Each tab always returns to its section root.
        const NAV_TABS = ['hub-view', 'home-view', 'wordjump-view', 'purrstack-view', 'battle-view', 'store-view', 'profile-view'];
        // Views that keep the screen immersive: the bar would cover controls or
        // compete with the game HUD, so it hides and the view keeps its own exit.
        const NAV_HIDDEN_VIEWS = ['quiz-view', 'drive-and-go-view', 'admin-view'];
        let currentView = 'hub-view';

        function navTabForView(viewId) {
            if (viewId === 'home-view' || viewId === 'sub-category-view' || viewId === 'word-list-view' || viewId === 'quiz-view' || viewId === 'error-book-view') return 'home-view';
            if (viewId === 'wordjump-view') return 'wordjump-view';
            if (viewId === 'purrstack-view') return 'purrstack-view';
            if (viewId === 'battle-view') return 'battle-view';
            if (viewId === 'store-view') return 'store-view';
            if (viewId === 'profile-view') return 'profile-view';
            return 'hub-view'; // hub, grammar tree, records, leaderboard
        }

        function openPurrStack() {
            const frame = document.getElementById('purrstack-frame');
            if (frame && !frame.getAttribute('src')) {
                frame.src = frame.dataset.src || 'vocab-tetris-demo.html';
            }
            changeView('purrstack-view');
        }

        /* PurrStack's game-over card asks for the Top 7 board once the run is
           saved. The iframe only accepts same-origin messages, so the reply is
           always posted with the page origin. */
        function purrStackBoardReply(rows, me, guest, error) {
            return {
                type: 'purrstack-board',
                rows: Array.isArray(rows) ? rows : [],
                me: me || '',
                guest: !!guest,
                error: !!error
            };
        }

        function postPurrStackBoard(message) {
            const frame = document.getElementById('purrstack-frame');
            const win = frame && frame.contentWindow;
            if (!win || typeof win.postMessage !== 'function') return false;
            try {
                win.postMessage(message, window.location.origin);
                return true;
            } catch (e) {
                return false;
            }
        }

        /* Fetch the current Top 7 and shape the reply. Shared by the
           game-over submit path and the pre-game peek request so both show
           exactly the same board. Never writes a score. */
        async function fetchPurrStackBoard(me, guest) {
            if (guest) return purrStackBoardReply([], me, true, false);
            try {
                const board = await sb.from('purrstack_leaderboard')
                    .select('user_id,nickname,email,score,words,created_at')
                    .order('score', { ascending: false })
                    .order('words', { ascending: false })
                    .order('created_at', { ascending: true })
                    .limit(7);
                if (board && board.error) throw board.error;
                return purrStackBoardReply((board && board.data) || [], me, false, false);
            } catch (e) {
                console.warn('PurrStack leaderboard not loaded:', e && e.message ? e.message : e);
                return purrStackBoardReply([], me, false, true);
            }
        }

        /* The iframe's header 🏆 Top 7 chip asks for the board before a game.
           This path only reads: it never inserts into purrstack_scores. */
        async function requestPurrStackBoard() {
            const me = currentUser ? currentUser.id : '';
            const guest = !currentUser || isGuestUser() || !!previewStudentForm();
            const reply = await fetchPurrStackBoard(me, guest);
            postPurrStackBoard(reply);
            return reply;
        }

        /* A finished run — solo score or a completed 1v1 match — counts once
           towards the daily practice streak. Starting a run, leaving early or
           peeking at the Top 7 never calls this. */
        function notePurrStackPractice() {
            return recordDailyPractice('PurrStack', { delayMs: 800 });
        }

        async function submitPurrStackScore(data) {
            if (!data) return null;
            const me = currentUser ? currentUser.id : '';
            // Guests and teacher preview accounts never upload, but the iframe
            // still needs a reply so it can hide the rankings.
            if (!currentUser || isGuestUser() || previewStudentForm()) {
                const guestReply = purrStackBoardReply([], me, true, false);
                postPurrStackBoard(guestReply);
                return guestReply;
            }
            const payload = {
                user_id: currentUser.id,
                email: currentUser.email || '',
                nickname: displayName({
                    email: currentUser.email,
                    nickname: (currentUser.user_metadata || {}).full_name
                }),
                score: Math.max(0, Math.round(Number(data.score) || 0)),
                words: Math.max(0, Math.round(Number(data.words) || 0)),
                correct: Math.max(0, Math.round(Number(data.correct) || 0)),
                wrong: Math.max(0, Math.round(Number(data.wrong) || 0)),
                best_combo: Math.max(0, Math.round(Number(data.bestCombo) || 0))
            };
            try {
                const res = await sb.from('purrstack_scores').insert(payload);
                if (res && res.error) {
                    console.warn('PurrStack score not saved:', res.error.message || res.error);
                }
            } catch (e) {
                console.warn('PurrStack score not saved:', e && e.message ? e.message : e);
            }
            const reply = await fetchPurrStackBoard(me, false);
            postPurrStackBoard(reply);
            return reply;
        }

        window.addEventListener('message', function (event) {
            if (event.origin !== window.location.origin) return;
            const data = event.data;
            if (data && data.type === 'purrstack-score') {
                // The run is finished, so it counts as practice even when the
                // guest / preview path skips the upload or the fetch fails.
                Promise.resolve(submitPurrStackScore(data)).catch(function (e) {
                    console.warn('PurrStack score not saved:', e && e.message ? e.message : e);
                }).then(notePurrStackPractice);
            } else if (data && data.type === 'purrstack-board-request') {
                Promise.resolve(requestPurrStackBoard()).catch(function (e) {
                    console.warn('PurrStack leaderboard not loaded:', e && e.message ? e.message : e);
                });
            } else if (data && data.type === 'purrstack-practice') {
                // A finished 1v1 match only counts as practice; it never writes
                // a solo leaderboard row.
                notePurrStackPractice();
            } else if (data && data.type === 'purrstack-hub') {
                // The ranking card's ← Back to Hub. changeView() posts
                // purrstack-pause on the way out, so the game stops cleanly.
                changeView('hub-view');
            }
        });

        function navShouldShow(viewId) {
            if (NAV_HIDDEN_VIEWS.indexOf(viewId) !== -1) return false;
            if (viewId === 'fluency-flap-view') {
                // Lobby / mic / board / result keep the bar; an active run hides
                // it so the HUD is not covered.
                return !window.navFlapPlaying;
            }
            if (viewId === 'wordjump-view') {
                // Show the bar on the intro / pause / game-over screens and
                // during windowed play. Only full screen hides it, because the
                // stage then covers the whole page.
                return !(typeof WJ !== 'undefined' && typeof WJ.fsOn === 'function' && WJ.fsOn());
            }
            if (viewId === 'battle-view') {
                // Lobby, result and the teacher's class live board can use the
                // bar; the student waiting / playing panels cannot.
                const panel = window.navBattlePanel || 'lobby';
                return panel === 'lobby' || panel === 'result' || panel === 'class';
            }
            if (viewId === 'purrfect-survival-view') {
                // Lobby / waiting / result keep the bar. A live race or glass
                // bridge is full-screen and has its own exit.
                return !window.navPurrfectLive;
            }
            return true;
        }

        function updateBottomNav() {
            const nav = document.getElementById('bottom-nav');
            if (!nav) return;
            const app = document.getElementById('app');
            const appOpen = !!(app && app.classList.contains('logged-in'));
            const show = appOpen && navShouldShow(currentView);
            document.body.classList.toggle('has-bottom-nav', show);
            const active = navTabForView(currentView);
            nav.querySelectorAll('[data-nav-view]').forEach(btn => {
                const on = btn.getAttribute('data-nav-view') === active;
                btn.classList.toggle('active', on);
                if (on) btn.setAttribute('aria-current', 'page');
                else btn.removeAttribute('aria-current');
            });
        }

        // --- Daily practice streak -----------------------------------------
        // One flame per consecutive Asia/Hong_Kong calendar day with practice.
        // Signed-in students sync through user_streaks (Supabase), so the flame
        // follows the Gmail account. Guests and teacher previews stay on the
        // browser (sessionStorage) and never share another person's streak.
        const STREAK_PREFIX = 'learniTY_streak:';
        const STREAK_DAY_MS = 24 * 60 * 60 * 1000;
        const STREAK_DEFAULT_CARDS = 3;
        const STREAK_CLOUD_TABLE = 'user_streaks';
        let streakCloudUser = '';
        let streakCloudLoaded = false;
        let streakCloudLoading = null;

        function streakOwner() {
            const form = previewStudentForm();
            if (form) return 'preview:' + form;
            if (isGuestUser()) return 'guest';
            if (currentUser && currentUser.id) return 'user:' + currentUser.id;
            return '';
        }

        function streakStore() {
            return (isGuestUser() || previewStudentForm()) ? sessionStorage : localStorage;
        }

        function normalizeStreakState(parsed) {
            const raw = (parsed && typeof parsed === 'object') ? parsed : {};
            let recent = Array.isArray(raw.recentDays)
                ? raw.recentDays.filter(d => typeof d === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(d)).sort().slice(-14)
                : [];
            const last = typeof raw.last === 'string' ? raw.last : '';
            if (/^\d{4}-\d{2}-\d{2}$/.test(last) && recent.indexOf(last) === -1) {
                recent = recent.concat(last).sort().slice(-14);
            }
            return {
                last: last,
                count: Math.max(0, Number(raw.count) || 0),
                best: Math.max(0, Number(raw.best) || 0),
                cards: raw.cards == null ? STREAK_DEFAULT_CARDS : Math.max(0, Number(raw.cards) || 0),
                firstSeen: typeof raw.firstSeen === 'string' ? raw.firstSeen : '',
                recentDays: recent
            };
        }

        function readStreakState() {
            const owner = streakOwner();
            if (!owner) return null;
            try {
                const parsed = JSON.parse(streakStore().getItem(STREAK_PREFIX + owner) || 'null');
                const base = normalizeStreakState(parsed);
                const state = refreshRepairMonth(base);
                if (state.cards !== base.cards) writeStreakState(state);
                return state;
            } catch (e) {
                return refreshRepairMonth(null);
            }
        }

        function writeStreakState(state) {
            const owner = streakOwner();
            if (!owner) return;
            try { streakStore().setItem(STREAK_PREFIX + owner, JSON.stringify(state)); } catch (e) {}
        }

        function hkYesterdayKey() {
            return hkDayKey(new Date(Date.now() - STREAK_DAY_MS).toISOString());
        }

        // Repair cards are 3 per Hong Kong calendar month. The month is
        // inferred from the last practice day: once that month is over, the
        // balance resets to 3 on the next read / practice.
        function currentStreakMonth() {
            return hkDayKey(new Date().toISOString()).slice(0, 7);
        }

        function refreshRepairMonth(state) {
            const s = normalizeStreakState(state);
            const month = currentStreakMonth();
            const lastMonth = s.last ? s.last.slice(0, 7) : '';
            if (!lastMonth || lastMonth < month) s.cards = STREAK_DEFAULT_CARDS;
            return s;
        }

        function hkDayNumber(key) {
            if (!key || !/^\d{4}-\d{2}-\d{2}$/.test(key)) return NaN;
            const parts = key.split('-').map(Number);
            return Math.floor(Date.UTC(parts[0], parts[1] - 1, parts[2]) / STREAK_DAY_MS);
        }

        // Whole Hong Kong days from `fromKey` to `toKey` (1 = yesterday -> today).
        function streakGapDays(fromKey, toKey) {
            const a = hkDayNumber(fromKey);
            const b = hkDayNumber(toKey);
            if (!Number.isFinite(a) || !Number.isFinite(b)) return NaN;
            return b - a;
        }

        function earliestIso(a, b) {
            if (!a) return b || '';
            if (!b) return a;
            const ta = new Date(a).getTime();
            const tb = new Date(b).getTime();
            if (!Number.isFinite(ta)) return b;
            if (!Number.isFinite(tb)) return a;
            return ta <= tb ? a : b;
        }

        // Effective current streak for a row from user_streaks. A lapsed run
        // can still be repaired with cards, so it stays visible until the gap
        // costs more cards than the student owns.
        function streakCurrentCount(row) {
            if (!row) return 0;
            const count = Number(row.streak_count) || 0;
            if (count <= 0) return 0;
            const last = row.last_practice_date ? String(row.last_practice_date).slice(0, 10) : '';
            if (!last) return 0;
            const gap = streakGapDays(last, hkDayKey(new Date().toISOString()));
            if (gap === 0 || gap === 1) return count;
            const cards = Number(row.repair_cards) || 0;
            return (gap > 1 && (gap - 1) <= cards) ? count : 0;
        }

        function streakSnapshot() {
            const state = readStreakState();
            if (!state) {
                return { count: 0, best: 0, cards: STREAK_DEFAULT_CARDS, firstSeen: '', recentDays: [], practicedToday: false, alive: false, pendingRepair: 0, last: '' };
            }
            const today = hkDayKey(new Date().toISOString());
            const practicedToday = state.last === today;
            const gap = state.last ? streakGapDays(state.last, today) : NaN;
            // A missed day can still be repaired with cards, so keep the flame
            // visible until the gap costs more cards than the student owns.
            const pendingRepair = (Number.isFinite(gap) && gap > 1) ? (gap - 1) : 0;
            const repairable = state.count > 0 && pendingRepair > 0 && pendingRepair <= state.cards;
            const alive = practicedToday || gap === 1 || repairable;
            return {
                count: alive ? state.count : 0,
                best: Math.max(state.best, state.count),
                cards: state.cards,
                firstSeen: state.firstSeen,
                recentDays: state.recentDays,
                practicedToday: practicedToday,
                alive: alive,
                pendingRepair: repairable ? pendingRepair : 0,
                last: state.last
            };
        }

        function updateStreakBadge() {
            const badge = document.getElementById('streak-badge');
            if (!badge) return;
            const snap = streakSnapshot();
            const label = document.getElementById('streak-count');
            if (label) label.innerText = String(snap.count);
            badge.classList.toggle('streak-zero', snap.count === 0);
            const dayWord = snap.count === 1 ? 'day' : 'days';
            badge.setAttribute('aria-label', snap.count
                ? 'Daily practice streak: ' + snap.count + ' ' + dayWord
                : 'Daily practice streak: not started');
            badge.title = snap.count
                ? (snap.practicedToday
                    ? '🔥 ' + snap.count + '-day streak — done for today! ' + snap.cards + ' repair card' + (snap.cards === 1 ? '' : 's') + ' left.'
                    : snap.pendingRepair
                        ? '🔥 ' + snap.count + '-day streak — finish a practice today to spend ' + snap.pendingRepair + ' repair card' + (snap.pendingRepair === 1 ? '' : 's') + '.'
                        : '🔥 ' + snap.count + '-day streak — practise today to keep it alive.')
                : '🔥 Finish any practice today to light your first flame.';
        }

        function showStreakInfo() {
            const snap = streakSnapshot();
            if (!snap.count) {
                updateMascot('🔥 Finish any practice today to light your first streak flame!');
                return;
            }
            if (snap.pendingRepair) {
                updateMascot('🔥 Your ' + snap.count + '-day streak is waiting. Finish a practice today to spend ' + snap.pendingRepair + ' repair card' + (snap.pendingRepair === 1 ? '' : 's') + ' and keep it.');
                return;
            }
            updateMascot(snap.practicedToday
                ? '🔥 ' + snap.count + '-day streak! You already practised today — come back tomorrow to grow it.'
                : '🔥 ' + snap.count + '-day streak. Finish a practice today to keep it alive!');
        }

        function cloudStreakToLocal(row) {
            return normalizeStreakState({
                last: row && row.last_practice_date ? String(row.last_practice_date).slice(0, 10) : '',
                count: row && row.streak_count,
                best: row && row.streak_best,
                cards: row && row.repair_cards,
                firstSeen: row && row.first_seen ? row.first_seen : '',
                recentDays: row && Array.isArray(row.recent_days) ? row.recent_days : []
            });
        }

        function mergeStreakStates(local, cloud) {
            const l = refreshRepairMonth(local);
            const c = refreshRepairMonth(cloud);
            const firstSeen = earliestIso(l.firstSeen, c.firstSeen);
            // Union the recent practice days from both devices, latest 14.
            const recentDays = Array.from(new Set(l.recentDays.concat(c.recentDays))).sort().slice(-14);
            if (!l.last && !c.last) {
                return { last: '', count: 0, best: Math.max(l.best, c.best), cards: Math.min(l.cards, c.cards), firstSeen: firstSeen, recentDays: recentDays };
            }
            if (!l.last) return { last: c.last, count: c.count, best: Math.max(c.best, l.best), cards: Math.min(c.cards, l.cards), firstSeen: firstSeen, recentDays: recentDays };
            if (!c.last) return { last: l.last, count: l.count, best: Math.max(l.best, c.best), cards: Math.min(l.cards, c.cards), firstSeen: firstSeen, recentDays: recentDays };
            if (l.last > c.last) return { last: l.last, count: l.count, best: Math.max(l.best, c.best, l.count), cards: Math.min(l.cards, c.cards), firstSeen: firstSeen, recentDays: recentDays };
            if (c.last > l.last) return { last: c.last, count: c.count, best: Math.max(c.best, l.best, c.count), cards: Math.min(c.cards, l.cards), firstSeen: firstSeen, recentDays: recentDays };
            return {
                last: l.last,
                count: Math.max(l.count, c.count),
                best: Math.max(l.best, c.best, l.count, c.count),
                cards: Math.min(l.cards, c.cards),
                firstSeen: firstSeen,
                recentDays: recentDays
            };
        }

        async function earliestActivityIso(uid) {
            const dates = [];
            try {
                const a = await sb.from('dictation_results')
                    .select('created_at').eq('user_id', uid)
                    .order('created_at', { ascending: true }).limit(1);
                if (!a.error && a.data && a.data[0] && a.data[0].created_at) dates.push(a.data[0].created_at);
            } catch (e) {}
            try {
                const b = await sb.from('wj_scores')
                    .select('created_at').eq('user_id', uid)
                    .order('created_at', { ascending: true }).limit(1);
                if (!b.error && b.data && b.data[0] && b.data[0].created_at) dates.push(b.data[0].created_at);
            } catch (e) {}
            return dates.reduce((best, d) => earliestIso(best, d), '');
        }

        // Reads this student's row once per sign-in and merges it with the local
        // mirror. Safe to call repeatedly; the in-flight promise is reused.
        async function loadCloudStreak(force) {
            if (!canUseCloud() || previewStudentForm()) return null;
            const uid = currentUser && currentUser.id;
            if (!uid) return null;
            if (!force && streakCloudUser === uid && streakCloudLoaded) return readStreakState();
            if (!force && streakCloudLoading && streakCloudUser === uid) return streakCloudLoading;
            streakCloudUser = uid;
            streakCloudLoaded = false;
            streakCloudLoading = (async () => {
                try {
                    let { data, error } = await sb.from(STREAK_CLOUD_TABLE)
                        .select('streak_count,streak_best,last_practice_date,repair_cards,first_seen,recent_days')
                        .eq('user_id', uid)
                        .maybeSingle();
                    // Older installs may not have recent_days yet; keep the
                    // rest of the streak working until the SQL is re-run.
                    if (error && /recent_days|column .* does not exist|42703|PGRST204/i.test(String(error.message || ''))) {
                        const fallback = await sb.from(STREAK_CLOUD_TABLE)
                            .select('streak_count,streak_best,last_practice_date,repair_cards,first_seen')
                            .eq('user_id', uid)
                            .maybeSingle();
                        data = fallback.data;
                        error = fallback.error;
                    }
                    if (error) throw error;
                    if (!currentUser || currentUser.id !== uid) return null;
                    let row = data;
                    if (!row) {
                        const firstSeen = await earliestActivityIso(uid);
                        row = {
                            user_id: uid,
                            email: currentUser.email,
                            nickname: cleanLoginNickname(currentUser.email, currentUser.user_metadata?.full_name || currentUser.email.split('@')[0]),
                            streak_count: 0,
                            streak_best: 0,
                            last_practice_date: null,
                            repair_cards: STREAK_DEFAULT_CARDS,
                            first_seen: firstSeen || null,
                            recent_days: [],
                            updated_at: new Date().toISOString()
                        };
                        const inserted = await sb.from(STREAK_CLOUD_TABLE).upsert(row, { onConflict: 'user_id' });
                        if (inserted.error) {
                            if (/recent_days|column .* does not exist|42703|PGRST204/i.test(String(inserted.error.message || ''))) {
                                const legacy = Object.assign({}, row);
                                delete legacy.recent_days;
                                const retry = await sb.from(STREAK_CLOUD_TABLE).upsert(legacy, { onConflict: 'user_id' });
                                if (retry.error) throw retry.error;
                                row = legacy;
                            } else {
                                throw inserted.error;
                            }
                        }
                    }
                    if (!currentUser || currentUser.id !== uid) return null;
                    const merged = mergeStreakStates(readStreakState(), cloudStreakToLocal(row));
                    writeStreakState(merged);
                    streakCloudLoaded = true;
                    updateStreakBadge();
                    return merged;
                } catch (e) {
                    console.warn('Streak cloud unavailable:', e.message || e);
                    // The local mirror still works, so nothing on screen breaks.
                    streakCloudLoaded = true;
                    updateStreakBadge();
                    return readStreakState();
                } finally {
                    streakCloudLoading = null;
                }
            })();
            return streakCloudLoading;
        }

        function saveCloudStreak(state) {
            if (!canUseCloud() || previewStudentForm() || !currentUser) return;
            const row = {
                user_id: currentUser.id,
                email: currentUser.email,
                nickname: cleanLoginNickname(currentUser.email, currentUser.user_metadata?.full_name || currentUser.email.split('@')[0]),
                streak_count: state.count,
                streak_best: state.best,
                last_practice_date: state.last || null,
                repair_cards: state.cards,
                first_seen: state.firstSeen || null,
                recent_days: state.recentDays || [],
                updated_at: new Date().toISOString()
            };
            sb.from(STREAK_CLOUD_TABLE).upsert(row, { onConflict: 'user_id' }).then(({ error }) => {
                if (error && /recent_days|column .* does not exist|42703|PGRST204/i.test(String(error.message || ''))) {
                    // Older table without recent_days: save the rest.
                    const legacy = Object.assign({}, row);
                    delete legacy.recent_days;
                    sb.from(STREAK_CLOUD_TABLE).upsert(legacy, { onConflict: 'user_id' }).then(({ error: retryError }) => {
                        if (retryError) console.warn('Streak cloud save failed:', retryError.message);
                        else {
                            bumpFriendStreaks();
                            recordStreakAchievements(state.best);
                        }
                    });
                    return;
                }
                if (error) console.warn('Streak cloud save failed:', error.message);
                else {
                    bumpFriendStreaks();
                    recordStreakAchievements(state.best);
                }
            });
        }

        // Both users must have practised today before a mutual friend streak
        // can grow. The RPC checks both rows and is a no-op otherwise.
        function bumpFriendStreaks() {
            if (!canUseCloud() || previewStudentForm() || !currentUser) return;
            try {
                sb.rpc('bump_friend_streaks').then(() => {}, () => {});
            } catch (e) {}
        }

        // Milestones 7 / 14 / 21 / 28 / 35 … and the personal-best record.
        // The RPC is idempotent and also backfills older milestones.
        function recordStreakAchievements(best) {
            if (!canUseCloud() || previewStudentForm() || !currentUser) return;
            try {
                sb.rpc('record_streak_achievements', {
                    p_best: Math.max(0, Number(best) || 0)
                }).then(() => {}, () => {});
            } catch (e) {}
        }

        // Called from every "finished a practice" hook. Only the first finished
        // practice of a Hong Kong calendar day extends the streak. If a day was
        // missed, repair cards bridge the gap while the student still has enough.
        function recordDailyPractice(source, options) {
            const owner = streakOwner();
            if (!owner) return { extended: false, count: 0 };
            // Wait for the cloud row once per sign-in, otherwise a fresh device
            // would look like a new student and reset the streak.
            if (canUseCloud() && !previewStudentForm() && !streakCloudLoaded) {
                loadCloudStreak().then(() => recordDailyPractice(source, options));
                return { extended: false, pending: true, count: 0 };
            }
            const state = readStreakState();
            const today = hkDayKey(new Date().toISOString());
            if (state.last === today) {
                return { extended: false, count: state.count, best: state.best, cards: state.cards, repaired: 0, today: today, recentDays: state.recentDays };
            }
            const gap = state.last ? streakGapDays(state.last, today) : NaN;
            const delay = Math.max(0, Number(options && options.delayMs) || 0);
            const sourceName = source || '';
            // A repair card is never spent silently: ask the student first.
            // The streak stays untouched until they choose.
            if (state.count > 0 && Number.isFinite(gap) && gap > 1 && (gap - 1) <= state.cards) {
                const ask = function () {
                    showRepairPrompt({
                        need: gap - 1,
                        cards: state.cards,
                        count: state.count,
                        best: state.best,
                        today: today,
                        source: sourceName
                    });
                };
                if (delay > 0) setTimeout(ask, delay);
                else ask();
                return { extended: false, pendingRepair: true, count: state.count, cards: state.cards, today: today };
            }
            let count = 1;
            let cards = state.cards;
            let repaired = 0;
            if (state.last && gap === 1) {
                count = Math.max(1, state.count + 1);
            }
            return commitStreakDay(state, today, count, cards, repaired, sourceName, delay);
        }

        /* Write the new streak day and show the "You made it!" card. Used by
           both the direct path and the repair-card prompt. */
        function commitStreakDay(state, today, count, cards, repaired, source, delay) {
            const next = {
                last: today,
                count: count,
                best: Math.max(state.best, count),
                cards: cards,
                firstSeen: state.firstSeen || new Date().toISOString(),
                recentDays: state.recentDays.concat(today).filter((d, i, a) => a.indexOf(d) === i).sort().slice(-14)
            };
            writeStreakState(next);
            saveCloudStreak(next);
            updateStreakBadge();
            const info = {
                count: count,
                best: next.best,
                cards: next.cards,
                repaired: repaired,
                fresh: count === 1 && !repaired,
                source: source || ''
            };
            const wait = Math.max(0, Number(delay) || 0);
            if (wait > 0) setTimeout(() => showStreakPopup(info), wait);
            else showStreakPopup(info);
            return { extended: true, count: count, best: next.best, cards: next.cards, repaired: repaired, today: today, recentDays: next.recentDays };
        }

        /* -------- repair-card prompt -------- */
        let repairPromptInfo = null;

        function showRepairPrompt(info) {
            repairPromptInfo = info;
            const old = document.getElementById('streak-repair-prompt');
            if (old) old.remove();
            const need = Math.max(1, Number(info.need) || 1);
            const cards = Math.max(0, Number(info.cards) || 0);
            const count = Math.max(1, Number(info.count) || 1);
            const popup = document.createElement('div');
            popup.id = 'streak-repair-prompt';
            popup.className = 'streak-popup';
            popup.setAttribute('role', 'dialog');
            popup.setAttribute('aria-modal', 'true');
            popup.setAttribute('aria-labelledby', 'streak-repair-title');
            popup.innerHTML = `
                <div class="streak-popup-card">
                    <div class="streak-popup-flame" aria-hidden="true">🔥</div>
                    <h2 id="streak-repair-title" class="streak-popup-title">Keep your streak?</h2>
                    <p class="streak-popup-count"><span aria-hidden="true">🔥</span> ${count} days</p>
                    <p class="streak-popup-line">You missed ${need} day${need === 1 ? '' : 's'}. Use ${need} repair card${need === 1 ? '' : 's'} to keep your streak going?</p>
                    <p class="streak-popup-cards">🛟 ${cards} repair card${cards === 1 ? '' : 's'} available</p>
                    <button type="button" class="streak-popup-btn" onclick="useRepairCards()">🛟 Use ${need} repair card${need === 1 ? '' : 's'}</button>
                    <button type="button" class="streak-popup-btn streak-popup-btn-quiet" onclick="declineRepairCards()">Start a new streak</button>
                </div>`;
            ['pointerdown', 'pointerup', 'pointermove', 'touchstart', 'touchmove', 'click'].forEach(type => {
                popup.addEventListener(type, event => event.stopPropagation());
            });
            streakPopupHost().appendChild(popup);
            const btn = popup.querySelector('.streak-popup-btn');
            if (btn && btn.focus) btn.focus({ preventScroll: true });
        }

        function closeRepairPrompt() {
            const el = document.getElementById('streak-repair-prompt');
            if (el) el.remove();
        }

        function useRepairCards() {
            const info = repairPromptInfo;
            if (!info) return;
            repairPromptInfo = null;
            closeRepairPrompt();
            const state = readStreakState();
            const need = Math.max(1, Number(info.need) || 1);
            const cards = Math.max(0, state.cards - need);
            commitStreakDay(state, info.today, Math.max(1, state.count + 1), cards, need, info.source, 0);
        }

        function declineRepairCards() {
            const info = repairPromptInfo;
            if (!info) return;
            repairPromptInfo = null;
            closeRepairPrompt();
            const state = readStreakState();
            commitStreakDay(state, info.today, 1, state.cards, 0, info.source, 0);
        }

        function streakPopupKeydown(event) {
            if (event.key === 'Escape') closeStreakPopup();
        }

        /* -------- "Nudge your friends?" after the streak card -------- */
        let streakNudgePromise = null;
        let streakNudgeOfferedDay = '';
        let streakNudgeSent = false;

        function streakNudgeAvailable() {
            return canUseCloud() && !isGuestUser() && !previewStudentForm() && !isTeacherAccount();
        }

        function prepareStreakNudge() {
            if (!streakNudgeAvailable()) { streakNudgePromise = null; return; }
            const today = hkDayKey(new Date().toISOString());
            if (streakNudgeOfferedDay === today) { streakNudgePromise = null; return; }
            streakNudgePromise = (async function () {
                try {
                    const { data, error } = await sb.rpc('friend_overview');
                    if (error) throw error;
                    const rows = Array.isArray(data) ? data : (data ? [data] : []);
                    // Only mutual friends who have not finished a practice today.
                    return rows.filter(r => r && r.mutual && !r.practiced_today).length;
                } catch (e) {
                    return 0;
                }
            })();
        }

        function offerStreakNudgeAfterPopup() {
            const pending = streakNudgePromise;
            if (!pending) return;
            setTimeout(function () {
                pending.then(function (n) {
                    if (!(Number(n) > 0)) return;
                    const today = hkDayKey(new Date().toISOString());
                    if (streakNudgeOfferedDay === today) return;
                    if (document.getElementById('streak-popup') || document.getElementById('streak-nudge')) return;
                    streakNudgeOfferedDay = today;
                    streakNudgeSent = false;
                    showStreakNudgePrompt(Number(n));
                }).catch(function () {});
            }, 350);
        }

        function showStreakNudgePrompt(count) {
            const n = Math.max(1, Number(count) || 1);
            const old = document.getElementById('streak-nudge');
            if (old) old.remove();
            const el = document.createElement('div');
            el.id = 'streak-nudge';
            el.className = 'streak-popup';
            el.setAttribute('role', 'dialog');
            el.setAttribute('aria-modal', 'true');
            el.setAttribute('aria-labelledby', 'streak-nudge-title');
            el.innerHTML = `
                <div class="streak-popup-card">
                    <div class="streak-popup-flame" aria-hidden="true">💛</div>
                    <h2 id="streak-nudge-title" class="streak-popup-title">Nudge your friends?</h2>
                    <p class="streak-popup-line">${n} mutual friend${n === 1 ? '' : 's'} ${n === 1 ? 'has' : 'have'} not practised today. Send a reminder to keep their streak — don't give up!</p>
                    <p class="streak-popup-cards">They will see it in their 🔔 bell.</p>
                    <p id="streak-nudge-error" class="streak-popup-source streak-nudge-error hidden"></p>
                    <button type="button" class="streak-popup-btn" onclick="sendStreakNudge()">💛 Nudge ${n} friend${n === 1 ? '' : 's'}</button>
                    <button type="button" class="streak-popup-btn streak-popup-btn-quiet" onclick="closeStreakNudgePrompt()">Not now</button>
                </div>`;
            el.addEventListener('click', event => {
                if (event.target === el) closeStreakNudgePrompt();
            });
            ['pointerdown', 'pointerup', 'pointermove', 'touchstart', 'touchmove', 'click'].forEach(type => {
                el.addEventListener(type, event => event.stopPropagation());
            });
            streakPopupHost().appendChild(el);
            const btn = el.querySelector('.streak-popup-btn');
            if (btn && btn.focus) btn.focus({ preventScroll: true });
        }

        function closeStreakNudgePrompt() {
            const el = document.getElementById('streak-nudge');
            if (el) el.remove();
        }

        async function sendStreakNudge() {
            if (streakNudgeSent) return;
            const el = document.getElementById('streak-nudge');
            if (!el) return;
            const card = el.querySelector('.streak-popup-card');
            const btn = el.querySelector('.streak-popup-btn');
            const err = document.getElementById('streak-nudge-error');
            streakNudgeSent = true;
            if (btn) { btn.disabled = true; btn.innerText = 'Sending…'; }
            if (err) { err.classList.add('hidden'); err.innerText = ''; }
            let sent = 0;
            try {
                if (!streakNudgeAvailable()) throw new Error('NOT_SIGNED_IN');
                const { data, error } = await sb.rpc('nudge_streak_friends');
                if (error) throw error;
                sent = Math.max(0, Number(data) || 0);
            } catch (e) {
                streakNudgeSent = false;
                if (btn) { btn.disabled = false; btn.innerText = 'Try again'; }
                if (err) {
                    err.classList.remove('hidden');
                    err.innerText = 'Could not send the nudge. Ask your teacher to run supabase/friend_nudges.sql.';
                }
                return;
            }
            if (!card) return;
            card.innerHTML = sent > 0
                ? '<div class="streak-popup-flame" aria-hidden="true">💛</div>' +
                  '<h2 class="streak-popup-title">Nudge sent!</h2>' +
                  '<p class="streak-popup-line">' + sent + ' friend' + (sent === 1 ? '' : 's') +
                  ' got a reminder to keep going. 💛</p>' +
                  '<button type="button" class="streak-popup-btn" onclick="closeStreakNudgePrompt()">Nice</button>'
                : '<div class="streak-popup-flame" aria-hidden="true">💛</div>' +
                  '<h2 class="streak-popup-title">All done!</h2>' +
                  '<p class="streak-popup-line">Your friends already practised today — no nudge needed.</p>' +
                  '<button type="button" class="streak-popup-btn" onclick="closeStreakNudgePrompt()">Nice</button>';
            setTimeout(function () {
                const still = document.getElementById('streak-nudge');
                if (still) still.remove();
            }, 1800);
        }

        function closeStreakPopup() {
            const popup = document.getElementById('streak-popup');
            if (!popup) return;
            popup.remove();
            document.removeEventListener('keydown', streakPopupKeydown);
            offerStreakNudgeAfterPopup();
        }

        function streakPopupHost() {
            // Native fullscreen renders only the fullscreen element's subtree,
            // so a race/Word Jump popup has to live inside it to be seen.
            const fs = document.fullscreenElement || document.webkitFullscreenElement;
            return (fs && fs.appendChild) ? fs : document.body;
        }

        /* -------- streak chime (WebAudio, iPhone-friendly) -------- */
        let streakAudioCtx = null;

        function streakAudio() {
            if (streakAudioCtx) return streakAudioCtx;
            try {
                const Ctx = window.AudioContext || window.webkitAudioContext;
                if (!Ctx) return null;
                streakAudioCtx = new Ctx();
            } catch (e) {
                streakAudioCtx = null;
            }
            return streakAudioCtx;
        }

        /* Creating/resuming on the first tap makes a later game-over chime
           (no direct gesture) audible on iOS. */
        function unlockStreakAudio() {
            const ctx = streakAudio();
            if (!ctx) return;
            if (ctx.state === 'suspended' && ctx.resume) {
                try { ctx.resume().catch(() => {}); } catch (e) {}
            }
        }

        function playStreakChime() {
            const ctx = streakAudio();
            if (!ctx) return;
            const fire = function () {
                try {
                    const now = ctx.currentTime;
                    // Soft low "dong"…
                    const osc = ctx.createOscillator();
                    const gain = ctx.createGain();
                    osc.type = 'sine';
                    osc.frequency.setValueAtTime(240, now);
                    osc.frequency.exponentialRampToValueAtTime(120, now + 0.18);
                    gain.gain.setValueAtTime(0.0001, now);
                    gain.gain.exponentialRampToValueAtTime(0.18, now + 0.015);
                    gain.gain.exponentialRampToValueAtTime(0.0001, now + 0.28);
                    osc.connect(gain);
                    gain.connect(ctx.destination);
                    osc.start(now);
                    osc.stop(now + 0.3);
                    // …with a small bell sparkle on top.
                    const bell = ctx.createOscillator();
                    const bellGain = ctx.createGain();
                    bell.type = 'triangle';
                    bell.frequency.setValueAtTime(520, now);
                    bellGain.gain.setValueAtTime(0.0001, now);
                    bellGain.gain.exponentialRampToValueAtTime(0.06, now + 0.01);
                    bellGain.gain.exponentialRampToValueAtTime(0.0001, now + 0.12);
                    bell.connect(bellGain);
                    bellGain.connect(ctx.destination);
                    bell.start(now);
                    bell.stop(now + 0.13);
                } catch (e) {}
            };
            if (ctx.state === 'suspended' && ctx.resume) {
                try {
                    const p = ctx.resume();
                    if (p && p.then) p.then(fire).catch(() => {});
                    else fire();
                } catch (e) {}
            } else {
                fire();
            }
        }

        document.addEventListener('pointerdown', unlockStreakAudio, { once: true, passive: true });

        function showStreakPopup(info) {
            const existing = document.getElementById('streak-popup');
            if (existing) existing.remove();
            const count = Math.max(1, Number(info && info.count) || 1);
            const source = (info && info.source) ? String(info.source) : '';
            const fresh = !!(info && info.fresh);
            const repaired = Math.max(0, Number(info && info.repaired) || 0);
            const cards = Math.max(0, Number(info && info.cards) || 0);
            prepareStreakNudge();
            const dayWord = count === 1 ? 'day' : 'days';
            const vibeSupported = typeof navigator.vibrate === 'function';
            const teacherNote = (count > 1 && typeof isAdmin === 'function' && isAdmin())
                ? `<p class="streak-popup-source">📳 ${vibeSupported ? 'Vibration API available — phones only' : 'No web vibration here (iPhone Safari does not support it)'}</p>`
                : '';
            const line = repaired
                ? 'Repair card used — your flame is still alive!'
                : fresh
                    ? 'Your first flame is lit. Finish a practice tomorrow to make it two.'
                    : count === 2
                        ? 'Two days in a row — the flame is growing!'
                        : count >= 7
                            ? count + ' days in a row. That is a proper bonfire!'
                            : count + ' days in a row — keep the fire alive!';
            const popup = document.createElement('div');
            popup.id = 'streak-popup';
            popup.className = 'streak-popup';
            popup.setAttribute('role', 'dialog');
            popup.setAttribute('aria-modal', 'true');
            popup.setAttribute('aria-labelledby', 'streak-popup-title');
            popup.innerHTML = `
                <div class="streak-popup-card">
                    <div class="streak-popup-flame" aria-hidden="true">🔥</div>
                    <h2 id="streak-popup-title" class="streak-popup-title">You made it!</h2>
                    <p class="streak-popup-count"><span aria-hidden="true">🔥</span> ${count} ${dayWord}</p>
                    <p class="streak-popup-line">${escapeHtml(line)}</p>
                    ${repaired ? `<p class="streak-popup-repair">🛟 ${repaired} repair card${repaired === 1 ? '' : 's'} used</p>` : ''}
                    <p class="streak-popup-cards">🛟 ${cards} repair card${cards === 1 ? '' : 's'} left</p>
                    ${source ? `<p class="streak-popup-source">${escapeHtml(source)} complete</p>` : ''}
                    ${teacherNote}
                    <button type="button" class="streak-popup-btn" onclick="closeStreakPopup()">Keep going!</button>
                </div>`;
            popup.addEventListener('click', event => {
                if (event.target === popup) closeStreakPopup();
            });
            // The popup can sit inside #wj-stage during fullscreen; stop the
            // game's pointer handlers from treating a tap on it as steering.
            ['pointerdown', 'pointerup', 'pointermove', 'touchstart', 'touchmove', 'click'].forEach(type => {
                popup.addEventListener(type, event => event.stopPropagation());
            });
            streakPopupHost().appendChild(popup);
            document.addEventListener('keydown', streakPopupKeydown);
            const btn = popup.querySelector('.streak-popup-btn');
            if (btn && btn.focus) btn.focus({ preventScroll: true });
            // Haptic tap when a live streak continues. Android / Chrome use
            // navigator.vibrate; iOS Safari ignores it, so the card also does a
            // short visual shake there (and for anyone with vibration off).
            if (count > 1) {
                const card = popup.querySelector('.streak-popup-card');
                if (card && card.classList) card.classList.add('haptic');
                playStreakChime();
                if (vibeSupported) {
                    try { navigator.vibrate([70, 40, 70, 40, 130]); } catch (e) {}
                }
            }
        }
        function isGuestUser() { return !!guestSession; }
        function isTeacherAccount() { return !isGuestUser() && currentUser && currentUser.email === ADMIN_EMAIL; }
        const PREVIEW_FORM_KEY = 'learniTY_preview_form';
        let previewStudentFormValue = '';
        function isAdmin() { return isTeacherAccount() && !previewStudentForm(); }

        // Open QuizzyKitty in the right mode: teacher preview / students get
        // the join screen, the teacher gets the host setup.
        function openQuizzyKitty(event) {
            if (event && event.preventDefault) event.preventDefault();
            const preview = previewStudentForm();
            let query = '';
            if (preview) query = '?as=student&preview=' + encodeURIComponent(preview);
            else if (isAdmin()) query = '?as=teacher';
            else query = '?as=student';
            window.open('/quizzykitty-demo.html' + query, '_blank', 'noopener');
        }
        function isSignedIn() { return isGuestUser() || !!currentUser; }
        function canUseCloud() { return !isGuestUser() && !!currentUser; }

        function hasGuestSessionFlag() {
            try { return sessionStorage.getItem(GUEST_SESSION_KEY) === '1'; } catch (e) { return false; }
        }
        function writeGuestSessionFlag() {
            try { sessionStorage.setItem(GUEST_SESSION_KEY, '1'); } catch (e) {}
        }
        function clearGuestSessionFlag() {
            try {
                sessionStorage.removeItem(GUEST_SESSION_KEY);
                // The usage session key belongs to the finished guest session;
                // a new password sign-in starts a fresh one anyway.
                sessionStorage.removeItem(GUEST_SESSION_KEY_ID);
            } catch (e) {}
        }

        // --- Guest tracking (teacher dashboard only) ---
        // Guests are never written to student_logins, scores or leaderboards.
        // A random session key (sessionStorage, one per guest tab) links the
        // login row and the usage rows for that tab together in guest_logins /
        // guest_usage, which only the teacher can read.
        const GUEST_SESSION_KEY_ID = 'learniTY_guest_session_key';

        function guestSessionKey(fresh) {
            try {
                let key = fresh ? null : sessionStorage.getItem(GUEST_SESSION_KEY_ID);
                if (!key) {
                    key = 'g-' + Date.now().toString(36) + '-' + Math.random().toString(36).slice(2, 10);
                    sessionStorage.setItem(GUEST_SESSION_KEY_ID, key);
                }
                return key;
            } catch (e) {
                return 'g-' + Date.now().toString(36) + '-' + Math.random().toString(36).slice(2, 10);
            }
        }

        // Rolling retention window for guest browsing records.
        // Deliberately a rolling last 24 hours (now - 24h), NOT an
        // Asia/Hong_Kong calendar day: the database deletes anything older
        // (prune_guest_records() in supabase/guest_tracking.sql and the
        // incremental supabase/guest_tracking_prune.sql), so the dashboard
        // window must use exactly the same cutoff.
        const GUEST_RETENTION_MS = 24 * 60 * 60 * 1000;

        function guestRetentionCutoffMs(now) {
            const base = (now == null) ? Date.now() : Number(now);
            return (Number.isFinite(base) ? base : Date.now()) - GUEST_RETENTION_MS;
        }

        function guestCutoffIso(now) {
            return new Date(guestRetentionCutoffMs(now)).toISOString();
        }

        function isWithinGuestLogWindow(value, now) {
            if (value == null || value === '') return false;
            const t = new Date(value).getTime();
            return Number.isFinite(t) && t >= guestRetentionCutoffMs(now);
        }

        // Keep only rows inside the rolling 24-hour window. Used by the
        // dashboard query (.gte) and again when rendering, so a stale row
        // that somehow comes back from the database is never displayed.
        function filterGuestRecords(rows, field, now) {
            return (rows || []).filter(r => r && isWithinGuestLogWindow(r[field], now));
        }

        // One row per successful password entry. Called only from
        // signInAsGuest — a refresh that restores the session from
        // sessionStorage goes through startGuestSession() without this.
        function recordGuestLogin() {
            try {
                sb.rpc('record_guest_login', {
                    p_session_key: guestSessionKey(true),
                    p_user_agent: navigator.userAgent
                }).then(({ error }) => {
                    if (error) console.warn('Guest login record failed:', error.message);
                });
            } catch (e) { /* tracking is optional — never block the game */ }
        }

        // Fire-and-forget usage row. Safe to call even if
        // supabase/guest_tracking.sql has not been run yet.
        function recordGuestUsage(feature, detail) {
            if (!guestSession) return;
            try {
                sb.rpc('record_guest_usage', {
                    p_session_key: guestSessionKey(false),
                    p_feature: feature || '',
                    p_detail: detail || null
                }).then(({ error }) => {
                    if (error) console.warn('Guest usage record failed:', error.message);
                });
            } catch (e) { /* tracking is optional — never block the game */ }
        }

        // Year groups. Add a form here (id must be F + the year, e.g. F5) and
        // every dropdown, display-name parser, grouping, and the old-browser
        // migration follow this list.
        const FORM_LEVELS = [
            { id: 'F3', label: 'F3' },
            { id: 'F4', label: 'F4' },
            { id: 'F6', label: 'F6' }
        ];
        const FORM_STORAGE_KEY = 'student_form_level';
        const FORM_CLAIMED_BY_KEY = 'student_form_claimed_by';

        function normalizeForm(raw) {
            const compact = String(raw || '').toUpperCase().replace(/[^A-Z0-9]/g, '');
            const hit = FORM_LEVELS.find(f => f.id.toUpperCase().replace(/[^A-Z0-9]/g, '') === compact);
            return hit ? hit.id : '';
        }

        function formLabel(id) {
            const hit = FORM_LEVELS.find(f => f.id === id);
            return hit ? hit.label : (id || 'Unassigned');
        }

        function previewStudentForm() {
            return normalizeForm(previewStudentFormValue);
        }
        function readPreviewForm() {
            try { return normalizeForm(sessionStorage.getItem(PREVIEW_FORM_KEY)); } catch (e) { return ''; }
        }
        function writePreviewForm(form) {
            try {
                if (form) sessionStorage.setItem(PREVIEW_FORM_KEY, form);
                else sessionStorage.removeItem(PREVIEW_FORM_KEY);
            } catch (e) {}
        }
        function paintPreviewBanner() {
            const banner = document.getElementById('preview-banner');
            const text = document.getElementById('preview-banner-text');
            const form = previewStudentForm();
            if (banner) banner.classList.toggle('hidden', !form);
            if (text && form) text.textContent = 'You are previewing the ' + form + ' student account.';
            const card = document.getElementById('hub-preview-entry');
            if (card) card.classList.toggle('hidden', !isTeacherAccount() || !!form);
        }
        function applyStudentPreview(form, goHub) {
            previewStudentFormValue = normalizeForm(form) || '';
            writePreviewForm(previewStudentFormValue);
            if (previewStudentFormValue) {
                myFormValue = previewStudentFormValue;
                myFormLoaded = true;
                ownFormPersisted = true;
            } else {
                myFormValue = '';
                myFormLoaded = false;
                ownFormPersisted = false;
            }
            if (typeof adoptErrorBookUser === 'function') adoptErrorBookUser();
            paintPreviewBanner();
            updateAuthUI();
            if (goHub) changeView('hub-view');
        }
        function enterStudentPreview(formId) {
            const form = normalizeForm(formId);
            if (!isTeacherAccount() || !form) return;
            applyStudentPreview(form, true);
            updateMascot('Previewing the ' + form + ' student account. Press Exit preview to return.');
        }
        function exitStudentPreview() {
            applyStudentPreview('', true);
            updateMascot('Back to the teacher account.');
        }
        function restoreStudentPreview() {
            if (!isTeacherAccount()) {
                previewStudentFormValue = '';
                paintPreviewBanner();
                return;
            }
            const saved = readPreviewForm();
            previewStudentFormValue = saved;
            if (saved) {
                myFormValue = saved;
                myFormLoaded = true;
                ownFormPersisted = true;
            }
            paintPreviewBanner();
        }

        // Derive form (and class 班別) only from the student's displayed
        // login name — Google full_name, stored as nickname on student_logins
        // and on teacher list rows. Never use the email local-part: school
        // logins look like s231014@…, whose first digit is an admission year,
        // not the form.
        //
        // Assign F3/F4/F6 only when the displayed name clearly provides a
        // class/form code at the start, e.g. "4C 16 Lai Ka Lok 黎嘉樂",
        // "3A 08 Chan Tai Man", "6D 21 Wong", or "Form 4C …". A name with
        // no class code, such as "Liu Chun Ming", stays Unassigned. A stray
        // 3, 4 or 6 later in a name, student number or year is ignored.
        function formFromClassCodeAtStart(text) {
            const empty = { form: '', classId: '' };
            const raw = String(text || '').trim();
            if (!raw) return empty;
            const m = /^(?:form\s*|f\.?\s*)?([346])([a-z])(?=$|[^a-z])/i.exec(raw);
            if (!m) return empty;
            const digit = m[1];
            const letter = m[2].toUpperCase();
            const form = normalizeForm('F' + digit);
            if (!form) return empty;
            return { form, classId: digit + letter };
        }

        // Some allowlisted Google accounts carry their mail-domain label in
        // the display name, e.g. "lam ka ho wbss" for t44@wbss.edu.hk. That
        // trailing token is part of the account, not the student's name, so
        // drop it before the name is recorded or shown anywhere.
        const NICKNAME_KEEP_DOMAIN = new Set(['gmail', 'hotmail', 'outlook', 'yahoo', 'icloud', 'me', 'live', 'msn']);

        function cleanLoginNickname(email, nickname) {
            const name = String(nickname == null ? '' : nickname).replace(/\s+/g, ' ').trim();
            if (!name) return '';
            const domain = String(email == null ? '' : email).split('@')[1] || '';
            const label = domain.split('.')[0].trim().toLowerCase();
            if (!label || NICKNAME_KEEP_DOMAIN.has(label)) return name;
            const words = name.split(' ');
            // Never reduce a name to nothing: "wbss" on its own stays.
            if (words.length < 2) return name;
            if (words[words.length - 1].toLowerCase() !== label) return name;
            return words.slice(0, -1).join(' ').trim() || name;
        }

        // A real Google / on-screen name, not an email or email local-part
        // fallback such as s231014.
        function displayedLoginName(email, nickname) {
            const name = String(nickname || '').trim();
            if (!name) return '';
            const em = String(email || '').trim();
            const local = em.split('@')[0].trim();
            if (em && name.toLowerCase() === em.toLowerCase()) return '';
            if (local && name.toLowerCase() === local.toLowerCase()) return '';
            return cleanLoginNickname(em, name);
        }

        function parseDisplayNameFormClass(nickname) {
            return formFromClassCodeAtStart(nickname);
        }

        function nicknameOfEmail(email, nickname) {
            const fromRow = displayedLoginName(email, nickname);
            if (fromRow) return fromRow;
            const key = String(email || '').toLowerCase();
            return displayedLoginName(email, formDirectory.nicknames.get(key));
        }

        let formOverrides = new Map();
        let formDirRequest = 0;
        let formDirectory = { byEmail: new Map(), nicknames: new Map(), sources: new Map(), loaded: false, missing: false, error: '', pending: null };
        let formSaveSeq = 0;

        function isMissingSchema(message) {
            return /does not exist|Could not find|42703|42P01|PGRST204|PGRST202|PGRST20|schema cache/i.test(message || '');
        }

        function formOfEmail(email, nickname) {
            const key = String(email || '').toLowerCase();
            // Other teachers on the test allowlist are normal Unassigned
            // users, even if their Google display name contains a class code.
            if (isForcedUnassignedEmail(key)) return '';
            if (formOverrides.has(key)) return formOverrides.get(key) || '';
            const parsed = parseDisplayNameFormClass(nicknameOfEmail(email, nickname)).form || '';
            const stored = formDirectory.byEmail.get(key) || '';
            const source = formDirectory.sources.get(key) || '';
            // Teacher dropdown always wins. An automatic or unknown stored
            // form (for example Liu Chun Ming wrongly saved as F6) is ignored
            // unless the displayed name itself still has a class code.
            if (source === 'teacher') return stored || '';
            return parsed;
        }

        function classOfEmail(email, nickname) {
            const parsed = parseDisplayNameFormClass(nicknameOfEmail(email, nickname));
            if (!parsed.classId) return '';
            if (parsed.form && formOfEmail(email, nickname) !== parsed.form) return '';
            return parsed.classId;
        }

        function classBadge(email, nickname) {
            const klass = classOfEmail(email, nickname);
            if (!klass) return '';
            return `<span class="ml-2 text-[10px] font-bold px-2 py-0.5 rounded-full bg-orange-100 text-orange-600">${escapeHtml(klass)}</span>`;
        }

        function formSections() {
            return FORM_LEVELS.map(f => ({ id: f.id, label: f.label })).concat([{ id: '', label: 'Unassigned' }]);
        }

        function groupRowsByForm(rows, emailOf) {
            const getEmail = emailOf || (r => r && r.email);
            const buckets = new Map(formSections().map(s => [s.id, []]));
            (rows || []).forEach(r => {
                const id = formOfEmail(getEmail(r), r && r.nickname) || '';
                if (!buckets.has(id)) buckets.set(id, []);
                buckets.get(id).push(r);
            });
            return formSections().map(s => ({ id: s.id, label: s.label, rows: buckets.get(s.id) || [] }));
        }

        const adminFormOpen = {};

        function adminFormKey(scope, formId) {
            return String(scope || '') + '::' + (formId || 'unassigned');
        }

        function isAdminFormOpen(scope, formId) {
            return !!adminFormOpen[adminFormKey(scope, formId)];
        }

        function setAdminFormOpen(scope, formId, open) {
            const id = formId || 'unassigned';
            adminFormOpen[adminFormKey(scope, id)] = !!open;
            const root = document.querySelector('[data-form-scope="' + scope + '"][data-form-group="' + id + '"]');
            if (!root) return;
            const body = root.querySelector('.admin-form-body');
            if (body) body.classList.toggle('hidden', !open);
            const plus = root.querySelector('.admin-form-expand');
            const minus = root.querySelector('.admin-form-collapse');
            if (plus) {
                plus.classList.toggle('bg-orange-500', !open);
                plus.classList.toggle('text-white', !open);
                plus.classList.toggle('bg-orange-100', !!open);
                plus.classList.toggle('text-orange-600', !!open);
                plus.setAttribute('aria-pressed', (!open).toString());
            }
            if (minus) {
                minus.classList.toggle('bg-orange-500', !!open);
                minus.classList.toggle('text-white', !!open);
                minus.classList.toggle('bg-orange-100', !open);
                minus.classList.toggle('text-orange-600', !open);
                minus.setAttribute('aria-pressed', (!!open).toString());
            }
        }

        function adminFormToggleButtons(scope, formId, label, open) {
            const id = formId || 'unassigned';
            const safeScope = escapeHtml(scope);
            const safeId = escapeHtml(id);
            const safeLabel = escapeHtml(label);
            const plusCls = !open ? 'bg-orange-500 text-white' : 'bg-orange-100 text-orange-600';
            const minusCls = open ? 'bg-orange-500 text-white' : 'bg-orange-100 text-orange-600';
            return `<span class="inline-flex items-center gap-1 ml-1">
                <button type="button" class="admin-form-expand w-7 h-7 rounded-full font-bold text-base leading-none ${plusCls} hover:bg-orange-500 hover:text-white transition-colors" aria-label="Expand ${safeLabel}" aria-pressed="${!open ? 'true' : 'false'}" onclick="event.stopPropagation(); setAdminFormOpen('${safeScope}','${safeId}',true)">+</button>
                <button type="button" class="admin-form-collapse w-7 h-7 rounded-full font-bold text-base leading-none ${minusCls} hover:bg-orange-500 hover:text-white transition-colors" aria-label="Collapse ${safeLabel}" aria-pressed="${open ? 'true' : 'false'}" onclick="event.stopPropagation(); setAdminFormOpen('${safeScope}','${safeId}',false)">-</button>
            </span>`;
        }

        function renderFormSections(groups, renderRows, options) {
            const opts = options || {};
            const hasAny = (groups || []).some(g => g.rows.length);
            if (!hasAny) return opts.emptyAll || '<p class="text-gray-400 text-center py-10">No records yet.</p>';
            return (groups || []).map(g => {
                if (!g.rows.length && !g.id) return '';
                const body = g.rows.length
                    ? renderRows(g.rows, g)
                    : `<p class="text-gray-400 text-center py-4">${opts.emptyForm || 'No students in this form yet.'}</p>`;
                const tone = g.id ? 'bg-orange-100 text-orange-600' : 'bg-gray-100 text-gray-500';
                const groupId = g.id || 'unassigned';
                const collapsible = !!(opts.collapsible && opts.scope);
                const open = collapsible && isAdminFormOpen(opts.scope, groupId);
                const toggles = collapsible ? adminFormToggleButtons(opts.scope, groupId, g.label, open) : '';
                const wrapped = collapsible
                    ? `<div class="admin-form-body${open ? '' : ' hidden'}">${body}</div>`
                    : body;
                const scopeAttr = collapsible ? ` data-form-scope="${escapeHtml(opts.scope)}"` : '';
                return `<section class="mt-8 first:mt-0" data-form-group="${escapeHtml(groupId)}"${scopeAttr}>
                    <h4 class="text-lg font-bold text-gray-600 mb-3 flex items-center gap-2 flex-wrap">
                        <span class="px-3 py-1 rounded-full ${tone}">${escapeHtml(g.label)}</span>
                        <span class="text-sm font-bold text-gray-400">${g.rows.length}</span>
                        ${toggles}
                    </h4>
                    ${wrapped}
                </section>`;
            }).join('');
        }

        function answersForForm(rows, players, formId) {
            const list = rows || [];
            const ids = new Set();
            (players || []).forEach(p => {
                if (p.user_id && (formOfEmail(p.email, p.nickname) || '') === (formId || '')) ids.add(p.user_id);
            });
            return list.filter(r => ids.has(r.user_id));
        }

        function syncFormSetupNote() {
            const note = document.getElementById('form-setup-note');
            if (!note) return;
            if (!isAdmin() || !formDirectory.loaded || !formDirectory.missing) {
                note.classList.add('hidden');
                note.innerHTML = '';
                return;
            }
            note.classList.remove('hidden');
            note.innerHTML = 'Form assignments are not saved yet. Run <code>supabase/student_forms.sql</code> in the Supabase SQL editor, then refresh. Until then, students are still grouped from the class code in their displayed login name, but the form dropdown cannot be saved.';
        }

        function formAssignControl(email, nickname) {
            if (!isAdmin() || !email) return '';
            const current = formOfEmail(email, nickname);
            const opts = [`<option value="">—</option>`].concat(FORM_LEVELS.map(f =>
                `<option value="${f.id}"${current === f.id ? ' selected' : ''}>${escapeHtml(f.label)}</option>`
            )).join('');
            return `<select aria-label="Form for ${escapeHtml(email)}" title="Set form" onclick="event.stopPropagation()" class="text-xs font-bold rounded-full border-2 border-gray-200 px-2 py-1 bg-white text-gray-700" data-email="${encodeURIComponent(email)}" onchange="assignStudentForm(decodeURIComponent(this.getAttribute('data-email')), this.value)">${opts}</select>`;
        }

        function formBadge(email, nickname) {
            const id = formOfEmail(email, nickname);
            const klass = classOfEmail(email, nickname);
            const label = id ? (klass ? formLabel(id) + ' · ' + klass : formLabel(id)) : '—';
            const cls = id ? 'bg-orange-100 text-orange-600' : 'bg-gray-100 text-gray-400';
            return `<span class="ml-2 text-[10px] font-bold px-2 py-0.5 rounded-full ${cls}">${escapeHtml(label)}</span>`;
        }

        function ensureFormDirectory(force) {
            if (formDirectory.loaded && !force) return Promise.resolve(formDirectory);
            if (formDirectory.pending && !force) return formDirectory.pending;
            const req = ++formDirRequest;
            formDirectory.loaded = false;
            formDirectory.pending = (async () => {
                try {
                    let res = await sb.from('student_logins').select('user_id, email, form, form_source, nickname');
                    let formColumnMissing = false;
                    let sourceColumnMissing = false;
                    if (res.error && isMissingSchema(res.error.message)) {
                        const retryForm = await sb.from('student_logins').select('user_id, email, form, nickname');
                        if (!retryForm.error) {
                            res = retryForm;
                            sourceColumnMissing = true;
                        } else if (isMissingSchema(retryForm.error.message)) {
                            const retry = await sb.from('student_logins').select('user_id, email, nickname');
                            if (!retry.error) {
                                res = retry;
                                formColumnMissing = true;
                                sourceColumnMissing = true;
                            }
                        }
                    }
                    if (req !== formDirRequest) return formDirectory;
                    if (res.error) {
                        formDirectory.missing = isMissingSchema(res.error.message);
                        formDirectory.error = res.error.message;
                        if (formDirectory.missing) {
                            formDirectory.byEmail = new Map();
                            formDirectory.nicknames = new Map();
                            formDirectory.sources = new Map();
                        }
                    } else {
                        const map = new Map();
                        const nicks = new Map();
                        const sources = new Map();
                        (res.data || []).forEach(row => {
                            const email = String(row.email || '').toLowerCase();
                            if (!email) return;
                            if (!formColumnMissing) map.set(email, normalizeForm(row.form));
                            if (!sourceColumnMissing) {
                                const src = String(row.form_source || '').trim().toLowerCase();
                                if (src) sources.set(email, src);
                            }
                            const nick = String(row.nickname || '').trim();
                            if (nick) nicks.set(email, nick);
                        });
                        formOverrides.forEach((value, email) => {
                            map.set(email, value);
                            sources.set(email, value ? 'teacher' : '');
                        });
                        formDirectory.byEmail = map;
                        formDirectory.nicknames = nicks;
                        formDirectory.sources = sources;
                        formDirectory.missing = formColumnMissing;
                        formDirectory.error = '';
                    }
                    formDirectory.loaded = true;
                    syncFormSetupNote();
                } catch (e) {
                    if (req === formDirRequest) {
                        formDirectory.error = e.message || String(e);
                        formDirectory.loaded = true;
                        syncFormSetupNote();
                    }
                } finally {
                    if (req === formDirRequest) formDirectory.pending = null;
                }
                return formDirectory;
            })();
            return formDirectory.pending;
        }

        function refreshTeacherSurfaces() {
            syncFormSetupNote();
            const admin = document.getElementById('admin-view');
            if (admin && !admin.classList.contains('hidden')) {
                renderAdminDashboard();
                renderGrammarAdmin();
                renderLoginAdmin();
                renderBattleAdmin();
                renderWordJumpAdmin();
            }
            const lb = document.getElementById('leaderboard-view');
            if (lb && !lb.classList.contains('hidden')) renderLeaderboard();
            const klass = document.getElementById('battle-class');
            if (klass && !klass.classList.contains('hidden') && battleRoom) {
                battleBreakdownLoadedFor = null;
                battleRenderClassHost();
            }
        }

        async function assignStudentForm(email, value) {
            if (!isAdmin()) return;
            const canonical = value ? normalizeForm(value) : '';
            if (value && !canonical) return;
            const key = String(email || '').toLowerCase();
            if (!key) return;
            const seq = ++formSaveSeq;
            const prev = formOverrides.has(key) ? formOverrides.get(key) : (formDirectory.byEmail.get(key) || '');
            const prevSource = formDirectory.sources.get(key) || '';
            formOverrides.set(key, canonical);
            formDirectory.byEmail.set(key, canonical);
            formDirectory.sources.set(key, canonical ? 'teacher' : '');
            refreshTeacherSurfaces();
            const { error } = await sb.rpc('set_student_form', { p_email: email, p_form: canonical });
            if (seq !== formSaveSeq) return;
            if (error) {
                console.warn('set_student_form failed:', error.message);
                formOverrides.set(key, prev);
                formDirectory.byEmail.set(key, prev);
                formDirectory.sources.set(key, prevSource);
                refreshTeacherSurfaces();
                updateMascot(isMissingSchema(error.message)
                    ? 'Form saving is not set up yet. Run supabase/student_forms.sql in the SQL editor.'
                    : 'Could not save that form. Please try again.');
            }
        }

        // Fill student_logins.form from a class code in the displayed login
        // name (Google full_name / name). Never guess from the email, and
        // never upload an old localStorage form. An empty p_form asks
        // claim_own_form to release a previous automatic claim only
        // (supabase/student_forms_source.sql); a teacher dropdown value is
        // left alone. Skip the teacher account.
        async function claimSavedForm(user) {
            if (!user || !user.email || user.email === ADMIN_EMAIL) return;
            if (isForcedUnassignedEmail(user.email)) {
                const { error } = await sb.rpc('claim_own_form', { p_form: '' });
                if (error) console.warn('Form clear failed:', error.message);
                return;
            }
            const nick = user.user_metadata?.full_name || user.user_metadata?.name || '';
            const fromName = parseDisplayNameFormClass(displayedLoginName(user.email, nick)).form || '';
            const { error } = await sb.rpc('claim_own_form', { p_form: fromName });
            if (error) {
                console.warn('Form claim failed:', error.message);
            }
        }

        function signInWithGoogle() {
            sb.auth.signInWithOAuth({
                provider: "google",
                options: {
                    redirectTo: window.location.origin,
                    // No hd hint: the allowlisted test accounts are outside
                    // the school domain. isAllowedLoginEmail() is the real gate.
                    queryParams: { prompt: "select_account" }
                }
            });
        }

        function endGuestSession() {
            guestSession = false;
            clearGuestSessionFlag();
        }

        function startGuestSession(fresh) {
            guestSession = true;
            writeGuestSessionFlag();
            // Only a fresh password sign-in counts as a login; restoring the
            // session from sessionStorage (page refresh) does not.
            if (fresh) recordGuestLogin();
            loginRecorded = true;
            myFormValue = '';
            myFormLoaded = true;
            ownFormPersisted = false;
            updateAuthUI();
            adoptErrorBookUser();
            if (sheetCategoriesReady) renderCategories();
            else if (!sheetCategoriesLoading) loadAllCategoriesFromSheet();
            showApp();
            updateMascot("Guest mode: you can use all of Dictation Master and play Word Jump. Leaderboards stay off.");
        }

        function signInAsGuest(event) {
            if (event) event.preventDefault();
            const input = document.getElementById('guest-password');
            const err = document.getElementById('guest-login-error');
            const typed = String(input && input.value || '').trim();
            if (typed !== GUEST_PASSWORD) {
                if (err) {
                    err.classList.remove('hidden');
                    err.innerText = 'That guest password is not right.';
                }
                return;
            }
            if (input) input.value = '';
            if (err) { err.classList.add('hidden'); err.innerText = ''; }
            startGuestSession(true);
        }

        async function signOut() {
            endGuestSession();
            previewStudentFormValue = '';
            writePreviewForm('');
            if (currentUser) {
                currentUser = null;
                try { await sb.auth.signOut(); } catch (e) {}
            }
            loginRecorded = false;
            myFormValue = '';
            myFormLoaded = false;
            ownFormPersisted = false;
            streakCloudUser = '';
            streakCloudLoaded = false;
            streakCloudLoading = null;
            paintPreviewBanner();
            adoptErrorBookUser();
            updateAuthUI();
            showLogin();
        }

        function updateAuthUI() {
            const btn = document.getElementById('auth-btn');
            const nickname = document.getElementById('auth-nickname');
            const adminBtn = document.getElementById('admin-hub-entry');
            const previewCard = document.getElementById('hub-preview-entry');
            const lbCard = document.getElementById('hub-leaderboard-entry');
            const recCard = document.getElementById('hub-records-entry');
            if (isGuestUser()) {
                if (btn) { btn.innerText = 'Logout'; btn.onclick = signOut; }
                if (nickname) nickname.innerText = 'Guest';
                if (adminBtn) adminBtn.classList.add('hidden');
                if (previewCard) previewCard.classList.add('hidden');
                if (lbCard) lbCard.classList.add('hidden');
                if (recCard) recCard.classList.add('hidden');
                paintPreviewBanner();
                updateStreakBadge();
                updateNotificationBadge();
                return;
            }
            if (lbCard) lbCard.classList.remove('hidden');
            if (recCard) recCard.classList.remove('hidden');
            if (currentUser) {
                const name = cleanLoginNickname(currentUser.email,
                    currentUser.user_metadata?.full_name || currentUser.email.split('@')[0]);
                const form = previewStudentForm();
                if (btn) { btn.innerText = 'Logout'; btn.onclick = signOut; }
                if (nickname) nickname.innerText = form ? (form + ' preview') : name;
                if (adminBtn) adminBtn.classList.toggle('hidden', !isAdmin());
                if (previewCard) previewCard.classList.toggle('hidden', !isTeacherAccount() || !!form);
            } else {
                if (adminBtn) adminBtn.classList.add('hidden');
                if (previewCard) previewCard.classList.add('hidden');
                if (nickname) nickname.innerText = '';
            }
            paintPreviewBanner();
            updateStreakBadge();
            updateNotificationBadge();
        }

        function isPurrfectSurvivalDemo() {
            try {
                if (typeof PS !== 'undefined' && PS && typeof PS.isDemoMode === 'function' && PS.isDemoMode()) return true;
            } catch (e) { /* ignore */ }
            return /(?:\?|&)psdemo=1(?:&|$)/.test(String((typeof location !== 'undefined' && location.search) || ''));
        }

        function showApp() {
            // The public Purr-fect Survival demo boots without login. Auth
            // session events must not bounce the iframe to the Hub or
            // uncover the login screen.
            if (isPurrfectSurvivalDemo()) {
                document.body.classList.add('ps-demo-mode');
                const loginEl = document.getElementById('login-view');
                if (loginEl) loginEl.style.display = 'none';
                const appEl = document.getElementById('app');
                if (appEl) appEl.classList.add('logged-in');
                return;
            }
            const app = document.getElementById('app');
            const login = document.getElementById('login-view');
            const alreadyOpen = !!(app && app.classList.contains('logged-in') && login && login.style.display === 'none');
            if (login) login.style.display = 'none';
            if (app) app.classList.add('logged-in');
            // Token refresh / repeated SIGNED_IN events used to bounce the
            // current panel back to the Hub, so the teacher had to click in again
            // while adding New Vocab words (and students lost their place too).
            if (!alreadyOpen) changeView('hub-view');
            else updateBottomNav();
            updateStreakBadge();
            // Cross-device streak: fetch once per sign-in. The local mirror is
            // already showing, so a slow / missing table never blocks the app.
            if (canUseCloud() && !previewStudentForm()) {
                loadCloudStreak();
                updateNotificationBadge();
                if (!notifTimer) notifTimer = setInterval(updateNotificationBadge, 60000);
                // Users who follow nobody get a bell suggestion after login.
                if (typeof refreshFriendSuggestionNotif === 'function') {
                    setTimeout(refreshFriendSuggestionNotif, 1600);
                }
                // Load owned skins / Paws for the store and cat customizers.
                if (typeof loadStoreState === 'function') setTimeout(loadStoreState, 400);
            }
            syncHomeMusic(currentView);
            updateHomeMusicButton();
            syncMeStoreMusic(currentView);
            updateMeStoreMusicButton();
            setTimeout(maybeShowFriendAnnouncement, 1000);
        }

        function showLogin() {
            if (isPurrfectSurvivalDemo()) {
                document.body.classList.add('ps-demo-mode');
                const loginEl = document.getElementById('login-view');
                if (loginEl) loginEl.style.display = 'none';
                const appEl = document.getElementById('app');
                if (appEl) appEl.classList.add('logged-in');
                return;
            }
            const pawsBtn = document.getElementById('mascot-paws-btn');
            if (pawsBtn) pawsBtn.classList.add('hidden');
            document.getElementById('app').classList.remove('logged-in');
            document.getElementById('login-view').style.display = '';
            updateBottomNav();
            syncHomeMusic('login-view');
            updateHomeMusicButton();
            pauseMeStoreMusic();
            updateMeStoreMusicButton();
            if (notifTimer) { clearInterval(notifTimer); notifTimer = 0; }
            const bell = document.getElementById('notif-btn');
            if (bell) bell.classList.add('hidden');
            const popup = document.getElementById('notif-popup');
            if (popup) popup.classList.add('hidden');
        }

        // --- Notifications (new follower / achievement like) ---
        // Reads go through security-definer RPCs in supabase/friends.sql.
        // Until that file is run the bell simply stays hidden.
        let notifTimer = 0;
        let notifLoading = false;
        let notifPopup = null;
        let notifKeydownBound = false;

        function notificationsAvailable() {
            return canUseCloud() && !previewStudentForm() && !isGuestUser();
        }

        async function updateNotificationBadge() {
            const btn = document.getElementById('notif-btn');
            if (!btn) return;
            if (!notificationsAvailable()) {
                btn.classList.add('hidden');
                return;
            }
            if (notifLoading) return;
            notifLoading = true;
            try {
                const { data, error } = await sb.rpc('unread_notification_count');
                if (error) {
                    btn.classList.add('hidden');
                    return;
                }
                btn.classList.remove('hidden');
                const dbCount = Math.max(0, Number(data) || 0);
                const localCount = (typeof friendSuggestionUnreadCount === 'function')
                    ? Math.max(0, Number(friendSuggestionUnreadCount()) || 0)
                    : 0;
                const n = dbCount + localCount;
                const badge = document.getElementById('notif-count');
                if (badge) {
                    badge.innerText = n > 99 ? '99+' : String(n);
                    badge.classList.toggle('hidden', n <= 0);
                }
                btn.setAttribute('aria-label', n ? n + ' unread notification' + (n === 1 ? '' : 's') : 'Notifications');
            } catch (e) {
                btn.classList.add('hidden');
            } finally {
                notifLoading = false;
            }
        }

        function ensureNotifPopup() {
            if (notifPopup) return notifPopup;
            notifPopup = document.createElement('div');
            notifPopup.id = 'notif-popup';
            notifPopup.className = 'notif-popup hidden';
            notifPopup.innerHTML =
                '<div class="notif-backdrop" onclick="closeNotifications()"></div>' +
                '<div class="notif-card" role="dialog" aria-modal="true" aria-labelledby="notif-title">' +
                '<div class="flex items-center justify-between gap-3 mb-2">' +
                '<h3 id="notif-title" class="text-xl font-bold text-orange-700">🔔 Notifications</h3>' +
                '<button type="button" onclick="closeNotifications()" class="px-3 py-2 rounded-xl bg-orange-50 text-orange-700 font-bold" aria-label="Close notifications">✕</button>' +
                '</div><div id="notif-list"></div></div>';
            document.body.appendChild(notifPopup);
            if (!notifKeydownBound) {
                notifKeydownBound = true;
                document.addEventListener('keydown', event => {
                    if (event.key === 'Escape') closeNotifications();
                });
            }
            return notifPopup;
        }

        function notifRowHTML(n) {
            if (n.kind === 'market') {
                return '<div class="notif-row' + (n.read_at ? '' : ' unread') + '">' +
                    '<span class="notif-icon" aria-hidden="true">🛒</span>' +
                    '<div class="min-w-0"><p class="font-bold text-gray-700 text-sm"><b>' +
                    escapeHtml(n.actor_name || 'LearniTY Market') + '</b></p>' +
                    '<p class="text-xs text-gray-500">' + escapeHtml(n.message || 'Market update') + '</p>' +
                    '<p class="text-[10px] text-gray-400 mt-1">' + timeAgo(n.created_at) + '</p></div></div>';
            }
            if (n.kind === 'nudge') {
                return '<div class="notif-row' + (n.read_at ? '' : ' unread') + '">' +
                    '<span class="notif-icon" aria-hidden="true">💛</span>' +
                    '<div class="min-w-0"><p class="font-bold text-gray-700 text-sm"><b>' +
                    escapeHtml(n.actor_name || 'A friend') + '</b></p>' +
                    '<p class="text-xs text-gray-500">' +
                    escapeHtml(n.message || 'Keep your streak alive — don\u2019t give up!') + '</p>' +
                    '<p class="text-[10px] text-gray-400 mt-1">' + timeAgo(n.created_at) + '</p></div></div>';
            }
            if (n.kind === 'suggestion') {
                const uid = escapeHtml(n.user_id || '');
                return '<div class="notif-row' + (n.read_at ? '' : ' unread') + '">' +
                    '<span class="notif-icon" aria-hidden="true">💡</span>' +
                    '<div class="min-w-0 flex-1"><p class="font-bold text-gray-700 text-sm">Suggested friend</p>' +
                    '<p class="text-xs text-gray-500"><b>' + escapeHtml(n.actor_name || 'A classmate') + '</b>' +
                    (n.message ? ' · ' + escapeHtml(n.message) : '') + '</p>' +
                    '<button type="button" class="notif-suggest-btn" onclick="followSuggestedFromNotif(\'' + uid + '\')">➕ Follow</button>' +
                    '<p class="text-[10px] text-gray-400 mt-1">' + timeAgo(n.created_at) + '</p></div></div>';
            }
            if (n.kind === 'announcement') {
                return '<div class="notif-row' + (n.read_at ? '' : ' unread') + '">' +
                    '<span class="notif-icon" aria-hidden="true">📣</span>' +
                    '<div class="min-w-0"><p class="font-bold text-gray-700 text-sm"><b>' +
                    escapeHtml(n.actor_name || 'LearniTY') + '</b></p>' +
                    '<p class="text-xs text-gray-500">' + escapeHtml(n.message || '') + '</p>' +
                    '<p class="text-[10px] text-gray-400 mt-1">' + timeAgo(n.created_at) + '</p></div></div>';
            }
            const actor = escapeHtml(n.actor_name || 'Someone');
            let what;
            if (n.kind === 'like') {
                const nDays = Number(n.achievement_value) || 0;
                what = 'liked your ' + (n.achievement_kind === 'record'
                    ? 'personal best (' + nDays + (nDays === 1 ? ' day)' : ' days)')
                    : nDays + '-day streak');
            } else {
                what = 'started following you';
            }
            return '<div class="notif-row' + (n.read_at ? '' : ' unread') + '">' +
                '<span class="notif-icon" aria-hidden="true">' + (n.kind === 'like' ? '❤️' : '🐱') + '</span>' +
                '<div class="min-w-0"><p class="font-bold text-gray-700 text-sm"><b>' + actor + '</b> ' + what + '</p>' +
                '<p class="text-xs text-gray-400">' + timeAgo(n.created_at) + '</p></div></div>';
        }

        async function toggleNotifications() {
            if (!notificationsAvailable()) return;
            const popup = ensureNotifPopup();
            if (!popup.classList.contains('hidden')) {
                closeNotifications();
                return;
            }
            popup.classList.remove('hidden');
            const list = document.getElementById('notif-list');
            if (list) list.innerHTML = '<p class="text-sm font-bold text-gray-400 py-3">Loading…</p>';
            try {
                const { data, error } = await sb.rpc('friend_notification_feed');
                if (error) throw error;
                const rows = Array.isArray(data) ? data : (data ? [data] : []);
                const localNotif = (typeof readFriendSuggestionNotif === 'function')
                    ? readFriendSuggestionNotif()
                    : null;
                const localHTML = (localNotif && !localNotif.read) ? notifRowHTML(localNotif) : '';
                const dbHTML = rows.map(notifRowHTML).join('');
                if (list) {
                    list.innerHTML = (localHTML + dbHTML)
                        ? localHTML + dbHTML
                        : '<p class="text-sm font-bold text-gray-400 py-4">No notifications yet. New followers and likes will appear here.</p>';
                }
                if (typeof markFriendSuggestionNotifRead === 'function') markFriendSuggestionNotifRead();
                sb.rpc('mark_notifications_read').then(() => updateNotificationBadge(), () => {});
                const badge = document.getElementById('notif-count');
                if (badge) badge.classList.add('hidden');
            } catch (e) {
                if (list) list.innerHTML = '<p class="text-sm font-bold text-gray-400 py-4">Notifications need supabase/friends.sql in the Supabase SQL editor.</p>';
            }
        }

        function closeNotifications() {
            if (notifPopup) notifPopup.classList.add('hidden');
        }

        // --- One-time "new friends" announcement ---------------------------
        // This is an in-app announcement on the next visit, not an OS push
        // notification. Real Web Push needs VAPID keys + a sender + the user
        // granting permission, which is a separate opt-in flow.
        const FRIEND_ANNOUNCE_KEY = 'learniTY_friend_announce_v1';
        let friendAnnounceShown = false;

        function maybeShowFriendAnnouncement(force) {
            if (friendAnnounceShown && !force) return;
            if (!force && (!canUseCloud() || previewStudentForm() || isGuestUser())) return;
            if (document.getElementById('friend-announce')) return;
            try {
                if (!force && localStorage.getItem(FRIEND_ANNOUNCE_KEY) === '1') return;
            } catch (e) {}
            friendAnnounceShown = true;
            if (!force) {
                try { localStorage.setItem(FRIEND_ANNOUNCE_KEY, '1'); } catch (e) {}
            }
            const wrap = document.createElement('div');
            wrap.id = 'friend-announce';
            wrap.className = 'friend-announce';
            wrap.innerHTML =
                '<div class="friend-announce-backdrop" onclick="closeFriendAnnouncement()"></div>' +
                '<div class="friend-announce-card" role="dialog" aria-modal="true" aria-labelledby="friend-announce-title">' +
                '<div class="text-center mb-2"><div class="text-6xl" aria-hidden="true">💛</div>' +
                '<h3 id="friend-announce-title" class="text-2xl font-bold text-orange-600">New: friends &amp; friend streaks</h3>' +
                '<p class="text-sm text-gray-500 font-bold mb-1">You can now connect with classmates inside LearniTY.</p></div>' +
                '<div class="friend-announce-feature"><span class="friend-announce-emoji" aria-hidden="true">💛</span>' +
                '<div><p class="font-bold text-gray-700">Add friends</p>' +
                '<p class="text-xs text-gray-500">Me → Friends: follow a classmate by school email, open their profile, and see their streak.</p></div></div>' +
                '<div class="friend-announce-feature"><span class="friend-announce-emoji" aria-hidden="true">🔥</span>' +
                '<div><p class="font-bold text-gray-700">Friend streak</p>' +
                '<p class="text-xs text-gray-500">Finish a practice on the same Hong Kong day as a friend to grow a shared flame. You get 3 repair cards each month.</p></div></div>' +
                '<div class="friend-announce-feature"><span class="friend-announce-emoji" aria-hidden="true">🔔</span>' +
                '<div><p class="font-bold text-gray-700">Stay in the loop</p>' +
                '<p class="text-xs text-gray-500">The bell shows new followers and likes on your streak achievements.</p></div></div>' +
                '<div class="flex gap-2 flex-wrap justify-center mt-4">' +
                '<button type="button" class="btn-paw" onclick="friendAnnounceFindFriends()">💛 Find friends</button>' +
                '<button type="button" class="px-4 py-3 bg-orange-100 text-orange-700 rounded-xl font-bold text-sm" onclick="friendAnnouncePractice()">Start practising</button>' +
                '<button type="button" class="px-4 py-3 bg-gray-100 text-gray-600 rounded-xl font-bold text-sm" onclick="closeFriendAnnouncement()">Got it</button>' +
                '</div></div>';
            document.body.appendChild(wrap);
        }

        function closeFriendAnnouncement() {
            const el = document.getElementById('friend-announce');
            if (el) el.remove();
        }

        function friendAnnounceFindFriends() {
            closeFriendAnnouncement();
            if (typeof profileShowOwn === 'function') profileShowOwn();
            setTimeout(() => {
                const card = document.getElementById('profile-friends-card');
                if (card) card.scrollIntoView({ block: 'center', behavior: 'auto' });
            }, 300);
        }

        function friendAnnouncePractice() {
            closeFriendAnnouncement();
            changeView('home-view');
        }

        // --- Home page background music ----------------------------------
        // Plays only on the Hub. The first tap/keypress retries if the browser
        // blocked the initial autoplay. The 3.8MB file is not precached by the
        // service worker; it is fetched (and cached) on the first play.
        const HOME_MUSIC_KEY = 'learniTY_home_music';
        let homeMusic = null;
        let homeMusicEnabled = (() => {
            try { return localStorage.getItem(HOME_MUSIC_KEY) !== '0'; } catch (e) { return true; }
        })();
        let homeMusicGestureArmed = false;

        function ensureHomeMusic() {
            if (homeMusic) return homeMusic;
            try {
                homeMusic = new Audio('/music/homepage_music.mp3');
                homeMusic.loop = true;
                homeMusic.volume = 0.28;
                homeMusic.preload = 'none';
            } catch (e) {
                homeMusic = null;
            }
            return homeMusic;
        }

        function armHomeMusicGesture() {
            if (homeMusicGestureArmed) return;
            homeMusicGestureArmed = true;
            const tryPlay = () => {
                document.removeEventListener('pointerdown', tryPlay);
                document.removeEventListener('keydown', tryPlay);
                homeMusicGestureArmed = false;
                if (homeMusicEnabled && homeMusicView()) startHomeMusic();
            };
            document.addEventListener('pointerdown', tryPlay);
            document.addEventListener('keydown', tryPlay);
        }

        // Dictation pages keep the music, but the quiz itself does not.
        const HOME_MUSIC_VIEWS = ['hub-view', 'home-view', 'sub-category-view', 'word-list-view', 'error-book-view'];

        function homeMusicView() {
            const app = document.getElementById('app');
            // The login page also gets the music; autoplay is retried on the
            // first tap/keypress.
            if (!app || !app.classList.contains('logged-in')) return true;
            return HOME_MUSIC_VIEWS.indexOf(currentView) !== -1;
        }

        function startHomeMusic() {
            if (!homeMusicEnabled || !homeMusicView()) return;
            const audio = ensureHomeMusic();
            if (!audio) return;
            try {
                const p = audio.play();
                if (p && p.catch) p.catch(() => armHomeMusicGesture());
            } catch (e) {
                armHomeMusicGesture();
            }
        }

        function pauseHomeMusic() {
            if (homeMusic) {
                try { homeMusic.pause(); } catch (e) {}
            }
        }

        function syncHomeMusic(viewId) {
            const app = document.getElementById('app');
            const loggedIn = !!(app && app.classList.contains('logged-in'));
            if (!loggedIn) {
                startHomeMusic();
                return;
            }
            if (HOME_MUSIC_VIEWS.indexOf(viewId) !== -1) startHomeMusic();
            else pauseHomeMusic();
        }

        function updateHomeMusicButton() {
            const btn = document.getElementById('home-music-btn');
            if (!btn) return;
            const app = document.getElementById('app');
            const loggedIn = !!(app && app.classList.contains('logged-in'));
            const show = !loggedIn || HOME_MUSIC_VIEWS.indexOf(currentView) !== -1;
            btn.classList.toggle('hidden', !show);
            // The login page has no bottom tab bar, so the button sits lower.
            btn.classList.toggle('on-login', !loggedIn);
            // Keep the last card / button row clear of the floating toggle.
            document.body.classList.toggle('has-music-fab', loggedIn && show && currentView !== 'hub-view');
            btn.innerText = homeMusicEnabled ? '🔊' : '🔇';
            btn.setAttribute('aria-label', homeMusicEnabled ? 'Mute home music' : 'Play home music');
            btn.title = homeMusicEnabled ? 'Mute home music' : 'Play home music';
        }

        function toggleHomeMusic() {
            homeMusicEnabled = !homeMusicEnabled;
            try { localStorage.setItem(HOME_MUSIC_KEY, homeMusicEnabled ? '1' : '0'); } catch (e) {}
            updateHomeMusicButton();
            if (!homeMusicEnabled) pauseHomeMusic();
            else if (homeMusicView()) startHomeMusic();
        }

        /* -------- Me / Store music (separate track) -------- */
        const ME_STORE_MUSIC_KEY = 'ME_STORE_MUSIC';
        const ME_STORE_MUSIC_VIEWS = ['profile-view', 'store-view'];
        let meStoreMusic = null;
        let meStoreMusicEnabled = (() => {
            try { return localStorage.getItem(ME_STORE_MUSIC_KEY) !== '0'; } catch (e) { return true; }
        })();
        let meStoreMusicGestureArmed = false;

        function ensureMeStoreMusic() {
            if (meStoreMusic) return meStoreMusic;
            try {
                meStoreMusic = new Audio('/music/ME_STORE_MUSIC.mp3');
                meStoreMusic.loop = true;
                meStoreMusic.volume = 0.28;
                meStoreMusic.preload = 'none';
            } catch (e) { meStoreMusic = null; }
            return meStoreMusic;
        }

        function meStoreMusicView() {
            const app = document.getElementById('app');
            if (!app || !app.classList.contains('logged-in')) return false;
            return ME_STORE_MUSIC_VIEWS.indexOf(currentView) !== -1;
        }

        function armMeStoreMusicGesture() {
            if (meStoreMusicGestureArmed) return;
            meStoreMusicGestureArmed = true;
            const tryPlay = () => {
                document.removeEventListener('pointerdown', tryPlay);
                document.removeEventListener('keydown', tryPlay);
                meStoreMusicGestureArmed = false;
                if (meStoreMusicEnabled && meStoreMusicView()) startMeStoreMusic();
            };
            document.addEventListener('pointerdown', tryPlay);
            document.addEventListener('keydown', tryPlay);
        }

        function startMeStoreMusic() {
            if (!meStoreMusicEnabled || !meStoreMusicView()) return;
            const audio = ensureMeStoreMusic();
            if (!audio) return;
            try {
                const p = audio.play();
                if (p && p.catch) p.catch(() => armMeStoreMusicGesture());
            } catch (e) { armMeStoreMusicGesture(); }
        }

        function pauseMeStoreMusic() {
            if (!meStoreMusic) return;
            try { meStoreMusic.pause(); } catch (e) {}
        }

        function syncMeStoreMusic(viewId) {
            if (!meStoreMusicGestureArmed && meStoreMusicView()) startMeStoreMusic();
            else if (ME_STORE_MUSIC_VIEWS.indexOf(viewId) === -1) pauseMeStoreMusic();
        }

        function updateMeStoreMusicButton() {
            const btn = document.getElementById('me-store-music-btn');
            if (!btn) return;
            const app = document.getElementById('app');
            const loggedIn = !!(app && app.classList.contains('logged-in'));
            const show = loggedIn && ME_STORE_MUSIC_VIEWS.indexOf(currentView) !== -1;
            btn.classList.toggle('hidden', !show);
            btn.innerText = meStoreMusicEnabled ? '🔊' : '🔇';
            btn.setAttribute('aria-label', meStoreMusicEnabled ? 'Mute Me/Store music' : 'Play Me/Store music');
            btn.title = meStoreMusicEnabled ? 'Mute Me/Store music' : 'Play Me/Store music';
        }

        function toggleMeStoreMusic() {
            meStoreMusicEnabled = !meStoreMusicEnabled;
            try { localStorage.setItem(ME_STORE_MUSIC_KEY, meStoreMusicEnabled ? '1' : '0'); } catch (e) {}
            updateMeStoreMusicButton();
            if (!meStoreMusicEnabled) pauseMeStoreMusic();
            else if (meStoreMusicView()) startMeStoreMusic();
        }


        // A new login only counts if the previous one was >12h ago, so page
        // refreshes / token refreshes do not inflate login_count.
        let loginRecorded = false;
        async function recordLogin(user) {
            if (!user || loginRecorded) return;
            loginRecorded = true;
            const rawNickname = user.user_metadata?.full_name || user.user_metadata?.name || user.email.split('@')[0];
            const nickname = cleanLoginNickname(user.email, rawNickname);
            const { error } = await sb.rpc('record_login', {
                p_nickname: nickname,
                p_user_agent: navigator.userAgent
            });
            if (error) console.warn('Login record failed:', error.message);
            if (!previewStudentForm()) await claimSavedForm(user);
        }

        // Supabase can deliver its first auth event before the later feature
        // scripts have executed, so the listener is registered once the whole
        // document has parsed (all js/ files are loaded by then).
        function registerAuthListener() {
            sb.auth.onAuthStateChange(async (_event, session) => {
                const email = session?.user?.email ?? "";
                if (session && !isAllowedLoginEmail(email)) {
                    await sb.auth.signOut();
                    document.getElementById('login-mascot-text').innerText = "Please use your school account to login (" + SCHOOL_DOMAIN + ")";
                    currentUser = null;
                    endGuestSession();
                    adoptErrorBookUser();
                    showLogin();
                } else if (session) {
                    endGuestSession();
                    currentUser = session.user;
                    restoreStudentPreview();
                    recordLogin(session.user);
                    updateAuthUI();
                    adoptErrorBookUser();
                    showApp();
                } else {
                    currentUser = null;
                    if (hasGuestSessionFlag()) {
                        startGuestSession();
                    } else {
                        guestSession = false;
                        adoptErrorBookUser();
                        showLogin();
                    }
                }
            });
        }

        window.addEventListener('DOMContentLoaded', registerAuthListener);

        function parseCSV(text) {
            const lines = text.split(/\r?\n/);
            const data = [];
            const seen = new Set();
            for (let i = 0; i < lines.length; i++) {
                const line = lines[i].trim();
                if (!line) continue;
                const parts = line.split(/,(?=(?:(?:[^"]*"){2})*[^"]*$)/).map(p => p.replace(/^"|"$/g, '').trim());
                // Most tabs start with a title row like "Charity Level 1: ..."; the
                // "basics" tab does not, so only skip a first row that is not data.
                if (i === 0 && (parts.length < 3 || !parts[1] || !/^\d+$/.test(parts[0]))) continue;
                let row;
                if (parts.length >= 3) row = { cat: parts[0], en: parts[1], zh: parts[2] };
                else if (parts.length === 2) row = { cat: '', en: parts[0], zh: parts[1] };
                else continue;
                if (!row.en) continue;
                // the sheet sometimes repeats a row (e.g. "fifteen")
                const key = row.en.toLowerCase() + '|' + row.zh.toLowerCase();
                if (seen.has(key)) continue;
                seen.add(key);
                data.push(row);
            }
            return data;
        }

        // One cell may hold several accepted answers, e.g. "plaza / square / mall".
        function answerVariants(en) {
            const out = String(en || '').split('/').map(s => s.trim()).filter(Boolean);
            return out.length ? out : [String(en || '').trim()];
        }

        function primaryAnswer(en) {
            return answerVariants(en)[0];
        }

        // One rule for Dictation, Word Battle and Class Battle: upper/lower
        // case, extra spaces and punctuation never decide whether an answer is
        // right. `dont` accepts `don't`, `MTR` accepts `mtr`.
        function answerNormalize(s) {
            return String(s || '').toLowerCase().trim()
                .replace(/[.,!?;:"'“”‘’()]/g, '')
                .replace(/\s+/g, ' ');
        }

        function quizNormalize(s) {
            return answerNormalize(s);
        }

        // British / American spellings are both accepted (colour = color,
        // centre = center, organise = organize, travelled = traveled). The map
        // is built once from the pairs below, including common plurals and the
        // -ise / -ize past + -ing forms.
        const UK_US_PAIRS = [
            ['colour', 'color'], ['favourite', 'favorite'], ['flavour', 'flavor'],
            ['behaviour', 'behavior'], ['neighbour', 'neighbor'], ['honour', 'honor'],
            ['labour', 'labor'], ['humour', 'humor'], ['rumour', 'rumor'],
            ['harbour', 'harbor'], ['armour', 'armor'], ['endeavour', 'endeavor'],
            ['odour', 'odor'], ['vapour', 'vapor'], ['savour', 'savor'],
            ['valour', 'valor'], ['vigour', 'vigor'], ['tumour', 'tumor'],
            ['parlour', 'parlor'], ['candour', 'candor'], ['fervour', 'fervor'],
            ['rancour', 'rancor'], ['splendour', 'splendor'], ['succour', 'succor'],
            ['centre', 'center'], ['theatre', 'theater'], ['metre', 'meter'],
            ['litre', 'liter'], ['fibre', 'fiber'], ['calibre', 'caliber'],
            ['sombre', 'somber'], ['spectre', 'specter'], ['lustre', 'luster'],
            ['meagre', 'meager'], ['ochre', 'ocher'], ['sceptre', 'scepter'],
            ['manoeuvre', 'maneuver'],
            ['organise', 'organize'], ['realise', 'realize'], ['recognise', 'recognize'],
            ['apologise', 'apologize'], ['criticise', 'criticize'], ['memorise', 'memorize'],
            ['summarise', 'summarize'], ['specialise', 'specialize'], ['emphasise', 'emphasize'],
            ['socialise', 'socialize'], ['categorise', 'categorize'], ['modernise', 'modernize'],
            ['prioritise', 'prioritize'], ['visualise', 'visualize'], ['stabilise', 'stabilize'],
            ['characterise', 'characterize'], ['dramatise', 'dramatize'], ['fantasise', 'fantasize'],
            ['legalise', 'legalize'], ['mobilise', 'mobilize'], ['normalise', 'normalize'],
            ['penalise', 'penalize'], ['polarise', 'polarize'], ['publicise', 'publicize'],
            ['sensitise', 'sensitize'], ['symbolise', 'symbolize'], ['vandalise', 'vandalize'],
            ['authorise', 'authorize'], ['civilise', 'civilize'], ['globalise', 'globalize'],
            ['idolise', 'idolize'], ['industrialise', 'industrialize'], ['initialise', 'initialize'],
            ['optimise', 'optimize'], ['sterilise', 'sterilize'], ['terrorise', 'terrorize'],
            ['utilise', 'utilize'], ['fertilise', 'fertilize'], ['hypnotise', 'hypnotize'],
            ['privatise', 'privatize'], ['rationalise', 'rationalize'], ['standardise', 'standardize'],
            ['capitalise', 'capitalize'],
            ['analyse', 'analyze'], ['paralyse', 'paralyze'], ['catalyse', 'catalyze'],
            ['hydrolyse', 'hydrolyze'], ['dialyse', 'dialyze'],
            ['defence', 'defense'], ['offence', 'offense'], ['licence', 'license'],
            ['pretence', 'pretense'],
            ['catalogue', 'catalog'], ['dialogue', 'dialog'], ['analogue', 'analog'],
            ['grey', 'gray'], ['programme', 'program'], ['tyre', 'tire'],
            ['kerb', 'curb'], ['aluminium', 'aluminum'], ['mum', 'mom'],
            ['pyjamas', 'pajamas'], ['aeroplane', 'airplane'], ['maths', 'math'],
            ['sceptical', 'skeptical'], ['sceptic', 'skeptic'], ['plough', 'plow'],
            ['mould', 'mold'], ['smoulder', 'smolder'], ['draught', 'draft'],
            ['sulphur', 'sulfur'], ['cosy', 'cozy'], ['enrol', 'enroll'],
            ['fulfil', 'fulfill'], ['skilful', 'skillful'], ['instal', 'install'],
            ['wilful', 'willful'], ['jewellery', 'jewelry'], ['marvellous', 'marvelous'],
            ['counselling', 'counseling'], ['travelled', 'traveled'], ['travelling', 'traveling'],
            ['cancelled', 'canceled'], ['cancelling', 'canceling'],
            ['labelled', 'labeled'], ['labelling', 'labeling'],
            ['modelled', 'modeled'], ['modelling', 'modeling'],
            ['fuelled', 'fueled'], ['fuelling', 'fueling'],
            ['quarrelled', 'quarreled'], ['quarrelling', 'quarreling'],
            ['signalled', 'signaled'], ['signalling', 'signaling'],
            ['totalled', 'totaled'], ['totalling', 'totaling'],
            ['levelled', 'leveled'], ['levelling', 'leveling'],
            ['marvelled', 'marveled'], ['panelled', 'paneled'],
            ['tunnelled', 'tunneled'], ['dialled', 'dialed'], ['dialling', 'dialing'],
            ['jewelled', 'jeweled'], ['woollen', 'woolen']
        ];

        const SPELLING_ALTERNATES = (function () {
            const map = Object.create(null);
            const add = function (a, b) {
                if (!a || !b || a === b) return;
                if (!map[a]) map[a] = [];
                if (map[a].indexOf(b) === -1) map[a].push(b);
                if (!map[b]) map[b] = [];
                if (map[b].indexOf(a) === -1) map[b].push(a);
            };
            UK_US_PAIRS.forEach(function (pair) {
                const uk = pair[0], us = pair[1];
                add(uk, us);
                if (/(ed|ing)$/.test(uk)) return;       // already inflected
                add(uk + 's', us + 's');                // colours / colors
                if (/ise$/.test(uk) && /ize$/.test(us)) {
                    add(uk + 'd', us + 'd');                                // organised
                    add(uk.slice(0, -1) + 'ing', us.slice(0, -1) + 'ing');  // organising
                }
                if (/our$/.test(uk) && /or$/.test(us)) {
                    add(uk + 'ed', us + 'ed');          // honoured / honored
                    add(uk + 'able', us + 'able');      // honourable / honorable
                }
            });
            return map;
        })();

        function spellingAlternates(word) {
            return SPELLING_ALTERNATES[word] || [];
        }

        // `normalize` lets the battle mode reuse its punctuation-insensitive rules.
        // British and American spellings both count as correct.
        function isAnswerCorrect(input, en, normalize) {
            const norm = normalize || quizNormalize;
            const typed = norm(input);
            if (!typed) return false;
            return answerVariants(en).some(v => {
                const want = norm(v);
                if (want === typed) return true;
                return spellingAlternates(want).indexOf(typed) !== -1;
            });
        }


        function paintChoiceButtons(selector, activeValue) {
            document.querySelectorAll(selector).forEach(btn => {
                const match = (btn.getAttribute('onclick') || '').match(/'([^']+)'/);
                const on = !!(match && match[1] === activeValue);
                const green = btn.classList.contains('grammar-admin-btn');
                btn.classList.toggle(green ? 'bg-green-500' : 'bg-orange-500', on);
                btn.classList.toggle('text-white', on);
                btn.classList.toggle(green ? 'bg-green-100' : 'bg-orange-100', !on);
                btn.classList.toggle(green ? 'text-green-600' : 'text-orange-600', !on);
            });
        }

        function displayName(row) {
            const email = (row && row.email) || '';
            const name = (row && (row.nickname || email.split('@')[0])) || 'student';
            return cleanLoginNickname(email, name) || 'student';
        }

        function escapeHtml(s) {
            return String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
        }

        function timeAgo(iso) {
            if (!iso) return '—';
            const diff = Date.now() - new Date(iso).getTime();
            const m = Math.floor(diff / 60000);
            if (m < 1) return 'just now';
            if (m < 60) return m + ' min ago';
            const h = Math.floor(m / 60);
            if (h < 24) return h + ' hr ago';
            const d = Math.floor(h / 24);
            if (d < 30) return d + ' day' + (d === 1 ? '' : 's') + ' ago';
            return new Date(iso).toLocaleDateString();
        }

        function hkDate(iso) {
            if (!iso) return '—';
            return new Date(iso).toLocaleString('en-HK', {
                timeZone: 'Asia/Hong_Kong',
                year: 'numeric', month: 'short', day: 'numeric',
                hour: '2-digit', minute: '2-digit'
            });
        }

        function hkDateOnly(iso) {
            if (!iso) return '—';
            const d = new Date(iso);
            if (!Number.isFinite(d.getTime())) return '—';
            return d.toLocaleDateString('en-HK', {
                timeZone: 'Asia/Hong_Kong',
                year: 'numeric', month: 'short', day: 'numeric'
            });
        }

        // Calendar-relative label in Hong Kong time: Today / Yesterday / N days ago.
        function hkRelativeDay(iso) {
            if (!iso) return '—';
            const text = String(iso).slice(0, 10);
            const key = /^\d{4}-\d{2}-\d{2}$/.test(text) ? text : hkDayKey(iso);
            const gap = streakGapDays(key, hkDayKey(new Date().toISOString()));
            if (!Number.isFinite(gap)) return '—';
            if (gap <= 0) return 'Today';
            if (gap === 1) return 'Yesterday';
            return gap + ' days ago';
        }

        function hkDayKey(iso) {
            return new Intl.DateTimeFormat('en-CA', {
                timeZone: 'Asia/Hong_Kong', year: 'numeric', month: '2-digit', day: '2-digit'
            }).format(new Date(iso));
        }

        // --- New Vocab date scopes (All / Added today / Added yesterday) ---
        // Shared by Dictation Master, Word Battle and Purr-fect Survival.
        // A New Vocab word's day is when the teacher ADDED it (created_at,
        // timestamptz) on the Asia/Hong_Kong calendar. updated_at is ignored
        // on purpose so editing an old word does not move it into today.
        function normalizeVocabDateScope(value) {
            const v = String(value == null ? '' : value).trim().toLowerCase();
            if (v === 'today') return 'today';
            if (v === 'yesterday') return 'yesterday';
            return 'all';
        }

        function vocabHkDayKey(iso) {
            if (!iso) return '';
            const d = new Date(iso);
            if (!Number.isFinite(d.getTime())) return '';
            try { return hkDayKey(d.toISOString()); } catch (e) { return ''; }
        }

        // dayOffset: 0 = today, -1 = yesterday, relative to nowIso (or now).
        function vocabWordAddedOnHkDay(iso, dayOffset, nowIso) {
            const day = vocabHkDayKey(iso);
            if (!day) return false;
            const now = (nowIso == null || nowIso === '') ? new Date() : new Date(nowIso);
            if (!Number.isFinite(now.getTime())) return false;
            const offset = Number(dayOffset) || 0;
            const target = new Date(now.getTime() + offset * 86400000);
            return day === vocabHkDayKey(target.toISOString());
        }

        // Returns a new array; never mutates rows. 'all' keeps every row,
        // including old rows with no created_at.
        function filterNewVocabByScope(rows, scope, nowIso) {
            const list = Array.isArray(rows) ? rows : [];
            const s = normalizeVocabDateScope(scope);
            if (s === 'all') return list.slice();
            const offset = s === 'today' ? 0 : -1;
            return list.filter(w => vocabWordAddedOnHkDay(w && w.created_at, offset, nowIso));
        }

        function deviceLabel(ua) {
            if (!ua) return '—';
            const os = /iPhone|iPad|iPod/.test(ua) ? 'iOS'
                : /Android/.test(ua) ? 'Android'
                : /Mac OS X/.test(ua) ? 'macOS'
                : /Windows/.test(ua) ? 'Windows'
                : /CrOS/.test(ua) ? 'ChromeOS' : 'Other';
            const br = /Edg\//.test(ua) ? 'Edge'
                : /OPR\//.test(ua) ? 'Opera'
                : /Chrome\//.test(ua) ? 'Chrome'
                : /Firefox\//.test(ua) ? 'Firefox'
                : /Safari\//.test(ua) ? 'Safari' : 'Browser';
            return os + ' · ' + br;
        }

        function updateMascot(text) {

            const el = document.getElementById('mascot-text');
            if(el) el.innerText = text; 
        }

        async function loadCloudRecords() {
            const container = document.getElementById('cloud-records-container');
            if (isGuestUser()) {
                container.innerHTML = '<p class="text-gray-400 text-center py-10 text-lg">Guest visits are not saved to cloud records or leaderboards.</p>';
                return;
            }
            if (!currentUser) {
                container.innerHTML = '<p class="text-gray-400 text-center py-10 text-lg">Please login to view cloud records.</p>';
                return;
            }
            const statsEl = document.getElementById('my-records-stats');
            const [recordsRes, wjRes, dgSoloRes, dgMultiRes] = await Promise.all([
                sb.from("dictation_results")
                    .select("*")
                    .eq("user_id", currentUser.id)
                    .order("created_at", { ascending: false })
                    .limit(50),
                sb.from("wj_scores").select("*", { count: "exact", head: true }).eq("user_id", currentUser.id),
                sb.from("drive_and_go_solo_scores").select("*", { count: "exact", head: true }).eq("user_id", currentUser.id),
                sb.from("drive_and_go_multi_scores").select("*", { count: "exact", head: true }).eq("user_id", currentUser.id)
            ]);
            const wjCount = (!wjRes.error && typeof wjRes.count === 'number') ? wjRes.count : null;
            const dgSolo = (!dgSoloRes.error && typeof dgSoloRes.count === 'number') ? dgSoloRes.count : null;
            const dgMulti = (!dgMultiRes.error && typeof dgMultiRes.count === 'number') ? dgMultiRes.count : null;
            const dgCount = (dgSolo === null && dgMulti === null) ? null : (dgSolo || 0) + (dgMulti || 0);
            if (statsEl) {
                statsEl.innerHTML = `
                    <div class="bg-emerald-50 rounded-2xl p-4 text-center border-2 border-emerald-100">
                        <div class="text-3xl font-bold text-emerald-600">${wjCount === null ? '—' : wjCount}</div>
                        <div class="text-xs text-gray-500 font-bold">🦘 Word Jump runs</div>
                    </div>
                    <div class="bg-blue-50 rounded-2xl p-4 text-center border-2 border-blue-100">
                        <div class="text-3xl font-bold text-blue-600">${dgCount === null ? '—' : dgCount}</div>
                        <div class="text-xs text-gray-500 font-bold">🏎️ Drive &amp; Go races</div>
                    </div>`;
            }
            const data = recordsRes.data;
            const error = recordsRes.error;
            if (error || !data || data.length === 0) {
                container.innerHTML = '<p class="text-gray-400 text-center py-10 text-lg">No dictation records found.</p>';
                return;
            }
            container.innerHTML = `
                <div class="space-y-3">
                    ${data.map(r => `
                        <div class="flex justify-between items-center bg-gray-50 rounded-xl px-4 py-3">
                            <span class="font-bold text-gray-700">${r.topic}</span>
                            <span class="text-gray-400 capitalize">${r.mode}</span>
                            <span class="font-bold text-orange-600">${r.score} pts</span>
                            <span class="text-gray-400">${Math.round((r.score / (r.total * 10)) * 100)}%</span>
                            <span class="text-gray-400 text-sm">${new Date(r.created_at).toLocaleDateString()}</span>
                        </div>
                    `).join('')}
                </div>
            `;
        }

        function changeView(viewId) {
            if (isGuestUser() && GUEST_BLOCKED_VIEWS.indexOf(viewId) !== -1) {
                updateMascot('Leaderboards and rankings are not available in guest mode.');
                viewId = 'hub-view';
            }
            if (previewStudentForm() && viewId === 'admin-view') {
                viewId = 'hub-view';
            }
            if (viewId !== 'battle-view') battleStopPolling();
            if (viewId !== 'wordjump-view' && typeof WJ !== 'undefined') WJ.stop();
            if (viewId !== 'wordjump-view' && typeof WJC !== 'undefined') WJC.onLeaveView();
            if (viewId !== 'purrfect-survival-view' && typeof PS !== 'undefined' && PS && typeof PS.stop === 'function') PS.stop();
            if (viewId !== 'fluency-flap-view' && typeof FLAP !== 'undefined') FLAP.stop();
            if (viewId !== 'purrstack-view') {
                const pf = document.getElementById('purrstack-frame');
                try {
                    if (pf && pf.contentWindow) pf.contentWindow.postMessage('purrstack-pause', '*');
                } catch (e) { /* ignore */ }
            }
            if (typeof fluencyStopSpeech === 'function') fluencyStopSpeech();
            if (typeof DG !== 'undefined' && typeof DG.onLeaveView === 'function') DG.onLeaveView(viewId);
            const keepVocabPoll = (viewId === 'sub-category-view' || viewId === 'word-list-view') && currentTopic === NEW_VOCAB;
            const keepNotebookPoll = (viewId === 'sub-category-view' || viewId === 'word-list-view') && currentTopic === MY_NOTEBOOK;
            if (!keepVocabPoll) nvStopPoll();
            if (typeof mnStopPoll === 'function' && !keepNotebookPoll) mnStopPoll();
            if (window.lastFinalView) {
                window.lastFinalView.remove();
                window.lastFinalView = null;
            }
            document.querySelectorAll('.view').forEach(v => v.classList.add('hidden'));
            const target = document.getElementById(viewId);
            if(target) target.classList.remove('hidden');
            currentView = viewId;
            const pawsBtn = document.getElementById('mascot-paws-btn');
            if (pawsBtn) pawsBtn.classList.toggle('hidden', viewId !== 'store-view');
            window.scrollTo(0,0);
            updateBottomNav();
            syncHomeMusic(viewId);
            updateHomeMusicButton();
            syncMeStoreMusic(viewId);
            updateMeStoreMusicButton();
            
            if (viewId === 'hub-view') {
                updateMascot("Awesome! What would you like to learn next?");
                if (typeof DSE2027 !== 'undefined' && typeof DSE2027.paint === 'function') DSE2027.paint();
                battleRenderRejoin();
                if (typeof WJC !== 'undefined') WJC.renderRejoin();
            }
            if (viewId === 'home-view') {
                updateMascot("Choose a topic to begin your dictation journey.");
                if (sheetCategoriesReady) renderCategories();
                else if (!sheetCategoriesLoading) loadAllCategoriesFromSheet();
            }
            if (viewId === 'sub-category-view') {
                updateMascot(currentTopic === NEW_VOCAB
                    ? "New Vocab keeps every word. Added today is just this lesson."
                    : (currentTopic === MY_NOTEBOOK
                        ? "My Notebook keeps the words you add. Added today is just this lesson."
                        : `Ready to practice ${currentTopic}? Pick an activity!`));
                if (currentTopic === NEW_VOCAB) {
                    nvEnter();
                    if (typeof mnHide === 'function') mnHide();
                } else if (currentTopic === MY_NOTEBOOK) {
                    nvHide();
                    if (typeof mnEnter === 'function') mnEnter();
                } else {
                    nvHide();
                    if (typeof mnHide === 'function') mnHide();
                }
            }
            if (viewId === 'word-list-view') updateMascot("Here are the words for your revision.");
            if (viewId === 'fluency-view') updateMascot("Fluency Master — let's get talking!");
            if (viewId === 'fluency-revision-view') updateMascot("Revise the phrases, then pick a hot topic.");
            if (viewId === 'fluency-phrases-view') {
                updateMascot("Learn the phrases you can drop into any discussion.");
                if (typeof fluencyRender === 'function') fluencyRender('phrases');
            }
            if (viewId === 'fluency-topics-view') {
                updateMascot("Pick a hot topic and share your view.");
                if (typeof fluencyRender === 'function') fluencyRender('topics');
            }
            if (viewId === 'fluency-flap-view') {
                updateMascot("Read the phrase out loud — your voice lifts the cat!");
                requestAnimationFrame(() => { if (typeof FLAP !== 'undefined') FLAP.mount(); });
            }
            if (viewId === 'grammar-tense-list-view') { updateMascot("Pick a tense to revise!"); renderTenseGrid(); }
            if (viewId === 'error-book-view') { updateMascot("These are the words to try again."); renderErrorBook(); }
            if (viewId === 'profile-view') {
                updateMascot("Your LearniTY profile — keep the flame alive!");
                loadProfile();
                if (typeof loadStoreState === 'function') {
                    loadStoreState(true).then(function () {
                        if (typeof storeRenderProfileLook === 'function') storeRenderProfileLook();
                    });
                }
                if (typeof storeRenderProfileLook === 'function') storeRenderProfileLook();
            }
            if (viewId === 'store-view') {
                updateMascot("Spend your Paws on a new look! 🐾");
                if (typeof loadStoreState === 'function') {
                    loadStoreState(true).then(function () {
                        if (typeof renderStore === 'function') renderStore();
                    });
                }
                if (typeof renderStore === 'function') renderStore();
            }
            if (viewId === 'quiz-view') updateMascot(quizMode === 'listening' ? "Listen carefully! Type the word I say." : "Look at the Chinese meaning and recall the word.");
            if (viewId === 'my-records-view') { updateMascot("Here are your records from the cloud."); loadCloudRecords(); }
            if (viewId === 'leaderboard-view') { updateMascot("See who's on top!"); loadLeaderboard(lbModeFilter); }
            if (viewId === 'admin-view') {
                updateMascot("Admin dashboard — student usage overview.");
                ensureFormDirectory(true).then(() => {
                    const view = document.getElementById('admin-view');
                    if (!view || view.classList.contains('hidden')) return;
                    loadAdminDashboard();
                    loadGrammarAdmin('all');
                    loadDriveAndGoAdmin();
                    loadLoginAdmin();
                    loadGuestAdmin();
                    loadBattleAdmin();
                    loadWordJumpAdmin();
                    if (typeof loadPurrStackAdmin === 'function') loadPurrStackAdmin();
                    if (typeof loadFlapAdmin === 'function') loadFlapAdmin();
                    loadAdminPaws();
                });
            }
            if (viewId === 'battle-view') { updateMascot("Word Battle! Create a room or join with a code."); battleEnter(); }
            if (viewId === 'purrfect-survival-view') {
                updateMascot("Purr-fect Survival — survive the doll and the glass bridge!");
                if (typeof PS !== 'undefined' && PS && typeof PS.enter === 'function') PS.enter();
            }
            if (viewId === 'wordjump-view') {
                updateMascot("Jump, spell, climb — how high can you go?");
                const back = document.getElementById('wj-back-label');
                if (back) back.innerText = (typeof WJ !== 'undefined' && WJ.backView === 'battle-view') ? 'Back to Word Battle' : 'Back to Hub';
                if (sheetCategoriesReady) { /* topics already in memory */ }
                else if (!sheetCategoriesLoading) loadAllCategoriesFromSheet();
                requestAnimationFrame(() => WJ.mount());
            }
            if (viewId !== 'store-view' && typeof storeClosePawsHelp === 'function') storeClosePawsHelp();
        }

        window.onload = () => {
            loadAllCategoriesFromSheet();
            loadIfClauseData();
            loadPCData();
            if (typeof DSE2027 !== 'undefined' && typeof DSE2027.paint === 'function') DSE2027.paint();
        };
