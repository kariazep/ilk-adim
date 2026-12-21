# Sürüm G56–G74 — deploy kullanıcı adımları (🔒)

> **KAPANDI 2026-09-21 22:12 — deploy denemesi 3 YEŞİL (`35640717967`, classic jeton, secret 22:07):** `db push` bitti,
> 23 EF yüklendi (trial-emails + purge-storage dahil), Netlify canlı (`index-CN0Ovzjw.js`). Kimliksiz duman: `/`, `/login`,
> `/on-kayit`, `/kura/GECERSIZKOD`, `/admin/login` 200 · güvenlik başlıkları `_headers` ile aynı (canlıda HSTS'e Netlify
> `preload` ekliyor) · `health` sha `0623d59a` · `trial-emails` başlıksız POST 401. Oturumlu duman (aşağıda) 🔒 kullanıcıda.
> Aşağısı tarihçe.

**Durum (2026-09-21 21:50):** dev→main PR #128 merge edildi (`0623d59a`, merge commit). Actions `saas-deploy`
koşusu `35640717967` **KIRMIZI** — "Supabase migrations + functions" adımının ilk komutu `supabase link`:

```
Authorization failed for the access token and project ref pair:
{"message":"Your account does not have the necessary privileges to access this endpoint. ..."}
```

`SUPABASE_ACCESS_TOKEN` repo secret'ı (son güncelleme 2026-09-02, son başarılı deploy 2026-09-08) artık
geçersiz ya da hesabın proje üzerindeki yetkisi değişmiş. **Canlı DEĞİŞMEDİ:** `db push` hiç çalışmadı
(27 migration uygulanmadı), EF'ler yüklenmedi, Netlify adımı atlandı. Canlıdaki build hâlâ `84fe829a`
(`/functions/v1/health` sha aynı). Kısmi uygulama YOK; yeniden koşu güvenli.

## Deneme 2 (2026-09-21 22:01) — yine KIRMIZI, kök neden bulundu

Yeni jeton (secret 21:58'de güncellendi) kabul edildi ama `supabase link` bu kez
`Unexpected error retrieving remote project status: {"message":"Your account does not have the necessary privileges …"}`
ile düştü. **Kök neden:** Supabase'in 2026-09-11'den beri açık hatası —
[supabase/supabase#50244](https://github.com/supabase/supabase/issues/50244): **scoped (kapsamlı/"fine-grained")
kişisel erişim jetonu**, "Full access" ön ayarıyla bile, `link`in çağırdığı proje API-anahtarı uç noktasında 403 alıyor;
**classic (kapsamsız) jeton çalışıyor.** Dashboard'daki "Generate new token" artık varsayılan olarak scoped jeton
üretiyor; 21:58'de üretilen jeton büyük olasılıkla scoped. Hesap rolü sorun DEĞİL (Owner'da da aynı hata —
[supabase/cli#3705](https://github.com/supabase/cli/issues/3705), [supabase/cli#4802](https://github.com/supabase/cli/issues/4802)).

## Adımlar

1. **CLASSIC jeton üret.** https://supabase.com/dashboard/account/tokens → "Generate new token" → jeton türü olarak
   **Classic** (kapsam/scope seçimi OLMAYAN) seçeneğini seç; "Scoped"/"Fine-grained"/proje-kapsamlı seçme. Ad:
   `github-actions-deploy-classic` (2026-09-21). Jetonu kopyala (bir daha gösterilmez). İsteğe bağlı: 21:58'de üretilen
   scoped jetonu aynı sayfadan sil (Revoke). Jetonu üreten hesap `xynjhmbloskdjfkeefjc` projesinin Owner/Admin üyesi
   olmalı (zaten öyle görünüyor; hata rol değil jeton türü).
2. **GitHub secret'ı güncelle.** Repo → Settings → Secrets and variables → Actions → **Repository secrets** →
   `SUPABASE_ACCESS_TOKEN` → Update secret → yeni jetonu yapıştır. (Terminal seçeneği:
   `gh secret set SUPABASE_ACCESS_TOKEN` — değeri istemde yapıştır; komuta ARGÜMAN olarak yazma.)
3. **Deploy'u yeniden koştur.** Actions → `saas-deploy` → koşu `35640717967` → "Re-run failed jobs".
   Terminal: `gh run rerun 35640717967 --failed`. Deploy job'ı ~10 dk; adımlar: npm ci → build → link →
   `db push` (27 migration) → `secrets set DEPLOY_SHA` → `functions deploy` (17 EF) → Netlify deploy.
4. Ajana "deploy yeniden koştu" de; canlı duman testini (aşağıda) ajan yapar.

## Deploy sonrası duman (ajan, kimliksiz)

- `https://ilkadimportal.netlify.app/` → 200; `/login`, `/on-kayit`, `/kura/GECERSIZKOD` → 200 (SPA).
- `curl -sSI` güvenlik başlıkları `apps/web/public/_headers` ile birebir; CSP `connect-src`'de Sentry ingest.
- `https://xynjhmbloskdjfkeefjc.supabase.co/functions/v1/health` → `sha` = `0623d59a…`.
- `…/functions/v1/trial-emails` başlıksız POST → **401** (fail-closed).
- Actions log: `db push` 27 migration uygulandı; `functions deploy` trial-emails + purge-storage dahil.

## Deploy sonrası duman (🔒 oturumlu, kullanıcı)

- Kurucu: Ayarlar → Eğitim Yılı sihirbazı (G67) · /children → Toplu içe aktar (G64) · /branches (G66) · /guardians (G68)
  · Ctrl+K öğrenci + personel seçimi, aynı personel ikinci seçimde vurgu tekrar (G73/G74) · Veri dışa aktarma Excel (G69)
  · 375 px'te bir dialog: 16 px kenar boşluğu, yatay kaydırma yok (G74).
- Platform yetkilisi: /admin/login → /admin/trends + /admin/system (G71); Sistem'de "Deneme e-postaları" kartı
  "Kanal yapılandırılmadı" (U3 bitmeden beklenen).

## Bu sürümle ilgili diğer 🔒 kalemler

- G72 e-posta kanalı U3: `docs/superpowers/checklists/2026-09-21-g72-u3-kullanici-adimlari.md` (Resend + domain +
  3 Supabase secret + `TRIAL_EMAIL_CRON_SECRET` **repository** secret). Bitmeden hiçbir e-posta gitmez (fail-closed).
- `SUPABASE_PROJECT_REF` repository secret'ta (✓ `gh secret list` 2026-08-03) — `trial-emails.yml` cron'u
  `environment` kullanmadığından repo düzeyi şart; sağlandı.
- Actions kotası: `gh api` "user" scope istiyor, ajan ölçemedi — Settings → Billing'den bu ayın kalanına bak
  (bugün: CI ×2 ≈ 41 dk + e2e ≈ 12 dk + deploy ≈ 3 dk; yeniden koşu +10 dk; yeni günlük cron ≈ 1 dk/gün).
