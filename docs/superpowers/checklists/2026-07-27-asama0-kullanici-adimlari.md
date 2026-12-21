# Aşama 0 — 🔒 Kullanıcı Adımları (2026-07-27)

Sıra önemli değil; hepsi tamamlanınca "hazır" de.

1. **Supabase:** supabase.com'da iki proje — `anaokulu-dev` ve `anaokulu-prod`
   (bölge: Frankfurt eu-central-1). Her ikisinin Project URL + anon key +
   service_role key + DB şifresini şifre yöneticisine kaydet. (teknik-mimari.md §8.1) — **✓**
2. **Sentry:** sentry.io hesabı + boş bir React projesi (DSN'i kaydet; SDK Hafta-17'de). — **✓** (DSN'in prod'a bağlanması ayrı 🔒, aşağıdaki "AÇIK KALEMLER"de)
3. **Netlify:** yeni site oluştur (repo bağlamadan "deploy manually" da olur) —
   Site settings → Build & deploy → **Stop builds** + branch deploys **none**.
   Site ID'yi kaydet. (İlkadim sitesine DOKUNMA.) — **✓** (ilkadimportal.netlify.app);
   ilgili 🔒 hâlâ açık: eski `ilkadim.netlify.app` sitesinin kapatılması
4. **GitHub secrets** (repo → Settings → Secrets → Actions): `SUPABASE_ACCESS_TOKEN`,
   `SUPABASE_PROJECT_REF` (prod ref), `SUPABASE_DB_PASSWORD`, `NETLIFY_AUTH_TOKEN`,
   `NETLIFY_SITE_ID` (yeni site). — **✓** (deploy workflow'u bu secret'larla yeşil koşuyor)
5. **GitHub dallar** (push'tan SONRA yapılır — Claude haber verecek):
   Settings → General → Default branch: `dev`. Settings → Branches → protection:
   `main` (PR zorunlu, status check `ci`, direkt push kapalı, bypass yok) ve
   `dev` (PR zorunlu, status check `ci`). — **GEÇERSİZ.** (a) varsayılan dal
   2026-08-20'de `dev` → `main` oldu; (b) branch protection GitHub Free +
   private repoda kullanılamıyor (API 403), koruma süreç kuralıyla sağlanıyor
   (CLAUDE.md "Hesap/altyapı durumu").
6. **Docker Desktop** kurulu ve çalışır olmalı (lokal Supabase için) — Görev 4
   BLOCKED dediyse önce bu. — **✓**
7. **Supabase PITR (Point-in-Time Recovery):** prod projesinde aç (ücretli plan
   gerektirir). Kapalıyken `docs/runbooks/restore.md` Adım 1-2 uygulanamaz;
   aylık geri yükleme tatbikatı da başlayamaz (teknik-mimari.md §8.7). — 🔒

## AÇIK KALEMLER (🔒 kullanıcı) — 2026-08-21

> **2026-09-21 notu:** güncel ve gruplanmış liste `docs/superpowers/plans/2026-09-21-kalan-isler-envanteri-rev2.md`
> §A (A1 e-posta kanalı U3 → `2026-09-21-g72-u3-kullanici-adimlari.md`; A4 panel adımları; A5 hesap kapatma; A7 duman
> turları). Aşağısı tarihçe; işaretli olanlar o tarihte kapandı.

- Eski `ilkadim.netlify.app` sitesinin kapatılması (CLAUDE.md "Hesap/altyapı durumu").
- Eski Firebase projesinin kapatılması (CLAUDE.md "Hesap/altyapı durumu").
- Domain satın alma + Resend kurulumu — canlı sonrası hâlâ açık; adım adım: `2026-09-21-g72-u3-kullanici-adimlari.md` (CLAUDE.md
  "Hesap/altyapı durumu"; teknik-mimari.md §8.4).
- Turnstile'ı Supabase Auth panelinde fiilen ZORUNLU kılma (Cloudflare sitesi
  kurulup site-key GitHub Variables'a eklendikten SONRA — sıra kritik,
  teknik-mimari.md §8.3).
- SMTP kurulumu + `emails/` şablonlarının panele kopyalanması + Gmail/Outlook
  spam klasörü testi (teknik-mimari.md §8.4).
- Supabase PITR açılması (bkz. yukarıdaki 7. madde; teknik-mimari.md §8.1/§8.7).
- Uptime izleyici hesabı: kontrol aralığı **≥5 dakika** seçilmeli, izleyici
  **429'u "down" SAYMAMALI** (teknik-mimari.md §8.8).
- ~~Sentry DSN'in prod secret'larına bağlanması~~ (✓ 2026-08-04, DSN iki yerde) + ilk olayın Sentry'de
  görülmesi + bundle bütçesi (`check:bundle`) o gün tekrar koşulması
  (teknik-mimari.md §8.8).
- securityheaders.com ile canlı güvenlik başlığı doğrulaması (teknik-mimari.md §12.4).
- Panel parola politikası: minimum 10 karakter + Leaked password protection
  AÇ, sonrasında advisor teyidi (docs/audit/27-guvenlik-dusuk.md §5).
- Deploy sonrası salt-okunur advisor doğrulamaları (`function_search_path_mutable`
  düşmüş olmalı, `auth_leaked_password_protection` düşmüş olmalı, storage
  bucket MIME/boyut limitleri dolu) (docs/audit/27-guvenlik-dusuk.md §5).
- Canlı duman turu: CORS (tarayıcıdan), kova MIME+boyut redleri, Turnstile
  akışları, medya/belge yükleme-görüntüleme regresyonu (docs/audit/27-guvenlik-dusuk.md §5).
- KVKK metinlerine (aydınlatma/sağlık rızası/fotoğraf rızası, v2.0-2026-08)
  hukukçu incelemesi (docs/audit/30-tema-v2.md §8).
- Merge-günü duman turu: dekont E2E + EF dumanı + finance turu
  (docs/audit/30-tema-v2.md §8, ayrıntı `docs/audit/30-merge-gunu-duman.md`).
- Yerel DB port kararı (winnat rezervasyonu önerisi) (docs/audit/30-tema-v2.md §8).
