/* Unit tests for My Notebook. No browser, no network, no database:
   js/shared.js and js/my-notebook.js are vm-loaded so the real date-scope,
   access-guard and Cambridge URL helpers run. The rest are source checks. */

'use strict';

const test = require('node:test');
const assert = require('node:assert');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');

const root = path.join(__dirname, '..');
const sharedSource = fs.readFileSync(path.join(root, 'js', 'shared.js'), 'utf8');
const notebookSource = fs.readFileSync(path.join(root, 'js', 'my-notebook.js'), 'utf8');
const dictationSource = fs.readFileSync(path.join(root, 'js', 'dictation.js'), 'utf8');
const wordBattleSource = fs.readFileSync(path.join(root, 'js', 'word-battle.js'), 'utf8');
const indexSource = fs.readFileSync(path.join(root, 'index.html'), 'utf8');
const swSource = fs.readFileSync(path.join(root, 'sw.js'), 'utf8');

function makeStorage() {
    const map = new Map();
    return {
        getItem(k) { return map.has(k) ? map.get(k) : null; },
        setItem(k, v) { map.set(k, String(v)); },
        removeItem(k) { map.delete(k); },
        clear() { map.clear(); }
    };
}

function makeClassList() {
    const set = new Set();
    return {
        add(...names) { names.forEach(n => set.add(n)); },
        remove(...names) { names.forEach(n => set.delete(n)); },
        contains(n) { return set.has(n); },
        toggle(n, force) {
            const on = force === undefined ? !set.has(n) : !!force;
            if (on) set.add(n); else set.delete(n);
            return on;
        }
    };
}

function loadApp() {
    const noop = function () {};
    const el = {
        id: '',
        innerHTML: '',
        textContent: '',
        style: {},
        dataset: {},
        classList: makeClassList(),
        value: '',
        src: '',
        setAttribute: noop,
        getAttribute() { return ''; },
        appendChild: noop,
        addEventListener: noop,
        removeEventListener: noop,
        focus: noop,
        getContext() { return null; }
    };
    const document = {
        readyState: 'complete',
        body: el,
        documentElement: el,
        getElementById() { return null; },
        querySelector() { return null; },
        querySelectorAll() { return []; },
        createElement() { return el; },
        addEventListener: noop,
        removeEventListener: noop
    };
    const sb = {
        auth: {
            onAuthStateChange() { return { data: { subscription: { unsubscribe: noop } } }; },
            getSession() { return Promise.resolve({ data: { session: null } }); },
            signOut() { return Promise.resolve({ error: null }); }
        },
        from() { return { select() { return this; }, eq() { return this; }, order() { return this; }, limit() { return Promise.resolve({ data: [], error: null }); }, then(res) { return Promise.resolve({ data: [], error: null }).then(res); } }; },
        rpc() { return Promise.resolve({ data: null, error: null }); }
    };
    const window = {
        supabase: { createClient() { return sb; } },
        location: { origin: 'https://tydictation.vercel.app', href: 'https://tydictation.vercel.app/', search: '' },
        addEventListener: noop,
        removeEventListener: noop,
        setTimeout: function () { return 0; },
        clearTimeout: noop,
        setInterval: function () { return 0; },
        clearInterval: noop,
        requestAnimationFrame() { return 0; },
        cancelAnimationFrame: noop,
        confirm() { return true; }
    };
    const sandbox = {
        console: { log: noop, warn: noop, error: noop },
        window,
        document,
        navigator: { userAgent: 'unit-test-agent' },
        localStorage: makeStorage(),
        sessionStorage: makeStorage(),
        location: window.location,
        addEventListener: noop,
        removeEventListener: noop,
        setTimeout: function () { return 0; },
        clearTimeout: noop,
        setInterval: function () { return 0; },
        clearInterval: noop,
        requestAnimationFrame() { return 0; },
        cancelAnimationFrame: noop,
        fetch() { return Promise.resolve({ ok: true, json() { return Promise.resolve([]); } }); },
        Intl, Date, Math, JSON, Set, Map, Number, String, Array, Object,
        isFinite, parseInt, parseFloat, Promise, RegExp, Error, encodeURIComponent, decodeURIComponent
    };
    sandbox.globalThis = sandbox;
    vm.createContext(sandbox);
    vm.runInContext(sharedSource, sandbox, { filename: 'shared.js' });
    vm.runInContext(notebookSource, sandbox, { filename: 'my-notebook.js' });
    return sandbox;
}

const app = loadApp();

function setAccess(config) {
    const c = config || {};
    app.canUseCloud = function () { return !!c.cloud; };
    app.isGuestUser = function () { return !!c.guest; };
    app.previewStudentForm = function () { return c.preview || ''; };
}

function functionSection(src, name) {
    const start = src.indexOf('function ' + name + '(');
    if (start === -1) return '';
    const rest = src.slice(start + 10);
    const next = rest.search(/\n        (?:async )?function /);
    return next === -1 ? src.slice(start) : src.slice(start, start + 10 + next);
}

/* ------------------------------------------------------------------ */
/* 1) Date scopes use Asia/Hong_Kong and created_at, not updated_at   */
/* ------------------------------------------------------------------ */

test('My Notebook uses the shared HKT date scopes on created_at', () => {
    const now = '2026-11-26T01:00:00.000Z'; // 26 Nov 09:00 HKT
    const rows = [
        { id: 1, en: 'yesterday', created_at: '2026-11-25T15:59:59.000Z' }, // 25 Nov 23:59:59 HKT
        { id: 2, en: 'today', created_at: '2026-11-25T20:00:00.000Z' },     // 26 Nov 04:00 HKT
        { id: 3, en: 'older', created_at: '2026-11-20T04:00:00.000Z' },     // 20 Nov HKT
        { id: 4, en: 'today-later', created_at: '2026-11-26T04:00:00.000Z' }, // 26 Nov 12:00 HKT
        {
            id: 5,
            en: 'edited-today',
            created_at: '2026-11-25T04:00:00.000Z', // 25 Nov 12:00 HKT (yesterday)
            updated_at: '2026-11-26T04:00:00.000Z'  // edited today
        }
    ];

    // Rows 1 and 2 share the same UTC calendar date but fall on different
    // Hong Kong days. That is the HKT rule My Notebook relies on.
    assert.deepEqual(app.filterNewVocabByScope(rows, 'today', now).map(w => w.id), [2, 4]);
    assert.deepEqual(app.filterNewVocabByScope(rows, 'yesterday', now).map(w => w.id), [1, 5]);
    assert.deepEqual(app.filterNewVocabByScope(rows, 'all', now).map(w => w.id), [1, 2, 3, 4, 5]);
    assert.deepEqual(app.filterNewVocabByScope(rows, 'nonsense', now).map(w => w.id), [1, 2, 3, 4, 5]);

    // Editing an old word today must not move it into "Added today".
    assert.equal(app.filterNewVocabByScope([rows[4]], 'today', now).length, 0);
    assert.equal(app.filterNewVocabByScope([rows[4]], 'yesterday', now).length, 1);

    // The practice helper keeps the same default.
    assert.ok(notebookSource.indexOf("let mnScope = 'all';") !== -1);
    assert.ok(notebookSource.indexOf('filterNewVocabByScope(mnRows, mnScope)') !== -1);
});

/* ------------------------------------------------------------------ */
/* 2) Access guards                                                    */
/* ------------------------------------------------------------------ */

test('mnCanUseNotebook allows school accounts and the teacher, blocks guests/preview', () => {
    setAccess({ cloud: true, guest: false, preview: '' });
    assert.equal(app.mnCanUseNotebook(), true, 'normal school/teacher account');

    setAccess({ cloud: true, guest: true, preview: '' });
    assert.equal(app.mnCanUseNotebook(), false, 'guest is blocked even if cloud-like');

    setAccess({ cloud: false, guest: false, preview: '' });
    assert.equal(app.mnCanUseNotebook(), false, 'signed-out users are blocked');

    setAccess({ cloud: true, guest: false, preview: 'F4' });
    assert.equal(app.mnCanUseNotebook(), false, 'teacher preview-as-student is blocked');
});

test('guest and preview messages tell students what to do, and write paths bail out', () => {
    assert.match(notebookSource, /school account/i);
    assert.match(notebookSource, /not as a guest/i);
    assert.match(notebookSource, /preview will not save/i);

    assert.ok(functionSection(notebookSource, 'mnRefresh').indexOf('mnCanUseNotebook()') !== -1);
    assert.ok(functionSection(notebookSource, 'mnSaveWord').indexOf('mnCanUseNotebook()') !== -1);
    assert.ok(functionSection(notebookSource, 'mnDeleteWord').indexOf('mnCanUseNotebook()') !== -1);
    assert.ok(functionSection(notebookSource, 'mnLookupCambridge').indexOf('mnCanUseNotebook()') !== -1);

    // Opening the topic must hide practice for people who cannot save.
    assert.ok(functionSection(notebookSource, 'mnEnter').indexOf('mnShowActivities(false)') !== -1);
});

/* ------------------------------------------------------------------ */
/* 3) Topic / practice wiring                                         */
/* ------------------------------------------------------------------ */

test('Dictation Master adds the My Notebook tile after New Vocab', () => {
    const nvTile = dictationSource.indexOf("'New Vocab', () => selectTopic(NEW_VOCAB)");
    const mnTile = dictationSource.indexOf("'My Notebook', () => selectTopic(MY_NOTEBOOK)");
    assert.ok(nvTile !== -1, 'New Vocab tile exists');
    assert.ok(mnTile !== -1, 'My Notebook tile exists');
    assert.ok(mnTile > nvTile, 'My Notebook is added after New Vocab');
    assert.ok(dictationSource.indexOf("'📓', 'My Notebook'") !== -1, 'notebook emoji');

    assert.equal(wordBattleSource.indexOf('My Notebook'), -1, 'Word Battle never offers My Notebook');
});

test('startQuiz treats My Notebook like New Vocab (no 15 cap, empty and Recitation messages)', () => {
    const quizStart = dictationSource.indexOf('function startQuiz(mode, source)');
    const quizBody = dictationSource.slice(quizStart, dictationSource.indexOf('function updateQuizUI()', quizStart));
    assert.ok(quizBody.indexOf('currentTopic === MY_NOTEBOOK') !== -1, 'notebook has its own empty-bank branch');
    assert.ok(quizBody.indexOf('mnPracticeRows()') !== -1, 'empty-bank branch reads notebook rows');
    assert.ok(quizBody.indexOf('Recitation shows the 中文') !== -1, 'Recitation 中文 warning');

    assert.ok(quizBody.indexOf(
        "const limit = (currentTopic === NEW_VOCAB || currentTopic === MY_NOTEBOOK || quizSource === 'errorbook') ? allWords.length : 15;"
    ) !== -1, 'notebook is not capped at 15 words');
});

test('showWordList reads mnPracticeRows and links My Notebook words to Cambridge', () => {
    const listStart = dictationSource.indexOf('function showWordList(catName)');
    const listBody = dictationSource.slice(listStart, dictationSource.indexOf('function filterRevision', listStart));
    assert.ok(listBody.indexOf('catName === MY_NOTEBOOK ? mnPracticeRows()') !== -1, 'Revision reads notebook rows');
    assert.ok(listBody.indexOf('Your notebook is empty.') !== -1, 'empty notebook message');
    assert.ok(listBody.indexOf('cambridgeDictionaryUrl(w.en)') !== -1, 'Revision uses the Cambridge URL helper');
    assert.ok(listBody.indexOf('target="_blank"') !== -1, 'Revision link opens in a new tab');
});

test('changeView enters/hides the notebook and keeps the right poll alive', () => {
    assert.ok(sharedSource.indexOf('const MY_NOTEBOOK = \'My Notebook\';') !== -1, 'topic constant');
    assert.ok(sharedSource.indexOf('"My Notebook": "My Notebook"') !== -1, 'topic label');

    const changeStart = sharedSource.indexOf('function changeView(viewId)');
    const changeBody = sharedSource.slice(changeStart, sharedSource.indexOf('if (viewId === \'word-list-view\')', changeStart));
    assert.ok(changeBody.indexOf('keepNotebookPoll') !== -1, 'notebook poll decision');
    assert.ok(changeBody.indexOf('mnStopPoll') !== -1, 'stops the notebook poll');
    assert.ok(changeBody.indexOf('mnEnter') !== -1, 'enters the notebook panel');
    assert.ok(changeBody.indexOf('mnHide') !== -1, 'hides the notebook panel for other topics');

    const subStart = sharedSource.indexOf("if (viewId === 'sub-category-view')");
    const subBody = sharedSource.slice(subStart, sharedSource.indexOf('if (viewId === \'word-list-view\')', subStart));
    assert.ok(subBody.indexOf('currentTopic === MY_NOTEBOOK') !== -1, 'sub-category branch');
    assert.ok(subBody.indexOf('nvHide();') !== -1, 'New Vocab panel is hidden first');
});

test('index.html loads my-notebook.js after new-vocab.js and has the notebook panel', () => {
    const nvScript = indexSource.indexOf('<script src="js/new-vocab.js"></script>');
    const mnScript = indexSource.indexOf('<script src="js/my-notebook.js"></script>');
    assert.ok(nvScript !== -1, 'new-vocab script tag');
    assert.ok(mnScript !== -1, 'my-notebook script tag');
    assert.ok(mnScript > nvScript, 'loaded after new-vocab.js');

    const panelStart = indexSource.indexOf('id="mn-panel"');
    const panel = indexSource.slice(panelStart, indexSource.indexOf('id="dictation-activities"', panelStart));
    assert.ok(panelStart !== -1, 'notebook panel exists');
    assert.ok(panel.indexOf('>Added today</button>') !== -1, 'Added today chip');
    assert.ok(panel.indexOf('>Added yesterday</button>') !== -1, 'Added yesterday chip');
    assert.ok(panel.indexOf('>All</button>') !== -1, 'All chip');
    assert.ok(panel.indexOf('id="mn-en"') !== -1, 'English input');
    assert.ok(panel.indexOf('id="mn-zh"') !== -1, 'Chinese input');
    assert.ok(panel.indexOf('id="mn-lookup-btn"') !== -1, 'Look up button');
    assert.ok(panel.indexOf('English (required') !== -1, 'English is required');
    assert.ok(panel.indexOf('中文 (needed for Recitation)') !== -1, 'Chinese hint');

    // The new module is in the offline shell, and the cache name is bumped
    // so installed copies pick up the new script.
    assert.ok(swSource.indexOf("'/js/my-notebook.js'") !== -1, 'offline shell includes the module');
    assert.ok(swSource.indexOf("const CACHE_NAME = 'learnity-pwa-v127';") !== -1, 'cache name bumped to v127');
});

/* ------------------------------------------------------------------ */
/* 4) Cambridge Dictionary URL helper                                 */
/* ------------------------------------------------------------------ */

test('cambridgeDictionaryUrl matches the api/cambridge.js slug rules', () => {
    const base = 'https://dictionary.cambridge.org/dictionary/english-chinese-traditional/';
    assert.equal(app.cambridgeDictionaryUrl('Apple'), base + 'apple');
    assert.equal(app.cambridgeDictionaryUrl('take a break'), base + 'take-a-break');
    assert.equal(app.cambridgeDictionaryUrl('  take   a break  '), base + 'take-a-break');
    assert.equal(app.cambridgeDictionaryUrl('MTR'), base + 'mtr');
    assert.equal(app.cambridgeDictionaryUrl(''), '');
    assert.equal(app.cambridgeDictionaryUrl('   '), '');
    assert.equal(app.cambridgeDictionaryUrl(null), '');
    assert.equal(app.cambridgeDictionaryUrl(undefined), '');

    // The notebook list uses the same helper and a clearly labelled link.
    const listBody = functionSection(notebookSource, 'mnRenderList');
    assert.ok(listBody.indexOf('cambridgeDictionaryUrl(w.en)') !== -1, 'list uses the URL helper');
    assert.ok(listBody.indexOf('target="_blank"') !== -1, 'list link opens in a new tab');
    assert.ok(listBody.indexOf('rel="noopener noreferrer"') !== -1, 'list link is safe');
    assert.ok(listBody.indexOf('Cambridge Dictionary') !== -1, 'list link is labelled');
});

/* ------------------------------------------------------------------ */
/* 5) SQL setup file (teacher runs this; the app never applies it)    */
/* ------------------------------------------------------------------ */

test('supabase/my_notebook.sql is safe to re-run and isolates each student', () => {
    const sqlPath = path.join(root, 'supabase', 'my_notebook.sql');
    assert.equal(fs.existsSync(sqlPath), true, 'SQL file exists');
    const sql = fs.readFileSync(sqlPath, 'utf8');
    assert.match(sql, /mggnwzirjmibreimrwiq/, 'targets the LearniTY Supabase project');
    assert.match(sql, /Safe to re-run/i, 'tells the teacher it is safe to re-run');
    assert.match(sql, /Clear the SQL editor first/i, 'asks the teacher to clear the editor');
    assert.match(sql, /create table if not exists public\.my_notebook_words/, 'creates the table');
    assert.match(sql, /references auth\.users\(id\) on delete cascade/, 'belongs to the signed-in user');
    assert.match(sql, /my_notebook_words_en_required/, 'English is required');
    assert.match(sql, /btrim\(en\) <> ''/, 'English cannot be blank');
    assert.match(sql, /create unique index if not exists my_notebook_words_user_en_unique/, 'one copy of each English word per student');
    assert.match(sql, /lower\(btrim\(en\)\)/, 'unique English is normalized');
    assert.match(sql, /create index if not exists my_notebook_words_user_created_idx/, 'index for user + created_at');
    assert.match(sql, /touch_my_notebook_word/, 'updated_at trigger');
    assert.match(sql, /enable row level security/, 'RLS is on');
    assert.match(sql, /to authenticated/, 'policy is limited to authenticated');
    assert.match(sql, /\(select auth\.uid\(\)\) = user_id/, 'policy uses a cached auth.uid()');
    assert.match(sql, /revoke all on table public\.my_notebook_words from public, anon/, 'anon cannot use the table');
    assert.match(sql, /grant select, insert, update, delete on table public\.my_notebook_words to authenticated/, 'authenticated can manage their own rows');
    assert.equal(/grant [^;]* to anon/i.test(sql), false, 'nothing is granted to anon');
});
