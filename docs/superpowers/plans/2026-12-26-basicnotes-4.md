# BasicNotes 4.0 Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** BasicNotes'u yeni tasarım, uzun not/görsel içeren görev sayfası ve SQLite kayıt katmanıyla 4.0 yapmak; mevcut kullanıcıların tüm kayıtlarını kayıpsız taşımak.

**Architecture:** Ekranlar `TasksProvider` üzerinden `tasksRepo`'ya gider; `tasksRepo` ince bir `Db` arayüzü kullanır (cihazda op-sqlite, testte `node:sqlite`). Açılışta `MigrationGate` eski MMKV kayıtlarını tek işlemde taşır ve doğrular; bitmeden liste çizilmez. Görseller dosyada, seri/XP MMKV `progress` anahtarında kalır.

**Tech Stack:** React Native 0.82.0, TypeScript, @op-engineering/op-sqlite, react-native-mmkv 3.3.3, react-native-svg, react-native-image-picker, @dr.pogodin/react-native-fs, @react-native-community/datetimepicker, Jest 29, Node 22 (`node:sqlite`).

**Spec:** `docs/superpowers/specs/2026-12-26-basicnotes-4-design.md` (ekran karşılıkları: `2026-12-26-basicnotes-4-mockup.html`; fark varsa metin geçerli)

## Global Constraints

- Taşıma kanıtlanmadan (Task 10) sürüm çıkmaz. Eski MMKV kayıtları taşıma sonrası silinmez; tek istisna kalıcı silinen görevin kendi anahtarı.
- `react-native-mmkv` 3.3.3 ve React Native 0.82.0 değişmez. Paket yöneticisi `yarn` (1.22).
- Yeni paketler tam sürümle sabitlenir: `@op-engineering/op-sqlite@15.2.0`, `react-native-svg@15.15.1`, `react-native-image-picker@8.2.1`, `@dr.pogodin/react-native-fs@2.36.2`, `@react-native-community/datetimepicker@8.5.1`.
- Base64 görsel hiçbir yerde saklanmaz; veritabanında yalnızca dosya adı durur.
- Metin hiçbir yerde sessizce kesilmez; `maxLength` kullanılmaz.
- Yeni Android izni yok. Ağ çağrısı, analitik, reklam yok.
- Her kullanıcı metni `en.json` ve `tr.json`'da. Dokunma alanı en az 48 dp, kontrast WCAG AA.
- Dal: `feat/basicnotes-4`, bu klasörde (imza dosyaları git dışında olduğu için ayrı worktree yok). Push, Play yüklemesi ve yayın kullanıcı onayı ister.
- Her commit öncesi: `yarn test`, `npx tsc --noEmit`, `npx eslint .` hatasız.

## Review Focus

1. Eski veya yeni metinde `\0` karakteri: SQLite metni orada keser. Eski kayıt ayrılmalı, yeni metin karakter temizlenip tam saklanmalı. (Task 3, Task 4)
2. Tamamlama dairesine hızlı çift dokunma: görev bir kez değişmeli, XP bir kez yazılmalı. (Task 6)
3. Kayıt sürerken yazmaya devam etmek veya hemen geri çıkmak: son yazılan metin kazanmalı. (Task 8)
4. Görsel kopyalanırken disk dolması veya kaynak dosyanın kaybolması: satır oluşmamalı, kullanıcı uyarılmalı. (Task 5)
5. Uygulama gece yarısını açık geçirirse: öne gelince Bugün/Gecikmiş ve hafta şeridi yeni güne geçmeli. (Task 7)

## Dosya yapısı

```
src/db/types.ts            Db arayüzü
src/db/openDb.ts           op-sqlite bağdaştırıcısı
src/db/schema.ts           tablolar, user_version
src/db/tasksRepo.ts        görev/adım/görsel/çöp sorguları
src/legacy/parseRecord.ts  tek eski kaydı çözme (saf)
src/legacy/migrate.ts      işlem, doğrulama, metin dökümü
src/legacy/source.ts       MMKV okuyucu
src/domain/day.ts          gün anahtarı yardımcıları
src/domain/sections.ts     bölümleme ve sıralama
src/domain/searchText.ts   arama normalleştirme
src/domain/autosave.ts     gecikmeli kayıt
src/attachments/files.ts   görsel dosyaları
src/state/TasksProvider.tsx  veri + eylemler
src/state/MigrationGate.tsx  açılış akışı
src/theme/tokens.ts, ThemeProvider.tsx
src/screens/{Home,Task,Search,Trash,Unreadable,Progress}Screen.tsx
src/components/{WeekStrip,TaskRow,QuickAdd,SelectionBar,UndoBar,ImageGrid,Checkbox}.tsx
__tests__/helpers/nodeDb.ts
```
Silinecek (Task 9): `src/App.tsx`, `src/services.tsx`, `src/styles.tsx`, `src/storage.tsx`, `src/hooks/useTodos.tsx`, `src/screens/StatsScreen.tsx`, `src/components/{TodoList,TodoListItem,DailyGoalRing,LevelBadge,StreakChip}.tsx`. `progress.ts`, `achievements.ts`, `useProgress`, `UnlockToast`, `BadgeGrid` kalır; son ikisi yeni temaya geçer.

---

### Task 1: Native kütüphane kanıtı (dur/devam kapısı)

**Files:** Modify: `package.json`, `yarn.lock`, `ios/BasicNotesNew/Info.plist`, `jest.setup.js`, `jest.config.js` · Geçici: `index.js`

- [ ] **Step 1:** Dalı aç. Bekleyen telefon-only değişikliklerini (`AndroidManifest.xml`, `project.pbxproj`) kendi commit'ine koy: `chore: record phone-only distribution settings`. Tasarım ve plan dokümanlarını `docs: BasicNotes 4.0 design and plan` ile commit'le.
- [ ] **Step 2:** Beş paketi `yarn add --exact` ile kur. `Info.plist`'e `NSCameraUsageDescription` ekle: "Görevlerine fotoğraf eklemek için kamera kullanılır. / The camera is used to add photos to your tasks."
- [ ] **Step 3:** `index.js`'e geçici deneme ekle: op-sqlite ile `probe.sqlite` aç; 5 MB'lık (`'ğ😀a'` tekrarı) metni işlem içinde yaz, bağlantıyı kapatıp aç, oku, birebir karşılaştır; `DocumentDirectoryPath`'e dosya yazıp sil; sonucu `console.log('PROBE', 'OK' | hata)`.
- [ ] **Step 4:** Emülatörü (`Medium_Phone_API_35`) aç, `yarn android`. Run: `adb logcat -d | grep PROBE` · Expected: `PROBE OK`. `cd android && ./gradlew assembleRelease` · Expected: `BUILD SUCCESSFUL`.
- [ ] **Step 5:** `cd ios && pod install`, simülatörde aç. Expected: konsolda `PROBE OK`.
- [ ] **Step 6:** Kapı: 4 veya 5 geçmezse **dur**, bulguyu kullanıcıya getir. Geçerse denemeyi geri al; yeni native modüller için `jest.setup.js` mock'larını ve gereken `transformIgnorePatterns` eklerini yaz; `yarn test` geçsin.
- [ ] **Step 7:** Commit: `build: add SQLite, image and date native modules`

### Task 2: Db arayüzü ve şema

**Files:** Create: `src/db/types.ts`, `src/db/openDb.ts`, `src/db/schema.ts`, `__tests__/helpers/nodeDb.ts` · Test: `__tests__/schema.test.ts`

**Interfaces — Produces:**
```ts
type SqlValue = string | number | null;
interface Db {
  execute(sql: string, params?: SqlValue[]): Promise<Record<string, SqlValue>[]>;
  transaction(fn: (tx: Pick<Db, 'execute'>) => Promise<void>): Promise<void>; // hata → rollback + yeniden fırlatır
}
openDb(): Promise<Db>             // 'basicnotes.sqlite', WAL, foreign_keys=ON, applySchema
applySchema(db: Db): Promise<void>
nodeDb(): Db                      // test: node:sqlite ':memory:', foreign_keys=ON
```

- [ ] **Step 1:** Testler: `applySchema creates all tables and sets user_version to 1`; `applySchema twice keeps existing rows`; `transaction rolls back every write when the callback throws`; `deleting a task cascades to subtasks and attachments`.
- [ ] **Step 2:** `yarn test schema` · Expected: FAIL (modül yok).
- [ ] **Step 3:** Uygula. Tablolar spec'teki "Kayıt katmanı" SQL'i; `subtasks.task_id` ve `attachments.task_id` → `REFERENCES tasks(id) ON DELETE CASCADE`; indeksler `tasks(deleted_at, done, due_day)`, `subtasks(task_id)`, `attachments(task_id)`. Mantıksal alanlar `INTEGER NOT NULL DEFAULT 0`.
- [ ] **Step 4:** `yarn test schema` · Expected: PASS. Commit: `feat(db): SQLite schema and adapter`

### Task 3: Eski kayıtların taşınması

**Files:** Create: `src/legacy/parseRecord.ts`, `src/legacy/migrate.ts`, `src/legacy/source.ts` · Test: `__tests__/legacyParse.test.ts`, `__tests__/legacyMigrate.test.ts`

**Interfaces — Consumes:** `Db`, `applySchema`, `nodeDb`, `normalizeSearch` (bu task oluşturur). **Produces:**
```ts
normalizeSearch(s: string): string                       // src/domain/searchText.ts
splitLegacyText(text: string): { title: string; note: string }
type ParsedRecord =
  | { ok: true; id: string; text: string; title: string; note: string; done: boolean; important: boolean; at: number }
  | { ok: false; key: string; raw: string | null; reason: 'not_string' | 'not_json' | 'no_text' };
parseLegacyRecord(key: string, raw: string | undefined, now: number): ParsedRecord
interface LegacySource { keys(): string[]; getString(key: string): string | undefined; delete(key: string): void }
mmkvLegacySource(): LegacySource                          // progress.ts'teki storage örneği
runLegacyMigration(db: Db, src: LegacySource, now: number):
  Promise<{ status: 'done' | 'already_done'; migrated: number; unreadable: number }>
const RESERVED_KEYS = ['progress', 'settings.theme', 'notice.unreadable'];  // ve 'reminder-' öneki; taşımada atlanır
legacyAsText(src: LegacySource): string                   // yalnız okur, hiç fırlatmaz
```

- [ ] **Step 1:** Çözme testleri:
```ts
expect(splitLegacyText('Süt al')).toEqual({ title: 'Süt al', note: '' });
expect(splitLegacyText('Market\nsüt\n\nekmek')).toEqual({ title: 'Market', note: 'süt\n\nekmek' });
const long = 'a'.repeat(121);
expect(splitLegacyText(long).note).toBe(long);
expect(splitLegacyText(long).title.length).toBeLessThanOrEqual(121); // 120 + '…'
expect(splitLegacyText('\nikinci')).toEqual({ title: 'ikinci', note: '\nikinci' });
expect(splitLegacyText('a\r\nb').note).toBe('a\r\nb'); // \r içeren metin bütün olarak nota
// değişmez: note === text || title === text || `${title}\n${note}` === text
```
Değişmez, emoji ZWJ dizisi, `'İIıi'`, yalnız boşluk, sonda `\n`, 1 MB metin için de sınanır. Kısaltma emojiyi ortadan bölmez (`Array.from`). Tek satır ve sonda `\n` olan metin bütün olarak nota gider (aksi halde `\n` kaybolur).
`parseLegacyRecord`: anahtar ≠ JSON id → anahtar; geçersiz `date` → `now`; `done: 'true'` → `false`; `'{bozuk'` → `not_json`; `'{"a":1}'`, `'null'`, `'[]'` → `no_text`; `undefined` → `not_string`, `raw: null`.
- [ ] **Step 2:** Taşıma testleri (sahte kaynak + `nodeDb`):
  - `migrates every task and leaves the source untouched`
  - `one broken record does not affect the others`
  - `skips RESERVED_KEYS and reminder-* keys`
  - `text SQLite cannot reproduce is set aside as mismatch with its raw JSON` (`'a\u0000b'`; `raw` geri çözülünce özgün değer)
  - `an error midway leaves no rows and no done flag; the next run succeeds` (N'inci yazımda fırlatan `Db` sarmalayıcı)
  - `second run returns already_done and does not resurrect a deleted task`
  - `empty source completes with zero`
  - `does not change the progress key`
  - `legacyAsText includes broken records verbatim`
- [ ] **Step 3:** `yarn test legacy` · Expected: FAIL.
- [ ] **Step 4:** Uygula. İşlem sırası: `meta` kontrolü → her kayıt `INSERT OR IGNORE` → geri oku → uyuşmayanı `tasks`'tan silip `legacy_unreadable`'a al → `taşınan + okunamayan === aday sayısı` değilse fırlat → `meta.legacy_migration='done'`. `legacy_unreadable.raw` değeri `JSON.stringify(raw)` olarak saklanır; `\0` ve yarım emoji böyle korunur. `normalizeSearch`: `İ`,`I`,`ı` → `i`, `toLowerCase`, NFD, birleşen işaretleri sil.
- [ ] **Step 5:** `yarn test legacy` · Expected: PASS. Commit: `feat(legacy): lossless migration of MMKV tasks`

### Task 4: Görev deposu ve bölümleme

**Files:** Create: `src/db/tasksRepo.ts`, `src/domain/day.ts`, `src/domain/sections.ts` · Test: `__tests__/tasksRepo.test.ts`, `__tests__/sections.test.ts`, `__tests__/searchText.test.ts`

**Interfaces — Consumes:** `Db`, `normalizeSearch`, `todayKey` (`src/progress.ts`). **Produces:**
```ts
interface TaskListItem { id: string; title: string; notePreview: string; done: boolean; important: boolean;
  dueDay: string | null; createdAt: number; updatedAt: number; completedAt: number | null;
  subtaskDone: number; subtaskTotal: number; attachmentCount: number; firstAttachment: string | null }
interface Subtask { id: string; title: string; done: boolean }
interface Attachment { id: string; fileName: string; width: number; height: number }
interface TaskDetail extends TaskListItem { note: string; subtasks: Subtask[]; attachments: Attachment[] }
createTasksRepo(db: Db, deps?: { now(): number; newId(): string }): {
  list(): Promise<TaskListItem[]>;  get(id): Promise<TaskDetail | null>;
  create(title: string, dueDay: string | null): Promise<string>;
  saveText(id, { title, note }): Promise<void>;
  setDone(id, done): Promise<boolean>;            // gerçekten değiştiyse true
  setImportant(id, v): Promise<void>;  setDueDay(id, day: string | null): Promise<void>;
  addSubtask(taskId, title): Promise<string>;  updateSubtask(id, { title?, done? }): Promise<void>;  deleteSubtask(id): Promise<void>;
  addAttachment(taskId, a: Attachment): Promise<void>;  deleteAttachment(id): Promise<string | null>; // dosya adı
  allAttachmentFiles(): Promise<string[]>;
  trash(ids: string[]): Promise<void>;  restore(ids: string[]): Promise<void>;  listTrash(): Promise<TaskListItem[]>;
  purge(ids: string[]): Promise<{ files: string[] }>;  expiredTrash(): Promise<string[]>;   // 30 gün
  search(q: string, f: { important?: boolean; withImages?: boolean; done?: boolean }): Promise<TaskListItem[]>;
  listUnreadable(): Promise<{ key: string; raw: string | null; reason: string }[]>;
}
type SectionKey = 'overdue' | 'today' | 'upcoming' | 'undated' | 'done';
groupTasks(tasks: TaskListItem[], today: string): { key: SectionKey; tasks: TaskListItem[] }[] // boşlar yok
addDays(day: string, n: number): string;  lastSevenDays(today: string): string[]
```

- [ ] **Step 1:** Testler: `list never selects the full note` (1 MB not → `notePreview.length <= 200`); `saveText round-trips 1 MB of mixed Turkish and emoji`; `saveText removes NUL and keeps the rest`; `setDone twice returns true then false`; `trashed tasks appear only in listTrash`; `expiredTrash at 30 days, not at 29`; `purge returns files and removes rows`; `search 'ısı' finds 'ISI', 'cicek' finds 'çiçek', '100%' matches literally`; `search matches note and subtask titles after edits`; `addDays('2026-12-31', 1) === '2027-01-01'`; bölümlerin sırası ve bölüm içi sıra (önemli → `dueDay` artan → `createdAt` azalan; `done` için `completedAt` azalan, boşlar sonda).
- [ ] **Step 2:** `yarn test tasksRepo sections searchText` · Expected: FAIL. Uygula; `LIKE` içinde `%`, `_`, `\` kaçışlanır; `search_text` = başlık + not + adımlar, her değişimde yenilenir.
- [ ] **Step 3:** Aynı komut · Expected: PASS. Commit: `feat(db): tasks repository, sections and search`

### Task 5: Görsel dosyaları

**Files:** Create: `src/attachments/files.ts` · Test: `__tests__/attachments.test.ts`

**Interfaces — Consumes:** `createTasksRepo`. **Produces:**
```ts
const MAX_IMAGES = 10;
attachmentUri(fileName: string): string                 // her çağrıda güncel klasörden
pickImages(source: 'library' | 'camera', remaining: number): Promise<PickedImage[]>  // iptal → []
importImages(repo, taskId: string, picked: PickedImage[]): Promise<{ added: number; failed: number }>
removeFiles(names: string[]): Promise<void>             // eksik dosyada hata vermez
sweepOrphans(repo, now: number): Promise<number>
interface PickedImage { uri: string; width: number; height: number }
```

- [ ] **Step 1:** Testler (sahte dosya sistemi): `copies the file before inserting the row`; `failed copy adds no row and counts as failed`; `failed insert removes the copied file`; `sweep removes 25h-old orphans, keeps 23h-old and referenced files`; `never stores an absolute path`.
- [ ] **Step 2:** `yarn test attachments` · Expected: FAIL. Uygula: seçici seçenekleri `mediaType:'photo'`, `maxWidth/maxHeight: 2048`, `quality: 0.8`, `selectionLimit: remaining`, `assetRepresentationMode:'compatible'`; hedef `DocumentDirectoryPath/attachments/<uuid>.jpg`.
- [ ] **Step 3:** Expected: PASS. Commit: `feat(attachments): file-backed images`

### Task 6: Tema, açılış akışı ve uygulama durumu

**Files:** Create: `src/theme/tokens.ts`, `src/theme/ThemeProvider.tsx`, `src/state/TasksProvider.tsx`, `src/state/MigrationGate.tsx` · Modify: `App.tsx`, `src/translations/*.json`, `jest.setup.js` · Test: `__tests__/tasksProvider.test.tsx`, `__tests__/migrationGate.test.tsx`, `__tests__/translations.test.ts`

**Interfaces — Produces:**
```ts
useTheme(): { colors: Colors; scheme: 'light' | 'dark'; preference: 'system' | 'light' | 'dark'; setPreference(p): void }
useTasks(): { tasks: TaskListItem[]; today: string; repo: TasksRepo; reload(): Promise<void>;
  toggleDone(id: string, done: boolean): Promise<void>; setDoneMany(ids: string[], done: boolean): Promise<void>;
  trash(ids: string[]): Promise<void>; restore(ids: string[]): Promise<void>; purge(ids: string[]): Promise<void> }
```
`Colors` anahtarları mockup değişkenleri: `bg, card, ink, mute, line, pri, onpri, soft, hot, star`; değerler mockup'taki `.light` ve `.dark` bloklarından birebir.

- [ ] **Step 1:** Testler:
  - `gate shows no list until migration finishes`
  - `failed migration shows retry and share, never an empty list`; `retry succeeds and opens Home`
  - `unreadable records show a notice once`
  - `two rapid toggleDone(id, true) calls award XP once`
  - `purge deletes rows, then the legacy key, then files`
  - `trash does not change XP`
  - `today updates when the app returns to foreground on a new day`
  - `en and tr have identical keys`
- [ ] **Step 2:** `yarn test tasksProvider migrationGate translations` · Expected: FAIL. Uygula. Açılış sırası: `openDb` → `runLegacyMigration` → `expiredTrash` + `purge` → `sweepOrphans` → uygulama; son ikisinin hatası açılışı durdurmaz. Tema tercihi MMKV `settings.theme`, tek seferlik uyarı `notice.unreadable` anahtarında. `toggleDone`, `recordCompletion`'ı yalnız `setDone` `true` dönerse çağırır.
- [ ] **Step 3:** Expected: PASS. Commit: `feat(app): theme, migration gate and task state`

Taşıma hata ekranı metni: TR "Kayıtların güvende, taşıma tamamlanamadı" / EN "Your tasks are safe, but the update could not finish". Düğmeler: "Tekrar dene" / "Try again", "Kayıtları paylaş" / "Share my tasks".

### Task 7: Ana ekran

**Files:** Create: `src/screens/HomeScreen.tsx`, `src/components/{WeekStrip,TaskRow,QuickAdd,SelectionBar,UndoBar,Checkbox}.tsx` · Modify: `App.tsx` · Test: `__tests__/HomeScreen.test.tsx`

**Interfaces — Consumes:** `useTasks`, `useTheme`, `groupTasks`, `useProgress`, `attachmentUri`. **Produces:** rotalar `Home`, `Task { id }`, `Search`, `Trash`, `Unreadable`, `Progress`; `TaskRow({ item, today, selected, selectionMode, onPress, onLongPress, onToggle, onDelete })`.

- [ ] **Step 1:** Testler: `migrated tasks appear under Undated and Completed`; `Completed starts collapsed and shows its count`; `empty sections are hidden`; `quick add saves, clears and stays open`; `closing quick add keeps the draft`; `select all selects only visible tasks` (kapalı Tamamlanan seçilmez); `bulk delete moves to trash and offers undo`; `week strip marks a day full only when goalMet`; `Unreadable menu item exists only when there are records`; `a new day regroups tasks after foreground`.
- [ ] **Step 2:** Expected: FAIL. Uygula: `SectionList`; halkalar `react-native-svg`; oran `min(completed / dailyGoal, 1)`; menü: Seç, Silinenler, Tema, varsa Okunamayan kayıtlar. Hızlı ekleme klavyenin üstünde kalır (Android 15 kenardan kenara ekranda da). Geri al çubuğu 5 sn. `UnlockToast` korunur.
- [ ] **Step 3:** `yarn test HomeScreen` · Expected: PASS. Emülatörde açık ve koyu tema ekran görüntüsünü mockup'la karşılaştır; yazı boyutu %200'de taşma olmasın. Commit: `feat(home): sections, week strip and quick add`

### Task 8: Görev sayfası

**Files:** Create: `src/domain/autosave.ts`, `src/screens/TaskScreen.tsx`, `src/components/ImageGrid.tsx` · Test: `__tests__/autosave.test.ts`, `__tests__/TaskScreen.test.tsx`

**Interfaces — Produces:**
```ts
type SaveState = 'saved' | 'saving' | 'failed';
createAutosaver<T>(save: (v: T) => Promise<void>, onState: (s: SaveState) => void, delayMs = 500):
  { update(v: T): void; flush(): Promise<void>; retry(): Promise<void> }
```

- [ ] **Step 1:** Testler (sahte zamanlayıcı): `saves once 500 ms after the last change`; `flush saves immediately`; `a change during a running save is saved afterwards, last value wins`; `failed save reports failed, keeps the value, retry saves it`; `leaving the screen and backgrounding both flush`; `leaving with a failed save asks before discarding`; `finishing every step does not complete the task`; `image buttons stop at 10`; `missing file shows the placeholder`.
- [ ] **Step 2:** Expected: FAIL. Uygula: metin alanları kontrolsüz tutulur, değer `ref`'te (uzun notta yeniden çizim olmasın); tarih seçici Bugün/Yarın/Tarih seç/Kaldır; paylaşım metni başlık + not + adımlar; boş başlık "Başlıksız görev" / "Untitled task" görünür; görsel tam ekran açılır, oradan silinir.
- [ ] **Step 3:** `yarn test autosave TaskScreen` · Expected: PASS. Emülatörde galeri ve kameradan görsel ekle, uygulamayı kapatıp aç: metin ve görseller yerinde. Commit: `feat(task): detail page with notes, steps and images`

### Task 9: Arama, Silinenler, Okunamayanlar, İlerleme; eski kodun kaldırılması

**Files:** Create: `src/screens/{Search,Trash,Unreadable,Progress}Screen.tsx` · Modify: `src/components/{BadgeGrid,UnlockToast}.tsx` · Delete: "Dosya yapısı"ndaki liste · Test: `__tests__/secondaryScreens.test.tsx`

- [ ] **Step 1:** Testler: `search filters combine`; `an older search result never replaces a newer one`; `restore returns the task to Home`; `delete forever asks for confirmation`; `unreadable screen shares the decoded raw text`; `changing the daily goal keeps past full days`; `badges show their names`.
- [ ] **Step 2:** Expected: FAIL. Uygula. Eski dosyaları ve kullanılmayan çeviri anahtarlarını sil. Run: `grep -rn "styles'\|useTodos\|StatsScreen" src App.tsx` · Expected: çıktı yok.
- [ ] **Step 3:** `yarn test` · Expected: hepsi PASS. Commit: `feat: search, trash, progress screens; remove 3.x UI`

### Task 10: Gerçek yükseltme testi (yayın şartı)

**Files:** Create: `docs/qa/2026-12-26-upgrade-3.0.1-to-4.0.md` · Modify: `android/app/build.gradle`

- [ ] **Step 1:** `versionCode 5`, `versionName "4.0.0"` yap. Scratchpad'de `664ea3d` için geçici `git worktree`, kendi `yarn.lock`'uyla kurulum.
- [ ] **Step 2 (debug, zorlu veri):** 3.0.1 debug'ı kur. Yalnız geçici worktree'nin `index.js`'inde MMKV'ye yaz: 200 sıradan görev, çok satırlı, emoji, `İIıi`, 1 MB metin, `\0` içeren metin, bozuk JSON, `reminder-x`, dolu `progress`. Tüm anahtar/değerleri JSON olarak dışa al. 4.0 debug'ı `adb install -r` ile üstüne kur. `run-as com.basicnotes` ile veritabanını çek, betikle karşılaştır. Expected: 0 fark; `\0` ve bozuk kayıt okunamayanlarda; `progress` birebir aynı.
- [ ] **Step 3 (yarıda kesme):** Aynı veriyle ilk açılışta `adb shell am force-stop`, yeniden aç. Expected: tüm kayıtlar, çift yok.
- [ ] **Step 4 (release):** 3.0.1 ve 4.0 release'i aynı yükleme anahtarıyla derle (anahtar ve `secrets.properties` geçici worktree'ye kopyalanır, iş bitince worktree silinir). 3.0.1'e arayüzden 8 görev gir: 2 tamamlanmış, 2 yıldızlı, 1 uzun, 1 çok satırlı. Üstüne 4.0 kur. Expected: 8 görev, durumlar, XP ve seri aynı.
- [ ] **Step 5 (yük):** 100 bin karakterlik notta yazma, 2000 görevde kaydırma, 10 görselli görev. Expected: çökme/ANR yok; gözlenen takılmalar rapora yazılır.
- [ ] **Step 6:** iOS simülatöründe ekle, düzenle, görsel, tamamla, yeniden aç.
- [ ] **Step 7 (kullanıcıyla):** Play Console'da yayınlanmış sürümler ve aktif kurulumlar. Repo dışı aktif sürüm varsa dur, taşımaya ikinci kaynak ekle. Sonuçları rapora yaz. Commit: `test: verify 3.0.1 to 4.0.0 upgrade`

### Task 11: Mağaza görselleri ve metinler

**Files:** Modify: `docs/marketing/screenshots/*`, `docs/marketing/feature-graphic/*`, `docs/marketing/aso-play-store.md`, `fastlane/metadata/android/{en-US,tr-TR}/**`, `PRIVACY.md`, `README.md`, `CHANGELOG.md`

- [ ] **Step 1:** Emülatörde TR ve EN örnek veriyle 5'er görüntü, 1080×2400: `1_home`, `2_task`, `3_search`, `4_progress`, `5_home_dark`. Örnek görseller kendi ürettiğimiz görsellerdir; kişisel veri yok. Eski `2_stats`, `3_important` silinir.
- [ ] **Step 2:** Öne çıkan görseli yeni renklerle iki dilde üret. Expected: 1024×500.
- [ ] **Step 3:** Açıklamalar: "koyu Material teması" ve eski süzgeçler çıkar; görev sayfası, görsel, adım, arama, açık/koyu girer. Yedek ve hatırlatıcı vaat edilmez. Sınırlar: başlık 30, kısa 80, tam 4000, `changelogs/5.txt` 500 karakter; `wc -m` ile denetle.
- [ ] **Step 4:** `PRIVACY.md`: SQLite, cihazdaki görseller, kamera/fotoğraf seçici, 30 günlük Silinenler, taşımadan kalan eski kopya; hatırlatıcı bölümü çıkar; tarih güncel.
- [ ] **Step 5:** `cd android && ./gradlew bundleRelease` · Expected: `BUILD SUCCESSFUL`. Commit: `docs: 4.0 store listing, privacy and changelog`. Play'e yükleme burada yapılmaz; kullanıcıya sorulur (öneri: %10 kademeli; `Fastfile` şu an %20).
