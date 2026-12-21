# Runbook: Prod Geri Yükleme (Point-in-Time Recovery)

> **Y3 (2026-11-17):** Bu runbook web dönemine aittir (bulut veritabanı Y0'da duraklatıldı). Aşağıda (Y3'te söküldü) işaretli satırlar, uygulama kodundaki tüketicisi Y3'te kaldırılan bileşenleri anlatır; tam yeniden yazım yerel yedek ve geri yükleme ile birlikte Y8'de yapılır.

Kaynak: `teknik-mimari.md` §8.7 (Yedekleme, RTO/RPO). Bu belge **operasyoneldir**
— kod değişikliği içermez, yalnız bir olay anında (veri kaybı/bozulma veya
`legal/incident.md`'deki bir güvenlik olayının PARÇASI olarak) izlenecek somut
adımları tarif eder.

**Hedefler (teknik-mimari.md §8.7 AYNEN):**
- **RPO ≤ 24 saat** (PITR ile pratikte dakikalar mertebesinde — Supabase PITR
  WAL tabanlıdır, saniye hassasiyetinde bir noktaya dönebilir).
- **RTO ≤ 4 saat** (olayın tespitinden hizmetin yeniden ayakta olmasına kadar).

**Önkoşul (🔒 kullanıcı adımı, henüz kurulmadı):** prod projesinde
**Point-in-Time Recovery açık** olmalı (ücretli plan gerektirir — bkz.
`docs/superpowers/checklists/2026-07-27-asama0-kullanici-adimlari.md`
7. madde). PITR kapalıyken bu runbook'un 1-2. adımları uygulanamaz; yalnız
günlük otomatik yedeklerden (varsa) daha kaba taneli bir geri yükleme
mümkün olur.

**Zorunlu disiplin:** **ayda bir geri yükleme tatbikatı** yapılır (staging/dev
projesinde, prod'a DOKUNMADAN) ve her tatbikatın tarihi
`teknik-mimari.md` §19 (Karar Kaydı) tablosuna işlenir — "test edilmemiş yedek
yedek değildir" (§8.7, §17 Yapılmayacaklar listesi). Bu runbook'un kendisi de
her tatbikatta gözden geçirilip güncel tutulur.

---

## Adım 1 — PITR noktası seç

1. [Supabase Dashboard](https://supabase.com/dashboard) → **prod projesi**
   (`anaokulu-prod`) → **Database → Backups → Point in Time** sekmesi.
2. Geri dönülecek **tarih ve saati (UTC)** seç — olayın/bozulmanın **hemen
   ÖNCESİNDEKİ** en son "temiz" ana kadar. İpuçları:
   - `audit_log` tablosunda (service_role ile, Dashboard → SQL Editor)
     ```sql
     select organization_id, actor_id, action, created_at
     from audit_log
     where created_at > now() - interval '48 hours'
     order by created_at desc;
     ```
     çalıştırıp anormalliğin başladığı zaman damgasını bul.
   - Sentry'de (kuruluysa, §8.8) aynı aralıkta hata artışı olup olmadığına bak. (Y3'te söküldü)
3. Seçilen zamanı **not al** (bu runbook'un uygulandığı olay kaydına, bkz.
   `legal/incident.md` §3 "Kayıt ve Sonrası").

## Adım 2 — Yeni projeye restore

**Mevcut prod projesinin ÜZERİNE YAZMA** — canlıyı bozmadan doğrulama
yapabilmek için Supabase'in **"Restore to a new project"** akışı kullanılır:

1. Aynı **Point in Time** ekranında seçilen zaman damgasıyla **"Restore to a
   new project"** seçeneğini başlat (Supabase bu işlemi arka planda yürütür,
   proje boyutuna göre dakikalar-saatler sürebilir — RTO bütçesinin büyük
   kısmı burada harcanır, bu yüzden erken başlatılmalı).
2. Yeni proje hazır olunca **yeni** `Project URL`, `anon key`, `service_role
   key` ve DB bağlantı bilgilerini not al (şifre yöneticisine kaydet — §8.1
   ile AYNI disiplin).
3. Yeni projede şema/veri restore edilmiş olur; **Edge Functions ve Auth
   panel ayarları OTOMATİK TAŞINMAZ** — Adım 3'te elle/CI ile yeniden kurulur.

## Adım 3 — env/secret güncelle

Sırayla (her biri ayrı bir "geri dönüşü olmayan" değişiklik — dikkatli):

CLI sürümü CLAUDE.md'deki pinle aynıdır (bugün `supabase@2.122.0`); pin değişince bu tarifler de güncellenir.

1. **Yerel/CI Supabase linki:**
   ```bash
   npx -y supabase@2.122.0 link --project-ref <yeni-project-ref>
   ```
2. **Edge Functions'ı yeni projeye deploy et** (migration'lar restore ile
   zaten geldi, fonksiyon kodu GELMEDİ):
   ```bash
   npx -y supabase@2.122.0 functions deploy
   ```
3. **Edge Function secret'larını yeniden kur** (yeni proje bunları
   MİRAS ALMAZ). `SUPABASE_URL` ve `SUPABASE_ANON_KEY` platform tarafından
   OTOMATİK enjekte edilir, elle set edilmez. Kalan **12** anahtar (kaynak:
   `git grep -oh "Deno.env.get('[A-Z_]*')" supabase/functions | sort -u`,
   ölçüm tarihi 2026-08-21):

   | Anahtar | Kullanan | Yoksa |
   |---|---|---|
   | `SUPABASE_SERVICE_ROLE_KEY` | 17 EF | tüm yazma akışları çöker |
   | `DEPLOY_SHA` | `_shared/sentry.ts`, `health` | health `sha` boş, Sentry release'siz (Y3'te söküldü) |
   | `SENTRY_DSN` | `_shared/sentry.ts` | Edge hata raporlaması sessizce kapalı (no-op) (Y3'te söküldü) |
   | `CORS_EK_ORIGIN` | `_shared/cors.ts` | ek origin yansıtılmaz (prod+localhost çalışır) (Y7-8'de söküldü: `cors.ts` yalnız `app://ilkadim` kökenini kabul eder, değişken okunmaz) |
   | `GEMINI_API_KEY` / `GEMINI_MODEL` | `ai-assistant` | AI asistan çalışmaz (Y3'te söküldü) |
   | `NETGSM_USERCODE` / `NETGSM_PASSWORD` / `NETGSM_MSGHEADER` | `manage-attendance-alerts` | canlı modda SMS `durum='hata'` (sahte başarı ÜRETİLMEZ) (Y3'te söküldü) |
   | `SMS_MODE` | `manage-attendance-alerts` | `'live'` değilse dış çağrı HİÇ yapılmaz (test modu) (Y3'te söküldü) |
   | `PREREG_MODE` | `public-prereg` | ön-kayıt modu varsayılana düşer (Y3'te söküldü) |
   | `TURNSTILE_SECRET` | `public-prereg` | kimliksiz ön-kayıt captcha'sı sunucuda doğrulanamaz (Y3'te söküldü) |

   ```bash
   # Y3'te söküldü: DEPLOY_SHA, SENTRY_DSN, GEMINI_*, NETGSM_*, SMS_MODE, PREREG_MODE ve TURNSTILE_SECRET satırları (tarihçe olarak durur)
   npx -y supabase@2.122.0 secrets set SUPABASE_SERVICE_ROLE_KEY=<yeni-service-role-key>
   npx -y supabase@2.122.0 secrets set DEPLOY_SHA=<son-deploy-sha>
   npx -y supabase@2.122.0 secrets set SENTRY_DSN=<varsa>
   # Y7-8'de söküldü: CORS_EK_ORIGIN satırı (tarihçe olarak durur)
   npx -y supabase@2.122.0 secrets set CORS_EK_ORIGIN=<varsa>
   npx -y supabase@2.122.0 secrets set GEMINI_API_KEY=<...> GEMINI_MODEL=<...>
   npx -y supabase@2.122.0 secrets set NETGSM_USERCODE=<...> NETGSM_PASSWORD=<...> NETGSM_MSGHEADER=<...>
   npx -y supabase@2.122.0 secrets set SMS_MODE=live
   npx -y supabase@2.122.0 secrets set PREREG_MODE=<...>
   npx -y supabase@2.122.0 secrets set TURNSTILE_SECRET=<...>
   ```
4. **GitHub Actions secrets** (repo → Settings → Secrets and variables →
   Actions) güncelle: `SUPABASE_PROJECT_REF`, `SUPABASE_ACCESS_TOKEN`,
   `SUPABASE_DB_PASSWORD` (veya proje bağlantı stringi), `SENTRY_*` (Y3'te söküldü).
5. **İstemci `VITE_*` değişkenleri** (Y7-7'de söküldü: arayüz bugün yalnız masaüstü köprüsüyle veriye bağlanır,
   `apps/web/.env.example` ve kodda `VITE_*` okuması kalmadı; aşağıdaki liste tarihçedir) — gerçek istemci değişkenleri **5**
   (kaynak: `git grep -ohE 'import\.meta\.env\.VITE_[A-Z_]+' apps/web/src
   packages | sort -u`, ölçüm tarihi 2026-08-21): `VITE_SUPABASE_URL`,
   `VITE_SUPABASE_ANON_KEY`, `VITE_SENTRY_DSN` (Y3'te söküldü), `VITE_TURNSTILE_SITE_KEY` (Y3'te söküldü),
   `VITE_DEPLOY_SHA` (Y3'te söküldü). ⚠ Bunlar **build anında gömülür** — bugün deploy
   `saas-deploy.yml` üzerinden GitHub repo **Variables**'tan geliyor
   (`saas-deploy.yml`'deki `npm run build` adımının `env:` bloğu), **Netlify panelinden DEĞİL**. Yeni projeye
   geçerken bu beşinin (secret olanlar hariç, `VITE_DEPLOY_SHA` zaten
   `github.sha`'dan otomatik gelir) GitHub repo → Settings → Secrets and
   variables → Actions → **Variables** sekmesinde güncellenmesi ve
   ardından `main`'e bir deploy'un tetiklenmesi gerekir.
6. **Auth panel ayarlarını yeniden gir** (§8.3 tablosu AYNEN, yeni proje
   sıfırdan başlar): Site URL, Redirect URLs, Confirm email, Confirm phone (G110 — sessiz yanıt dalı), Minimum password
   length, Leaked password protection, Turnstile anahtarları (Y3'te söküldü).
7. **E-posta şablonlarını panele yeniden kopyala** (Y7-7'de söküldü: `emails/` klasörü kalktı; aşağıdaki adım
   tarihçedir) (`emails/README.md`
   "🔒 Panele kopyalama talimatı" — yeni proje şablonları da sıfırdan boş
   başlar, `supabase/config.toml`'daki `content_path` bağları yalnız YEREL
   `supabase start`'ı etkiler; PROD panelinde SMTP kuruluysa şablonlar elle
   tekrar yapıştırılır).
8. **PITR'ı yeni proje için de aç** (🔒 kullanıcı adımı — yeni proje kendi
   yedekleme zincirine sıfırdan başlar).

## Adım 4 — Smoke test

Restore'un GERÇEKTEN çalıştığını, körü körüne "proje ayakta" ile
YETİNMEDEN doğrula:

1. **Health ucu** (§8.8, bu görev grubunun kendi ürettiği uç) (Y3'te söküldü):
   ```bash
   curl -s https://<yeni-project-ref>.functions.supabase.co/health
   # beklenen: {"ok":true,"sha":"...","ts":"..."}
   ```
2. **Auth akışı:** bilinen bir test hesabıyla giriş yap (`/login`) → panel
   açılıyor mu, organizasyon/rol doğru geliyor mu.
3. **Veri bütünlüğü örneklemi:** SQL Editor'de birkaç kritik tabloda satır
   sayısını olay ÖNCESİ bilinen bir referansla (ör. son günlük yedek
   raporundan) karşılaştır:
   ```sql
   select 'organizations' t, count(*) from organizations
   union all select 'children', count(*) from children
   union all select 'organization_members', count(*) from organization_members;
   ```
4. **Kiracı izolasyonu canlı kontrolü:** iki farklı örgütten iki test
   hesabıyla giriş yapıp birbirinin verisini GÖRMEDİĞİNİ doğrula (§15.2
   kontrol listesindeki "iki okuldan eş zamanlı giriş" testinin AYNISI).
5. **Edge Function örnek çağrısı:** kritik bir akıştan biri (ör.
   `document-pdf`in `sign-view` aksiyonuyla üretilmiş bir belgenin görüntüleme
   bağlantısı) 200 dönüyor mu.
6. Hepsi yeşilse **DNS/traffic'i yeni projeye yönlendirmeye** (Netlify env
   zaten Adım 3.5'te güncellendi — yeni deploy ile traffic otomatik yeni
   projeye gider) devam edilir; herhangi biri kırmızıysa **eski projeye
   dönülür, restore NOKTASI değiştirilip 1. adımdan tekrar edilir.**

## Adım 5 — Okullara iletişim

- Olay bir **güvenlik ihlaliyse**: `legal/incident.md` §4'teki taslak bildirim
  metni + 72 saat kuralı uygulanır (BU runbook yalnız teknik restore'u
  kapsar, hukuki bildirim süreci `incident.md`'dedir — ikisi PARALEL yürür).
- Olay yalnız **teknik bir kesinti/veri kaybıysa** (ihlal YOK — ör. yanlışlıkla
  toplu silme, altyapı arızası): kısa, sakin bir bilgilendirme yeterli:

  > Konu: İLK ADIM PORTAL — Planlı Bakım/Geri Yükleme Bilgilendirmesi
  >
  > Sayın [Okul Yetkilisi],
  >
  > [TARİH] tarihinde yaşanan bir teknik sorun nedeniyle sisteminizi
  > [BAŞLANGIÇ SAATİ]–[BİTİŞ SAATİ] arasında bir yedekten geri yükledik.
  > Bu süre zarfında girilen veriler (varsa) kaybolmuş olabilir — lütfen
  > [TARİH ARALIĞI] için girdiğiniz yoklama/rapor/aidat kayıtlarını kontrol
  > edin. Sorularınız için bu e-postayı doğrudan yanıtlayabilirsiniz.
  >
  > Saygılarımızla, İLK ADIM PORTAL

- Bildirim kanalı: uygulama içi duyuru (varsa, `/announcements`) + doğrudan
  e-posta (okul yöneticisinin kayıtlı adresi).

---

## Tatbikat Kaydı

Her ayda bir yapılan tatbikatın özeti burada da tutulur (asıl kayıt
`teknik-mimari.md` §19):

| Tarih | Ortam | Sonuç | Not |
|---|---|---|---|
| — | — | — | Henüz tatbikat yapılmadı — PITR 🔒 kullanıcı adımı bekliyor (§8.1/§8.7). |
