# LearniTY Dictation — AI Agent 交接文檔

> 閱讀對象：本專案擁有人＋幫佢改 code 嘅 AI agent。
> 版本基準：GitHub `charmainewty23-svg/tydictation` main 分支原版（單一 `index.html`，SVG 貓 mascot，無貼圖）。
> 注意：另有一個本地貼圖分支（大麻成 sticker 版）存在於另一部機，**唔好**將貼圖改動推上本 repo。

---

## 1. 專案一句話＋部署鏈

- 靜態英文學習站：Grammar Quest（句型＋時態）＋ Dictation Master（聽寫：Listening / Recitation / Revision）。
- 原始碼分兩層：`index.html`（全部 markup／CSS／內聯 SVG，~1130 行）＋ `js/` 入面嘅功能 JS
  （2026-11 由原本一個大 inline `<script>` 拆出嚟，見 §3.1）。冇 build step，直接開檔都用得。
- 部署：push `main` → Vercel（`tydictation.vercel.app`）自動重 deploy。**唔好**引入 build step、後端 server、環境變數以外的秘密。

## 2. 題庫 Google Sheet（已內建雲端題庫）

- Sheet ID：`1HY-fkzE7K6cYY5ZHgFVIubhzhSyMWpofjKLnEvjllwU`（擁有人＝本專案擁有人，可直接改）。
- 讀取方式：`loadAllCategoriesFromSheet()` 經 gviz CSV 公開讀取，
  `https://docs.google.com/spreadsheets/d/<ID>/gviz/tq?tqx=out:csv&sheet=<tab名>`。
- Tab（20 個，見 `SHEET_NAMES`）：charity, entertainment, environmental issues, family,
  fashion, festivals, food and restaurants, health, housing, law and order,
  modern communication, people, animals and pets, school, Shopping,
  social affairs, MTR stations, sports, exam focus, basics。
- 欄位格式（每 tab 三欄）：`序號, 英文, 中文`。`parseCSV()` 取 `parts[1]` 作 `en`、
  `parts[2]` 作 `zh`。
- **第一行**：大部分 tab 第一行係標題（例如 `Charity Level 1: ...`），會被 skip；
  `basics` tab **冇**標題行，所以 `parseCSV()` 改成「第一行唔似資料（第二欄空
  或第一欄唔係數字）才 skip」，兩款格式都食得住。
- **一個 cell 多個答案**：例如 `plaza / square / mall`、`flat/unit`。
  `answerVariants()` 用 `/` 切開，`isAnswerCorrect()` 接受任何一個寫法；
  語音朗讀同 hint 只用**第一個**（`primaryAnswer()`）。新增題目照舊用 ` / ` 分隔就得。
- **大小寫／標點唔計**：`shared.js` 嘅 `answerNormalize()` 係 Dictation、
  Word Battle 同 Class Battle 共用嘅唯一比對規則 —— 兩邊都
  `toLowerCase()`、去掉 `.,!?;:"'“”‘’()`、壓縮空格。所以 `MTR`＝`mtr`、
  `dont`＝`don't`、`hello  world`＝`hello world`；`apple` 對 `orange`
  仍然係錯。`quizNormalize()` 同 `battleNormalize()` 都只係 call 佢。
- **英式／美式串法都當對**：`shared.js` 嘅 `UK_US_PAIRS`（約 130 對）＋
  `SPELLING_ALTERNATES` 會自動加 `+s`（colours／colors）、`-ise/-ize`
  嘅 `+d`／`-ing`（organised／organized、organising／organizing）同
  `-our` 嘅 `+ed`／`+able`（honoured／honored、honourable／honorable）。
  另外明列 double-L 過去式（travelled／traveled、cancelled／canceled…）。
  `isAnswerCorrect()` 先比原本寫法，再比 `spellingAlternates()`。所以
  `color`＝`colour`、`center`＝`centre`、`gray`＝`grey`、`program`＝
  `programme`、`mom`＝`mum`。**加新一對**：只喺 `UK_US_PAIRS` 加
  `['英式','美式']` 就得（會自動生成常見變化）。
- **加新 topic 三步**：Sheet 加新 tab（同樣三欄格式）→ `SHEET_NAMES` 加名 →
  `renderCategories()` 嘅 emoji map 加 icon。缺 emoji 會 fallback 📦。
  想個名顯示得靚（例如 `basics` → `Basics`）就加落 `TOPIC_LABELS`。
- **gviz 只讀**：寫入一定要經其他通道（見 §5，成績唔擺 Sheet）。
  **New Vocab 唔係 Sheet tab**，老師喺網站度改，見 §11。

## 3. 檔案地圖

### 3.1 `js/` 檔案同載入次序（2026-11 拆分）

原本全部邏輯喺 `index.html` 一個 ~8400 行 inline `<script>`。而家 `index.html` 只剩
markup／CSS／SVG，邏輯按功能拆去 `js/`。`index.html` 底部（`</body>` 前）用 19 個
**classic** `<script src>` **同步**載入，次序唔可以改：

| # | 檔案 | 內容 |
|---|---|---|
| 1 | `js/shared.js` | 常數（`SPREADSHEET_ID`／`SHEET_NAMES`／`SCHOOL_DOMAIN`…）、`sb`、guest／老師／Google 登入登出、`updateAuthUI`／`showApp`／`showLogin`、年級 form 幫手（`normalizeForm`／`formLabel`／`formOfEmail`／`assignStudentForm`…）、preview、`changeView`、`updateMascot`、`loadCloudRecords`、`parseCSV`／`answerVariants`／`primaryAnswer`／`quizNormalize`／`isAnswerCorrect`、`escapeHtml`／`timeAgo`／`hkDate`／`hkDayKey`／`deviceLabel`／`displayName`／`topicLabel`、`window.onload` |
| 1a | `js/victory.js` | 班際冠軍 Victory effects（`VICTORY`）：清單／試播／租借／頒獎禮合照同互動；喺 `js/shared.js` 之後、`js/store.js` 之前 |
| 1b | `js/store.js` | Store／Paws：`STORE_ITEMS`（81 件）、`loadStoreState`、`renderStore`、`storeBuyItem`／`storeEquipItem`、`storeLookOptions`、`storeRenderProfileLook`；喺 `js/shared.js` 之後、其他功能之前載入 |
| 2 | `js/dictation.js` | Dictation Master：topics／categories／`loadAllCategoriesFromSheet`（10 分鐘 session cache，過期用 stale-while-revalidate）、error book、word list、`startQuiz`／`checkAnswer`／`finishQuiz`／`openActivity`／`selectTopic` 同 quiz Enter 鍵 |
| 3 | `js/new-vocab.js` | 全部 `nv*`（New Vocab 字庫＋Cambridge 查字） |
| 4 | `js/grammar-quest.js` | `tenseData`／`structureData`（包括 Articles／Indefinite Pronouns explanation + examples）、`renderTenseGrid`／`showTenseDetail`、`showStructureDetail`、conditionals 同 participle clauses quiz、grammar admin、`loadIfClauseData`／`loadPCData`、`saveGrammarToCloud` |
| 4a | `js/grammar/articles-data.js` | Drive & Go! Articles 題庫：`window.DG_ARTICLES`（200 題，`{id,q,a}`，`a` 係 `a`／`an`／`the`／`X`）。由 `articles_grammar_practice_200_questions.md` 產生；必須喺 `js/grammar-quest.js` 之後、`js/grammar/drive-and-go.js` 之前 |
| 4b | `js/grammar/indefinite-pronouns-data.js` | Drive & Go! Indefinite Pronouns 題庫：`window.DG_INDEFINITE_PRONOUNS`（300 題，`{id,q,a}`，答案係 everyone／anyone／no one／someone／none／none of／something／nothing／anything／everything）。由 `indefinite_pronouns_practice_300_questions.md` 產生，題目內的 `\__\_` 已轉做 `___`；必須喺 `js/grammar-quest.js` 之後、`js/grammar/drive-and-go.js` 之前 |
| 5 | `js/grammar/drive-and-go.js` | Drive & Go! 開賽流程（**第一步 Solo／Multiplayer**）：Solo → Topic（Tenses／Agreement／Articles／Indefinite Pronouns）→ Challenge → Cat → Controls → 題數 → Course → 直接開賽（冇舊嘅最後 Game mode 步）；Multi → Create／Join → 房主揀 Topic／Challenge／題數／Course，加入者只揀 Cat／Controls 再入房碼。Tenses 題庫（Google Sheet 頁 `tenses`／`Passives`，AV／PV／Mixed）＋ Agreement 題庫（頁 `Agreement`，Gap-fill／Choose／Mixed）＋ **Articles 本機題庫**（`articles-data.js`，`mixed`，四閘 `a`／`an`／`the`／`X`）＋ **Indefinite Pronouns 本機題庫**（`indefinite-pronouns-data.js`，`mixed`，四閘 everyone／anyone／no one／someone 等）、同一動詞時態干擾項、Agreement 三閘、`articleGates` 四閘、`indefiniteGates` 四閘、貓仔造型、Tilt／Swipe／按鈕、題數（10／20／25／30／35／40／50）、三個場（`SCENES`／`normalizeScene`）、單人／多人（2–5）選擇、道具解鎖規則、複合分同時間獎勳、`tiltLaneTarget`／`nearestLane`／`laneStep`（全部接受 `maxLane`）、`displayPrompt`、`submitCloudRun`（Solo／Multi 榜） |
| 6 | `js/grammar/drive-and-go-race.js` | 全螢幕賽道（`#drive-and-go-view`）、HUD 句子／進度／用時、答案門（Tenses／Agreement 三條；**Articles 及 Indefinite Pronouns 四條**，`S.laneCount = 4`）、正確 Nitro +40 km/h、錯門 1.5s spin-out、按住加速（ACCEL／↑／W／Space，`ACCEL_KMH 110`／`SPEED_CAP 340`，唔會用蘑菇）、analog tilt、單人到 N 題正確完結、五種道具使用、三個場嘅天空／背景／景物／路面；`syncLaneControls` 會切換第四個 `MID-R` 掣，2D／3D 投影按 `laneCount` 計 |
| 7 | `js/grammar/drive-and-go-multiplayer.js` | 2–5 人房（短碼 lobby）；房主揀嘅 N 同**場**適用全房（`p_scene`），Agreement／Articles／Indefinite Pronouns 另外傳 `p_topic`；每人 N 題正確先完，全部剩餘玩家完（或離開）先結束，最高複合分贏。要老師自行喺 live 專案貼 `supabase/drive_and_go.sql`（已有房間先貼 `supabase/drive_and_go_question_count.sql`，再貼 `supabase/drive_and_go_scenes_and_boards.sql`；Articles 房再貼 `supabase/drive_and_go_articles_topic.sql`；Indefinite Pronouns 房再貼 `supabase/drive_and_go_indefinite_pronouns_topic.sql`）；單人唔使 SQL；**唔好**用 plugin 跑 SQL |
| 8 | `js/leaderboard.js` | `setLeaderboardBlurb`／`loadLeaderboard`／`renderLeaderboard`／`renderWordJumpLeaderboard`／`renderFlapLeaderboard`（Speak Flap all-time Top 10）／`renderDriveAndGoLeaderboard`（Solo／Multi 兩塊榜） |
| 9 | `js/admin.js` | 老師 dashboard：`loadAdminDashboard`／`renderAdminDashboard`、`loadLoginAdmin`／`renderLoginAdmin`、`loadGuestAdmin`／`renderGuestAdmin`、`loadDriveAndGoAdmin`／`renderDriveAndGoAdmin`（Drive & Go! Solo／Multi 榜放喺 Grammar Quest 卡入面）、`loadFlapAdmin`／`renderFlapAdmin`（Speak Flap 卡） |
| 10 | `js/profile.js` | 「Me」個人頁（`#profile-view`）：`loadProfile`、`profileRenderStreak`／`profileRenderDict`／`profileRenderWj`；學校帳戶讀 `dictation_results`／`wj_leaderboard`，訪客同 preview 讀 session／local 記錄 |
| 11 | `js/word-battle.js` | Word Battle 1v1＋班際全部、`battleEnter`／polling、battle admin（`loadBattleAdmin`／`toggleBattleBreakdown`）、班際自訂貓＋Top 5 頒獎台、battle 輸入 listener |
| 12 | `js/word-jump.js` | `openWordJump`、`const WJ`、`const WJC`（Challenge）、tilt／鍵盤／touch listener、Word Jump admin、`pagehide` 離開 challenge |
| 12b | `js/fluency.js` | Fluency Master 句庫：`FLUENCY_DATA`（150 句）、`fluencyRender`／`fluencyToggle`／`fluencyExpand`／`fluencySearch`／`fluencySpeak`／`fluencyStopSpeech`／`fluencyVoice`／`fluencyFindLine`。必須喺 `js/word-jump.js` 之後、`js/pwa.js` 之前 |
| 12c | `js/fluency-flap.js` | Speak Flap 語音遊戲（IIFE，只暴露 `window.FLAP`）：2 分 45 秒／5 命、ASR 逐字 pull-to-gate、50–75% 過閘、Ghost Cat、all-time Top 7＋Most improved、Paws、1v1 非同步挑戰、全螢幕。必須喺 `js/fluency.js` 之後、`js/pwa.js` 之前 |
| 13 | `js/pwa.js` | 註冊 `/sw.js`（只喺 HTTPS／localhost）；失敗會靜靜咁 `console.warn`，唔影響網站。必須係最後一個 script |

規則：
- **唔可以**用 ES module（`type="module"`／`import`／`export`），亦**唔可以**加 `defer`／`async`：
  HTML 嘅 `onclick="..."` 直接 call 呢啲 global。所有檔案共用同一個 global scope，
  所以跨檔呼叫（例如 `changeView` 叫 `battleEnter`／`nvEnter`／`WJ.stop`）照舊得，
  因為嗰啲只會喺載入完成後（user 互動／`window.onload`）才執行。
- 同一時間只可以有一個檔案宣告同一個名（`node --check` 唔會捉，重複 `const` 會令頁面白畫面）。
- `sb.auth.onAuthStateChange` 嘅登記包喺 `registerAuthListener()`，喺 `DOMContentLoaded` 才 call：
  Supabase 有機會喺第二個 `<script>` 未執行前就送第一個 auth event，咁就會 call 到未定義嘅
  feature function。改動呢段要保留呢個 defer 行為。
- `window.onload` 仍然喺 `js/shared.js`，負責 `loadAllCategoriesFromSheet()`／`loadIfClauseData()`／`loadPCData()`。
- 加新功能：開新 `js/xxx.js`，喺 `index.html` 底部按依賴次序加 tag（新檔通常擺 `word-jump.js` 之前），
  再喺上面個表加一行。
- 測試：`tests/wj-*.test.cjs` 直接讀 `js/word-jump.js`（以前讀 `index.html` 個 inline script）。

### Views（`changeView(viewId)` 切換，全部 `.view` 預設 hidden）
| view id | 內容 |
|---|---|
| `hub-view` | Grammar／Dictation 兩張入口卡＋Fluency Master／Word Jump／Word Battle 入口 |
| `grammar-view` | **Drive & Go!（第一格，紫色 special frame）**／Sentence Structures／Tenses／Articles／Indefinite Pronouns 入口 |
| `sentence-structures-view` | 6 個句型（`showStructureDetail`） |
| `grammar-tense-list-view` | 9 個時態格（`renderTenseGrid`，`showTenseDetail`）；Grammar 的 Tenses 卡直接開呢頁，**冇** `grammar-revision-view` |
| `grammar-detail-view` | 文法詳情（`#grammar-detail-content` 動態填；時態詳情同 Drive & Go! 開賽選單都用呢個） |
| `fluency-view` | 🗣️ Fluency Master：Revision／Speak Flap 兩張卡（見下面） |
| `fluency-revision-view` | Revision：Discussion Phrases／Hot Topics 兩張卡 |
| `fluency-phrases-view` | Discussion Phrases：150 句庫入面第 1–50 句（見下面） |
| `fluency-topics-view` | Hot Topics：第 51–150 句（見下面） |
| `fluency-flap-view` | 🃏 Speak Flap 語音朗讀遊戲（`#fluency-flap-content`，見下面「Speak Flap」） |
| `drive-and-go-view` | Drive & Go! 全螢幕賽道（`#dg-canvas`、HUD、道具槽、ACCEL、LEFT／CENTER／RIGHT；Articles 及 Indefinite Pronouns 賽事會多一個 `MID-R` 掣，共四條 lane） |
| `home-view` | topic 格（Sheet 載入後填）＋ New Vocab ＋ Error Book |
| `sub-category-view` | Listening／Recitation／Revision；New Vocab 時加字庫管理同「今日／全部」 |
| `error-book-view` | 學生錯題簿 |
| `quiz-view` | 測驗主體（speaker 鈕／中文大字／input／hint／計分） |
| `word-list-view` | Revision 單字表（`showWordList`） |
| `battle-view` | Word Battle（1v1／班際）＋ Word Jump 入口卡 |
| `wordjump-view` | Word Jump 遊戲（`#wj-canvas`，見 §10） |
| `store-view` | 🛍️ Store：81 件商品、Paws 餘額、分類、Buy／Equip／Unequip（見 §12.9） |
| `profile-view` | 「Me」個人頁：連勝／補救卡、Dictation 次數同平均正確率、Word Jump 最佳、首次練習日期（見 §12.6） |

### Grammar Quest tenses
- `grammar-view` **第一格係 `Drive & Go!`**（`showDriveAndGo()`），用紫色邊框
  `#8b5cf6`＋淺紫漸變＋外發光（`inline style`）突出，因為佢係主要入口。
- Grammar 的 **Tenses** 卡直接 `changeView('grammar-tense-list-view')`，即係一撳就
  見到 9 個時態格。**`grammar-revision-view`（let's revise! 頁）已經整走**，HTML 同
  JS 都冇再引用；9 個時態（`tenseData`，包括 `future perfect tense`）喺
  `grammar-tense-list-view` 嘅 `#tense-grid`，由 `renderTenseGrid()` 填，
  `showTenseDetail()` 返回呢頁，頁面 Back 返 `grammar-view`。
- `grammar-view` 而家有 **5 張卡**：**Drive & Go!**、Sentence Structures、Tenses、
  **Articles**、**Indefinite Pronouns**。後兩張 call `showStructureDetail('articles')`／
  `showStructureDetail('indefinite_pronouns')`，資料喺 `structureData`，有
  `backTo:'grammar-view'`（detail 返回 Grammar 首頁），內容有 explanation +
  examples（articles：a/an/the/zero article；indefinite pronouns：people/things/
  places、some- vs any-、none / none of、singular verb、adjective after）。Guest 會經
  `recordGuestUsage('Grammar Quest', …)` 記錄。
- `Drive & Go!` 係 Mario Kart 式文法賽車：`showDriveAndGo()` 喺 `#grammar-detail-view`
  行開賽流程（揀 Tenses／Agreement／Articles／Indefinite Pronouns、AV／PV／Mixed 或
  Gap-fill／Choose 或 Articles／Indefinite Pronouns、貓仔造型、操控、題數 10／20／25／30／35／40／50、單人或多人），然後入
  `#drive-and-go-view` 比賽。Back 返 `grammar-view`（賽果畫面個掣寫「Back to
  Grammar」），並會 `recordGuestUsage('Grammar Quest', 'Drive & Go!')`。
- 題庫用現有 Google Sheet（`SPREADSHEET_ID`）gviz CSV：AV 讀頁名剛好係 `tenses`，PV 讀
  `Passives`（複數；唔好用錯 `passive`），Mixed 兩頁一齊洗牌。只由題庫出題，唔好發明題目。
  答案可接受 ` / ` 分隔嘅寫法，亦會把 typographic apostrophe 當普通 `'`。Tenses／Agreement
  每題三條答案門（正確 + 兩個**同一動詞**嘅其他時態；AV 用主動、PV 用被動，Mixed 先留喺同一 voice。
  變位填唔滿兩個先先 fallback 同 section／同 sheet，最後先用 filler）。正確：Nitro +40 km/h、加分、combo、按規則派道具
  （香蕉／連對 6 題無敵星／落後先有紅龜殼／challenging 題雷電／連對 3 題蘑菇）。錯誤：
  1.5 秒 spin-out、減速、扣分、combo 斷，唔會計入 N 題正確。玩家可按住 ACCEL／↑／W／Space 加速（唔會消耗道具、亦唔會自動用蘑菇；旋轉時無效；有速度上限）。
- 單人唔再係 endless：答對 N 題就完。複合分 = 現有賽分 + 時間獎勳（越快越高：`round(4000 * N / max(elapsed, 1))`），
  個人最佳（複合分同時間）按題數（同 bank mode）存 localStorage；呢版**唔會** hook `saveGrammarToCloud`。
  多人要 2–5 個已登入玩家，短碼開房／入房；房主揀嘅 N 適用全房（lobby 會顯示），加入者改唔到。
  每人答對 N 題先完，全部剩餘玩家完（或離開）先結束房間；最高複合分贏（同分先比更快完成，再比正確率）。
  多人要老師喺 live Supabase 專案自行貼跑 `supabase/drive_and_go.sql`；若房間已經建過，再貼可重跑嘅
  `supabase/drive_and_go_question_count.sql`。**唔好**用 plugin 或 agent 對資料庫跑呢啲 SQL。單人唔使呢份 SQL。
  Guest 可以玩單人（同樣揀 N），唔可以開多人房。HUD 喺兩種模式都顯示 `12/20` 進度同已經用咗幾耐。
- 賽道係 deterministic pseudo-3D（OutRun 式）：`DG.project`／`DG.projectRel` 用 world Z（`player.dist`）
  計 `DG.trackCurve`／`DG.trackLateral`（左右彎）同 `DG.trackHill`（上落斜）；多人用 room seed，單人每次開局 random seed。
  `DG.drawTrack` 畫 curved segments，`DG.ensureScenery`／`DG.drawScenery` 放 world-Z 路邊景物（大廈／樹／燈柱／路牌／車）。
  答案門 `GATE_GAP = 420`、`START_GATE_DIST = 320`，下一個門最少喺 player 前面 300 units；唔好加返 `p.dist + 70`／`+ 100` fallback。

### Fluency Master（2026-11，150 句已入）
- Hub 嘅 `#hub-fluency-entry`（🗣️、全闊一列）喺 Grammar／Dictation 兩張大卡下面、
  Word Jump 之上，撳入 `fluency-view`。
- 結構：
  - `fluency-view`：`📚 Revision` → `fluency-revision-view`；`🃏 Speak Flap` → `fluency-flap-view`。
  - `fluency-revision-view`：`💬 Discussion Phrases`（50 句）→ `fluency-phrases-view`；
    `🔥 Hot Topics`（100 句）→ `fluency-topics-view`；下面仲有一行
    **🗣️ Read-along practice**（`#fluency-readalong-text`），係 static 5 句
    （`FLUENCY_READ_ALONG`），有 **🎤 Karaoke**（`fluencyReadAlongKaraoke()`）
    同 Next line（`fluencyReadAlongNext()`）。Karaoke 會用 UK 聲讀，並把而家
    讀到嘅字加 `.fl-ka-word.on`（讀完 `.done`）逐字高亮；優先用
    `utterance.onboundary`，冇 boundary 就用 520ms timer fallback。
    **唔使 data、唔計分、唔儲存**；`fluencySpeakText()` 係共用嘅讀句 helper。
    成個 karaoke 由 `FLUENCY_KARAOKE` token 管，cancel 舊 utterance 唔會誤 reset 新一句。
  - 兩個句庫頁由 `js/fluency.js` 的 `fluencyRender()` 填 `#fluency-phrases-content`／
    `#fluency-topics-content`；頁面本身只有標題、`.fl-lead`、`.fl-search` 同空 host。
  - Speak Flap 係完整語音遊戲（見下面「Speak Flap」），唔再係 placeholder。
- 句庫資料：`FLUENCY_DATA.phrases.groups`（5 組 × 10 句，總 1–50）＋
  `FLUENCY_DATA.topics.groups`（6 組，總 51–150）。每句 `{n, en, zh}`，
  `n` 保留原檔 1–150 編號，**唔可以重新編號**。
  - Phrases 組：🧊 Initiating 1–10、🤝 Agreeing & Elaborating 11–20、
    ⚖️ Disagreeing Politely 21–30、🙋 Inviting & Clarifying 31–40、
    🎯 Steering & Concluding 41–50。
  - Topics 組：🤖 AI & Technology 51–65、🌱 Environment & Sustainability 66–80、
    🧠 Youth Mental Health & Education 81–95、
    🇭🇰 Hong Kong Society, Culture & Economy 96–110、
    📱 Social Media, Consumerism & Lifestyle 111–125、
    💎 Universal High-Scoring Sentences 126–150。
- UI 行為：
  - `.fl-chips` 橫向滾動組別膠囊：`All`（展開全部）＋每個組（只開該組）。
    預設每個句庫開第一組。膠囊 ≥44px、`overflow-x:auto`、**唔好加負 margin**
    （以前 `margin: 0 -2px` 造成 2px 內部橫向溢出）。
  - `.fl-sect` 可摺疊（`.fl-sect.open` 才顯示 `.fl-sect-body`）；組標題有
    英文名＋中文副題＋句數。
  - `.fl-search` 即時搜英文＋中文（`fluencySearch`），有結果時自動展開所有
    命中組並顯示 `N of M sentences match`；冇結果出 `.fl-empty`。
  - 每句有 `.fl-speak` 🔊（44px），用 `fluencySpeak()` UK 聲音（Daniel／Kate／
    Serena／`en-GB`）讀英文，`fluencyStopSpeech()` 會 cancel；
    `changeView()` 轉頁時自動停。
  - 闊螢幕（`@media (min-width: 760px)`）`.fl-text` 變兩欄，中文擺右邊並有
    2px 分隔線；窄螢幕中文疊在英文下面。
- 顏色用 violet（`text-violet-600`／`border-violet-200`／`#7c3aed`）。Back 掣：
  Revision 返 `fluency-view`，兩個句庫頁返 `fluency-revision-view`
  （Speak Flap 返 `fluency-view`）。
- `navTabForView()` 唔使改：所有 fluency view 落 default `hub-view`，所以底部 Home tab 會亮。
  `changeView()` 已加 5 句 mascot 文案，並在 phrases／topics 頁 call `fluencyRender()`。
- `sw.js` 已加 `/js/fluency.js` 入 `CORE_ASSETS`（`CACHE_NAME` v98）。
- 實測：`All` 50／100 句、6／7 個膠囊、搜「人工智能」→ `3 of 100`、
  🔊 真播 `Daniel` `en-GB`、320／360／390／480／700／768／1024 `overflowX = 0`、
  768／1024 中文並排、膠囊同 🔊 均 44px。

### Speak Flap（2026-11，語音朗讀遊戲已上線）

- 入口：`fluency-view` 嘅 `🃏 Speak Flap` 卡 → `fluency-flap-view`。邏輯全部喺
  `js/fluency-flap.js`，包在 IIFE 內，只暴露 `window.FLAP`，所以唔會同其他檔撞名。
  HTML 每個 id 都以 `flap-` 開頭，CSS 全部 `.flap-*`。
- 玩法：**2 分 45 秒（165 秒）**、**5 條命**、2.4 秒倒數。**只有朗讀會令貓上升**（音量本身唔會）；
  每讀中一個字 `LIFT_PER_WORD 0.75`（meter 用），停口 `LIFT_DECAY 0.3/s`。
  **Ranked 時貓唔會再「一路飛上頂」**：`readCount / passRatio(g.level)` 計 `pull`，
  讀得越多、`pull` 越大，貓會被拉向**該閘門開口中心 `g.gapY`**；`pull > 0.05`
  才開始 home，否則用 980 重力向下沉。讀夠 `passRatio`（L1 50%／L2 60%／
  L3 70%／L4 75%）就會對準開口穿過；讀錯、太慢或停口就下沉。
  `FLAP.stun > 0.15`（撞閘／讀唔夠）期間唔 home，所以會見到貓跌落再 retry。
  重試閘門（`g.retrying`）仍然可以喺 `g.x + 34 < BIRD_X` 時用
  `gateAccuracy >= passRatio` 過關；再讀唔夠就只會飛走，唔會再扣第二次命。
  **提早讀完整句**（`readCount >= tokens.length`，而且閘未到）才會將該閘
  `rushing=true`、speed 提升到 620，盡快飛過貓；閘一 pass 就即刻 spawn 下一道
  （唔再等 `last.x < 20`）。只讀夠 pass ratio 唔會提前飛，會照正常速度等閘到，
  所以「未讀完就向前飛」唔會再發生。讀完整句仍然有 ×2。
  字色：綠 = 讀中；**橙** = 有讀但唔準／被跳過（`near`／`skipped`，可以喺閘到之前
  補讀）；**紅** = gate fail 後嘅錯字（`wrong`）；藍 = 下一個要讀嘅字。
  **Accuracy 注重 ending sounds**：`wordMatches` 會拒絕 `parent`（parents）、
  `read`（reading）、`walk`（walked）等缺尾音嘅寫法（橙色 near miss），
  但保留 UK/US spelling variants。
  Practice（tap）仍然用舊的 lift 上升，因為唔計分。
  頭 6 秒（`GRACE_SECONDS`）落水唔扣命。0 命或 165 秒完局。
- 關卡按「已讀句數」升級（0／5／10／15）：L1 20、L2 40、L3 70、L4 100 分；
  全句 100% ＝ ×2。句庫：**L1 = 短 warm-up（`FLUENCY_DATA.warmup`，4–8 字），
  L2 = Discussion Phrases（短半），L3 = Hot Topics（短半），L4 = 兩邊較長句混合**，
  所以一開始係 `I see your point!` 呢類短句，之後才愈來愈長。
  **每局唔會出重複題**：`FLAP.usedPhrases` 記住已出句子，`pickPhrase()` 只揀未用過；
  該級 pool 用盡會借其他 pool 嘅未用句，全部用盡才 reset。`startRun()` 會清空
  `usedPhrases`，所以新一局可以再遇到同一句，但同一局內唔會重複。
  `LEVELS.gap` 全部係 250，閘門上下柱距離更闊；
  下一道閘會喺上一道 pass 後即生成（或 `last.x < -80`），未 pass 的慢閘會多等；
  讀完整句會 `rushing` 加速，所以讀得快可以連環出句。
- **過渡保護**：每次過閘（`scoreGate`）會設 `FLAP.hold = 2.0`、`FLAP.inv = 2.0`。
  呢 2 秒貓會 hover（`vy` 拉向 0），唔會因為第二句未開始讀就跌死；一有新 pull
  （讀到下一句）就會取消 hold 並 home。撞閘／`gateFail` 會 `FLAP.hold = 0`，
  保持下跌懲罰，所以過渡保護唔會蓋過真係讀錯。
- **Admin dashboard**：`loadFlapAdmin()`／`renderFlapAdmin()` 喺 `js/admin.js`，
  讀 `flap_runs` ＋ `flap_improved_today`。Admin 卡「🃏 Speak Flap」有
  Students／Runs／Today／Top score、Most improved、本週 Top 7、按年級分組嘅
  學生最佳／runs／phrases／accuracy／last played。未跑
  `supabase/flap_runs.sql` 會顯示提示；Refresh call `loadFlapAdmin(true)`，
  `changeView('admin-view')` 會自動 call。
- **Bell 公告**：`supabase/flap_announcement.sql` 會為所有 `auth.users` 插一條
  `friend_notifications` `announcement`（sender 顯示 LearniTY）：
  「🃏 New: Speak Flap — read the phrase out loud and fly through the gate.
  2:45 · 5 lives. Fluency Master → 🃏 Speak Flap.」可重跑，同一個 message 唔會重複。
  呢個係 **app 內 🔔 公告**，唔係 OS push；真正 Web Push 仍未做。
- Ghost Cat：本機最佳分數畫成天際線，跨過會出煙花。
- **All-time 榜（2026-11 改）**：跟 Word Jump —— 每人只計**個人最佳**一行，
  **冇每週 reset**，Top 7 用 all-time 分數排。`flap_runs` 舊 row 永遠保留，
  `settle_flap_week()` 已經變成 no-op（唔好再 prune 舊 run）。
  Paws：每讀完一句 +3；首次入 **all-time Top 7** +8（已在榜內再加分不會重複，
  要跌出再入才再計）；Most improved（今日平均 vs 過去 7 日）+40 仍然每日計。
- **Hub Leaderboard** 有「🃏 Speak Flap」tab：讀 `flap_leaderboard` 嘅
  all-time 個人最佳，學生睇 Top 10（自己喺 10 名外會顯示 `Your rank: #N`），老師按
  F3／F4／F6／Unassigned 分組。未跑 `flap_runs.sql`／`flap_all_time_board.sql`
  會顯示提示；其他 tab 照用。
- Practice（tap）模式**唔入榜、冇 Paws**，只係無咪時的練習 fallback；
  畫面上會寫「Practice run · not ranked」。
- **咪高峰一定要真正熄**：`closeMic()` 會 `stop()` 每條 MediaStream track、清空
  `FLAP.stream`、`analyser`、`buf`，並 `close()` AudioContext；`stopAsr()` 會
  `abort()` SpeechRecognition。完局（`finishRun` → `stopRun`）、暫停
  （`pauseRun` 會 `closeMic`，`resumeRun` 重新 `openMic`）、離開 view
  （`FLAP.stop`）、`pagehide` 都會 release，所以返 Hub 唔會再留住 mic 造成 lag。
  **遊戲進行中**會用 `stopMicMeter()` 只停音量錶 loop、保留 stream 量度聲音；
  `voiced` 時下沉速度 ×0.4（唔會 lift，所以音量本身仍然唔會令貓上升），
  令 ASR 慢半拍時貓冇咁易跌。`openMic()` 有 `micToken` 防止遲來的
  `getUserMedia` 在離開後重新開咪。
- **Android / mic 診斷（2026-11）**：mic screen 有 `#flap-micdiag`，會顯示
  `Mic ready · speech-to-text: available / not available · Android` 或
  `Speech-to-text error: <code>`。`startAsr()` 預設 `en-US`；如果 error 係
  `language-not-supported`，會自動 retry 一次 `en-GB`。另外會處理
  `audio-capture`（其他 app 佔用咪）、`not-allowed`／`service-not-allowed`
  （Chrome 權限）、`network`（離線）同 `no-speech`／`aborted`（正常 restart）。
  其他 error 會 toast 並建議 Practice mode。Android Chrome 仍然需要
  Google speech services ＋網絡；in-app browser／部分 Samsung 瀏覽器可能
  完全冇 `SpeechRecognition`，要開 Chrome。
- **Android 要把咪交給 SpeechRecognition（2026-11）**：Android Chrome 唔可以
  同時用 `getUserMedia` stream ＋ `SpeechRecognition`，所以以前「試咪得、
  一入 game 就唔得」（`audio-capture`）。`asrOwnsMic()`（Android 而且有
  `SpeechRecognition`）為 true 時，`startRun(false)` 會先 `closeMic()`
  放走 stream／AudioContext，再等 350ms 才 `startAsr()`（`setMicDiag` 會寫
  `mic handed to Chrome`）。冇 analyser 時 `voiced` 改用 ASR 活動
  （`markAsrVoiced()` 喺 `onsoundstart`／`onspeechstart`／`onresult` 設
  `FLAP.asrVoicedUntil = now + 1100ms`），所以貓照樣有下沉減速，`voicedMs`
  亦照計。Pause 後 Resume 只重開 ASR，唔會再開自己個 stream；
  Result 的 `🔁 Again` 會先 `openMic()` 確認權限，`startRun` 再交咪。
  其他平台維持 analyser 音量模式，行為不變。
- Result 嘅 `🔁 Again`：如果上一局係 ranked，會返 `mic` 重新開咪（唔會靜靜變
  practice）；practice 局就繼續 practice。
- 語音辨識放寬：`maxAlternatives = 3`（final result 會餵埋其他候選字）、
  `wordMatches` 對 8 字母以上容許 edit distance 2、可跳過最多 3 個字、
  `heard` buffer 40 個字，減少「明明讀咗但 detect 唔到」。HUD 有
  `Heard: ...` 顯示 browser 最新聽到嘅字。
- 全螢幕：lobby 嘅 `#flap-fs-lobby`、play HUD 嘅 `#flap-fs-btn`（top 46 right 8）
  同 result 嘅 `#flap-r-fs` 會 `requestFullscreen` 落 `#fluency-flap-content`；
  iPhone Safari 冇 element fullscreen 就 fallback `body.flap-fs`（fixed + z-index 9999）。
  Play 時 content 會有 `.flap-live`，CSS 會解鎖 `.flap-wrap` 嘅 440px 限制；`fitWorld()`
  會喺手機直向 full screen 將世界高度 `H` 由 600 拉到約 900（上限 1100），
  令 2:3 canvas 真的填滿高度，唔會再喺底部留空位；橫向／桌面維持 `H = 600`，
  按高度計寬度。闊螢幕（≥700px）會同時放大 HUD 字。閘門速度亦有 level factor
  `0.72／0.82／0.92／1`，L1 明顯較慢。離開 view（`FLAP.stop()`）會自動 exit。
- **HUD 分數**：`#flap-score` 橙色 badge 喺 level badge 下面，`updateHud()` 每幀
  寫 `FLAP.score + ' pts'`，所以遊戲進行中一定見到分數。
- **Result restart**：result hero 有 `#flap-r-restart`「🔄 Restart」。Practice
  立即 `startRun(true)`；Ranked 會 `openMic()` 後直接 `startRun(false)`，一 tap
  重開咪再玩；開咪失敗才返 mic check。底部 `#flap-r-again` 共用同一個 handler。
- 排行榜／挑戰喺 guest 同老師 preview 一律隱藏：`show('board')`／`show('duel')`
  會彈回 lobby 並用 mascot 說明；lobby 同 result 的入口掣亦會收埋。
- 底部 tab：遊玩中（`window.navFlapPlaying`）會收埋；lobby／rules／mic／board／
  result／duel 會顯示。`changeView` 會 call `FLAP.stop()` / `FLAP.mount()`。
- 雲端 SQL（老師自己喺 Supabase SQL editor 跑，**唔好**用 plugin／agent 跑）：
  1. `supabase/flap_runs.sql`：`flap_runs` 表、`flap_weekly_board`／
     `flap_improved_today` view、`submit_flap_run(...)`、`settle_flap_week()`。
  2. `supabase/flap_all_time_board.sql`：**喺 `flap_runs.sql` 之後**跑；加
     `flap_leaderboard` all-time view、改 `submit_flap_run()` 用 all-time rank、
     `settle_flap_week()` 變 no-op。可重跑。
  3. `supabase/flap_challenges.sql`：**喺 `flap_runs.sql` 之後**跑；1v1 非同步挑戰。
  未跑 `flap_runs.sql`／`flap_all_time_board.sql` 時，本機 Ghost Cat 同練習照用，榜顯示
  「Saved on this device only…」；未跑 `flap_challenges.sql` 時挑戰頁會提示。
- 1v1 挑戰（`#flap-s-duel`）：由當前最佳／最近一場建立 6 位代碼，同學輸入代碼加入，
  之後自己玩一場**語音 ranked** 跑；高分贏，同分比 phrases，再相同就係和局。挑戰沒有額外
  Paws（只照常賺句子 Paws）。代碼 14 日有效、每人最多 3 個未完成挑戰。
  Tap／practice 唔可以用嚟交挑戰；`startRun(true)` 會被擋並用 mascot 提示。
  相關 RPC：`create_flap_challenge(p_score,p_phrases)`、
  `accept_flap_challenge(p_code)`、`finish_flap_challenge(p_id,p_score,p_phrases)`、
  `flap_challenges_list()`、`cancel_flap_challenge(p_id)`。列表只回傳自己參與的
  挑戰，冇 email；`flap_challenges` 表冇 client RLS policy，全部經 RPC。
- 測試幫手：`window.FLAP` 有 `mount`／`stop`／`show`／`renderResult`／`state`／
  `duelState()`／`loadChallenges()`。測試用 `FLAP.state.ready = 0; FLAP.state.elapsed = 164.99;`
  強制完局。Canvas 截圖在本機 browser 會空白（正常），用 `toDataURL()` 檢查。
- 實測：320／375／390／480／768／844 `overflowX = 0`，所有 duel／result 掣 ≥44px；
  挑戰 create→accept→play→finish、guest 隱藏、tap 拒絕、result challenge 卡
  全部用 stub RPC 驗過。

### Mascot
- `#mascot-text`（speech bubble）＋ SVG 貓；`updateMascot(text)` 改字，
  `changeView()` 內每個 view 預設一句。
- 改動慣例：加新 view 就喺 `changeView()` 加一句對應文案。

### State（記憶體，無持久化）
- `categories`（題庫）、`currentTopic`、`quizMode`（listening／recitation）、
  `quizWords`（每局隨機抽 15）、`quizIdx`、`quizScore`（每題 `max(1, 10-hintCount)`）、`hintCount`。
- 關鍵函數：`startQuiz` → `updateQuizUI` → `speakCurrentWord`（SpeechSynthesis）
  → `provideHint` → `checkAnswer`（Enter 鍵直 call）→ **`finishQuiz()`（成績唯一寫入 hook）**。
- **唔可以撳掣跳題（2026-11）**：`checkAnswer` 加咗 `quizAnswerLocked`（答完／
  換題中再撳無效）同空答案保護 —— **輸入空白唔會扣一次機會**，只會提示
  「Type your answer first」。第三次錯會 `quizRevealMode = true`：紅色顯示
  正確答案（`updateHintDisplay()` 喺呢個 mode 一定顯示答案），**學生要
  打啱個答案才可以去下一題**，唔會再 4 秒後自動 `advanceQuiz()`。
  掣字會變 `Type it to continue →`（`#quiz-check-btn`），答對先 `advanceQuiz()`。
  所以以前「撳三次 Check Next 就飛走」嘅漏洞已經封死（Listening 同
  Recitation 共用）。
- **英／美發音（2026-11）**：Listening 個 🔊 下面有 `#quiz-accent-btn`
  （`🇬🇧 UK voice` 預設／`🇺🇸 US voice`）。`quizAccent` 存
  `localStorage['learniTY_voice_accent']`（只認 `us`，其他一律當 `uk`）。
  兩邊都**先播 Cambridge Dictionary 真人錄音**：`/api/cambridge?word=` 會
  parse 頁面入面 `uk_pron`／`us_pron` 嘅 mp3 網址（`audio:{uk,us}`），
  `updateQuizUI()` 會 `prefetchCambridgeAudio()` 預先抓，`speakCurrentWord()`
  用 `cambridgeAudioFor()`（最多等 1.5 秒）攞 URL 再 `playAudioUrl()`。
  **只認 entry 自己嘅發音**：`api/cambridge.js` 只會喺 `uk dpron-i`／
  `us dpron-i` 發音區塊入面搵 mp3，唔會再攞 Word of the Day／feature widget
  （`wotd-hw`／`feature-w-big`）嘅錄音；entry 冇自己錄音就回空字串。
  **多字答案**（有空格，例如 `help out`／`look after`／`lend a helping hand`／
  `Doctors Without Borders`）Listening **唔用** Cambridge（唔 prefetch、唔 call
  `cambridgeAudioFor`），直接用 `speakWithDevice()` 讀**完整句子**，避免只播
  第一個字；連字號單字（`binge-watch`）仍然可以用 Cambridge。Recitation 不變。
  Cambridge 冇錄音或者載入失敗才 fallback 裝置語音：`quizVoice()` 揀
  `en-GB`／`en-US`（例如 Daniel／Aaron），搵唔到就用任何 `en-*`，再冇就用
  `utterance.lang`。`toggleQuizAccent()` 只喺 UK／US 之間切，切完即刻重讀。
  **冇港式（HK）選項**（2026-11 移除：zh-HK 讀英文太怪）。
  同一時間只會播一段（`playAudioUrl()` 會 pause 上一段）。`updateQuizUI()`
  一開始會 `stopQuizAudio()`（pause Cambridge mp3 ＋ `speechSynthesis.cancel()`），
  所以上一題嘅錄音／裝置語音唔會喺新題目顯示時繼續播（以前會出現「題目
  lend a helping hand、聲係上一題 a couch potato」）。另外每次 `startQuiz()`
  會 `quizEpoch += 1`，`speakCurrentWord()` 同 `playAudioUrl(url, epoch)` 都會
  檢查 epoch ＋ `quizIdx`，新一局第 1 題唔會被上一局遲到嘅 audio callback 蓋過。
  `updateQuizUI()` 同 `voiceschanged` 會同步掣字。Word Battle 仍然固定 en-US。

## 4. 資料流

```
Google Sheet（17 tabs）
  → gviz CSV → parseCSV() → categories（記憶體）
  → startQuiz 抽 15 題 → checkAnswer 計分 → finishQuiz 顯示總分（而家棄掉，無儲存）
文法（tenseData／structureData）→ 全部 hardcode 喺 script，無後端
```

## 5. 路線圖：Google 登入＋成績記錄（已拍板）

決策：**登入可選**（唔登入照玩，登入先上傳）＋**分兩階段**（先 localStorage，後 Supabase）＋
**限學校域名**（非學校帳戶自動登出）＋**成績唔擺 Sheet**（學生分數擺公開 Sheet 有私隱問題；
GAS＋Sheet 方案喺其他專案已退役：quota＋維護成本高）。

### Phase 1 — 本地成績（零後端，改 `js/dictation.js` 嘅 `finishQuiz()`）
- 喺 `finishQuiz()` 加：append `localStorage["dict_history"]`
  一筆 `{t, topic, mode, score, total}`。
- 完成畫面下加「最佳成績／歷來記錄」＋正確率（每題對錯要喺 `checkAnswer` 順手記低）。

### Phase 2 — 一次性開戶（擁有人喺網頁後台做，約 15 分鐘）
1. 開新 Supabase project → Auth → Providers 開 Google（自建 Google Cloud OAuth client，
   Authorized redirect＝`https://<ref>.supabase.co/auth/v1/callback`）。
2. Auth → URL Config 加 `https://tydictation.vercel.app`（連 preview domain）入 Redirect URLs。
3. SQL Editor 跑：
```sql
create table dictation_results(
  user_id uuid, email text, nickname text, topic text,
  mode text, score int, total int, correct int, created_at timestamptz default now());
alter table dictation_results enable row level security;
create policy "read all" on dictation_results for select using (true);
create policy "insert own" on dictation_results for insert with check (auth.uid() = user_id);
```
> 舊 project 如果未有 `correct` 欄，跑 `supabase/dictation_accuracy.sql`（可重跑）。舊 row 會留 NULL，Me 頁平均正確率只用之後新 quiz 嘅數據。

### Phase 3 — 登入＋學校域名閘（~40 行，inline）
```html
<script src="https://cdn.jsdelivr.net/npm/@supabase/supabase-js@2"></script>
<script>
  const sb = window.supabase.createClient("https://<ref>.supabase.co", "<publishable anon key>");
  // anon key 係 publishable by design，RLS 先係真正防線
  function signInWithGoogle(){
    sb.auth.signInWithOAuth({ provider: "google",
      options: { redirectTo: window.location.origin,
        queryParams: { hd: "<學校域名，如 lstyoungkhl.edu.hk>" } } });
  }
  sb.auth.onAuthStateChange(async (_e, session) => {
    const email = session?.user?.email ?? "";
    if (session && !email.endsWith("@<學校域名>")) { await sb.auth.signOut(); updateMascot("請用學校帳戶登入。"); return; }
    // 更新 header 登入／登出掣＋顯示 nickname
  });
</script>
```

### Phase 4 — 雲端成績＋排行榜
- `finishQuiz()`：已登入就 `sb.from("dictation_results").insert({user_id, email, topic: currentTopic, mode: quizMode, score: quizScore, total: quizWords.length})`（fire-and-forget）。
- 加「我的記錄」view（撈自己 rows）＋可選「排行榜」view（按 email aggregate，同 PBA 做法）。
- 誠實聲明：只有身份可信，分數可偽造——課室激勵用可以，唔好當考試系統。

## 6. 改動指南（通則）

- 加新 view：HTML 加 `<div id="xxx-view" class="view hidden">` ＋ `changeView()` 加 mascot 文案。
- Quiz 回饋：全部經 `updateMascot()`；答對／錯分支喺 `checkAnswer()`。
- 新功能要存嘢：一律經 `finishQuiz()` 呢個 hook（本地＋雲端都係）。
- Auth init **唔可以**等 Sheet load（見 §7 已知問題）；Supabase script 放 `<head>` 或 body 頂，獨立 init。
- 如加 Supabase：Vercel domain 要入 Redirect URLs；如將來加 `vercel.json`／`_headers`，
  記得 `connect-src https://*.supabase.co`。
- 秘密守則：`client_secret*.json`、service role key 永遠唔入 repo；前端只用 publishable anon key。

## 7. 已知問題

1. `renderTenseGrid()` 要等 Sheet load 完先跑——斷網／quota 爆會連文法格都出唔到。修：拆開獨立呼叫。
2. ~~每次入頁 fetch 足 20 個 tabs，無快取。~~ **已修（2026-11）**：`loadAllCategoriesFromSheet()` 會用
   `sessionStorage['learniTY_sheet_cache_v1']` 存 10 分鐘 parsed words；cache 過期時
   會即刻用 stale words（stale-while-revalidate），背景 fetch，完成後靜靜更新；
   fetch 失敗才提示「Using saved words…」。仍然係每個 tab 各自一份 session cache；
   新 tab 第一次載入仍要等 Google Sheet。
3. 分數零持久化（Phase 1 解決）。
4. `Shopping` tab 大細楷同其他唔一致，改名要連 `SHEET_NAMES` 一齊改。

## 8. 驗收 checklist

- [ ] 唔登入：玩到＋localStorage 有記錄
- [ ] 學校 Google 帳戶：登入到＋完成 quiz 上傳一筆
- [ ] 非學校帳戶：被登出＋有提示
- [ ] 「我的記錄」撈到自己跨裝置成績
- [ ] Sheet 斷線：文法區照用到，登入照用到

---

## 9. Supabase 附加功能（2026-11 加）

兩個功能都要**先在 Supabase SQL Editor 跑一次 SQL**，唔會自動建表。SQL 檔已入 repo，
重跑安全（`create table if not exists`）。

### 9.1 學生登入紀錄 — `supabase/login_tracking.sql`
- 表：`student_logins`（每 user 一行：email、nickname、first/last_login_at、login_count、user_agent）
- RPC：`record_login(nickname, ua)`，前端喺 `onAuthStateChange` 每次 session 首次進入時 call。
  `login_count` 只在距上次登入 **>12 小時**才 +1，避免 F5／token refresh 造假數。
- RLS：**只有 ADMIN_EMAIL 讀得到**（`auth.jwt() ->> 'email'`）。
- Admin 卡片「🕒 Student Logins」→ `loadLoginAdmin()`：已追蹤人數、今日、7 日，
 相對時間＋hover 顯示香港時間＋裝置（由 UA 推斷，**冇 IP**）。
 **唔再**顯示「Has scores but no login record」名單，亦唔再顯示同一個數（舊「Never Logged In」格）。

### 9.2 Word Battle 1v1 — `supabase/battle.sql`
- 表：`battle_rooms`（code 4 位、topic、seed、status、host/guest）、
  `battle_players`（score/correct/total_ms/done）。
- RPC：`create_battle` / `join_battle` / `start_battle` / `rematch_battle` /
  `finish_battle` / `leave_battle`。
- **公平性機制**：雙方唔會收到題目，各自用 `room.seed` + `mulberry32` 對
  `categories` 做 seeded shuffle，得出**完全相同**嘅 10 題。改 `BATTLE_QUESTION_COUNT`
  或 seed 演算法要兩邊同步（同一個 file 所以冇問題）。
- 流程：create → 等 guest → host 按 Start → 20 秒一題 → 兩邊 done 後 `finish_battle`
  才轉 `finished`。中離：guest 走 → 房回 waiting；host 走 → 房刪除（**只限未開始**）。
- 同步方式：**1.5 秒輪詢**（`battlePoll`），冇用 Realtime，唔使開 dashboard 設定。
- **輸入／語音（2026-11）**：`#battle-answer` 加咗
  `autocomplete="off" autocapitalize="none" autocorrect="off"
  spellcheck="false"`，盡量阻止電話鍵盤自動改正／自動大寫。瀏覽器層面
  冇辦法 100% 封鎖語音輸入（keyboard dictation 會當普通文字送入），
  但可以關閉遊戲自己嘅 TTS。
  Lobby 有 `#battle-voice-toggle`：預設 **🔇 Voice off**（唔會自動讀字、
  🔊 掣收埋），撳一下變 **🔊 Voice on**；設定記喺
  `sessionStorage['battle_voice']`（`'1'` = on）：**每個新 browser session
  預設 off**，學生自己撳開就今次 session 有效。`battleSetVoice(on)` 係
  共用 setter（demo 亦用），`battleSpeak()` 喺 off 時直接 return，
  `battleApplyVoiceUI()` 同步掣字、`window.battleVoiceOn` 同隱藏 speaker。
  Demo：`/word-battle-demo.html`（Lobby／Play screen／Default off／
  Voice toggle）。
- Admin 卡片「⚔️ Battles」→ `loadBattleAdmin()`，睇最近 24 小時房間同即時比數。
 **未成功連線嘅房唔顯示**：1v1 未有 guest（而且未開始）會被 `battleRoomPaired()` 濾走；
 class 房要至少有一個學生先出現。已開始／已完結、或者 1v1 兩個位都坐滿嘅房照出。
- 房間列表預設只顯示最新 5 間，底下有「展開 Show all (N)」掣；撳開之後改為「收起 Collapse」。
  5 間或以下唔出掣。展開狀態喺今次瀏覽記住（Refresh／重新 render 唔會重置）。
  呢個係整條房間列表嘅長短開關，唔係按年級分組（房間可以跨級）。Word Jump Challenge
  對戰紀錄唔喺 Admin Dashboard，仍然喺 Word Jump／Hub 嗰度睇。
- 誠實聲明：分數由 client 寫入，可以造假；房間、代碼、加入資格係 server 端 RLS／RPC 管。
- 舊房保留 **7 日**（`create_battle` 時順手清走更舊嘅）。

### 9.3 班際模式 — `supabase/battle_class.sql`（要喺 9.2 之後跑）
- 加欄：`battle_rooms.mode`（`duel`／`class`）、`max_players`、`finished_at`。
- 新 RPC：`create_class_battle(topic, seed, max_players)`（**只限 ADMIN_EMAIL**）、
  `end_class_battle(room_id)`（老師提早收卷）。前端 `battleCreateClassRoom()`
  而家傳 `p_max_players: 30`，所以新開老師班際房最多 **30 人**；舊房
  `max_players = 60` 照顯示 60，唔會強制改細。
- 老師唔係玩家：開房時**唔會**插 `battle_players`，所以老師只做主持／睇直播分數。
- 學生用同一個代碼 join，全部人同一 seed → 同一批 10 題；老師按 Start 才開始。
- `is_battle_member()` 已更新：class 學生靠 `battle_players` 嗰行做 membership，
  否則佢哋讀唔到自己間房、亦寫唔到分（**呢個係 RLS 陷阱**）。
- **強行完成 + 時限（2026-11）**：class board 嘅掣改寫成 **⏹ Finish now**
  （仲有學生未完成時顯示 `⏹ Finish now (N still playing)`）；撳落會 confirm，
  確認後即刻 `end_class_battle()`，出結果／頒獎禮。老師喺 lobby 嘅
  **Class time limit** 揀 `No limit／5／10／15／20 minutes`（記喺
  `localStorage['battle_class_minutes']`），按 Start 後前端 call
  `set_battle_deadline()` 寫入 `battle_rooms.ends_at`。時間到：host client
  自動 call 一次 `battleEndClass(true)`（失敗 8 秒後才重試），所有學生即刻見到
  結果；host class board 同學生嘅 `battle-topic-label` 會顯示
  `⏱ 12:30 left`／`⏱ Time's up`。SQL：`supabase/class_time_limit.sql`
  （可重跑；未跑都開得房，只係冇時限、撳掣會提示跑呢份）。
- **歷史修正**：舊版 `leave_battle()` 一離開就 delete 房 → Admin 永遠見唔到紀錄。
  新版：未開始先 delete；已開始／已完結嘅房**保留**，所以 dashboard 有數睇。

### 9.4 老師睇住同學玩 — `supabase/battle_live.sql`（要喺 9.3 之後跑）
- 加欄：`battle_players.progress`（0-based 第幾題）、`last_answer`、`last_correct`、
  `updated_at`（trigger 用 **server 時間**，唔靠學生部機嘅鐘）。
- 學生每答一題（同每次轉題）都會上報，所以老師張計分板係逐題更新：
  `Q3` 進度條、`✅/❌ + 打咗乜`、`idle 30s`（>25 秒冇動靜會變紅框）。
- 老師畫面頂部有分佈：`Q1: 5 · Q2: 7 · …` 同幾多人已完成。
- 老師 hover 個 `Q3` 徽章會見到該題中文（由 seed 即時算，唔使存題目）。
- 如果未跑 9.4，前端會自動 fallback（唔會壞），只係冇進度／閒置資訊。

### 9.5 每題正確率 — `supabase/battle_stats.sql`（要喺 9.4 之後跑）
- 表：`battle_answers(room_id, user_id, q_index, word, answer, correct, ms)`，
  `unique(room_id,user_id,q_index)` + client `upsert`，所以重試都唔會重複計。
- RLS：學生只可以寫／讀**自己**嗰啲；老師（ADMIN_EMAIL）讀全部。
- 完場後老師張 class 板會自動出「📊 Question breakdown」：按正確率**由低到高**排，
  顯示每題英文／中文、正確率 bar、`對/總數`、最常見嘅錯誤拼法（最多 3 個）。
- Admin Dashboard 每個房間有「📊 breakdown」掣，可以事後逐間房睇（唔使開住課室）。
- 三個 SQL 要順序跑：`battle.sql` → `battle_class.sql` → `battle_live.sql` → `battle_stats.sql`。
- 未跑 9.5 都唔會壞：前端偵測到表唔存在就自動停寫，畫面顯示提示。

### 9.6 題目數量 10 / 15 / 20 — `supabase/battle_question_count.sql`
- `create_battle` 同 `create_class_battle` 加 `p_question_count`（DB 夾在 5–30，
  前端只出 10/15/20）。
- 前端 lobby 有 `#battle-count-select`，用 `localStorage["battle_qcount"]` 記住選擇；
  1v1 同 class room 共用同一個設定。
- `battleBuildQuestions()` 改讀 `room.question_count`（以前 hardcode 10），
  所以同一間房兩個／全班學生仍然係**同一批、同一數量、同一次序**。
- 舊嘅 2 參數 `create_battle` / 3 參數 `create_class_battle` 已 `drop`，
  避免 PostgREST 分唔清 overload；學生舊 tab 要 refresh 一次。

### 9.6d 新一局一定由第 1 題開始 — `supabase/battle_round_reset.sql`（2026-11，可重跑）
- 症狀：班際（15 題）host 一撳 Start，部分學生**即刻彈去結果畫面**（`0 pts (0/15 correct)`），
  或者只玩到幾題。原因係學生自己嗰行 `battle_players` 仲留住上一局嘅
  `progress`／`done`（`progress = question_count` 就會當成做完）。當
  `battle_class.sql` 喺 `battle_live.sql` 之後再跑過，`start_battle()` 會被
  換成**冇清 `progress`** 嘅版本，就會發生。
- SQL：`supabase/battle_round_reset.sql` 重寫 `start_battle()` 同
  `rematch_battle()`，清除 `score／correct／total_ms／done／last_seen`，
  如果 `progress／last_answer／last_correct` 存在（即跑過 `battle_live.sql`）
  就一齊清 0，仲會刪走該房舊嘅 `battle_answers`（跑過 `battle_stats.sql` 先有）。
  用 `information_schema`／`to_regclass` 守衛，所以未跑 `battle_live.sql`
  都照跑得。喺 `battle_class.sql` 之後跑（唔需要重新跑其他 battle 檔）。
- 前端（`js/word-battle.js`）加咗三重保險：
  1. 回合身份 = `room.seed` ＋ `room.started_at`；任何一個變咗就
     `battleBeginRound()` 由頭開始（以前只比 seed，rematch 同 seed 唔變就唔會重設）。
  2. `battleRestoreProgress()` 用 `me.updated_at` 判斷嗰行係咪屬於今局：
     `start_battle` 會喺 `started_at` 同一刻寫入，所以**唔夠 2 秒之後嘅寫入**
     一律當「未開始玩」，頭 2 分鐘唔信 `progress／done`（重新整理／中途加入
     照樣讀得返進度，因為佢哋嗰行係開賽 2 秒後才寫）。
     未跑 `battle_live.sql`（冇 `updated_at`）時，只會唔信「20 秒內聲稱做完但 0 分 0 題正確」嘅 row。
  3. 老師 class board 嘅自動完場要開賽 **10 秒**之後才會觸發，避免一開始就 auto-end。
- 未跑呢份 SQL 都唔會再「一撳 Start 就彈結果」（前端保險足夠），但跑咗最乾淨：
  舊 `progress` 會即刻清走，class board 嘅進度／idle 顯示亦由 Q1 開始。
- 示範頁：`/word-battle-start-demo.html`（兩個 iframe 載入真 app，左邊用舊
  `battleRestoreProgress` 重現「一撳 Start 就彈 0 分結果」，右邊用 v68 邏輯由
  `Word 1 of 15` 開始；下面顯示 `battleIdx`／`battleDoneLocal`／words 實測值）。

### 9.6a 不小心彈出後重回 — `supabase/battle_rejoin.sql`（要喺 9.6 之後跑）
- 以前「← Back to Hub」會即刻 `leave_battle`：未開始就退出／刪房，已開始嘅 1v1
  會直接完場，班際會把該學生標成 `done`，之後再用代碼加入會收到 `ROOM_ALREADY_STARTED`。
- 而家頂部 **Back to Hub** 只係離開畫面，**唔會**退出房間；進度寫入
  `localStorage["learniTY_battle_resume"]`（跟 user id，7 日過期）。
  Hub 嘅 Word Battle 卡同 lobby 會出 **🔄 Rejoin** 掣，撳完由上次嘅題目繼續（計時重新 20 秒）。
  重新整理或者關咗分頁都得。
- 真係要退出先用等候室／老師 waiting 畫面嘅 **Leave room**／**Close room**（會確認），
  或者完場畫面嘅 Back to Hub。
- Lobby 另有 **⏩ Join mid-game**：遲到嘅學生用同一個 4 位代碼，可以加入已經開始、
  但未完場嘅房（班際最常用；1v1 只喺對手位仍然空先得）。新加入由第 1 題開始。
  老師班際進行中畫面會提示 "Late students can still join with this code"。
- SQL：更新 `join_battle`，已經係成員／主持就可以再用代碼入返進行中或完場嘅房；
  若只係早走被標成 `done`、但 `progress` 未做完，會清走 `done`。未入過房嘅學生
  喺 `waiting` 或 `playing` 都可以加入（房滿或已 `finished` 除外）。另加
  `rejoin_battle(p_room_id, p_code)`。函數 body 用 `$join$` / `$rejoin$` 分隔，
  避免 SQL editor 把 `if` 當成普通 SQL（舊版 `$$` 可能報 `syntax error at or near "if"`）。
  未跑呢份 SQL 都唔會壞：只要學生只係返咗 Hub（冇撳 Leave room），前端可以直接讀返房間。
  如果之前已經 `leave_battle` 咗，或者要中途新加入，就要跑最新呢份 SQL。可重複跑。

### 9.6b 加字時唔好被彈返 Hub
- `showApp()` 只喺由登入畫面第一次進入 app 先 `changeView('hub-view')`。
  token refresh 或者重複嘅 `SIGNED_IN` 唔會再把老師／學生從 New Vocab 或其他版面彈走。

### 9.6c 老師 Preview student account（F3 / F4 / F6）
- 老師 Hub 同 Admin Dashboard 有 **Preview student account**：揀 F3／F4／F6 就以該年級學生身分睇網站，唔使登出或開真實學生帳戶。
- `isTeacherAccount()` 認老師 email；`isAdmin()` 喺預覽期間係 false，所以老師工具（New Vocab 編輯器、Admin Dashboard、開班際房、年級下拉）會收埋。
- 預覽期間 `ownDisplayedForm()`／`resolveOwnForm()` 直接回傳揀咗嘅年級，當已分班學生（只睇嗰個年級 New Vocab），唔會呼叫 `my_form`／`claimSavedForm`，亦唔會改老師 email 嘅 `student_forms`。
- 頂部橫幅顯示 "You are previewing the F3 student account."，撳 **Exit preview** 返老師帳戶。登出會清預覽。刷新分頁會用 `sessionStorage["learniTY_preview_form"]` 還原。
- 預覽期間唔寫雲端成績：`dictation_results`、`wj_scores`、`error_book` upsert／delete、Grammar Quest scores。練習可以照做，分數只留喺呢次預覽（sessionStorage）。預覽中亦開唔到 Admin Dashboard。

### 9.6b Drive & Go! 題數同完局規則 — `supabase/drive_and_go_question_count.sql`

- 新安裝貼完整嘅 `supabase/drive_and_go.sql` 即可（已包含 `question_count` 同 N 題正確完局）。
- 若老師已經跑過舊版 `drive_and_go.sql`，喺 live 專案 SQL Editor 再貼可重跑嘅
  `supabase/drive_and_go_question_count.sql`。**唔好**用 Supabase plugin 或 agent 跑呢啲 SQL，
  只可以老師自己喺 [SQL editor](https://supabase.com/dashboard/project/mggnwzirjmibreimrwiq/sql/new) 貼。
- 單人唔使呢份 SQL。

### 9.7 年級（Form）— `supabase/student_forms.sql`（要喺 login tracking 之後跑）

年級**唔再**喺登入時叫學生揀。舊版只係把 `localStorage["student_form_level"]`
（`F.4` / `F.6`）留喺學生自己部機，**冇**寫入 Supabase，所以老師畫面之前分唔到年級。

- **單一清單**：`FORM_LEVELS`（而家 `F3`、`F4`、`F6`）。加新年級只改呢個陣列，
  `id` 用 `F` + 年份（例如 `F5`）。老師下拉、顯示名稱解析、畫面分組、同舊 localStorage 遷移都讀呢度。
- 欄：`student_logins.form`（text，null = Unassigned）同 `form_source`
  （`teacher` = 老師下拉，`auto` = 由顯示名稱班別代號自動寫入，null = Unassigned）。
  畫面會再按**顯示登入名稱**入面開頭嘅班別代號推斷。`form_source` 喺
  `supabase/student_forms_source.sql`（或更新咗嘅 `student_forms.sql`）先有；未跑之前網站唔會壞。
- 每個學生嘅年級，老師呢次改嘅下拉永遠優先（`form_source = teacher` 嘅已存 `form`）。
  否則**只由顯示登入名稱**推斷（登入時 Google `user_metadata.full_name`，寫入
  `student_logins.nickname`，老師名單行上面嘅 `nickname`）。規則
  （`parseDisplayNameFormClass`／`formFromClassCodeAtStart`）：
  - **唔會**用電郵 local-part 估年級。學校 Google 登入好似 `s231014@lstyoungkhl.edu.hk`，
    前面嗰個 `23` 係學號／入學年份，唔係級別。
  - 只會喺顯示名稱**開頭**清楚提供班別代號時先分到 F3／F4／F6，例如 `4C 16 Lai Ka Lok 黎嘉樂`、
    `3A 08 Chan Tai Man`、`6D 21 Wong`，或者 `Form 4C …`。代號係 3／4／6 緊接一個班別字母
    （字母後面係結尾、空白、數字、或者分隔符）。上面第一個例子：電郵係 `s231014@…`，
    顯示名稱係 `4C 16 Lai Ka Lok 黎嘉樂` → F4，班別徽章 `4C`。
  - 名稱入面後面先出現嘅 3／4／6（學號、年份、或者姓名中間一個數字）**唔算**班別。
    例如 `Liu Chun Ming` 冇班別數字，必須歸入 Unassigned，就算舊自動分類曾經把佢寫成 F6。
  - 冇顯示名稱（或者名稱只係電郵／`s231014` 呢類 local-part 後備），又或者開頭冇班別代號，
    就歸入 Unassigned。
  - 老師畫面用每行嘅 `nickname`；如果嗰行冇可用顯示名稱，再由 `student_logins` 目錄補。
    已存嘅自動／不明 `form` 喺顯示名稱冇班別代號時會被畫面忽略，所以 `Liu Chun Ming`
    會即刻出現喺 Unassigned。老師下拉仍然會即時生效並寫入 `form_source = teacher`。
    學生登入時，有班別代號先會 `claim_own_form` 寫入（`form_source = auto`）；
    冇班別代號會叫 RPC 清走舊自動分類，**唔會**覆蓋老師已改嘅值，亦**唔會**用電郵或
    舊 localStorage 估年級。
- RPC：
  - `claim_own_form(p_form)` — 學生登入時，用顯示名稱開頭嘅班別代號寫入（`form_source = auto`），
    或者用空字串清走舊自動分類。**唔會**覆蓋老師已改嘅值（`form_source = teacher`），
    亦唔會用電郵或舊 localStorage 估。管理員帳戶唔會 claim。
  - `set_student_form(p_email, p_form)` — 只限 `ADMIN_EMAIL`。每個老師畫面嘅學生行有下拉可以改或補正；
    揀「—」就變回 Unassigned（並清走 `form_source`）。下次重新載入時，如果顯示名稱仍然
    有班別代號，畫面會再按代號歸類。
- 老師畫面**唔再用** All / F3 / F4 / F6 / Unassigned 篩選掣，亦唔再讀 `localStorage["teacher_form_filter"]`。
  改為同一頁自動按每個學生顯示名稱入面嘅班別代號分成 F3、F4、F6、Unassigned 幾個部分：
  Admin usage、Grammar Quest、Student Logins、Battles（連 class 直播板同 question breakdown；
  房間列表入面亦會按年級標示／分組學生）、Word Jump admin 排名，同埋老師先見到嘅 Hub Leaderboard。
  老師 dashboard 入面嘅學生名單（Student Activity、Grammar Quest、Student Logins、
  Word Jump admin）每個級別標題旁邊有 **(+)** 展開同 **(-)** 暫時收起掣，預設全部收起，
  可以逐級獨立開關，避免一版過列出所有級別學生。Unassigned 同樣有呢對掣。開關狀態
  喺今次瀏覽記住（重新 render／Refresh 唔會重置），唔係舊嘅 All／F3／F4／F6 篩選掣。
  學生自己嗰個 Leaderboard、Hub Leaderboard，同 Word Battle 課堂直播板**唔會**出現呢對掣。
  學生自己嗰個 Leaderboard 同其他學生介面**唔會**出現呢種分組。
  New Vocab／Word Battle 揀邊個年級字庫嘅掣仍然保留，因為嗰啲係題目庫選擇，唔係學生名單篩選。
- 未跑 SQL 唔會壞登入：Admin 頂部提示要跑 `student_forms.sql`。下拉暫時存唔到，
  但有顯示名稱嘅學生仍然會按班別代號歸類。

### 9.8 訪客登入（密碼 `0203`）

學校 Google 登入保持不變。登入頁另外有 **Guest login**：每次新分頁／新瀏覽器 session 要輸入密碼 `0203` 先入到網站。正確之後用 `sessionStorage` 記住呢次分頁，刷新同一分頁唔使再輸入；關咗分頁或撳 Logout 就要再輸入。**唔會**用 Google 帳戶，亦唔會寫入 `student_logins`、成績表、Word Jump／Word Battle 排行榜。

訪客可以睇同用 **Dictation Master 入面全部內容**：Google Sheet 各個 topic、New Vocab（當 Unassigned，可睇全部年級新增生字）、Listening／Recitation／Revision，同埋呢次 session 嘅 Error Book。亦可以玩 Word Jump 練習（Hub 有獨立入口，Word Battle 頁頂部都有）。Grammar Quest 照用。Word Battle 房間（開房／加入）要學校 Google 帳戶；訪客喺 Word Battle 頁只可以撳入 Word Jump。

訪客**唔可以**睇任何排行榜／其他人成績：Hub 嘅 Leaderboard、My Records、老師 dashboard 入口會隱藏，`changeView` 亦會擋住 `leaderboard-view`、`admin-view`、`my-records-view`。Word Jump game-over 唔顯示 Top 7，亦唔畫同學高度線、唔上傳分數。呢個密碼寫喺前端靜態檔，睇到網頁原始碼就睇到；只係課堂用嘅簡易閘，唔係真正帳號系統。

#### Allowlisted test accounts（2026-11 加）

- `js/shared.js` 有 `ALLOWED_EXTRA_EMAILS`，而家係
  `lokmingyuen@gmail.com`、`t44@wbss.edu.hk`。`isAllowedLoginEmail(email)`
  會接受 `@lstyoungkhl.edu.hk` **或**呢個清單入面嘅 email（大小楷唔計）。
- Google OAuth **唔再送 `hd`**（`queryParams` 只有 `prompt: 'select_account'`），
  所以呢兩個 domain 嘅 Google 帳戶都揀得到；真正嘅閘係
  `isAllowedLoginEmail()`，其他 email 一樣會被 signOut。
- 呢兩個帳戶要**自己用 Google 登入一次**，Supabase 才會建立 auth user，
  `record_login()` 亦會寫 `student_logins`。`isForcedUnassignedEmail()` 會令
  `formOfEmail()` 一定回空、`claimSavedForm()` 用 `claim_own_form('')` 清走舊
  自動分類，所以**就算 Google 顯示名有班別代號，佢哋都會係 Unassigned**。
- 佢哋**唔係 admin／老師帳戶**：`isTeacherAccount()` 只認 exact
  `tywong@lstyoungkhl.edu.hk`，所以呢兩個 email 只會見到普通學生介面，
  冇 Admin Dashboard、冇其他學生資料、冇老師 preview。
- 加／減 test account 只改 `ALLOWED_EXTRA_EMAILS`；**唔好**把 `gmail.com`
  整個 domain 加入 allowlist。

#### 訪客追蹤（`supabase/guest_tracking.sql`，2026-11 加）

要喺 SQL Editor 跑一次，唔會自動建表；重跑安全。**只係**畀老師喺 Admin Dashboard 睇訪客用量，訪客本身照舊唔會出現喺 `student_logins`、成績表或者任何排行榜。

- 表 `guest_logins`（每次成功輸入密碼一行：`logged_in_at`、`user_agent`、`session_key`）。
  所以「login 次數」＝輸入密碼嘅次數（唔似學生 `login_count` 有 12 小時去重）。
  刷新分頁（sessionStorage restore）**唔算**一次登入。
- 表 `guest_usage`（`session_key`、`feature`、`detail`、`created_at`）：訪客開始有意義嘅活動就記一筆，
  fire-and-forget。Frontend `recordGuestUsage()` 已蓋 Word Jump（detail＝topic）、
  Dictation: Listening／Recitation（detail＝topic 或 Error Book）、Dictation: Revision、
  New Vocab、Error Book、Grammar Quest（detail＝Conditionals／Participle Clauses）。
- `session_key` 係瀏覽器喺成功輸入密碼時生成嘅隨機 id，存 `sessionStorage`
  （`learniTY_guest_session_key`），用嚟將 usage 掛返嗰次 login。Logout 會清走。
- RLS：兩張表都只可以 `ADMIN_EMAIL`（`auth.jwt() ->> 'email'`）SELECT；anon／學生讀唔到。
  寫入只經 security definer RPC `record_guest_login(p_session_key, p_user_agent)` 同
  `record_guest_usage(p_session_key, p_feature, p_detail)`（會截長度、空 key／feature 直接 return），
  已 `revoke` anon／public 對表嘅直接 insert/update/delete。
- **只保留 rolling 24 小時**（`now() - interval '24 hours'`，唔係香港 calendar day）。
  `prune_guest_records()`（security definer，anon＋authenticated 可 execute）會 delete 兩張表
  過期 rows；`record_guest_login`／`record_guest_usage` 每次寫入前都會 `perform` 佢，
  `loadGuestAdmin()` 載入／Refresh 時亦會 `sb.rpc('prune_guest_records')`（失敗只 warn，
  舊安裝冇呢個 function 都照載入）。前端用同一個 cutoff：`GUEST_RETENTION_MS`／
  `guestRetentionCutoffMs()`／`guestCutoffIso()`／`isWithinGuestLogWindow()`／
  `filterGuestRecords()`（`js/shared.js`），`loadGuestAdmin()` 再 `.gte()` 落 query，
  `renderGuestAdmin()` 渲染前再過濾一次。舊安裝只需貼 `supabase/guest_tracking_prune.sql`；
  新安裝貼更新咗嘅 `guest_tracking.sql` 已經有齊。
- Admin Dashboard 新卡「🕵️ Guest logins」→ `loadGuestAdmin()`：只計 24 小時窗口
  （`Guest Logins (24h)`、`Today (HK)` 子數、`Browsing Records (24h)`），下面係 24 小時內
  usage（feature、detail、相對時間、hover 顯示 HK 時間）。**冇**再顯示總數／Last 7 Days。
  張卡改用 F3／F4／F6 同一套 +/- 摺疊掣（`adminFormToggleButtons`＋`adminFormOpen`，
  scope `guest-admin`、group `all`），**預設收起**，heading／描述／Refresh／「清除全部」／+/- 保持可見，
  stats 同 usage list 收喺 `#guest-admin-body.admin-form-body` 入面；展開狀態喺 Refresh 之間保留。
  未跑 SQL 嘅話張卡會顯示提示，唔會整壞 dashboard 其他部分。
  標題列有「清除全部」掣（rose 危險色，收起都見得到）。撳完會先
  `window.confirm`「確定清除全部 guest login 同瀏覽記錄？此動作不能復原。」，
  確定後 `sb.rpc('clear_guest_records')`，成功再 `loadGuestAdmin()` 重載。
  `clear_guest_records()` 係 teacher-only security definer，一次刪走
  `guest_logins` 同 `guest_usage` 全部 rows，execute 只 grant 俾 authenticated
  （唔係 anon）。舊安裝要另貼 `supabase/guest_tracking_clear.sql`；新安裝貼
  更新咗嘅 `guest_tracking.sql` 已經有齊。如果 RPC 未跑，掣會提示去跑呢條 SQL，
  唔會假裝已經清咗。
- 訪客資料**唔會**出現喺學生排行榜、My Records、Word Jump Top 7 或者 `student_logins` 年級分組；
  訪客亦開唔到 admin view（`GUEST_BLOCKED_VIEWS`＋`isAdmin()`）。

### 9.9 Drive & Go! 課程＋Solo／Multi 排行榜（2026-11 加）

- 開賽前流程第一步一定係 **Solo／Multiplayer**（`DG.showSessionStep()`、`DG.flowOrder()`）。
  Solo：1 Solo/Multi → 2 Topic（Tenses／Agreement／Articles／Indefinite Pronouns）→ 3 Challenge → 4 Cat → 5 Controls
  → 6 How many questions? → 7 Choose a course →「Start race」直接開賽，**冇**舊嘅最後 Game mode 步。
  Multiplayer：揀 Create／Join 之後，**房主**先至揀 Topic／Challenge／題數／Course，最後個掣係
  「Create room」先 call `create_drive_and_go_room`；加入者只揀 Cat／Controls，
  再入 4 位房碼，Topic／Challenge／題數／Course 全部跟房主（`canEditHostSettings()` 會擋
  `setTopic` / `setBankMode`）。加入者**冇** Topic step。
  `stepDots` 按 `flowOrder()` 長度畫（Solo 7 點、房主 8 點、加入者 5 點）。Course 有三個，**名唔可以改**：
  `desert`＝Desert Hills、`stadium`＝Peach Stadium、`jungle`＝Dino Dino Jungle。
  `DG.SCENES`／`DG.SCENE_LABEL`／`DG.normalizeScene`（unknown → `desert`）＋
  `learniTY_dg_settings.scene` 記住上次選擇。三個場共用同一條曲路／山丘／投影／閘距，
  只換天空、背景、路邊景物同路面／路肩顏色；`DG.sceneStyle()` 喺 `drive-and-go-race.js`。
- **Topic（2026-11）**：`DG.TOPICS`＝`tenses`／`agreement`／`articles`／`indefinite_pronouns`，預設 `tenses`，存
  `learniTY_dg_settings.topic`。Tenses 嘅 Challenge 照舊 AV／PV／Mixed，讀 Google Sheet
  頁 `tenses`／`Passives`（`DG.TAB_FOR_MODE` 不變）。Agreement 嘅 Challenge 係
  Gap-fill／Choose／Mixed，**只**讀頁名剛好係 `Agreement` 嘅 tab（大細楷敏感；錯名會
  silent 讀到第一個 tab Charity）。Gap-fill／Choose 由題目開頭 `N. Gap-fill:` /
  `N. Choose:` 分辨（`parseQuestionType`），Agreement tab 冇呢個 prefix 嘅編號行會 skip；
  Tenses／Passives parser 行為不變。Mixed 只係同一 tab 兩類一齊洗牌。
  **Articles** 係第三個 topic，**Indefinite Pronouns** 係第四個；兩者 Challenge 都只有
  一個 `mixed`，題庫係本機檔案（`js/grammar/articles-data.js` 的 `window.DG_ARTICLES`
  200 題；`js/grammar/indefinite-pronouns-data.js` 的 `window.DG_INDEFINITE_PRONOUNS`
  300 題），**唔使**加 Google Sheet tab。`tabsFor()` 只係為兼容回傳 `['Articles']`／
  `['Indefinite Pronouns']`；`loadBank()` 見到 local topic 會直接讀本機 array
  （cache key `articles:mixed`／`indefinite_pronouns:mixed`）。
  `tabsFor(topic, mode)`、`normalizeTopic`、`normalizeBankMode(topic, mode)`、
  `topicLabel` / `modeLabel` / `modeShort` / `topicChallenge`（例：`Tenses · PV`、
  `Agreement · Gap-fill`）都係 pure helper。Cache key 用 `bankKey(topic, mode)`
  （`tenses:mixed` vs `agreement:mixed`），Agreement tab 只 fetch 一次再 filter。
  轉 topic 時如果 `bankMode` 唔屬於新 topic，會 reset（tenses → `av`、agreement → `gapfill`）。
- 三個答案閘：Tenses 照舊 `buildGates` / `distractSameVerb`（同動詞時態）。Agreement 用
  `agreementGates`：Gap-fill 正確形 + 兩個同動詞 agreement／tense 近親（leave／leaves／left）；
  Choose 由句尾括號讀選項，兩個選項加**一個**額外干擾項，三個選項就原用三個唔加第四個。
  答案有 ` / ` alternatives 時，任何列出嘅寫法都算正確（可能多過一個閘係綠色），
  而且列出嘅寫法**永遠唔會**放喺錯閘。HUD 用 `DG.displayPrompt(q, gates)`：Tenses 原句不變；
  Agreement 剝走 `N. Gap-fill:` / `N. Choose:`，Choose 嘅選項如果已經喺閘上就由句子剝走。
- **Articles 四閘（2026-11）**：`DG.articleGates()` 一定出四塊閘 —— `a`／`an`／`the`／`X`
  （`X` = 唔需要 article），用 `DG.normAnswer()` 大小楷唔計比對，所以句首 `The` 都對。
  正確嗰塊 label 保留題庫大細楷（例如 `The`），其餘用細楷；四塊每題洗牌一次，所以
  同一題左右位置會變。`DG.gatesFor()` 見到 topic `articles` 就直接 call `articleGates()`，
  唔會跌入 Tenses／Agreement 的三閘邏輯。`DG.correctGateLabels()`、`DG.gateIsCorrect()`
  同 wrong-list 照舊通用。
- **Indefinite Pronouns 四閘（2026-11）**：`DG.indefiniteGates()` 出四塊閘，但唔係隨機抽
  10 個答案，而係用**相關對比組**：
  - 人物：`everyone`／`anyone`／`no one`／`someone`
  - 事物：`everything`／`anything`／`nothing`／`something`
  - 否定：`none`／`none of`／`no one`／`nothing`

  所以每題都係四個互相對比嘅選項，例如正確 `anyone` 時會同時出現 `someone`／`everyone`／
  `no one`，測試學生分唔分到肯定／否定／疑問語境。四塊 label 一律細楷（唔會因為句首大楷
  而洩露答案），洗牌後按 lane 0–3 排；`DG.gatesFor()` 見到 topic `indefinite_pronouns`
  就直接 call `indefiniteGates()`。
- **四條 lane**：`DG.laneCountFor(topic)` 對 `articles` 同 `indefinite_pronouns` 都回 4，
  其餘 topic 係 3。賽車 `S.laneCount`
  由 `startRace()` 設定；`DG.syncLaneControls()` 會顯示／隱藏 `#dg-lane-3`（`MID-R`），
  並把 `.dg-controls` 設成 `repeat(4, 1fr)`。HUD `.dg-option-chip` 由 3 塊變 4 塊，
  標籤係 `LEFT`／`MID-L`／`MID-R`／`RIGHT`（由 `DG.laneLabels()` 出）。2D
  `DG.projectRel()` 的 lane unit 係 `0.64 * 2 / (laneCount - 1)`，3D `DG.threeLaneX()`
  用同一個比例；3D 閘闊度在四 lane 時收窄到 `4.2`（三 lane 保持 `7.0`），2D 閘闊
  `roadHalf * 0.4`（三 lane `0.58`），所以四塊閘唔會疊住。
- Multiplayer 由**房主**揀場，全房共用；lobby 標題顯示 topic · challenge · N · course，加入者改唔到。
  `mpCreate()` 會傳 `p_scene`，Agreement／Articles／Indefinite Pronouns 房另外傳
  `p_topic`（Tenses 房**唔傳**，等未貼新 SQL 之前仍然 call 到舊 7-arg function）。
- 排行榜：Hub Leaderboard 多兩個 tab「Drive & Go! Solo」「Drive & Go! Multi」，兩份**唔會撈埋**。
  老師 dashboard 都將兩塊榜放喺 **Grammar Quest 卡**最下面（`loadDriveAndGoAdmin()`），
  同 Student Activity 一樣按年級分組，顯示複合分／時間／正確率／題數／`Tenses · PV`、
  `Agreement · Gap-fill` 或 `Articles · a/an/the/X`／場名。冇 `topic` 欄（舊 view 未貼新 SQL）
  一律當 Tenses。
  各自一張表＋一個 personal-best view（`drive_and_go_solo_scores`／`drive_and_go_multi_scores`、
  `drive_and_go_solo_leaderboard`／`drive_and_go_multi_leaderboard`），**每人每個 topic 一行**
  （同一學生可以 Tenses 一次、Agreement 一次、Articles 一次），按 composite 排，同分比更快
  `elapsed_ms`、再比 accuracy、再比較早 `created_at`。學生睇 top 10；老師按年級分組（同 Word Jump）。
  **完賽 Top 7** 只比較完全相同的 setup：`topic` ＋ `bank_mode` ＋ `question_count`，所以
  50 題唔會同 20 題一齊排，Solo／Multi 亦分開。完成 Single Player（N 題正確）或多人房間出結果時，
  已登入非訪客會 fire-and-forget 寫自己嗰行；Agreement／Articles 行會帶
  `topic: 'agreement'`／`'articles'`，Tenses 行**唔傳** `topic`（未貼新 SQL 都 insert 到）。
  失敗唔會阻結果畫面，只會 toast 提示跑 SQL（Articles 會指去
  `supabase/drive_and_go_articles_topic.sql`）。單機本身**唔需要** SQL。
- **轉線（steering）**：`DG.laneStep(state, dt, tiltTarget, maxLane)` 係唯一更新 lane 嘅地方。
  `maxLane` 係 2（三 lane：Tenses／Agreement）或 3（四 lane：Articles）。
  `tiltTarget == null` 係按鈕／鍵盤／swipe 模式，`lane` 保持玩家揀嘅目標，
  **唔可以**再用 `p.lane = DG.nearestLane(p.laneX)` 覆寫（PR #26 就係咁令所有離散轉線
  每幀被拉返中間，手機同電腦都轉唔到）。Tilt 模式先會由 `laneX` 反推 `lane` 用嚟判閘。
- **Tilt 係 analog**：`DG.tiltLaneTarget(delta, maxLane)` 將 ±12° 連續映射去
  0–maxLane（三 lane 中間係 1，四 lane 中間係 1.5；±1.5° 死區），
  大約 7° 正常手腕傾斜就會過到隔籬線（舊版 16° 太鈍，好似唔郁）。
  每幀 lerp `p.laneX`（`DG.TILT_LERP = 18`），唔再係「過 9° 先 steer 一次」。
  `DG.nearestLane(laneX, maxLane)` 用嚟喺閘口／道具／多人同步對齊實際位置；
  按鈕／swipe／方向鍵仍然係 discrete，而且會短暫壓過 tilt（`S.tilt.manualUntil`）做後備。
  四 lane 時第四個掣係 `MID-R`，`DG.setLane(3)`；`S`／↓ 仍然返中間 lane
  （四 lane 係 `1`，唔係 `1.5`）。
- **ACCEL**：`DG.ACCEL_KMH = 110`、`DG.SPEED_CAP = 340`；按住 ACCEL 時速度 lerp 用 **8.4**（比原本 8 快 5%），
  唔按就用 2.3。唔會消耗／自動用蘑菇，Enter 仍然用道具。
- **打橫玩（landscape，2026-11）**：`#drive-and-go-view.dg-live` 本身已經係 `position:fixed`
  ＋`100vw×100dvh`，所以橫向只需要純 CSS media query
  `@media (orientation: landscape) and (max-height: 560px)`（喺 `index.html` CSS，
  `.dg-lobby-avatar` 之後），**冇**加 JS class、亦唔會改動 view 結構。內容：
  - HUD 由 154px 壓到 **61px**（844×390）：`.dg-q-label` 隱藏、`.dg-question-card`
    變 `display:flex` **單行**（句子左、lane chips 右；三個或四個都好，chips 唔會 ellipsis），
    `#dg-stats` 一行細 chips。長句兩行時 HUD ~76px。
  - `.dg-toast` 由 `top:74px` 改為 `bottom: calc(66px + safe-area)`，即喺 steering 按鈕
    之上、已解閘區域，唔會再壓住問題卡／下一個閘。
  - `.dg-item-btn`／`#dg-accel-btn` 82→68px，pause 50→44px，`.dg-controls` 68→54px，
    `#dg-mp-progress` 縮到 240px 闊＋細字（5 人時 218px 高，controls 337 起，冇重疊）。
  - kart 由 `h - 138` 改為 `h - 88`、scale 乘 `0.86`（見下）；rivals 用同一比例 ×`0.857`。
  - 結果／暫停面板：`.dg-panel` `max-width:700px`、padding 12px、result grid 4 欄、
    standings 2 欄、字級／Tailwind margin 縮細、早完賽 waiting 名單隱藏 metres。
    實測 844×390：solo 253px、多人大榜（5 人）358px、早完賽 355px，全部喺 353–374px
    可視高度內**免捲動**；暫停 238px。
  - 平板（1024×768、768×1024）同直向手機**唔會**套用（`max-height:560px` 擋住），
    數字同改動前完全一樣（hud 139／130、kart scale 1.229／1.638／1.016、`h-138`）。
  - JS 幫手（`js/grammar/drive-and-go-race.js`，`DG.drawRace` 之前）：
    `DG.sideways()`＝`v.h < 560 && v.w > v.h`；`DG.kartScale()`＝
    `min(w/430, h/700) × (sideways ? 0.86 : 1.12)`；`DG.playerKartY()`＝
    `sideways ? h - 88 : h - 138`。`DG.drawRace` 同 `DG.drawRival` 都改讀呢三個，
    唔好再喺裡面寫死 `h - 138`／`1.12`／`0.96`。
  - Controls 步驟（`showControlsStep()`）加咗一句英文提示
    「📱 Turn your phone sideways for a wider track. Tap ⛶ during the race for full screen — on iPhone, add this page to your Home Screen to hide the browser bar.」
  - 中間 lane 閘喺橫向會被 kart 遮住最後約 1.2 秒，但 HUD chips 已經列出
    LEFT／CENTER／RIGHT（Articles：LEFT／MID-L／MID-R／RIGHT）答案，所以冇再改 kart 位置。
- **Full screen（2026-11）**：橫向時瀏覽器 URL／link bar 會食位，所以 race HUD 嘅
  stats row 加咗 `#dg-fs-btn`（⛶／✕），暫停選單亦有 `#dg-pause-fs`（跟狀態轉字），
  鍵盤 `f`／`F` 亦可 toggle。`DG.enterRaceFullscreen()` 先試
  `#drive-and-go-view.requestFullscreen({ navigationUI: 'hide' })`（Chrome／Edge／
  Android／桌面 Safari）；如果 browser 冇 `requestFullscreen`、promise reject、
  或者 700ms 內都未見到 `fullscreenElement`（iPhone Safari 會靜靜咁唔 settle），
  就 fallback 落 `DG.enterCssFullscreen()`：`body.dg-fs`（`position:fixed; inset:0;
  overflow:hidden; overscroll-behavior:none; touch-action:none`）令 race view
  （`z-index:9999`）霸滿可用空間。CSS 仲有 `#drive-and-go-view:fullscreen` 同
  `:-webkit-full-screen` 設 `100vw×100dvh`。
  - iPhone Safari 冇 element fullscreen，瀏覽器 bar 永遠唔會消失；fallback 會 toast
    「On iPhone, add this page to your Home Screen to hide the browser bar.」
    其他唔支援嘅 browser 就 toast「Full screen is not available in this browser.」。
  - `fullscreenchange`／`webkitfullscreenchange` → `DG.onRaceFsChange()` 更新掣字
    （⛶ ↔ ✕）、`#dg-pause-fs` 同 resize canvas（`DG.scheduleRaceResize()` 會即刻
    resize 再 260ms 後 resize 一次，等新 viewport settle）。
  - 離開賽道（`DG.exitRace()`、`DG.backToTenses()`、`changeView` 嘅 `DG.onLeaveView()`）
    會 `DG.exitRaceFullscreen()`，所以唔會困住喺 full screen；`DG.stopRace()`
    （Race again／多人完賽）**唔會**退出，full screen 會保留。
  - 全屏時 canvas 仍然係 `100vw×100dvh`；橫向 CSS 照樣套用，HUD 61px 不變
    （844×390 實測 hud 61、qcard 4–39、stats 42–61）。冇加 manifest／
    `apple-mobile-web-app-capable`。
- **10 題選擇（2026-11）**：`DG.QUESTION_COUNTS` 同所有 Drive & Go! 題數
  validation 已加入 **10**，所以 Solo／Multi／Class room 都可以揀
  10／20／25／30／35／40／50。已裝 Drive & Go! 嘅老師跑
  `supabase/drive_and_go_ten_questions.sql`（可重跑）放寬 room check 同
  `create_drive_and_go_room`／`create_drive_and_go_class_room` validation；
  未跑之前 server 會繼續將 10 當 20。
- **SQL（Agreement）**：已有 Drive & Go! 嘅老師只需要喺 live project
  `mggnwzirjmibreimrwiq` 嘅 SQL editor 貼
  `supabase/drive_and_go_agreement_topic.sql`（可重複跑）。**唔好**為呢個改動再貼
  `drive_and_go.sql`／`drive_and_go_question_count.sql`／`drive_and_go_scenes_and_boards.sql`
  或 `guest_tracking_prune.sql`。全新安裝就貼更新咗嘅 `supabase/drive_and_go.sql`
  （已包含 topic、Gap-fill／Choose 同兩塊 per-topic 榜）。**唔好**用 plugin／CLI 跑 SQL。
  未貼之前：Solo Tenses、Tenses 多人、Tenses dashboard 照用；Agreement Solo（本機賽道＋結果）
  照用，只係 Agreement 雲端分同 Agreement 房未寫得入；失敗會提示貼新檔。
- **加入者唔會被彈走（2026-11）**：`mpPoll` 只會交一個 `DG.mpRoomUpdatePlan()`
  （`navigate` 永遠係 `false`），lobby／開賽／結果／房間關閉全部喺原本個 view 內處理，
  **唔會** call `changeView`、`backToTenses` 或 `showSessionStep`。剛加入嘅玩家有
  `MP.joinedAt` 12 秒 settle window：期間被動 view 改變只會 `DG.mpDetachDuringSettle()`
  （保留座位、停 poll），唔會 call `leave_drive_and_go_room` 刪走自己嗰行；
  如果真係離開，window 完結先 release。`mpPoll` 連續 3 次讀唔到自己會用同一個房碼
  `DG.mpRejoinRoom()` 自動入返，唔會再跌落 Create／Join 或 Hub。房真的冇咗就喺
  原本畫面顯示 `DG.mpShowRoomClosed()`（race 中就用 overlay），唔會導航去首頁。
  返回 Drive & Go 時 `DG.mpResumeRoom()` 會接返住個 lobby。
- **End battle（2026-11）**：class room host 可以提早結束——
  host-only 老師喺 `mpWatchRace` panel 有 **End battle** 掣；落場老師
  喺 race pause 選單亦有。`DG.mpEndClassBattle()` 會數未完成
  `correct < N` 嘅學生，confirm「…End the battle and show the trophy
  now?」，再 call RPC `end_drive_and_go_room()`（host-only；唔係 host
  就 `NOT_HOST`）將房設 finished／current standings winner／
  `result_reason='time'`，立即 `showMultiplayerResults()` + kart trophy。
  Paws top3 trigger 照樣會派。SQL：`supabase/drive_and_go_end_battle.sql`
  （可重跑）；未跑會提示。
- **⏱ Class time limit（2026-11）**：Class room 嘅 Course step 有
  **Time limit**（`#dg-time-limit`，`No limit／5／10／15／20／30 minutes`），
  存 `DG.readSettings().timeLimit`（`DG.normalizeTimeLimit`）。Start 之後
  host call `set_drive_and_go_deadline()` 寫 `drive_and_go_rooms.ends_at`；
  時間到 `DG.mpCheckDeadline()`（`mpPoll`／`mpSyncRace` 每次都會叫）
  自動 `DG.mpEndClassBattle(true)` → 房轉 finished → 結果畫面 → trophy。
  Host-only live board、projector 板同賽車多人進度板會顯示
  `⏱ 12:30 left`。掣一律叫 **⏹ Finish now**（`DG.mpEndClassBattle(force)`；
  `force` 略過 confirm，時間到時用）。SQL：`supabase/class_time_limit.sql`
  （同 Word Battle 共用，可重跑）。
- **Kart class trophy（2026-11）**：Drive & Go! class room（max_players > 5）
  完賽後 `showMultiplayerResults()` 會彈 `#dg-trophy-overlay`（重用
  `battle-trophy-*` CSS）：CHAMPION 最頂、下面 1ST／2ND RUNNER UP；
  彈出次序 2ND → 1ST → CHAMPION（1.6s）；每位用
  `drive_and_go_players` 嘅 cat／glasses／hat／outfit（同 `car`，冇就
  Stock）畫 `DG.drawKart()`，顯示 composite pts＋correct/N＋
  **+20／+13／+8 🐾**；播
  `music/trophyMusic.mp3`；`DG.closeKartTrophy()` 關閉。用
  `room.id + finished_at` key 防止 poll 重開。老師 host-only 同學生
  結果畫面都會彈。
  Paws 由 `supabase/drive_and_go_class_paws.sql`（可重跑）嘅 trigger
  `paw_trg_dg_class_battle` 寫入 `paw_ledger`，reason
  `dg_class_battle`，ref `dg_class_battle:<room>:<user>`，只限
  `max_players > 5`，1st 20／2nd 13／3rd 8；唔計每日 practice cap。
- **Host-only 老師結果（2026-11）**：老師揀「唔落場」時冇
  `#drive-and-go-view`／`raceEls.overlay`，所以 `showMultiplayerResults()`
  以前會靜靜咁咩都唔出。而家會 fallback 將最終排名寫入
  `grammar-detail-content`（`dg-menu-panel`），有一粒「Back to class」；
  學生照舊用 race overlay。
- **完賽一定有結果畫面，唔會自動彈走（2026-11）**：solo／multi 都係一到 N 題正確
  （N = 自己揀或房主揀嘅 10／20／25／30／35／40／50，**唔可以**寫死 20）就即刻出結果，
  唔會 call `changeView`／`backToTenses`／`showSessionStep`／`showMultiplayerMenu`，
  亦唔會自己離開房間。共通數字格係 `DG.resultGridHTML()`：composite、race score、
  time bonus、時間、正確率、`correct / N`（solo 另加 wrong／max combo）。
  - Solo：`DG.finishPlayer()` 直接 `DG.showSoloResults()`（唔再等 0.85 秒後嘅
    `DG.endRun()`，`endRun` 只留返做「End run」）。掣：Race again／Back to Tenses。
  - Multi：早完成嘅玩家睇 `DG.showMpOwnResults()`（`S.ownResultShown`），賽道同
    room poll **繼續行**，面板入面 `#dg-results-progress` 會跟 `DG.updateMpProgress()`
    顯示仲未完賽嘅人。全房完賽時 `DG.showMultiplayerResults()`（`S.resultShown`）
    用最終排名取代自己嗰面板，並保留「Your run」數字格。結果畫面只可以撳
    `DG.mpDetachRace()` 離開：**唔會** call `leave_drive_and_go_room`，所以自己嗰行
    finished 紀錄仍然留喺房間。room／自己嗰行連續 3 次讀唔到就 `DG.mpShowRoomClosed()`；
    已完成嘅玩家會保留自己成績＋「room no longer available」提示。
  - 結果畫面出現後 `raceFrame` 唔再 `requestAnimationFrame`（phase = finished），
    `DG.togglePause()`／`DG.useItem()` 對已完成玩家無效，唔會蓋走結果。
- **多人進度板**：race view 左上角 `#dg-mp-progress`（HUD 下面、`pointer-events:none`、
  z-index 低過 HUD）。只喺 `mode === 'multi'` 出現，列出**未完成**嘅玩家：名、
  `correct / N`、進度條（`correct / N`）同已同步嘅賽道距離（次要提示）。
  `DG.mpProgressBoard()`（純函數）按 correct 由高到低排，同分比距離；自己嗰行 `.me`
  ＋「(you)」。`DG.updateMpProgress()` 喺 `mpSyncRace` 每 700ms 更新，開賽先用 lobby
  名單畫一次；`DG.hideMpProgress()` 喺 solo／離開賽道時收埋。贏嘅條件仍然係 N 題正確。
- SQL：已有舊 rooms 嘅老師要自己喺 Supabase SQL editor 貼
  `supabase/drive_and_go_scenes_and_boards.sql`（喺 `drive_and_go_question_count.sql` 之後，可重跑）；
  全新安裝貼更新咗嘅 `supabase/drive_and_go.sql` 就一次過有齊 scene＋兩塊榜。
  `drive_and_go_question_count.sql` 保持可用，唔好刪。**唔好**用 plugin／agent 跑 SQL。

---

### 9.9a Drive & Go! 山路／彎道＋老師 30 學生房（2026-11 加）

- **賽道曲線／山坡**：`DG.trackCurve()`／`DG.trackLateral()` 加大振幅同頻率
  （0.68／0.28／0.11，0.0019／0.0044／0.0102），`DG.trackHill()` 改成
  `36 sin(0.0016z) + 18 sin(0.0038z) + 6 sin(0.0085z)`，令上山／落山同彎道更密。
  `DG.trackHorizonY()` 嘅 pitch multiplier 由 `900` 改做 `14`，2D 地平線唔再
  長期飽和，會跟山坡平滑升降。
- **3D 賽道**：`DG.threeRoadX()` scale `0.6`、`DG.threeRoadY()` scale `0.62`。
  新增 **terrain ribbon**（`DG.three.terrain`，跟 `threeRoadY(rel)` 起伏的
  1500×2200 地面）＋遠低處 fallback floor；`DG.updateThreeScenery()` 將景物
  y 跟 terrain（`THREE_GROUND_Y + threeRoadY(rel)`），所以山坡唔會穿過平地。
  terrain 用 `MeshBasicMaterial`（唔用 Lambert，否則 1.7 光源會令遠景地面
  clamp 成白色橫帶）；每個場景有 `fog` 色（desert `#f2d89a`、stadium
  `#fbe0da`、jungle `#b8d88e`）對齊天空地平線，遠景唔會再有白色光帶。
- **3D 相機（保持自己架車做中心）**：`DG.updateThreeCamera()` 唔再原地 yaw／pitch。
  相機放喺「玩家 → 前方 260 units 路面」嗰條線上（距離 **14**、高 4.8），
  望住 `threeRoadX(260) * 0.75 + px * 0.25`（`px`＝玩家 lane 位置）。
  因為相機、玩家、look target 三點一線，**自己架車永遠喺畫面正中間**
  （實測 392/784），y 亦固定（691/907），轉彎／上山／落山都唔會消失。
  14（原本 16.5）令架車大啲、車後空白由 169px 減到約 **110px**，
  仍然留返約 110px 俾底部控制掣，唔會遮住架車。手機短橫向
  （`DG.view.h < 560 && w > h`）會用返 **16.5**，令車輪離底部控制掣約
  19px（實測 844×390：kart bottom 317、controls top 336）。
  彎道同山坡照樣見到，因為係條路（唔係相機）喺畫面內升跌同擺動。
  閘門 420 units 喺 dist 900 時仍然喺 351–531／784 之內。
- **2D fallback 都跟車**：`DG.projectRel()` 加 `camShift`（
  `(player.laneX - 1) * nearHalf * 0.64`），成個 2D 世界左右移，玩家 lane 永遠
  喺畫面底部正中間；轉線時係條路移，唔係架車飄走。2D 山坡 elevation 由
  `0.0022` 加到 `0.0028`。
- **多人規模**：3D 只畫最近 **6** 部對手 kart（`visibleRival`），2D canvas 只畫
  最近 **10** 部；賽道進度板最多顯示 **8** 行，自己一定顯示，其餘顯示
  `… +N more racing`。scenery 仍 cap 40。實測 3D ~126 draw calls（1 個對手）、
  30 個對手時 6 部對手約 200 calls、~9k tris。
- **起步直路（2026-11 修正）**：`DG.trackSettle(z)` 用世界距離 `z`（距起步線）
  計 ease：前 **200 units** 完全直／平，到 **1100 units** 才 full 曲／坡。
  `DG.threeRoadX()`／`threeRoadY()`、2D `DG.projectRel()`、`DG.trackHorizonY()`
  同 3D camera pitch 都會乘 `trackSettle`，所以一開波畫面正中、水平；
  之後先出現轉彎／上山／落山。第一個閘（320 units）仍然係直路。
- **老師 3C 選擇：落唔落場**：Class room 嘅 Course step 有
  `#dg-teacher-plays` checkbox（**2026-11 起預設 unchecked**＝老師唔落場）。
  - unchecked（預設）：**30 seats**（30 學生），老師唔會插入
    `drive_and_go_players`。房主照樣按 Start；`DG.mpStart()` 後老師留喺
    `grammar-detail-view`，`DG.mpWatchRace()` 顯示 live 名次（correct/N、距離），
    lobby poll 繼續行，完場自動轉結果畫面。
  - checked：**31 seats**（老師＋30 學生），RPC 傳 `p_teacher_plays = true`。
  - `DG.mpRoomUpdatePlan()` 而家會把 `room.host_id === me` 當成員，所以
    host-only 老師唔會被當成 missing 而 rejoin／closed。
  - `DG.mpCreate()` 讀 checkbox 並傳 `p_teacher_plays`。
- **📺 Projector／live-stream 排行榜（2026-11）**：class room 老師可以將
  `DG.mpOpenProjector()` 嘅大螢幕排行榜投放出來（課室投影機／Zoom 分享）。
  - 入口：host-only 嘅 `DG.mpWatchRace()` 面板（**📺 Projector board** 掣）
    同 class lobby 左下（host 先見到）。`DG.mpCloseProjector()`／✕／Esc 關閉。
  - 內容：`#dg-projector`（z-index 10070，低過 trophy 10080）——房號、
    topic · challenge · 題數 · 場地、每位學生嘅貓樣（`DG.drawCatAvatar()`
    預先做成 data URL 快取，`MP.projCatCache`）、名、`correct/N`、進度條、
    完成者 🏁；排名同 live board 一樣（correct desc → 完成先 → composite → 距離）。
  - 更新：唔使新 SQL／realtime。`DG.mpPoll()` 同 `DG.mpSyncRace()` 每次有新
    `MP.players` 就 call `DG.mpRenderProjector()`，用 signature 避免無變化都重畫。
    老師落場賽車時投影板一樣會更新（`mpSyncRace` 700ms）。
  - 完場（poll plan `results`／`results-lobby`）會自動 `DG.mpCloseProjector()`，
    頒獎禮／結果畫面唔會被蓋住；`DG.onLeaveView()` 同 `DG.mpLeave()` 都會關閉。
  - 示範：`/drive-and-go-demo.html` 嘅 **📺 Projector board**（30 個 mock 學生）。
- **Class music（2026-11）**：老師 host-only 開 class race（唔落場）時，
  按 Start 會喺同一個手勢內 `DG.startMusic()` 播 `/music/battlemusic.mp3`
  （loop，volume 0.35）；live class board 同 📺 projector 開住都會繼續播。
  Watch panel 有 **🔊 Music** 掣（`DG.toggleClassMusic()`，記住
  `learniTY_dg_music`）。Room 完場／`DG.showMultiplayerResults()`／
  `DG.mpLeave()`／離開 view 會 `DG.stopMusic()`，之後才播頒獎禮音樂。
  學生自己嘅 race music 行為不變（Start race 時播）。
- **老師 30 學生房（`supabase/drive_and_go_class_room.sql`，可重跑）**：
  - `drive_and_go_rooms.max_players` 新欄，default **5**（舊房保持 5）。
  - `create_drive_and_go_class_room()` 只限 `is_drive_and_go_teacher()`
    （老師 email），同 `create_drive_and_go_room()` 同樣參數，另加
    `p_teacher_plays boolean default true`；`max_players` 係 **31**（老師落場）
    或 **30**（host-only）。舊 8-arg overload 會先 `drop function if exists`，
    避免 PostgREST 見到兩個 overload。
  - `join_drive_and_go_room()` 同 `start_drive_and_go_room()` 改用
    `coalesce(v_room.max_players, 5)` 做上限，所以 5 人房同 30／31 人房並存。
  - 前端 Multiplayer → Create 多一個 **Class room (30 students)** 掣（只老師見到）；
    `DG.mpClassRoom` 記住選擇，`DG.mpCreate()` 揀
    `create_drive_and_go_class_room`。Lobby 顯示 `Players n/31` 或 `n/30`，
    房主 Start 上限跟 `room.max_players`。加入者照用 4 位房碼，
    Topic／Challenge／題數／場地跟房主。
  - 未跑 SQL：Class room 會顯示 `DG.mpShowSqlHint('class')`，提示貼
    `supabase/drive_and_go_class_room.sql`；普通 5 人房、Solo 照用。
  - 呢份 SQL 喺 `drive_and_go.sql` 之後跑；fresh install 都要跑埋呢份，
    除非老師只想 5 人房。

---

### 9.9b Drive & Go! 班際 late join＋Class 排行榜（2026-11 加）

- **Late join（只限 class room）**：`join_drive_and_go_room()` 而家喺 room
  `status = 'playing'` 兼 `max_players > 5` 時，容許未入過房嘅學生加入；
  正常 5 人房仍然 `ROOM_ALREADY_STARTED`。late joiner 由第 1 題開始，
  用同一個 `room.seed`／題庫／題數；房要所有玩家（包括 late joiner）完成
  先完。Join step 寫明「Class rooms allow late join while the race is playing」；
  host-only live board 同 class lobby 都有「Late students can still join…」提示。
- **Class 排行榜**：新 view `drive_and_go_class_leaderboard`，只計
  `drive_and_go_multi_scores.player_count >= 10`（30 人房會寫 30/31），
  每人每個 topic 一行，排序同 Multi 榜一樣。
  Hub Leaderboard → **Drive & Go! Multi** 有
  **All multiplayer／Class rooms (10+)** 兩個 filter（`lbDgClassOnly`，
  記住喺 localStorage），class filter 讀 class view；admin 都可以用。
- **SQL**：已跑過 `drive_and_go_class_room.sql` 嘅老師，貼短檔
  `supabase/drive_and_go_class_updates.sql`（可重跑）；全新安裝貼更新咗嘅
  `drive_and_go_class_room.sql` 就一次過有齊 late join 同 class view。
  未跑 class view 時，Multi 榜 Class filter 會提示跑
  `drive_and_go_class_updates.sql`。
- **改動提示**：`player_count` 係結果畫面寫入；class 榜用 10+ 門檻，
  如果將來想用房嘅 `max_players` 判斷，要留意 leaderboard view 嘅 RLS。
- **快取**：`CACHE_NAME` v12。

---

### 9.9c Drive & Go! 完賽排行榜（2026-11 加）

- 玩完 Drive & Go! 嘅結果畫面（Solo、Multi 早完賽、Multi 最終排名）而家
  同 Word Jump 一樣有 **🏆 Top 7**，唔使返 Hub 才睇到。
- **公平性**：只比較**完全相同 setup** 嘅 run：
  `topic`（tenses／agreement）＋ `bank_mode`（AV／PV／Mixed／Gap-fill／
  Choose）＋ `question_count`（10／20／25／30／35／40／50）。因為 50 題嘅
  time bonus 天生大過 20 題，所以**唔會**攞 20 題同 50 題一齊排。
  Solo 同 Multi 亦分開（各自讀 `drive_and_go_solo_scores`／
  `drive_and_go_multi_scores`）。
- 每位學生只計**該 setup 嘅個人最佳**：client 拉 filtered rows（composite
  desc → elapsed asc → accuracy desc → created asc），再按 `user_id` 去重。
  標題會寫例如 `🏆 Top 7 · Tenses · AV · 25 questions`，下面細字
  「Personal best per student for this exact setup.」
- 自己喺 top 7 會 highlight `(you)`；排 8 名以外會多一行
  `Your best for this setup: #N · XXXX pts`。
- Helper（`js/grammar/drive-and-go-race.js`）：
  - `DG.resultsBoardHTML(kind, topic, bankMode, count)` 出 placeholder
  - `DG.scheduleResultsBoard(...)` 延遲 500ms（等 fire-and-forget insert）
  - `DG.loadResultsBoard(...)` 查表、去重、畫 rows
  - `kind` 係 `'single'`／`'multi'`；`questionCount` 一律經
    `DG.normalizeQuestionCount()`，唔可以寫死 20。
- **冇新 SQL／新 view**：直接用現有 public-select score tables；如果 old
  row 未有 topic／bank_mode 會被 filter 排除（正常，因為 setup 唔同）。
- Guest 顯示「Leaderboards are hidden in guest mode」；查詢失敗顯示
  「Leaderboard unavailable right now.」；未有紀錄顯示「be the first」。
- CSS：`.dg-results-board`／`.dg-board-*`；landscape 短螢幕 board
  `max-height:82px`、隱藏 meta，panel 本身可以 scroll。
- 改動提示：想改名額改 `rows.slice(0,7)` 同 title；想加「同 player_count」
  公平條件就喺 query 加 `.eq('player_count', ...)`（class房同普通房分開）。

---

### 9.9d Drive & Go! Articles 第三個 topic（2026-11 加）

- **題庫**：`js/grammar/articles-data.js` 的 `window.DG_ARTICLES`，200 題，每題
  `{id, q, a}`，`a` 只會係 `a`／`an`／`the`／`X`（`X` = 唔需要 article）。題目來源係
  `articles_grammar_practice_200_questions.md`；`q` 入面保留 `___` 空格，`a` 保留原本
  大細楷（句首會係 `The`／`A`／`An`）。呢個檔係 generated file，唔好手改題目次序。
- **Topic／Challenge**：`DG.TOPICS` 加 `articles`，`TOPIC_LABEL.articles = 'Articles'`，
  `MODES_FOR_TOPIC.articles = ['mixed']`。Topic step 有三張卡，Articles 卡寫
  「a / an / the / X — four answer gates」；Challenge step 只有一張
  `Articles` 卡。`normalizeBankMode('articles', anything)` 一律回 `mixed`；
  `bankKey` 係 `articles:mixed`。
- **四閘**：`DG.articleGates(question, rng)` 出四塊閘，`['a','an','the','X']` 洗牌後
  按 lane 0–3 排。`gateIsCorrect()` 只比對 `g.correct`，所以任何一塊都可以係正確；
  `DG.displayPrompt()` 對 Articles 原句不變（唔會剝 `___`）。答對時 Nitro／combo／道具
  同其他 topic 一樣；答錯都係 1.5 秒 spin-out、扣分、combo 斷。
- **四條 lane／四粒掣**：`DG.laneCountFor('articles') === 4`；`index.html` 的
  `#dg-controls` 有第四粒 `<button id="dg-lane-3">`（預設 `display:none`）。
  `DG.syncLaneControls()` 在開賽時按 `S.laneCount` 顯示四粒掣、把 grid 改成
  `repeat(4, 1fr)`、把 label 改成 `LEFT`／`MID-L`／`MID-R`／`RIGHT`；三 lane 時
  收返埋第四粒並還原 `LEFT`／`CENTER`／`RIGHT`。HUD chips 亦會由 `DG.laneLabels()`
  出四個 label。
- **投影**：2D `DG.projectRel()` 用 `laneUnit = 0.64 * 2 / (laneCount - 1)`，
  四 lane 的外側 lane 仍然對齊原本三 lane 的最左／最右，內側兩條 lane 平均分佈；
  camShift 亦用同一比例，所以自己架車永遠喺畫面中間。3D `DG.threeLaneX()` 用
  `THREE_LANE * 2 / (laneCount - 1)`，四 lane 閘闊 `4.2`（三 lane 保持 `7.0`）。
  2D `DG.drawGate()` 四 lane 閘闊 `roadHalf * 0.4`（三 lane `0.58`），避免四塊閘疊住。
- **多人**：`mpCreate()` 對 `articles` 房傳 `p_topic: 'articles'`、
  `p_question_mode: 'mixed'`；加入者跟房主的 topic／mode／題數／場。
  `cloudRunRow()` 對 Articles 會寫 `topic: 'articles'`、`bank_mode: 'mixed'`。
  結果畫面的 Top 7 會用 `Articles · a/an/the/X · N questions` 做 filter，
  所以只會同相同 setup 比較。
- **SQL（老師自己跑）**：`supabase/drive_and_go_articles_topic.sql`，喺
  `drive_and_go.sql`（同 `drive_and_go_agreement_topic.sql`、`drive_and_go_class_room.sql`
  如適用）之後貼，**可重跑**。內容：
  - 用 `pg_constraint` 找出並 drop 所有 `topic` check（唔假設舊 constraint 名），
    再重建 `drive_and_go_rooms`／`drive_and_go_solo_scores`／`drive_and_go_multi_scores`
    的 topic check 為 `('tenses','agreement','articles')`。
  - 重建 `create_drive_and_go_room()`（8 args）同
    `create_drive_and_go_class_room()`（9 args，含 `p_teacher_plays`），
    `v_topic` 接受 `articles`，Articles 的 `v_mode` 一律係 `mixed`。
  - 最後 `notify pgrst, 'reload schema'`。
  - **唔好**用 plugin／CLI／agent 跑 SQL，只可以老師喺 live project
    `mggnwzirjmibreimrwiq` 的 SQL editor 貼。未跑之前：Articles Solo（本機題庫＋四閘賽道＋
    本機結果）照玩，只係 Articles 雲端分同 Articles 多人房未寫得入；失敗會 toast 指去
    呢份 SQL。
- **實測（localhost，guest）**：Grammar 第一格係紫色 Drive & Go!；Tenses 卡直接出 9 格
  （`grammar-tense-list-view`，冇 `grammar-revision-view`）；200 題的 `articleGates()`
  每題都係四閘、只有一個正確、label 對應題庫答案；Articles Solo 開賽 `S.laneCount = 4`、
  HUD 四塊 chip、四粒掣（`LEFT`／`MID-L`／`MID-R`／`RIGHT`）、2D／3D 畫面見到四條 lane；
  答對 +Nitro／combo，答錯扣分／入 wrong list；完成 10 題出結果畫面，顯示
  `Articles · a/an/the/X · 10 questions`、composite／time bonus／accuracy／wrong review，
  guest 顯示 leaderboard 隱藏。未用真實學校帳戶測試 Articles 雲端寫入（要等 SQL 跑完）。

### 9.9e Drive & Go! Indefinite Pronouns 第四個 topic（2026-11 加）

- **題庫**：`js/grammar/indefinite-pronouns-data.js` 的 `window.DG_INDEFINITE_PRONOUNS`，
  300 題，每題 `{id, q, a}`，答案係 `everyone`／`anyone`／`no one`／`someone`／`none`／
  `none of`／`something`／`nothing`／`anything`／`everything`。題目來源係
  `indefinite_pronouns_practice_300_questions.md`；原檔的 `\__\_`（escaped underscores）
  已轉成 `___`，`a` 保留原本大細楷。呢個檔係 generated file，唔好手改題目次序。
- **Topic／Challenge**：`DG.TOPICS` 加 `indefinite_pronouns`，
  `TOPIC_LABEL.indefinite_pronouns = 'Indefinite Pronouns'`，
  `MODES_FOR_TOPIC.indefinite_pronouns = ['mixed']`。Topic step 有四張卡（Articles 下面
  多一張「🙋 Indefinite Pronouns」），Challenge step 只有一張 Indefinite Pronouns 卡；
  `normalizeBankMode('indefinite_pronouns', anything)` 一律回 `mixed`。
- **四閘／四條 lane**：`DG.laneCountFor('indefinite_pronouns') === 4`，所以同 Articles
  一樣用四條 lane、四粒掣（`LEFT`／`MID-L`／`MID-R`／`RIGHT`）同四塊 HUD chips。
  `DG.indefiniteGates()` 會用相關對比組出四塊閘：
  - 人物：everyone／anyone／no one／someone
  - 事物：everything／anything／nothing／something
  - 否定：none／none of／no one／nothing

  四塊 label 一律細楷（避免句首大楷洩露答案），洗牌後按 lane 0–3 排。
- **Solo／Multiplayer**：`cloudRunRow()` 對 Indefinite Pronouns 會寫
  `topic: 'indefinite_pronouns'`、`bank_mode: 'mixed'`；`mpCreate()` 會傳
  `p_topic: 'indefinite_pronouns'`。結果畫面的 Top 7 filter 用
  `Indefinite Pronouns · 4 options · N questions`，所以只會同相同 setup 比較。
- **SQL（老師自己跑）**：`supabase/drive_and_go_indefinite_pronouns_topic.sql`，喺
  `drive_and_go.sql`、`drive_and_go_agreement_topic.sql`、`drive_and_go_class_room.sql`
  （及 `drive_and_go_articles_topic.sql` 如已安裝）之後貼，**可重跑**。內容：
  - 用 `pg_constraint` 找出並 drop 所有 `topic` check，再重建為
    `('tenses','agreement','articles','indefinite_pronouns')`，所以同時保留 Articles。
  - 重建 `create_drive_and_go_room()`（8 args）同
    `create_drive_and_go_class_room()`（9 args，含 `p_teacher_plays`），
    `v_topic` 接受 `indefinite_pronouns`，Articles／Indefinite Pronouns 的 `v_mode`
    一律係 `mixed`。
  - 最後 `notify pgrst, 'reload schema'`。
  - **唔好**用 plugin／CLI／agent 跑 SQL，只可以老師喺 live project
    `mggnwzirjmibreimrwiq` 的 SQL editor 貼。未跑之前：Indefinite Pronouns Solo 照玩，
    只係雲端分同多人房未寫得入；失敗會 toast 指去呢份 SQL。
- **實測（localhost，guest）**：300 題全部出四閘、只有一個正確、label 對應題庫答案；
  `DG.loadBank('indefinite_pronouns','mixed')` 回 300 題；Solo 開賽 `S.laneCount = 4`、
  HUD 四塊 chip（例如 `nothing`／`none of`／`none`／`no one`）、四粒掣；完成 10 題結果
  顯示 `Indefinite Pronouns · 4 options · 10 questions`、composite／time bonus／accuracy；
  Topic step 顯示四張卡，Indefinite Pronouns 卡冇顯示「300 questions」。未用真實學校
  帳戶測試雲端寫入／多人房（要等 SQL 跑完）。

### 9.10 Word Battle 班際：自訂貓＋頒獎台（2026-11 加）

- **SQL**：`supabase/battle_cat.sql`（可重跑）為 `battle_players` 加
  `cat`／`glasses`／`hat`／`outfit`，default 係 `Ginger`／`None`／`None`／`None`。
  學生用現有 `battle players update own` RLS 更新自己嗰行，唔需要新 RPC。
  未跑 SQL 都玩到：貓 look 只留喺本機／用 default，更新時只會 `console.warn`。
- **自訂貓（只限班際）**：學生用 4 位房碼入咗 **班際 waiting room** 之後，
  `battle-waiting` 會顯示 `#battle-cat-customizer`（Cat／Glasses／Hat／Outfit）
  ＋`#battle-cat-preview` canvas；1v1 waiting room 唔會顯示。選擇會寫入
  `learniTY_dg_settings`（同 Drive & Go 共用），`battleSetLook()` 會即時更新
  preview 並寫入自己嗰個 `battle_players` row。入房時亦會先
  `battleSaveLookToRoom()` 儲存當時嘅 look，所以趕住開賽都至少用到設定值。
  班際房如果已經開始（join mid-game），waiting room 唔會出現，學生要用
  Drive & Go 之前設定好嘅貓。
- **頒獎台**：班際房 `status === 'finished'`（`finished_at` 有值）時，
  學生 result 同老師 class board 都會出 `battlePodiumHTML()`：
  - 1–3 名喺台上（2／1／3 排列，台階高度唔同）
  - 4／5 名喺台旁嘅 `battle-podium-extra` row
  - 每個人都用自己嘅 `battle_players` 貓 look，`DG.drawKart()` 畫落 canvas
  - 多過 5 人只顯示 Top 5，下面註明 `Top 5 shown of N players`
  - 未 finished 時照舊顯示「Waiting for the teacher…」＋文字排名，唔會出 podium
- **手機**：≤480px 台階 78px、≤360px 60px＋gap 4px，320px 都唔會橫向爆版。
- **🏆 冠軍頒獎禮（2026-11 加）**：班際房一變成 `finished`，
  老師 class board 同學生 result 都會彈全螢幕 `#battle-trophy-overlay`
  （`battleMaybeTrophy()` 用 `room.id + finished_at` 做 key，所以 poll
  再 render 唔會重開；rematch 有新 `finished_at` 才會再彈）。
  - **版面次序**：CHAMPION 喺**最頂**，下面 1ST RUNNER UP、2ND RUNNER UP。
    **彈出次序**仍然係 2ND RUNNER UP → 1ST RUNNER UP → CHAMPION（每 1.6 秒
    一個），所以 champion 最後先喺頂部出現；每次彈出會自動 scroll 到該卡，
    champion 出現時 `card.scrollTop = 0` 保證見到頂部。`battleTrophyPop`
    由 0.55 scale 彈到 1.06 再回 1。
  - 每個名次都係大大張卡：🥉／🥈／🥇、英文 label、用自己貓 look 嘅
    `DG.drawCatAvatar()`、名、分數；CHAMPION 字同獎牌最大、金色底＋光暈。
  - `music/trophyMusic.mp3`（545K，**唔入** `sw.js` CORE_ASSETS，
    由 network-first SW 自己 cache）用 `new Audio('/music/trophyMusic.mp3')`
    播一次，volume 0.45；關卡／離開時 `battleCloseTrophy()` 會 pause。
    Browser 阻擋 autoplay 就靜靜咁冇聲（畫面照彈），冇另加音樂掣。
  - 全部人彈完才顯示 **Continue**；右上角 ✕ 同 Continue 都 call
    `battleCloseTrophy()`。只顯示 Top 3；少過 3 人時缺嘅名次唔會出。
  - 3D 用 `DG.drawCatAvatar()`；CSS 喺 `index.html` 的
    `/* Class battle trophy ceremony */`（z-index 10080，landscape
    `max-height:480px` 有 compact 版）。
  - Demo：`/class-battle-demo.html`（iframe 載入真 app，用 mock Top 3
    播同一段頒獎禮）。Demo 預設係 **iPad 打橫 1024×768**，頂部有
    Phone／iPad ↕／iPad ↔ 切換，iframe 會按瀏覽器可用空間等比縮放；
    ▶ Replay 可以重播。
  - Demo：`/drive-and-go-demo.html`（iframe 載入真 Drive & Go!，用
    30 個 mock 學生示範 **Class race lobby 30/30** 同老師
    **Live class board** 30 行；有 Lobby／Live board／Replay 切換，
    手機 320／390／iPad 768 實測 `overflowX = 0`）。
  - **手機／iPad 實測**（demo iframe resize）：320×568、375×667、390×844、
    430×932、768×1024、834×1194、1024×768、1180×820、1194×834、844×390
    全部 `overflowX = 0`、card `scrollWidth = clientWidth`；✕ 掣 44×44；
    Continue 48px（landscape 44px）。
  - **iPad 打橫（2026-11）**：新增 CSS
    `@media (orientation: landscape) and (min-width: 700px) and
    (min-height: 561px) and (max-height: 900px)`，將 trophy card 擴到
    `min(760px, 100%)`、縮細 medal／cat／字距，實測 1024×768、1180×820、
    1194×834 三張卡（champion／1st／2nd runner-up）**一次過見晒、唔使
    scroll**，card `scrollHeight 727 ≤ clientHeight`。iPad 直向
    （768×1024、834×1194）本身都一次過見晒。窄手機同 844×390 仍然要
    scroll，但每次彈出會自動 scroll，champion 出現後 `scrollTop = 0`
    一定見到頂。
  - **老師同學生都會見到**：`battleMaybeTrophy()` 同時喺
    `battleRenderClassHost()`（老師 class board）同 `battleRenderResult()`
    （每個學生 result）call，所以班際房一 `finished`，老師部機同**每個
    學生嘅手機**都會各自彈同一個頒獎禮（各自用 `room.id + finished_at`
    做 key，poll 再 render 唔會重開）。Look 同 Paws 都係讀
    `battle_players`／固定 +15/+10/+5，所以三邊顯示一致。訪客冇班際房，
    唔會見到。
  - **Paws 數量**：Top 3 會顯示 `+15 🐾`（冠軍）／`+10 🐾`（亞軍）／
    `+5 🐾`（季軍）。`battleClassPaws(place)` 回 0-based 名次嘅 bonus；
    頒獎禮卡、prize stand、學生 result（`Your score … · +N 🐾`）同老師
    class board 名單都有。呢個係 `paw_trg_class_battle()` 寫入
    `paw_ledger` 嘅同一個數（class battle 唔會另有每題 +1 Paws）。
  - **Top 3 用每個學生自己嘅 look**：頒獎禮同 prize stand 都用
    `battlePlayerLook(p)`（`battle_players.cat/glasses/hat/outfit`），
    再交俾 `DG.drawCatAvatar()`／`DG.drawKart()` 畫，所以帽、眼鏡、
    耳機、衫都會跟該學生嘅選擇。入 class 房時
    `battleSeedLookFromProfile()` 會先由 Me profile（`storeMyLook()`）
    套落 `DG.readSettings()`，再 `battleSaveLookToRoom()` 寫入
    `battle_players`；學生喺 waiting room 再改 chips 會即時更新該行。
    所以就算學生冇喺班際 customizer 逐項揀，Top 3 都會顯示佢喺 Me
    設定嘅 look。老師 host 唔係玩家，更新 0 行，冇影響。
- **改動提示**：加新貓選項要同時改 `DG.CATS`／`DG.GLASSES`／`DG.HATS`／
  `DG.OUTFITS`，Word Battle 會自動跟。頒獎台只顯示 Top 5；要顯示更多就改
  `battlePodiumHTML()` 個 `slice(0,5)` 同 CSS。想改頒獎禮節奏改
  `battleShowTrophy()` 的 `650 + reveal * 1600`；想換音樂換
  `/music/trophyMusic.mp3`（記得唔好加入 CORE_ASSETS）。

---

### 9.11 Drive & Go! 背景音樂＋three.js 3D 畫面（2026-11 加）

- **音樂**：`music/battlemusic.mp3`（3.6MB）用 `new Audio('/music/battlemusic.mp3')`，
  loop、volume 0.35。`DG.startMusic()` 喺 `startSingle()`／`mpBeginRace()` 嘅
  用戶手勢內先叫一次，`DG.startRace()` 再確保播放；`stopRace()`、
  `finishPlayer()`、`freezeRaceLoop()`、`showLoadError()` 會停。
  HUD 有 `#dg-music-btn`（🔊／🔇），記住 `localStorage['learniTY_dg_music']`。
  音樂**唔入** `sw.js` CORE_ASSETS（3.6MB 太大），第一次播時由 network-first
  SW 自己 cache；未 cache 時斷網會冇音樂，2D/3D 遊戲照玩。
- **three.js**：`index.html` 喺 `drive-and-go.js` 同 `drive-and-go-race.js`
  之間載入 `https://cdn.jsdelivr.net/npm/three@0.128.0/build/three.min.js`
  （jsDelivr 已在 SW CDN allowlist）。`DG.initThree()` 喺 `startRace()` 建
  `#dg-three-canvas`（z-index 0，喺 `#dg-canvas` 後面）；`#dg-canvas` 喺 3D
  模式只畫 countdown／lightning／speed lines overlay。
- **場景**：`DG.threeRoadX/Y` 用現有 `trackLateral`／`trackCurve`／`trackHill`
  砌 curved road ribbon；road texture 有 edge lines、dashed lanes；3D karts
  用 `DG.catPalette` + hat/glasses/outfit；gates 用 canvas text banner；
  scenery 用簡單 box/cone/cylinder；bananas 用黃色球；camera 跟 player lane
  同前方彎位。`DG.drawThree()` 每幀 update 再 render。
- **道具 3D 效果**：`DG.useItem()` 會叫 `DG.spawnThreeProjectile()`：
  - 🔴 Red shell：紅色 shell mesh 由玩家飛向前面目標（lane 會 interpolate），
    到目標時 `spawnThreeBurst()` 紅色 ring。
  - 🍌 Banana：黃色香蕉向後上方拋出，消失時黃色 ring；真正嘅 banana
    障礙照舊加入 `S.bananas`。
  - 🍄 Mushroom／⭐ Star：玩家位置綠色／黃色 ring burst。
  - ⚡ Lightning：每個可見 rival 位置黃色 ring burst。
  - 本地一定見到；多人時另外經 `dg-projectiles` Broadcast 傳給對手
    （見下面投射物同步）。實際 spin/slow 仍然經 `remoteEffect`。
  - 2D fallback 完全唔受影響（`spawnThreeProjectile`／`spawnThreeBurst`
    見 `DG.three` 為 null 就 return）。
- **延遲命中（2026-11）**：Red shell／banana 唔再即時 spin。`DG.useItem()` 用
  `DG.scheduleHit(target, kind, ms, toast, delaySec)` 放入 `S.pendingHits`；
  `DG.updateRace()` 每幀 `DG.updatePendingHits()`，到 `S.clock >= at` 才套
  `spinUntil`＋`remoteEffect`，所以投射物視覺飛到目標才轉。Mushroom／star／
  lightning 仍然即時（佢哋冇投射物）。`stopRace`／restart 會由 `startRace`
  重設 `S.pendingHits=[]`。
- **投射物同步（2026-11）**：多人時 `DG.mpStartProjectileChannel()` 喺
  `mpStartRacePoll()` 開 Supabase Realtime public channel
  `dg-projectiles:<roomId>`（self:false）。`DG.mpSendProjectile()` 傳
  `kind／fromDist／toDist／fromLane／toLane／duration／arc`；
  `DG.mpReceiveProjectile()` 喺對手 client 用自己 `player.dist` 轉做
  `rel` 再 `spawnThreeProjectile()`。純視覺，冇 SQL、冇新 RPC；實際
  spin/slow 仍然經 `apply_drive_and_go_effect`。Channel 喺
  `mpStopRacePoll()` 清走；Realtime 失敗只係冇遠端投射物，遊戲照玩。
- **多人唔可以直穿對手（2026-11）**：`DG.applyMultiCollision()` 只喺
  `S.mode === 'multi'` 生效。玩家同一個 lane（`|laneX 差| < 0.55`）而對手
  喺前面 9 units 內，會將 `p.dist` clamp 到 `rival.dist - 9`、`p.speed`
  降到對手速度，並每 4 秒 toast「Steer left or right to pass!」。要轉
  lane（左右）先可以過人；solo CPU 唔受影響。
- **3D 觀感（2026-11）**：karts／scenery／gates 改用 `MeshLambertMaterial`，
  scene 加 `HemisphereLight` + `DirectionalLight`，renderer 用
  `sRGBEncoding`；road texture 加 theme kerb stripes，另外有兩條 **3D kerb
  ribbons**（vertex colors）沿彎路升起；kart 加尾、死氣喉、地面陰影 blob；
  `addThreeBackdrop()` 加主題遠景（desert mesas／stadium skyline／jungle
  hills）＋雲＋太陽 sprite；palms 加多向 fronds，grandstand 分層、building
  有窗、dino 有腳／尾、car 有車輪。目的係減少「太假／flat」嘅感覺。
- **Fallback**：如果 `THREE` 未載入、WebGL 失敗、或者 `DG.THREE_ENABLED=false`，
  `DG.three` 保持 null，原有 2D renderer 照用。`DG.disposeThree()` 喺
  `stopRace()` 清 canvas／renderer；restart／exit 都安全。
- **效能**：scenery 只畫最近 `THREE_SCENERY_CAP = 40` 件（其餘隱藏／fog），
  實測 499×810、pixel ratio 1.5：desert 125 draw calls／5.5k tris、stadium
  146／5.1k、jungle 192／7.6k；no shadow maps、no antialias。手機如果太慢，可以
  再減 `THREE_SCENERY_CAP` 或將 `DG.THREE_ENABLED=false`。
- **改動提示**：郁 camera 要同時睇 `updateThreeCamera()` 嘅玩家—look 線
  （`threeRoadX(260)`、14、4.8、7.8）同 `updateThreeKarts()` 嘅 scale；
  相機一定要放喺「玩家 → look target」嗰條線上，否則轉彎時架車會偏離中心。
  想加新 scenery kind 喺 `makeThreeScenery()` 加 branch。2D 同 3D 兩邊嘅
  遊戲狀態（`DG.raceState`）係同一份，唔好喺 3D 另外改遊戲邏輯。

---

## 10. Word Jump（Doodle Jump 式爬高認字遊戲）

入口：Hub 嘅「🦘 Word Jump」卡，或者 `battle-view` 頂部嘅同一張卡 → `openWordJump(...)` → `wordjump-view`。返回會返去撳入嚟嗰一頁（Hub 或 Word Battle）。
純前端、單機、**唔需要 Supabase／SQL**，全部邏輯喺 `js/word-jump.js` 一個
`const WJ = { … }` 物件（`openWordJump` 同 `WJC` 都喺同一個檔），HTML 係 `#wordjump-view`。

### 10.1 結構
| 位置 | 內容 |
|---|---|
| `#wordjump-view` | 工具列（topic／theme／tilt／full screen／sound／restart／pause）＋ `#wj-stage`＋`#wj-canvas`＋`#wj-overlay`＋`#wj-re-btn`＋`#wj-exit-fs` |
| 語言 | **全部介面文字用英文**（按鈕、說明、排行榜、admin 卡）。只有**題目本身**（`row.zh` 中文提示、`categories` 嘅中文答案、後備字表）保留中文，因為嗰啲係學習內容，唔係 UI。 |
| `WJ.mount()` | 入 view 時 call（`changeView` 內 `requestAnimationFrame`），綁 input、resize、reset |
| `WJ.stop()` | 離開 view 時 call（`changeView` 開頭 `WJ.stop()`），停 RAF、清 overlay |
| `WJ.quit()` | 返回 `battle-view` |
| `WJ.gameOver()` | 唯一結束點，寫 `localStorage` |

Canvas 邏輯座標固定 **400×600**，實際 bitmap 按 CSS 尺寸 × DPR（上限 2）縮放。
物理用**固定 1/120 秒**步長（`WJ.frame` 內 accumulator，最多補 8 步），
所以唔同 fps 跑出嚟一樣。

### 10.2 操作
- **手機**：底部兩個圓形方向 pad（半徑 40，x=62 同 x=W−62，y=H−64）按住左右行；
  pad 以外位置**點一下 = 射鼻球**。唔再用「按畫面左右半邊」，避免同射擊衝突。
- **重力感應**：工具列「📱 Tilt」係開關（再撳一次熄）。iOS 要
  `DeviceOrientationEvent.requestPermission`。開啟時以當時角度做零點，
  `TILT_RANGE = 11°` 就滿速、`TILT_DEAD = 0.025` 死區，再過一條
  **`TILT_CURVE = 1.6` 次方曲線**（`dir = sign(t)·|t|^1.6`）同平滑。
  所以傾斜角同速度係**成比例**：2° ≈ 7%、4° ≈ 20%、6° ≈ 38%、8° ≈ 60%、
  11° = 100%。覺得太敏感就加 `TILT_RANGE`，太鈍就減；想「細傾更慢」就加大
  `TILT_CURVE`（1.0 = 完全線性）。
- **左右速度（按輸入比例）**：`MOVE_MAX 240`、`STEER_RATE 16`（加速）、
  `STEER_STOP 18`（收步）。`p.vx` 直接追 `dir × speedCap()`，加速約 **190ms**
  到 95%，放手**滑 6–13px**（開頭 ~6px、頂速 ~13px；2026-11 由 22／30 再調順，
  `STEER_STOP` 減得越細越滑）。`|dir| < 0.04` 當 0；只有 `target = 0` 而且 `|vx| < 1.5`
  才歸零（否則慢速微調永遠起唔到步）。
  **注意**：以前嘅 `MOVE_ACC` + `FRICTION × (1-|dir|)³` 模型已經刪走——
  摩擦力係常數、唔隨速度變，結果係「一過門檻就衝到頂速、門檻以下完全唔郁」，
  冇中間速，呢個就係「太快」嘅根源。
- **速度隨高度遞增**：`WJ.speedCap()` = `MOVE_MAX × (0.45 + 0.55 × min(1, maxClimb/3200))`，
  即係**每局開頭 108 px/s，爬到 3200px 就 240 px/s**（橫越 400px 由 3.7s 變 1.7s）。
  **但係 108 px/s 唔夠橫越成個畫面**：滯空 1.45s 只行到 **157px**，所以平台
  唔可以擺得太遠——見 §10.3 嘅 `reach` 限制。想慢就減 `MOVE_MAX`／
  `SPEED_RAMP_FROM`（0.45）；想開頭快返就加（改完要順便睇 `reach`）。
- **鍵盤**：← → 或 A/D 移動，Space／↑／W 射擊，P／Esc 暫停。
- 切去其他 tab（`visibilitychange`）會自動暫停。

### 10.3 平台
| 顏色 | 行為 |
|---|---|
| 綠 | 普通，安全 |
| 藍 | 左右水平移動（`amp` 26–46） |
| 灰 | 上下垂直移動（`amp` 20–40） |
| 棕 | 踩中即斷，**唔會彈**，直接跌落 |
| 黃 | 踩中 1.1 秒後爆炸消失（臨爆會閃紅） |
| 白 | 踩一次即消失 |
| 紫（字磚） | 題目平台，見 §10.6；安全、有彈力、唔會變陷阱 |

生成難度隨高度上升（`WJ.difficulty() = clamp(maxClimb/9000, 0, 1)`），
越高綠台越少、陷阱越多、平台間距亦輕微收窄。
`difficulty()` 喺爬高 9000px（大約 900 分嘅高度分）已經封頂；分數到 **4500**
之後再開挑戰：`WJ.lateHeat()` 喺 4500–7000 由 0 升到 0.5，7000–10000 再升到 1，之後密度曲線封頂。
熱度上升時綠台再少、陷阱更多、平台稍窄、普通間距稍闊（唔超過 `maxGap`）、
移動台同怪物稍快。7000 分後（`lateHeat >= 0.5`）字磚改 4 個選項，護盾亦只可以由連續答對獲得（見 §10.4／§10.6）。
**10000 分後第三段熱度**（`WJ.lateHeat3()`／`WJ.heat3At()`，`SCORE_HEAT3_AT = 10000`）
唔再收窄平台或加陷阱，只係將橫移、移動台、怪物同 UFO 速度再加快約 **12%**
（`HEAT3_SPEED_BONUS = 0.12`）。Solo 跟直播分數（高度分 + 答題獎勵）；Challenge 跟平台高度
（`floor(climb/10)`），咁大家先共享同一條路。`WJ.speedAt`／`WJ.horizBudget` 會用加快後嘅速度計橫向預算，
所以平台仍然一定跳到（`maxGap` 唔變，因為跳高同滯空冇改）。第一次過 4500 分會出 toast
「⚡ Challenge up!」，過 7000 分再出「⚡ Extra challenge! Shields now need a 5-word streak.」，
過 10000 分出「⚡ Speed up! Similar meanings and occasional twin monsters.」。4500 分以下（除咗跳躍稍快）手感不變；
開首 0–2000 都用呢個稍快嘅跳躍（滯空 1.45s）。

**三個「跳唔到」修正（2026-11，用戶連續三次反映）：**

1. **下一個台一定跳到**（`WJ.spawnPlatform` / `WJ.horizBudget`）。舊式
   `reach = speedCap() × 滯空 × 0.8 + 平台寬` 用咗**成段滯空**，但下一個台如果
   已經離腳 80–275px，玩家係落返嚟途中就穿過佢，實際橫向時間短過而家嘅 1.45s。
   再加藍台左右擺、灰台上下擺、棕台唔彈，就會喺中段留低一個畫面都跨唔到嘅空位
   （老師 iPhone 全屏、分數 ~1186 嗰張相就係咁）。而家每個新台都要同時滿足：
   - 垂直距離（連灰台向上嘅 amp）≤ 跳高 − 36px（`WJ.maxGap`，跳高 319 → **283px**）。
     正常步距 68–102、字磚上 240–275 都喺呢個範圍內，**冇改密度**。
   - 橫向用圓形距離（畫面左右穿邊係近路）：由上一個**實心台**嘅最遠落點，
     喺呢段垂直距離嘅滯空入面、由靜止加速（`STEER_RATE`）可以行到嘅距離 ×
     `WJ.REACH_FACTOR`（0.8）。藍台嘅 amp 要成段擺幅都仲喺呢個預算入面，擺唔到就變綠。
   - 棕台唔彈，所以**唔會**成為下一跳嘅起點；白／黃只彈一次，下一台同時要由
     佢同最後一塊實心台跳到。長跳（>160px，包括字磚正上方）強制係靜止綠台。
   - 字磚每塊都係起點（答錯都會由嗰塊彈起）。如果一塊台覆蓋唔到全部字磚，
     就喺每塊字磚上方各放一塊綠台，下一步先合併返一條路。
   畫面邏輯闊度固定 400，窄電話只係縮放，唔會改跳距。
2. **字磚下面一定有綠色實心台**（`WJ.safePadUnder`）：生成字磚排之前，會將
   正下方嗰塊（`topY`，距離剛好 115px）強制轉做 `green`、`amp 0`。
   之前 40% 字磚下面係棕／白／黃／移動台：棕台踩中即斷（唔彈），
   白台彈完即消失，所以「明明跳咗都上唔到字磚」。
3. **字磚排 = 一條橫跨畫面嘅長台**（`WJ.update` landing）：只要由上向下穿過
   `row.y`，就一定落喺最近嗰塊字磚（會將 `p.x` 微調入該磚）。
   之前 8px 磚隙、兩側 26px 邊位都會直接穿過跌落去。
   ⚠️ 只改 resolved = false 嘅排；答完嘅排照舊可以穿過落下面平台。

**密度**（用戶 2026-11 要求「開頭可加密」＋「綠字磚可加密」）：

- 開頭（`maxClimb < 1500`）：步距 `rand(68, 90)`、平台寬 `rand(74, 104)`。
- 之後：步距 `rand(76, 102)`、平台寬 `rand(62, 90)`（原本 `84–112`）；4500 分後平台開始收窄，7000 分後最多再收窄約 10px（最窄約 50px）。
- 綠台權重 `58 - 14d - 12h`（`h` 係 `lateHeat`，4500 分前為 0），開頭實測綠台佔 **59–66%**。
手感係「夠高、睇得清字」，再稍為加快：`GRAVITY 1217`／`JUMP_V -882` → 跳高仍然 **319px**、
每次滯空 **1.45s**。呢對係由上一版 `1030`／`−811`（滯空 1.58s）用滯空 ×0.92、
跳高不變算出嚟：`GRAVITY ÷ 0.92²`、`JUMP_V ÷ 0.92`。再早係 `1610`／`−1014`
（滯空 1.26s，老師反映彈跳太快、睇唔切生字）用滯空 ×1.25 減慢到 1.58s，
再之前係 1300／−822（跳高 256px，跳唔夠高）、2000／−1030（1.03s 太急）同
750／−645（1.72s 太飄）。想改而**保持跳高不變**：滯空乘 s，就 `GRAVITY ÷ s²`、
`JUMP_V ÷ s`。例如想再「快上快落」（滯空 ×0.9）：`GRAVITY 1502`、`JUMP_V -980`。
（跳高 `h = v² / 2g`，所以兩個一齊亂改會跳唔到／跳過龍。速度係 ÷ s，唔係 × s。）
道具上升速度 `JET_V -832`／`PROP_V -210` 同字磚加成 `WORD_BOOST -1064`（仍然
彈高 465px）都要跟同一個滯空倍數一齊調。

### 10.4 道具（平台上方圓形徽章，踩中該平台即觸發）
彈簧 ×1.9 跳力 · 竹蜻蜓慢速上升 2.6 秒 · 火箭背包 1.5 秒高速 ·
彈簧鞋 6 次 ×1.42 跳力 · 護盾 8 秒（擋一次怪物／UFO，黑洞同跌落擋唔到）。
7000 分前（`heatAt < 0.5`）護盾可以作為平台道具出現，亦可以靠連續答對 5 題獲得。
**7000 分後不再生成護盾道具**（`WJ.gadgetKindsAt` 會從 spring／propeller／jetpack／shoes 抽，唔再抽 `shield`）；
之後唯一獲得護盾嘅方法係連續答對 5 題（仍然送 8 秒）。

### 10.5 敵人
- **怪物**：紫色，平台上方左右巡邏。碰到 = game over；可射爆、踩頭踩扁（+30 分），
  彩虹模式撞到會直接消滅。10000 分後（`heat3At`）巡邏速度加快約 12%。
  另外會**偶爾**喺同一高度放兩隻怪物（`HEAT3_TWIN_CHANCE = 0.28`，唔係每層都有）。
  兩隻會左右分開，巡邏範圍之間至少留約 70px 通道，玩家可以從中間或兩側通過。
  **唔會**放喺字磚排或者距離字磚 90px 之內（`nearQuizRow`／`cullMonstersNearQuiz`），亦唔會令平台跳唔到。
- **UFO**：下方有吸力光束，入咗光束會被拉向它；可射爆（+40 分）。
  10000 分後浮動加快，並開始小範圍左右移動。
- **黑洞**：160px 內有引力，中心 28px 內必死，護盾擋唔到。

### 10.6 題目：睇中文，跳上正確英文
- 每隔 `QUIZ_GAP`（`380–500`，經 `min(nextQuizY, topY-115)` 修正後實測**每 ~510px**）
  有一排**紫色字磚**（`spawnQuizRow`），一排 2 個
  （難度 <0.3）或 3 個（之後）；7000 分後 `heatAt >= 0.5` 時改 4 個：
  1 個正確答案 + 1–3 個干擾項。7000 分前干擾項由題庫隨機抽；
  **10000 分後**（`heat3At`）改抽**相近意思**：同一 topic／category 優先
  （`WJ.wordPool()` 會標 `topic`；20 個內建後備字都有 animals／space／nature 等小組），
  再用相近字長、共享詞幹／前綴、或中文有相同字做加分，永遠唔會複製正確答案。
  同類唔夠就退回相近字，再唔夠先隨機。Challenge 用 `difficultyAt`／`heatAt`／`heat3At(y)`
  跟平台高度出題，唔跟個別玩家嘅獎勵分，咁先公平。
- HUD 頂部白卡顯示**中文**（`row.zh`）＋「JUMP ON THE RIGHT WORD」；
  顯示嘅係 `WJ.activeRow()` = 玩家頭上最近而未答嗰排，所以唔會預早爆雷。
- 踩中正確字磚：**彈高 465px**（`WJ.WORD_BOOST = -1064` 取代原本 `JUMP_V -882`
  嘅反彈，`h = 1064² / (2 × 1217) = 465`）、`+60 + 字長×5 + min(90, 連對×10)` 分、
  toast ✅ 顯示 `⬆ 465px`（**冇朗讀**：Word Jump 只有背景音樂＋beep 音效，
  見 §10.14）；每連續 5 題送護盾 8 秒
  （7000 分後呢個係唯一獲得護盾嘅方法，見 §10.4）。
  **呢個係主要上分途徑**：彈高直接推高 `maxClimb`，即係 height 分。
  `land()` 讀 `WJ.boostPending`（`answerRow()` 答對時設 true），所以一定要
  喺 `land()` 入面 apply，唔可以喺 `answerRow()` 直接改 `p.vy`（會被覆蓋）。
  想彈得更高／矮就改 `WJ.WORD_BOOST`（而家 -1064 ≈ 465px；改完要連 BOOST_VY／BOOST_G 一齊改）。
  **改 `WORD_BOOST` 時要連 `WJ.BOOST_VY`／`WJ.BOOST_G` 一齊改**（見下）。
- **Boost 滯空 ×1.35（2026-11）**：老師反映答對之後反應時間太短，睇唔切下一條問題。
  所以答對嗰下嘅發射會用**慢滯空版**：`WJ.BOOST_VY = -788`（= -1064 ÷ 1.35）取代
  `p.vy`，同時設 `p.boostHang = true`；`WJ.update()` 嘅垂直積分見到
  `p.boostHang` 就用 `WJ.BOOST_G = 668`（= 1217 ÷ 1.35²）而唔係 `WJ.GRAVITY`。
  高度不變：`788² / (2 × 668) ≈ 465px`，但滯空 ×1.35（`2v/g = 2×788/668 ≈ 2.36s`），
  學生有更多時間揀下一個字。
  普通跳（`JUMP_V -882`／`GRAVITY 1217`，1.45s／319px）**完全唔受影響**。
  `p.boostHang` 會喺**下一次 `land()`**、`WJ.gameOver()` 清走；`WJ.reset()` 重建 player 所以 RE／重開都會清。
  jet／prop 期間照舊直接設定 `p.vy`，唔會用 BOOST_G。想再慢啲就加大
  `WJ.WORD_BOOST_HANG`（1.35→1.5 時 BOOST_VY ≈ -709、BOOST_G ≈ 541），**兩個數都要按
  `WORD_BOOST ÷ s` 同 `GRAVITY ÷ s²` 重算**，否則彈高會變。冇 jet／prop 嘅情況下
  boost 直接 `p.vy = WJ.BOOST_VY`（唔係 `Math.min`——-788 比 -882 弱，min 會食咗個 boost）。
- 踩錯：toast ❌ 顯示正確答案、連對清零（**唔會懲罰分數／唔會死**），
  正確嗰塊會變綠比玩家睇。Toast 畫喺 `WJ.H - 140`（畫面底部、方向 pad 之上）——
  以前畫喺 `y = 96`，啱啱好蓋住上面嗰排字磚。
- 答完／漏咗（跌落去）之後，`activeRow()` 自動跳去下一排。
- 字磚上方刻意留 **240–275px** 大空隙（`WJ.afterQuiz`），逼玩家落返字磚排，
  唔會一跳就飛過。**呢個數要跟 `JUMP_V` 一齊調**：字磚離下面平台 115px，
  所以跳高減 115 就係「可以由下面平台跳到幾高」；必須**細過**呢個空隙，
  否則玩家可以直接跳過字磚唔答（原本跳高 256px 時空隙 158–198 剛好夠，
  加到 319px 之後空隙要加到 240–275 先擋得住）。

### 10.6b 重開（RE）

- **兩個入口**：工具列 `🔁 Restart`；畫面底部中央 `↺ Restart`（`#wj-re-btn`）。
  後者**喺全屏都用得到**（全屏時工具列收埋咗）。`✕ Exit full screen` 喺右上角，
  唔會同底部左右掣重疊。
- `WJ.restart(force)`：`reset()` → `state='playing'` → 重開 RAF → toast `↺ New run`。
  **唔會碰全屏狀態**（唔會 `requestFullscreen`、唔會退出），所以喺全屏按完仍然全屏。
- 誤觸保護：遊戲進行中而且分數 > 0，`WJ.restart()` 會 `confirm()` 問一次
  （「Restart this run? Your score will be lost.」）。暫停選單同完場選單傳
  `WJ.restart(true)` 略過 confirm，因為嗰下已經係刻意撳。
- `Play again`（完場）同暫停選單嘅 `Restart` 都已經改用 `WJ.restart(true)`
  （以前用 `WJ.start()`，會再叫一次全屏 API）。
- 想改位置改 `#wj-re-btn` CSS；想改確認文字改 `WJ.restart` 入面嘅字串。

### 10.7 題庫來源
`WJ.wordPool()` 由 `categories`（Google Sheet）揀字，經 `primaryAnswer()` 取第一個答案，
再用 `/^[A-Za-z]{3,11}$/` 過濾（所以 `plaza / square / mall`、有空格／連字號嘅字自動排除）。
Topic 下拉有「🎲 All topics」＋每個有字嘅 tab；預設跟 `currentTopic`，冇就 All。
轉 topic 會即刻 resolve 未答嘅排，下一排就用新 topic。
題庫少過 15 個字會補 20 個內建後備字（tiger、rocket、garden…），所以 Sheet 斷線都玩到。
Sheet 載入完成後 `loadAllCategoriesFromSheet()` 會 call `WJ.populateTopics()` 更新下拉。

### 10.8 分數與儲存
- 分數 = `max(0, floor(maxClimb / 10) + bonus)`；`bonus` 來自答對、殺怪、踩怪。
- `maxClimb` = 全場最高點（`WJ.maxClimb = max(maxClimb, -p.y)`），所以**答對字磚
  嗰下嘅 465px 彈升會永久計入 height 分**（+46 分），就算之後跌返落嚟都唔會扣。
- `localStorage["wj_best"]` 最高分、`localStorage["wj_words"]` 累計答對題數（只加不減）。
- 冇排行榜、冇上傳 —— 同 Word Battle 唔同，呢個純粹係課堂消遣。

### 10.9 改動提示
- 調手感改 `WJ.GRAVITY`（1217）／`WJ.JUMP_V`（−882）／`WJ.MOVE_MAX`（240）／
  `WJ.STEER_RATE`（16）／`WJ.STEER_STOP`（18）／`WJ.TILT_RANGE`（11）／
  `WJ.TILT_CURVE`（1.6）。想「收步更快」就加 `STEER_STOP`、想「滑多啲」就減。
  想改滯空又保持跳高：`GRAVITY ÷ s²`、`JUMP_V ÷ s`（見 §10.3）；
  道具上升速度 `JET_V -832`／`PROP_V -210` 同 `WORD_BOOST`（保持 465px）要一齊按比例調；
  改 `WORD_BOOST` 之後記得重算 `WJ.BOOST_VY = WORD_BOOST ÷ WORD_BOOST_HANG` 同
  `WJ.BOOST_G = GRAVITY ÷ WORD_BOOST_HANG²`（§10.6 boost 滯空）。
- 想調「開頭慢、後來快」嘅節奏改 `WJ.SPEED_RAMP_FROM`（0.45）同
  `WJ.SPEED_RAMP_AT`（3200px）。開頭速度 = `MOVE_MAX × SPEED_RAMP_FROM`
  （240 × 0.45 = 108 px/s）。
- 想改有幾密：`genUpTo` 嘅 `opening`（`maxClimb < 1500`）同兩組步距
  `rand(68, 90)`／`rand(76, 102)`；平台闊度喺 `spawnPlatform` 嘅
  `opening ? rand(74, 104) : rand(62, 90)`（4500 分後開始收窄，7000 分後更窄，見上）；綠台比例係 `table` 嘅
  `['green', 58 - 14 * d - 12 * h]`。
- 分數挑戰改 `WJ.SCORE_HEAT_AT`（4500）、`WJ.SCORE_HEAT2_AT`（7000）同 `WJ.SCORE_HEAT2_SPAN`（3000，即 10000 分密度封頂）。
  10000 分後速度／相近干擾項／雙怪改 `WJ.SCORE_HEAT3_AT`（10000）同 `WJ.HEAT3_SPEED_BONUS`（0.12）、`WJ.HEAT3_TWIN_CHANCE`（0.28）。
  改完速度要確認 `speedAt`／`horizBudget` 用新速度，平台仍然 ≤ `maxGap`。
- 題目有幾密：`WJ.QUIZ_GAP_MIN/MAX`（380／500）。實際排距會多 ~70px
  （因為字磚要擺喺平台上方 115px），所以**唔好直接當成排距**。
- 平台橫向距離係 `WJ.horizBudget(gap, climb)`（跟**呢一跳**嘅垂直距離計滯空，
  唔係成段 1.45s）。改 `MOVE_MAX`／`SPEED_RAMP_FROM`／`GRAVITY`／`JUMP_V`
  之後要重跑手機闊度嘅攀爬模擬；預算自動跟新常數，但字磚上方 240–275 必須
  仍然細過 `WJ.maxGap()`（跳高 − 36），先至跳到又跳唔過條問題。
- 加新平台類型：`spawnPlatform()` 嘅 `table` 加權重 → `WJ.land()` 加行為 →
  `WJ.update()` 加移動 → `WJ.draw()` 嘅 `colors` 加顏色。
- 加新道具：`WJ.pick()` 個陣列加 key → `WJ.applyGadget()` 加效果 →
  `WJ.drawGadget()` 個 `map` 加 emoji → `WJ.drawHud()` badges 加顯示。
- 改題目密度改 `WJ.QUIZ_GAP_MIN`／`QUIZ_GAP_MAX`；改選項數改 `spawnQuizRow()` 嘅 `count`。
- **Tilt（2026-11）**：手機／平板按 Start 會自動開 tilt（iOS 要喺同一個 tap 問 motion 權限，
  所以 `WJ.armTiltOnStart()` 喺 `enterFullscreen()` 之前同步呼叫）。
  `WJ.tiltRoll()` 按螢幕方向用 `gamma`（直向）或 `beta`（橫向），先至跟到「手機平衡」。
  入全屏、轉橫豎都會重設 `tiltZero`。全屏工具列收埋咗，`#wj-tilt-fs` 開關而家放喺
  **右上角、`#wj-exit-fs` 下面**（`top:56px;right:6px`），唔會再蓋住左上角嘅分數；
  全屏時 `WJ.drawHud()` 嘅道具 badges 由 y=26 改為 **y=108** 開始，避開個掣。
  `TILT_RANGE = 11`：實機太敏感就調大、太鈍就調細。
- 已知限制：`canvas` 內容喺 OpenCode browser 截圖會空白（要 `toDataURL()` 轉 `<img>` 才睇到），唔係 bug。

### 10.10 全屏幕
- **三個掣**：工具列 `#wj-fs-btn`、畫面右上角 `#wj-fs-enter`（⛶ 全屏）、
  全屏時右上角 `#wj-exit-fs`（✕ 退出全屏，唔放底部以免擋住左右移動）。三個都 call `WJ.toggleFullscreen()`。
- **全屏左右移動（2026-11）**：全屏時 canvas 喺 `#wj-stage` 入面 letterbox（兩邊／上下有黑邊），
  拇指成日撳中黑邊或者差少少出咗 pad。`WJ.pointerDir()` 會把黑邊、底部左右角落，
  同埋 stage 底部約 28% 的左右兩邊都當成方向掣；事件聽喺 `#wj-stage`。
  另有非 passive 嘅 `touchstart`／`touchmove` fallback。
  唔可以喺 `pointerleave` 清 `holdDir`，iOS 亦唔好 `setPointerCapture`。
  CSS fallback（iPhone Safari 冇 element fullscreen）：`body.wj-fs` 要 `position:fixed` +
  `touch-action:none` 鎖 scroll（否則頁面一滑就 `pointercancel`，左右掣會似壞咗），
  `#wj-stage` 要 `z-index: 9999`。`WJ.lockFsScroll()` 會記住／還原 scrollY。
  手機預設用 **tilt 跟平衡** 郁左右；pad 只係後備。
- 入場 overlay 有**兩個選擇**：`⛶ 全屏開始`（`WJ.start(true)`）同
  `視窗模式開始`（`WJ.start(false)`，會熄 `autoFs` 唔再自動入全屏）。
- `WJ.start()`（唔帶參數，例如 Play again）會試入全屏一次（`WJ.autoFs`，
  只喺 `WJ.mount()` 設 true，即每次入 view 一次）——因為
  `requestFullscreen()` 要**用戶手勢**，撳 Start 正好係手勢。
- `#wj-fs-enter` / `#wj-exit-fs` 嘅位置同外觀寫死喺 CSS（唔靠 Tailwind class），
  所以就算 Tailwind CDN 斷線都仲撳得到。
- **原生**：`#wj-stage.requestFullscreen()`（連 `webkitRequestFullscreen`）。
- **iPhone Safari 冇 element fullscreen**：fallback 落 `document.body.classList.add('wj-fs')`，
  CSS 將 `#wj-stage` 變 `position:fixed; inset:0; width:100vw; height:100dvh`，
  canvas 保持 2:3 居中，並用 `env(safe-area-inset-*)` 避開瀏海／Home 條
  （meta viewport 已加 `viewport-fit=cover`）。呢個 fallback 冇得隱藏 Safari UI，
  但至少霸滿可用空間——**iPhone 上永遠唔會有真全屏**，係 Apple 限制。
- `WJ.requestStageFullscreen()`：叫完原生 API 之後 **600ms** 內如果
  `WJ.fsOn()` 仲係 false（承諾唔 settle／被拒），就自動切 CSS fallback；
  `WJ.fsPending` 做 token，避免退出之後又被舊 timer 拉返入去。
- `fullscreenchange` / `webkitfullscreenchange` → `WJ.syncFsUi()`：更新掣字、
  顯示／隱藏 `#wj-exit-fs`、`WJ.resize()` + `WJ.draw()`。
- `WJ.stop()`（離開 view）會 `WJ.exitFullscreenSoft()`，所以唔會困住喺全屏幕。
- 改 CSS 記得三組選擇器都要有：`:fullscreen`、`:-webkit-full-screen`、`body.wj-fs #wj-stage`。

### 10.11 排行榜（Word Jump，`supabase/wj_scores.sql`）

**要喺 Supabase SQL Editor 跑一次**，唔會自動建表；重跑安全。唔使跟 battle 系列順序。

- 表 `wj_scores`：每局一行（`user_id, email, nickname, topic, score, height, words`）。
- View `wj_leaderboard`：**每人一行**（個人最佳單局；榜上顯示嗰局嘅分數同命中生字量，唔顯示局數，亦唔再用高度做榜上數字）。`plays` 欄仍然存在，但前端唔展示。
  用 `row_number() over (partition by user_id order by score desc, words desc, created_at asc)` 抽第一行，
  `security_invoker = true` 令 RLS 生效。若老師已跑過舊版 view，要重跑 `supabase/wj_scores.sql` 先會用「同分再比中字量」嚟揀個人最佳嗰行。
- RLS：`select using (true)`（**全世界讀得到**，否則排行榜載入唔到）；
  `insert with check (auth.uid() = user_id)`（只可以寫自己）。
- 前端：
  - `WJ.gameOver()` → `WJ.submitScore(score)`：登入咗就 fire-and-forget insert，
    失敗只 `console.warn`，唔會阻住遊戲結束畫面。訪客同老師 student-account preview
    都唔會上傳分數。
  - `WJ.loadLeaderboard()`：撈 `wj_leaderboard` 頭 7 名，畫入 game-over 卡嘅 `#wj-lb`；
    自己嗰行會 highlight ＋ 標「(你)」。未登入會加一句「今局唔會上榜」。訪客模式唔會撈榜，亦唔會 upload 分數。
  - `WJ.rankRow()`：一行嘅 HTML（🥇🥈🥉 / 名次、名、個人最佳分數、中咗幾個字）。
  - Hub Leaderboard（`leaderboard-view`）有 All／Listening／Recitation／**Word Jump** 分頁。
    Word Jump 分頁撈同一個 `wj_leaderboard` view，只顯示**個人最佳頭 10 名**（按最佳分數，同分再按中字量，再同分先到先排）。每行顯示分數同中咗嘅生字量，唔顯示玩咗幾多局，亦唔再用高度做榜上數字。文案：「Personal bests — top 10 by best score and words collected.」
    學生睇平坦名單；老師畫面按年級分組（冇 +/- 收起掣，同其他 Hub Leaderboard 分頁一樣）。
    訪客仍然入唔到呢頁。
  - 老師：Admin Dashboard「🦘 Word Jump」卡 → `loadWordJumpAdmin()`：
    學生數、總局數、最高分、今日局數 ＋ 每人最佳（名次、幾時玩、最佳分數、中字量；唔顯示局數）。
    `changeView('admin-view')` 會自動 call。
  - **排行榜撳名（2026-11）**：`js/leaderboard.js` 嘅 `leaderboardNameHTML()`
    將學生名變成 `.lb-name` 按鈕 → `openFriendProfile(user_id)`，入到對方
    profile 可以 Follow；自己嗰行就 `profileShowOwn()`。Dictation 查詢
    已加 `user_id`，aggregate 時每個 email 保留第一個 `user_id`。
    Guest／老師 preview 保持純文字，唔會出 link。
  - **Word Jump 完場 Top 7**：`WJ.rankName()` 將 `WJ.rankRow()` 個名變成
    `.lb-name` 按鈕，同樣去 profile／Follow；click 有
    `event.stopPropagation()`，唔會當成射擊。Back 掣會寫
    **Back to Word Jump**。
- **未跑 SQL 唔會壞**：game-over 顯示「排行榜載入唔到（老師要喺 Supabase 跑
  `wj_scores.sql`）」，Hub Leaderboard 嘅 Word Jump 分頁同 admin 卡顯示同一句提示，遊戲照玩。
- 改名額：`WJ.loadLeaderboard()` 入面 `.limit(7)`；Hub Leaderboard Word Jump 分頁 `.limit(10)`；
  admin 用 `.limit(1000)`，先至每個 form 嘅學生都會出現。老師畫面按年級分組，每組內自行排名次。
- 誠實聲明：分數由 client 寫入，**可以造假**；同 Word Battle 一樣只適合課堂激勵。

### 10.12 同學高度線（milestone markers）

爬升時，背景會畫其他同學嘅個人最佳高度：淡虛線橫過畫面、左右各一條短槓，
左邊一粒名牌寫**英文名**（`WJ.markerName()`：nickname 入面嘅拉丁字母；冇就用
電郵 @ 前面。中文名唔會畫上畫面）。

- 資料：`wj_leaderboard` 嘅 `height`（冇 height 先用 `score × 10`），`WJ.loadMilestones()`
  喺進入 Word Jump 時拉頭 60 名。**唔包括自己**。低過 120px 嘅紀錄唔畫。
- 名牌畫喺虛線左邊。如果會蓋住畫面入面嘅生字磚（`quiz` platforms），
  `WJ.placeLabelY()` 會以 4px 為一步向上或向下微調（最多 72px），直到唔再同字磚
  或者其他名牌重疊；調唔開就暫時唔畫個名，虛線仍然保留。名牌亦會避開頂部 HUD
  同底部方向 pad（`y < 78` 或 `y > H-108`）。
- 玩家腳嘅高度（`-p.y`）穿過某條線，嗰條線變綠，並播一次輕量通過效果：
  畫面閃一下、兩下粒子、浮起鼓勵字，按 `WJ.CHEERS` 輪流：`wow!` → `superb!` →
  `bravo!` → 再返 `wow!`（`WJ.cheerIndex` 跨局保留，唔會每局都由同一句開始）。
  同一幀穿過幾條只播一次。已經喺腳下面嘅線（資料遲咗先載入）會直接標做已過，
  唔會補播。訪客冇同學線，所以呢句鼓勵亦唔會出現。
- **冇朋友系統**，所以唔會有「過朋友先播特別音效」。通過本身亦冇加新音效。
- 重開（`WJ.reset`）會清通過狀態，下一局可以再過同一批線。載入失敗就當冇線，遊戲照玩。

### 10.13 Challenge friends：公開紀錄＋累計勝場（`supabase/wj_challenge.sql`）

- Challenge friends 開房／加入／中途加入／Rejoin，選鳥色，同場共享 seed；host 選
  Last one standing 或 First to target。Challenge 成績**唔會**寫 `wj_scores`，Solo 榜不變。
- Word Jump 選模式、Challenge lobby、賽後結果有 **Match history / Challenge wins**。
  全部學校登入用戶可睇所有人最近 7 日比賽（每次載入 30 局，可 Load more），
  顯示房號、模式／目標、勝者、每人鳥色／分數／高度、距今時間。現有 presence 無 words 欄，唔估字數。
- Hub Leaderboard 加 **WJ Challenge wins**；兩個勝場榜都係公開頭 50 名，累計所有
  勝場，同分先按較早 `last_win_at`、再較少 `matches`、再 `user_id` 排。只列有勝場嘅玩家。
- 新表 `wj_challenge_matches`：完成當刻 immutable JSON snapshot，無 email、無 room/user FK，
  房間清理／rematch 唔會改舊結果；`(room_id, match_number)` unique。房間 `match_number`
  每次 waiting → playing 加 1（`wjc_private.number_match()` trigger）。
- `wjc_private.record_match()` 只喺 playing → finished 嘅同一個 transaction 插 snapshot，
  插入成功先更新 `wj_challenge_wins` 每人 matches、勝者 wins／last_win_at。無 browser insert，
  亦無新增公開寫入 RPC；新 helper 放 private schema，revoke PUBLIC／anon／authenticated execute。
- 完成／離開／heartbeat 會鎖房行，避免同時 finish 重複計、rematch 同舊 heartbeat 互相覆蓋；
  已完局 heartbeat 唔再改 final scoreboard。前端比分仍由玩家傳入，唔係防作弊系統。
- 對戰對手鳥即時位置（smooth2）：`WJC.startTransport()` 用 supabase-js v2 Realtime Broadcast，
  topic `wjc:<room UUID>`、`self:false`。每 80ms 傳 sender monotonic timestamp／session／seq、
  world x/y、vx/vy、實際 gravity（普通／boost／jet／prop／pause），落台／踩怪即傳 jump impulse。
  `receivePose()` 只接受目前 DB 房間成員及當局 started_at，拒絕舊 seq／舊 session／非有限數值。
  最低 arrival offset 校正兩部機唔同時鐘，180–320ms adaptive buffer 依 sender time 播放，
  缺包短暫 dead-reckon 後漸停；恢復時 blend-correct，唔直接 snap。世界座標每幀減本地 camY。
  左右穿邊 period 必須係 **WJ.W + 34**（本地 player 由 -17 ↔ W+17），唔係 WJ.W。
  Canvas 畫鳥，冇 per-frame DOM recreation。離開／完局／換房清 channel 及 timer；rematch 換 match key。
- DB heartbeat 仍然每約 400ms 計分／高度／fallen／勝負，玩家／房間 read 改約 800ms，
  同時只可一組 read，離開後舊 response 唔可重啟房間。Broadcast 連上就停獨立 DB pose writes；
  斷線時約 400ms 寫 pose fallback，DB snapshots 唔可覆蓋最近收到嘅 Broadcast，重複位置唔當新幀。
  **今次唔需要新 SQL**，冇 vx/vy 欄嘅舊 DB 亦可以完整 Broadcast，同時保留 x/y fallback。
  `supabase/wj_challenge_sync.sql` 只係可選嘅 DB fallback 速度欄，唔係新 transport 嘅必要條件。
- Realtime 用 public topic（毋須新 SQL／Realtime publication）；只傳 visual pose + user UUID，
  冇 names/emails／答案／分數／token。Room UUID 不是授權：知道 UUID 嘅人仍可訂閱／偽造 visual pose，
  呢個唔係防作弊系統；比分同勝負仍只經原有 RLS／RPC。若 project 禁用 public channels，
  會退回較慢 DB 同步。日後要 private Broadcast 必須另設 Realtime authorization RLS（先問老師）。
- 測試：`node --test tests/wj-challenge-smooth.test.cjs`（直接抽取 production inline JS，
  sender-clock offset／jitter／掉包／亂序／bounce／boost／pause／穿邊／DB fallback／channel cleanup）。
  無真實雙帳戶測試時唔好聲稱已實測兩部手機；老師需喺 preview 用兩個帳戶確認手感。

- **最多 4 人 + 贏家完局畫面（`supabase/wj_challenge_end_cap.sql`）**
  - 每間 Challenge 房最多 **4 個不同玩家**。Create／Join／Join mid-game 拒絕第 5 個新玩家（`ROOM_FULL`）；
    已係該房成員嘅 Rejoin 即使 4/4 仍然可以。名額計晒 players 表所有列（包括中途 leave 嘅人），
    唔好讓第 5 個人補位。Lobby 寫明最多 4 人；waiting 房顯示 `Players n/4`；滿房訊息 `Room is full (4/4).`。
    8 隻鳥色仍可揀（4 人方便分色），但名額只有 4。`max_players` 欄 default／現有房間都改成 4，並加 check constraint。
  - 真人試過 3 人局：兩個跌咗，贏家繼續跳、冇完局畫面。原因：跌倒嗰下如果已經有 heartbeat 在途，
    `pushNow(true)` 會直接 return（舊碼係 async，`.then` 仍然跑，但 `p_fallen=true` 從未送出）；
    `WJ.gameOver` 又停咗 game loop，之後再冇 heartbeat。伺服器仍當跌倒嘅人 alive，
    `try_finish` 唔會完局，贏家只靠自己嘅 800ms poll／heartbeat，永遠等唔到 `status=finished`。
  - 修正：`pushNow` 會 queue 再送 `p_fallen`；跌倒後有 500ms watch 重試直到寫入或完局。
    房間一變成 finished，**每個連住嘅客戶端（包括贏家、仲在跳）即刻停 loop 並顯示現有結束畫面**，
    唔好等贏家自己跌。通知來自：同一 `wjc:<room>` channel 嘅 Broadcast `finished`、
    `wj_challenge_rooms` 嘅 Realtime `postgres_changes` UPDATE、以及 poll（有人出局就改約 400ms）。
    贏家喺 poll 見到只剩自己都會再 heartbeat 一次觸發 `try_finish`。遲到嘅 poll 唔可以將已完局房間寫回 playing。
  - 對手 Leave 本來就會 `try_finish`；而家 **10 秒冇 heartbeat** 亦當出局（斷線），只剩一人就完局。
    仍然寫 immutable match row 同累計勝場；Challenge 分唔入 Solo 榜。
  - 老師若已經跑過 `wj_challenge.sql`，而家貼短嘅 `supabase/wj_challenge_end_cap.sql` 就夠，可重複跑，
    唔會清房／清勝場。未裝過 Challenge 就跑更新咗嘅整份 `wj_challenge.sql`（已包含呢個 delta）。
  - 測試：`node --test tests/wj-challenge-end-cap.test.cjs`（3 人 2 跌 → 贏家完局畫面；第 5 人被拒；
    成員 Rejoin 4/4 仍可；跌倒 heartbeat 會 queue）。

- RLS 只畀 authenticated SELECT。紀錄一過 7 日即不可讀；實體 expired rows 喺每次完局
  或重跑 SQL 時刪除（無 cron，閒置期間可能仍存 DB），**累計 wins／matches 永不跟住刪**。
- Guests 唔可睇兩個紀錄／榜，teacher preview 只讀，唔寫／開房。未有新表時 UI 提示重跑 SQL。
- 老師要喺 live project `mggnwzirjmibreimrwiq` **重跑整份** `supabase/wj_challenge.sql`，可重複跑。
  無舊局 backfill：以前 rematch 已覆寫嘅紀錄無法重建；新功能由安裝後完成嘅比賽開始計。
  若已經跑過呢份檔，之後只想加對手鳥同步用嘅 `vx`／`vy`，跑短嘅 `supabase/wj_challenge_sync.sql` 就夠，唔使再貼成份。
  若已經跑過呢份檔，而家要最多 4 人同贏家完局畫面，跑短嘅 `supabase/wj_challenge_end_cap.sql` 就夠。

### 10.14 Word Jump 背景音樂（2026-11 加）

- 檔案：`music/jump_music.mp3`（4.9MB，**唔入** `sw.js` CORE_ASSETS；第一次播由
  network-first SW 自己 cache）。
- `WJ.ensureMusic()` 建 `new Audio('/music/jump_music.mp3')`，loop、volume 0.3。
- `WJ.mount()` **唔會**起音樂；要撳 Start／Play again 後 `WJ.start()`／
  `WJ.restart()` 才 `WJ.startMusic(true)`（由頭播）。`WJ.stop()`（離開 view）、
  `WJ.gameOver()`、`WJ.toggleSound()` 熄聲時停；`WJ.togglePause()` 暫停／繼續。
- 音樂跟現有 `WJ.soundOn` 同一個 🔊 掣（即係 SFX 同音樂一齊開關），冇另加
  音樂掣；全屏時工具列收埋，要離開全屏才改。
- **Word Jump 冇朗讀（2026-11）**：`WJ.answerRow()` 以前會用
  `speechSynthesis.speak()` 讀出答對嘅字，**已經完全刪除**（連
  `WJ.stopSpeech()` 同 `speechSynthesis` 都冇再 call）。Word Jump 只有
  **背景音樂 `music/jump_music.mp3` ＋ `WJ.beep()` 音效**。
  兩者跟同一個 `WJ.soundOn` 🔊／🔇 掣（冇另加音樂掣），開關狀態記喺
  `localStorage['learniTY_wj_sound']`（`'0'` = 熄，預設開），
  `WJ.mount()` 用 `WJ.applySoundPref()` 還原並同步 `#wj-sound-btn` 個字，
  所以撳過一次 🔇 之後再入 Word Jump 都仍然係靜音。
  想再加朗讀就自己喺 `WJ.answerRow()` 加，但要跟 `WJ.soundOn`。
- Autoplay：`WJ.mount()` 由 `changeView` 的 click 觸發，通常可播；如果 browser
  阻擋，`WJ.start()` 的 Start／Play again 手勢會再試。
- 未跑 SQL、未改 PWA 清單；2D canvas 遊戲本身不受影響。

---

### 10.15 Word Jump 主題世界（2026-11 加）

六個**純視覺**世界＋一個 **🎲 Random** 選項，玩法、物理、題目、分數完全唔變：

| id | 名 | 外觀 |
|---|---|---|
| `paper` | 📄 Paper | 原本米白紙＋藍格（要自己揀；預設係 Random） |
| `underwater` | 🌊 Underwater | 深藍海水、光影、水波、珊瑚、魚、水母、氣泡；玩家戴潛水頭盔，怪物變河豚 |
| `christmas` | 🎄 Christmas | 淺藍雪景、松樹、燈串、飄雪、聖誕帽；平台加雪 |
| `halloween` | 🎃 Halloween | 紫黑夜空、月亮、蝙蝠、墓碑、南瓜；女巫帽 |
| `soccer` | ⚽ Soccer | 草地間條、白線、中圈、看台、國旗；怪物著國家球衣＋小國旗＋3 字母代號 |
| `newyear` | 🎆 New Year | 深藍夜空、煙花、燈籠、彩色紙碎；派對帽 |
| `random` | 🎲 Random | 唔係獨立畫風；每局開始隨機抽一個上面嘅世界 |

- **平台顏色唔會跟主題改**：綠／藍／灰／棕／黃／白／紫仍然代表原本行為，
  所以轉主題唔會要玩家重新學規則。只係加裝飾（例如聖誕平台加雪）。
- 數據：`WJ.THEMES`（`sky`、`grid`、`hud`、`muted`、`streak`、`line`、
  `linePass`、`edge`、`edgePass`、`hole`）、`WJ.RANDOM_THEME`、
  `WJ.themeOptions()`、`WJ.themeId`（設定值，可以係 `random`）、
  `WJ.activeThemeId`（今局實際畫邊個世界）、`WJ.theme()`、
  `WJ.pickRunTheme()`、`WJ.applyThemeForRun()`、`WJ.setTheme()`、
  `WJ.changeTheme()`、`WJ.populateThemes()`、`WJ.themePickerHTML()`。
  記住喺 `localStorage['learniTY_wj_theme']`。**冇存過／未知值一律
  fallback `random`**：所有新用戶（同未揀過主題嘅舊用戶）每局隨機轉世界，
  直到佢自己喺 picker／工具列揀一個固定主題（包括 Paper）先會固定落嚟。
- **🎲 Random**：`themeId = 'random'` 時，`WJ.activeThemeId` 只係今局抽到嘅
  世界。`WJ.start()`、`WJ.restart()`、Challenge 第一次 `WJC.beginMatch()`
  會 call `WJ.applyThemeForRun()`，用 `Math.random` 抽一個**同上一局唔同**
  嘅世界（六個之中）；唔會用 `WJ.nextRand()`，所以 Challenge seed 照舊。
  Rejoin／restore 唔會重抽。開局會 toast `🎲 Underwater` 話你知今局邊個
  世界；Restart 就 `↺ New run · 🎲 …`。工具列 select 仍然顯示 `🎲 Random`
  （記住嘅係「每局隨機」，唔係某一個世界）。
- **揀主題**：
  - 工具列新 `#wj-theme` `<select>`（`WJ.populateThemes()` 喺 `WJ.mount()` 填）。
  - 模式選擇（Solo／Challenge friends）同 intro overlay 都有 `WORLD` 膠囊
    （`WJ.themePickerHTML()`）；`WJ.setTheme(id, true)` 會 re-render 同一個
    overlay（`WJ.overlayKind` = `mode`／`intro`）。喺 320px 闊，Solo／Challenge
    仍然喺第一屏，主題膠囊可以 scroll 落去，工具列 select 亦用得到。
- **繪畫**：`WJ.draw()` 先畫 `sky` gradient＋grid，再 `WJ.drawThemeBackdrop()`
  （`WJ.drawUnderwaterBackdrop`／`drawChristmasBackdrop`／
  `drawHalloweenBackdrop`／`drawSoccerBackdrop`／`drawNewYearBackdrop`），
  全部係背景層、低透明度，唔會蓋住字磚或平台。`WJ.repeatWorld(step,
  parallax, pad, fn)` 用世界座標重複裝飾（parallax < 1 = 慢過平台）。
  怪物畫法抽去 `WJ.drawMonster()`；玩家飾物喺 `WJ.drawPlayerLook()`，
  **唔會**改碰撞盒。HUD 分數／BEST／streak 用 `theme.hud`／`muted`／`streak`，
  toast 加白色描邊，令深色主題都睇得清。
- **Soccer 國家**：`WJ.MONSTER_COUNTRIES` 有 12 隊（BRA、ARG、JPN、FRA、
  GER、ITA、ESP、POR、MEX、KOR、USA、ENG），每隻有 `colors`。怪物出生時
  `WJ.placeMonster()` 用 `WJ.hash01(x, y)` 揀國家，**唔會**消耗
  `WJ.nextRand()`，所以 Challenge 同一個 seed 仍然出同一批怪、同一條路。
- **Challenge**：主題係每位玩家自己嘅畫面，唔會同步；seed／題目／物理
  照舊共用，所以唔影響公平性。
- **改動提示**：加新主題要（1）`WJ.THEMES` 加一個 object（所有顏色欄位
  齊）、（2）`WJ.drawThemeBackdrop()` 加 branch 同畫法、（3）想有怪物／
  玩家飾物就喺 `WJ.drawMonster()`／`WJ.drawPlayerLook()` 加 branch。
  裝飾一定要畫喺背景層、用低透明度，唔好蓋住 `quiz` 字磚。
  改 `CACHE_NAME` 時記得一齊 bump（現時 v98）。

## 10.16 PurrStack（2026-11，7th tab）

- 入口：底部 tab **PurrStack（🐾）**，放喺 **Jump 同 Battle 中間**。
  `#purrstack-view` 係 `position: fixed; inset: 0; bottom: calc(58px + safe-area)`
  的全屏 iframe，蓋過 app header；底部 tab bar 仍然喺上面（z-index 900 > 850）。
  第一次撳 tab 才載入 `vocab-tetris-demo.html`（`data-src`），離開 view 會
  `postMessage('purrstack-pause')`，遊戲自動 pause＋停音樂。
- 手機放大遊玩（`body.playing-phone`＋`body.css-fs`）：`.app` 用 iframe 自己的
  `height: 100%`（唔再用 `100dvh`）、左右各 2px 同**冇**底部 safe-area padding，
  startbar 貼住 iframe 底部（即 tab bar 上面，冇空隙），`.stage` 食晒剩餘高度，
  `resizeCanvas()` 用 `.app` 的 `clientHeight` 計棋盤，所以多出嚟嘅空間全部俾棋盤。
  搞大手機玩完一局（review／Top 7 卡出現）之後，Restart／縮細 startbar 仍然完整可見、
  撳得到，喺 site tab bar 上面（棋盤會縮細讓位，唔使 scroll）。
- 遊戲檔案：`vocab-tetris-demo.html`（獨立頁，唔係 ES module），圖片在
  `assets/purrstackLogo.png`、`assets/purrstackbg1.png`，音樂 `music/towerMusic.mp3`。
  `stickers/` 係 gitignore，所以用 `assets/` 副本；**唔好**只 commit demo 而漏 assets。
- 字庫：**1,317 字**（Noun 973、Verb 59、Adjective 285；105 個 Both-POS），
  由 Dictation Sheet 抽出並用 Cambridge Dictionary 校對。開場卡寫明
  **base forms only**（過去式／pp 唔計）。Cambridge 有的多個 POS 會一齊接受
  （例如 `strain` Noun+Verb、`set` Noun+Verb+Adjective），衍生形容詞
  （stressed／worsening／organised…）維持 Adjective。
- 棋盤：12×20，三個 4-column zone（Noun／Verb／Adjective）。方塊顏色跟 zone；
  方塊內有簡單 zoo motif（🐾／葉／斑馬紋）。落底後有 **1.1 秒 lock delay**，
  可以左右拖或撳 zone bar 泊位，之後才鎖定（每次移動重置，最多 18 次）。
- 操作：點棋盤 = 轉方向（單擊延遲 190ms）；左右拖 = 只移動；
  **向下拖 = 逐格 soft drop，放手 = hard drop**；**雙擊 = hard drop**；長按 = hard drop。
  手勢會鎖定方向：一開始橫向就只會左右，唔會誤 drop；一開始垂直就只會向下。
  手機控制列：`HOLD ◀ ⟳ ▶ DROP`（5 個，PARK 收起；PARK 仍可撳下面 zone bar）。
  桌面／平板：`HOLD ◀ ⟳ ▶ PARK DROP`。
  HOLD 每局 **5 次**，HUD 顯示剩餘次數；亦可撳 HOLD 卡。
- 按住左右移動（DAS）：◀ ▶ 同 ← → ／A D 按住會一路逐格移（`pointerdown`／keydown
  先即刻移一格，約 200ms 後每 55ms 再移一格），放手、撞牆／卡住、pause、
  game over、restart、blur／轉 tab 就停；唔會一下飛到牆邊。
- ⬇ DROP 同 ↓ 按住係**逐格 soft drop**：pointerdown／keydown 即刻落一行，夠
  `HOLD_DAS_DELAY` 就每 `HOLD_DAS_REPEAT` 再落一行，放手即停；到地／被擋只會停
  repeat，唔會即刻鎖（交返 lock delay）。Space 同棋盤雙擊／向下掃／長按仍然係
  hard drop。左右同 DROP 兩邊 hold 唔會同時行（一邊開始會停另一邊）。
- 開始卡 header：🏆 Top 7 chip 同 Score box 包喺 `.header-tools`，chip 貼住 Score
  左邊、同 Score 底邊對齊（`align-items: flex-end`、gap 4px），剩低嘅空位留喺
  logo 同呢組之間。
- 開始卡：`#overlay-howto` 用 point form 分 **How to play** 同 **Scoring** 兩張清單
  （唔再係 `.overlay-mini`／`.overlay-short` 一句），短螢幕同窄螢幕都照顯示，
  內容太高就自己 scroll，唔會推走 ▶ Start。
- 計分：放啱 +10；放啱 + hard drop 額外 +20；放錯 -20（最低 0）＋combo 清零；
  跨兩個 zone = 0 分但 combo 保留；消行 `100 × 行數 × combo`；每 3 連 combo
  觸發 RESCUE（清一個錯方塊）。Best score 存 `localStorage`。
- Game Over：**兩步**。先出 **Words to review**（逐個錯字顯示正確 POS 紅色 ✅ 同學生
  放錯的 zone 灰色 ❌），撳 **Next →** 才轉去 **ranking** 卡：score／best／words 同
  **🏆 Top 7**（每人最佳，score → words，自己一個 row 會標 `(you)`）；冇錯字就直接
  去 ranking。`endGame()` 仍然第一時間 post `purrstack-score`，`js/shared.js` 的
  `submitPurrStackScore()` await insert 之後再 post `{type:'purrstack-board', rows, me,
  guest}` 返 iframe（同 origin only）。Guest／teacher preview 唔上傳，board reply
  標 `guest`，卡片寫「Leaderboards are hidden in guest mode…」；如果 reply 係
  `error`（未跑 SQL）就寫「run supabase/purrstack_scores.sql」，遊戲照玩。
  如果 board 喺 review 步驟已經到，就會 cache 落 `rankBoard`，撳 Next 即刻顯示；
  未到就顯示 Loading…。完成嘅單人 run（post 咗 `purrstack-score`、出咗 review／
  rank 卡之後）同完成嘅 1v1（出 win／lose／draw 結果卡之後 post
  `purrstack-practice` 俾 parent）都會計一次每日練習 streak
  （`recordDailyPractice('PurrStack', { delayMs: 800 })`）；開局、中途離開、
  Top 7 peek、「You are out. Waiting for the result…」唔會計。
- Ranking 卡喺 **▶ Play again** 下面多一粒次要嘅 **← Back to Hub**（只有 rank
  模式見到；start／pause／review／peek 都收埋），撳落會
  `postMessage({type:'purrstack-hub'}, window.location.origin)`；有 parent 才 post，
  standalone 唔會 post 俾自己。`js/shared.js` 的同源 `message` listener 收到
  `purrstack-hub` 就 `changeView('hub-view')`（照樣 post `purrstack-pause` 停遊戲）。
- 排行榜：`supabase/purrstack_scores.sql`（老師自己喺 SQL editor 跑，可重跑）
  建 `purrstack_scores` ＋ `purrstack_leaderboard`（每人最佳，score → words →
  created_at）。RLS：select 公開、insert 只准自己。遊戲 Game Over 時經
  `postMessage({type:'purrstack-score'})` 交給 `js/shared.js` 的
  `submitPurrStackScore()`；guest／teacher preview 唔會上傳。
  Hub Leaderboard 有 **🐾 PurrStack** tab（top 10，score → words）。
  未跑 SQL 時顯示「Run supabase/purrstack_scores.sql」提示，遊戲照玩。
- 開始畫面 header 有個 **🏆 Top 7** 掣（logo 同 score 中間），開同一個 Top 7 榜
  （`{type:'purrstack-board-request'}`，唔會存分），撳 **← Back** 返開始卡。
- Admin Dashboard 喺 Word Jump 卡同 Speak Flap 卡之間有 **🐾 PurrStack** 卡
  （`loadPurrStackAdmin()`／`renderPurrStackAdmin()` 喺 `js/admin.js`，
  `changeView('admin-view')` 會一齊 call）。Students／Games played／Top score／
  Today（HK 日）＋每人最佳，用 `renderFormSections` 按 F3／F4／F6／Unassigned
  分組（scope `purrstack-admin`），row 跟 Word Jump。表／view 未建立時只顯示
  跑 `supabase/purrstack_scores.sql` 的提示。

### 10.16a PurrStack 1v1（2026-11 加）

- 入口：PurrStack 開始卡 **⚔️ 1v1 Battle**。只限學校帳戶；guest／teacher
  preview 會 toast，不能開房。遊戲仍在 iframe，parent 的 `window.PSB`
  （`js/purrstack-battle.js`）提供 Supabase RPC。
- 規則：**3 分鐘**、2 人、4 位房碼；host create、guest join、host start。
  同一個 `seed` → 兩邊字序＋方塊序完全一樣（demo 用 mulberry32 預先產生
  400 件 `{word, shape}` 隊列；HOLD 換目前／held 方塊，不會額外抽 random）。
- 垃圾行：一次消 2 行送 1、3 行送 2、4 行送 4；combo >1 額外 +1（最多 5）。
  垃圾是灰色、無 motif、每行一個洞；在下一次 spawn 前由底部推上，
  頂 row 有方塊即 top-out。
- 計分沿用單人；時間到或 top-out 由 server 定 winner（alive → score →
  lines → correct）。Game Over 先報 `alive=false`，等待 server `finished`
  才出結果；1v1 分數**不會**寫入單人 `purrstack_scores` 榜。
- 同步：demo 每 1 秒 `state`（對手分、lines、garbage、時間），每 3 秒
  `report`；收到 `garbage_pending` 即加入並 `ack_garbage`。時間到由
  client 叫 `finish`（idempotent）。
- SQL：`supabase/purrstack_battle.sql`（可重跑；老師自己喺 SQL editor 跑）。
  表 `purrstack_rooms`／`purrstack_players`；RPC `create/join/start/state/
  send_garbage/ack_garbage/report/finish/leave/rematch`。RLS：只有房員
  讀到 room／players；寫入全部經 security-definer RPC。
- 未跑 SQL：lobby 會顯示「run supabase/purrstack_battle.sql」，遊戲照玩。
- 完場結果卡（1v1）：**兩位玩家**（host 同 guest）都見到兩粒英文掣 —
  **▶ Play again** 同次要嘅 **← Back to PurrStack**。
  - **▶ Play again**：host 撳＝呼叫 `purrstack_rematch` 換新 seed 並 `startBattle`；
    guest 撳如果 host 未開始，只會 toast「Waiting for the host to start.」，
    唔會 call rematch。結果卡 poll 仍然每 1.5 秒讀房，見到 `playing`＋新 seed
    就自動開新局（同以前一樣），所以 guest 唔使再撳。
  - **← Back to PurrStack**：`api.leave` 離開房間、停結果／lobby／battle timers、
    清 `battle.active`／`battle.room`、收埋 battle strip 同結果 modal，然後
    `resetGame()`＋`setOverlay('start')` 返到 PurrStack 開始卡
    （▶ Start ＋ ⚔️ 1v1 Battle），可以再開單人或新一場 1v1。
    會順手離開放大手機／全屏版面（`playing-phone`／`css-fs`／native fullscreen），
    令開始卡同開賽前一樣用得。**唔會** call `backToHub()`，亦**唔會** post
    `purrstack-hub`，所以唔會跳去 LearniTY site hub。
  - 1v1 結果卡**冇**「← Back to Hub」。`← Back to Hub` 只留喺單人 ranking 卡
    （`#overlay-hub`），行為不變。
- 檔案：`js/purrstack-battle.js` 已加入 `sw.js` CORE_ASSETS（cache v99）。

- 1v1 排行榜：`supabase/purrstack_battle_results.sql`（喺 `purrstack_battle.sql`
  之後跑，可重跑）建 `purrstack_match_results`（每局每位玩家一行 immutable
  snapshot）＋ `purrstack_battle_leaderboard` view（每人 matches／wins／
  best_score／lines／last_win_at）。`purrstack_finish_room()` 完場時寫入，
  舊 finished rooms 會 backfill；rooms 兩日後刪除亦唔會影響戰績。
  Hub Leaderboard **唔再顯示** 🐾 PurrStack 1v1 tab（單人 🐾 PurrStack 仍然喺度）。
  1v1 戰績表／SQL 同對戰玩法保留，只係唔喺公開 Leaderboard 出示；
  stale `purrstack1v1` 會 fallback 去單人 PurrStack 榜。
  未跑 `purrstack_battle_results.sql` 唔影響公開榜。

## 10.17 QuizzyKitty（Class Quiz demo，2026-11）

- 獨立 demo：`/quizzykitty-demo.html`，唔影響正式 app。基本 MC／T/F 唔需要
  登入；只有 New Vocab topic 會借用同 origin 的 Supabase session（見下）。
- **入口**：Battle tab（`battle-view`）嘅 teacher class room 卡
  （`#battle-class-entry`）下面有 **`#quizzykitty-entry`**（紫色卡，
  badge `CLASS QUIZ · DEMO`），撳 **Open QuizzyKitty →** 會喺新 tab 開
  `/quizzykitty-demo.html`（`target="_blank" rel="noopener"`）。所以老師
  開班際房嘅位置下面就直接見到；學生（class 卡隱藏時）都會見到呢張卡。
  想改成 in-app iframe 就要另加 view＋nav 規則。
- **兩種規模**（`settings.mode`，設定畫面「Players」）：
  - **👥 Class battle · 30 students**（預設）：30 個學生＝You ＋ 29 個 mock 同學，
    **老師唔計在內**（老師只係 host／projector，唔會出現喺榜）；3A／3B／4C／4D／6D，
    例如 `3A 01 Chan`…`6D 29 Pang`），每人有自己嘅貓（Ginger／Ragdoll／
    British Shorthair／Garfield），部分戴 Crown／Party Hat／Lo-Fi Headphones／
    Glasses／Sunglasses；`CLASS_ROSTER` 有齊名字、貓、飾物同 acc。
  - **🤖 Quick demo · 5**：You ＋ 4 個 bot（3A Amy／4C Ben／6D Chloe／3B Daniel）。
  - 呢個仍然係**本機示範**：29 個同學係 bot，唔係真學生連線。真 30 人手機
    入房（房碼／Supabase RPC）仍未做；`look` 欄位已經預留，之後可以直接
    塞 `profile_looks`。
- 老師按 **Start → Reveal → Next** 逐題控制；完場有 **Prize ceremony**。
- **開賽前設定畫面**（`#setup`）：Topic／Question type／Questions／Seconds each，
  設定存 `localStorage['learniTY_qk_settings']`，重新整理同「🎉 New quiz」都會保留。
  - Topic：**Mixed**（20 個 Dictation Sheet tabs ＋ 全部 New Vocab）、逐個
    Dictation topic、**New Vocab · F3／F4／F6**。`#setTopic` 用 optgroup 分組。
  - 揀 New Vocab 時多一行 **New Vocab words · pick one or two**
    （`#nvScopeRow`／`#setScope`／`#scopeSummary`）：📚 All words／🆕 Added today／
    📅 Added yesterday。可以同時撳 **Added today＋Added yesterday** 兩粒
    （`settings.scope` 而家係 array，例如 `['today','yesterday']`）；`All words`
    係 exclusive，揀咗就會清走其他。最少要留一粒；兩粒日數一齊揀會合併字庫並
    按英文＋中文去重。舊版 `settings.scope: 'today'` 會自動 migrate 做
    `['today']`。用 `created_at` 同香港日界（`hkDayKey`／`hkDayOffset`）過濾；
    只有 `nv:` topic 才顯示，Mixed／Sheet topic 會收埋。
  - **Question type 可以揀多過一種**（`settings.types` array）：
    🔤 Multiple choice、🧩 Fill the gap、✅ True / false、⌨️ Type the word。
    四個 pill 可以任意組合，**最少要留一個**（撳走最後一個會提示）。舊版
    存落嘅 `type:'mixed'` 會遷移成三種全選；舊 `types` 唔會自動加 gap，
    老師要自己揀。
  - Questions：10／15／20／25／30。Seconds each：10／15／20／30（時間到自動 reveal）。
- **題目來源**：Dictation tabs 經 gviz CSV（`parseCSV()` 同 app 一樣），
  結果連 20 個 tab 分開 cache 10 分鐘喺 `localStorage['learniTY_qk_bank_v1']`；
  New Vocab 用 Supabase REST（`new_vocab_words?select=en,zh,form,created_at`），
  token 由同 origin 嘅 `sb-*-auth-token` 讀（老師喺 tydictation 已登入就讀到
  全部年級）。Cache key 會包 scope（`nv:F4|today`），All words 就係 `nv:F4`。
  如果揀 today／yesterday 但係 0 字，會 fallback 該年級 **All words**，並喺
  `#setupNote` 寫明；All words 都冇（未登入／空）才用 33 個示範字。
  Sheet 或網絡失敗都一樣用示範字，唔會開唔到局。
- **短答（type 串字）**：學生電話有 64px 輸入框＋Submit（Enter 都交），
  交完鎖定；老師畫面係「⌨️ Students are typing…」加即時答案數。
  批改直接抄 `shared.js` 的 `answerNormalize`／`answerVariants`／UK-US
  `UK_US_PAIRS`（約 130 對＋自動 `+s`／`-ise/-ize`／`-our` 變化）入 demo，
  所以大小楷、標點、`a / b` 多答案、`color/colour`、`center/centre`、
  `travelled/traveled` 全部當對；答錯唔扣分。學生輸入框下面會寫
  「UK / US spellings both count — e.g. colour or color.」，老師 typing card
  亦有「UK / US spellings both count」。
- MC：4 個選項，干擾項優先抽同一 topic（唔夠先用示範字），每次洗牌。
- **🧩 Fill the gap**：用 Cambridge 例句做題。`api/cambridge.js` 會由
  entry 的 `<span class="eg deg">` 抽最多 6 句 `examples`；demo 用
  `decorateGapQuestions()` 揀一句含目標字（整字、大小楷唔計）嘅例句，
  將該字換成 `________`，再出 4 個選項。會接受**同一字嘅屈折變化**
  （protect→protects／protected／protecting、happy→happier、make→making、
  study→studying 等），並將該變化做正確選項，所以句子文法啱。
  Cambridge 冇例句、
  未部署 `/api` 或網絡失敗 → 該題自動變返普通中文 MC，唔會卡住。
  Start 時會顯示「Loading Cambridge sentences…」，例句有 in-memory
  cache。Demo 用 `&v=v2` call API（避開舊 URL 嘅 24h 瀏覽器/CDN cache）；
  客戶端 timeout 12s，失敗會刪 cache entry 等下次再試。API **成功**才
  回 `Cache-Control: public, max-age=86400`，400／502 一律 `no-store`
  （唔會將 timeout 的空結果 cache 24 小時）。`api/cambridge.js` 同 demo 都會
  丟走**截斷**例句（冇 `.?!` 結尾）同以 of／the／to… 等虚詞結尾嘅句子，
  避免出「The ________ of」呢類爛題；呢類情況會 fallback 中文 MC，qtype
  會顯示 **`MC · no sentence`**。Cambridge 有啲詞條（例：flea／hamster／
  woodpecker／orca）本身真係 0 句 example，呢啲一定 fallback；reluctant
  呢類有例句嘅字就會用（曾經因為 timeout／舊 cache 而 miss，已用 v2 URL
  ＋ no-store 修好）。設定畫面 Question type 下面有
  `#typeSummary`（例如 `Only Fill gap · tap another to mix` 或
  `Mix: MC · Fill gap`），Start 後嘅 note 會寫
  `Fill the gap N/M from Cambridge (others fall back to MC)`，老師一眼知
  點解有 MC 題。
- True/False：`“word” means “中文”.`，50% 機會換成另一個字嘅中文做錯句。
- 每局用過嘅英文字唔會重複，pool 用盡才會再抽。
- 計分：答對 500 + 速度最多 500 + 連續答對每題 +50（上限 +200）；
  答錯／冇答 0 分，streak 清零。Bot 喺約 1.3–9.7 秒內交答案（短答會打字）。
- **冇常駐 live leaderboard**（舊 `#board` 已刪）。每題 Reveal 會喺題目下面
  彈出 **`#roundBoard`**：
  - 頂部係綠色 answer strip：正確答案＋`✅ N · ❌ M · ⏰ K`；MC／T/F 另外
    有一行每個選項嘅人數（`.ans-dist`），例如 `apple 3 · banana 1 · …`。
  - 按分數即時重排，**分數由舊分數 count-up 到新分數**（約 720ms），
    每行有 `▲N`／`▼N`／`–` 名次箭咀；「You」行黃底。
  - 30 人時只顯示 **Top 7**，如果「You」跌出 Top 7 會喺虛線下面再補
    自己嗰行，footer 寫 `+N more players`；5 人 demo 就顯示全部。
  - 名次有變會用 **FLIP**：render 前記住 `row.offsetTop`（`lastRoundTops`），
    render 後 `translateY(舊-新)` 再 transition 返 0，所以係即刻滑去新位。
  - 動畫有 WebAudio 音效：逐行 tick、自己行升名次有上升 chime，
    全部跟 `musicOn`（🔊 掣）一齊開關。音效 context 喺 Start 手勢建立，
    唔會被 autoplay 封鎖。
  - **答完出答案一刻**會播 soundtrack `/music/correctans_quizzykitty.mp3`
    （約 1.3 秒，41K）：`playRevealSting()` 會每次 Reveal 由頭播一次，
    demo Reveal 同真房間 host Reveal 都會播；跟 🔊 一齊靜音（撳 🔇 即時
    停），轉題／開新局／完場都會 reset。學生自己部電話唔會播（避免
    30 部機一齊響），host／projector 播。MP3 唔見／播唔到時才 fallback
    去舊 WebAudio 4 音 jingle（`playRevealTone()`）。**呢個 mp3 唔入**
    `sw.js` CORE_ASSETS。
  - 學生電話 header 分數都會 count-up，隔籬 `#youDelta` 會彈 `+分數`／`▲N`。
  - Reveal 之後學生電話多一個 **`#srank`** panel：大字 `#N`＋`of 30`、
    名次移動 `▲N`／`▼N`，下面一句鼓勵字（按情況）：
    - 第 1 名而且答對：`👑 Top of the class — keep it up!`
    - 答對而升名次：`🚀 Correct — up N place(s)!`
    - 答對但名次不變：`✅ Correct — keep the streak going!`／
      `🔥 Nice one — stay sharp!`／`⭐ Great answer — keep going!`（輪換）
    - 冇答：`⏱️ Time's up — jump back in, you've got this!`
    - 答錯但升名次：`💪 Not quite, but you still moved up!`
    - 答錯：`💪 Not quite — next one is yours!`／`🌱 Every try counts…`／
      `🎯 Keep going…`（輪換）
    每題 Next 會收埋，完場會變 `#N of 30 · 🏁 Final rank — great fight!`
    （第 1 名寫 `👑 You won the class quiz!`）。320／390 都冇橫向爆版。
- **Prize ceremony（完場）**：`finish()` 開 `#trophy` 全螢幕頒獎禮（唔再係舊
  podium modal）。DOM 次序係 CHAMPION → 1ST RUNNER UP → 2ND RUNNER UP，
  但彈出次序係 **3rd → 2nd → 1st（CHAMPION 最後）**，每 1.1 秒一張
  （第一張 0.7 秒後），CHAMPION 卡最後出現時會 `scrollTop = 0`。
  每張卡有獎牌、名、分數，同用 canvas 畫嘅**該位同學隻貓**
  （`drawCat()`：4 款貓 palette、虎斑紋、耳仔、眼、鬚；支援 Crown／
  Party Hat／Lo-Fi Headphones 同 Glasses／Sunglasses／Cyber Visor）。
  30 人模式另外有 **🎓 Class photo · 30 cats**：`#trophyPhoto` 用 30 個細
  canvas 排 6 欄（窄螢幕 5 欄、可 scroll），逐隻畫返各人嘅貓。
  闊螢幕（≥760px）trophy card 變 **760px 兩欄**（左邊 Top 3、右邊全班相），
  所以 1024×768 投影機一次過睇晒；≤820px 高有 compact 貓／卡尺寸，
  ≤620px 高會收起 class photo（Top 3 嘅貓仍然見到）。
  `#confetti` 有 30 粒 CSS 彩帶（6 秒後清除）；音樂用
  `/music/trophyMusic.mp3`（volume 0.45），關閉／New quiz 會停。
  卡有 ✕、底部 **🎉 New quiz**、**📊 Analysis** 同
  **🏠 Back to Hub**（`a.trophy-hub` → `/index.html`，48px）。設定畫面
  Start 下面亦有細字 **← Back to Hub**（`.setup-hub`）。
  - **📊 Analysis（老師）**：`openAnalysis()` 開 `#analysis`，按正確率
    **由低至高**排（最易錯先），每題顯示 `% correct · % missed`、
    正確答案、進度條、`✅ / ❌ / ⏰ / total`，同最常揀錯嘅答案
    （`Most chosen wrong: … ×N`）。數據喺每次 `renderReveal()` 儲入
    `roundStats`；關閉返去頒獎禮。
  - **📕 Student review（學生）**：撳頒獎禮 **✕** 關閉時，如果
    `wrongBook` 有嘢，會彈 `#studentReview`，逐題列「You: … ⚠️ /
    Correct: … ✅」同分數／名次；撳 Done 才返設定。**🎉 New quiz 會跳過
    呢個 review**，直接返設定。錯題包括答錯同冇答，最多全部題目。
  短螢幕有 compact CSS：≤760px、≤620px、≤560px 橫向，320×568 同
  390×844 都免捲動見到頒獎禮同 New quiz。
- **背景音樂（host 都有）**：老師一撳 Start 就會喺自己部機播；因為 host
  頁面就係控制台，所以 host-only（唔落場答題）一樣有音樂，🔊 可靜音。
  `/music/quizzymusic.mp3`（2.7MB，唔入 `sw.js` CORE_ASSETS；
  第一次由 network-first SW cache）。`ensureMusic()` loop、volume **0.32**，
  喺 `startQuiz()` 手勢內即刻 `startMusic()`（避免 autoplay 被封）；
  `finish()`／`closeTrophy()` 會停。檔案缺失時 `error` listener 會 fallback
  去 `/music/battlemusic.mp3`。🔊 掣同時開關音樂同 scoring 音效。
- 老師／projector 面板同學生手機面板喺 ≥900px 並排；手機用 Teacher／Student
  tab 切換。設定畫面、round board、trophy 喺 320–1180 都 `overflowX = 0`。
- 視覺：背景 `assets/QuizzyBG.png`（pixel 場景，cover）、logo
  `assets/Quizzylogo.png`（已 crop 到圖案範圍 1360×1080，runtime canvas 由邊緣
  flood-fill 去走 off-white 底，保留字內奶白高光；header 128×102／≤420px 100×80）、
  字體 **Balsamiq Sans**（Google Fonts）。`stickers/` 係 gitignore，所以用
  `assets/` 副本。
- **主題色 echo logo**（CSS `:root`）：`--brand #1040d0`／`--brand-dark #0b2a94`
  （主掣、tabs、分數、榜分）、`--yellow #ffe040`／`--yellow-deep #d9ae00`
  （Start 掣、question type 徽章、卡片頂邊、你的榜行底色）、`--cream #fffff0`
  （卡片）、`--ink #14225c`（正文）、`--line #c9d6f7`（淡藍邊）。
  `.choice.c1`／`.sanswer.c1` 仍然用 Kahoot 藍 `--answer-blue #1368ce`；
  答題色 red `#d63b3f`、green `#0b8259` 稍為加深，令 15px 白字過 4.5:1。
  Reveal 時學生揀錯嘅選項同正確答案都會 `opacity: 1`，其餘 0.5。
- **真班際房間（2026-11 加）**：設定畫面有 **🏫 Create Room**；學生可以撳
  右上角 **🙋** 或設定下面「Student? Join a class」入房。詳見 §10.17a。
- **Type the word 首字母提示（2026-11 加，2026-11 由 Fill the gap 移過嚟）**：
  老師／host 專用，只限 `type === 'short'`（⌨️ Type the word）而且未 Reveal
  嘅問題。**Fill the gap 冇提示掣**；gap 同 fallback MC 都唔會出。老師
  `.controls` 多一粒 **💡 First letter**；撳完老師 panel（`#hintChip`）同
  demo 學生電話（`#shint`）會即刻顯示「💡 Hint: starts with P」，真班際房就
  經現有 `quizzykitty_state` poll 令每部學生電話（`#srHint`）出現同一句。
  **只會傳一個大楷字母，唔會傳完整答案**（`accept[0]`／`en` 第一個
  slash 分隔寫法）。每題只可以開一次；`nextQuestion()`／`quizzykitty_next`／
  `quizzykitty_start` 會 reset，下一題由零開始。學生電話、join UI、學生
  room overlay 都冇任何掣可以觸發。Demo 唔使 SQL；真班際房要老師跑
  `supabase/quizzykitty_type_hint.sql`（見 §10.17a）。
- 其餘「Class battle · 30 students」「Quick demo · 5」仍然係本機 bot 示範，
  方便冇 Supabase 時試玩法。

### 10.17a 真班際房間（Create Room／Join，2026-11）

- **SQL**：`supabase/quizzykitty.sql`（老師自己喺 Supabase SQL editor 跑，
  可重跑）。Tables：`quizzykitty_rooms`／`quizzykitty_players`／
  `quizzykitty_answers`（RLS enabled、冇 client policy、revoke table access）。
  RPC：`quizzykitty_create/join/start/reveal/next/finish/state/submit`。
  全部 security definer；`anon` 同 `authenticated` 可以 execute，因為房間
  靠 4 位房碼＋host key。**唔好**用 plugin／agent 跑呢份 SQL。
- **Create Room（老師）**：設定畫面（Players／Topic／Question type／題數／秒數）
  下面撳 **🏫 Create Room**：
  - 用同一套出題（包括 Cambridge gap），將 questions snapshot（連 answer／
    short accept）寫入房間；host key 只留喺老師 browser memory。
  - Lobby 顯示 4 位房碼、Copy、`n / 30 students`、學生名＋貓色點、
    **Start class battle**、**Close room**。
  - 30 個位**唔計老師**；host 唔會插入 players。
  - Start 後 host 用 `quizzykitty_state` poll 1.5 秒更新答題人數；
    Reveal／Next 行 RPC，答案由 server 計分。最後一題後 status finished，
    host 出 trophy（真學生貓）。
  - Room code 2 日後由 create 自動清走（cascade 清 players／answers）。
- **Join（學生）**：header **🙋** 或 setup 下面 link → modal：
  房碼、名、4 款貓（有登入會自動用 `profile_looks` 嘅貓／帽／眼鏡／衫）。
  `learniTY_qk_client` 存喺 sessionStorage；refresh 後用同一個 code 再 join
  會保留分數（同 client_id）。房滿 30 會 `ROOM_FULL`，已完結 `ROOM_FINISHED`。
- **學生畫面**：`#studentRoom` 全螢幕 overlay（唔影響老師 projector）：
  waiting（n students）→ question（timer／MC／T/F／短答）→ reveal
  （正確答案、自己分數、`#N of M students`＋鼓勵）→ finished（Top 3 貓＋
  final rank＋Back to Hub）。Poll 1 秒；submit 後鎖定。
- **老師畫面**：`body.room-mode` 會收埋 demo 學生電話同 tabs；host 用
  `#quizBody` 顯示題目／Reveal／Next。Reveal 用 server counts 出 answer strip
  同 `#roundBoard`（Top 7＋`+N more`），分數／名次動畫照舊；Analysis 用
  `roundStats`（每題 correct／wrong／none／top wrong）。
- **貓**：join 時傳 `p_look`（cat／hat／glasses／outfit…），host trophy
  用 `showTrophy(roomPlayers)` 畫；30 人會有 class photo。
- **首字母提示 SQL（2026-11 加）**：真班際房要老師喺 Supabase SQL editor 貼
  `supabase/quizzykitty_type_hint.sql`（可重跑；**唔好**用 plugin／agent 跑）。
  就算之前已經跑過 `quizzykitty_gap_hint.sql`，都要再跑呢份：佢會取代
  gap-only 版本，改成 Type the word。佢加 `quizzykitty_rooms.hint_on`、
  host-only `quizzykitty_hint()` RPC（只限 `type === 'short'`），並更新
  `quizzykitty_start/next/state`（`hint_letter` 只喺 `hint_on`、
  Type-the-word 問題同 question phase 回傳單一字母；gap 就算有舊
  `hint_on` 都唔會漏字母）。Canonical `supabase/quizzykitty.sql` 已包含同一套。
  未跑 SQL 時 demo 照用，真房撳提示只會顯示跑 SQL 嘅提示，房間唔會壞。
- **未跑 SQL**：Create Room 會顯示 `Run supabase/quizzykitty.sql` 提示，
  唔會整壞 demo。UI 流程用 mock RPC 測過（create→join→start→reveal→
  submit→next→finish→trophy／student podium），**未用真 Supabase 房測試**；
  老師跑完 SQL 後用兩個 browser 帳戶試最穩陣。
- 入口：Battle tab → class room 下面 QuizzyKitty 卡（badge 已改
  `CLASS QUIZ`，文案寫 Host a room／30-player demo）。卡上嘅
  **Open QuizzyKitty** 而家 call `openQuizzyKitty(event)`（`js/shared.js`）：
  - 老師 preview（`previewStudentForm()` 有 F3／F4／F6）→
    `?as=student&preview=F4`
  - 老師本人 → `?as=teacher`
  - 學生／訪客 → `?as=student`
  Demo 讀 `?as=student` 會加 `body.student-entry`、收埋老師 setup／tabs，
  顯示 `#studentEntry`（Join a class＋Back to Hub）並自動彈 join modal；
  `?preview=F4` 會用「F4 Student」做預設名、**唔會**讀老師嘅
  `profile_looks`（因為 session 仍然係老師）。所以老師 preview 撳
  QuizzyKitty 會直接見到學生 Join 畫面，唔會再出老師 setup。

## 11. New Vocab 字庫＋錯題簿（`supabase/new_vocab.sql`）

- **重複字提示（2026-11）**：老師按 Confirm 新增／修改字之前，`nvFindDuplicates()`
  會比對 **F3／F4／F6 全部 New Vocab**（英文大小楷、前後空格、連續空格唔計；
  英文空白時比中文）。如果個字已經喺 All words，會彈 `window.confirm`
  「“word” is already in F4 (All words). Add another copy?」：
  - Cancel → 唔會寫入，feedback 會講明已存在邊個年級，輸入保留
  - OK → 照樣加多一份
  只限老師帳戶（`isAdmin()`）；學生唔會見到。查詢失敗時 fallback 用畫面上
  已載入嘅 `nvRows`（當前年級），唔會阻住 Confirm。


每個年級一份**長期字庫**（F3 / F4 / F6），唔會每日清走。老師刪咗先冇。
唔好加落 `SHEET_NAMES`（否則 Word Jump／隨機 battle 會撈埋）。

- 入口：Dictation Master → **New Vocab**。老師帳戶喺呢度揀年級、加字、改字、刪字。
  英文、中文、或者兩個一齊都可以存；撳 Confirm 之後先寫入並即刻出現喺下面；兩格都空先唔畀存。
- 老師喺英文格輸入（約 0.6 秒停頓或離開格）之後，前端會呼叫 `/api/cambridge?word=`（`api/cambridge.js`），
  向 Cambridge Dictionary 英文–繁體中文詞典查意思，自動填入中文格。預設用頭幾個簡短釋義，以「；」分隔；
  下面會列出其他意思做掣，撳一下就填入，之後仍然可以人手改。已有或老師改過嘅中文**唔會**被自動覆寫；
  改現有字時要再查就撳 **Look up**。查唔到或 API 失敗都唔會阻擋 Confirm，老師可以自己打中文。
  呢個 API 只喺 Vercel 部署之後先用得（本地開 `index.html` 冇 `/api`）。
- 學生同老師可以切 **All**／**Added today**／**Added yesterday**（香港日期，睇 `created_at`），預設 **All**。
- **New Vocab 日期篩選（2026-11）**：Dictation Master 同 Purr-fect Survival 嘅 New Vocab 字庫有
  **All**／**Added today**／**Added yesterday**，預設 All；**Word Battle（1v1 同班際）只有
  All／Added today，預設 All**。「今日／昨日」係 **Asia/Hong_Kong** 日曆日，
  只睇 `new_vocab_words.created_at`（老師加字嗰日），唔會用 `updated_at`，所以今日改舊字唔會變「Added today」。
  共用 helper 喺 `js/shared.js`：`normalizeVocabDateScope()`／`vocabWordAddedOnHkDay()`／
  `filterNewVocabByScope()`；`nvPracticeRows()` 同 Purr-fect Survival 用同一套。
  `#nv-scope-yesterday` 唔再係老師專用，學生同訪客都見到（Dictation Master）。
  今日／昨日冇字時會出清楚提示，唔會開一個空 quiz／遊戲。
  Word Battle 房間會凍結所揀 scope（`vocab_scope` ＋ legacy `vocab_today`），
  因為 Word Battle 只有 All／Added today，`battleVocabScope()` 會把任何
  非 `today` 值（包括舊 `yesterday`）當 `all`。
  Purr-fect Survival 用房間 `settings.rounds[i].vocabScope`。舊房間冇 scope 一律當 All。
  **Word Battle 嘅 All／Added today、Dictation Master 同 Purr-fect Survival 都唔需要跑任何新 SQL**
  （Word Battle All／today 已經行現有 3-arg `set_battle_vocab` fallback）。
  字表／編輯器會顯示 `yesterday` 黃色 badge；如果 yesterday 範圍冇字，會提示切去
  All。儲存新字時如果 scope 係 today／yesterday，會自動切 All
  令新字即刻見到。
  練習（Listening／Recitation）只用而家個範圍入面**有英文**嘅字。
  淨係中文嘅卡會喺字表同老師字庫出現，拼寫同 Word Battle 會跳過，等老師補英文。
- 已分到年級嘅學生（顯示名稱例如 `4C 16 …` → F4，或老師下拉指定）只可以用**自己年級**嘅 New Vocab，包括 Listening／Recitation／Revision 同 Word Battle 字庫。**Unassigned** 學生（冇可用顯示名稱，或老師揀咗「—」）同**訪客**可以瀏覽／練習**全部年級**（F3＋F4＋F6）嘅新增生字，並可揀「All forms」或其中一個年級開 Word Battle。老師編輯字庫同開 battle 仍然可以揀 F3／F4／F6。Unassigned 學生喺老師 dashboard 仍然歸入 Unassigned 一組。呢個「讀全部年級」要跑 `supabase/new_vocab_unassigned_read.sql`（喺 `new_vocab.sql` 之後，可重複跑）。
- 學生進入 New Vocab 時，如果資料庫 `form` 仲係空，會用顯示名稱再 try `claim_own_form`，等 RLS（`my_form()`）可以讀到自己嗰份字庫，唔使再登入一次。老師加完字之後，已經開住 New Vocab 嘅學生會經 4 秒輪詢見到新字。
- 開住 New Vocab 會每 4 秒重新讀（`nvRefresh`），唔使再登入。老師喺編輯器輸入英／中文之後撳 **Confirm**（確認）掣，先會存入而家揀咗嗰個年級（F3／F4／F6）字庫，並即刻顯示喺下面字表；4 秒輪詢只係背景同步。空卡唔會存。刪除或清空仍然用 − 掣。如果 `new_vocab.sql`／`student_forms.sql` 未跑，Confirm **唔可以**默默失敗：編輯器上面會出現明顯提示，並列出要喺 Supabase SQL editor 按次序跑嘅檔案。
- 錯題簿：Dictation Master 嘅 **Error Book** 格，同 New Vocab 入面個掣。
  `checkAnswer` 第三次先錯就收入去（任何 Dictation 題目，包括 New Vocab）。
  喺錯題簿答對就刪走。學校帳戶登入寫 `error_book`（只可以讀寫自己）；訪客用
  `sessionStorage["error_book:guest-session"]`（只留喺呢次分頁，唔會寫上雲）。
  未登入嘅舊 key 仍然係 `localStorage["error_book:guest"]`。一有學校帳戶登入就清走呢個舊 guest key，避免共用電腦串到下一個學生。
- **錯題簿夠 10 個字：登入提醒**（`js/dictation.js`，本地，唔使 SQL）：
  - **只喺登入／載入錯題簿之後**觸發。`loadErrorBook()` 會 call
    `scheduleErrorBookLoginReminder()`（延遲 1.2 秒），再經
    `maybeNotifyErrorBook()` 出 `#eb-notice` modal。**唔會**喺
    `addErrorWord()`／`removeErrorWord()`／`changeView()` 期間彈，
    所以唔會遮住 quiz／遊戲；今次 session 儲夠 10 個要等下次登入才提醒。
  - 門檻係 **10／20／30…**（`Math.floor(count / 10) * 10`）。modal 問
    **「Clear your Error Book?」**：「You have N words saved. Do you want to
    clear them by answering correctly in the Error Book?」，有
    **📒 Open Error Book** 同 **Not now**。
  - milestone 記喺 `errorBookStorageKey() + ':notice:v2'`
    （學校帳戶 localStorage、訪客 sessionStorage、preview 分年級）。
    **v2 key 係一次性 reset**：之前已出過舊 key 嘅學生，只要而家 ≥10 字，
    下次登入都會再出一次，符合「現有 10 字用戶全部要有一個 noti」。
    撳 Not now 之後同一批字唔會再彈；跌返落 **10 以下會 reset 做 0**。
  - 如果 auth event 到嗰陣仲喺 quiz／game view，`maybeNotifyErrorBook()`
    會每 1.5 秒重試最多 6 次，等 app 返到 Hub 才出。
    `#eb-notice` z-index **10050**，低過 streak popup（10060）。
  - Error Book view **冇 Revision 分格**：一撳入去 `#eb-list` 已經列出
    所有字，再開 Revision 只會重複同一份清單，所以得返 **Listening** 同
    **Recitation** 兩個掣（`sm:grid-cols-2`）。
  - Error Book 頁面本身如果 ≥10 字，`renderErrorBook()` 會喺清單頂加
    `.eb-full-banner`（「🔔 N words waiting…」）做持續提示。
  - **Dictation 揀 topic 頁嘅 Error Book 格**有數字 badge
    (`#error-book-count`，絕對定位右上角)：0 個隱藏、1–9 個橙色、
    ≥10 個紅色（`.is-full`）。`appendDictationTile()` 收
    `{ id, count }`；`updateErrorBookTileCount()` 喺
    `loadErrorBook()`／`addErrorWord()`／`removeErrorWord()` 即時更新，
    `renderCategories()` 重畫時亦會用 `errorBook.length`，所以 quiz
    完返去會自動顯示最新數字。
  - 呢個係 app 內 modal，唔係 OS push，亦唔會寫 `friend_notifications`。
- Word Battle：topic 揀 New Vocab，再揀年級，同 **All／Added today**（預設 All；冇 Added yesterday）。
  `set_battle_vocab` 把**有英文**嘅字抄入 `battle_rooms.vocab_words`。
  全房用同一個 snapshot＋原本 seed shuffle。字數少過題數就 cap，唔會用其他 topic 補。
  中文提示有就顯示，冇就當 English-only。選咗 today 但係 0 字會 raise
  `NO_VOCAB_TODAY`，前端唔會開一個空 battle。
  房間會存 `vocab_scope`（新房只有 `'all'`／`'today'`）同 legacy `vocab_today`；
  舊房 `vocab_today = true` 當 today，其他當 All。
- SQL 順序：`login_tracking.sql` → `student_forms.sql` → battle 系列（最後加 `battle_rejoin.sql`，再跑 `battle_cat.sql` 同 `battle_round_reset.sql`）→ `new_vocab.sql` → `new_vocab_unassigned_read.sql` → `student_forms_source.sql` → `guest_tracking.sql`（獨立，任何時候跑都得；已跑過嘅舊安裝再加 `guest_tracking_prune.sql` 就有 24 小時 prune，再加 `guest_tracking_clear.sql` 先有 Admin「清除全部」）。Drive & Go! 要老師 30 人房就跑 `drive_and_go_class_room.sql`（喺 `drive_and_go.sql` 之後，可重跑）。朋友／followers／友情 streak 就跑 `friends.sql`（喺 `user_streaks.sql`、`wj_scores.sql`、`dictation_accuracy.sql` 之後，可重跑）；已跑過舊版就補 `friends_social.sql`。建議朋友就跑 `friends_suggestions.sql`（喺 `friends.sql` 之後，可重跑，冇新 table）；連勝 nudge 就跑 `friend_nudges.sql`（喺 `friends.sql`、`user_streaks.sql` 之後，可重跑）；Store／Paws 就跑 `store.sql`（喺 `user_streaks.sql`、`friends.sql`、`wj_scores.sql`、`dictation_accuracy.sql`、`drive_and_go*.sql`、`battle*.sql` 之後，可重跑）；已裝過舊版就補 `store_layers.sql`（可重跑）先可以一齊 wear 分層 items，再跑 `store_gacha.sql`（可重跑）加六件 props 同 Mystery Gacha；想多件 props 同時 equip 同新價就跑 `store_multi_props.sql`（可重跑），老師 10,000 Paws 就跑 `store_teacher_10000.sql`（可重跑），二手市場就跑 `store_market.sql`（可重跑），再跑 `store_market_announcement.sql`（可重跑）出全體 bell 公告；官方 35% 回收（65% off）就跑 `store_buyback.sql`（喺 store.sql／gacha／market 之後，可重跑）；5 款 Drive & Go! 車就跑 `store_cars.sql`（喺 store.sql 之後，可重跑）；校服／運動／水手／芭蕾 8 件 Neck & Outfit 就跑 `store_items_school_sets.sql`（喺 store.sql 之後，可重跑）；Drive & Go! 加 10 題選擇就跑 `drive_and_go_ten_questions.sql`（喺 drive_and_go.sql／class_room 之後，可重跑）；Drive & Go! Articles 第三個 topic／四閘房／Articles 雲端榜就跑 `drive_and_go_articles_topic.sql`（喺 drive_and_go.sql、agreement_topic、class_room 之後，可重跑）；Drive & Go! Indefinite Pronouns 第四個 topic／四閘房／雲端榜就跑 `drive_and_go_indefinite_pronouns_topic.sql`（喺 articles_topic 之後，可重跑；亦會保留 Articles）；host 提早 End battle 就跑 `drive_and_go_end_battle.sql`（可重跑）；class 時限（Word Battle＋Drive & Go!）就跑 `class_time_limit.sql`（可重跑）；Cozy Desk prop 就跑 `store_cozy_desk.sql`（喺 store.sql 之後，可重跑）；Victory Animations 就跑 `store_victory.sql`（喺 store.sql／cars 之後，可重跑）；Flash Sale 就跑 `store_flash_sale.sql`（喺 store.sql 之後，可重跑）；14 日 Flash Sale＋2026-11-20 全店加價 10%＋bell 公告就跑 `store_price_rise_2026_11_20.sql`（喺 store_flash_sale.sql、store_victory.sql、store_market.sql 之後，可重跑）；British Shorthair／Garfield 貓款跨裝置同步就跑 `store_cats.sql`（喺 store.sql／store_layers.sql 之後，可重跑）。每日連勝／個人頁再加 `user_streaks.sql`（獨立；建議喺 `wj_scores.sql` 之後跑，等 first practice 可以補最早 Word Jump 日期）同 `dictation_accuracy.sql`（加 `dictation_results.correct`，可獨立重跑）。Speak Flap 榜／Paws 就跑 `flap_runs.sql`，再跑 `flap_all_time_board.sql`（all-time 榜），再跑 `flap_challenges.sql`（1v1 挑戰，喺 `flap_runs.sql` 之後，可重跑）；想出「Speak Flap」bell 公告就跑 `flap_announcement.sql`（喺 `friends.sql`／`friend_announcement.sql` 之後，可重跑）。
  未跑之前，登入同其他 topic 照用；New Vocab 同 Error Book 雲端表都未建立，畫面會清楚叫老師跑 SQL（同一份 `new_vocab.sql` 亦會建立錯題簿表）。Word Battle 若已經用得，而 `new_vocab.sql` 都跑過，就再跑 `new_vocab_unassigned_read.sql`，等 Unassigned／訪客讀到全部年級字庫。`student_forms.sql` 如果係舊版（未有 `form_source`），再跑 `student_forms_source.sql`（或重跑更新咗嘅 `student_forms.sql`），先會喺資料庫清走好似 `Liu Chun Ming` 呢啲冇班別代號但被自動寫成 F6 嘅舊分類，並保護老師下拉。呢兩份後補 SQL 都可以重複跑；未跑亦唔會整壞網站：老師畫面已經會把冇班別代號嘅名稱顯示為 Unassigned，但 `my_form()`／New Vocab RLS 可能仍用舊自動分類，直到後補 SQL 跑完。

## 12. PWA（可安裝 App）＋手機／平板體驗（2026-11 加）

### 12.1 檔案
| 檔案 | 作用 |
|---|---|
| `manifest.json` | Web App Manifest。用 `.json` 而唔用 `.webmanifest`，避免 Vercel 的 MIME 問題（Chrome 接受 `application/json`）。 |
| `sw.js` | Service worker：app shell precache＋network-first。必須放喺網站根目錄，scope 才覆蓋全站。 |
| `js/pwa.js` | 喺 `window.load` 之後 `navigator.serviceWorker.register('/sw.js')`；只喺 HTTPS／`localhost`／`127.0.0.1` 執行，失敗只 `console.warn`。 |
| `icons/app-icon.svg` | 圖示來源（Ragdoll 貓，同網站 mascot 同一設計）。 |
| `icons/icon-192.png`、`icon-512.png`、`icon-maskable-512.png`、`apple-touch-icon.png`、`favicon-32.png` | 由 SVG 產生。本機冇 PIL／ImageMagick，用 `qlmanage -t -s 1024` 轉 PNG，再 `sips -z` 縮。改圖示後要重新產生呢幾個檔。 |

- Manifest 重點：`start_url`／`scope` 都係 `/`、`display: standalone`、`orientation: any`、
  `theme_color`／`background_color` `#fff9f2`、192＋512 any icon＋512 maskable。
  冇 shortcuts、冇自訂安裝 UI，亦冇處理 `beforeinstallprompt`。
- `index.html` `<head>` 有 `manifest`、`theme-color`、`color-scheme`、`application-name`、
  `mobile-web-app-capable`、`apple-mobile-web-app-*`、apple-touch-icon 同 favicon。
  呢啲 meta 唔可以刪，否則 iPhone「加入主畫面」會用錯名／圖示。
- 安裝方法：Android／桌面 Chrome／Edge 用網址列或選單的 **Install app**；
  iPhone／iPad Safari 用 **Share → Add to Home Screen**。iOS 冇得用自訂安裝按鈕，
  亦**永遠**冇 element fullscreen（Apple 限制；Word Jump／Drive & Go! 會 fallback 去 CSS 全屏）。
- 如果將來網站唔再放喺根路徑，`manifest.json` 的 `start_url`／`scope`／icons，
  同 `sw.js` 的 precache 路徑要一齊改。

### 12.2 Service worker 策略
- **Network-first**：online 一定先拿新 deploy，成功就更新 cache；斷網或 fetch 失敗才用 cache。
  非 OK response（例如死 server／captive portal 回 5xx）都會 fallback 去 cached `/index.html`，
  確保 app shell 仍然開得返。唔好改成 cache-first，否則老師 push 完會見到舊版。
- `CACHE_NAME` 而家係 `learnity-pwa-v98`。改 `CORE_ASSETS` 清單或者 offline 行為時**一定**要 bump
  （例如 `v99`），`activate` 會刪走其他 `learnity-` 開頭的舊 cache。
- `CORE_ASSETS` 有 25 個：`index.html`、manifest、4 個圖示、
  18 個功能 JS＋`js/pwa.js`。加新 `js/xxx.js` 時要同時加落 `sw.js`，
  否則第一次 offline 開會少一個檔案。
- 只快取同源靜態檔，以及 allowlist 的 CDN：`cdn.tailwindcss.com`、`fonts.googleapis.com`、
  `fonts.gstatic.com`、`cdn.jsdelivr.net`（Supabase JS）。
- **唔快取**：`/api/`（Cambridge 查字）、`/sw.js` 自己、`/favicon.ico`、任何 `*.supabase.co`
  （auth／資料要即時，亦唔應該落 cache）。
- 因為 `skipWaiting()`＋`clients.claim()`，新 SW 會即刻接管；如果部署後仍然見到舊版，
  關閉所有 app 分頁再開，或者喺 browser 度 hard refresh 一次。
- 本機測試：`python3 -m http.server` 開 localhost 就用得 SW（HTTPS 或 localhost 才註冊）。
  測試 offline：先 online 開一次等 precache 完成，再停 server／轉 offline 後 reload，
  應該仍然見到 login／hub、`DG`、Fredoka 字體。`file://` 開 `index.html` 唔會有 SW，但網站照用。

### 12.3 手機／平板版面（2026-11）
- Viewport 有 `viewport-fit=cover`；`#app` 同 `#login-view` 的 padding 加埋
  `env(safe-area-inset-*)`，所以 installed PWA／瀏海機／橫向時內容唔會貼住 notch 或 Home indicator。
- **Tap target 最少 44px**（Apple HIG／WCAG 2.5.5）：
  `#auth-btn`、所有 view 的返回掣（`.nav-back`，HTML 已加 class）、
  Word Jump 工具列（`#wj-toolbar` 的 button／select）、
  同埋遊戲內細 pill（`#wj-fs-enter`／`#wj-exit-fs`／`#wj-re-btn`／`#wj-tilt-fs`）。
  Drive & Go! 的 `#dg-fs-btn` 為咗唔撐大 61px HUD 而保持細 pill，
  但用 `::after` 加大透明 hit area，唔好刪。
  加新返回掣或工具列按鈕時要跟呢個規則，唔好只靠 `py-2 text-sm`（實際高度會得 36px）。
- 對比度：`.btn-paw` 背景用 `#e8590c`（白字過 3:1 大字門檻；原本 `#ff922b` 只有 2.2:1）；
  Hub 的 Start Quest 用 `bg-green-600`；`#login-view .text-orange-600` 同
  `#app .speech-bubble.text-orange-600` 用 `#c2410c`；`text-gray-400` 在 app／login 內
  覆寫成 `#6b7280`（原本 2.5:1）。呢幾個 override 喺 `index.html` `<style>` 內，
  用 id／雙 class specificity 壓過 Tailwind runtime CSS。
- `#login-view` 有 `role="main"`（未登入時 `<main id="main-container">` 係 hidden，
  冇呢個 landmark Lighthouse 會扣分）；`<meta name="description">` 亦已加。
- 實測尺寸：375×667、390×844、430×932、768×1024、1024×768、844×390，
  login／hub／grammar／revision／Drive & Go! 設定／dictation／battle／wordjump
  全部 `overflowX = 0`，冇橫向爆版；返回掣、工具列、Word Jump 細掣全部 ≥ 44px。
- Lighthouse（localhost，login 同 guest hub）：Accessibility／Best Practices／SEO 全部 1.0。
- 已知限制：`canvas` 內容喺 OpenCode browser 截圖會空白（要 `toDataURL()` 轉 `<img>`），
  同 PWA 無關；iPhone Safari 的瀏覽器 bar 喺 standalone 以外仍然存在，
  要 Add to Home Screen 才會消失。

### 12.4 底部 tab bar（2026-11 加）

手機同 iPad 用 Instagram 式固定底欄，**七個 tab，次序固定**：

| Tab | Icon | 開啟 view | Active 範圍 |
|---|---|---|---|
| Home | 🏠 | `hub-view` | hub、grammar 系列、my-records、leaderboard |
| Dictation | ✍️ | `home-view` | home、sub-category、word-list、quiz、error-book |
| Jump | 🦘 | `wordjump-view` | wordjump |
| PurrStack | 🐾 | `purrstack-view` | PurrStack 遊戲（見 §10.16） |
| Battle | ⚔️ | `battle-view` | battle |
| Store | 🛍️ | `store-view` | store |
| Me | 🐱 | `profile-view` | profile（個人頁，見 §12.6） |

- 七格：`grid-template-columns: repeat(7, 1fr)`。實測 390×844 每格 54px、字 11px；
  320×568 每格 44px、字 9px（`Dictation`／`PurrStack` 仍然一行，冇 overflow）。
  320px 的 44px 剛好等於最低 tap target，視覺會比六格密。
- PurrStack tab 用 `openPurrStack()`：第一次撳才把 iframe 的 `data-src`
  載入 `vocab-tetris-demo.html`，再 `changeView('purrstack-view')`。
- Markup 係 `#app` 最尾（`</main>` 之後）的 `<nav id="bottom-nav">`；七個
  `[data-nav-view]` button 直接 call `changeView(...)`，所以每個 tab 永遠返到該區根頁。
  冇 Admin shortcut。Active tab 用深橙（`#c2410c`，11px 字過 4.5:1）＋底線；`updateBottomNav()`
  會設 `aria-current="page"`。
- 舊嘅 **Error** tab 已換成 **Me／🐱**（個人頁）。Error Book 冇消失：Hub 的
  Error Book 卡、Dictation 版面同個人頁左下角嘅「📕 Error Book」掣都入到
  `error-book-view`；打開 Error Book 時 bottom bar 仍然會出，active tab 係 Dictation。
- CSS 喺 `index.html` `<style>` 的 `/* ---- Bottom tab bar ---- */`：
  `position:fixed`、`z-index:900`、56px 高 tab、`env(safe-area-inset-bottom)`、
  半透明白底＋blur。內層 `.bottom-nav-inner` 在 iPad／桌面固定 **max-width 720px
  居中**，唔會變成左邊 rail。`#app` 用 **`min-height:100%`**（唔係 `height:100%`），
  所以 content 長過 viewport 時 padding-bottom 會喺內容之後，最後一張卡唔會被
  fixed bar 蓋住。`body.has-bottom-nav #app` 加
  `padding-bottom: calc(4.5rem + env(safe-area-inset-bottom))`，實測最後一張卡
  底部距離 nav 頂約 **14px**（390×844、768×1024、844×390、320×568）。
- 顯示規則（`js/shared.js`）：
  - `NAV_TABS`（6 個 root view）、`NAV_HIDDEN_VIEWS = ['quiz-view',
    'drive-and-go-view', 'admin-view']`。
  - `navTabForView(viewId)` 決定 active tab；grammar 樹／records／leaderboard
    都 highlight Home；`error-book-view` highlight Dictation；`profile-view`
    highlight Me。
  - `navShouldShow(viewId)`：上面三個隱藏 view 唔出 bar；`wordjump-view`
    喺 intro／pause／game-over **同 windowed 遊玩中都出 bar**，只有
    `WJ.fsOn()`（原生全屏或 CSS 全屏）時收埋。windowed 時頁面會 scroll，
    `WJ.revealStage()` 會將成個 stage（連左右方向 pad）拉到 bar 之上；
    `battle-view` 只在 lobby／result／class 出，
    `waiting`／`play` 進行中會收埋（避免蓋住計分板／輸入）。
    `class` 係老師嘅班際直播板（`battleRenderClassHost()` 只俾 host／老師），
    保留 bar 方便老師一撳返 Home；學生喺 `waiting`／`play` 仍然收埋。
    Word Jump 每次 start／stop／pause／restart／gameOver 同全屏切換都會 call
    `WJ.updateNav()` 同步 bar。
  - `currentView` 喺 `changeView()` 更新，之後 call `updateBottomNav()`；
    `showApp()`／`showLogin()` 亦會更新（未登入一定冇 bar）。
  - Battle 面板切換經 `battleShowPanel()` 寫 `window.navBattlePanel` 再
    call `updateBottomNav()`。**加新 battle 面板時要記住呢步**，否則 bar
    可能喺進行中仍然出現。
  - 進行中 bar 收埋時，`#battle-back-btn`（top Back to Hub）會自動顯示返；
    bar 出現時 CSS `body.has-bottom-nav #battle-back-btn { display:none; }`
    收埋佢。呢個係「bar 或 back 掣，任何時候都有一個出口」的做法。
- 重複的頂層返回掣已移除：`grammar-view`、`home-view`、`sub-category-view`、
  `error-book-view`、`my-records-view`、`leaderboard-view` 的 Back to Hub／Topics。
  **保留** section 內的 breadcrumb（sentence structures → grammar、detail → list、
  tenses → revision、tense list → tenses、word list → activities），以及
  quiz／Word Jump／Admin／active battle 的退出掣。因為 bar 已提供根頁導航，
  移除的只係重複的根頁返回。
- 加新 view／tab 時：
  1. 如果係新 tab，`NAV_TABS`／`NAV_HIDDEN_VIEWS`／`navTabForView()` 同
     HTML button 要一齊改（而家固定 5 格，唔好加到 6 格以上）。
  2. 新 view 預設會出 bar；如果係全屏遊戲或需要沉浸，加入 `NAV_HIDDEN_VIEWS`，
     並確保該 view 有自己嘅退出掣。
  3. `sw.js` 的 `CORE_ASSETS` 唔使改（呢個改動冇新 JS 檔）。
- 實測（iframe 載入真 `index.html`，模擬登入後量度）：320×568、375×667、390×844、
  430×932、768×1024、1024×768、844×390 全部 `overflowX = 0`；tab 高度 56px、
  nav 高度 58px、iPad／橫向內層 720px；lobby／result／class／profile／error-book 出 bar，
  wordjump 喺 intro／pause／game-over 同 windowed 遊玩出 bar（只有全屏收埋），
  waiting／play／quiz／admin 收埋；`#app` 底部 padding 72px
  （bar 58px ＋ 14px 空隙）。320px 時 header 會縮細 wordmark、收埋副標題同減
  Logout padding（`@media (max-width:360px)`），避免橫向爆版。
- **🔔 通知鐘 header 排版（2026-11）**：`#notif-btn` 放喺 `#auth-area`，
  ≤430px 時 wordmark 1.75rem、auth gap 4px、bell 44px、Logout padding
  0.1rem；≤380px wordmark 1.5rem；≤345px auth 控制項會 wrap 落 wordmark
  下面。實測 320／360／375／390 都唔會橫向爆版，bell 同「TY」有
  5–20px 空位（390 約 14px）。

### 12.5 每日練習連勝（streak）＋補救卡

鼓勵學生每日做一次練習：連續嘅香港日曆日會有火（flame）數量，第一次做完當日
練習會彈 **「You made it!」** 卡，之後同一天再完成唔會再加。學校 Google 帳戶
經 Supabase 跨裝置同步；訪客同老師 preview 只用 browser session。

- **計法**：`hkDayKey()`（`Asia/Hong_Kong`）做日界。`recordDailyPractice(source, options)`
  （`js/shared.js`）只喺 `state.last !== 今日` 時寫入：
  - 上次係**昨日** → `count + 1`（連勝繼續）。
  - 斷咗 1 日或以上，而 `state.count > 0` 且 `gap - 1 <= repairCards` → **唔會再自動扣卡**。
    `recordDailyPractice()` 會出 `#streak-repair-prompt`（「Keep your streak?」）問學生：
    「🛟 Use N repair card(s)」定「Start a new streak」，尚未選擇前 streak state
    完全唔會改。撳 Use 先會 `cards -= gap - 1`、`count + 1`，再出正常
    「You made it!」卡（寫「Repair card used」同剩幾張）；撳 Start a new streak
    就 `count = 1`、卡數不變。**count 已經係 0（例如 backfill 嘅舊 streak）
    就唔會問亦唔會用卡**，直接由 1 重新開始，補救卡保留。
  - 漏做日數多過手上補救卡 → **唔會**浪費卡，`count = 1` 重新開始。
  - 從未做過 → `count = 1`，`cards` 預設 **3**。
  - 同一天再 call → `{ extended:false }`，唔彈卡、唔改數。
  - `best` 永遠係歷史最高，斷連勝都保留；badge 只顯示當前火數。
  - 補救卡**每月 3 張**（香港月）。餘額喺新一個月第一次讀 streak 時自動
    重置做 3；同一個月用晒就唔會再補，直到下個月。月份由
    `state.last`（最後練習日）推斷，唔使新 SQL 欄位。
    `refreshRepairMonth()` 喺 `readStreakState()`、`mergeStreakStates()`
    都會套用，所以跨裝置／舊 cloud row 都會同步返 3 張。
  - 未做今日但仲可以用卡補救時，badge 仍然顯示舊火數（`pendingRepair`）；
    冇卡再斷就顯示 0。`showStreakInfo()` 會講「finish today to spend N cards」。
- **邊啲完成會計**（全部經同一個 hook，**出咗結果畫面之後**才彈卡）：
  - Dictation `finishQuiz()` → `recordDailyPractice('Dictation', { delayMs: 700 })`
    （call 喺 `window.lastFinalView = finalView` 之後）。
  - Word Jump 單人 `WJ.gameOver()` → `'Word Jump'`（call 喺 `WJ.setOverlay(...)` 之後）。
  - Word Jump Challenge `WJC.showResults()` → `'Word Jump'`（全房完賽先計；
    中途跌倒唔會打斷比賽畫面）。
  - Drive & Go! `DG.finishPlayer()` → `'Drive & Go!'`（Solo／多人，call 喺
    `showSoloResults`／`showMpOwnResults` 之後）。
  - Word Battle `battleFinishLocal()` → `'Word Battle'`（call 喺
    `await battlePoll()` 之後；**只計 1v1，`mode === 'class'` 班際房完全唔計**，
    因為班際房可以包括冇答過題嘅學生）。
  - PurrStack 單人 → `'PurrStack'`：`js/shared.js` 嘅 `notePurrStackPractice()`
    喺 `submitPurrStackScore()` settle 之後一定 call（`{ delayMs: 800 }`），
    即係睇完 review／rank 卡之後；guest／老師 preview／上傳失敗都照計一次。
    開局、中途離開、Top 7 peek 都唔會 call。
  - PurrStack 1v1 → `'PurrStack'`：`vocab-tetris-demo.html` 嘅
    `showBattleResult()` 出 win／lose／draw 結果卡之後，same-origin post
    `{ type:'purrstack-practice' }` 俾 parent，由同一個
    `notePurrStackPractice()` 記錄。「You are out. Waiting for the result…」
    同 1v1 都**唔會** post `purrstack-score`（唔會寫單人榜）。
  - 只有**完成**先計，開始／中途離開唔計。加新遊戲喺完成位 call 同一個 helper，
    並盡量喺結果 DOM 出現之後才 call。
- **持久化 / 跨裝置**：
  - 學校帳戶：Supabase `user_streaks`（`supabase/user_streaks.sql`，老師要自己喺
    SQL editor 跑一次；可重跑）。每 user 一行：`streak_count`、`streak_best`、
    `last_practice_date`、`repair_cards`、`first_seen`、`recent_days`。
    `recent_days` 係最近 14 個香港練習日（JSON array），用嚟畫 Me 頁 7 日圓點。
    RLS：select 公開（同 `dictation_results` 一樣，等 Hub 連勝榜讀得到），
    insert／update 只准 `auth.uid() = user_id`，冇 delete policy。
  - 登入時 `showApp()` 會 call `loadCloudStreak()`：讀 cloud row，同本機 mirror
    合併（較新 `last` 為準；同日取 max count/best、min cards、最早 `first_seen`），
    再寫返 localStorage。新裝置第一次登入會等 cloud 合併完才計數，避免當成新生。
  - 每次 record 會 fire-and-forget upsert 上 cloud；失敗只 `console.warn`，
    本機 mirror 照用。SQL 未跑時全部功能照用，只係唔會跨裝置。
  - `supabase/user_streaks.sql` 最後有一段可重跑 backfill：由
    `dictation_results`／`wj_scores`／`drive_and_go_solo_scores`／
    `drive_and_go_multi_scores`／`battle_rooms.finished_at` 抽香港練習日，
    （有嘅話）亦會讀 `purrstack_scores` 同 `purrstack_match_results` 嘅
    `created_at`，
    計連續 run，寫入 `streak_count`（最新一段；**只限最後練習係今日或昨日，
    否則寫 0**）、`streak_best`（最長一段）、`last_practice_date` 同
    `first_seen`。**唔會扣補救卡**，亦唔會用舊歷史覆蓋較新嘅 row；
    舊學生嘅已斷 streak 只保留 `best`，當前顯示 0，第一次再練習由 1 開始。
    Word Battle 只計 1v1（`coalesce(mode,'duel') <> 'class'`），班際房完全唔計。
    PurrStack 兩張表都係有 run 先有 row，所以 solo／1v1 完成都會計。
  - 本機 mirror key：`localStorage['learniTY_streak:user:<uuid>']`（學校帳戶）、
    `sessionStorage['learniTY_streak:preview:<form>']`（老師 preview）、
    `sessionStorage['learniTY_streak:guest']`（訪客，下一個同學唔會繼承）。
  - 記錄格式：`{ last:'YYYY-MM-DD', count, best, cards, firstSeen }`。
- **UI**：
  - Header `#auth-area` 最左邊有 `#streak-badge`（🔥 + `#streak-count`），
    min 44px tap target。`updateStreakBadge()` 喺 `updateAuthUI()`、`showApp()`、
    `loadCloudStreak()`、`recordDailyPractice()` 後更新。0 火時灰色；有火時火苗
    輕微擺動（`prefers-reduced-motion` 會停）。
  - 撳 badge → `showStreakInfo()` 用 mascot bubble 講今日做咗未／仲有幾多日／
    要唔要用補救卡。
  - **觸覺＋音效回饋**：`showStreakPopup()` 喺 `count > 1`（連勝延續）時會
    1. 播 `playStreakChime()`（WebAudio，軟「咚」一聲：240→120Hz sine
       ＋520Hz 小鈴，總長 <0.3s，音量約 0.18／0.06）；
    2. `navigator.vibrate([70,40,70,40,130])`（Android／Chrome）；
    3. 加 `.haptic` class 落 `.streak-popup-card`，播 `streakHaptic` 0.5s
       左右搖一下（`prefers-reduced-motion` 會停）。
    第一次生火（count 1）三樣都唔會做。
    **iPhone Safari 冇 `navigator.vibrate`**，所以「咚」聲＋搖一下就係
    iPhone 上嘅實際回饋。`streakAudio()` 喺第一次 pointerdown
    （`unlockStreakAudio`）建立／resume AudioContext，令之後
    game-over（冇直接手勢）都出得到聲；被 browser 阻擋就靜靜跳過。
    老師帳戶（`isAdmin()`，唔計 preview）會喺卡底多一行細字，寫
    「Vibration API available — phones only」或
    「No web vibration here (iPhone Safari does not support it)」，方便診斷
    點解喺電腦／iPhone 感受唔到。Android 亦要系統「震動／觸感回饋」開啟，
    省電模式可能會靜靜跳過。
  - 「You made it!」卡係 `showStreakPopup()` 動態建立嘅 `#streak-popup`
    （`z-index: 10060`），有 backdrop、`role="dialog"`、Esc／backdrop 都可以關，
    標題固定 `You made it!`，下面顯示 `🔥 N day(s)`、鼓勵句、`🛟 N repair cards
    left`、用卡時 `🛟 N repair card(s) used`、來源（例如 `DICTATION COMPLETE`）
    同 `Keep going!` 掣。`streak-popup-btn` 最少 48px 高。
  - 全屏遊戲（Word Jump／Drive & Go!）彈卡時，`streakPopupHost()` 會將卡放入
    `document.fullscreenElement`（原生全屏只 render 該 subtree），並且
    `stopPropagation()`，唔會當成轉向／射擊輸入。
  - 橫向短螢幕（`orientation: landscape` 且 `max-height: 480px`）有 compact CSS：
    flame／字級／padding 縮細，卡高約 250px，844×390 免捲動。其他情況
    `.streak-popup-card` 有 `max-height: calc(100dvh - 2rem); overflow-y:auto`
    做最後防線。
- **窄螢幕 header**：≤480px 時 `#auth-nickname` 收埋；≤360px 再縮細 wordmark、
  收埋副標題同減 Logout padding，避免 brand＋🔥＋Logout 橫向爆版。學生名仍然
  喺 records／leaderboard／admin 見到。實測 320、375、390、430 全部 `overflowX = 0`。
- **改動提示**：想改預設卡數改 `STREAK_DEFAULT_CARDS`；想「斷一日唔清零」
  改 `recordDailyPractice()` 嘅 repair 條件；想轉用其他持久化要同時改
  `loadCloudStreak()`／`saveCloudStreak()`。想加「連勝 7 日」獎勵，喺
  `recordDailyPractice()` 收到 `count` 之後加（只喺 `extended:true` 時做）。

### 12.6 「Me」個人頁（`profile-view`）

底部第 5 個 tab 由 Error 改成 **Me／🐱**，開啟 `#profile-view`（`js/profile.js`）。
Error Book 仍然可以經 Hub 卡、Dictation 版面同個人頁嘅「📕 Error Book」掣進入。

- **顯示內容**：
  - 學生名（Google `full_name` 或電郵 local-part）＋電郵；preview 顯示年級；
    訪客顯示 `Guest`。
  - 當前連勝日數、最佳連勝、剩餘補救卡、今日做咗未／仲有幾多日到期。
  - **Last 7 days**：7 個圓點（今日同之前 6 日），`recent_days` 有嗰日就變橙，
    今日多一圈 outline；下面寫 `3 / 7 days`。≤360px 圓點縮到 24px，
    320px 都唔會橫向爆版。
  - **Dictation quizzes**：做過幾多次（`dictation_results` 的 exact count）。
  - **Average accuracy**：`sum(correct) / sum(total)`，顯示整數 `%`。
    舊 `dictation_results` row 冇 `correct`（NULL）會跳過；如果全部舊 row
    都冇，顯示 `—` 同「Accuracy starts from new quizzes」。未跑
    `supabase/dictation_accuracy.sql` 時查詢會 fallback，顯示 `—` 同提示。
    超過 1,000 次時只抽最新 1,000 次計。
  - **Word Jump best**：`wj_leaderboard` 的個人最佳（冇就用 `wj_scores` 最高分）；
    hover 有 words／height。訪客／preview 用 `wj_best`。
  - **First practice**：`user_streaks.first_seen`，意思係**第一次完成練習**
    （唔係第一次登入）。第一次 `recordDailyPractice()` 才寫入；未做過就顯示
    `Not yet`。新 row 會先同最早 `dictation_results`／`wj_scores` 比較，
    所以舊學生都補到最早做功課日期。格式 `13 Nov 2026`（香港時區）。
  - 底部有 Error Book、My Records、Leaderboard 掣；訪客會收埋後兩者。
- **My Records 次數統計（2026-11）**：`#my-records-stats` 兩張卡顯示
  **🦘 Word Jump runs**（`wj_scores` exact count）同
  **🏎️ Drive & Go races**（`drive_and_go_solo_scores` ＋
  `drive_and_go_multi_scores` counts 相加）。即使 Dictation 冇記錄都會
  顯示；未跑 SQL／table 缺失就顯示 `—`。
  - **💛 Friends 卡**（`#profile-friends-card`，見 §12.7）：學校帳戶先見到，
    可以輸入同學學校 email add friend、睇 Friends／Following／Followers、
    撳人哋名去對方 profile，同埋睇 mutual friend streak `💛🔥 N`。
    朋友 profile 會用同一個 `profile-view`，有 Follow／Following 掣同
    「Back to my profile」。
- **資料來源**：學校帳戶讀 cloud；訪客／preview 讀 `dict_history_guest`／
  `dict_history:preview:<form>` 同 `wj_best`。雲端暫時失敗時顯示 `—` 同
  一句提示，唔會令個人頁爆。
- **老師 dashboard**：Admin「Student Logins」每行加 `🔥 N days`（用
  `streakCurrentCount()` 計 effective current streak；hover 顯示 best／last），
  另外有一行細字 `best N · last 3 days ago`（`hkRelativeDay()`：Today／
  Yesterday／N days ago），手機都睇到。
  stats 由 3 格變 4 格，加「Active Streaks」（直接由 `user_streaks`
  計，唔靠 login 名單，所以名單載入失敗都仍然準）。卡片右上角有
  **Last login／🔥 Streak** 排序掣（`setLoginAdminSort()`，記住喺
  `localStorage['learniTY_login_sort']`，Refresh 後保持）；Streak 模式
  按 effective current streak → best → 名排，再按年級分組。
  `loadLoginAdmin()` 會一齊讀 `user_streaks`；未跑 SQL 時該格顯示 `—`，
  login 名單照出。
- **Hub Leaderboard**：新增 **🔥 Streaks** tab，顯示 top 10 當前連勝。
  用 `streakCurrentCount()` 過濾已斷兼冇卡補嘅 row；排序 current desc →
  `streak_best` desc → 名。學生睇平坦名單，自己嗰行有 `(you)`＋ring；
  如果排 11 名或以外，榜下面會多一張 **Your rank: #N** 卡。
  老師按年級分組。未跑 `user_streaks.sql` 或未有公開 select policy 時
  顯示提示／空榜。
- **開啟方式**：`changeView('profile-view')` 會 call `loadProfile()`，
  先畫本機／session 數字，再 `await loadCloudStreak()` 和
  `dictation_results`／`wj_leaderboard` 更新。`currentView` 已離開 profile 時
  遲來的 response 會直接丟棄。
- **SQL**：需要 `supabase/user_streaks.sql`（連勝／補救卡／first_seen）
  同 `supabase/dictation_accuracy.sql`（`dictation_results.correct`，平均正確率用）。
  Dictation 統計用返現有 `dictation_results`（§5），Word Jump 用返
  `supabase/wj_scores.sql`。未跑 `user_streaks.sql` 時個人頁照開，只係
  first practice 只計本機、連勝唔跨裝置；未跑 `dictation_accuracy.sql`
  時平均正確率顯示 `—`，其他照用。
- **可選 cleanup（只係文件參考，唔會自動跑）**：如果將來要刪 2026-11-13
  老師帳戶嗰條測試 quiz，可以喺 Supabase SQL Editor 跑下面段 SQL。
  **唔好隨便跑**；如果老師之後再做過練習，skip `update user_streaks`
  部分，避免清走新進度。**跑完之後，刪走呢段 SQL（2026-11 決定）。**

```sql
-- Delete the 2026-11-13 teacher test quiz (New Vocab / recitation, 4/4).
delete from public.dictation_results
where user_id = '3c922ca5-ab23-4a2b-8d05-22bcf4f0ae60'
  and created_at = '2026-11-13T08:29:57.305707+00:00';

-- Restore the teacher's pre-test streak (4 days, ended 2026-11-12, 3 cards).
-- Skip this update if the teacher has practised since the test.
update public.user_streaks
set streak_count = 4,
    streak_best = 4,
    last_practice_date = '2026-11-12',
    repair_cards = 3,
    recent_days = '["2026-11-09","2026-11-10","2026-11-11","2026-11-12"]'::jsonb,
    updated_at = now()
where user_id = '3c922ca5-ab23-4a2b-8d05-22bcf4f0ae60';

-- Check the result.
select user_id, streak_count, streak_best, last_practice_date, repair_cards, recent_days
from public.user_streaks
where user_id = '3c922ca5-ab23-4a2b-8d05-22bcf4f0ae60';
```

- **實測**：320、375、390 profile 卡同 7 日圓點全部 `overflowX = 0`
  （≤360px 圓點 24px）；Error Book 掣 44px 高；guest 隱藏
  My Records／Leaderboard；🔥 Streaks 榜用假 row 測過排序／過濾（斷 8 日
  + 3 張卡唔入榜，斷 3 日仍然入）同 Top 10 以外嘅 **Your rank: #12** 卡；
  Admin Student Logins 第 4 格「Active Streaks」、每行 `🔥 N days`＋
  `best · last` 細字、Last login／🔥 Streak 排序（按連勝／登入時間）用假
  data 測過；320 admin 亦 `overflowX = 0`（順手加咗 Grammar admin 按鈕
  `flex-wrap`）。平均正確率用 guest 3 個 quiz（220/300）測到 **73%**；
  未跑 `dictation_accuracy.sql` 時真學生 profile 顯示 `—` 同提示，唔會壞。
  Lighthouse（guest profile）Accessibility／Best Practices／SEO 全部 1.0。
  未用真實 Gmail 帳戶 + live `user_streaks` row 測過。

### 12.7 朋友、Following／Followers、友情 streak（`supabase/friends.sql`）

- **模型**：`friend_follows` 係**單向 follow**。你 follow 人 → 對方喺你
  「Following」；對方 follow 你 → 佢喺你「Followers」。兩邊都 follow 就係
  **朋友（mutual）**。冇 friend request／accept，一撳 Follow 即生效。
- **表**：
  - `friend_follows(follower_id, following_id, created_at)`，primary key
    `(follower_id, following_id)`，`check (follower_id <> following_id)`。
  - `friend_streaks(user_a, user_b, count, best, last_day, updated_at)`，
    `user_a < user_b`（canonical pair），只由 security definer RPC 寫。
- **RLS**：
  - `friend_follows`：只可以 SELECT 同自己有關嘅 row；INSERT 只准
    `auth.uid() = follower_id`；DELETE 准 follower 或 following（unfollow／
    remove follower）。
  - `friend_streaks`：只可以 SELECT 自己喺 pair 入面嘅 row；冇 client
    INSERT／UPDATE policy。
- **RPC**（全部 `security definer`，只 grant `authenticated`）：
  - `follow_friend(p_user_id)`／`unfollow_friend(p_user_id)`／
    `remove_follower(p_user_id)`。
  - `friend_overview()`：回傳同自己有連結嘅 user（nickname、form、
    following、follows_me、mutual、friend_streak、friend_best）；nickname
    由 `student_logins` 或 email local-part fallback，**唔會**回傳 email。
  - `find_friend(p_email)`：**只限 exact email**，回傳 user_id／nickname／
    form／following／follows_me；唔可以列舉學生。用嚟「Add friend」。
  - `friend_public_profile(p_user_id)`：回傳對方 nickname、form、
    `recent_days`、daily streak／best、first_seen、dictation count／平均
    正確率、Word Jump best、following／follows_me、同你嘅 friend streak。
    只回傳共享學習數據，冇 email。
  - `bump_friend_streaks()`：當**雙方** `user_streaks.last_practice_date`
    都係今日（HK）時，為每個 mutual friend 更新 `friend_streaks`：
    上次係今日 → 唔變；上次係昨日 → +1；斷日 → reset 1；`best` 取 max。
    如果 `last_day` 已經唔係今日／昨日，前端顯示 0。
- **前端**：
  - `js/shared.js` `saveCloudStreak()` upsert 成功後會 fire-and-forget
    `bump_friend_streaks`；`js/profile.js` `profileLoadFriends()` 載入時
    亦會 call 一次，等双方都做咗今日練習時可以補上。
  - 「Me」頁新增 **💛 Friends** 卡（`#profile-friends-card`）：
    只有 **Following／Followers** 兩個 count 掣（冇 Friends count）；
    **預設只顯示數字**，撳邊個先開 `#profile-friend-list-panel` 顯示該名單
    （再撳 ✕ 收埋）。名單有 **搜尋**（名／form）同 **排序**
    （Name A–Z／Friend streak／Not practised first）。
    School email 輸入＋ **Add friend** 仍然喺 count 下面。每行顯示 form、
    `✅ today／⏳ not yet today` 同 mutual friend streak `💛🔥 N`，
    撳一行去 `openFriendProfile(user_id)`。
  - 朋友 profile 用同一個 `profile-view`：`loadFriendProfile()` 讀
    `friend_public_profile`，顯示對方 daily streak、7 日圓點、best、
    dictation 次數／平均正確率、Word Jump best、first practice、
    「Friend streak」格＋banner，同 **Follow／Following** 掣。
    另外有 **👥 Connections** 卡（`#profile-social-card`）：
    對方嘅 Following／Followers 數量，撳入去先開名單，名單同樣有
    搜尋／排序；撳名可以再去嗰個人 profile 再 Follow。
    `friend_social(p_user_id)` 提供對方嘅 following／follower rows。
    未跑 `friends_social.sql` 時 counts 會顯示 `—`，下面有
    「Connections need the teacher to run supabase/friends_social.sql…」提示。
    `profileShowOwn()` 返自己 profile（底部 Me tab 亦已改為 call 佢）。
  - **Back 掣**：朋友 profile 頂部 `#profile-back-own` 係 **sticky**，
    會跟來源顯示 **Back to Leaderboard／Back to Word Jump／Back to profile／
    Back to my profile**。`openFriendProfile()` 用 `profileBackStack` 記住
    去過邊個 profile／邊個 view；`profileBack()` 返上一個 context。
    由 Friends／Connections 名單入去，返去會自動開返同一個名單
    （`profileReopenListKind`／`profileReopenSocialKind`）。
    `openFriendProfile()` 亦會 `profileScrollToTop()`，所以一入去就見到
    Back 掣。**注意**：之前 back 掣個 id 寫錯咗做 `profile-friend-back`，
    而家已改返 `profile-back-own`，所以會真正顯示。
  - Guest／老師 preview：Friends／Connections 卡同朋友 profile 全部隱藏；
    唔會寫 follow／friend streak。未登入／未跑 SQL 都唔會壞，Me 頁顯示提示
    「Run supabase/friends.sql…」。
- **朋友列表今日練習狀態**：`friend_overview()` 回傳 `practiced_today`
  同 `last_practice_date`；Following／Followers 每行顯示 `✅ today` 或
  `⏳ not yet today`。
- **通知（2026-11）**：`friend_notifications`（`follow`／`like`）＋
  `friend_notification_feed()`／`unread_notification_count()`／
  `mark_notifications_read()`。
  - Header `#notif-btn` 🔔 有 unread badge；`showApp()` 每 60 秒更新，
    `updateAuthUI()` 亦會更新。Guest／preview／未跑 SQL 會自動收埋。
  - 開 popup 會列出最近 30 條，跟住 mark read。Follow 會通知被 follow 嘅人；
    讚好 achievement 會通知擁有者。Unfollow／取消讚好會刪走對應未讀通知。
- **Streak achievements（2026-11）**：里程碑 **7／14／21／28／35…** 同
  **personal best record**。
  - 表：`streak_achievements`（`milestone` value=N，`record` 每人一行）、
    `streak_likes`（achievement + user）。
  - `record_streak_achievements(p_best)` 由 client 喺練習 save 後 call，
    idempotent，會補回所有 ≤ best 嘅 7 倍里程碑，record 只會越升越高。
    SQL 亦有一次 backfill，舊 `streak_best` 會即刻有 achievement。
  - `achievement_feed(p_user_id)` 回傳 milestones／record、like count、
    `liked`。自己 profile 只顯示 ❤️ 數；朋友 profile 有
    `toggleAchievementLike()` 掣（`like_achievement` RPC）。
  - 每 7 日一個 milestone；`record` 係個人最佳，唔會因為 streak reset
    而下降。Achievements 卡喺 profile 嘅 Friends 卡上面。
- **SQL 更新**：`friends.sql` 已包含 notifications／achievements 同
  `friend_social()`；老師要**重新貼一次**（可重跑）。如果已經跑過舊版
  `friends.sql`，只補 `supabase/friends_social.sql` 就得（短檔，可重跑）。
  未跑之前 Friends／通知／achievements／Connections 會顯示提示，其他功能照用。
- **SQL 順序**：`friends.sql` 喺 `login_tracking.sql` → `student_forms.sql`
  → `user_streaks.sql` → `wj_scores.sql` → `dictation_accuracy.sql` 之後跑
  （因為 RPC 會讀 `student_logins`、`user_streaks`、`dictation_results`、
  `wj_leaderboard`、`wj_scores`）。可重複跑；唔會改舊 data。
- **改動提示**：加 friend 相關 UI 要保留 `profileFriendsAvailable()`
  （guest／preview 隱藏）同唔好直接 select `student_logins`；所有跨用戶
  資料經上面啲 RPC。`friend_streaks` 只可以經 `bump_friend_streaks` 寫。

#### 12.7a 一次性「新朋友」announcement（2026-11）

- 登入後約 1 秒，`showApp()` 會 call `maybeShowFriendAnnouncement()`，彈出
  `#friend-announce`（dynamic DOM，z-index 10080）。內容介紹：
  💛 Add friends（Me → Friends，school email）、🔥 Friend streak（同一 HK 日
  雙方練習）、🔔 通知鐘（new follower／achievement like）。
- 只對**學校帳戶**顯示；guest／老師 preview 自動 skip。用
  `localStorage['learniTY_friend_announce_v1'] = '1'` 記住，**每部機一次**。
  `friendAnnounceShown` 避免同一次 session 重複。
- 掣：
  - **💛 Find friends** → `profileShowOwn()`，再 scroll 去
    `#profile-friends-card`
  - **Start practising** → `changeView('home-view')`
  - **Got it** → 關閉
- 呢個係 **in-app announcement**，唔係 OS push notification。真正 Web Push
  （lock screen 通知）要 VAPID keys、`push_subscriptions` table、service worker
  `push` event 同一個 sender（Vercel API／Supabase Edge Function），仲要
  用戶逐個批准；未做。

#### 12.7b Admin dashboard 撳名入 profile（2026-11）

- `js/admin.js` 新增 `adminProfileName(row, suffix)`：如果 row 有
  `user_id` 而老師係 `isTeacherAccount()`（非 preview），個名會變成
  `.lb-name` 按鈕 → `openFriendProfile(user_id)`；自己嗰行 →
  `profileShowOwn()`。冇 `user_id` 嘅舊 row／guest 保持純文字。
- 已套用：
  - Admin activity（`dictation_results` 加 `user_id`）
  - Grammar Quest admin（query 加 `user_id`）
  - Drive & Go admin board
  - Student Logins
  - Word Jump admin
  - Word Battle admin room player line（`battle_players.user_id`）
  - Teacher class live board player names
- Back label：`admin-view` → **Back to Admin**；`battle-view` →
  **Back to Battle**。Admin profile 返去會保留 dashboard 原本內容。
- 排行榜本身已經用 `leaderboardNameHTML()`；admin dashboard 只係補齊
  其他名單。

#### 12.7c Bell announcement + 「1 day」修正（2026-11）

- `supabase/friend_announcement.sql`（可重跑）：
  - `friend_notifications` 加 `message text`，`kind` 加 `announcement`。
  - 重建 `friend_notification_feed()`，announcement 嘅 sender 顯示
    **LearniTY**，回傳 `message`。
  - 檔案最後會 insert 一條短訊息俾 **所有 `auth.users`**：
    「New: 💛 Add friends in Me → Friends, and 🔥 grow a friend streak…」
    同一個 message 重跑唔會重複。老師喺 SQL editor 跑一次，所有用戶個
    🔔 會有 unread announcement。
  - 前端 `notifRowHTML()` 見到 `kind === 'announcement'` 會顯示 📣、
    **LearniTY** 同 message；`mark_notifications_read()` 照樣清 unread。
- **「1 day」修正**：profile Best streak 嘅單位由 static `days` 改做
  `#profile-best-unit`，1 顯示 **1 day**、其他 **N days**。朋友 profile
  嘅 Friend streak 同 record achievement 亦用 `1 day / N days`。
- 真正 OS push 仍未做；呢個係 app 內 bell notification＋一次性 modal。

#### 12.7d Admin 名單展開／收起（2026-11）

- `renderFormSections()` 嘅 `collapsible: true` + `scope` 會出
  `adminFormToggleButtons()` 嘅 **(+)/(-)**，狀態記喺 `adminFormOpen`。
- 已覆蓋嘅 admin 名單：
  - Admin activity（`admin-activity`）
  - Grammar Quest admin（`grammar-admin`）
  - Student Logins（`login-admin`）
  - Word Jump admin（`wj-admin`）
  - Drive & Go Solo／Multi admin（`dg-admin-solo`／`dg-admin-multi`）
  - Word Battle class live board（`battle-class`）
  - Admin Dashboard「🕘 Latest attempts」（`admin-latest`）
  - Guest logins 卡本身有 `guest-admin` +/-。
- Word Battle admin 每間房嘅 player list 另外用 `<details>`（summary
  `Players (N)`，預設 open），可以逐間收埋；房間列表本身仍有
  Show all／Collapse。
- 所有 admin 名單嘅名都用 `adminProfileName()` 撳得入 profile。

#### 12.7e Admin「🕘 Latest attempts」

- Admin Dashboard 嘅 Student Activity 下面新增 **🕘 Latest attempts**，
  `#admin-latest-container`，由 `renderAdminDashboard()`（`js/admin.js`）填。
- 每位學生**只顯示最新一筆** `dictation_results`（`email` 去重，`created_at` 最新），
  因為 `loadAdminDashboard()` 本身已經 `order("created_at", { ascending:false })`。
- 每行顯示：模式 emoji（🎧 Listening／🗣️ Recitation／✍️）、名（可撳入 profile）、
  email、topic（`topicLabel()`）、`score / total pts`、`correct / total correct`
  ＋百分比、相對時間（hover 顯示香港時間）。
- 舊 row 冇 `correct`（NULL）就顯示 `—`，唔會當 0。
- 用 `renderFormSections(..., { collapsible:true, scope:'admin-latest' })`，
  所以同其他 admin 名單一樣按 F3／F4／F6／Unassigned 分組同有 (+)/(-)；
  預設收起。Refresh 掣會重新 `loadAdminDashboard()`。
- 呢個係跟 `dictation_results` 嘅 RLS（老師讀全部），唔使新 SQL、唔使新欄。

#### 12.7f Suggested friends（2026-11）

- 目的：鼓勵學生互相 follow，**特別係未上 leaderboard 嘅 F3**。Discovery
  **唔用分數／排名**，所以有登入但未高分嘅學生都會被 suggest。
- SQL：`supabase/friends_suggestions.sql`（喺 `friends.sql` 之後跑，可重跑，
  **冇新 table**）。RPC `suggested_friends(p_limit int default 6)`。
- Candidate pool：`auth.users` + `student_logins`（所有登入過嘅學生），
  排除自己、admin（`tywong@…`）、已經 follow 嘅人；只計學校 domain。
  **亦排除 Unassigned**（`form` 空且 nickname 開頭冇 `3A`／`4C` 班別 code）
  同 **AI 測試帳戶**（nickname `^AI [0-9]` 或 email local part `^ai[0-9]`，
  例如 `AI 01`／`ai01@…`）。所以 bell 建議都唔會出呢兩類。
- 回傳欄位只有：`user_id`、`nickname`、`form`、`class_code`、`follows_me`、
  `mutual_count`、`same_class`、`same_form`、`last_practice`、`streak`、
  `is_new`。**冇 email、冇分數**。
- 排序：
  1. `follows_me`（Follow back）
  2. mutual friends 數量（你同對方都 follow 嘅人）
  3. 同班（nickname 開頭 `3A`／`4C`）
  4. 同 form
  5. 最近 7 日有練習
  6. 14 日內新加入
  7. `md5(今日 + user_id)` 每日輪換
- 冷啟動：如果冇同班，會 fallback 同 form／近期活躍／新用戶；F3 就算
  未有 leaderboard 紀錄都會出現。
- UI：Me → 💛 Friends 卡最上面 `#profile-suggested`：
  - 每次 6 個，顯示名、原因（`Follows you`／`N mutual friends`／
    `Same class 3A`／`Same form F4`／`Practised today`…）
  - **Follow／Follow back**、**✕ Not interested**
  - Dismiss 用 `localStorage['learniTY_friend_suggest_dismiss:<uid>']`，
    30 日有效；唔使 SQL
  - 撳名去 `openFriendProfile()`；follow 完會 reload list
  - 未跑 SQL 時顯示 `Run supabase/friends_suggestions.sql…`
- **Bell suggestion（只限 follow 緊 0 人）**：
  - 登入後 `showApp()` 延遲 1.6 秒 call `refreshFriendSuggestionNotif()`
    （`js/profile.js`）。先 `friend_overview()`；如果已經 follow 任何人就
    清走 local notif，唔會煩。
  - 如果 0 following，call `suggested_friends(p_limit:1)`，寫一個
    **local** notification 去 `localStorage['learniTY_friend_suggest_notif:<uid>']`：
    `{ kind:'suggestion', user_id, actor_name, message, created_at, read }`。
    唔會寫 `friend_notifications`。
  - `updateNotificationBadge()` 會將 DB unread + local unread 加埋；
    bell 會多 1。`toggleNotifications()` 會喺清單頂加
    `notifRowHTML({kind:'suggestion'})`，有 **➕ Follow** 掣
    (`followSuggestedFromNotif()`)。
  - 開 bell 會 mark local read（badge 減 1），row 喺今次 popup 仍然見到；
    下次登入如果仍然 0 following 會再寫一個 unread，直至 follow 咗人。
  - 經 suggestions／profile／email 任何方式 follow 人之後，
    `clearFriendSuggestionNotif()` + `updateNotificationBadge()` 會清走。
  - Guest、teacher preview、老師帳戶唔會收到（`friendSuggestionUnreadCount()`
    直接回 0；`refresh…` 亦會 skip 老師）。
- 測試（mock RPC）：0 following → badge 1、bell row + Follow；
  開 bell → read true、badge 0；Follow → local 清走、badge 0；
  已有 follow → 唔再建立；未跑 SQL → UI 提示；320px 沒有橫向爆版。
- 改動提示：suggestion 原因由 `profileSuggestionReason()` 砌；
  想改顯示數量改 `profileLoadSuggestions()` 嘅 `p_limit` 同 RPC default。
  要排除某些用戶（例如另一批老師）就改 SQL 嘅 `where`。

#### 12.7g 連勝後 nudge friends（2026-11）

- 完成練習、彈完 **「You made it!」** 之後，如果該學生有 **mutual friends
  （互相 follow）而且對方今日未練習**，會再彈第二張卡：
  **「Nudge your friends?」**
  - 內容：`N mutual friends have not practised today. Send a reminder to
    keep their streak — don't give up!`
  - 掣：**💛 Nudge N friends**／**Not now**
  - 只喺 `closeStreakPopup()` 之後 350ms 才出；唔會同「You made it」重疊。
  - 每日最多提一次（`streakNudgeOfferedDay` 用 `hkDayKey()`）；撳 Not now
    之後同一日唔會再問。
  - `prepareStreakNudge()` 喺 `showStreakPopup()` 時已經 call
    `friend_overview()`，篩 `mutual && !practiced_today`，所以彈得順。
  - Guest、teacher preview、老師帳戶唔會出（`streakNudgeAvailable()`）。
- 撳 Nudge 會 call RPC **`nudge_streak_friends()`**，成功就顯示
  「Nudge sent!」再自動關；RPC 回 0 就顯示「All done! 朋友今日已練習」；
  未跑 SQL 會喺卡入面提示跑 `supabase/friend_nudges.sql`。
- 朋友嘅 **🔔 bell** 會收到 DB notification，`kind = 'nudge'`，
  message「Keep your streak alive — don't give up! 💛」。`notifRowHTML()`
  有 💛 nudge row；`unread_notification_count()` 照計。開 bell 會 mark read。
- SQL：`supabase/friend_nudges.sql`（喺 `friends.sql`、`user_streaks.sql`
  之後跑，可重跑）：
  - 將 `friend_notifications.kind` check constraint 擴展到
    `follow`／`like`／`announcement`／`nudge`。
  - `nudge_streak_friends()` 只會通知**互相 follow**、而且
    `user_streaks.last_practice_date <> 今日（HK）` 嘅朋友；
    同一個 actor 對同一個朋友每日只會有一條 nudge（HK 日界），
    避免 spam。回傳實際插入數量。
  - `security definer`，只 grant authenticated，revoke public/anon。
- 冇新 table；如果舊安裝未跑呢份 SQL，nudge 卡仍會出（因為
  `friend_overview` 已有），但撳落會顯示錯誤提示。
- 測試：2 個 mutual 未練習 + 1 個已練習 + 1 個非 mutual → 卡顯示 2；
  撳 Nudge → mock 插入 2；再 close 唔會重彈；bell row 有 💛 同 message。
- 改動提示：想只喺連勝 >1 才問，喺 `showStreakPopup()` 嘅
  `prepareStreakNudge()` 加 `count > 1` 條件；想改 message 改 SQL 同
  `notifRowHTML` 嘅 fallback。

### 12.8 首頁背景音樂（2026-11）

- 檔案：`music/homepage_music.mp3`（3.8MB，**唔入** `sw.js` CORE_ASSETS；
  第一次播由 network-first SW 自己 cache）。
- `js/shared.js`：`ensureHomeMusic()` 建 `new Audio('/music/homepage_music.mp3')`，
  loop、volume **0.28**、preload `none`；`homeMusicEnabled` 預設 on，
  `localStorage['learniTY_home_music']` 記住（`0` = 熄）。
- **播放範圍**：`login-view`（未登入）、`hub-view`、`home-view`（Dictation
  揀 topic 頁）、`sub-category-view`（Listening／Recitation／Revision 掣）、
  `word-list-view`（Revision 字表）、`error-book-view`。即係 **Dictation 區
  全部有音樂，但一入 `quiz-view`（真正開始 Listening／Recitation）就停**。
  `HOME_MUSIC_VIEWS` 係唯一清單，`homeMusicView()` 未登入時回 true，登入後
  只認清單內 view；`changeView()` 會 `syncHomeMusic(viewId)`，命中就 play，
  其他 view（quiz、Grammar、Word Battle、Drive & Go!、Word Jump、Admin…）
  就 pause。返任何清單內頁面會續播。
- 非 Hub 嘅 Dictation 頁面有 `body.has-music-fab` class，`#app` 底部 padding
  會多加 64px，等最後一排掣（例如 Error Book 嘅 Revision、字表底部）唔會
  被浮動音樂掣蓋住。
- 浮動掣 `#home-music-btn`（右下、bottom nav 之上，52px）：
  `toggleHomeMusic()` 切 🔊／🔇、記住 `localStorage['learniTY_home_music']`
  （`0` = 熄）。只喺上面清單內嘅 view（同未登入嘅 login）出現；`updateHomeMusicButton()` 會依
  登入狀態切 `.on-login` class，登入頁冇 bottom nav 所以個掣貼近底部。
  個掣嘅 markup 喺 `#app` **外面**（`</main>`／`</div>` 之後、script tag 之前），
  所以登入頁都見得到；`showLogin()` 會 `syncHomeMusic('login-view')` 並
  顯示個掣，**唔會**再 stop。
- Autoplay：登入頁首次載入通常被 browser 阻擋；`play().catch` 會
  `armHomeMusicGesture()`，下一次 pointerdown／keydown（例如撳 Guest login）
  再試，成功與否都會移除 listener。訪客／學校帳戶登入後喺 Hub 繼續播。
- 同 Drive & Go／Word Jump 音樂分開：入遊戲時 home music pause，遊戲自己
  播；返 Hub／`home-view` 先續播，唔會兩首一齊響。
- 未加入 PWA CORE_ASSETS；`CACHE_NAME` v98。

### 12.9 Store、Paws 同 purchased skins（2026-11 加）

- **Bottom tab**：`🛍️ Store` 放喺 Battle 同 Me 之間，共 **6 個 tab**。
  `NAV_TABS` 加 `store-view`，`navTabForView('store-view')` 回 `store-view`；
  HTML button `data-nav-view="store-view"`。320px 時 6 格、label 9px
  （`@media (max-width:360px)`），實測 `overflowX = 0`。
- **`js/store.js`**：喺 `js/shared.js` 之後、`js/dictation.js` 之前載入。
  有 `STORE_ITEMS`（81 件，id／slot／name／zh／price／rarity／emoji／color／img）、
  `storeItemByName`、`STORE_OWNED`／`STORE_EQUIPPED`／`STORE_BALANCE`、
  `loadStoreState()`、`renderStore()`、`storeBuyItem()`／`storeEquipItem()`、
  `storeLookOptions()`、`storeRenderProfileLook()`。
- **商品**：Hats 11、Face 7、Outfits 9、Cars 5、Props 13、Omamori 2、Backgrounds 15 = **62**
  （加埋 7 個 Victory effects 同其餘項目，`STORE_ITEMS` 總數 78）。
  價錢 60–450 Paws；全部一次過上。**未買任何 item 嘅用戶 default look = 全部 None**（光身貓，Store 亦冇免費 item）；Red Scarf 而家都係 80 Paws。Backgrounds 除咗原有 7 個，2026-11 再加
  **Pink（400）／Blue（420）／Floral（520）**；`storePaintBackground()` 會畫
  心心、雲朵同花瓣圖案，唔止純色漸變。另外加三個**淨色**背景：
  **Yellow（160）／Black（220）／Grey（220）**，只係純色漸變、冇圖案。
  已裝 `store.sql` 只想補呢六件／改價就跑短檔
  `supabase/store_backgrounds_colors.sql`（可重跑，會 update 舊價）。Props／Backgrounds **只喺 Me profile
  同 Drive & Go／Word Battle 嘅貓 preview（lobby）** 出現，唔會放入 3D 賽道。
- **立體背景（2026-11）**：`storePaintBackground()` 而家會為
  `bg_library`（書架／拱窗／吊燈）、`bg_bigben`（大笨鐘／鐘面／雨／濕街）、
  `bg_aplus`（3D A+／星星）、`bg_sakura`（樹枝／櫻花／落瓣）、
  `bg_cyber`（霓虹透視格／地平線）、`bg_desk`（木桌／枱燈／書／杯／窗）、
  `bg_galaxy`（行星環／星雲）畫真背景，唔再只係 gradient + emoji。
  `storeFillBackgroundBase()` 為 Black／Grey／Yellow 用深／灰／黃底，唔會再
  fade 去 cream；`storePaintLook()` 已移除右上角浮動 emoji。Store 卡嘅
  background 用 `canvas[data-store-bg]` + `storePaintCardBackgrounds()` 顯示
  同一幅 art；Me profile／朋友 profile／fitting／Drive & Go／Word Battle
  preview 共用同一個 `storePaintBackground()`。
- **Paws 計算**（`supabase/store.sql` 嘅 trigger，唔靠 client）：
  - +1 per correct answer（Dictation／Drive & Go／Word Battle，Battle 只計
    1v1、class room 唔計）；Word Jump +1 per word（每局 cap 40）。
  - 每日第一次完成 +10；第 2–4 次各 +5（completion cap +25/day）。
  - 當日第一次再加 `min(streak_count, 10)`（讀 `user_streaks`，未計今日）。
  - **每日 cap 150 Paws**；`paw_ledger` 用 `(user_id, ref_key)` unique 防重複。
  - **Welcome 80 Paws**（`my_paw_balance()` 第一次 call 時 insert；
    唔計入每日 cap）。
  - Trigger：`dictation_results`、`wj_scores`、`drive_and_go_solo_scores`、
    `drive_and_go_multi_scores`、`battle_players`（`done` false→true）。
    全部經 `paw_practice_award()`；有 `pg_advisory_xact_lock` 防同時寫爆 cap。
  - **Class Battle top 3 額外獎勳**：`battle_rooms.status` 變 `finished`
    時，`paw_trg_class_battle()` 按 `battle_players.score desc, total_ms asc`
    取頭 3 名，分別 +15／+10／+5 Paws（`class_battle:<room>:<user>` unique）。
    呢個係 bonus，唔佔 150/day practice cap。
  - **Store 公告**：`store.sql` 最後會為所有 `auth.users` insert 一條
    `friend_notifications` `announcement`（message 以「🛍️ The Store is
    open!」開頭），所以所有現有 users 下次開 🔔 會見到。呢個係 **app 內
    bell notification**，唔係 OS push；重跑 SQL 唔會重複。
- **SQL tables／RPC**：
  - `store_items`（public select）、`store_purchases`（own select）、
    `store_equipped`（own select）、`paw_ledger`（冇 client policy）。
  - `profile_looks`（cat／hat／face／outfit，自己 select）、
    `save_profile_look()`（**只由 Me 嘅 profile cat picker／Store equip 寫**；Drive & Go 同 Word Battle customizer 唔會再覆寫 profile look）、
    `friend_store_look(p_user_id)`（回 jsonb：cat／hat／face／outfit＋
    prop／background 的 item id；只係 cosmetic，冇 email）。
  - `my_paw_balance()`、`my_paws_today()`（今日香港日 practice／class
    battle 正數總和，唔計 welcome／purchase／teacher test）、
    `buy_store_item(item)`（原子扣分／`ALREADY_OWNED`／
    `NOT_ENOUGH_PAWS`）、`equip_store_item(slot,item)`（驗證 slot／擁有；
    `p_item=''` = unequip）。`store_items` 價錢由 server 再驗一次。
  - Me → 🎒 My look 標題旁顯示 **`+N 🐾 Today`** 同 **`N 🐾 Total`**
    （`#profile-paws-today`／`#profile-look-balance`）；朋友 profile 會
    hide 呢兩個數。`changeView('profile-view')`／`store-view` 會
    `loadStoreState(true)` refresh，所以做完練習再入 Me 會見到最新數。
    **如果 `Today` 長期係 0**：舊安裝嘅 Supabase 可能未建立
    `my_paws_today()`（client 收到 404 後 fallback 0）。跑短檔
    `supabase/my_paws_today.sql` 或重跑 `supabase/paws_daily.sql` 即可。
  - **Admin Paws daily**：新 RPC `admin_paw_daily(p_days int default 7)`
    （只限 ADMIN_EMAIL）回傳每位 student_login 每日 earned／spent／balance
    （HK 日）；admin.js `loadAdminPaws()` 畫「🐾 Paws daily」卡：active
    students、today、7-day earned、7-day spent，逐個學生 7 日 chips。
    Student Logins 卡已移到 admin-view **最頂**（preview box 之後），
    Paws daily 喺 Admin Dashboard 卡之後。
    已裝 `store.sql` 嘅老師只想補呢兩個 RPC，可以跑短檔
    `supabase/paws_daily.sql`（可重跑，冇新 table；而家亦包含
    `my_paws_today()`）。
- **穿戴分層（2026-11 加）**：Store items 由單一 slot 改為 **wear layer**，
  同一 layer 只可以揀一件，但唔同 layer 可以一齊 wear：
  - `head`（普通帽）＋ `ears`（Lo-Fi Headphones）
  - `eyes`（Glasses／太陽眼鏡／眼罩等）＋ `cheeks`（Blush Stickers）
  - `neck`（Red Scarf／Tweed Bow Tie／Bread Collar／Shakespeare Ruff）＋
    `body`（Raincoat／Guard／Shark／Dragon／Boba Apron）
  - `prop`／`background` 照舊各一件
  所以學生可以戴皇冠＋耳機＋Cyber Visor＋blush＋紅領巾＋衛兵制服。
  Client `storeLayerGroup()` 仍然將 layers 分做 Store 嘅 Hats／Face／
  Outfits 三組；`STORE_LAYER_KEY` 將 layer 對應 `DG` 嘅
  `hat／ears／glasses／cheeks／neck／outfit`。`profile_looks` 加咗
  `ears／cheeks／neck` 欄，`save_profile_look` 同 `friend_store_look`
  一齊支援。**Class battle 保持不變**：`battleMyLook()` 仍然只傳
  cat／glasses／hat／outfit，所以班際貓只會用 head／eyes／body 主層，
  唔會改動 battle SQL／RPC／頒獎禮。
  已裝 `store.sql` 嘅老師要跑短檔 `supabase/store_layers.sql`
  （`https://tydictation.vercel.app/supabase/store_layers.sql`，可重跑）；
  全新安裝用更新咗嘅 `store.sql` 已經有齊新 slots 同 function（亦會自動
  遷移舊 `hat/face/outfit` 資料）。
- **新 Props & Companions（2026-11 加，470–520 Paws）**：
  **White Flag 投降小白旗（470）／Rubber Duck 沖涼黃色小鴨（480）／
  Red Pen 老師改卷紅筆（490）／Tea & Scone 英式下午茶（500）／
  Mini Corgi 迷你哥基犬（510）／Boombox 復古卡式錄音機（520）**。
  全部 `slot='prop'`，而且**可以多件同時 equip**（2026-11 再改）：
  `store_equipped` primary key 改成 `(user_id, slot, item_id)`，non-prop
  layer 另有 partial unique index 保持一件；client `STORE_EQUIPPED.prop`
  係 array，`storeEquippedItems('prop')` 回全部，`storeUnequip(slot,itemId)`
  逐件移除。`DG.drawCatProps()` 會將多件 props 排喺貓旁邊，件數越多畫得
  越細；`DG.drawCatProp()` 逐件畫（白旗「Too Hard!」、黃鴨、紅筆、
  茶＋鬆餅、80 年代 boombox）。**用 PNG 嘅 props 有 Mini Corgi 同五個 omamori**：
  Mini Corgi keep 自己嘅 `DG.corgiArtImage()` 分支（818×905 透明 PNG），
  五個 omamori（`prop_omamori_exam`／`prop_omamori_study`／`prop_omamori_love`／
  `prop_omamori_singles`／`prop_omamori_health`）就用通用
  `catalog.img` 分支經 `DG.drawCatProp(..., item)` `drawImage`，同樣係
  PNG 未載入前只畫地面陰影、保持 aspect ratio。`storeCatalogImage()` 預載
  所有 catalogue `img`，載入完成會 `storePaintCardBackgrounds()` 同
  `DG.redrawCatPreviews()`。Me profile、Drive & Go preview、
  Word Battle 貓 preview 都用同一 helper。Props 唔會入 3D 賽道。
- **🎁 Mystery Gacha（2026-11 加）**：Store 頂部卡片，**每次 200 Paws**，
  由所有 `store_items.active` 隨機抽一件（帽／眼鏡／outfit／prop／
  background 都有機會）。重複抽到已擁有嘅 item 會**自動退還 100 Paws**
  （一半），新 item 會加入 `store_purchases`，但**唔會自動 equip**。
  Server RPC `pull_store_gacha()`（`security definer`）：
  `pg_advisory_xact_lock(user)` 防止同時抽爆、先 `my_paw_balance()` 確保
  welcome row、餘額不足 raise `NOT_ENOUGH_PAWS`；ledger 用
  `reason='gacha'`（-200）同 `reason='gacha_refund'`（+100，重複時），
  **唔計入 150/day practice cap**，亦唔影響 `my_paws_today()`。
  Client `storePullGacha()` 有開箱 shake、inline 結果卡、duplicate/new
  文案、餘額 refresh；未跑 SQL 會提示 `supabase/store_gacha.sql`。
  已裝 `store.sql` 嘅老師跑短檔
  `supabase/store_gacha.sql`（`https://tydictation.vercel.app/supabase/store_gacha.sql`，
  可重跑）；新安裝用更新咗嘅 `store.sql` 已經有齊。
- **🛒 Second-hand Market（2026-11 加）**：Store header 右邊新增獨立 **🛒 Market（NEW badge）** 掣（同 balance／How to earn 平排，唔再係 category tab），另有 **✨ New** 快捷分頁（只列 `STORE_NEW_IDS` 嘅新 items，卡上有 NEW badge），
  學生可以自由標價買賣已擁有嘅 items。
  - 表 `store_listings`：`seller_id`、`item_id`、`price`（1–5000）、
    `status`（active／sold／cancelled）、`buyer_id`、`created_at`、`sold_at`；
    每個 seller＋item 只可以有一個 active listing。RLS 冇 client policy，
    全部經 security-definer RPC。
  - RPC：`create_store_listing(p_item,p_price)`（要擁有、未 equip、未
    listed）、`cancel_store_listing(p_listing)`、`store_market_listings()`
    （active listings＋賣家 nickname／form，冇 email）、
    `buy_store_listing(p_listing)`（`for update` 鎖 listing、雙方 wallet
    用 sorted advisory locks；扣買家、加賣家、轉 `store_purchases`、
    刪賣家 equip；防止自己買自己、重複擁有、賣家已 equip／唔再擁有）。
  - UI：header `#store-market-btn`（🛒 Market + NEW）call
    `storeSetCategory('market')` 顯示 Market panel；For sale 列出其他學生
    listings（Buy），自己 listings 亦會顯示 `(your listing)`＋Cancel；
    每行會寫 **Original N 🐾**（該 item 嘅官方原價）。下面 Sell your items
    列出已擁有、未 equip、未 listed 嘅 items，每行亦顯示 **Original N 🐾**
    ＋價格輸入（預設半價）＋ List。買／賣後 refresh balance、Store state
    同 Market。Demo：`/market-demo.html`（iframe 載入真 Store，用 mock
    listings 示範 Buy／Cancel／Original price）。
  - 價錢由賣家自由設定（1–5000 Paws），成交全數俾賣家，冇手續費。
  - **成交 bell 通知**：`buy_store_listing()` 為買家、賣家各插一條
    `friend_notifications` `kind='market'`；老師 `tywong@…` 亦會收到
    「Market: …」摘要（老師本身係買家／賣家就唔重複）。通知 insert 有
    exception guard，失敗唔會 rollback 交易。`notifRowHTML()` 用 🛒。
  - **全體公告**：`supabase/store_market_announcement.sql`（可重跑）會為
    所有 `auth.users` insert 一條 `announcement`「🛒 New: the Second-hand
    Market is open! …」；同一 message 唔會重複。
  - **官方回收（2026-11）**：Sell your items 每行多一個 `↩ +N 🐾`。
    `sell_item_to_store(p_item)` 以該學生實際付出嘅
    `store_purchases.paid_price × 35%` 回收（即 65% off；舊 row 冇
    paid_price 就 fallback 原價），所以買平價 Market item 再回收唔會套利。
    `paid_price` 由 Store／Gacha（200）／Market（成交價）寫入；
    equipped 或 active listing 唔可以回收。ledger reason
    `store_buyback`，唔計每日 cap。SQL：`supabase/store_buyback.sql`
    （喺 store.sql／gacha／market 之後，可重跑）。
  - `store_market.sql`（可重跑）；未跑會顯示提示，Store 其他功能照用。
  - Class battle 完全冇改。
- **🏎️ Drive & Go! Cars（2026-11 加）**：Store 新增 **🏎️ Cars** 分類，
  5 款車每次只可以 equip 一款（slot `car`，Store group `car`）：
  **Sunset Racer（600）／Ocean Bolt（650）／Neon Drift（700）／
  Jungle Buggy（750）／Golden GT（900）**；未買車 default 係 **Stock**
  （原本橙色 kart）。Equip 後 `storeApplyEquippedToDG()` 寫入
  `DG.readSettings().car`，`DG.raceLook()` 會帶 `car` 落
  2D `DG.drawKart()`（車身 top/bottom/accent/wing）同 3D
  `DG.makeThreeKart()`（chassis／nose／accent stripe／spoiler）。
  CPU 對手亦會抽不同車色。Class battle 完全冇改（battle look 仍然
  只有 cat／glasses／hat／outfit，car 唔會影響班際貓）。
  `store_cars.sql`（可重跑）加 items、放寬 slot check、更新
  `equip_store_item` 接受 `car`；`/supabase/store.sql` 新安裝已包含。
- **🏎️ 車有實際性能（2026-11）**：5 款車除咗外觀仲有 **top speed**：
  Sunset Racer +2%、Ocean Bolt +3%、Neon Drift +4%、Jungle Buggy +5%、
  Golden GT +7%（`STORE_ITEMS[].speed`，Stock = 0）。Store 卡同 fitting room
  都顯示 `🏁 Top speed +N%`。賽道（`js/grammar/drive-and-go-race.js`）：
  `DG.CAR_SPEED_BONUS`／`DG.carSpeedBonus()`／`DG.raceSpeedCap()`
  （`SPEED_CAP 340 × (1 + bonus)`，Golden GT = 363.8），ACCEL 乘
  `(1 + bonus)`，基礎速度乘 `(1 + bonus × 0.5)`；nitro／蘑菇上限亦改讀
  `DG.raceSpeedCap()`。**改動提示**：呢個係刻意嘅「付費有少少優勢」，
  幅度保持細（最多 +7%），唔好加大到蓋過答題表現。
- **🪑 Props 實物化（2026-11）**：`DG.drawCatProp()` 除 **Mini Corgi** 同
  五個 **omamori PNG** 外全部重畫成**實體物件**
  （中學生向，唔再係浮動 emoji）：巨型鉛筆／珍珠奶茶／放大鏡／羽毛筆＋羊皮紙
  ＋墨水瓶／開箱紙皮箱（FRAGILE 貼紙）／懸浮字典／鸚鵡／投降旗／黃鴨／
  紅筆／英式茶＋鬆餅／Boombox；每個有 `DG.PROP_SCALE` 獨立大小
  （枱 1.5、Boombox 1.18、鴨 0.9…），`DG.drawCatProps()` 由
  `min(w,h)/(300 + 54×(n-1))` 起算，比舊版大約 1.2–1.4 倍，所以
  「Cozy Desk」係**一張真木枱**（枱面、枱腳、燈＋暖光、書、熱杯）擺喺貓旁邊。
  新 item：`prop_cozy_desk`（560 Paws，Legendary，slot `prop`）；
  SQL `supabase/store_cozy_desk.sql`（可重跑；未跑會買唔到，其他 props 照用）。
  示範：`/props-demo.html`（14 件 props + 貓，逐件放大睇）。
  Shop 卡／Market 買賣列／Gacha 結果一律經 `storeItemThumbHTML(itemOrRow, kind)`
  （`js/store.js`）：catalog item（或 server row 的 `item_id`）有 `img` 就出
  `<img class="… store-thumb-img" src="…">`，否則照舊 emoji。
  `prop_corgi`、`prop_omamori_exam`、`prop_omamori_study`、`prop_omamori_love`、
  `prop_omamori_singles`、`prop_omamori_health` 用 `/assets/props/*.png`；
  兩個新背景 `bg_shrine`、`bg_fuji` 用 `/assets/backgrounds/*.png`，經
  `storeCoverFitRect()`／`storeDrawImageCover()` 以 cover-fit 畫落 canvas
  （唔會 letterbox）。emoji 仍然留作 fallback。
- **⛩️ Omamori & Japanese backgrounds（2026-11 加）**：
  - 五個 `slot:'prop'` PNG 御守：**Pass the Exam / 逢考必過**（`prop_omamori_exam`，240，
    Epic，🧧）、**Academic Success / 學業成就**（`prop_omamori_study`，240，Epic，🎓）、
    **Love Charm / 戀愛御守**（`prop_omamori_love`，328，Epic，💗）、
    **Find Love / 脫單御守**（`prop_omamori_singles`，355，Epic，💕）、
    **Health Charm / 健康御守**（`prop_omamori_health`，182，Rare，🌿）。
    佢哋仍然戴喺 prop layer、可以同其他 props 一齊 equip，但 Store 用
    **🎌 Omamori** 分頁／`storeLayerGroup(item) === 'omamori'` 分組，
    `renderStore()` 嘅 All tab 次序係 `prop` → `omamori` → `background`，
    Props 分頁唔會再列出佢哋。`storeLayerGroup('prop')`（純 slot 字串）照舊回
    `'prop'`，所以舊 caller 唔受影響。
  - 兩個背景：**Shrine / 神社**（`bg_shrine`，519，Epic，⛩️）— shop display 570 after the
    10% rise（`storeBasePrice`）；**Mount Fuji / 富士山**（`bg_fuji`，528，Epic，🗻）— shop
    display 580。背景圖用 cover-fit
    填滿 shop card、try-on／fitting、My Look、Drive & Go lobby 同 Word Battle
    lobby；**唔會**取代 Drive & Go 賽道內嘅 Desert Hills／Peach Stadium／Dino
    Dino Jungle，亦唔會加落 Word Jump／PurrStack。
  - `STORE_NEW_IDS` 係 **三個新御守 prepend，之前四個仍然保留**：
    `prop_omamori_love`、`prop_omamori_singles`、`prop_omamori_health`、
    `prop_omamori_exam`、`prop_omamori_study`、`bg_shrine`、`bg_fuji`
    （共七個）。New 分頁 group 標題由「✨ New in Props」改為 **「✨ New」**。
  - SQL：新短檔 `supabase/store_omamori_love_singles_health.sql`（老師喺 Supabase
    SQL editor 貼一次，可重跑；未跑之前買唔到，卡片照顯示）加三個新御守
    sort 71–73，base 328／355／182（10% 加價後顯示 360／390／200）。
    舊短檔 `supabase/store_omamori_and_backgrounds.sql` 係歷史檔，保留
    exam／study／shrine／fuji；`store.sql` main insert 亦已加 sort 67–73
    （omamori 240／240／328／355／182；Shrine 519、Mount Fuji 528）。
  - 加價：新短檔 `supabase/store_shrine_fuji_prices.sql`（老師喺 Supabase SQL
    editor 貼一次，可重跑，冇 schema change）只更新 `bg_shrine` 519 同
    `bg_fuji` 528。未跑之前，JS 已經顯示新價（570／580），但購買仍然用舊 DB 價。
- **🏆 Victory Animations（2026-11）**：新 store 分頁 **🏆 Victory**（slot
  `victory`，一次只可以 equip 一款），7 件特效分 3 個價位：
  1. 入門：Confetti Cannon 250／Spotlight 300／Emoji Rain 350
  2. 搞笑：Mic Drop 450／Deal With It 550／Banana Slip 600
  3. 頂級：Money Gun 900
  - 每張卡有 **▶ Preview effect**（`victoryPreview(id)` → `js/victory.js`），用**學生自己隻貓**
    企喺第 1 名頒獎台播完整動畫＋trophy 音樂，所見即所得。
  - **🎟 1-battle trial**（`storeRentVictory(id)` → RPC `rent_victory_effect`）＝
    原價 20%（最少 40 🐾），只限**下一場 Class Battle**；贏班際冠軍時
    `VICTORY.claimForWin(roomId)` 會先用 equip 咗嘅永久特效，冇就用租借券
    （用完 `consume_victory_rental()`），並 `log_victory_use()` 記一筆。
  - **🔥 Top Sellers**：`store_victory_top(p_days)` 用 `victory_uses` 近 7 日
    使用次數排；Victory 分頁頂有排行榜，第 1／2 名卡片有金標
    **🔥 Most used this week**／**👑 Class battle favourite**（Store UI 一律英文）。
  - 動畫全部畫喺 `#victory-stage` 一個 canvas（`metrics()` 每幀設 DPR），
    包括：彩帶／聚光燈／Emoji 雨／掉咪「Peace out!」／像素黑超＋DEAL WITH IT／
    2、3 名踩蕉飛走／噴鈔（貓頭鈔票）。`DURATION 6.4s`，右下 Continue 或 ✕ 關閉。
    **Emoji Rain（2026-11 修正）**：以前冇 `fillStyle`，emoji 用咗背景漸變色
    （深藍 on 深藍）所以手機睇唔到；而家畫之前設 `fillStyle = '#ffffff'`，
    用 `unit = max(k, min(w,h)/460)` 令直向手機都夠大，開場喺全畫面
    隨機位置落、跌出底部會 recycle 返頂，所以高螢幕唔會得上面幾粒。
  - 觸發位：Word Battle class 結果（`battleRenderResult` rank 1）同
    Drive & Go! class 結果（`showMultiplayerResults` 你贏 + `max_players > 5`）。
    純視覺，唔影響分數／Paws。`claimForWin()` 會先 `loadStoreState(true)`
    拉最新 equip（唔使開過 Store），搵唔到特效就唔會 mark 已用，之後可以再試。
  - **播映次序**：`claimForWin()` 會等頒獎禮 overlay（`#battle-trophy-overlay`／
    `#dg-trophy-overlay`）關閉後才播 Victory effect（最多等 20 秒），
    所以係「頒獎 → 關閉 → 特效」而唔會蓋住 trophy。
  - **頒獎禮互動（2026-11）**：兩個 class trophy overlay 都會加
    `VICTORY.ceremonyExtras()`：③ 全班合照（每位玩家隻貓＋名，冠軍有金圈）
    ④ 四個掣 **👏 Clap／❤️ Hearts／🎀 Ribbon／叻!**，任何人（包括第 4 名後）
    都可以狂撳；每撳一下即時浮 emoji＋震動，並經 RPC `cheer_class_battle()`
    累加，`class_battle_cheers()` 每 1.5 秒 poll 總數。SQL：
    `supabase/class_battle_cheers.sql`（可重跑；未跑只會本地加數）。
    冠軍有 Victory effect 就喺冠軍卡彈出後 ~0.6 秒直接播，冇就保留三隻貓 podium。
    `VICTORY.showPodium` 喺 0.4s／1.5s／**2.6s** 依次彈 2nd／1st／champion；
    `claimForWin` 用 podium 的 `data-started-at` 對 2.6s，再等 0.6s，所以
    victory effect 喺 ceremony 開始後約 **3.2 秒**（冠軍卡後 0.6 秒）播出。
    偵測唔到 podium 時最多 9s + 0.6s（約 9.6s）作後備。
    老師帳戶 preview 會用**老師自己隻貓**做示範。冠軍卡彈出、特效關閉後會
    **自動 smooth scroll** 到合照／互動區（`ceremonyExtras` 內 `autoScroll`，最多等 25 秒）。
  - 手機／平板示範：`/ceremony-devices-demo.html`（iPhone 390×844 ＋
    iPad 768×1024 兩個真 device frame，載入 `/word-battle-end-demo.html`，
    撳 **▶ Play the ceremony on both** 兩邊一齊播）。
  - 示範：`/word-battle-end-demo.html`（假學生 `4C 07 Chan`；老師撳
    **Finish now** → 冠軍結果 → 頒獎禮 → 關閉後播 Victory effect）。
  - **🏆 Victory effects（2026-11）**：老師喺 Word Battle 班際 waiting／lobby
    同 Drive & Go! class lobby 撳 **🏆 Victory effects**
    （`battleAskEffects()`／`DG.mpAskEffects()`）→ `VICTORY.quickBuy()` 彈
    `#vp-quick` 面板（7 個 effect，每個有 Rent 20%／Buy）。面板有右上 ✕ 同
    底部 **← Back**（Esc／撳 backdrop 都關），`vp-quick-status` 即時顯示
    Rent／Buy 結果；RPC 未跑／未登入會寫
    `Run supabase/store_victory.sql`／`Sign in with a school account`
    提示，call 期間 button disable。
    **冇 Notify 掣、亦冇「叫全班買 victory effect」嘅 bell 通知**：
    舊版 `📣 Notify the class` 同開賽前嘅
    `announce_store_sale('trial-nudge:…')` 提醒已經全部刪走
    （`friend_notifications` 唔會再收到 victory 相關 announcement）。
    Victory 嘅 announcement 只可以經 `store_flash_sale.sql` 嘅
    全站 flash sale 自動通知，唔再由 victory 面板／class 開賽觸發。
  - SQL：`supabase/store_victory.sql`（可重跑；未跑會提示）。**改動提示**：
    加新特效＝`STORE_ITEMS` 加 `slot:'victory'` item ＋ `js/victory.js` 的
    `EFFECTS` 加名 ＋ `drawFrame` 加 branch ＋ SQL 加 `store_items` row。
- **⚡ Flash Sale（2026-11）**：`supabase/store_flash_sale.sql` 定義
  `store_sale_now()`：**每 14 日一次 10% off（由 anchor `2026-11-15` 起計）**，節日窗口
  （Christmas 12/24–12/26、New Year、Lunar New Year、Easter、Halloween）
  **12% off**，節日優先。標籤一律**純英文**（例如 `⚡ Flash Sale · 10% off`），
  唔會出「9折／88折」等中文字。下一個 sale day 係 **2026-11-29**（跟住 12/13、12/27…）。
  - **價錢由 server 計**：`store_sale_price()`，`buy_store_item()` 用佢收錢，
    Store 卡顯示 `⚡ Sale: ~~原價~~ → 售價`，所以學生見到同實收一致。
    想改折扣／加節日：改 SQL 內 `store_sale_now()` 一張表就夠（前端唔使改）。
  - **自動 noti**：`announce_store_sale(sale_key, message)` 每個 sale key 一次、
    寫入所有用戶 `friend_notifications`（announcement），前端 `loadStoreState()`
    見到 sale 就 fire-and-forget call 一次（`storeAnnounceSale()`）。
  - 分頁頂 `#store-sale` 有 banner（label、off%、完結時間）。
- **💸 2026-11-20 全店加價 10%（2026-11 加）**：`supabase/store_price_rise_2026_11_20.sql`
  一次過處理 14 日 Flash Sale、加價同 bell 公告；可重跑。
  - **價錢唔改 `store_items.price`**。Server 用 `public.store_base_price(price)`：
    HK 日期 `>= 2026-11-20` 時 `floor(price * 1.10)`，之前原價。`store_sale_price()`
    再喺呢個 base 上計 Flash Sale 折扣，所以 `buy_store_item()` 實收一定同顯示一致。
  - Client `js/store.js` 的 `storeBasePrice(item)` 用同一個 HK 日期規則；
    `storePrice()`、`storeVictoryRent()`、Store 卡、fitting room、Market 的
    Original 價同 Try on 都用 base price。`STORE_ITEMS[].price` 仍然係**未加價前**
    的 base，唔好直接改成加價後價錢。
  - **Bell 公告（跑 SQL 即刻出）**：所有 `auth.users` 收到一條 announcement：
    「🛍️ Store prices are rising on 20 Nov. Buy your favourites now — before the increase!」
    **冇提百分比**；同一個 message 重跑唔會重複。
  - **Gacha 200 🐾 不變**；Market 由學生自訂價，唔會自動加，但 Market 的
    「Original」會顯示加價後 base。`sell_item_to_store()` 用實際 `paid_price`，
    所以舊買入嘅回收價唔會因加價而變。
  - Server 的 `rent_victory_effect()` 同 `store_market_listings()` 由
    `store_price_rise_2026_11_20.sql` 重新定義，令 Victory 試用價同 Market
    Original 價跟新 base。
- **👀 Try on／fitting room（2026-11）**：未買嘅 item 卡片多一個
  **👀 Try on** 掣（`storeTryOnItem(id)`），會開 `#store-fitting` 試穿視窗：
  `storePaintLook()` 畫自己隻貓＋該 item（`head／ears／eyes／cheeks／neck／body`
  覆蓋對應 layer；`prop` 追加；`background` 換背景；`car` 用 `mode='kart'`
  改畫 `DG.drawKart()`）。純預覽，**唔會**寫 `store_equipped`／profile look，
  亦唔會改 `DG.readSettings()`。
  - **限夠錢**：`STORE_BALANCE < item.price` 時唔會試穿，改為彈
    「Keep earning!」卡（`storeTryOnDenied()`）：寫明差幾多 🐾
    （`N more`）＋「每題正確 +1 🐾，繼續努力」，有 **🐾 How to earn** 同 **OK**；
    mascot 亦會講 `You need N more 🐾 — keep practising!`。
  - 夠錢：視窗有 **Buy · N 🐾**（`storeBuyFromFitting()` → `storeBuyItem()`）
    同 **Keep looking**；✕／backdrop／Esc 都會關閉。已擁有嘅 item 撳 Try on
    會直接 equip（唔使試）。
  - 示範：`/store-try-on-demo.html`（真 Store，mock 錢包：夠錢試金冠、
    唔夠錢試金冠、試 Golden GT 跑車）。
- **買／著**：Store card 顯示 Buy／Equip／Equipped／Unequip；買完自動 equip。
  Equip hat／face／outfit 會更新 profile look 並寫入 `DG.readSettings()`。
- **👔 校服套裝（2026-11）**：Neck & Outfit 新增 8 件（`STORE_ITEMS` 現時 81 件）：
  - Prefect：`House Tie`（neck，110，Common）＋`School Blazer`（body，240，Rare）
  - Sports：`Team Scarf`（neck，130）＋`Football Kit`（body，270，Epic，背號 9）
  - Sailor：`Sailor Collar`（neck，140）＋`Sailor Top`（body，250）
  - Ballet：`Ribbon Choker`（neck，110，Common）＋`Ballet Tutu`（body，290，Epic）
  `Team Scarf` 同 `Red Scarf` 共用同一 branch（加白色間條）；其餘各自
  `DG.drawCatOutfit` branch。**每件新 item 一定要有 drawing branch**，否則
  買到／equip 到但隻貓身上乜都冇（avatar 同 kart 都用同一個 function）。
  SQL：`supabase/store_items_school_sets.sql`（可重跑）；新安裝用更新咗嘅
  `store.sql` 已經有齊。
- **默認 look 係全 None**：未買 store item 嘅用戶只有光身貓；Store 冇免費
  item。Drive & Go 嘅 Cat step 有 **4 個貓款**
  （`DG.CAT_OPTIONS`）：`Ginger`／`Ragdoll`／`British Shorthair`／`Garfield`，
  Glasses 只有 `None`／`Glasses`；**Hat 同 Outfit
  選項行已刪**（但已 equip 嘅帽／衫仍然會畫喺貓身上，見下）。
  呢個畫面用固定 `['None','Glasses']`，唔會列出已買 store face item。
- **賽道 look（`DG.raceLook()`）**：cat 跟 `DG.CATS`（任何一個貓款都保留，
  未知值 fallback `Ginger`）；
  glasses／hat／outfit **照跟 `DG.readSettings()`**（包括 store face／
  帽／衫），所以已 equip 嘅飾物會喺 Drive & Go preview、賽道同多人房
  出現。`DG.drawCatHat()`／`drawCatFace()`／`drawCatOutfit()` 會將佢哋
  fit 落貓（耳機套耳、眼鏡對眼）。Cat step 嘅 Glasses 選中狀態：store
  face／`Sunglasses` 會顯示 `Glasses` 被選中。
  Word Battle 班際貓 customizer 照舊 4 行：Cat 用 `DG.CAT_OPTIONS`
  （4 個：`Ginger`／`Ragdoll`／`British Shorthair`／`Garfield`）、
  Face `None`／`Glasses`、Hat `None`／`Party Hat`、
  Outfit `None`／`Racing Jacket`（legacy cat 會同第一個 option 一齊顯示）。
  已買 store items 會額外加喺 Word Battle 後面。
  `DG.lookOptions(slot,current)` = 免費基本 items ＋已買 store items；
  `DG.HATS`／`GLASSES`／`OUTFITS` 喺 `window.load` 由 `storeExtendDG()`
  extend 齊所有 store 名，`DG.normalizeLook()` 才接受。
- **Profile look 同遊戲 look 分開（2026-11 修正）**：profile look 存喺
  `localStorage['learniTY_profile_look:<uid>']`（訪客 `:guest`、老師
  preview `:preview:<form>`），並經 `profile_looks` 跨裝置同步。
  `STORE_PROFILE_LOOK`／`storeReadLocalProfileLook()`／
  `storeSaveLocalProfileLook()` 係單一來源；**只由 Me 嘅 cat picker、
  Store equip／unequip 改**。Drive & Go／Word Battle 個 customizer
  揀 chip 只改 `DG.readSettings()`，**唔會再寫 `save_profile_look()`**，
  所以遊戲造型唔會污染 Me profile。
- **✨ Use my look**：Drive & Go Cat step 同 Word Battle 班際貓 customizer
  都有。`storeUseMyLook()` 係 async：撳落先 `loadStoreState(true)` 拉最新
  `profile_looks`／`store_equipped`（由 Hub 直接入 Drive & Go 都有效），
  再用 `storeMyLook()`（profile＋equipped）覆蓋目前 game look，包括
  **cat、glasses、hat、outfit**，所以帽／耳機／眼鏡／衫都會即刻出現。
  成功後掣下面顯示 `✅ Your profile look is on`（訪客／preview／冇雲端
  用 localStorage 版本，顯示 `✅ Your saved look is on`），2.4 秒後收埋；
  mascot 講「Your own look is on! ✨」。Me 頁
  `storeRenderProfileLook()` 亦讀同一個 profile look，唔會再被遊戲
  最後揀嘅造型蓋過。
- **Profile cat**：Me → 🎒 My look 有 `#profile-cat-picker`，所有用戶
  （包括 guest／未買任何 item）都可以揀 **🐱 Ginger／🐱 Ragdoll／
  🐱 British Shorthair／🐱 Garfield**；`storeSetProfileCat()` 用
  `DG.CAT_OPTIONS` 驗證，寫入 `DG.readSettings().cat` + `save_profile_look`，
  朋友 profile 會隱藏 picker，只顯示對方 cat。
  **貓款畫法**：`DG.catPalette()` 有齊 4 款（British Shorthair 藍灰、
  圓頭＋腮毛；Garfield 鮮橙虎斑、身體都有紋、半開眼），
  `DG.CAT_POINTS`／`DG.catHasPoints()`（Ragdoll／Siamese 重點色）同
  `DG.CAT_STRIPES`／`DG.catHasStripes()`（Ginger／Garfield 虎斑）
  係 race.js 同 lobby SVG 共用嘅判斷。
  **SQL**：`save_profile_look()` 以前只准 `Ginger`／`Ragdoll`／`Black`／
  `Siamese`，其他值會靜靜咁改做 `Ginger`。已裝 `store.sql` 嘅老師要跑短檔
  `supabase/store_cats.sql`（可重跑）；新安裝用更新咗嘅 `store.sql`／
  `store_layers.sql` 已經接受 4 款。未跑都揀到、本機睇到，只係跨裝置
  同步返會變 Ginger。
- **Me profile**：`#profile-look-card` 有 `#profile-look-canvas`（背景色＋
  `DG.drawCatAvatar()` 立體感貓＋prop emoji）、`#profile-look-items`、`#profile-look-balance`。
  **朋友 profile** 都會顯示 `🎒 Their look`（`storeRenderFriendLook(userId)`）：
  朋友嘅 Paws 餘額／Store 掣會隱藏，只畫佢嘅 cat、hat、face、outfit、prop、
  background。`profileRenderFriendChrome(true)` 唔會再 hide 呢張卡。
  Guest 都見到 free look 但顯示「Sign in to earn Paws」。
- **朋友每日 Paws 紀錄（2026-11 加）**：朋友 profile 的 `🎒 Their look`
  下面有 `#profile-friend-paws`（`storeRenderFriendPaws(userId)`），
  顯示最近 7 個香港日每日賺到幾多 Paws（`friend-paw-day` chips，今日
  唔另外 highlight）＋ `+N Paws in the last 7 days`。只計**正數**
  練習／class battle ledger，唔會顯示買嘢支出，亦唔會顯示對方 balance。
  資料經 RPC `friend_paws_daily(p_user_id, p_days)`（`security definer`，
  只 grant authenticated，回 `day`／`earned`）。未跑最新 `store.sql`
  時整張卡自動收埋（`.catch` 後 `hidden`），朋友 profile 其他部分照用。
- **視覺**：3D `DG.makeThreeKart()` 仍然用 `DG.makeEmojiSprite()` 加
  sprite（hat y≈5.35、face y≈3.15、outfit band），因為 3D 車仔細，唔另砌
  model；想升級再喺 `makeThreeKart()` 加 branch。
  2D／profile 嘅 store 飾物已經**逐件畫到 fit 落隻貓**：`DG.drawCatHat()`
  （Lo-Fi Headphones 嘅耳罩套住耳仔、帽／頭盔坐落頭頂）、`DG.drawCatFace()`
  （glasses 對正雙眼、單片眼鏡、眼罩、Cyber Visor 發光罩眼）、
  `DG.drawCatOutfit()`（領巾／煲呔／圍裙／雨衣／制服／ruff／鯊魚／恐龍
  連身衣畫喺頸同身）。`DG.drawCatAvatar()`（Me profile、Drive & Go preview、
  Word Battle preview／頒獎台）同 `DG.drawKart()`（賽道、lobby 小貓）都用
  同一組 helper，唔會再有 emoji 浮喺頭頂。未知／將來新增 item 會 fallback
  返 emoji。
- **How to earn**：Paws 數量旁有 `🐾 How to earn` 掣，開 `#paws-help`
  modal；唔再放喺 Store 底部 details。`storeShowPawsHelp()`／
  `storeClosePawsHelp()`；離開 store-view 會自動關。
- **未跑 SQL**：`loadStoreState()` catch 後顯示
  `Store needs supabase/store.sql…`；Store 仍可瀏覽但買／equip 會提示；
  guest／preview 唔會 call RPC。
- **今日 backfill**：`supabase/store_backfill_today.sql`（要喺 store.sql
  之後跑，可重跑）會將**今日香港日**嘅 Dictation／Word Jump／Drive & Go
  Solo／Multi／1v1 Battle rows 逐條 call `paw_practice_award()`；已經有
  ledger ref 嘅 row 會 skip，所以唔會重複；completion／streak bonus 同
  150/day cap 都會照計。Class battle 嘅 top 3 bonus 由 room finished
  trigger 負責，唔會喺 backfill loop 重複。
- **老師測試餘額**：`store.sql` 最尾有一小段 `do $topup$`，會搵
  `tywong@lstyoungkhl.edu.hk`，用單一 ledger row
  `teacher_test_topup_2000` 將餘額保持喺 **2000 Paws**。可重跑；只會改
  嗰一條 top-up row，唔會碰 welcome／practice 紀錄，亦唔計入 150/day cap。
- **Drive & Go 錯題**：`S.wrongList` 會記低答錯嘅題目（prompt、正確
  答案、你揀咗乜）；Solo／Multi 早完賽／Multi 最終結果都會用
  `DG.wrongQuestionsHTML()` 顯示「❌ Review these questions」，最多 12 題，
  可 scroll；start／restart 會清空。Landscape 有 compact CSS。
- **測試**：81 items、18 個 slot-prop（13 個一般 props＋5 個 omamori；包括 White Flag／Rubber Duck／Red Pen／Tea & Scone／Mini Corgi／Boombox）、15 個 backgrounds（Pink／Blue／Floral 圖案＋Yellow／Black／Grey 淨色＋Shrine／Mount Fuji PNG）、Paws 200→120（買 hat_sprout）、自動 equip、
  `DG.readSettings().hat='Sprout Clip'`、`DG.lookOptions` 只包含已買、
  profile look label、320／390／844 `overflowX=0`、6 tabs、2D／3D
  store item 冇 throw。SQL 未喺本機實際執行（只做 code review）。

### 12.10 Me／Store 背景音樂（2026-11）

- 檔案：`music/ME_STORE_MUSIC.mp3`（5.8MB，**唔入** `sw.js` CORE_ASSETS；
  第一次播由 network-first SW 自己 cache）。
- `js/shared.js`：`ensureMeStoreMusic()` 建
  `new Audio('/music/ME_STORE_MUSIC.mp3')`，loop、volume **0.28**、
  preload `none`。設定 key 係 **`ME_STORE_MUSIC`**（`'0'` = 熄，預設開）。
- **播放範圍**：`profile-view`（Me）同 `store-view`。`changeView()` 會
  `syncMeStoreMusic(viewId)`：命中就 play，其他 view 就 pause；
  同 home music 分開，所以入 Store／Me 時 Hub 音樂會停，返 Hub 會續播
  Hub 音樂、Me/Store 音樂會停，唔會兩首一齊響。
- 浮動掣 `#me-store-music-btn`（右下、同 `#home-music-btn` 同位置）：
  只喺 Me／Store 出現，🔊／🔇 toggle，記住 `localStorage['ME_STORE_MUSIC']`。
  `showLogin()` 會 pause + 收埋；`showApp()`／`changeView()` 會 sync。
- Autoplay：撳 tab 本身係 user gesture，通常可播；被阻擋時
  `armMeStoreMusicGesture()` 會喺下一次 pointerdown／keydown 再試。
- Guest 都可以聽 Me／Store 音樂；老師 preview 一樣。

## 10.18 Purr-fect Survival（2026-11，7th-tab 後新增獨立遊戲）

- **入口**：Hub 嘅 `#hub-purrfect-entry`，放喺 Word Battle 卡（`#hub-battle-entry`）之後、
  My Records 之前，獨立一頁 `#purrfect-survival-view`，唔係 Dictation／Grammar 子頁。
  訪客撳入去只會見到「Sign in with your school Google account」提示，唔可以開房／
  加入／玩；學生同老師先可以。房最多 30 個學生（老師落場時 31 個位）。
- **檔案**：
  - `js/purrfect-survival-engine.js` — 純規則（`window.PSEngine`），phase schedule、
    red penalty、advanceRound1、glass bridge、MC／glass pair 產生器。無 DOM／network。
  - `js/purrfect-survival-render.js` — canvas 畫 doll／track／cats／ghost／glass bridge／
    lasers／shatter，portrait 同 landscape 版面。玩家貓用 `DG.drawCatAvatar`。
  - `js/purrfect-survival.js` — lobby、create／join／rejoin／leave、1 秒 polling（
    遊戲中 0.7 秒）、鍵盤 1–4／方向鍵、SQL 未跑提示。
  - `supabase/purrfect_survival.sql` — 老師自己喺 live project `mggnwzirjmibreimrwiq`
    嘅 SQL editor 貼一次（可重跑；**唔好**用 plugin／agent 跑）。
- **流程**：房主揀 **Vocab 或 Grammar（唔可以混合）** → 建立房間 → 學生用 4 位房碼加入
  → 房主 Start（至少 2 個玩家）→ Round 1 →（2／3／4 回合房）自動／房主手動轉
  Round 2 →（3／4 回合房）Tug of War →（4 回合房）Dalgona Candy Carving
  → 任何結局都出 **prize ceremony**（見 §10.18c、§10.18f）。
  Round 5（Squid Circle）仍未做；`current_round`／`status` 預留日後加回合。
- **Round 1（1-2-3 Meow!）**：server 存 `phase_schedule`（green 4–8s、yellow 2s、
  red 3s）同 `round1_started_at`；所有電話用 server 時間重算 phase，RPC 亦用
  `now()` 驗證。Green／Yellow 答對 +10m；Red 亂撳第 1 次 −30m、第 2 次 −15m、
  第 3 次出局。Green 答錯唔扣分。100m 為終點，先到 15 個（或時間到取最遠 15 個）
  過橋。
- **Round 2（Glass Stepping Stones）**：9 塊玻璃、左右兩塊相似選項；每人 5 秒，
  揀錯或唔跳就跌；正確／錯誤都會永久點亮正確嗰邊俾後面同學睇，timeout 唔會點亮。
  排隊次序跟 Round 1 名次；前面嘅人離開 step 0 或跌落，下一個才放行。
- **同步**：短 polling（無 Realtime publication）。`tick_purrfect_survival` 由任何
  房員 call，idempotent，負責時間到／15 人到終點轉 Round 2、5 秒 timeout、放行
  下一個同完場。RLS 只准房員／老師讀；寫入全部經 security-definer RPC。
- **測試**：`node --test tests/purrfect-survival.test.cjs`（27 個 engine／wiring 測試）。

### 10.18a Cinematic 3D entrance＋3D 場景（2026-11 加）

- **目的**：老師話原本「flat cartoon sunset field＋bright cyan sky」好假。而家
  Purr-fect Survival **全部用 3D 透視**（hallway → 樓梯迷宮 → 沙地遊樂場 →
  黑暗劇院（Glass Stepping Stones）→ Tug of War 倉庫），
  但**冇**引入 Three.js／任何 library。
- **`js/purrfect-survival-render.js`（VERSION `2.0.0`）**：自己寫嘅 lightweight
  perspective camera（`makeCam`／`toCam`／`projectCam`／`project`、near-plane
  clipping、`poly3`／`line3`／`box3`、`glow`／`pill`）。所有背景都係**原創 canvas
  繪畫**（gradients＋paths＋procedural texture），**冇**任何相片／JPEG／`drawImage`。
  參考圖只係用嚟研究構圖／燈光／顏色，**唔可以**加入 repo。
- **場景**：
  - `drawIntro`：hallway（teal 門牌、雙色牆、glossy 地板反光、天花燈、CCTV）→
    60% 位置 dip-to-black → 粉彩樓梯迷宮（粉紅工作人員行走、landing、
    crenellation、窗、balcony）→ 停下作為 waiting 背景。
  - `drawRound1`：沙地＋painted pale-blue mural（雲）＋4 塊 dalgona 門板
    （綠圈／紅三角／黃星／藍傘）＋彩色矮欄＋爬架＋綠色滑梯＋原創粉紅守衛
    ＋貓公仔（有貓耳）。相機固定在沙地望向壁畫。
  - `drawRound2`：黑暗劇院（紅絲絨窗簾＋金邊＋swags、LED 珠鏈、spotlights、
    深淵、反光紫調玻璃、發光拱門）。Portrait 係第一人稱；landscape 老師／
    projector 係較高嘅 balcony 視角，睇晒全條橋同排隊。
- **Cats**：`DG.drawCatAvatar` billboard 喺同一個 perspective space，store hats／
  glasses／outfits 照用。R2 portrait 只畫自己＋橋上／已過橋嘅人，避免排隊貓遮住
  玻璃（landscape 照畫全班）。名 tag 用深色 pill。
- **Caching**：R1 靜態場景（壁畫、欄、爬架、滑梯、距離線）同樓梯 hold 會畫去
  device-resolution offscreen canvas，再用 `putImageData` 貼返（**唔用**
  `drawImage`），key = canvas size＋scene＋camera preset；大過 3M px 或冇
  `document`／`getImageData` 時自動 fallback 直接畫。動態層（守衛、貓公仔、
  cats、燈、staff、LED）每幀畫。
- **Entrance（front-end only，冇新 SQL）**：room `waiting` 時
  `renderWaiting()` 會 `setLive(true)`，canvas 播放 hallway → 樓梯＋
  **English＋繁體中文** 規則卡（`PSEngine.RULE_TEXT_ZH`，English 原文不變）。
  Host「Start Round 1」任何時候都撳得；一變 `round1`／`round2` 即刻
  `markIntroSeen()` 切去 3D arena，唔會等 intro 播完。Late joiner／rejoin
  直接入 arena。每個 room 每 session 玩一次（`sessionStorage
  learniTY_ps_intro:<roomId>`），有 **Skip intro →**。Round 1 唔再用
  blocking modal，只有非阻塞 `#ps-round-cue`；Round 2 cue 亦唔阻擋玻璃跳。
- **規則不變**：scoring、red penalty、top-15、glass timeout／reveal、guest
  blocking、polling／RPC contracts 全部冇改。`R.layout` 的 `startY`／`finishY`／
  `bridgeNearY`／`bridgeFarY` 保留；distance 0–100 同 9 塊玻璃經 3D 投影對應。
- **HTML／CSS**：`#ps-waiting` 改為 `#ps-stage` 入面嘅 `#ps-cine` overlay
  （room code、player chips、Start／Leave、規則卡、Skip），`.ps-stage-waiting`
  會收埋 HUD／question；新增 `.ps-cine*`、`.ps-rule-*`、`.ps-round-cue`。
- **測試**：renderer 仍 export `drawScene`／`drawRound1`／`drawRound2`／
  `drawIntro`／`drawDoll`／`drawCat`／`drawLobbyCat`／`layout`；新增 mock-2D-ctx
  smoke test、intro stage／once-per-room tests、source checks（冇
  `drawImage`、冇參考圖檔名、冇舊 sunset `#2b1a52`／`#f7b267`、冇 cyan
  `#0ea5e9`／`#bae6fd`）。`node --test tests/purrfect-survival.test.cjs
  tests/guest-admin.test.cjs` 全綠。
- **改動提示**：校準 R1 相機改 `R.layout().cam1`（eye／target／fov）；
  R2 改 `cam2`；場景常數喺 `PG`／`R2`。加新場景物件用 `box/poly3`，記住
  painter order（遠→近）。Static cache key 有 scene＋role，改相機記得
  同時改 key 或 bump。Portrait 嘅 horizontal FOV 好窄（≈33°），所以
  portrait 專用 `pgLayout()` 會收窄擺位；老師 landscape 用 wide layout。

### 10.18b English game titles（2026-11 加）

- 三個回合嘅**官方遊戲名只用英文**，所有 UI、demo、SQL header、test 都唔再用
  中文標題。正式寫法（大小楷、連字號、感嘆號都要跟）：
  - Round 1: **1-2-3 Meow!**
  - Round 2: **Glass Stepping Stones**
  - Round 3: **Tug of War**
- 已經清走嘅舊中文標題（橋類／拔河類），以及非官方英文短名（lobby
  `<option>`、`<h3>`、HUD pill、round cue 全部已換成上面三個官方名）。
  規則內文、`PSEngine.RULE_TEXT_ZH`、`主題` 等老師介面中文、
  以及 `爆走拉力 2x` 這類玩法字眼**保持不變**。
- 改動提示：加新回合時，`PSEngine.RULE_TEXT`、`index.html` lobby／rules 卡、
  `js/purrfect-survival.js` HUD／cue、renderer pill 同 SQL header 要一齊用
  同一個英文官方名；唔好再引入中文遊戲標題。

### 10.18c Prize ceremony ＋ Paws（2026-11 加）

- Room 一變 `status = 'finished'`（無論玩 1、2 或 3 回合，包括 Tug of War
  因人數不足而 skip），老師同每位學生都會見到同一個 **prize ceremony**：
  - Canvas：`PSRender.drawCeremony()` 畫原創 3D podium（2nd｜1st｜3rd），
    用 `DG.drawCatAvatar` 畫每位得獎者隻貓，配合金／銀／銅台階、
    聚光燈同彩帶；`R.drawScene` 見到 `mode === 'ceremony'` 或
    `status === 'finished'` 就畫呢個 scene。`R.VERSION` 已升到 `2.4.0`（見 10.18d／10.18e）。
  - HTML：`#ps-ceremony` panel 顯示 ceremony title、每回合 summary（R1
    距離／過橋／Tug 勝方）同完整 ranking，每行有 per-round 小字同
    `+20 🐾` 等 Paws。Back to Hub 仍然喺 panel 底部。
- **Paws 表**（`PSEngine.CEREMONY_PAWS`，JS 同 SQL 同一個 source of truth）：
  | 名次／角色 | Paws |
  |---|---|
  | 1st overall | 20 |
  | 2nd overall | 13 |
  | 3rd overall | 8 |
  | 其他 survivor／finisher | 5 |
  | 其他 participant（出局） | 2 |
  Top 3 永遠取得獎台金額，即使佢係出局者；第 4 名起才分
  survivor（5）／participant（2）。只有 `is_playing !== false` 嘅玩家有份，
  純粹做 host、冇落場嘅老師唔會收 Paws。
- **Ranking**：`PSEngine.ceremonyResults(players, { roundCount, tug, finishDistance })`
  只讀遊戲已存在嘅欄位：
  - 1 回合：survivors 先（reached_finish → finished_at → distance → user_id），
    出局者按 distance desc → user_id。
  - 2 回合：過橋者先（glass_finished_at → round1_rank → user_id），
    其他人按 glass_step desc → round1_rank → distance → user_id。
  - 3 回合：有 winner 就 winning team → losing team → 冇 team；Tug skip 就
    glass survivors 先。組內按 glass_finished_at → round1_rank → user_id。
- **寫入路徑**：live 房間完成後，client 用 `once()` 對
  `purrfect_survival_ceremony(p_room_id)` 呼叫一次；RPC 同 trigger 都會用
  `ref_key = purrfect_survival:<room>:<user>`、`reason = 'purrfect_survival'`，
  `on conflict (user_id, ref_key) do nothing`，所以 refresh／重連都唔會double-pay。
  Demo（`PS.isDemoMode()`）同訪客（`isGuest()`）**唔會**call RPC／寫
  `paw_ledger`。SQL 未跑時 panel 會寫「screen only」，唔會假裝已入帳。
- `my_paws_today()` 同 `friend_paws_daily()` 已把
  `reason = 'purrfect_survival'` 計入當日 Paws（同 `class_battle` 一樣）；
  `my_paw_balance()`／Store 不變，仍然加總整個 ledger。
- **SQL**：增量檔 `supabase/purrfect_survival_ceremony.sql`，喺 live project
  `mggnwzirjmibreimrwiq` SQL editor 貼（先清空；喺
  `purrfect_survival_host_settings.sql` 同 `purrfect_survival_tug.sql` 之後；
  可重跑；**唔好**用 plugin／agent 跑）。Canonical
  `supabase/purrfect_survival.sql` 亦已包含同一套 function／trigger／RPC。
- **測試**：`node --test tests/purrfect-survival.test.cjs` 覆蓋 1／2／3 回合
  （含 Tug skip）ranking、Paws 表、idempotent award、英文標題、guest／demo
  保護、`drawCeremony` portrait／landscape，以及 incremental SQL 檢查。

### 10.18d Teacher overhead view／student ranks／qualifier beat（2026-11 加）

- **Render `R.VERSION = 2.3.0`**。
- **老師／projector 鏡頭**：`R.layout(w,h,role)` 嘅 `role === 'host'` 用真正高位
  俯視（landscape `cam1.eye.y 11.5`、`cam2 11.0`、`cam3 11.0`；portrait
  8.0／8.4／8.4），所以整塊沙地、全條玻璃橋（連 queued／active／finish arch）
  同兩邊 tug 平台、繩、兩隊都一次過見到。學生仍然用原本較低、較近鏡頭；
  `r2Cam` 只跟學生 step、`r3Cam` 只按學生隊偏移（`L.host` 時兩者都唔偏移）。
  `frame()` 傳 `role: 'host'` 除咗老師 host-only，亦包括
  `demoMode && demoRole === 'teacher'`。靜態場景 cache key 已含 `role`。
- **老師側邊 live 進度列表**：`#ps-progress`（HTML overlay，可 scroll），
  只喺 host view + round 1/2/3 顯示，lobby 同 ceremony 收埋。
  `PSEngine.teacherProgress(players, { round, finishDistance, stepCount, tug, phase })`
  回傳已排序 rows：
  - R1：name、place、`70 / 100 m`、`Running／Finished／Frozen（紅燈）／Out`，leader 先。
  - R2：`Step N / total`、`Queued／Jumping／Crossed／Fell`，過橋者先。
  - R3：team（Red／Blue／Watching）、`Answering／Idle／Out`、`Combo N/5`。
  列表嚟自現有 fields（distance／status／glass_step／tug_team／tug_state），
  冇新 server 欄位。Demo teacher/projector 一樣見到（同樣 role host）。
- **學生 Round 1 名次**：
  - Canvas 上附近（自己 ±2 名）嘅貓有 `3 · 4C 16 Demo` 名次標籤；
    landscape／host 會顯示多啲，portrait 學生唔會標晒全班。
  - HUD `#ps-hud-place` 顯示 `🏅 3rd / 12`，只喺 Round 1 出現。
  - Engine 新 helper：`raceOrder`、`formatPlace`（1st／2nd／3rd／11th…）、
    `nearbyRunners`（me + ahead/behind）。
- **Qualifier beat**：`#ps-qualifier` overlay 喺每回合之間列出晉級學生
  （`PSEngine.qualifierRoster`；R1 → glass 頭 15／最遠生存者，R2 → glass survivors
  連 team 如有）。顯示 `QUALIFIER_MS = 7000`，有 Continue，時間到自動收，
  學生睇同一個 board。
  - Live R1→R2：room 一入 round2 就顯示，直到 `round2_started_at + 7s`。
  - Live R2→R3：喺 tug `briefing` 顯示（briefing 本身冇鐘），host
    **Start Tug of War** 喺 board 未完之前隱藏／被擋。
  - Demo sequential advance：`demoAdvanceToRound2` **唔再**即刻
    `demoReleaseGlass`；`demoTickRound2` 喺 qualifier 未完之前唔 release／唔 timeout。
    `demoFinishRound2` 入 round3 briefing 前會 reset qualifier，board 完才可
    start tug。Direct scene-picker（Round 2／3 按鈕）會 dismiss board，
    方便老師即刻 inspect arena。
  - SQL（live glass clock）：`supabase/purrfect_survival_qualifier.sql`
    （可重跑，喺 ceremony／tug／host-settings 增量之後貼）。`purrfect_survival_release_glass`
    會等 `round2_started_at + 7 seconds` 才放第一個 jumper，所以 board 下面
    唔會有 5 秒鐘偷跑。未跑 SQL 時 board 仍顯示，但 live 第一個玻璃計時器
    可能已經開始（demo 唔受影響）。
- **Ceremony 唔遮頒獎台**：portrait `.ps-ceremony-card` `max-height` 由 58% 降
  到 46%；landscape card 由 `min(460px, 46vw)` 改為 `min(420px, 34vw)`
  （仍然右邊），`drawCeremony` 將成個 podium group 向左移 2.6 world units，
  portrait 就收窄 spread 到 ±3.1，所以 1st／2nd／3rd 台、貓同名牌都喺
  card 以外；名單太長就 card 內部 scroll，唔會只出 top 3。
- **Cache**：`sw.js` `CACHE_NAME` 升到 `learnity-pwa-v110`（喺 PR #55 嘅 v109 之上；index.html＋3 個 PS JS 改咗）。

### 10.18e Host track／glass lights／mistake report／demo audio（2026-11 加）

- **Teacher-only longer Round 1 track**：`R.layout()` 依 `role === 'host'` 回傳
  `round1StartZ = 0.8`、`round1FinishZ = 9.95`、`round1DollZ = 10.2`；學生仍然係
  `5.0`／`9.8`／`10.15`。Landscape host `cam1` 改為 `eye [0,7.5,-6]`、
  `target [0,0.2,9.0]`、`fov 60`，令跑道由畫面下緣填到終點。`r1Z()`、米線、
  起跑／終點線、貓同 doll 都讀 layout 的 extents；static cache key 已包 host
  track 數字，學生同老師唔會共用過期背景。`R.VERSION = 2.4.0`。
- **Glass 只顯示燈光**：`drawPane3D` 已刪除 `step.left`／`step.right` 的
  `fillText`，只保留綠燈（正確 pane）、碎裂、黃框。每題的兩個答案只在學生
  自己電話、而且只喺 `me.glass_active`（輪到佢）時出現；排隊時 `ps-options`
  清空。Host 唔會出答案 pad。
- **每人不同順序**：`PSEngine.glassOrderForPlayer(userId, stepCount, seed)` 用
  FNV-1a + mulberry32 + Fisher-Yates 產生 permutation；
  `PSEngine.glassStepsForPlayer(baseSteps, userId, seed, orderOverride)` 由同一個
  shared topic bank 抽成該學生 sequence，並**清走**任何 `revealed_side`。
  Live 由 SQL `purrfect_survival_glass_order()` 喺 `begin_round2` 寫入
  `purrfect_survival_players.glass_order`；`glass_jump_purrfect_survival()`
  用該 order 驗證，**唔再**把 `revealed_side` 寫返 `room.glass_steps`。
  Demo 的 bot／visitor jump 全部改用 `playerGlassSteps()`，所以排隊後不會
  被派上一手答案。5 秒窗口同 single active jumper 不變。
- **Post-ceremony mistake report**：`index.html` 的 `#ps-mistake-report` 喺
  ceremony ranking 下面。`PSEngine.recordMistake(player, entry)` append 落
  `answer_log`（append-only）；`PSEngine.mistakeReport(players, {meId, viewer})`
  學生只回自己，老師回全班有錯的學生。Cover R1 wrong answer／紅燈 note、
  R2 wrong/timeout pane、R3 wrong tug answer。Live SQL 喺
  `submit_purrfect_survival_answer()`、`glass_jump_purrfect_survival()` 同 tug
  分支 append `answer_log`；demo 直接寫 player object。
- **Audio（live＋demo）**：三條 track，live 同 official demo 共用，全部唔入
  `sw.js` CORE_ASSETS。Waiting lobby 播 `/music/survival_lobby_music.mp3`
  （loop、volume 0.3）；rounds 播老師提供嘅 `/music/survival_music.mp3`
  （loop、volume 0.3）；頒獎典禮停 gameplay／lobby，改播網站慣用嘅
  `/music/trophyMusic.mp3`（volume 0.45，唔 loop，同 Word Battle／Drive & Go!
  同一檔）。`syncMusic()`／`startBgm()` 跟 `room.status` 切歌；
  `PS.unlockAudio()` resume iframe AudioContext 後播而家呢條。
  `PS.startDemo()`／`PS.startRound1()`／`PS.enter()`（包括 waiting）會試播；
  `PS.stop()`／離開房／🔇 會停晒。Demo iframe 加咗 `allow="autoplay; fullscreen"`，
  parent demo-bar 每次 `callFrame()` 都先 call `PS.unlockAudio()`，iframe 內
  pointerdown 亦會 unlock。`learniTY_ps_sound === '0'` 仍然係唯一 mute。
- **SQL**：`supabase/purrfect_survival_round2_answers.sql`（可重跑；老師喺
  live project `mggnwzirjmibreimrwiq` SQL editor 自己貼；唔好用 plugin／agent）。
  要喺 host-settings／tug／ceremony／qualifier incrementals 之後跑；
  `purrfect_survival_qualifier.sql` 仍然需要保留 live 7 秒玻璃延遲。Canonical
  `supabase/purrfect_survival.sql` 已同步；`/workspace/` 亦有一份副本。
- **Cache**：`sw.js` `CACHE_NAME` 升到 `learnity-pwa-v112`（JS 有改；mp3 唔入 precache）。

### 10.18f Dalgona Candy Carving (Round 4)（2026-11 加）

- **Flow**：只喺房主揀 **4 rounds** 時先會玩。Tug of War 分出勝方之後，贏咗嗰隊
  會入 `status = 'round4'`（輸咗嗰隊照舊出局／spectate），先播現有
  **7 秒** qualifier board（`QUALIFIER_MS = 7000`），標題
  **「Advancing to Dalgona Candy Carving」**，列出 tug winners；board 未完之前
  server 同 client 都唔接受雕刻輸入，雕刻時鐘喺 7 秒後才真正開始
  （SQL `round4_started_at + interval '7 seconds'`）。
  1–3 回合房完全照舊（R1／glass／tug → ceremony）。
  `HOST.MAX_IMPLEMENTED = 4`、`HOST.KINDS[4] = 'dalgona'`；
  `MAX_PLANNED` 仍然 5、`KINDS[5] = 'squid'` 仍然未玩。預設 `roundCount` 仍然 2；
  5 會 clamp 去 4。
- **三種圖案／三個題庫**（開局時 client 用 seed 平均分配畀所有玩家，tug winners
  之後沿用自己嗰份）：
  1. 🐟 **Fishbone** — 睇中文提示串英文字。字庫 = 該 form 嘅 **New Vocab**
     ＋ **Dictation Master 全部 tabs**，用 `buildFishboneBank()` 合併、
     英文（大小楷唔計）去重、只留 en＋zh 齊嘅 row。Units 係 A–Z 字母，
     空格／連字號／撇號／標點唔計。
  2. 🐾 **Cat paw** — 文法答案砌字塊。只用現有五個 Grammar Quest topic：
     `tenses`／`agreement`／`articles`／`indefinite_pronouns`／
     `participle_phrases`（**唔會**用 Q251+ combining 題）。Units = 官方答案
     逐個字；如果答案本身係單字而且有 choices，tiles 可以用嗰幾個 choices。
  3. 👑 **Crown cat** — participle clause sentence combining，只准
     **Q251+**（id 251–330）。題庫係新檔
     `js/grammar/participle-clauses-combining-data.js`
     （`window.DG_PARTICIPLE_CLAUSES_COMBINING`，80 題，由
     `/workspace/ps-dalgona-q251.json` 直接 vendor，保留 `id`／`q`／`a`／
     `accept` 原文）。Prompt 係兩句原句；tiles 用第一句官方 `a` 砌，
     engine 亦接受任何一條 `accept` 嘅完整組合。
- **Crack meter（2 條命，唔係扣分）**：第一次錯字母／字塊 → 黑色閃電裂痕、
  畫面震、紅色 danger frame、播「咔嚓！」warning SFX，狀態 `danger`；
  第二次錯 → 椪糖分開兩半、狀態 `shattered`、玩家出局（今回合冇 survivor
  獎勵），變成鬼貓 spectate，唔可以再雕。
- **Lick power-up**：每位玩家今回合 **一次**（每個 pattern／句子計），
  按鈕文字固定 **`[ 👅 舔一口椪糖 (Hint) ]`**。會自動填下一個正確字母／
  字塊（當一次答對、唔會裂、鋼針照樣前進），用完即 disable；
  如果已經冇下一個 unit，按鈕唔會消耗。
- **輸入／畫面**：學生手機係金色圓形椪糖喺淺金屬 tin 嘅 close-up，
  上面有虛線壓印圖案（fishbone／cat paw／crown cat），Cat Needle（貓爪鋼針）
  沿住當前虛線段雕；每答啱一個 unit 就多一段發光金色實線。1 crack 有黑色
  裂痕＋紅色 danger frame；2 cracks 見到兩半；完成就全條金色發光。
  Fishbone 用 A–Z 鍵盤；paw／crown 用 seeded shuffle 嘅字塊（用完會 disable，
  refresh 唔會重新洗牌）。老師／projector（`role === 'host'`）係 cat-world
  沙地 overhead **全班 grid**：每個 carver 一個 named tin＋pattern＋
  `progress / total`＋Carving／Danger／Shattered／Finished，唔會顯示
  未雕嘅完整答案。畫全部係原創 canvas，冇 reference stills／JPEG／
  `drawImage`；亦冇 TV-show 粉紅守衛。
- **時間到／提早完**：時間到仍未完成而未 shattered 嘅 carver 會出局
  （`dalgona_timeout`），之後入 ceremony；如果全班都 finished／shattered
  就唔等時鐘，即刻完場。Ceremony 4 回合排名：finished（按完成時間）→
  仍未完成（progress desc）→ shattered／非 carver；1–3 回合 ceremony
  排名完全不變。Mistake report cover R4 錯字母／錯字塊同 shatter
  （學生只見自己，老師見全班）。
- **SQL**：`supabase/purrfect_survival_round4_dalgona.sql`（可重跑；老師自己
  喺 live project `mggnwzirjmibreimrwiq` SQL editor 貼，**唔好**用
  plugin／CLI／agent）。要喺 host-settings → tug → ceremony → qualifier →
  `purrfect_survival_round2_answers.sql` **之後**跑，唔好重跑舊 incrementals。
  加 rooms `round4_started_at`／`round4_ends_at`；players
  `dalgona_pattern`／`dalgona_progress`／`dalgona_cracks`／
  `dalgona_lick_used`／`dalgona_finished_at`／`dalgona_units`／
  `dalgona_item`／`advanced_round3`；status check 加 `round4`；
  `purrfect_survival_round_count` max 4；RPC
  `start_purrfect_survival_round4`、`submit_purrfect_survival_dalgona`、
  `lick_purrfect_survival_dalgona`、`purrfect_survival_dalgona_item`；
  `start_purrfect_survival` 多一個 `p_dalgona` 一次過存每位玩家自己嘅
  units／item（class poll 唔會讀 `dalgona_item`／`dalgona_units`，
  學生只經自己嗰行／RPC 攞自己答案）。Tug winner 喺 tick 同
  `submit_purrfect_survival_answer()` 都會經
  `purrfect_survival_enter_round4()` 入 R4，唔會再直接 finished。
  `/workspace/purrfect_survival_round4_dalgona.sql` 有同一份副本。
- **Demo**：`purrfect-survival-demo.html` 加 **🍬 Round 4** scene；
  Teacher／Projector 見班級 grid，Student 見自己 candy close-up；bot 有
  混合 pattern 同 live-ish progress，visitor 可以試 crack／lick。
  公開 demo 仍然 no login／no saved scores；音樂照用 `survival_music.mp3`，
  mute 跟 `learniTY_ps_sound === '0'`。
- **Version／cache**：`PS.VERSION = 1.3.0`、`PSRender.VERSION = 2.5.2`；
  `sw.js` `CACHE_NAME` 升到 **`learnity-pwa-v113`**，新 bank 加入
  `CORE_ASSETS`；**冇** mp3 加入 precache。

### 10.18g Round 4 student composition ＋ own-cat lick（2026-11 加）

- **學生糖果位置**：`R.round4PlayerCandyLayout(L, s)`（renderer）用
  `state.round4.padBottom`（client 喺 `frame()` 量 `#ps-question.offsetHeight`
  ＋10，隱藏／未 layout 就 0）計出 `{cx, cy, r, top, bottom, candyTop,
  candyBottom, headBand}`。上面留 `L.hud`，下面留問題 pad；糖果貼近上方
  （唔再係 `0.46h` 中心），r 按剩餘高度／闊度收放，`candyBottom` 一定喺 pad
  之上。冇量到 pad 時 portrait 用 `0.38h` 保守 reserve；landscape 只 reserve
  最多 `0.30h` 並把糖果略微右移（pad 喺左下角），唔會縮到睇唔到。
- **學生 R4 pad 收緊**：`render()` 對 `#purrfect-survival-view` toggle
  `ps-r4-student`（只 round 4 而且唔係 host／projector；`PS.stop()` 清走），
  CSS 只喺呢個 class 下細少少 padding、prompt min-height、letter key 36px、
  dalgona tile 38px、lick 40px。其他回合同老師／投影機完全唔變。
- **用學生自己隻貓舔**：`state.round4.me.look` 由
  `js/purrfect-survival.js` 嘅 `playerLook(me)` 傳入（cat／glasses／hat／
  outfit，demo visitor 一樣）；`R.drawCatLick(ctx, cx, cy, r, t, look)`
  唔再畫舊嘅 painted ginger 頭，改為 `drawCat` → `DG.drawCatAvatar`
  由糖果上緣探頭（clip 喺 `candyTop + 0.07r`，只露頭同帽／眼鏡），
  頭半徑 ≈ `0.27r`，嘴喺頭底，舌頭由嘴伸到糖果面。
- **舌頭**：`lickTonguePath()` 用兩條 quadratic 邊＋圓尖砌出有體積嘅
  tapered 舌頭，`createLinearGradient` 做底面深粉→面層玫瑰色，
  中間加白色濕潤高光條、尖端 glossy radial、contact 位有濕痕 smear，
  接觸時 tip 變闊（`squash`）＋少量反光點。時序同以前一樣約 1 秒：
  伸出 → 橫掃（-1→1 swipe）→ 縮回；最新一條 carved dash 仍然
  0.55 前遮住。`drawCatLick` 只收 4 個參數都仍然 work（look = `{}`）。

### 10.18h Compact 3＋／4-round waiting lobby（2026-11 加）

- Waiting lobby（`#ps-cine`）唔再塞四張雙語規則卡。`paintCineRules()` 改用
  engine 新 helper `PSEngine.lobbyRoundChips(settings | roundCount)` 出
  **短名 chips**：`1-2-3 Meow`／`Glass`／`Tug`／`Dalgona`，只顯示已揀嘅
  回合，每粒附一個短設定（`100m`／`9 steps`／`60s`／`180s`）。
  `#ps-cine-rules` 係 flex-wrap chip row；`#ps-room-meta` 只寫
  `N rounds · get ready`，唔再重複 bank／回合名。
- 1／2／3／4 回合共用同一個 block，所以全部都係 chips，冇長段落。
  `PSEngine.RULE_TEXT`／`RULE_TEXT_ZH` **冇改**，in-game HUD 照用。
- Create form：hero 收短、`#ps-round-count` 選項改短名、`#ps-host-note`
  收成兩句（仍保留「Each round can use a different subject」）。所有
  per-round subject／bank／distance／steps／timers 控制保留。
- 官方 demo lobby 自動跟同一個 overlay；`#demo-note` 亦改短名。
- **冇新 SQL**；SQL／RPC／玩法／ceremony／Dalgona 全部冇改。
  `PS.VERSION`／`PSRender.VERSION` 不變。`sw.js` `CACHE_NAME` 升到
  **`learnity-pwa-v114`**。

### 10.18i Teacher 展示／收起 lobby rules（2026-11 加）

- 保留 10.18h 嘅短 chips、room code、player list、Start 同短 `#ps-room-meta`。
- 老師／host（live `isHost()`，包括落場做玩家嘅 host；官方 demo 嘅
  teacher／projector）多一個 `#ps-rules-toggle` 掣：收起時寫 **Show rules**，
  打開時寫 **Hide rules**。學生電話冇掣，長規則亦一定保持收起。
- 完整雙語規則喺 `#ps-cine-howto`，由 `paintCineHowto()` 用原本
  `PSEngine.RULE_TEXT`／`RULE_TEXT_ZH` 填（只出已揀回合，1–4），
  標題照舊 `1-2-3 Meow!`／`Glass Stepping Stones`／`Tug of War`／
  `Dalgona Candy Carving`。**預設 hidden**；面板自己 scroll
  （`max-height`＋`overflow-y:auto`），唔會推走 Start／player list。
- 狀態係 client-only（`PS.toggleLobbyRules()`／`PS.lobbyRulesOpen()`）；
  `renderWaiting()` 唔會每次 poll 重設，離開房／重新入 waiting 才回預設收起。
- **冇新 SQL／room column／RPC 改動**。`PS.VERSION`（`1.3.0`）同
  `R.VERSION`（`2.5.2`）不變。`sw.js` `CACHE_NAME` 升到
  **`learnity-pwa-v116`**。



### 11.1 My Notebook（`supabase/my_notebook.sql`，2026-12 加）

- Dictation Master 多一個 topic **📓 My Notebook**（`js/my-notebook.js`，`#mn-panel`）。
  正式學校帳戶可以自己加英文生字溫書，跨裝置存喺 Supabase
  `public.my_notebook_words`（只可以讀寫自己嗰啲字）。中文由
  `/api/cambridge`（Cambridge Dictionary 英文–繁體中文）自動填，
  學生可以揀意思 chip 或者人手改；英文必填，中文可以暫時空。
  篩選同 New Vocab 一樣：**Added today**／**Added yesterday**／**All**
  （Asia/Hong_Kong，只睇 `created_at`）。可以用 Listening／Recitation／
  Revision 練習而家個範圍嘅字，**冇 15 字上限**。每個已存英文都有
  Cambridge Dictionary 連結。
- 訪客打開只會見到提示，要改用學校帳戶登入（唔可以 guest 用，亦唔會存字）。
  老師 preview-as-student **唔會**寫入 notebook。老師自己嘅帳戶可以打開測試，
  字會記喺老師自己嘅 `user_id`。呢個功能**唔加**落 Word Battle。
- 老師要自己喺 project `mggnwzirjmibreimrwiq` 嘅 SQL editor 貼上
  `supabase/my_notebook.sql`（先清空 editor；可重複跑；唔好再跑舊 incremental）。
  學生唔使跑。表未建立時畫面會出 setup 提示。
- `sw.js` `CACHE_NAME` 升到 **`learnity-pwa-v127`**，並將
  `/js/my-notebook.js` 加咗入 `CORE_ASSETS`。
