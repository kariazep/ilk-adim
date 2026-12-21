# Y0 — Canlı site ve Supabase prod kapatma: 🔒 kullanıcı adımları (K-YW-14)

> Tarih: 2026-11-12 · Yazan: Fable · Kaynak: tasarım belgesi §10 (K-YW-14), Y0 planı Görev 3
> (`docs/superpowers/plans/2026-11-11-y0-hazirlik-plani.md`). Tarihli kontrol listesidir (G107 ölçülmez).
> Adımları siz uygularsınız; her adımın "Fable'a bildirilecek" satırındaki değeri bana yazın, ben bu dosyanın
> sonundaki kayıt tablosuna "yapıldı (tarih)" işlerim. **Y2 (abonelik sökümü) yalnız Adım 1 ve Adım 2
> bildiriminden sonra başlar.** Adım 3–5 Y0 içinde başlar, en geç Y8'e kadar biter (Fable kararı: canlı veri
> uydurma olduğundan risk yalnız maliyet ve hesap karmaşası).

## Adım 1 — GitHub: dağıtım ve deneme e-postası iş akışlarını kapat, prod gizlilerini sil

**Nerede:** github.com → depo `kariazep/Anaokulu-Kay-t-ve-Kura-Y-netim-Sistemi` → üstte **Actions** sekmesi.

1. Sol listede **saas-deploy** → sağ üstte "⋯" düğmesi → **Disable workflow** → onayla.
2. Aynı şekilde **trial-emails** → **Disable workflow**. (Zamanlanmış iş `main`'deki dosyadan her gün 05:15 UTC
   koşar; `dev`'de dosyayı silmek onu durdurmaz — kapatma şarttır.)
3. **Settings → Secrets and variables → Actions → "Secrets" sekmesi:** şu dokuz gizliyi silin (ölçüm: yalnız
   `saas-deploy.yml` ve `trial-emails.yml` kullanıyor; `saas-ci.yml` ve `saas-e2e.yml` gizli kullanmaz):
   `NETLIFY_AUTH_TOKEN`, `NETLIFY_SITE_ID`, `SENTRY_AUTH_TOKEN`, `SENTRY_ORG`, `SENTRY_PROJECT`,
   `SUPABASE_ACCESS_TOKEN`, `SUPABASE_DB_PASSWORD`, `SUPABASE_PROJECT_REF`, `TRIAL_EMAIL_CRON_SECRET`.
4. **"Variables" sekmesi:** şu beş değişkeni silin (yalnız `saas-deploy.yml` kullanıyor; CI sahte değerleri adım
   içinde tanımlar): `VITE_GOOGLE_GIRIS`, `VITE_SENTRY_DSN`, `VITE_SUPABASE_ANON_KEY`, `VITE_SUPABASE_URL`,
   `VITE_TURNSTILE_SITE_KEY`.

**Doğrulama:** ertesi gün Actions sekmesinde yeni `trial-emails` koşusu YOK; `saas-deploy` ve `trial-emails`
listede "This workflow was disabled manually" notuyla. Secrets sayfasında yalnız silinmeyenler (varsa) kalır.
**Fable'a bildirilecek:** "Adım 1 yapıldı" + tarih; silinen gizli ve değişken sayısı (beklenen 9 + 5).

## Adım 2 — Supabase prod: son yedek (veri uydurma olsa da kayıt için)

**Nerede:** supabase.com → organizasyon → proje `anaokulu-prod`.

Üç yoldan biri (hangisini seçtiğinizi bildirin):

- **(A) Panelden:** **Database → Backups** → son yedeğin yanındaki **Download**. (Ücretsiz planda bu sayfa
  "Backups are available on Pro plan" diyorsa B ya da C.)
- **(B) Komutla** (geliştirme bilgisayarında, bir kez; 🔒 veritabanı parolası sizde — Fable'a yazılmaz):
  1. `npx -y supabase@2.122.0 login` (tarayıcı açılır, GitHub ile onay).
  2. `npx -y supabase@2.122.0 link --project-ref <proje-ref>` (ref: Settings → General → "Project ID"; parola sorar).
  3. `npx -y supabase@2.122.0 db dump --linked -f C:\Yedek\anaokulu-prod-sema-2026-11-12.sql`
  4. `npx -y supabase@2.122.0 db dump --linked --data-only -f C:\Yedek\anaokulu-prod-veri-2026-11-12.sql`
  5. `npx -y supabase@2.122.0 unlink` (geliştirme bilgisayarı canlı projeye bağlı KALMAZ).
- **(C) Yedeksiz kapatma:** canlı veri uydurma olduğundan yedek almadan devam (sizin kararınız; bildirin).

Dosyayı iki ayrı yere kopyalayın (ör. `C:\Yedek` + harici disk ya da Google Drive).
**Fable'a bildirilecek:** seçilen yol (A/B/C), dosya adı ve boyutu (MB), tarih. Dosya bana gönderilmez.

## Adım 3 — Netlify: siteyi yayından kaldır (silme 30 gün sonra)

**Nerede:** app.netlify.com → site `ilkadimportal`.

1. **Site configuration → Build & deploy → Continuous deployment → Build settings → "Stop builds"** (yeni derleme
   olmaz; Adım 1 ile GitHub'dan zaten tetiklenmez).
2. **Deploys** sekmesinde yayındaki dağıtımı açın → "⋯" → **Unpublish deploy** varsa uygulayın (site 404 döner);
   seçenek planınızda yoksa site 30 gün görünür kalır (veri uydurma; kabul edilir — Fable notu).
3. 30 gün sonra (hatırlatma: hafıza `hatirlatmalar`): **Site configuration → General → Site details → Delete this site**.
4. Aynı adımda eski site: `ilkadim.netlify.app` → **Delete this site**; Firebase: console.firebase.google.com →
   eski proje → Proje ayarları (dişli) → en altta **Projeyi sil** (bekleyen 🔒 madde, CLAUDE.md "Ürün").

**Fable'a bildirilecek:** "Adım 3 yapıldı" + tarih + hangi seçenekler uygulandı (stop builds / unpublish / silme).

## Adım 4 — Supabase: projeleri duraklat (silme Y10'da)

**Ön koşul:** Adım 2 bitti. **Nerede:** supabase.com → `anaokulu-prod` → **Settings → General → "Pause project"**;
sonra `anaokulu-dev` için aynısı. Silme ("Delete project") Y10'da, teslimden sonra.
**Fable'a bildirilecek:** "Adım 4 yapıldı" + tarih.

## Adım 5 — Anahtar ve hesap iptalleri

- **Sentry (K-YW-50):** sentry.io → Settings → Auth Tokens → `SENTRY_AUTH_TOKEN` olarak kullanılan belirteci
  **Revoke**; Settings → Projects → proje → **Remove Project**; sonra Organization settings → **Delete organization**
  (hesap kapatma: User settings → Account → Close account).
- **Cloudflare Turnstile:** dash.cloudflare.com → Turnstile → widget → **Delete**.
- **Google Cloud:** console.cloud.google.com → APIs & Services → Credentials → "Google ile giriş" için açılan
  OAuth 2.0 Client ID'leri → **Delete**; Gemini: aistudio.google.com → API keys → anahtarı **Delete**.
- **Netgsm** (varsa) ve **Resend** (varsa): hesap ya da API anahtarı iptali.
- Uptime izleme hesabı yok (olgu 9); GitHub gizlileri Adım 1'de silindi.

**Fable'a bildirilecek:** iptal edilen kalemlerin listesi + tarih.

## Kayıt (Fable doldurur)

| Adım | Durum | Tarih | Bildirilen değer |
|---|---|---|---|
| 1 İş akışları + gizliler | ✅ yapıldı | 2026-11-11 | kullanıcı: "Adım 1 yapıldı" (silinen sayı bildirilmedi; beklenen 9 + 5) |
| 2 Yedek | ✅ (C) yedeksiz | 2026-11-11 | kullanıcı kararı: "canlı veri uydurma olduğundan yedek almadan devam" |
| 3 Netlify (+ eski site, Firebase) | ✅ silindi | 2026-11-11 | kullanıcı: "Projeler silindi" — 30 gün beklenmeden; Netlify siteleri (ilkadimportal, ilkadim) ve Firebase projesi olarak anlaşıldı (ayrıca teyit edilmedi) |
| 4 Supabase duraklatma | ✅ yapıldı | 2026-11-11 | kullanıcı: "yapıldı"; silme Y10'da |
| 5 Anahtar iptalleri | ✅ yapıldı | 2026-11-11 | kullanıcı: "tüm anahtar ve hesaplar iptal edildi" (Sentry, Turnstile, Google OAuth, Gemini; Netgsm/Resend varsa) |

**Y2 kapısı açıldı 2026-11-11** (adım 1–2). Adım 3–5 de aynı gün bitti; "Netlify silme 30 gün sonra" hatırlatması gerekmez.
Kullanıcı bildirimleri birebir alındı; sayısal doğrulama (silinen gizli sayısı) yapılmadı — Actions'ta ertesi gün
`trial-emails` koşusu görülmemesi Y0 kapanış push'unun CI kaydıyla birlikte izlenir.
