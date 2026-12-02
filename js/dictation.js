/* LearniTY Dictation — Dictation Master topics, categories, error book,
   word list and the shared dictation quiz. Moved verbatim out of index.html. */

        let errorBook = [];
        let errorBookOwner = null;
        let ebCloudNote = '';

        let categories = {};
        let sheetCategoriesReady = false;
        let sheetCategoriesLoading = false;
        let currentTopic = '';

        // The Sheet is 20 tabs fetched in parallel; a reload used to pay that
        // full cost again. Cache the parsed words for 10 minutes per tab.
        const SHEET_CACHE_KEY = 'learniTY_sheet_cache_v1';
        const SHEET_CACHE_TTL = 10 * 60 * 1000;

        function readSheetCache(allowStale) {
            try {
                const raw = sessionStorage.getItem(SHEET_CACHE_KEY);
                if (!raw) return null;
                const parsed = JSON.parse(raw);
                if (!parsed || typeof parsed !== 'object' || !parsed.data) return null;
                const age = Date.now() - (Number(parsed.t) || 0);
                if (!allowStale && age > SHEET_CACHE_TTL) return null;
                return parsed;
            } catch (e) {
                return null;
            }
        }

        function writeSheetCache() {
            try {
                const data = {};
                SHEET_NAMES.forEach(name => {
                    if ((categories[name] || []).length) data[name] = categories[name];
                });
                if (Object.keys(data).length) {
                    sessionStorage.setItem(SHEET_CACHE_KEY, JSON.stringify({ t: Date.now(), data: data }));
                }
            } catch (e) {}
        }

        function applySheetCategories(data) {
            let any = false;
            Object.keys(data || {}).forEach(name => {
                if (Array.isArray(data[name]) && data[name].length) {
                    categories[name] = data[name];
                    any = true;
                }
            });
            if (!any) return false;
            sheetCategoriesReady = true;
            renderCategories();
            renderTenseGrid();
            if (typeof battlePopulateTopics === 'function') battlePopulateTopics();
            if (typeof WJ !== 'undefined' && WJ.mounted) { WJ.populateTopics(); WJ.setTopicDefault(); }
            return true;
        }
        
        // Quiz State
        let quizMode = 'listening'; // 'listening' or 'recitation'
        let quizSource = 'topic';   // 'topic' or 'errorbook'
        let wordListBack = 'topic';
        let quizWords = [];
        let quizIdx = 0;
        let quizScore = 0;
        let hintCount = 0;
        let quizResults = [];
        let tryAgainCount = 0;
        // Guards against tapping "Check Next" several times in a row (or
        // holding Enter) to fly through a word without answering it.
        let quizAnswerLocked = false;   // true while advancing / after a result
        let quizRevealMode = false;     // 3rd wrong: the answer is shown and the
                                        // student must type it to move on.
        // Every new quiz invalidates late audio callbacks from the previous one.
        let quizEpoch = 0;

        // Listening voice: British (default) or American. Both play the real
        // Cambridge Dictionary recording for the word; the device voice is only
        // a fallback for words Cambridge has no audio for.
        const QUIZ_ACCENTS = ['uk', 'us'];
        let quizAccent = 'uk';
        try {
            // Anything saved before (including the old 'hk') now means UK.
            if (localStorage.getItem('learniTY_voice_accent') === 'us') quizAccent = 'us';
        } catch (e) {}

        const CAMBRIDGE_AUDIO = Object.create(null);    // normalised word -> {uk,us}
        const CAMBRIDGE_PENDING = Object.create(null);  // normalised word -> Promise
        const CAMBRIDGE_WAIT_MS = 1500;                 // never block the speaker
        let quizAudio = null;                           // currently playing recording

        function quizAccentLabel() {
            return quizAccent === 'us' ? '🇺🇸 US voice' : '🇬🇧 UK voice';
        }

        function syncQuizAccentButton() {
            const btn = document.getElementById('quiz-accent-btn');
            if (btn) btn.innerText = quizAccentLabel();
        }

        // Device fallback voice: en-GB or en-US, then any English voice (some
        // phones only ship one).
        function quizVoice() {
            if (typeof speechSynthesis === 'undefined' || !speechSynthesis.getVoices) return null;
            const voices = speechSynthesis.getVoices() || [];
            if (!voices.length) return null;
            const lang = v => String(v.lang || '').toLowerCase().replace('_', '-');
            const find = prefix => voices.find(v => lang(v) === prefix) ||
                                   voices.find(v => lang(v).indexOf(prefix) === 0);
            const want = quizAccent === 'us' ? 'en-us' : 'en-gb';
            return find(want) || find('en') || null;
        }

        function toggleQuizAccent() {
            const i = QUIZ_ACCENTS.indexOf(quizAccent);
            quizAccent = QUIZ_ACCENTS[(i + 1) % QUIZ_ACCENTS.length];
            try { localStorage.setItem('learniTY_voice_accent', quizAccent); } catch (e) {}
            syncQuizAccentButton();
            updateMascot(quizAccent === 'us'
                ? 'American pronunciation 🇺🇸 — listen again!'
                : 'British pronunciation 🇬🇧 — listen again!');
            if (quizMode === 'listening') setTimeout(speakCurrentWord, 120);
        }

        // Cambridge records one headword at a time, and phrasal verbs / idioms
        // are often only the first verb ("help out" → "help",
        // "look after" → "look"). Listening only uses a Cambridge mp3 for a
        // single token; phrases are read in full by the device voice instead.
        // Hyphenated tokens such as "binge-watch" are still one token.
        const CAMBRIDGE_WORD_RE = /^\S+$/;

        function cambridgeWordFor(word) {
            const text = primaryAnswer(word);
            if (!text || !CAMBRIDGE_WORD_RE.test(text)) return '';
            return text;
        }

        // Cambridge publishes one UK and one US mp3 per headword. Fetch both
        // once per word while the student is still reading the prompt, so the
        // first tap on 🔊 is instant.
        function prefetchCambridgeAudio(word) {
            const target = cambridgeWordFor(word);
            if (!target) return;
            const key = quizNormalize(target);
            if (!key || CAMBRIDGE_AUDIO[key] || CAMBRIDGE_PENDING[key]) return;
            let timer = null;
            const settle = () => {
                clearTimeout(timer);
                delete CAMBRIDGE_PENDING[key];
            };
            try {
                const request = fetch('/api/cambridge?word=' + encodeURIComponent(target))
                    .then(r => (r.ok ? r.json() : null))
                    .then(data => {
                        const audio = (data && data.audio) || {};
                        CAMBRIDGE_AUDIO[key] = { uk: audio.uk || '', us: audio.us || '' };
                    })
                    .catch(() => { CAMBRIDGE_AUDIO[key] = { uk: '', us: '' }; })
                    .then(settle, settle);
                CAMBRIDGE_PENDING[key] = request;
            } catch (e) {
                CAMBRIDGE_AUDIO[key] = { uk: '', us: '' };
                return;
            }
            timer = setTimeout(() => {
                if (!CAMBRIDGE_AUDIO[key]) CAMBRIDGE_AUDIO[key] = { uk: '', us: '' };
                delete CAMBRIDGE_PENDING[key];
            }, CAMBRIDGE_WAIT_MS);
        }

        async function cambridgeAudioFor(word) {
            const key = quizNormalize(word);
            if (!key) return '';
            if (!CAMBRIDGE_AUDIO[key]) {
                prefetchCambridgeAudio(word);
                if (CAMBRIDGE_PENDING[key]) {
                    await Promise.race([
                        CAMBRIDGE_PENDING[key],
                        new Promise(resolve => setTimeout(resolve, CAMBRIDGE_WAIT_MS))
                    ]);
                }
            }
            const entry = CAMBRIDGE_AUDIO[key];
            if (!entry) return '';
            return (quizAccent === 'us' ? entry.us : entry.uk) || '';
        }

        function stopQuizAudio() {
            if (quizAudio) {
                try { quizAudio.pause(); } catch (e) {}
                quizAudio = null;
            }
            try { if (typeof speechSynthesis !== 'undefined') speechSynthesis.cancel(); } catch (e) {}
        }

        function playAudioUrl(url, epoch) {
            return new Promise(resolve => {
                if (epoch != null && epoch !== quizEpoch) { resolve(false); return; }
                if (quizAudio) { try { quizAudio.pause(); } catch (e) {} quizAudio = null; }
                if (!url) { resolve(false); return; }
                try {
                    const audio = new Audio(url);
                    quizAudio = audio;
                    audio.preload = 'auto';
                    audio.addEventListener('error', () => {
                        if (quizAudio === audio) quizAudio = null;
                        resolve(false);
                    }, { once: true });
                    audio.addEventListener('ended', () => {
                        if (quizAudio === audio) quizAudio = null;
                    }, { once: true });
                    audio.play().then(() => resolve(true), () => {
                        if (quizAudio === audio) quizAudio = null;
                        resolve(false);
                    });
                } catch (e) { resolve(false); }
            });
        }

        function speakWithDevice(word) {
            const utterance = new SpeechSynthesisUtterance(word);
            const voice = quizVoice();
            if (voice) utterance.voice = voice;
            utterance.lang = (voice && voice.lang) || (quizAccent === 'us' ? 'en-US' : 'en-GB');
            utterance.rate = 0.9;
            try { speechSynthesis.cancel(); } catch (e) {}
            speechSynthesis.speak(utterance);
        }

        async function loadAllCategoriesFromSheet() {
            if (sheetCategoriesLoading) return;
            const fresh = readSheetCache(false);
            if (fresh && applySheetCategories(fresh.data)) return;
            // Expired cache: show the old words instantly, then refresh in the
            // background. The grid updates quietly when fresh data arrives.
            const stale = fresh ? null : readSheetCache(true);
            sheetCategoriesLoading = true;
            if (stale) applySheetCategories(stale.data);
            try {
                const promises = SHEET_NAMES.map(async (name) => {
                    const url = `https://docs.google.com/spreadsheets/d/${SPREADSHEET_ID}/gviz/tq?tqx=out:csv&sheet=${encodeURIComponent(name)}`;
                    const response = await fetch(url);
                    if (!response.ok) return { name, words: [] };
                    const csvText = await response.text();
                    const words = parseCSV(csvText);
                    return { name, words };
                });
                const results = await Promise.all(promises);
                const fetched = {};
                results.forEach(res => { if (res.words.length > 0) fetched[res.name] = res.words; });
                if (applySheetCategories(fetched)) {
                    writeSheetCache();
                } else if (stale && applySheetCategories(stale.data)) {
                    updateMascot("Using saved words — the Google Sheet could not be reached.");
                } else {
                    sheetCategoriesReady = true;
                    renderCategories();
                }
            } catch (e) {
                if (stale && applySheetCategories(stale.data)) {
                    updateMascot("Using saved words — the Google Sheet could not be reached.");
                } else {
                    sheetCategoriesReady = true;
                    updateMascot("Oh no, connection lost!");
                    renderCategories();
                }
            } finally {
                sheetCategoriesLoading = false;
            }
        }

        function renderCategories() {
            const container = document.getElementById('categories-grid');
            if (!container) return;
            container.innerHTML = "";
            appendDictationTile(container, '🆕', 'New Vocab', () => selectTopic(NEW_VOCAB));
            appendDictationTile(container, '📓', 'My Notebook', () => selectTopic(MY_NOTEBOOK));
            appendDictationTile(container, '📒', 'Error Book', () => openErrorBook(), { id: 'error-book-count', count: errorBook.length });
            SHEET_NAMES.forEach(cat => {
                if (!categories[cat]) return;
                const emojis = { "charity": "❤️", "entertainment": "🎬", "environmental issues": "🌱", "family": "🏠", "fashion": "👗", "festivals": "🎉", "food and restaurants": "🍕", "health": "🏥", "housing": "🏢", "law and order": "⚖️", "modern communication": "📱", "people": "👥", "animals and pets": "🐱", "school": "🏫", "Shopping": "🛍️", "social affairs": "🤝", "MTR stations": "🚇", "sports": "⚽", "exam focus": "📝", "basics": "🔤" };
                appendDictationTile(container, emojis[cat] || '📦', topicLabel(cat), () => selectTopic(cat));
            });
            if (sheetCategoriesReady && SHEET_NAMES.every(cat => !categories[cat])) {
                const note = document.createElement('p');
                note.className = 'col-span-full text-center text-sm text-amber-600 font-bold mt-2';
                note.textContent = 'The Google Sheet topics did not load. Check your connection, then refresh to try again. New Vocab and Error Book are still available.';
                container.appendChild(note);
            }
        }

        function appendDictationTile(container, emoji, label, onclick, badge) {
            const div = document.createElement('div');
            div.className = "category-box shadow-sm";
            div.onclick = onclick;
            const n = Math.max(0, Number(badge && badge.count) || 0);
            const badgeHTML = badge
                ? `<span${badge.id ? ' id="' + badge.id + '"' : ''} class="dictation-count-badge${n >= 10 ? ' is-full' : ''}${n ? '' : ' hidden'}">${n}</span>`
                : '';
            div.innerHTML = `<div class="text-4xl mb-4">${emoji}</div><div class="font-bold text-center leading-tight">${label}</div>${badgeHTML}`;
            container.appendChild(div);
        }

        /* The tile count is patched in place when the Error Book changes
           without re-rendering the whole grid. */
        function updateErrorBookTileCount() {
            const el = document.getElementById('error-book-count');
            if (!el) return;
            const n = Math.max(0, errorBook.length);
            el.textContent = String(n);
            el.classList.toggle('hidden', n === 0);
            el.classList.toggle('is-full', n >= 10);
        }

        function selectTopic(topic) {
            currentTopic = topic;
            currentSubCategory = '';
            quizSource = 'topic';
            document.getElementById('current-topic-title').innerText = topicLabel(topic);
            changeView('sub-category-view');
        }

        function quizLeave() {
            changeView(quizSource === 'errorbook' ? 'error-book-view' : 'sub-category-view');
        }

        function leaveWordList() {
            changeView(wordListBack === 'errorbook' ? 'error-book-view' : 'sub-category-view');
        }

        function errorBookStorageKey() {
            if (previewStudentForm()) return 'error_book:preview:' + previewStudentForm();
            if (isGuestUser()) return 'error_book:guest-session';
            return canUseCloud() ? ('error_book:' + currentUser.id) : 'error_book:guest';
        }

        function errorBookStore() {
            return isGuestUser() ? sessionStorage : localStorage;
        }

        function saveErrorBookLocal() {
            try { errorBookStore().setItem(errorBookStorageKey(), JSON.stringify(errorBook)); } catch (e) {}
        }

        function readErrorBookLocal() {
            try {
                const parsed = JSON.parse(errorBookStore().getItem(errorBookStorageKey()) || '[]');
                return Array.isArray(parsed) ? parsed.filter(w => w && w.en) : [];
            } catch (e) { return []; }
        }

        /* -------- Error Book "10 words" reminder -------- */
        // The reminder is local (per error-book owner): it never touches the
        // shared notification tables. At 10 / 20 / 30 … words the student is
        // nudged to clear the book; dismissing it does not repeat until the
        // next ten. Dropping below 10 resets the milestone, so a fresh pile of
        // ten asks again.
        const EB_NOTICE_BUSY_VIEWS = ['quiz-view', 'drive-and-go-view', 'wordjump-view', 'battle-view', 'error-book-view'];
        let ebNoticeKeydownBound = false;

        function errorBookNoticeKey() {
            // v2: bumping the key once re-reminds every existing student who
            // already had ten or more words before this feature shipped.
            return errorBookStorageKey() + ':notice:v2';
        }

        function readErrorBookNoticeMilestone() {
            try {
                const parsed = JSON.parse(errorBookStore().getItem(errorBookNoticeKey()) || 'null');
                return Math.max(0, Number(parsed && parsed.milestone) || 0);
            } catch (e) { return 0; }
        }

        function writeErrorBookNoticeMilestone(value) {
            try {
                errorBookStore().setItem(errorBookNoticeKey(), JSON.stringify({ milestone: Math.max(0, Number(value) || 0) }));
            } catch (e) {}
        }

        /* The reminder is a login reminder: loadErrorBook() schedules it once
           per sign-in. Adding a word during a quiz does not pop a modal; the
           student sees it next time they log in. */
        let ebReminderTimer = 0;

        function scheduleErrorBookLoginReminder() {
            if (ebReminderTimer) return;
            ebReminderTimer = setTimeout(function () {
                ebReminderTimer = 0;
                maybeNotifyErrorBook(0);
            }, 1200);
        }

        function maybeNotifyErrorBook(attempt) {
            const tries = Number(attempt) || 0;
            const app = document.getElementById('app');
            if (!app || !app.classList.contains('logged-in') || !isSignedIn()) return;
            const count = errorBook.length;
            const last = readErrorBookNoticeMilestone();
            if (count < 10) {
                if (last) writeErrorBookNoticeMilestone(0);
                return;
            }
            const milestone = Math.floor(count / 10) * 10;
            if (milestone <= last) return;
            // The app normally lands on the Hub after login. If an auth event
            // arrives while a quiz/game is still showing, wait for one of the
            // allowed views instead of covering it.
            if (EB_NOTICE_BUSY_VIEWS.indexOf(currentView) !== -1) {
                if (tries < 6) setTimeout(() => maybeNotifyErrorBook(tries + 1), 1500);
                return;
            }
            writeErrorBookNoticeMilestone(milestone);
            showErrorBookNotice(count);
        }

        function showErrorBookNotice(count) {
            const old = document.getElementById('eb-notice');
            if (old) old.remove();
            const el = document.createElement('div');
            el.id = 'eb-notice';
            el.setAttribute('role', 'dialog');
            el.setAttribute('aria-modal', 'true');
            el.setAttribute('aria-labelledby', 'eb-notice-title');
            el.innerHTML = `
                <div class="eb-notice-card">
                    <div class="eb-notice-icon" aria-hidden="true">📒</div>
                    <h2 id="eb-notice-title" class="eb-notice-title">Clear your Error Book?</h2>
                    <p class="eb-notice-text">You have <b>${count}</b> words saved. Do you want to clear them by answering correctly in the Error Book?</p>
                    <button type="button" class="eb-notice-btn" onclick="ebNoticeOpen()">📒 Open Error Book</button>
                    <button type="button" class="eb-notice-btn eb-notice-btn-quiet" onclick="closeErrorBookNotice()">Not now</button>
                </div>`;
            el.addEventListener('click', event => {
                if (event.target === el) closeErrorBookNotice();
            });
            document.body.appendChild(el);
            const firstBtn = el.querySelector('.eb-notice-btn');
            if (firstBtn && firstBtn.focus) firstBtn.focus({ preventScroll: true });
            if (!ebNoticeKeydownBound) {
                ebNoticeKeydownBound = true;
                document.addEventListener('keydown', errorBookNoticeKeydown);
            }
        }

        function errorBookNoticeKeydown(event) {
            if (event.key === 'Escape') closeErrorBookNotice();
        }

        function closeErrorBookNotice() {
            const el = document.getElementById('eb-notice');
            if (el) el.remove();
            if (ebNoticeKeydownBound) {
                ebNoticeKeydownBound = false;
                document.removeEventListener('keydown', errorBookNoticeKeydown);
            }
        }

        function ebNoticeOpen() {
            closeErrorBookNotice();
            openErrorBook();
        }

        function adoptErrorBookUser() {
            if (canUseCloud()) {
                try { localStorage.removeItem('error_book:guest'); } catch (e) {}
            }
            const next = currentUser ? currentUser.id : null;
            if (errorBookOwner !== next) {
                errorBook = [];
                errorBookOwner = next;
                ebCloudNote = '';
            }
            loadErrorBook();
        }

        async function loadErrorBook() {
            if (canUseCloud()) {
                const { data, error } = await sb.from('error_book').select('en,zh,topic').eq('user_id', currentUser.id).order('created_at');
                if (!error && data) {
                    errorBook = data.map(w => ({ en: w.en, zh: w.zh || '', topic: w.topic || '' }));
                    ebCloudNote = '';
                    saveErrorBookLocal();
                    updateErrorBookTileCount();
                    if (document.getElementById('error-book-view') && !document.getElementById('error-book-view').classList.contains('hidden')) renderErrorBook();
                    scheduleErrorBookLoginReminder();
                    return;
                }
                ebCloudNote = error && isMissingSchema(error.message)
                    ? 'The Error Book table is not ready yet, so missed words stay only on this device until you run supabase/student_forms.sql and then supabase/new_vocab.sql in the Supabase SQL editor (same setup as New Vocab; skip files you have already run). Then refresh.'
                    : '';
                if (error && !isMissingSchema(error.message)) console.warn('Error book load failed:', error.message);
            } else {
                ebCloudNote = '';
            }
            errorBook = readErrorBookLocal();
            updateErrorBookTileCount();
            if (document.getElementById('error-book-view') && !document.getElementById('error-book-view').classList.contains('hidden')) renderErrorBook();
            scheduleErrorBookLoginReminder();
        }

        function addErrorWord(word) {
            const en = String(word && word.en || '').trim();
            const zh = String(word && word.zh || '').trim();
            if (!en || errorBook.some(w => w.en === en)) return;
            errorBook.push({ en, zh, topic: currentTopic });
            saveErrorBookLocal();
            updateErrorBookTileCount();
            if (!canUseCloud() || previewStudentForm()) return;
            sb.from('error_book').upsert({
                user_id: currentUser.id, en, zh, topic: currentTopic || ''
            }, { onConflict: 'user_id,en' }).then(({ error }) => {
                if (error) console.warn('Error book save failed:', error.message);
            });
        }

        function removeErrorWord(word) {
            const en = String(word && word.en || '').trim();
            if (!en) return;
            errorBook = errorBook.filter(w => w.en !== en);
            saveErrorBookLocal();
            updateErrorBookTileCount();
            if (document.getElementById('error-book-view') && !document.getElementById('error-book-view').classList.contains('hidden')) renderErrorBook();
            if (!canUseCloud() || previewStudentForm()) return;
            sb.from('error_book').delete().eq('user_id', currentUser.id).eq('en', en).then(({ error }) => {
                if (error) console.warn('Error book remove failed:', error.message);
            });
        }

        function openErrorBook() {
            quizSource = 'errorbook';
            recordGuestUsage('Error Book');
            changeView('error-book-view');
        }

        function renderErrorBook() {
            const list = document.getElementById('eb-list');
            const note = document.getElementById('eb-note');
            if (!list) return;
            if (note) {
                note.classList.toggle('hidden', !ebCloudNote);
                note.innerText = ebCloudNote || '';
            }
            if (!errorBook.length) {
                list.innerHTML = '<p class="text-gray-400 text-center py-8">No words yet. A miss in Dictation Master is added here.</p>';
                return;
            }
            const full = errorBook.length >= 10
                ? `<div class="eb-full-banner">🔔 <b>${errorBook.length} words</b> waiting — answer them correctly here to clear them.</div>`
                : '';
            list.innerHTML = full + errorBook.map(w => `
                <div class="flex items-center justify-between bg-gray-50 rounded-xl px-4 py-3 gap-3">
                    <span class="font-bold text-gray-800">${escapeHtml(w.en)}</span>
                    <span class="text-gray-400">${escapeHtml(w.zh || '')}</span>
                </div>`).join('');
        }

        function startErrorBookQuiz(mode) {
            currentTopic = ERROR_BOOK;
            startQuiz(mode, 'errorbook');
        }

        function openActivity(type) {
            if (type === 'revision') {
                showWordList(currentTopic);
            }
        }

        // Shared Quiz Logic
        function startQuiz(mode, source) {
            quizSource = source || 'topic';
            let allWords = quizSource === 'errorbook'
                ? errorBook.map(w => ({ en: w.en, zh: w.zh || '' }))
                : categories[currentTopic];
            if (!allWords || allWords.length === 0) {
                if (currentTopic === NEW_VOCAB) {
                    const visible = nvPracticeRows();
                    if (!visible.length && nvScope !== 'all' && nvRows.length) {
                        updateMascot('Nothing was added ' + (nvScope === 'yesterday' ? 'yesterday' : 'today') + '. Switch to All to practise the bank.');
                    }
                    else if (visible.length) updateMascot("These words don't have English yet. You can still read them in Revision.");
                    else updateMascot("This form's word bank is empty.");
                } else if (currentTopic === MY_NOTEBOOK) {
                    const visible = mnPracticeRows();
                    const saved = typeof mnRows !== 'undefined' ? mnRows : [];
                    if (!visible.length && mnScope !== 'all' && saved.length) {
                        updateMascot('Nothing was added ' + (mnScope === 'yesterday' ? 'yesterday' : 'today') + '. Switch to All to practise your notebook.');
                    }
                    else if (visible.length) updateMascot("These notebook words don't have English yet. Type the English in My Notebook.");
                    else updateMascot("Your notebook is empty. Add a word in My Notebook first.");
                } else if (quizSource === 'errorbook') {
                    updateMascot("Your error book is empty. Miss a word in dictation and it will show up here.");
                } else {
                    updateMascot("This topic is currently empty!");
                }
                return;
            }

            // Filter by sub-category for exam focus
            if (currentTopic === 'exam focus' && currentSubCategory) {
                allWords = allWords.filter(w => matchExamFocusCat(w, currentSubCategory));
            }
            if (allWords.length === 0) {
                updateMascot("No words in this category!");
                return;
            }

            if (mode === 'recitation') {
                const withChinese = allWords.filter(w => String(w && w.zh || '').trim());
                if (!withChinese.length) {
                    updateMascot(currentTopic === NEW_VOCAB
                        ? "Recitation shows the Chinese, then you type the English. Please add 中文 to these words first."
                        : (currentTopic === MY_NOTEBOOK
                            ? "Recitation shows the 中文, then you type the English. Add 中文 to these notebook words first — Cambridge fills it automatically when you save."
                            : "These words don't have Chinese yet, so Recitation can't start."));
                    return;
                }
                allWords = withChinese;
            }
            
            quizEpoch += 1;
            stopQuizAudio();
            quizMode = mode;
            const limit = (currentTopic === NEW_VOCAB || currentTopic === MY_NOTEBOOK || quizSource === 'errorbook') ? allWords.length : 15;
            quizWords = [...allWords].sort(() => 0.5 - Math.random()).slice(0, limit);
            quizIdx = 0;
            quizScore = 0;
            quizResults = [];
            recordGuestUsage(mode === 'listening' ? 'Dictation: Listening' : 'Dictation: Recitation',
                quizSource === 'errorbook' ? 'Error Book' : (currentTopic || ''));
            
            // UI Setup for Mode
            document.getElementById('quiz-title-display').innerText = mode === 'listening' ? 'Listening Challenge' : 'Recitation Master';
            
            if (mode === 'listening') {
                document.getElementById('listening-mode-elements').classList.remove('hidden');
                document.getElementById('recitation-mode-elements').classList.add('hidden');
                document.getElementById('word-translation-hint').classList.remove('hidden');
            } else {
                document.getElementById('listening-mode-elements').classList.add('hidden');
                document.getElementById('recitation-mode-elements').classList.remove('hidden');
                document.getElementById('word-translation-hint').classList.add('hidden'); // We use giant text instead
            }
            
            updateQuizUI();
            changeView('quiz-view');
            
            if (mode === 'listening') {
                setTimeout(speakCurrentWord, 500);
            }
        }

        function updateQuizUI() {
            // Never let the previous question's recording keep playing over
            // the new word (this caused audio/text mismatches in Listening).
            stopQuizAudio();
            const word = quizWords[quizIdx];
            document.getElementById('quiz-progress').innerText = `Word ${quizIdx + 1} of ${quizWords.length}`;
            document.getElementById('quiz-score').innerText = `Score: ${quizScore}`;
            
            if (quizMode === 'listening') {
                const hint = document.getElementById('word-translation-hint');
                if (word.zh) {
                    hint.innerText = word.zh;
                    hint.classList.remove('hidden');
                } else {
                    hint.innerText = '';
                    hint.classList.add('hidden');
                }
                syncQuizAccentButton();
                // Warm the Cambridge recording so the first tap is instant.
                prefetchCambridgeAudio(primaryAnswer(word.en));
            } else {
                document.getElementById('giant-chinese-prompt').innerText = word.zh || 'Type the English word';
            }
            
            document.getElementById('quiz-answer-input').value = "";
            document.getElementById('quiz-answer-input').focus();
            hintCount = 0;
            tryAgainCount = 0;
            quizAnswerLocked = false;
            quizRevealMode = false;
            const hintEl = document.getElementById('hint-display');
            if (hintEl) {
                hintEl.classList.remove('text-red-500');
                hintEl.classList.add('text-orange-500');
            }
            const checkBtn = document.getElementById('quiz-check-btn');
            if (checkBtn) checkBtn.innerText = 'Check Next →';
            updateHintDisplay();
        }

        async function speakCurrentWord() {
            if (quizIdx >= quizWords.length) return;
            const epoch = quizEpoch;
            const startedAt = quizIdx;
            const word = primaryAnswer(quizWords[startedAt].en);
            // A single token may use Cambridge's recording. A phrase or
            // phrasal verb must be read in full by the device voice: Cambridge
            // would otherwise play only the first word of the entry.
            const target = cambridgeWordFor(word);
            if (!target) {
                speakWithDevice(word);
                return;
            }
            const url = await cambridgeAudioFor(target);
            if (epoch !== quizEpoch || startedAt !== quizIdx) return;   // moved on
            if (url && await playAudioUrl(url, epoch)) return;
            if (epoch !== quizEpoch || startedAt !== quizIdx) return;
            speakWithDevice(word);
        }

        function provideHint() {
            const word = primaryAnswer(quizWords[quizIdx].en);
            if (hintCount < word.length) {
                hintCount++;
                updateHintDisplay();
            }
        }

        function updateHintDisplay() {
            const word = primaryAnswer(quizWords[quizIdx].en);
            const hintEl = document.getElementById('hint-display');
            if (!hintEl) return;
            // Once the answer is revealed it stays on screen in red, even while
            // the student types it back in.
            if (quizRevealMode) {
                hintEl.innerText = word;
                hintEl.classList.add('text-red-500');
                hintEl.classList.remove('text-orange-500');
                return;
            }
            const userInput = document.getElementById('quiz-answer-input').value.toLowerCase();
            let display = "";
            for (let i = 0; i < word.length; i++) {
                if (i < hintCount) display += word[i];
                else if (word[i] === " ") display += "  ";
                else if (i < userInput.length) display += userInput[i];
                else display += "_";
            }
            hintEl.innerText = display;
        }

        const ENCOURAGE_WORDS = ["Great!", "Awesome!", "Perfect!", "Well done!", "Brilliant!", "Excellent!", "Nice one!", "Superb!", "Amazing!", "Keep it up!"];
        const TRY_AGAIN_WORDS = ["Almost there!", "Try again!", "So close!", "Have another go!", "Not quite, keep trying!", "You can do it!", "One more try!", "Nearly! Try once more!"];

        function showEncouragement() {
            const popup = document.createElement('div');
            popup.className = 'encourage-popup';
            popup.innerText = ENCOURAGE_WORDS[Math.floor(Math.random() * ENCOURAGE_WORDS.length)];
            document.body.appendChild(popup);
            requestAnimationFrame(() => popup.classList.add('show'));
            setTimeout(() => popup.remove(), 1300);
        }

        function showTryAgain() {
            const popup = document.createElement('div');
            popup.className = 'encourage-popup';
            popup.style.color = '#e67700';
            popup.style.borderColor = '#ffec99';
            popup.style.boxShadow = '0 10px 0 #ffec99';
            popup.innerText = TRY_AGAIN_WORDS[Math.floor(Math.random() * TRY_AGAIN_WORDS.length)];
            document.body.appendChild(popup);
            requestAnimationFrame(() => popup.classList.add('show'));
            setTimeout(() => popup.remove(), 1300);
        }

        function checkAnswer() {
            if (quizAnswerLocked || quizIdx >= quizWords.length) return;
            const input = document.getElementById('quiz-answer-input');
            const typed = input ? input.value : '';
            const trimmed = typed.trim();
            const answer = quizWords[quizIdx].en;

            // After the third wrong attempt the answer is on screen in red.
            // The only way forward is to type it back, so tapping the button
            // cannot skip the word.
            if (quizRevealMode) {
                if (!trimmed) {
                    updateMascot('Type the red answer to continue.');
                    if (input) input.focus();
                    return;
                }
                if (isAnswerCorrect(trimmed, answer)) {
                    quizAnswerLocked = true;
                    updateMascot("That's it! Next word…");
                    advanceQuiz();
                } else {
                    showTryAgain();
                    updateMascot('Not quite — copy the red answer exactly.');
                    if (input) { input.focus(); input.select(); }
                }
                return;
            }

            // An empty box is not an attempt. Before this guard, three empty
            // taps on "Check Next" used up the three tries and skipped the word.
            if (!trimmed) {
                showTryAgain();
                updateMascot('Type your answer first, then press Check Next.');
                if (input) input.focus();
                return;
            }

            const isCorrect = isAnswerCorrect(typed, answer);

            if (isCorrect) {
                quizAnswerLocked = true;
                quizResults.push({ word: answer, userAnswer: trimmed, correct: true });
                quizScore += Math.max(1, 10 - hintCount);
                if (quizSource === 'errorbook') removeErrorWord(quizWords[quizIdx]);
                showEncouragement();
                updateMascot("Correct! Great job!");
                advanceQuiz();
            } else {
                tryAgainCount++;
                if (tryAgainCount < 3) {
                    // 1st or 2nd wrong — encourage to try again
                    showTryAgain();
                    const hints = ["Give it another go!", "Try once more!", "You're close, try again!"];
                    updateMascot(hints[Math.floor(Math.random() * hints.length)]);
                    if (input) { input.value = ""; input.focus(); }
                    updateHintDisplay();
                } else {
                    // 3rd wrong — record the miss, reveal the answer, and make
                    // the student type it before the next word appears.
                    quizResults.push({ word: answer, userAnswer: trimmed, correct: false });
                    if (quizSource !== 'errorbook') addErrorWord(quizWords[quizIdx]);
                    quizRevealMode = true;
                    quizAnswerLocked = false;
                    updateHintDisplay();
                    const checkBtn = document.getElementById('quiz-check-btn');
                    if (checkBtn) checkBtn.innerText = 'Type it to continue →';
                    updateMascot(`The answer is "${primaryAnswer(answer)}". Type it to continue.`);
                    if (input) { input.value = ''; input.focus(); }
                }
            }
        }

        function advanceQuiz() {
            quizIdx++;
            if (quizIdx < quizWords.length) {
                updateQuizUI();
                if (quizMode === 'listening') {
                    setTimeout(speakCurrentWord, 300);
                }
            } else {
                finishQuiz();
            }
        }

        function finishQuiz() {
            stopQuizAudio();
            const total = quizWords.length;
            const correctCount = quizResults.filter(r => r.correct).length;
            const accuracy = Math.round((correctCount / total) * 100);

            // Save to local (session-only for guests, so a later visitor is not mixed in)
            const historyStore = (isGuestUser() || previewStudentForm()) ? sessionStorage : localStorage;
            const historyKey = previewStudentForm() ? ('dict_history:preview:' + previewStudentForm()) : (isGuestUser() ? 'dict_history_guest' : 'dict_history');
            const history = JSON.parse(historyStore.getItem(historyKey) || '[]');
            const record = { t: Date.now(), topic: currentTopic, mode: quizMode, score: quizScore, total: total, correct: correctCount, accuracy: accuracy };
            history.push(record);
            historyStore.setItem(historyKey, JSON.stringify(history));

            // Sync to Supabase if a school account is signed in (never for guests or teacher preview)
            let cloudSynced = false;
            if (canUseCloud() && !previewStudentForm()) {
                const payload = {
                    user_id: currentUser.id,
                    email: currentUser.email,
                    nickname: cleanLoginNickname(currentUser.email, currentUser.user_metadata?.full_name || currentUser.email.split('@')[0]),
                    topic: currentTopic,
                    mode: quizMode,
                    score: quizScore,
                    total: total,
                    correct: correctCount
                };
                const insertRow = (row) => sb.from("dictation_results").insert(row);
                insertRow(payload).then(({ error }) => {
                    // Older tables have no correct column; save the rest so the
                    // quiz still syncs until supabase/dictation_accuracy.sql is run.
                    if (error && /correct|column .* does not exist|42703|PGRST204/i.test(String(error.message || ''))) {
                        const legacy = Object.assign({}, payload);
                        delete legacy.correct;
                        insertRow(legacy).then(({ error: retryError }) => {
                            if (retryError) console.error("Dictation save failed:", retryError);
                            else cloudSynced = true;
                        });
                        return;
                    }
                    if (error) console.error("Dictation save failed:", error);
                    else cloudSynced = true;
                });
            }

            // Best score for this topic+mode
            const topicHistory = history.filter(h => h.topic === currentTopic && h.mode === quizMode);
            const best = topicHistory.reduce((a, b) => a.score > b.score ? a : b);

            // Recent 5 records
            const recent = history.slice(-5).reverse();

            const content = document.getElementById('main-container');
            const finalView = document.createElement('div');
            finalView.className = "cat-card p-12 text-center w-full";
            finalView.innerHTML = `
                <div class="text-9xl mb-6">🏆</div>
                <h2 class="text-4xl font-bold text-orange-600 mb-2">Quiz Finished!</h2>
                <p class="text-2xl text-gray-500 mb-4">You earned ${quizScore} points in ${currentTopic}.</p>
                <p class="text-xl text-gray-400 mb-8">Accuracy: ${correctCount}/${total} (${accuracy}%)</p>
                ${previewStudentForm() ? '<p class="text-sm text-amber-600 mb-4">Preview only — this score is not saved to the teacher account or leaderboard.</p>' : (canUseCloud() ? '<p class="text-sm text-green-500 mb-4">☁️ Synced to cloud</p>' : (isGuestUser() ? '<p class="text-sm text-gray-400 mb-4">Guest results stay in this visit only and are not added to any leaderboard.</p>' : '<p class="text-sm text-gray-400 mb-4">Login to sync results across devices</p>'))}

                <div class="bg-orange-50 rounded-2xl p-6 mb-8 border-2 border-orange-100">
                    <h3 class="text-lg font-bold text-orange-600 mb-2">🏅 Best Score (${quizMode})</h3>
                    <p class="text-3xl font-bold text-orange-700">${best.score} pts · ${best.accuracy}%</p>
                </div>

                <div class="text-left mb-8">
                    <h3 class="text-lg font-bold text-gray-600 mb-4">📋 Recent Records</h3>
                    <div class="space-y-2">
                        ${recent.map(r => `
                            <div class="flex justify-between items-center bg-gray-50 rounded-xl px-4 py-3 text-sm">
                                <span class="font-bold text-gray-700">${r.topic}</span>
                                <span class="text-gray-400 capitalize">${r.mode}</span>
                                <span class="font-bold text-orange-600">${r.score} pts</span>
                                <span class="text-gray-400">${r.accuracy}%</span>
                            </div>
                        `).join('')}
                    </div>
                </div>

                <button onclick="quizLeave()" class="btn-paw">Return to Topic</button>
            `;
            
            document.getElementById('quiz-view').classList.add('hidden');
            document.getElementById('main-container').appendChild(finalView);
            window.lastFinalView = finalView;
            // After the result card is on screen, celebrate the daily streak.
            recordDailyPractice('Dictation', { delayMs: 700 });
        }

        const EXAM_FOCUS_CATS = [
            { key: '1', label: '(1) Youngsters', min: 1, max: 17 },
            { key: '2', label: '(2) Family', min: 18, max: 30 },
            { key: '3', label: '(3) Arts & Cultural Lifestyle', min: 31, max: 48 },
            { key: '4', label: '(4) Customs', min: 49, max: 64 },
            { key: '5', label: '(5) Study Trips', min: 65, max: 76 }
        ];

        function matchExamFocusCat(word, catKey) {
            const cat = EXAM_FOCUS_CATS.find(c => c.key === catKey);
            if (!cat) return false;
            const num = parseInt(word.cat);
            return num >= cat.min && num <= cat.max;
        }

        function showWordList(catName) {
            let words = catName === ERROR_BOOK ? errorBook.slice()
                : catName === NEW_VOCAB ? nvPracticeRows().map(w => ({ en: String(w.en || '').trim(), zh: String(w.zh || '').trim() }))
                : catName === MY_NOTEBOOK ? mnPracticeRows().map(w => ({ en: String(w.en || '').trim(), zh: String(w.zh || '').trim() }))
                : categories[catName];
            if (!words || words.length === 0) {
                if (catName === MY_NOTEBOOK) {
                    const saved = typeof mnRows !== 'undefined' ? mnRows : [];
                    updateMascot(mnScope !== 'all' && saved.length
                        ? ('Nothing was added ' + (mnScope === 'yesterday' ? 'yesterday' : 'today') + '. Switch to All.')
                        : 'Your notebook is empty. Add your first word in My Notebook.');
                } else {
                    updateMascot(catName === NEW_VOCAB && nvScope !== 'all' && nvRows.length
                        ? ('Nothing was added ' + (nvScope === 'yesterday' ? 'yesterday' : 'today') + '. Switch to All.')
                        : (catName === NEW_VOCAB ? "This form's word bank is empty." : "No words to revise yet."));
                }
                return;
            }

            const isExamFocus = catName === 'exam focus';
            if (isExamFocus && currentSubCategory) {
                words = words.filter(w => matchExamFocusCat(w, currentSubCategory));
            }

            const container = document.getElementById('word-list-container');
            container.innerHTML = `
                <div class="flex items-center justify-between mb-6">
                    <div>
                        <h2 class="text-3xl font-bold text-orange-600 capitalize">Revision: ${escapeHtml(catName)}</h2>
                        <p class="text-gray-400 mt-1">Study the terms before your dictation.</p>
                    </div>
                    <span class="bg-orange-100 text-orange-600 px-4 py-1.5 rounded-full text-lg font-bold">${words.length} Words</span>
                </div>
                ${isExamFocus ? `
                    <div class="flex flex-wrap gap-2 mb-6">
                        <button onclick="filterRevision('')" class="px-4 py-2 rounded-full font-bold text-sm ${!currentSubCategory ? 'bg-orange-500 text-white' : 'bg-orange-100 text-orange-600'} filter-rev-btn">All</button>
                        ${EXAM_FOCUS_CATS.map(c => `
                            <button onclick="filterRevision('${c.key}')" class="px-4 py-2 rounded-full font-bold text-sm ${currentSubCategory === c.key ? 'bg-orange-500 text-white' : 'bg-orange-100 text-orange-600'} filter-rev-btn">${c.label}</button>
                        `).join('')}
                    </div>
                ` : ''}
                <div id="word-list-items" class="space-y-3">
                    ${words.map(w => `
                        <div class="word-list-item${catName === MY_NOTEBOOK ? ' flex-wrap gap-2' : ''}">
                            <span class="font-bold text-2xl text-gray-800">${w.en ? escapeHtml(w.en) : '<span class="text-gray-300">English later</span>'}</span>
                            <span class="text-gray-400 font-medium text-xl">${w.zh ? escapeHtml(w.zh) : ''}${catName === MY_NOTEBOOK && w.en ? ` <a href="${escapeHtml(cambridgeDictionaryUrl(w.en))}" target="_blank" rel="noopener noreferrer" class="ml-2 text-sm font-bold text-blue-600 underline">Cambridge Dictionary</a>` : ''}</span>
                        </div>
                    `).join('')}
                </div>
            `;
            changeView('word-list-view');
            recordGuestUsage('Dictation: Revision', catName || '');
            wordListBack = catName === ERROR_BOOK ? 'errorbook' : 'topic';
        }

        function filterRevision(cat) {
            currentSubCategory = cat;
            showWordList(currentTopic);
        }

        // Handle Enter key in quiz
        document.getElementById('quiz-answer-input')?.addEventListener('keypress', (e) => {
            if (e.key === 'Enter') checkAnswer();
        });

        // Some browsers fill speechSynthesis.getVoices() asynchronously.
        if (typeof speechSynthesis !== 'undefined' && speechSynthesis.addEventListener) {
            speechSynthesis.addEventListener('voiceschanged', syncQuizAccentButton);
        }

