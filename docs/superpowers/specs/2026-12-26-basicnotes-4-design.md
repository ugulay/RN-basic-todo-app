# BasicNotes 4.0: yeni tasarım, not sayfası, kayıpsız kayıt

**Tarih:** 2026-12-26
**Durum:** Onay bekliyor
**Mockup:** `2026-12-26-basicnotes-4-mockup.html` (aynı klasör)

## Amaç

Uygulama "idare eder ama çok basit". Tasarım ve özellikler modernleşecek; uzun metin ve görsel güvenle saklanacak. **Mevcut kullanıcıların hiçbir kaydı bozulmayacak veya kaybolmayacak.** Bu şart diğer her şeyin önünde gelir: taşıma kanıtlanmadan sürüm çıkmaz.

Ürün görev odaklı kalır. Seri, XP ve rozetler korunur. Her görev açılınca bir not sayfasıdır.

## Kapsam

İş iki sürüme bölünür. Bu doküman yalnızca 4.0'ı kapsar.

- **4.0:** yeni kayıt katmanı ve taşıma, yeni tasarım (açık/koyu), görev sayfası, uzun not, görsel, adımlar, gün bazlı tarih, arama, çöp kutusu, yeni mağaza görselleri.
- **4.1 (ayrı tasarım):** yedek alma/geri yükleme (ilk sırada), hatırlatıcı, tekrar eden görev, widget.

**Hedef dışı:** hesap, bulut, analitik, reklam, tablet, zengin metin, klasör/etiket, uygulama ikonu, React Native sürüm yükseltmesi.

**Başarısızlık sayılır:** güncelleme sonrası boş liste görmek; yazılan metnin haber vermeden silinmesi; hızlı görev eklemenin bugünkünden yavaş olması; uygulamanın ağ izniyle veri göndermesi.

## Yaklaşımlar

| Yol | Artısı | Eksisi |
|---|---|---|
| MMKV + dosyalar | Yeni veritabanı yok | Tüm veri bellekte; arama, sıralama ve çok kayıtlı yazma elle |
| **SQLite + görsel dosyaları (seçilen)** | İşlem bütünlüğü, sorgu, uzun metin | Bir native kütüphane, bir kerelik taşıma |

Kullanıcı kararı bize bıraktı ("Sen karar ver"). WatermelonDB ve Realm elendi: eşitleme odaklılar, burada eşitleme yok.

## Bugünkü durum

- MMKV varsayılan örneğinde her görev ayrı anahtar: anahtar = uuid, değer = `{id, text, date, done, isImportant}` JSON. `date` ISO metin; oluşturma veya son metin düzenleme zamanı.
- Repodaki 1.0, 3.0 ve 3.0.1 aynı formatı kullanır. İlk commit'ten önce yayınlanmış sürüm varsa formatı bilinmiyor: versionCode 2 geçmişte yok ve kod, hiçbir yerde yazılmayan `reminder-*` anahtarlarını atlıyor. Bu, daha eski bir sürüme işaret ediyor olabilir (bkz. Yayın öncesi sürüm kontrolü).
- Diğer anahtarlar: `progress` (seri/XP) ve olası eski `reminder-*`.
- Bilinen hatalar: tek bozuk JSON tüm listeyi boş gösterir; "tümünü seç" filtrede gizli olanları da seçer; toplu silme onaysız; pencere dışına dokununca yazılan metin gider; hedef halkası dolmaz.

## Kayıt katmanı

SQLite (`@op-engineering/op-sqlite`). RN 0.82 ile geliştirilen 15.1–15.2 serisinden sürüm sabitlenir. İlk iş, bu sürümün Android ve iOS'ta derlenip 5 MB metni yazıp okuduğunu göstermektir. Gösteremezse durulur ve kullanıcıya dönülür.

```sql
tasks(id TEXT PRIMARY KEY, title TEXT NOT NULL, note TEXT NOT NULL DEFAULT '',
      search_text TEXT NOT NULL, done INTEGER, important INTEGER,
      due_day TEXT,            -- 'YYYY-MM-DD' yerel gün veya NULL
      created_at INTEGER, updated_at INTEGER, completed_at INTEGER, deleted_at INTEGER)
subtasks(id, task_id, title, done, position)
attachments(id, task_id, file_name, width, height, position, created_at)
legacy_unreadable(key TEXT PRIMARY KEY, raw TEXT, reason TEXT)
meta(key TEXT PRIMARY KEY, value TEXT)
```

- WAL ve foreign key açık. Şema sürümü `PRAGMA user_version`.
- Liste sorgusu tam notu çekmez; ilk 200 karakteri alır.
- `progress` MMKV'de kalır. Küçük, çalışıyor, taşımak gereksiz risk. `react-native-mmkv` 3.3.3'te kalır.

### Uzun metin
Karakter sınırı ve sessiz kesme yok. Yazma durunca 500 ms sonra, ayrıca geri çıkışta ve uygulama arka plana geçerken kaydedilir. Ekranda "Kaydediliyor / Kaydedildi / Kaydedilemedi" görünür. Kaydedilemezse metin ekranda kalır ve "Tekrar dene" çıkar.

### Görseller
- Kaynak: galeri veya kamera. Uzun kenar en çok 2048 px, JPEG kalite 0,8. Görev başına en çok 10.
- Dosya uygulamanın özel belge klasöründe `attachments/<uuid>.jpg`. Veritabanında yalnızca dosya adı durur; tam yol iOS güncellemelerinde değişebilir. Base64 hiçbir yerde kullanılmaz.
- Ekleme: önce dosya kopyalanır, sonra satır yazılır. Silme: önce satır, sonra dosya.
- Açılışta satırı olmayan ve 24 saatten eski dosyalar temizlenir. Dosyası kayıp satır "Görsel bulunamadı" kutusu gösterir, çökmez.
- Android'de sistem fotoğraf seçici ve kamera uygulaması kullanılır; yeni izin istenmez. iOS'ta kamera açıklama metni eklenir.

## Eski kayıtların taşınması

İlk açılışta, liste çizilmeden önce çalışır.

1. MMKV'deki tüm anahtarlar okunur. `progress` ve `reminder-*` ayrılır, yerinde bırakılır.
2. Her kayıt **tek tek** çözülür; biri bozuksa diğerleri etkilenmez.
3. Alanlar:
   - `id` = MMKV anahtarı. JSON içindeki `id` farklıysa anahtar geçerli.
   - `date` geçerliyse `created_at` ve `updated_at`; değilse taşıma zamanı.
   - `done`, `isImportant` yalnızca `true` ise doğru. `completed_at` ve `due_day` boş kalır.
   - `text`: tek satır ve en çok 120 karakterse `title`. Çok satırlı, ilk satırı boş değil ve en çok 120 karakterse ilk satır `title`, ilk satır sonundan sonrası `note`. Diğer her durumda **metnin tamamı** `note`, başlık ilk dolu satırdan kısaltılır. Kural: özgün metin her zaman birebir geri kurulabilir.
4. `text` alanı olmayan, JSON olmayan veya metin tipinde olmayan kayıtlar ham haliyle `legacy_unreadable` tablosuna yazılır. Kullanıcı bir kez "N eski kayıt okunamadı" uyarısı görür. Ayrıca bu tabloda satır oldukça ana menüde "Okunamayan kayıtlar" kalır; ham metin oradan görülür ve paylaşılır. Metin tipinde olmayan değer için ham alan boş, neden dolu olur; MMKV'deki aslı durur.
5. Hepsi **tek işlemde** yazılır (`INSERT OR IGNORE`). Aynı işlem içinde geri okunup kaynakla karşılaştırılır: taşınan + okunamayan = kaynak sayısı ve her metin birebir aynı. **Tek bir kaydın** metni birebir geri okunamazsa o kayıt da `legacy_unreadable` tablosuna ayrılır (neden: `mismatch`), diğerleri taşınır; kullanıcı kilitli kalmaz. Sayılar uyunca `meta.legacy_migration = done` yazılır ve işlem tamamlanır.
6. Yalnızca veritabanının bütününü etkileyen hata (açılamama, disk doluluğu, uygulamanın kapanması) işlemi geri alır; sonraki açılışta baştan dener. Bu durumda **boş liste gösterilmez**: "Kayıtların güvende, taşıma tamamlanamadı" ekranı, "Tekrar dene" ve eski kayıtları metin olarak paylaşma düğmesi çıkar.

**Eski MMKV kayıtları taşıma sonrası silinmez.** Tek istisna: kullanıcının sildiği görev çöp kutusundan kalıcı çıkınca (elle veya 30 gün dolunca) eski kopyası da silinir; silinen metin cihazda kalmasın. Toplu temizlik 4.0'da yok.

Taşıma `recordCompletion` çağırmaz; XP, seri ve rozetler değişmez.

## Ekranlar

Görsel karşılıkları mockup'ta; farklılık varsa bu metin geçerli. Tema sistemi izler; menüden Sistem/Açık/Koyu seçilir. Renkler mockup'taki değişkenlerdir. Yazı tipi sistem yazı tipi.

**Ana ekran.** Başlık ve tarih; arama, ilerleme, menü düğmeleri. Altında **hafta şeridi**: bugünle biten 7 günün hedef halkası. Hedefi tutan gün (kayıtlı `goalMet`) dolu ve işaretli; hedefi sonradan değiştirmek geçmiş günleri bozmaz. Bugünkü hedef halkasının yerini alır.
Bölümler: Gecikmiş, Bugün, Yaklaşan, Tarihsiz, Tamamlanan (kapalı başlar). Boş bölüm gizlenir. Bölüm içinde önce önemli, sonra tarih, sonra yeni eklenen. Yalnız eski kayıtları olan kullanıcı hepsini Tarihsiz ve Tamamlanan'da görür.
Satır: tamamlama dairesi, iki satıra kadar başlık, tek satır özet (tarih, adım, not), ilk görselin küçüğü, yıldız. Kaydırma hareketleri korunur: sağa tamamla, sola sil.
Altta "Görev ekle": klavyenin üstünde tek satır açılır. Kaydet sonrası açık kalır, art arda eklenir. Bugün/tarihsiz seçimi vardır, varsayılan tarihsiz. Yarım metin kapanınca korunur.

**Görev sayfası.** Başlık, tarih, not, görseller, adımlar. Alt çubuk: galeri, kamera, adım, tarih. Menü: paylaş (yalnızca metin), sil. Görsele dokununca tam ekran açılır. Adımların hepsi bitince görev kendiliğinden tamamlanmaz; adımlar XP vermez.

**Arama.** Başlık, not ve adımlarda arar; Türkçe büyük/küçük harf ve aksan farkını yok sayar (`search_text`). Süzgeçler: Önemli, Görselli, Tamamlanan.

**Silme.** Silinen görev çöp kutusuna gider, 5 sn "Geri al" çıkar. Menüdeki "Silinenler"den geri alınır veya kalıcı silinir (onaylı). 30 gün sonra açılışta kalıcı silinir. Kazanılmış XP geri alınmaz.

**Çoklu seçim.** Uzun basınca açılır. "Tümünü seç" yalnızca görünenleri seçer. Toplu tamamlama korunur. Toplu silme de çöp kutusuna gider.

**İlerleme.** Seri, seviye, 7 günlük grafik, adlarıyla rozetler, günlük hedef.

TR ve EN tam. Dokunma alanı en az 48 dp, metin kontrastı WCAG AA, sistem yazı boyutuna uyum.

## Doğrulama

- **Birim testleri:** taşımanın her kuralı; emoji, Türkçe harf, boş satır, 1 MB metin, bozuk JSON, eksik alan, iki kez çalışma, yarıda kesilme.
- **Gerçek yükseltme testi (yayın şartı):** `664ea3d`'den derlenen 3.0.1 emülatöre kurulur, örnek kayıtlar girilir, 4.0 **üstüne** aynı imzayla kurulur. Görev sayısı, metinler, tamamlanma, yıldız, XP ve seri birebir karşılaştırılır. Release derlemesiyle de yapılır.
- **Yayın öncesi sürüm kontrolü (yayın şartı):** Play Console'da yayınlanmış tüm sürümler ve sürüme göre aktif kurulumlar incelenir. Repo dışı bir sürümün aktif kullanıcısı varsa paketi indirilir, kayıt yeri incelenir, taşımaya ikinci kaynak ve ikinci yükseltme testi eklenir.
- 100 bin karakterlik notta yazma, 2000 görevde liste, 10 görselli görev emülatörde denenir.
- iOS'ta yayın yok varsayılır (paket kimliği hâlâ şablon). Simülatörde derlenir ve temel akış denenir.

## Mağaza

- TR ve EN 5'er ekran: ana ekran, görev sayfası, arama, ilerleme, koyu ana ekran. Emülatörden, örnek veriyle.
- Öne çıkan görsel yeni renklerle yenilenir. Açıklama, sürüm notu, `PRIVACY.md` ve `CHANGELOG.md` güncellenir. Gizlilik metni görselleri ve SQLite'ı anlatır; olmayan hatırlatıcı 4.1'e kadar çıkarılır.
- Sürüm 4.0.0, versionCode 5. Play'e yükleme ve yayın kullanıcının onayıyla. Öneri: kademeli yayın, önce %10.

## Uygulayana bırakılan

Bileşen ve dosya düzeni, animasyon ayrıntıları, simge seti, yardımcı kütüphanelerin tam sürümleri. Tüm kütüphaneler RN 0.82 ile uyumlu olmalı. Commit edilmemiş telefon-only değişiklikleri (`AndroidManifest.xml`, `project.pbxproj`) korunur.

## Uygulama sırası

1. SQLite derleme kanıtı 2. Kayıt katmanı ve taşıma 3. Tema ve ana ekran 4. Görev sayfası ve görseller 5. Arama, çöp kutusu, seçim, ilerleme 6. Yükseltme testi 7. Mağaza görselleri ve metinler
