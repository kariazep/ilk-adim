# Y7 — Yerel karşılıklar ve web barındırma sökümü: aşama planı

> **Yürütme:** CLAUDE.md "Çalışma düzeni" (2026-11-17). Takım lideri (Fable 5.2) plan, kart ve denetimi yazar; kodu yalnız
> `start_session` ile açılan Opus 5.5 işçi oturumları yazar (koşu başına en fazla 4 çakışmayan paket). Agent aracı ve iş
> akışı kullanılmaz. Bu belge AŞAMA düzeyindedir: koşu listesi, sıra, kapsam, kabul kapıları, paket onayları, silme listesi
> ve karar noktaları. Her koşunun PAKET KARTI (dosya listesi + arayüz imzaları + komut düzeyinde kabul ölçütü) o koşu
> başlarken yazılır, `docs/superpowers/plans/y7-kartlar/` altında kalıcı tutulur ve ayrıca onaya sunulur (K-Y4-4 emsali).
> **DURUM: ONAYLI 2026-12-11 — kullanıcı "Onaylıyorum": plan geneli + K-Y7-1 (a) tarayıcı kipi tam kapanır, seçili
> akışlar masaüstü e2e'ye taşınır · K-Y7-2 (a) `drand-client` eklenmez, iki aktarıcı karşılaştırması kalır, imza tutanağa
> yazılır · K-Y7-3 (a) yalnız sürüm aralığı içindeki yükseltmeler + güvenlik düzeltmeleri — hepsi önerilen seçenek; lider
> kararları K-Y7-4 … K-Y7-13 itirazsız geçti. Bu kararlar bağlayıcıdır.**
> **AŞAMA KAPANDI 2026-12-16:** on koşunun onu bitti (son koşu commit'i `4c61afd6`, kural değişikliği `f9433976`); Y8 planı
> girdileri yol haritası §2'nin Y7 kapanış notunda.

**Goal:** Y6 sonunda pencerede açılan ama dosya saklaması, gece işleri ve kura rastgelelik kaynağı çalışmayan uygulama,
bulut hizmeti gerektirmeyen tam bir yerel uygulamaya döner: dosyalar yerel klasörde durur, PDF'ler ve gece işleri
uygulamanın kendi sürecinde çalışır, kura yerel Sahne Modu penceresiyle yapılır; ardından web döneminden kalan giriş
ekranı, tarayıcı kipi ve barındırma dosyaları sökülür.

**Architecture:** Yol haritası ilkesi "önce karşılığını kur, sonra sök" sırayı belirler. **Kur (Y7-1 … Y7-6):** ağ
geçidine `/storage/v1` (yerel klasör) → sunucu programlarının dosya ve PDF yolları + oturum doğrulaması → zamanlayıcı →
kura → tanılama paketi → Windows oturum kapanışında temiz duruş. **Sök (Y7-7, Y7-8):** giriş ekranı ve tarayıcı kipi →
barındırma dosyaları, realtime taklidi, "bulut bekçisi". **Kapat (Y7-9, Y7-10):** kalan web paketlerinin yükseltilmesi
(bağımlılık koşusu) → paketli programla sanal makine kabul turu ve belgeler. SQL iş kuralları, RLS ve pgTAP değişmez;
sunucu programlarının kaynağı `supabase/functions` altında kalır ve yalnız davranış gerektiriyorsa değişir.

**Tech Stack:** Y6'daki yığın aynen (Electron 45, PostgreSQL 17.12 theseus, PostgREST 16.5, TypeScript 6, vitest 5,
Playwright `_electron`, pdf-lib 1.17.1 + fontkit 1.1.1). Yeni çalışma zamanı paketi ÖNERİLMİYOR; tek aday `drand-client`
1.4.2'dir ve K-Y7-2'de sorulur. Hyper-V sanal makinesi `IlkAdimDeneme` (Y7-6 ve Y7-10).

**Spec:** `docs/superpowers/specs/2026-11-08-yerel-windows-gecisi-design.md` §5 ("Kura", "Yardım Merkezi", "Hata
bildirimi", "Dönüşenler"deki halka açık kura satırı), §6 madde 3, 4, 6, 7, 8, 15, §10, §11, §14 Y7 satırı · yol haritası
`docs/superpowers/plans/2026-11-11-yerel-windows-gecisi-ana-yol-haritasi.md` §2 Y7 + "Y6 KAPANDI" notundaki "Y7 planı
girdileri" + §3 (envanterler, kural değişiklikleri) + §4 Y7 silme özeti + §5 (iki Y7 kalemi) · Y6 aşama planı
`docs/superpowers/plans/2026-12-08-y6-masaustu-cekirdegi-plani.md` "Y7'ye ve sonrasına bırakılanlar" ve "Ölçülen
olgular"daki devir satırları · Y6-8 kartı `y6-kartlar/y6-8-paket-vm-kabul-kapanis.md` (K-Y6-26 kaydı, aday yollar) ·
`teknik-mimari.md` §21.

## Global Constraints

- **Anti-hedefler (tasarım §2) bağlayıcı:** iş kuralı arayüzde ya da Node tarafında yeniden yazılmaz · veritabanı, API ve
  dosya sunumu yalnız `127.0.0.1` dinler · sağlık verisi şifresiz diskte açık kalmaz · kullanıcı verisi kaybolmaz.
- **Yollar (K-YW-20):** dosyalar `<veri kökü>\dosyalar\<kova>\…` altında; diskteki yol yalnız ASCII ve uygulamanın
  ürettiği adlardan oluşur — kullanıcının verdiği dosya adı disk yoluna GİRMEZ (kayıtta durur).
- **Geliştirme kopyası ürüne dokunmaz:** Electron yalnız `node arac/electron-kos.ts` ile ve her koşuda `ILKADIM_VERI`
  ile açılır; paketli program ve kurucu geliştirme bilgisayarında ASLA çalıştırılmaz (yalnız sanal makine);
  `C:\ProgramData\IlkAdim` altına bu bilgisayarda hiçbir şey yazılmaz; disk şifrelemesi durumunu değiştiren komut koşulmaz.
- **Süreç kuralları:** `taskkill /f` ve `%TEMP%` parola dosyası kullanılmaz; psql'e SQL yalnız standart girdiden;
  `ELECTRON_RUN_AS_NODE` temizlenir.
- **Çift kip Y7-7'ye DEK sürer:** Y7-1 … Y7-6 koşularında tarayıcı kipinin kapıları da yeşil kalır (`apps/web` içinde
  `tsc --noEmit`, tam vitest, `npm run lint`, `npm run build` + `check:bundle` + `check:headers`; `apps/web` kaynağı
  değişen koşuda ilgili web e2e). Y7-7'den sonra kapı listesi o kartın yazdığı yeni listedir.
- **Söküm ilkeleri (yol haritası Global Constraints) bağlayıcı:** her söküm kendi commit'inde yeşil; bekçi eşiği ve
  `plan()` değişimi aynı işte ve gerekçeli; söküm öncesi "çağıran son gövdeler" taraması kabul ölçütünde; sahte yeşile
  dikkat (üyelik ve veri fikstürleri korunur); `teknik-mimari.md` aynı commit'te.
- **Veritabanı:** migration yalnız kartta gerekçesiyle (beklenen: kura halka açık işlevlerinin sökümü, mazeret belgesi
  yolu). Damga `20261212100000`'den büyük; başta geri alma yorumu; fonksiyon yaratan migration G40 üçlü revoke yazar;
  `not in` alt sorgu yasak; işlev gövdeleri katalogdan alınır (migration metninden değil). Her migration'dan sonra
  291 + yeni migration gömülüde hatasız, parite farkı 0 ve gömülü pgTAP yeniden ölçülür.
- **Sağlık kilidi:** yeni bir sağlık verisi yolu (dosya, PDF, dışa aktarma) açan kart ağ geçidi sağlık kapısını ve
  `saglik-katalog-bekcisi`ni aynı işte günceller; kilitliyken istek atılmaz (`useSaglikKilidi`).
- **Tek yönetici, tasarım sistemi, i18n:** arayüzde rol ya da izin soran kod yazılmaz; yeni ekranlar yalnız
  `components/ui/` ile, üç durum + sağlıkta "kilitli"; arayüz ve ana süreç metinleri mesaj dosyasından; UI paketlerinde
  `frontend-design` devrede.
- **Bağımlılıklar:** `apps/web` ve `apps/desktop` paketleri Y7-9'a dek dondurulmuş kalır (K-YW-12). Yeni paket yalnız
  bu planın onayladığı (K-Y7-2 (b) seçilirse `drand-client`) ve yalnız bağımlılık koşusunda; başka paket = yeniden onay.
- **Gizli değerler** hiçbir çıktıya, günlüğe, tanılama paketine, ölçüm dosyasına ve teste yazılmaz.
- **Gerçek okul verisi bu aşamada HİÇBİR yerde açılmaz** (K-YW-51); bütün ölçümler tohum ve test verisiyledir.
- **Sanal makine** koşuları liderin adımıdır: bağımsız süreçte başlar, önce kullanıcıya haber verilir, bitince
  `durum=Off kontrolNoktalari=temiz` doğrulanır; süre ölçen tur masaüstü e2e ile aynı anda koşulmaz.
- Yoruma satır numarası yazılmaz (G107); işçi kuralları CLAUDE.md "İşçi alt oturum" maddesidir; silinecek dosyalar
  kartta birebir listelenir (silme onayı = kart onayı); işçi `graphify update` koşmaz.
- **Lider kabulü her koşuda:** `git diff --name-only` ↔ kart listesi · `apps/desktop` içinde `npm run typecheck`,
  `npm run lint`, `npx vitest run`, `npm run e2e`, `npm run duman`, `node arac/pgtap-kos.ts` · geçerli web kapıları ·
  kartın kendi ölçütleri · koşu sonunda `graphify update .`.

## Ölçülen olgular (2026-12-11, HEAD `fe582268`, çalışma ağacı temiz)

| Olgu | Değer | Kanıt |
|---|---|---|
| Lider oturumu | model `claude-fable-5-2`, efor `high` | `get_session` |
| Tabanlar (Y6 sonu) | masaüstü vitest 60 dosya / 921 test, masaüstü e2e 84 / 84 (9 spec dosyası) · web vitest 409 / 7 373 · web e2e 30 spec / 57 · pgTAP 116 dosya / 4 952 iddia (gömülü %100) · tablo 72 · politika 103 + storage 13 · public işlev 178 · zamanlanmış iş 6 · sunucu programı 16 · migration 291 · `check:bundle` 247,78 KB / 296 KB | yol haritası §6 Y6 satırı; `ls` |
| Ağ geçidinde dosya saklama | YOK: `/storage/v1/*` 404 döner | `apps/desktop/src/cekirdek/gecit/gecit.ts` başlık yorumu ve yönlendirme dalı |
| Kovalar | 8: `bulletin-photos`, `child-photos`, `class-media`, `documents`, `finance-documents`, `org-logos` (herkese açık), `payment-receipts`, `report-photos` (`support-attachments` Y3'te düştü) | `insert into storage.buckets` taraması + Y3 migration'ındaki silme |
| Arayüzün dosya saklama yüzeyi (`apps/web/src`) | 10 `api.ts` dosyası; doğrudan kova erişimi dört kovada (`child-photos`, `class-media`, `org-logos`, `report-photos`); çağrı türleri: `uploadToSignedUrl` 8, `upload` 3, `createSignedUrl` 3, `remove` 2, `getPublicUrl` 1 | `grep -rE` |
| Sunucu programlarının dosya saklama yüzeyi | 13 dosya (11 program + `_shared/magic-bytes.ts` + `_shared/pdf-yazici.ts`); çağrı türleri: `remove` 30, `createSignedUploadUrl` 7, `list` 7, `createSignedUrl` 3, `download` 2, `upload` 2. `magic-bytes.ts` imzalı adresi `Range: bytes=0-31` başlığıyla okur — yerel sunum aralık isteğini desteklemelidir | `grep -rE` |
| Sunucu programları | 16 klasör; arayüzden çağrılan 14 ad (`functions.invoke` 59 satır; en çok `manage-lottery` 18, `manage-fees` 7). Programlar derleme anında JavaScript'e çevrilir ve ANA SÜREÇTE, aynı süreç içinde koşar (uzun iş pencereyi tıkayabilir — ölçülmedi) | `ls`, `grep`, `ef-kabuk.ts` başlık yorumu |
| Oturumu kendisi doğrulamayan programlar | 5: `create-organization`, `lottery-verify`, `manage-child`, `manage-fees` ve Y6-4 kaydına göre `lottery-report` (bu taramada `lottery-report` bir doğrulama çağrısı gösterdi — kesin liste Y7-2 kartında gövde okunarak çıkar) | `grep -c "getUser\("` + Y6-4 ölçüm satırı |
| Dışa giden istek | yalnız kura: `_shared/beacon.ts` iki aktarıcıyı (`api.drand.sh`, `drand.cloudflare.com`) paralel dener. Bugünkü denetim: iki aktarıcının imzası aynı mı + `randomness == sha256(imza)`; zincir açık anahtarıyla imza doğrulaması YOK; `drand-client` paketi kullanılmıyor | dosya |
| Zamanlanmış işler (yaşayan 6) | `mark-overdue-invoices` 00:30 · `cleanup-idempotency-keys` 01:00 · `scan-attendance-alerts` 01:45 · `purge-departed-children` 02:00 · `purge-audit-log` 02:15 · `anonimize-lottery-applications` 03:30 (her biri tek `public` işlevini çağırır). Gömülüde `cron` yalnız tablo taklididir, işleri koşturan YOK. Dosya imhası (`purge-storage`) gece işi değildir: yönetici KVKK ayar sayfasından tetikler | `cron.schedule` / `cron.unschedule` taraması; `features/privacy/api.ts` |
| Halka açık kura yüzeyi | `routes/kura.tsx` + `features/kura-public/` (Sahne bileşeni dahil) `lottery-verify` programını oturumsuz ve `VITE_SUPABASE_URL` ile doğrudan çağırır; iki `lottery_public_*` işlevi Y3'ten beri bu yüzden durur (K-Y3-1) | `grep`, yol haritası §4 Y3 notu |
| Köprüler | `pdfKaydet` köprüsü yazılı ve sınanmış, hiçbir ekrandan çağrılmıyor (yalnız vitrin); "varsayılan programla aç" köprüsü YOK | `grep -rn pdfKaydet` |
| Giriş ve tarayıcı kipi | `routes/auth/login.tsx`, `features/auth/` (`signInWithPassword`, `signOut`, `updateUser`), `/login` anan 10 kaynak dosya; `VITE_SUPABASE_URL` / `VITE_SUPABASE_ANON_KEY` okuyan: `lib/supabase.ts`, `vite.config.ts`, `features/kura-public/api.ts` ve 7 web e2e spec'i; `ui:tara` ve `ui:dugme` araçları tarayıcıda `/login` üzerinden oturum açar | `grep`, `ls` |
| Barındırma izleri | `apps/web/netlify.toml`, `public/_headers` (HSTS + Supabase / Turnstile / Sentry kaynaklı CSP), `public/_redirects`, `scripts/check-security-headers.mjs`, `scripts/check-bundle-budget.mjs`, `index.html` sosyal paylaşım etiketleri (`og:image` silinmiş siteyi gösterir) + `public/og-image.png`, `.env.example` içinde Sentry / Turnstile / Google blokları, `emails/` (3 dosya), paketler `@sentry/react` ve `@sentry/vite-plugin` (kodu Y3'te söküldü) | `ls`, `cat`, `package.json` |
| CI'nin sökülecek komutlara bağı | `saas-ci.yml` şunları koşar: `check:bundle` (iki kez, biri "Sentry DSN açık" derlemesiyle), `check:headers`, Docker'lı pgTAP, `dev` push'unda `saas-e2e.yml` tetiği | dosya |
| Realtime | arayüzde `.channel(`, `removeChannel`, `postgres_changes` 0 satır. Kalan izler: `apps/desktop/taklit/03b-realtime.sql` (1 191 satır) + onu yükleyen `cekirdek/taklit.ts`, `supabase/config.toml` `[realtime]` bloğu, 5 geçmiş migration | `grep` |
| Yardım ve şablon metinler | yardım kataloğu Y3-5a'da istemciye gömüldü (47 konu, Y4 sonu); duyuru şablon kitaplığı var (`features/announcements/components/sablon-kutuphanesi.tsx`); tanılama paketi kodu YOK | yol haritası, `grep` |
| Web paketleri | 34 çalışma + 19 geliştirme paketi; 40'ı eski: 32'si sürüm aralığı içinde yükselir, 8'i yalnız aralık dışına yükselir (`typescript` 7, `jsdom` 31, `@testing-library/jest-dom` 8, `lucide-react`, `react-hook-form`, `@tanstack/react-query`, iki Sentry paketi); aralık içinde yükselen ikisinin ayrıca yeni ana sürümü var (`@hookform/resolvers` 7, `@types/node` 26). `npm audit`: web 18 bulgu (1 kritik, 2 yüksek, 15 orta), masaüstü 19 bulgu (1 yüksek, 18 orta) — kök paketler Y7-9 kartında adıyla çıkarılır | `npm outdated --json`, `npm audit --json` |
| Windows oturum kapanışı (K-Y6-26) | Windows, konsola bağlı `postgres.exe` / `postgrest.exe` süreçlerini oturum sonu sorusundan en çok 215 ms sonra kendisi sonlandırır; oturum sonu başladıktan sonra yeni süreç başlatılamaz; veri beş koşunun beşinde yerinde, sonraki açılış kurtarmayla 7,2 – 8,5 sn. Hazır olanlar: süreç çizelgeli K-5 koşucusu ve süreç başlatmadan hızlı kapanış isteği (PostgreSQL işaret borusu). Uygulama içinden beklemek yeniden önerilmez (iki deneme işe yaramadı) | Y6-8 kartı |
| Docker yığını | plan yazılırken KAPALI (Docker Desktop çalışmıyor). Yerel `test db`, parite ve web e2e kapıları için açılır; lider Terminal panelinden başlatır | `docker ps` |
| Sanal makine | `IlkAdimDeneme`, kontrol noktası `temiz` (Y6-8 sonunda `Off` doğrulandı) | Y6 kapanış kaydı |

Çıkarımlar: (1) Dosya saklama iki çağıranı aynı anda karşılamalıdır: arayüzün doğrudan kova erişimi (yetki
`storage.objects` politikalarından gelir) ve sunucu programlarının servis anahtarlı erişimi. (2) "Kura drand ana
süreçten" koşulu bugün yapısal olarak sağlanıyor (programlar ana süreçte koşuyor); açık olan, dışa giden isteğin
paketli programda çalıştığının ve internetsiz davranışın ölçülmesidir. (3) Realtime sökümü arayüze dokunmaz; yalnız
taklit SQL'i ve yükleyicisidir. (4) Tarayıcı kipini kapatmak yalnız giriş ekranını değil, 30 web e2e spec'ini, iki
arayüz tarama aracını ve CI'nin dört adımını etkiler — bu yüzden ayrı koşudur ve K-Y7-1 kullanıcı kararıdır.

## Envanterler (yol haritası §3 gereği bu planın ürettikleri)

**Yaşayan altı gece işi (öneri; kesin davranış Y7-3 kartında):**

| İş | İşlev | Tür | Yerel davranış önerisi |
|---|---|---|---|
| `mark-overdue-invoices` | `mark_overdue_invoices()` | bakım | sessiz; açılışta telafi + açıkken günde bir |
| `cleanup-idempotency-keys` | `cleanup_idempotency_keys()` | bakım | sessiz |
| `scan-attendance-alerts` | `scan_attendance_alerts()` | uyarı üretimi | sessiz; sonuç zil ve panoda |
| `purge-departed-children` | `purge_departed_children()` | KVKK imhası | "Bekleyen imha" onay ekranı; onaysız koşmaz |
| `purge-audit-log` | `purge_audit_log()` | KVKK saklama süresi | onay ekranı (kartta kesinleşir) |
| `anonimize-lottery-applications` | `anonimize_lottery_applications()` | KVKK anonimleştirme | onay ekranı (kartta kesinleşir) |

**Realtime kullanan ekranlar:** yok (0 satır). Sökülecek izler "Ölçülen olgular"daki Realtime satırındadır.

## Karar noktaları (onayda bağlayıcı olur)

Kullanıcı kararı isteyenler (her birinde ilk seçenek önerilendir):

- **K-Y7-1 — Tarayıcı kipinin kapanma biçimi ve web uçtan uca testleri.** (a) **Tam kapanış:** giriş ekranı ve
  `VITE_` ortam okuması silinir; uygulama yalnız kendi penceresinde çalışır. 30 web e2e spec'inden masaüstünde karşılığı
  olmayan akışlar masaüstü e2e'ye taşınır, kalanı silinir — spec başına "taşınır / zaten kapsanıyor / bilinçli
  bırakılır" tablosunu lider Y7-7 kartında çıkarır ve onaya sunar (tasarım §14 "seçili Electron uçtan uca akışları").
  `ui:tara` ve düğme taraması Electron penceresini sürecek biçimde uyarlanır (teslim kapısı `ui:tara` ister). Docker
  yığını yalnız yerel pgTAP ve parite için kalır; kaderi Y8 kararıdır. (b) Geliştirici için tarayıcı kipi kalır (giriş
  ekranı yalnız geliştirme derlemesinde): iki kipin bakımı sürer, "bulut bekçisi" kalıcı istisna taşır.
- **K-Y7-2 — Kura rastgelelik imzasının doğrulanması (`drand-client` paketi).** (a) **Paket eklenmez:** bugünkü denetim
  (iki bağımsız aktarıcının aynı imzayı vermesi + özet eşitliği) korunur; tur numarası ve imza tutanağa yazılır, isteyen
  sonradan bağımsız araçla doğrulayabilir. Yeni paket ve bakım yükü yok. (b) `drand-client` 1.4.2 eklenir (bağımlılık
  koşusunda), imza zincirin açık anahtarıyla uygulama içinde doğrulanır — tasarım §5 bunu anar; halka açık doğrulama
  sayfası kalktığı için uygulama dışında doğrulayan kalmaz.
- **K-Y7-3 — Kalan web paketlerinin yükseltme kapsamı (Y7-9).** (a) **Sürüm aralığı içindeki 32 yükseltme + güvenlik
  bulgularının düzeltmesi + kullanılmayan iki Sentry paketinin kaldırılması;** masaüstü paketi aynı sürümlere çekilir
  (TypeScript, vitest, ESLint, Playwright iki pakette aynı kalır), Electron 45 serisinin son yamasına geçilir. Ana sürüm
  atlamaları (`typescript` 7, `@hookform/resolvers` 7, `jsdom` 31, `@testing-library/jest-dom` 8, `@types/node` 26) ve
  aralık dışı küçük sürümler teslimden sonraya kalır; güvenlik bulgusu bunlardan birini gerektirirse kartta adıyla
  sorulur. (b) Hepsi en son sürüme (ana sürümler dahil) tek koşuda.

Lider kararları (itiraz yoksa bağlayıcı):

- **K-Y7-4 — Plan biçimi ve koşu sayısı:** bu belge aşama düzeyinde onaylanır; her koşunun kartı koşu başında yazılıp
  ayrıca onaylanır. Koşu sayısı 10'dur (yol haritası tahmini 7): Y6'dan devreden iki iş (oturum kapanışında temiz
  duruş, programların oturum doğrulaması) ve paketli kabul turu ayrı koşu oldu; önceki aşamalar tahminin 1,3 – 1,8
  katı sürdü.
- **K-Y7-5 — Dosya saklamanın yeri ve biçimi:** ağ geçidi `/storage/v1` altında yalnız bu kod tabanının kullandığı
  uçları sunar (yükleme, imzalı yükleme, imzalı okuma, herkese açık okuma, indirme, listeleme, silme). Nesne kaydı
  `storage.objects` tablosunda durur ve yetki o tablonun 13 politikasıyla VERİTABANINDA denetlenir (Node tarafında
  yetki kuralı yazılmaz); dosyanın kendisi `<veri kökü>\dosyalar\<kova>\…` altındadır. Kilitliyken ve sağlık
  kilidindeyken dosya uçları da kapanır. Veritabanına erişim yolu (PostgREST'in `storage` şemasını sunması ya da başka
  yol) Y7-1'in ilk adımında ÖLÇÜLÜR; yeni paket gerektiren yol seçilmez, gerekiyorsa kullanıcıya sorulur.
- **K-Y7-6 — Sunucu programlarının kaynağı yerinde kalır:** `supabase/functions` taşınmaz, yeniden adlandırılmaz
  (Docker / Deno denetimi kararı Y8). Y7'de program kaynağı yalnız davranış gerektiriyorsa değişir: oturum
  doğrulaması, halka açık kura dalları, dosya yolları. `deno check` kapısı CI'da durduğu sürece geçerli kalır.
- **K-Y7-7 — Zamanlayıcı paketsizdir:** ana süreçte kendi saat denetimi (açılışta kaçırılanlar bir kez telafi edilir,
  açıkken günde bir); son koşu kaydının yeri ve işlerin çağrılma yolu Y7-3 kartında ölçümle seçilir.
- **K-Y7-8 — İmha öncesi yedek Y8'e bağlanır:** tasarım, imhadan önce kendiliğinden yedek ister; yedek Y8-4'te yazılır.
  Y7'de imha yalnız onay ekranından geçer; "imhadan önce yedek" Y8-4 kartının ZORUNLU ölçütü olarak buraya yazıldı
  (gerçek veri Y10 pilotuna dek açılmaz).
- **K-Y7-9 — Tanılama paketi tek düz metin dosyasıdır:** Ayarlar'da "Tanılama paketi oluştur" → kullanıcının seçtiği
  yere `IlkAdim-Tanilama-<tarih>.txt` (son günlük satırları + sürüm + ortam özeti; kişisel veri, okul adı ve gizli
  değer yok). Sıkıştırılmış arşiv yazılmaz (yeni paket gerekir; kullanıcı dosyayı açıp ne gönderdiğini okuyabilir).
- **K-Y7-10 — CI'ye en az dokunuş:** Y7'de silinen bir komutu çağıran `saas-ci.yml` adımı AYNI commit'te çıkarılır
  (söküm yeşil kalsın diye); başka CI değişikliği yapılmaz, CI'nin masaüstüne taşınması Y8'dir. Değişiklik yerelde
  yalnız okunarak doğrulanır; gerçek doğrulama Y7 kapanış push'undaki `ci` koşusudur (deneme-yanılma yok).
- **K-Y7-11 — "Bulut bekçisi"nin tanımı:** `apps/`, `packages/`, `supabase/functions` ve `.github/` altında bulut
  hizmeti izini arayan tek vitest dosyası (Netlify, Sentry, Turnstile, Google ile giriş, `supabase.co` adresleri,
  HSTS, `VITE_` ortam okuması, realtime kanalı, giriş rotası). "0 iz" = izin listesi dışında eşleşme 0. İzin listesi
  adıyla ve gerekçesiyle yazılır: geçmiş migration'lar, tarihli belgeler, Y8'e kalan yerel yığın dosyaları
  (`supabase/config.toml`, iki iş akışı). Mevcut dar bekçiler (`firebase-guard`, `sentry-import-bekcisi`,
  `platform-kimlik-kalinti-bekcisi`, `https-guard`) kartta tek tek "kalır / bulut bekçisine erir" diye karara bağlanır.
- **K-Y7-12 — Oturum kapanışında temiz duruş ölçümle yürür:** Y7-6'nın ilk evresi aday yolları sanal makinede ölçer.
  Paket gerektirmeyen bir yol temiz duruşu sağlıyorsa ürüne yazılır. Hiçbiri sağlamıyorsa ya da yalnız yerel çağrı
  paketiyle sağlanıyorsa lider durur ve seçenekleri (yeni paket / kurtarmayla açılışın kabulü) kanıtıyla kullanıcıya
  taşır.
- **K-Y7-13 — Y7'de YAPILMAYANLAR:** yedek, geri yükleme, güncelleme, lisans ekranı, kurucunun son hâli, CI'nin
  masaüstüne taşınması, Docker / CLI pini kararı, deneme klasöründeki yedi aracın taşınması (Y8) · simge, açılış
  görseli, erişilebilirlik kalemleri (Y9) · hukuki metinlerin yeniden yazımı, belgelerin tam yeniden yazımı,
  `README.en.md`in baştan sona yeniden yazımı (Y10; Y7'de yalnız "Status" paragrafı düzeltilir).

## Paket onayları

Y7'de yeni paket önerilmiyor. Koşullu tek aday: `drand-client` 1.4.2 (`apps/desktop`, çalışma) — yalnız K-Y7-2 (b)
seçilirse, Y7-9 bağımlılık koşusunda kurulur ve kura kartının imza doğrulaması o koşudan sonraya kayar. Y7-9'da
KALDIRILANLAR: `@sentry/react`, `@sentry/vite-plugin` (`apps/web`; kodu Y3'te söküldü).

## Modül yerleşimi (imzalar kartlarda kesinleşir)

```
apps/desktop/src/cekirdek/
  gecit/dosya-*.ts      /storage/v1 uçları: istek çözümleme, imzalı adres, aralık isteği, yetki çağrısı (Y7-1)
  dosyalar/             disk yerleşimi: kova klasörleri, ad üretimi, atomik yazma, yetim temizliği (Y7-1)
  zamanlayici/          iş listesi, son koşu kaydı, telafi, bekleyen imha durumu (Y7-3)
  tanilama/             tanılama metninin üretimi ve ayıklama kuralları (Y7-5)
  surec/                oturum kapanışında temiz duruş için süreç başlatma değişikliği (Y7-6; ölçüme bağlı)
apps/desktop/src/ana/
  kopruler/             yeni köprüler: varsayılan programla aç, Sahne Modu penceresi, bekleyen imha, tanılama
apps/web/src/
  features/masaustu/    bekleyen imha onay ekranı, tanılama düğmesi (Ayarlar)
  features/lottery/     Sahne Modu (bugünkü `features/kura-public` bileşenlerinden yerel pencereye taşınanlar)
packages/shared/src/masaustu-kopru.d.ts   her kart eklediği köprü alanını imzasıyla yazar
apps/web/tests/bulut-bekcisi.test.ts      Y7-8
```

Koşular arası sözleşme: dosya saklama uçları (Y7-1 → Y7-2 PDF ve belge programları, Y7-4 tutanak, Y7-10 tur) ·
"varsayılan programla aç" köprüsü (Y7-1 → Y7-2, Y7-4) · program çağrı kabuğundaki oturum bağlamı (Y7-2 → Y7-3
zamanlayıcının servis çağrıları, Y7-4 kura) · Sahne Modu penceresi kuralı (Y7-4 → Y7-7 rota temizliği) · masaüstü e2e
yardımcıları (her koşu kendi senaryosunu ekler → Y7-7 taşıma tablosu bunları "zaten kapsanıyor" diye sayar).

## Review Focus

1. **Dosya ile kayıt ayrışır:** yükleme yarıda kesilir, uygulama yazarken kapanır, disk dolar, aynı ada ikinci yükleme
   gelir, silme yarıda kalır → kayıt varken dosya yok ya da dosya varken kayıt yok durumu kullanıcıya bozuk bağlantı
   olarak yansımaz; yazma atomiktir, yetim dosya temizlenir, hata anlaşılır metinle görünür. Test: Y7-1.
2. **Dosya yolundan kaçış ve kilit delinmesi:** nesne adında `..`, mutlak yol, ters bölü, Türkçe ve çok uzun ad; süresi
   dolmuş ya da başka nesne için üretilmiş imzalı adres; uygulama kilitliyken ve disk şifrelemesi kapalıyken evrak
   taraması (aşı kartı, RAM raporu) isteği; pencere dışından `127.0.0.1` isteği → hiçbiri dosya döndürmez, hiçbiri veri
   kökünün dışına yazmaz. Test: Y7-1 (ve sağlık kapısı bekçisi).
3. **Gece işleri yanlış zamanda ya da iki kez koşar:** bilgisayar günlerce kapalı kalır, saat geri alınır, iş sürerken
   uygulama kapanır, uygulama kilitliyken zaman gelir, iki gün üst üste açık kalır → kaçırılan iş açılışta bir kez
   koşar, aynı gün ikinci kez koşmaz, imha onaysız HİÇ koşmaz, yarıda kalan iş sonraki açılışta tamamlanır. Test: Y7-3.
4. **İnternet yokken uygulama takılır:** kura rastgelelik kaynağına erişilemez, erişim yavaştır, iki aktarıcı farklı
   yanıt verir → kura salon yoluyla tamamlanır ve tutanak yöntemi yazar; yardım, PDF, yazı tipi ve hiçbir ekran dış
   adres beklemez. Test: Y7-4 (aktarıcı sahtesiyle) + Y7-10 sanal makinede ağ kapalı senaryosu.
5. **Söküm kapsanan akışı testsiz bırakır ya da uzun iş pencereyi dondurur:** giriş ekranı ve web e2e silinirken bir
   akışın tek testi de gider; bekçi izin listesi körlemesine genişler; toplu PDF ya da veri paketi ana süreci tıkar,
   pencere yanıt vermez, boşta kilit sayacı sapar → her silinen spec için taşıma tablosunda karşılık; izin listesinin
   her satırı gerekçeli; uzun program sırasında pencere tıklamaya yanıt verir. Test: Y7-2 (tıkama ölçümü), Y7-7
   (taşıma tablosu), Y7-8 (bekçi öz-testi).

---

## Koşular (sıra bağlayıcı; her biri tek commit)

Paket sütunu taslaktır (dosya listesi, imzalar ve efor kartta kesinleşir). "VM" = sanal makine adımı (lider koşar).

| Koşu | İş | Paket taslağı | Kabul özeti (kartta komut + beklenen çıktı olur) |
|---|---|---|---|
| **Y7-1 Dosya saklama** ✅ (koşu bitti 2026-12-14; kayıt `y7-kartlar/y7-1-dosya-saklama.md` "Koşu kaydı"; mazeret belgesi yolu K-Y7-14 (a) ile Y7-5'e taşındı) | ÖNCE ölçüm: `storage.objects` politikalarının yerelde nasıl uygulatılacağı (K-Y7-5). Sonra: ağ geçidinde `/storage/v1` uçları; 8 kova için disk yerleşimi, atomik yazma, yetim temizliği; imzalı adresler ve aralık isteği; herkese açık `org-logos`; pencerenin içerik güvenlik kuralında ve oturum süzgecinde yerel dosya adreslerine izin (Y6-3 devri K2: resim, video, indirme); dosya türü doğrulaması (`magic-bytes`) ve rıza kapıları aynen; evrak taramalarının sağlık kilidi (Y6-7 devri); "varsayılan programla aç" köprüsü; K-Y6-10 ekran turundaki dosya istisnalarının kapanması; mazeret belgesi yolu (K-Y5-20: kolon, parametre, bağlantı — sök / koru kararı kartta sorulur) | P1 ağ geçidi dosya uçları + yetki (`high`) · P2 disk yerleşimi çekirdeği (`high`) · P3 pencere kuralları + köprü (`high`) → P4 arayüz uyarlamaları + uçtan uca (Evre B, `high`) | Electron testi: çocuk fotoğrafı, evrak, galeri videosu, dekont, logo yükle → gör → indir → sil, dört doğrudan kova + program üzerinden dört kova · Review Focus 1 ve 2'nin her satırı testle · kilitliyken ve sağlık kilidinde dosya ucu veri döndürmez · K-Y6-10 turunda dosya istisnası 0 · gömülü pgTAP ve parite değişmedi · tarayıcı kapıları |
| **Y7-2 Sunucu programları: oturum, PDF, uzun iş** ✅ (koşu bitti 2026-12-14; kayıt `y7-kartlar/y7-2-sunucu-programlari.md` "Koşu kaydı"; ölçülenler: oturum kuralı ağ geçidinde tek yerde — `/functions/v1` doğrulanmış oturum olmadan 401, istisna yok; dört PDF programı yerelde değişiklik gerektirmeden çalışıyor, en uzun tıkanma 40 ms; K-Y7-15 (a) yalnız "Dışa aktar → PDF raporu" doğrudan kaydeder; K-Y7-16 (a) ile Electron testi kayıt belgesi, makbuz ve PDF raporu için yazıldı — devamsızlık yazısının pencere testi Y7-3'e, kura raporununki Y7-4'e devredildi; K-Y7-17 kura sayfasının veri katmanı masaüstünde oturumla gider) | Oturumu kendisi doğrulamayan programların kesin listesi ve her birinde önce KIRMIZI test (oturumsuz ya da yanlış belirteçle çağrı ne döndürüyor), sonra doğrulama; `document-pdf`, `lottery-report`, makbuz ve devamsızlık yazısının dosyaya yazan yolları yerel saklamayla; ekranların `pdfKaydet` köprüsüne bağlanması (Y6-3 devri) ve PDF'in "varsayılan programla aç" ile açılması; uzun programın pencereyi tıkayıp tıkamadığının ölçümü ve gerekiyorsa çözüm (çözüm yolu ölçüme göre kartta); ağ geçidi 60 sn zaman aşımı testi; satır-atıf bekçisinin `supabase/functions` ve `apps/web/scripts` dizinlerini de taraması (yol haritası §5) | P1 oturum doğrulaması + testler (`high`) · P2 PDF programları + dosya yolları (`high`) · P3 arayüz: PDF kaydet / aç bağlantıları (`medium`, `frontend-design`) · P4 tıkama ölçümü + zaman aşımı testi + bekçi kapsamı (`high`) | her programda oturumsuz çağrı 401, başka belirteç 401 (önce kırmızı görülmüş) · Electron testi: kayıt belgesi, makbuz, devamsızlık yazısı, kura raporu PDF'i üretilir, Türkçe harfler doğru, dosya açılır · uzun PDF sırasında pencere yanıt verir (ölçüm eşiği kartta) · `supabase/functions` değişikliği yalnız listelenen dosyalarda · satır-atıf bekçisi yeni kapsamda 0 |
| **Y7-3 Zamanlayıcı ve bekleyen imha** ✅ (koşu bitti 2026-12-14; kayıt `y7-kartlar/y7-3-zamanlayici-bekleyen-imha.md` "Koşu kaydı"; ölçülenler: migration yok — gece işleri `psql` ile çağrılır, koşu kaydı `cron.job_run_details` tablosunda işle aynı ifadede; üç sessiz iş açılışta ve çeyrek saatte bir, İstanbul gününe göre günde bir; üç imha işi yalnız ekrandan onayla, tek işlemde, sayı tutmazsa hiçbir şey silinmez; kapanış başladıktan sonra gelen onay işlenmez; masaüstü vitest 73 / 1 160, e2e 103, web vitest 413 / 7 445; parite `PARITE_OK kume=0 govde=0 bilinenDisi=0` (Y7-2'den devreden ölçüm de kapandı); devamsızlık yazısının pencere testi Z-4 ile kapandı) (Y7-2 devri: devamsızlık yazısının pencere düzeyinde testi; zamanlayıcının programları hangi kimlikle çağıracağı — ağ geçidi artık oturumsuz program çağrısını 401 ile reddeder, pencere dışı servis anahtarı geçer) | Ana süreçte zamanlayıcı (K-Y7-7): altı iş, açılışta telafi, açıkken günde bir, son koşu kaydı; işlerin çağrılma yolu (ölçümle); üç imha / anonimleştirme işi için "Bekleyen imha — onaylıyor musunuz?" ekranı (ne silinecek, kaç kayıt; onay ve erteleme) ve işlem kaydı; dosya imhasının (`purge-storage`) yerel saklamayla çalışması; zamanlayıcı günlük olayları; `cron` taklidinin son durumu (koşturan artık ana süreç) | P1 zamanlayıcı çekirdeği + son koşu kaydı (`high`) · P2 iş çağrıları + imha durumu + köprü (`high`) · P3 onay ekranı + KVKK ayar sayfası uyarlaması (`high`, `frontend-design`) → P4 arka uç bağlama + uçtan uca (Evre B, `high`) | Review Focus 3'ün her satırı sahte saatle testte · Electron testi: saat ileri alınmış kökte açılış → sessiz işler koşmuş, imha bekliyor → onay → kayıt silinmiş + işlem kaydı yazılmış; erteleme → silinmemiş · onaysız imha çağrısı 0 · üç durum + iki tema turu |
| **Y7-4 Kura: Sahne Modu ve tutanak** ✅ (koşu bitti 2026-12-15; kayıt `y7-kartlar/y7-4-kura-sahne-modu-tutanak.md` "Koşu kaydı"; ölçülenler: halka açık `/kura/:kod` sayfası ve `lottery-verify` programı kalktı (program sayısı 16 → 15), Sahne uygulama içi `/lottery/sahne/<kura kimliği>` rotasında ve yalnız oturumla çalışan iki işlevle (`lottery_sahne_durum`, `lottery_sahne_yuk`) beslenir; Sahne ayrı pencerede açılır, ana pencere kapanınca ve kilitlenince kapanır, F11 yalnız o pencerede tam ekran yapar, tören oynarken boşta kilidi işlemez; rastgelelik isteği ana süreçten gider — pencerelerden aktarıcıya giden istek 0; internetsiz ve tutarsız yanıtta salon yolu ölçüldü; tutanakta web adresi ve doğrulama kodu 0, yöntem yazılı; çekilmiş kuranın kartında da Sahne bağlantısı var (ek iş, kullanıcı onayı); masaüstü vitest 73 / 1 174, e2e 119, web vitest 412 / 7 443, pgTAP 116 / 4 954 (gömülü ve Docker), parite `PARITE_OK kume=0 govde=0 bilinenDisi=0`; devirler: Sahne doğrulama şeridindeki "tarayıcınız" metni Y7-5'e, KR-9'un Playwright iç arayüzüne bağlılığı Y7-9'a, `kura-kabul.spec.ts` Y7-7'ye) (Y7-2 devri: kura raporunun pencere düzeyinde testi; `/kura/<kod>` sayfasının masaüstü akışı ve tören sahnesinin yeni pencerede açılması — veri katmanı Y7-2'de oturumlu çağrıya çevrildi, uydurma kodla "bulunamadı" durumu pencerede ölçüldü, gerçek kurayla ölçülmedi) | Dışa giden isteğin (rastgelelik kaynağı) ana süreçten çalıştığının ölçümü (Y6-4 devri G11) ve internetsiz / tutarsız yanıtta salon yolu; K-Y7-2 kararının uygulanması; Sahne Modu: halka açık `/kura/:kod` sayfası yerine yerel ikinci pencere (projeksiyon için), pencere kuralı — ana pencere kapanınca ve kilitlenince kapanır (Y6-4 devri), görünürlük davranışı (Y6-3 devri); tutanak ve sonuç çıktısından web adresi satırlarının kalkması, kullanılan yöntemin (drand ya da salon) yazılması; halka açık kura yüzeyinin sökümü: `routes/kura.tsx`, `features/kura-public` (Sahne Modu'na taşınmayanlar), `lottery-verify`in oturumsuz dalları, iki `lottery_public_*` işlevi (migration + son-gövde taraması); `/lottery/results` taslak dalının ölçümü (yol haritası §5) | P1 rastgelelik kaynağı + salon yolu + program değişiklikleri (`high`) · P2 Sahne Modu penceresi + köprü + pencere kuralları (`high`) · P3 arayüz: Sahne Modu, tutanak, sonuç ekranı (`high`, `frontend-design`) · P4 migration + pgTAP + söküm (`high`) | Electron testi: başvuru → kura → Sahne Modu penceresi → sonuç → tutanak PDF, bir kez aktarıcı sahtesiyle, bir kez salon yoluyla · ana pencere kapanınca ve kilitlenince Sahne Modu penceresi kapanır · tutanakta web adresi 0, yöntem yazılı · oturumsuz kura çağrısı 401 · son-gövde taraması: düşen iki işlevi anan gövde 0 · parite farkı 0, gömülü pgTAP yeşil (`plan()` değişimi gerekçeli) |
| **Y7-5 Tanılama paketi ve küçük işler** ✅ (koşu bitti 2026-12-15; kayıt `y7-kartlar/y7-5-tanilama-paketi-kucuk-isler.md` "Koşu kaydı"; ölçülenler: masaüstü vitest 76 / 1 203, e2e 121, gömülü ve Docker pgTAP 116 / 4 957, parite tamam, web vitest 414 / 7 459, migration 293) | "Tanılama paketi oluştur" (K-Y7-9): ayıklama kuralları, Ayarlar'da düğme, kayıt penceresi; Yardım Merkezi ve şablon metinlerde dış bağlantı / çevrimiçi anlatım kalıntısı taraması ve düzeltmesi (yardım konularının yerel uygulamayı anlatması); Y5'ten devreden iki küçük iş (K-Y6-18): "Okul müdürü" alanının ayar aramasında çapası, resmî yazı önizlemesinde müdür adı boşken "Yetkili İmza" hizası; Y5-7 kapsam dışı bulgularından bu dosyalara düşenler kartta adıyla | P1 tanılama çekirdeği + köprü (`high`) · P2 Ayarlar ekranı + küçük işler (`medium`, `frontend-design`) · P3 yardım ve şablon metin taraması (`medium`) | tanılama dosyası testi: tohumlu kökte üretilen dosyada okul adı, kişi adı, e-posta, 11 haneli sayı, belirteç ve üç sır 0 eşleşme; sürüm ve ortam özeti var · Electron testi: düğme → kayıt penceresi → dosya yazılır · yardım konularında dış adres ve "tarayıcı / çevrimiçi" anlatımı 0 (izinli liste hariç) · iki küçük işin testi |
| **Y7-6 Windows oturum kapanışında temiz duruş** ✅ (koşu bitti 2026-12-15; kayıt `y7-kartlar/y7-6-oturum-kapanisi-temiz-durus.md` "Koşu kaydı"; ölçülenler: Evre A'da altı aday × üç tetik = 18 döngü — yalnız kapanış önceliği + işaret borusu temiz durdurdu, PostgreSQL dosyası değişmeden; K-Y7-27 (a) ile derlenmiş küçük yardımcı program `ilkadim-nobetci.exe` (Windows'un kendi C# derleyicisi, yeni npm paketi yok) arka uçla başlar, paket kaynağında altıncı klasör; sanal makinede K-5, yeni K-9 ve `hepsi` 9 / 9 geçti — oturum kapatma, yeniden başlatma ve kapatmada `pg_controldata` `shut down`, sonraki açılış kurtarmasız; masaüstü vitest 78 / 1 237, e2e 121; iki oynak süreç testi sağlamlaştı; AÇIK: "≤ 3 sn arka uç" hedefi tutmadı — yeniden başlatma sonrası açılış 3,5 – 3,9 sn (kurtarma 0; Y6-8'de 7,2 – 8,5 sn idi), Y7-10 kapanış ölçümlerine devredildi; Y8 devri: yardımcının derleme adımı yayım hattına, imzalama yapılırsa yardımcı da imzalanır) (K-Y6-26) | Evre A (ölçüm, ürün kodu yok): aday yollar sanal makinede K-5 koşucusu ve süreç çizelgesiyle ölçülür — veritabanı süreçlerini konsol bildiriminden etkilenmeyecek biçimde başlatmak; oturum sonunda işaret borusuyla hızlı kapanış isteği; ikisinin birlikteliği. Evre B: temiz duruşu sağlayan paketsiz yol ürüne yazılır (K-Y7-12); olağan kapanış, kilit, uyku ve zorla öldürme senaryoları gerilemez; bilgisayarı kapatma senaryosu da ölçülür (Y6-8'de ölçülmemişti); eşzamanlı koşuda bir kez düşen `tests/surec-postgrest.test.ts` ve `surec-postgres` bayat süreç numarası testi sağlamlaştırılır | P1 ölçüm betikleri + senaryo (`high`) · VM · sonra P2 süreç başlatma değişikliği + testler (`high`) · VM | ölçüm kaydı: her aday için oturum kapatma + yeniden başlatma + bilgisayarı kapatma; `pg.log`da kapanış satırı var mı, sonraki açılış süresi · Evre B sonrası: oturum kapanışında `pg.log` temiz kapanış satırı, sonraki açılış kurtarmasız (hedef ≤ 3 sn arka uç), veri yerinde — sağlanamazsa K-Y7-12 gereği kullanıcıya · Y6-8 sekiz senaryosu yeniden 8 / 8 · sanal makine `Off`, `temiz` |
| **Y7-7 Giriş ekranının sökümü ve tarayıcı kipinin kapanması** ✅ (koşu bitti 2026-12-15; kayıt `y7-kartlar/y7-7-giris-sokumu-tarayici-kipi.md` "Koşu kaydı"; ölçülenler: 86 dosya silindi — giriş, hukuki onay, kurulum, okulsuz hesap sayfaları, web e2e ağacı, `emails/`, `saas-e2e.yml`; ürün yalnız köprüyle çalışır, oturum kurulamazsa "Oturum açılamadı" ekranı; 36 yeni gerçek pencere testi + OT-1, masaüstü e2e 121 → 158; web vitest 395 / 7 223, masaüstü 78 / 1 237, pgTAP 116 / 4 957, parite 0 / 0 / 0; giriş paketi 248 → 204 KB; K-Y7-28 … 31 hepsinde (a); devirler: bayat yorumlar Y7-8, açılış hata ekranında tanılama düğmesi Y8-4) (K-Y7-1) | Taşıma tablosu (30 web e2e spec'i; lider kartta çıkarır) ve seçilen akışların masaüstü e2e'ye taşınması; sonra söküm: `routes/auth/login.tsx`, `features/auth` kalıntıları, `/login` anan 10 dosya, `lib/supabase.ts`in tarayıcı dalı ve `VITE_` okuması, `vite.config.ts` ortam bloğu, `.env.example`, web e2e ağacı ve yapılandırması, `emails/`; `ui:tara` ve düğme taramasının Electron penceresine uyarlanması; `saas-ci.yml`den e2e tetik adımının çıkması (K-Y7-10); CLAUDE.md'deki web e2e ve işçi brief'i komutlarının güncellenmesi (kural değişikliği, tek commit, kapanışta) | P1 masaüstü e2e: taşınan akışlar (`high`) · P2 masaüstü e2e: taşınan akışlar, ikinci yarı (`high`) → P3 söküm: giriş, ortam, e2e ağacı (Evre B, `high`) · P4 tarama araçları + CI adımı (Evre B, `medium`) | taşıma tablosunun her satırı kanıtlı (taşınan test adı ya da kapsayan mevcut test) · masaüstü e2e yeşil (yeni toplam kartta) · `apps/web/src` içinde `/login`, `signInWithPassword`, `VITE_` 0 satır · `npm run build` yeşil, web vitest yeşil (dosya ve test sayısı değişimi gerekçeli) · `ui:tara` Electron'da koşar ve temiz · `rol-kalinti` ve `e2e-import-zinciri` bekçileri gerekçeyle güncel |
| **Y7-8 Barındırma sökümü, realtime taklidi, bulut bekçisi** ✅ (koşu bitti 2026-12-16; kayıt `y7-kartlar/y7-8-barindirma-sokumu-bulut-bekcisi.md` "Koşu kaydı"; ölçülenler: 10 dosya silindi — yayın dosyaları, iki denetim betiği, paylaşım görseli, `03b-realtime.sql`, üç dar bekçi; gömülü realtime üç komutluk yer tutucuya indi; `bulut-bekcisi.test.ts` 25 desen, 6 izin, dış adres kuralı; `cors.ts` yalnız `app://ilkadim`; teknik-mimari 21.12 – 21.16; web 393 / 7 217, masaüstü 78 / 1 235, e2e 158, pgTAP 116 / 4 957, parite 0 / 0 / 0; K-Y7-32 … 34 hepsinde (a)) | `netlify.toml`, `_headers`, `_redirects`, HSTS, güvenlik başlığı ve paket bütçesi betikleri + `check:*` komutları + CI adımları, sosyal paylaşım etiketleri ve görseli; içerik güvenlik kuralının tek kaynağının Electron ana süreci olduğunun testle sabitlenmesi (silinen `_headers` bekçilerinin yerine); realtime taklidi (`03b-realtime.sql`, yükleyicideki satır) — söküm öncesi parite ve gömülü pgTAP ile "kimse kullanmıyor" ölçümü; `bulut-bekcisi.test.ts` (K-Y7-11) ve dar bekçilerin kaderi; belgeler: `teknik-mimari.md` §0 madde 3, §8 (yerel kurulum), §12 ilgili satırlar, §21 yeni bölümler (dosyalar, zamanlayıcı, kura, tanılama), `README.md` kurulum ve ortam satırları, `README.en.md` "Status" paragrafı, `docs/README.md` belge haritası | P1 barındırma dosyaları + betikler + CI adımları (`medium`) · P2 realtime taklidi + parite (`high`) · P3 bulut bekçisi + dar bekçiler (`high`) · P4 belgeler (`medium`) | `bulut-bekcisi` izin listesi dışı eşleşme 0; öz-testi her desen için sahte ihlali yakalar · 291 + Y7 migration'ları gömülüde hatasız, parite farkı 0 (realtime kümesi bilinen fark listesine gerekçeyle), gömülü pgTAP %100 · web `npm run build` yeşil · masaüstü `npm run duman` ve e2e yeşil · satır-atıf belge modu 0 |
| **Y7-9 Kalan paketlerin yükseltilmesi** ✅ (koşu bitti 2026-12-16; kayıt `y7-kartlar/y7-9-bagimlilik-kosusu.md` "Koşu kaydı"; ölçülenler: web 31, masaüstü 7 yükseltme, üç web paketi kalktı; `npm audit` web 19 → 8, masaüstü 20 → 13, kritik 0, kalanlar ürüne girmeyen `exceljs` ve `electron-builder` zinciri; Electron 45.6.2; web 393 / 7 217, masaüstü 78 / 1 235, e2e 158, pgTAP 116 / 4 957) (bağımlılık koşusu, tek paket; o sırada başka oturum koşmaz) | K-Y7-3 kapsamı: `apps/web` ve `apps/desktop` yükseltmeleri, iki Sentry paketinin kaldırılması, güvenlik bulgularının kök paketleri ve düzeltmesi, Electron 45 son yaması; K-Y7-2 (b) seçildiyse `drand-client`. Kilit dosyalarını yalnız npm yazar | P1 tek paket (`high`) | iki pakette `npm ci` temiz · web: `tsc`, lint, tam vitest, `npm run build` · masaüstü: typecheck, lint, tam vitest, e2e, duman, gömülü pgTAP · `npm audit` bulguları önce / sonra tablosu; kalan her bulgu gerekçeli · Electron sigortaları yedi değerde aynı (`electron-fuses read`, paket `--dir`, program çalıştırılmadan) · paket bekçisi güncel |
| **Y7-10 Paketli kabul turu ve kapanış** ✅ (koşu bitti 2026-12-16; kayıt `y7-kartlar/y7-10-paketli-kabul-kapanis.md` "Koşu kaydı"; ölçülenler: sanal makinede on üç senaryo geçti (K-6 ölçüm düzeltmesinden sonra yeniden koşuldu); Electron 45.7.0; kurucu 159,5 MB, kurulum 22,3 sn, UAC 0; açılıştan panele 13,2 sn, bellek 667 MB; veritabanının hazır olması olağan açılışta 1,7 sn, yeniden başlatma ya da oturum kapanışı sonrası 3,8 – 4,6 sn (sınır 5 sn); internetsiz ekran turu 29 / 29 aynı, süre oranı 1,02; masaüstü e2e 166, pgTAP 116 / 4 957, web vitest 394 / 7 230. Turda bulunup düzeltilen ürün kusurları: internet kesilince ekranların ve kayıtların beklemesi, kaldırılan öğrenci fotoğrafının diskte kalması, kura tutanağının onaydan önceki hâliyle inmesi) | Sanal makine senaryolarına Y7 akışları eklenir: dosya yükle / aç / sil, PDF üret ve aç, saat ileri alınarak gece işi telafisi ve imha onayı, kura (ağ açık ve ağ kapalı), Sahne Modu penceresi, tanılama paketi; Y6-8'in sekiz senaryosu gerilemez; kapanış ölçümleri (kurucu boyutu, açılış süresi, bellek); belgeler: yol haritası §1 / §2 / §6 ve Y8 planı girdileri, bu planın kapanış kaydı, `teknik-mimari.md` §1 ve §19 | P1 sanal makine senaryoları + sürücü adımları (`high`) · P2 kapanış belgeleri lider yazar · VM | tasarım §14 Y7 kapısı: bulut bekçisi 0 iz · seçili Electron akışları yeşil · paketli programda yeni senaryolar geçer, eski sekiz senaryo 8 / 8 · ağ kapalıyken hiçbir ekran dış adres beklemez · dinleme yalnız `127.0.0.1`, güvenlik duvarı kuralı 0 · sanal makine `Off`, `temiz` · realtime kodu yok · paketler yükseltilmiş |

**Paralellik notu:** Y7-5 ve Y7-6 öbür koşulardan bağımsızdır; yine de ayrı ve sıralı koşulurlar (liderin denetim yükü
ve sanal makinenin tek olması). Y7-9 bağımlılık koşusu olduğu için yalnız koşar.

**Y7 kapanışı (lider):** CLAUDE.md tek commit — "Hesap/altyapı durumu" bölümünün yeniden yazımı (yol haritası §3), "GEÇİŞ"
bloğunun Y7 satırı, web e2e ve `check:*` komutlarını anan maddeler, işçi brief'i komutları, masaüstü kapı listesi;
`teknik-mimari.md` §1 Y7 ✅ + §19 satırı; yol haritası §1 / §2 / §6 ve Y8 planı girdileri; hafıza; kullanıcı onayıyla
`dev`'e toplu push ve `ci` koşusunun okunması.

## Güvenlik girdileri (ilgili kartın ZORUNLU ölçütü)

1. **Dosya uçları yeni bir saldırı yüzeyidir (→ Y7-1).** Diskteki yol kullanıcı girdisinden türetilmez; imzalı adres
   tek nesneye ve süreye bağlıdır, sırrı günlüğe yazılmaz; uçlar uygulama kilidini ve sağlık kilidini ağ geçidinde
   uygular; herkese açık kova yalnız `org-logos`tur.
2. **Oturumu kendisi doğrulamayan programlar (→ Y7-2).** Bugün yetki veritabanı çağrılarına kalıyor ve sızıntı
   ölçülmedi. Kart her program için önce oturumsuz çağrının sonucunu ölçer; düzeltme o ölçümden sonra yazılır.
3. **Tanılama paketi veri sızdırmamalı (→ Y7-5).** Günlük zaten metinsiz olaylar yazar; paket üretici yine de
   ayıklama kurallarını uygular ve testi tohumlu kökte kişisel veri ve sır taraması yapar.
4. **İmha geri alınamaz (→ Y7-3, Y8-4).** Onaysız koşmaz; ne silineceği ekranda sayıyla görünür; işlem kaydına yazılır;
   öncesinde yedek Y8-4'ün zorunlu ölçütüdür (K-Y7-8).
5. **Güvenlik bulguları (→ Y7-9).** Web paketinde 1 kritik + 2 yüksek, masaüstünde 1 yüksek bulgu ölçüldü; ürün
   bugün ağa açık çalışmadığı için beklemesi kabul edildi, Y7-9 kapanmadan Y7 kapanmaz. **Kapandı (2026-12-16):** kritik
   0; kalan 8 + 13 bulgu gerekçesiyle kabul edildi (K-Y7-37 (a)), `electron-builder` 27 çıkınca yeniden bakılır.

## Silme listesi (her biri ilgili kartın onayında birebir gösterilir)

- **Y7-5 (Y7-1 kartında K-Y7-14 (a) ile buraya taşındı, kullanıcı kararı 2026-12-11):** mazeret belgesi yolu
  (K-Y5-20) — `absence_notices.document_path` kolonu, `create_absence_notice`in `p_document_path` parametresi,
  ekrandaki belge bağlantısı (migration). Y7-1'de veritabanı değişmez.
- **Y7-4:** `apps/web/src/routes/kura.tsx` ve rota kaydı; `apps/web/src/features/kura-public/` içinden Sahne Modu'na
  taşınmayan dosyalar; `supabase/functions/lottery-verify/`in oturumsuz dalları (program tümüyle kalkıyorsa klasörü);
  iki `lottery_public_*` işlevi ve bağlı pgTAP iddiaları.
- **Y7-7:** `apps/web/src/routes/auth/login.tsx`; `apps/web/src/features/auth/` içinden giriş, çıkış ve hatırlanan
  e-posta dosyaları; `apps/web/e2e/` (30 spec + yapılandırma + yardımcılar; taşıma tablosuna göre);
  `apps/web/.env.example`; `emails/` (`dogrulama.html`, `sifre-sifirlama.html`, `README.md`);
  `.github/workflows/saas-e2e.yml` (web e2e kalkınca çağıracağı test kalmaz — öneri; kartta sorulur, istenirse Y8'e
  bırakılır).
- **Y7-8:** `apps/web/netlify.toml`; `apps/web/public/_headers`, `_redirects`, `og-image.png`;
  `apps/web/scripts/check-security-headers.mjs`, `check-bundle-budget.mjs` ve iki `check:*` komutu;
  `apps/web/tests/https-guard.test.ts` ve bulut bekçisine eriyen dar bekçiler (kartta tek tek);
  `apps/desktop/taklit/03b-realtime.sql`.
- **Y7-9:** `@sentry/react`, `@sentry/vite-plugin` (paket kaldırma).
- **Y7'de SİLİNMEYENLER:** `supabase/config.toml`, Docker düzeni ve Supabase CLI pini, `saas-ci.yml`,
  `saas-deploy.yml` (Y8) · `spike/yerel-windows/` (K-Y6-13 sorusu açık; yedi araç Y8'de taşınmadan silinmez) · sanal
  makine ve ISO · `supabase/functions` klasörünün kendisi.

## 🔒 Kullanıcı adımları ve bildirimler

- Y7'de yeni hesap, anahtar ya da dış hizmet YOK; kullanıcıdan beklenen elle adım yok.
- **Sanal makine koşuları** (Y7-6 iki tur, Y7-10 bir tur; her biri 20 – 45 dakika) Hyper-V'yi meşgul eder; her birinden
  önce haber verilir.
- **Docker Desktop** yerel `test db`, parite ve (Y7-7'ye dek) web e2e kapıları için açık olmalıdır; lider Terminal
  panelinden başlatır.
- **Hatırlatma (Y8 öncesi):** okul bilgisayarında ve ev bilgisayarında BitLocker açılması hâlâ bekleyen kullanıcı
  adımıdır (K-YW-48, K-YW-51); Y7'yi engellemez.
- **Açık soru (K-Y6-13):** deneme klasörünün silinmesi — Y8'de yedi araç taşınana dek silinmemesi önerilir.

## Y8'e ve sonrasına bırakılanlar (bu planın bilerek dışında tuttukları)

Y8: şifreli yedek ve geri yükleme; **imhadan önce kendiliğinden yedek (K-Y7-8, zorunlu ölçüt)**; güncelleme; kurucunun
son hâli ve lisans ekranı; CI'nin masaüstüne taşınması ve `saas-ci.yml` / `saas-deploy.yml`; Docker / CLI pini / Deno
denetimi kararı ve `supabase/config.toml`; deneme klasöründeki yedi aracın taşınması; paketli programın disk
şifrelemesi AÇIK makinede ve gerçek donanımda ölçümü; aralık dışı paket yükseltmeleri (K-Y7-3 (a) seçilirse).
Y9: simge, açılış görseli, pencere çubuğu, erişilebilirlik kalemleri. Y10: hukuki metinler, belgelerin tam yeniden
yazımı, `README.en.md`, 18 işlev gövdesindeki rol dönemi yorumları (K-Y5-19; işlevin sonraki gerçek değişikliğinde).
