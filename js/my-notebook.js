/* LearniTY Dictation — My Notebook (per-student own word bank + Cambridge).
   Loaded right after js/new-vocab.js. Students type English; the 中文 is
   auto-filled from Cambridge Dictionary and can be edited or picked from a
   meaning chip. Saved words sync through Supabase for the signed-in school
   account and feed Listening / Recitation / Revision. */

        const MN_POLL_MS = 4000;
        let mnTimer = 0;
        let mnScope = 'all';
        let mnRows = [];
        let mnSig = '';
        let mnSchemaMissing = false;
        let mnEditingId = null;
        let mnFetchGen = 0;
        let mnSaving = false;

        function mnCanUseNotebook() {
            return typeof canUseCloud === 'function' && canUseCloud()
                && (typeof isGuestUser !== 'function' || !isGuestUser())
                && (typeof previewStudentForm !== 'function' || !previewStudentForm());
        }

        function mnAccessMessage() {
            if (typeof previewStudentForm === 'function' && previewStudentForm()) {
                return 'You are previewing a student account. Preview will not save a My Notebook — sign in with your own school account to keep words.';
            }
            if (typeof isGuestUser === 'function' && isGuestUser()) {
                return 'My Notebook is for school accounts. Sign in with your school account (not as a guest) to save your own words.';
            }
            return 'Sign in with your school account to use My Notebook.';
        }

        function mnShowActivities(show) {
            const activities = document.getElementById('dictation-activities');
            if (activities) activities.classList.toggle('hidden', !show);
        }

        function mnAddedToday(iso) {
            return typeof vocabWordAddedOnHkDay === 'function' && vocabWordAddedOnHkDay(iso, 0);
        }

        function mnAddedYesterday(iso) {
            return typeof vocabWordAddedOnHkDay === 'function' && vocabWordAddedOnHkDay(iso, -1);
        }

        function mnHasEnglish(w) {
            return !!String(w && w.en || '').trim();
        }

        function mnPracticeRows() {
            if (typeof filterNewVocabByScope === 'function') {
                return filterNewVocabByScope(mnRows, mnScope);
            }
            if (mnScope === 'today') return mnRows.filter(w => mnAddedToday(w.created_at));
            if (mnScope === 'yesterday') return mnRows.filter(w => mnAddedYesterday(w.created_at));
            return mnRows.slice();
        }

        function mnQuizRows() {
            return mnPracticeRows().filter(mnHasEnglish).map(w => ({
                en: String(w.en).trim(),
                zh: String(w.zh || '').trim()
            }));
        }

        function mnApplyPractice() {
            categories[MY_NOTEBOOK] = mnQuizRows();
        }

        function mnPaintScope() {
            const todayBtn = document.getElementById('mn-scope-today');
            const allBtn = document.getElementById('mn-scope-all');
            const yesterdayBtn = document.getElementById('mn-scope-yesterday');
            if (!todayBtn || !allBtn) return;
            mnScope = typeof normalizeVocabDateScope === 'function'
                ? normalizeVocabDateScope(mnScope)
                : (mnScope === 'today' || mnScope === 'yesterday' ? mnScope : 'all');
            if (yesterdayBtn) yesterdayBtn.classList.remove('hidden');
            const on = 'bg-orange-500 text-white';
            const off = 'bg-orange-100 text-orange-600';
            todayBtn.className = 'px-4 py-2 rounded-full font-bold text-sm ' + (mnScope === 'today' ? on : off);
            allBtn.className = 'px-4 py-2 rounded-full font-bold text-sm ' + (mnScope === 'all' ? on : off);
            if (yesterdayBtn) {
                yesterdayBtn.className = 'px-4 py-2 rounded-full font-bold text-sm ' + (mnScope === 'yesterday' ? on : off);
            }
        }

        function mnSetScope(scope) {
            mnScope = typeof normalizeVocabDateScope === 'function'
                ? normalizeVocabDateScope(scope)
                : (scope === 'today' || scope === 'yesterday' ? scope : 'all');
            mnPaintScope();
            mnApplyPractice();
            mnRenderStatus();
            mnRenderList();
            const listView = document.getElementById('word-list-view');
            if (listView && !listView.classList.contains('hidden') && currentTopic === MY_NOTEBOOK) showWordList(MY_NOTEBOOK);
        }

        function mnHide() {
            const panel = document.getElementById('mn-panel');
            if (panel) panel.classList.add('hidden');
            // New Vocab owns the activity grid while its own panel is open.
            if (currentTopic !== NEW_VOCAB) mnShowActivities(true);
        }

        function mnStopPoll() {
            if (mnTimer) { clearInterval(mnTimer); mnTimer = 0; }
        }

        function mnStartPoll() {
            mnStopPoll();
            mnTimer = setInterval(() => {
                const sub = document.getElementById('sub-category-view');
                const list = document.getElementById('word-list-view');
                const onSub = sub && !sub.classList.contains('hidden');
                const onList = list && !list.classList.contains('hidden');
                if (currentTopic === MY_NOTEBOOK && (onSub || onList) && mnCanUseNotebook()) mnRefresh(false);
                else mnStopPoll();
            }, MN_POLL_MS);
        }

        function mnSqlSetupHtml() {
            return 'My Notebook needs a one-time setup. A teacher should paste <code>supabase/my_notebook.sql</code> into the <strong>Supabase SQL editor</strong> for project mggnwzirjmibreimrwiq (clear the editor first; do not re-run old incremental files), then refresh this page. Students do not run this.';
        }

        function mnShowFeedback(html, isError) {
            const box = document.getElementById('mn-feedback');
            if (!box) return;
            if (!html) {
                box.classList.add('hidden');
                box.innerHTML = '';
                return;
            }
            box.classList.remove('hidden');
            box.className = 'mb-4 p-4 rounded-2xl border-2 font-bold text-sm leading-relaxed ' + (isError
                ? 'border-amber-200 bg-amber-50 text-amber-800'
                : 'border-green-200 bg-green-50 text-green-800');
            box.innerHTML = html;
        }

        function mnEnter() {
            const panel = document.getElementById('mn-panel');
            if (panel) panel.classList.remove('hidden');
            recordGuestUsage('My Notebook');
            const allowed = mnCanUseNotebook();
            const editor = document.getElementById('mn-editor');
            const scope = document.getElementById('mn-scope');
            if (editor) editor.classList.toggle('hidden', !allowed);
            if (scope) scope.classList.toggle('hidden', !allowed);
            if (!allowed) {
                mnRows = [];
                mnApplyPractice();
                mnShowActivities(false);
                mnPaintScope();
                mnRenderStatus();
                mnRenderList();
                mnShowFeedback('', false);
                return;
            }
            // Start from an empty bank until the fresh fetch lands so a
            // different account's words can never leak into practice.
            mnRows = [];
            mnApplyPractice();
            mnShowActivities(false);
            mnPaintScope();
            const status = document.getElementById('mn-status');
            if (status) status.innerText = 'Loading My Notebook…';
            const list = document.getElementById('mn-editor-list');
            if (list) list.innerHTML = '';
            mnShowFeedback('', false);
            mnRefresh(true);
            mnStartPoll();
        }

        async function mnRefresh(force) {
            if (!mnCanUseNotebook()) {
                mnRows = [];
                mnApplyPractice();
                mnShowActivities(false);
                mnRenderStatus();
                mnRenderList();
                return;
            }
            const gen = ++mnFetchGen;
            const status = document.getElementById('mn-status');
            const activities = document.getElementById('dictation-activities');
            const { data, error } = await sb.from('my_notebook_words')
                .select('id,en,zh,created_at,updated_at')
                .order('id');
            if (gen !== mnFetchGen) return;
            if (error) {
                mnSchemaMissing = isMissingSchema(error.message);
                mnRows = [];
                mnApplyPractice();
                if (activities) activities.classList.add('hidden');
                if (status) status.innerText = mnSchemaMissing
                    ? 'My Notebook is not ready yet — the notebook table has not been created.'
                    : 'Could not load My Notebook.';
                mnShowFeedback(mnSchemaMissing ? mnSqlSetupHtml() : ('Could not load My Notebook: ' + escapeHtml(error.message || '')), true);
                mnRenderList();
                return;
            }
            mnSchemaMissing = false;
            const rows = data || [];
            const sig = mnRowSigFor(rows);
            const typing = document.activeElement && (document.activeElement.id === 'mn-en' || document.activeElement.id === 'mn-zh');
            mnRows = rows;
            mnApplyPractice();
            if (activities) activities.classList.remove('hidden');
            const fb = document.getElementById('mn-feedback');
            if (fb && fb.className.indexOf('amber-') !== -1) mnShowFeedback('', false);
            mnRenderStatus();
            if (force || (sig !== mnSig && !typing)) {
                mnSig = sig;
                mnRenderList();
                const listView = document.getElementById('word-list-view');
                if (!force && listView && !listView.classList.contains('hidden') && currentTopic === MY_NOTEBOOK) showWordList(MY_NOTEBOOK);
            } else if (!typing) {
                mnSig = sig;
            }
        }

        function mnRenderStatus() {
            const status = document.getElementById('mn-status');
            if (!status) return;
            if (!mnCanUseNotebook()) {
                status.innerText = mnAccessMessage();
                return;
            }
            if (mnSchemaMissing) {
                status.innerText = 'My Notebook is not ready yet — the notebook table has not been created.';
                return;
            }
            const todayCount = mnRows.filter(w => mnAddedToday(w.created_at)).length;
            const showing = mnPracticeRows().length;
            if (!mnRows.length) {
                status.innerText = 'Your notebook is empty. Type the English word above and press Confirm — Cambridge fills the 中文.';
                return;
            }
            const newest = mnRows.reduce((a, w) => !a || w.updated_at > a ? w.updated_at : a, '');
            const when = typeof hkDate === 'function' ? hkDate(newest) : '';
            const scopeLabel = mnScope === 'today' ? (showing + ' added today')
                : (mnScope === 'yesterday' ? (showing + ' added yesterday') : (showing + ' in your notebook'));
            status.innerText = 'My Notebook · ' + mnRows.length + ' saved · ' + todayCount + ' added today · practising ' + scopeLabel + (when ? ' · updated ' + when : '');
        }

        function mnRenderList() {
            const list = document.getElementById('mn-editor-list');
            if (!list) return;
            if (!mnCanUseNotebook()) {
                list.innerHTML = '';
                return;
            }
            const rows = mnPracticeRows();
            if (!rows.length) {
                list.innerHTML = '<p class="text-gray-400 text-sm">' + (
                    mnScope === 'today' && mnRows.length
                        ? 'Nothing added today. Switch to All to see the rest of your notebook.'
                        : (mnScope === 'yesterday' && mnRows.length
                            ? 'Nothing added yesterday. Switch to All to see the rest of your notebook.'
                            : 'No words in your notebook yet.')
                ) + '</p>';
                return;
            }
            list.innerHTML = rows.map(w => {
                const url = cambridgeDictionaryUrl(w.en);
                return `
                <div class="flex items-center justify-between gap-3 bg-white rounded-xl px-3 py-2">
                    <div class="min-w-0">
                        <span class="font-bold text-gray-800">${w.en ? escapeHtml(w.en) : '<span class="text-gray-300">English needed</span>'}</span>
                        <span class="text-gray-400 ml-2">${w.zh ? escapeHtml(w.zh) : '<span class="text-gray-300">中文 later</span>'}</span>
                        ${mnAddedToday(w.created_at) ? '<span class="ml-2 text-[10px] font-bold px-2 py-0.5 rounded-full bg-orange-100 text-orange-600">today</span>'
                            : (mnAddedYesterday(w.created_at) ? '<span class="ml-2 text-[10px] font-bold px-2 py-0.5 rounded-full bg-amber-100 text-amber-700">yesterday</span>' : '')}
                        ${url ? '<a href="' + escapeHtml(url) + '" target="_blank" rel="noopener noreferrer" class="ml-2 text-[11px] font-bold text-blue-600 underline">Cambridge Dictionary</a>' : ''}
                    </div>
                    <div class="flex items-center gap-2 shrink-0">
                        <button type="button" onclick="mnBeginEdit(${Number(w.id)})" class="text-xs font-bold text-orange-600">Edit</button>
                        <button type="button" onclick="mnDeleteWord(${Number(w.id)})" title="Delete word" aria-label="Delete word" class="w-9 h-9 bg-white border-2 border-red-100 text-red-500 rounded-full font-bold text-xl leading-none flex items-center justify-center">−</button>
                    </div>
                </div>`;
            }).join('');
        }

        let mnCambridgeTimer = null;
        let mnCambridgeSeq = 0;
        let mnAutoZh = '';
        let mnCambridgeWord = '';
        let mnCambridgeMeanings = [];

        function mnClearCambridge() {
            if (mnCambridgeTimer) { clearTimeout(mnCambridgeTimer); mnCambridgeTimer = null; }
            mnCambridgeSeq += 1;
            mnAutoZh = '';
            mnCambridgeWord = '';
            mnCambridgeMeanings = [];
            const box = document.getElementById('mn-cambridge');
            if (box) { box.classList.add('hidden'); box.innerHTML = ''; }
        }

        function mnNormalizeLookupWord(raw) {
            return String(raw || '').trim().replace(/\s+/g, ' ');
        }

        function mnCanLookup(word) {
            return /^[A-Za-z][A-Za-z0-9 .'\-]{0,79}$/.test(word);
        }

        function mnDefaultZh(meanings) {
            const texts = [];
            const seen = new Set();
            (meanings || []).forEach(m => {
                const t = String(m && m.text || '').trim();
                if (!t || seen.has(t)) return;
                seen.add(t);
                texts.push(t);
            });
            return texts.slice(0, 3).join('；');
        }

        function mnPaintCambridge(state, payload) {
            const box = document.getElementById('mn-cambridge');
            if (!box) return;
            if (!state) { box.classList.add('hidden'); box.innerHTML = ''; return; }
            box.classList.remove('hidden');
            if (state === 'loading') {
                box.innerHTML = 'Looking up Cambridge Dictionary…';
                return;
            }
            if (state === 'error') {
                box.innerHTML = 'Could not reach Cambridge Dictionary. Type the 中文 yourself.';
                return;
            }
            if (state === 'empty') {
                box.innerHTML = 'No Cambridge match — you can type the 中文 yourself.';
                return;
            }
            const meanings = (payload && payload.meanings) || [];
            mnCambridgeMeanings = meanings;
            const chips = meanings.map((m, i) => {
                const label = escapeHtml(m.text);
                return '<button type="button" onclick="mnPickCambridge(' + i + ')" class="px-3 py-1 rounded-full bg-white border-2 border-orange-100 text-orange-700 text-sm font-bold hover:bg-orange-100">' + label + '</button>';
            }).join(' ');
            box.innerHTML = '<p class="mb-2">Cambridge Dictionary (you can edit the 中文):</p><div class="flex flex-wrap gap-2">' + chips + '</div>';
        }

        function mnPickCambridge(i) {
            if (!mnCanUseNotebook()) return;
            const item = mnCambridgeMeanings[i];
            if (!item) return;
            const zh = document.getElementById('mn-zh');
            if (zh) zh.value = item.text;
            mnAutoZh = item.text;
        }

        function mnScheduleCambridge() {
            if (mnCambridgeTimer) clearTimeout(mnCambridgeTimer);
            mnCambridgeTimer = setTimeout(function () { mnLookupCambridge(false); }, 600);
        }

        async function mnLookupCambridge(force) {
            if (mnCambridgeTimer) { clearTimeout(mnCambridgeTimer); mnCambridgeTimer = null; }
            if (!mnCanUseNotebook()) return;
            const enEl = document.getElementById('mn-en');
            const word = mnNormalizeLookupWord(enEl && enEl.value);
            if (!mnCanLookup(word)) {
                if (force) mnPaintCambridge('empty');
                else if (!word) mnPaintCambridge('');
                return;
            }
            const zhEl = document.getElementById('mn-zh');
            const currentZh = zhEl ? zhEl.value.trim() : '';
            const canFill = !currentZh || currentZh === mnAutoZh;
            if (!force && word === mnCambridgeWord && currentZh && currentZh === mnAutoZh) return;
            const seq = ++mnCambridgeSeq;
            mnPaintCambridge('loading');
            try {
                const res = await fetch('/api/cambridge?word=' + encodeURIComponent(word));
                const data = await res.json().catch(function () { return {}; });
                if (seq !== mnCambridgeSeq) return;
                if (!res.ok) { mnPaintCambridge('error'); return; }
                const meanings = Array.isArray(data.meanings) ? data.meanings : [];
                mnCambridgeWord = word;
                if (!data.found || !meanings.length) {
                    mnPaintCambridge('empty');
                    return;
                }
                mnPaintCambridge('found', { meanings: meanings });
                if (zhEl && canFill) {
                    const filled = mnDefaultZh(meanings);
                    if (filled) {
                        zhEl.value = filled;
                        mnAutoZh = filled;
                    }
                }
            } catch (e) {
                if (seq !== mnCambridgeSeq) return;
                mnPaintCambridge('error');
            }
        }

        function mnBeginEdit(id) {
            if (!mnCanUseNotebook()) return;
            const row = mnRows.find(w => Number(w.id) === Number(id));
            if (!row) return;
            mnEditingId = row.id;
            mnClearCambridge();
            const en = document.getElementById('mn-en');
            const zh = document.getElementById('mn-zh');
            if (en) en.value = row.en;
            if (zh) zh.value = row.zh || '';
            const save = document.getElementById('mn-save-btn');
            if (save) { save.title = 'Confirm'; save.setAttribute('aria-label', 'Confirm'); save.textContent = 'Confirm'; }
            if (en) en.focus();
        }

        function mnComposerKey(event) {
            if (event.key === 'Enter') {
                event.preventDefault();
                mnSaveWord();
            }
        }

        function mnStartNewWord() {
            mnCancelEdit();
            const en = document.getElementById('mn-en');
            if (en) {
                en.focus();
                if (typeof en.scrollIntoView === 'function') en.scrollIntoView({ block: 'nearest' });
            }
        }

        function mnRowSigFor(rows) {
            return (rows || []).map(w => [w.id, w.en, w.zh, w.created_at, w.updated_at].join('\t')).join('\n');
        }

        function mnRowSig() {
            return mnRowSigFor(mnRows);
        }

        function mnPaintLocal() {
            mnSig = mnRowSig();
            mnApplyPractice();
            mnRenderStatus();
            mnRenderList();
        }

        function mnUpsertLocal(row) {
            if (!row || row.id == null) return;
            if (!row.created_at) row.created_at = new Date().toISOString();
            const idx = mnRows.findIndex(w => Number(w.id) === Number(row.id));
            if (idx >= 0) mnRows[idx] = Object.assign({}, mnRows[idx], row);
            else mnRows.push(row);
            mnRows.sort((a, b) => Number(a.id) - Number(b.id));
            mnPaintLocal();
        }

        function mnRemoveLocal(id) {
            mnRows = mnRows.filter(w => Number(w.id) !== Number(id));
            mnPaintLocal();
        }

        function mnCancelEdit() {
            mnEditingId = null;
            mnClearCambridge();
            const en = document.getElementById('mn-en');
            const zh = document.getElementById('mn-zh');
            if (en) en.value = '';
            if (zh) zh.value = '';
            const save = document.getElementById('mn-save-btn');
            if (save) { save.title = 'Confirm'; save.setAttribute('aria-label', 'Confirm'); save.textContent = 'Confirm'; }
        }

        function mnWordKey(value) {
            return String(value || '').trim().toLowerCase().replace(/\s+/g, ' ');
        }

        async function mnSaveWord() {
            if (!mnCanUseNotebook() || mnSaving) return;
            const enEl = document.getElementById('mn-en');
            const zhEl = document.getElementById('mn-zh');
            const en = String(enEl && enEl.value || '').trim();
            const zh = String(zhEl && zhEl.value || '').trim();
            if (!en) {
                const msg = 'Type the English word first — English is required to save a notebook word.';
                updateMascot(msg);
                mnShowFeedback(escapeHtml(msg), true);
                return;
            }
            const editingId = mnEditingId;
            const key = mnWordKey(en);
            const duplicate = mnRows.find(w => Number(w.id) !== Number(editingId) && mnWordKey(w.en) === key);
            if (duplicate) {
                const msg = '“' + en + '” is already in your notebook. Edit that word instead, or type a different one.';
                updateMascot(msg);
                mnShowFeedback(escapeHtml(msg), true);
                return;
            }
            const userId = currentUser && currentUser.id;
            if (!userId) {
                const msg = mnAccessMessage();
                updateMascot(msg);
                mnShowFeedback(escapeHtml(msg), true);
                return;
            }
            mnSaving = true;
            const saveBtn = document.getElementById('mn-save-btn');
            if (saveBtn) saveBtn.disabled = true;
            let data, error;
            try {
                if (editingId) {
                    ({ data, error } = await sb.from('my_notebook_words')
                        .update({ en, zh })
                        .eq('id', editingId)
                        .select('id,en,zh,created_at,updated_at')
                        .maybeSingle());
                } else {
                    ({ data, error } = await sb.from('my_notebook_words')
                        .insert({ user_id: currentUser.id, en, zh })
                        .select('id,en,zh,created_at,updated_at')
                        .maybeSingle());
                }
            } finally {
                mnSaving = false;
                if (saveBtn) saveBtn.disabled = false;
            }
            if (error) {
                const unique = error.code === '23505' || /duplicate key|unique constraint|23505/i.test(error.message || '');
                const missing = isMissingSchema(error.message);
                const msg = unique
                    ? ('“' + en + '” is already in your notebook. Edit that word instead.')
                    : missing
                    ? 'Confirm could not save the word because the My Notebook table is missing.'
                    : ('Could not save that word: ' + (error.message || 'please try again.'));
                updateMascot(msg);
                mnShowFeedback(missing ? (escapeHtml(msg) + ' ' + mnSqlSetupHtml()) : escapeHtml(msg), true);
                console.warn(error.message);
                return;
            }
            if (!data) {
                const msg = 'The word was not saved. Check that you are signed in with your school account and that supabase/my_notebook.sql has been run.';
                updateMascot(msg);
                mnShowFeedback(escapeHtml(msg), true);
                return;
            }
            mnUpsertLocal(data);
            mnStartNewWord();
            await mnRefresh(true);
            const visible = mnPracticeRows().some(w => String(w.en || '').trim() === en && String(w.zh || '').trim() === zh)
                || mnRows.some(w => String(w.en || '').trim() === en && String(w.zh || '').trim() === zh);
            if (!visible && (mnScope === 'today' || mnScope === 'yesterday')) {
                // Saved, but the current date filter hid it — switch so the new word is on screen.
                mnSetScope('all');
            }
            let savedMsg = 'Saved “' + escapeHtml(en) + '” to My Notebook. It is in the list below and ready for Listening, Recitation and Revision.';
            if (!zh) savedMsg += ' Add the 中文 if you want this word in Recitation.';
            mnShowFeedback(savedMsg, false);
        }

        async function mnDeleteWord(id) {
            if (!mnCanUseNotebook() || mnSaving) return;
            mnSaving = true;
            const { error } = await sb.from('my_notebook_words').delete().eq('id', id);
            mnSaving = false;
            if (error) {
                updateMascot('Could not delete that word.');
                console.warn(error.message);
                return;
            }
            if (Number(mnEditingId) === Number(id)) mnCancelEdit();
            mnRemoveLocal(id);
            mnRefresh(true);
        }

        // Cambridge's entry URL uses the same slug as api/cambridge.js:
        // lower case, spaces to hyphens, then encodeURIComponent.
        function cambridgeDictionaryUrl(word) {
            const normalized = String(word || '').trim().replace(/\s+/g, ' ');
            if (!normalized) return '';
            const slug = normalized.toLowerCase().replace(/\s+/g, '-');
            return 'https://dictionary.cambridge.org/dictionary/english-chinese-traditional/' + encodeURIComponent(slug);
        }
