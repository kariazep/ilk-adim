# G72 — Deneme-Bitiş E-postası: 🔒 Kullanıcı Adımları (U3)

**Tarih:** 2026-09-21 · **Kaynak:** `docs/superpowers/specs/2026-09-20-g72-deneme-bitis-epostasi-design.md` §8 · rapor `docs/audit/73` ·
teknik-mimari §7.2ab / §8.4. Kod tarafı tamam; gerçek gönderim bu adımlar bitince başlar. Hiçbir adım tamamlanmadan sistem
**fail-closed** çalışır: panel "Kanal yapılandırılmadı" der, cron işi "atlandı" ile yeşil biter, outbox satırlarına dokunulmaz.

## 1. Resend hesabı + gönderen domain (bir kez)

1. https://resend.com → hesap aç → **Domains → Add Domain** → uygulamanın alan adı (ör. `ilkadimportal.com`).
2. Resend'in verdiği DNS kayıtlarını (SPF `TXT`, DKIM `CNAME`/`TXT` ×3, isteğe bağlı DMARC `TXT`) alan adı sağlayıcısına ekle;
   Resend panelinde **Verified** görünene kadar bekle (genellikle < 1 saat).
3. **API Keys → Create API Key** (yalnız *Sending access*; ad: `ilkadim-trial-emails`). Anahtarı bir kez gösterir — kopyala.
4. Gönderen adres: `bilgi@<alanadi>` (teknik-mimari §8.4: no-reply YASAK; şablon altbilgisi "doğrudan yanıtlayabilirsiniz" der).
   Bu adrese gelen yanıtların okunduğu bir posta kutusu olmalı.

## 2. Supabase Edge Function secret'ları (prod projesi)

Terminal (depo kökü, `SUPABASE_ACCESS_TOKEN` ile link'li) — ya da Dashboard → **Edge Functions → Secrets**:

```bash
npx -y supabase@2.116.0 secrets set RESEND_API_KEY='re_...'          # adım 1.3
npx -y supabase@2.116.0 secrets set TRIAL_EMAIL_FROM='İLK ADIM PORTAL <bilgi@ALANADI>'
npx -y supabase@2.116.0 secrets set APP_BASE_URL='https://ilkadimportal.netlify.app'   # domain bağlanınca güncelle
npx -y supabase@2.116.0 secrets set TRIAL_EMAIL_CRON_SECRET="$(openssl rand -hex 32)"   # çıktıyı sakla — adım 3'te aynı değer
```

Üçü (`RESEND_API_KEY`, `TRIAL_EMAIL_FROM`, `APP_BASE_URL`) tanımlı olmadan EF hiçbir e-posta göndermez.

## 3. GitHub Actions secret'ı

Repo → **Settings → Secrets and variables → Actions → New repository secret**:
`TRIAL_EMAIL_CRON_SECRET` = adım 2'deki değerle BİREBİR aynı. (`SUPABASE_PROJECT_REF` zaten var.)

## 4. Yayına alma

- `dev → main` merge (toplu push politikası). `.github/workflows/trial-emails.yml`'nin `schedule` tetiği yalnız **varsayılan dalda** (`main`)
  etkinleşir; her gün 08:15 İstanbul'da koşar (DB taraması 08:00).
- İlk koşuyu beklemeden test: Actions → **trial-emails → Run workflow** (elle). Özette "atlandı" görünüyorsa adım 3 eksik.

## 5. İlk gerçek gönderimde kontrol

1. Platform paneli → **Sistem Durumu → Deneme e-postaları** kartı: bekleyen sayısı > 0 ise **Gönder** (MFA'lı hesap).
2. Kendi test okulunun kurucu adresine gelen e-postayı **spam klasörü dahil** kontrol et; Gmail'de "Orijinali göster" → `SPF: PASS`,
   `DKIM: PASS`, `DMARC: PASS` (adım 1.2 doğru kurulduysa).
3. Resend → **Emails** ekranında `delivered` durumu; hata varsa panelde "Gönderilemedi" sayacı artar, mesaj `hata_mesaji`'nda (redakte).

## Hızlı sözlük

- **Outbox:** gönderilecek e-postaların kuyruğu (`trial_notifications` tablosu); günlük tarama satır açar, EF gönderir.
- **Secret:** kod dışında saklanan gizli ayar (anahtar/adres); repoya asla yazılmaz.
- **Fail-closed:** ayar eksikse sistem hiçbir şey göndermez (yarım yapılandırmayla e-posta gitmez).
