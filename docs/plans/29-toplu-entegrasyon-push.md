# 29 · Toplu Entegrasyon: G11–G28 → dev → main (push/PR/merge/deploy planı)

> **KAPANIŞ ŞERHİ 2026-08-21:** TARİHSEL BELGE — buradaki `git checkout -b feat/…` adımları
> 2026-08-20 tarihli dal politikasıyla YÜRÜRLÜKTEN KALKTI: repoda yalnız `dev` ve `main` yaşar,
> feature dalı AÇILMAZ, tüm iş doğrudan `dev`'de yapılır ve her iş kendi commit'iyle kapanır
> (bkz. `CLAUDE.md` → "Süreç: push/deploy"). Komut satırları kayıt olarak DEĞİŞTİRİLMEDİ.

**Tarih:** 2026-08-18 · **Hazırlayan:** Fable (orkestra şefi) · **Durum:** KAPANDI (2026-08-18) — PR #97 (`feat/g28-dev-entegrasyon` → `dev`) → PR #98 (`dev` → `main` = `e23707b`, "G11–G28 serisi canlıya") → PR #99 (`main` → `dev` geri-senkron); saas-deploy SUCCESS. Kapanış raporu G33 paketi P-7'de yazılıyor.
**Amaç:** Bekleyen tüm commit/push/PR/merge/hotfix/deploy işlemlerini doğru ve güvenli sırayla
tamamlamak. Tüm tespitler bu oturumda `git`/`gh` komut çıktılarıyla kanıtlandı (Faz 0).

---

## Faz 0 · Keşif — mevcut durumun kanıtlı haritası (TAMAMLANDI)

### Dal ve uzak durumu

| Öğe | Durum |
|---|---|
| `feat/g28-tasarim-uygulama` (uç `b143051`) | G11→G28 zincirinin TAMAMI tek dal soyunda; `origin/dev`'in **652 commit** önünde. G11–G27 dallarının hepsi g28'in atası (ancestry kanıtlı). |
| `origin/dev` (uç `c9bf8f4`) | g28 tabanından sonra yalnız #92–#96 (Aşama-16 kapanışı + deploy/migration-damga onarımı) var. |
| `origin/main` (uç `4695810`) | **dev ile ağaç özdeş** (`git diff origin/dev origin/main` boş). Canlı: ilkadimportal.netlify.app. |
| Yerel `dev`/`main` | origin'in gerisinde (14/30 commit) — yalnız fast-forward gerekir. |
| `fix/g09-medya-anon` (`676052e`) | origin/main + 1 commit; migration damgası `20260812180000` + pgTAP `53_medya_acl.sql`. Push edilmedi. |
| PR #88 (`feat/asama-14` → dev) | AÇIK, CONFLICTING — içerik #84 ile zaten squash-merge edildi. **Bayat.** |
| PR #89 (`main` → dev) | AÇIK, MERGEABLE — ama dev/main ağaçları özdeş, PR içeriksiz. **Bayat.** |
| `claude/preschool-security-audit-oo0pkj` | origin'in 4 commit önünde; 2026-07-27 dönemi pivot dokümanları (içerik sonraki dallarla repoya girdi). **Bayat aday.** |

### Kritik bulgu 1 — çift migration tuzağı (düz merge YASAK)

Aşama-16 içeriği dev'e **squash** (#92) ile girdi; g-zinciri ise **orijinal commit'lerin** üstüne kuruldu.
Sonra #94, dört migration'ı yeniden adlandırdı (`20260804194630/20260804220414/20260805060341/20260805061642`
→ `20260805101000..104000`). Merge-base (`06678fe`, #91) bu dosyaların **hiçbirini** içermiyor; bu yüzden
`g28 → dev` düz merge'de git iki tarafın eklediği dosyaları **çakışma uyarısı olmadan yan yana bırakır**
→ aynı içerik iki damgayla = `db reset`/`db push` kırılır.

İçerik kanıtı: eski-adlı 4 dosyanın 3'ü dev'deki yeni-adlısıyla **birebir aynı**; `mesajlasma_rpc`
yalnız #94'ün yorum-atfı (dosya adı referansı) kadar farklı. **Eski-adlıları silmek güvenli.**

Aynı mekanizmayla `apps/web/src/routes/yakinda.tsx` + `tests/ui/yakinda.test.tsx` (G15'te silindi,
dev'e squash'la girdi, merge-base'de yok) merge'de **dirilir** — elle silinmeli.

### Kritik bulgu 2 — hotfix damga çelişkisi (standalone hotfix zinciri bloklar)

- Prod'un son uygulanmış migration'ı: `20260807160000_saglik_roster_rpc`.
- G-zincirinin gerçek-yeni migration'ları: `20260808100000` … `20260823130000` (hepsi prod
  sonrasında, sıra temiz ✓).
- Hotfix damgası `20260812180000`: önce merge edilirse prod'un "son damgası" bu olur ve zincirin
  `20260808*..20260812170000` migration'ları **sıra-dışı** kalır → `supabase db push` reddeder
  (#94'te yaşanan kırmızı deploy'un birebir tekrarı). Damga büyütülerek de çözülmez (bu kez zincirin
  TAMAMI sıra-dışı kalır).
- G27 zaten hotfix'in ikizini taşıyor: `20260823100000_g27_medya_anon_revoke` (başlığında hotfix'e
  atıf var, revoke içeriği aynı + G27 ekleri).

**Sonuç:** hotfix standalone merge EDİLMEMELİ; delik dev→main deploy'uyla (G27 twin) kapanır.
Bedel: KRİTİK delik deploy'a kadar açık kalır → Faz 5–6 geciktirilmemeli.

### CI/deploy tetikleyicileri (dosyadan okundu)

- `saas-ci.yml`: `pull_request` (dev, main) + `push` (dev) — PR'da ve merge push'unda koşar.
- `saas-deploy.yml`: yalnız `push: main` → Netlify build + `supabase db push` (`--include-all` YOK).

---

## Faz 1 · Yerel hazırlık + bayat temizlik (ajan; ~5 dk)

1. Yerel işaretçileri ilerlet (fast-forward, checkout'suz):
   `git fetch origin dev:dev main:main`
2. PR #88'i kapat (`gh pr close 88 --comment`): içerik #84'te squash-merge edildi, PR bayat/çakışık.
3. PR #89'u kapat (`gh pr close 89 --comment`): dev/main ağaçları özdeş, PR içeriksiz.

**Doğrulama:** `git branch -vv`'de dev/main "behind" ibaresi kalmaz; `gh pr list` boş döner.

## Faz 2 · Entegrasyon dalı + origin/dev merge (Opus kartı → Sonnet uygular)

1. `git checkout -b feat/g28-dev-entegrasyon feat/g28-tasarim-uygulama`
2. `git merge origin/dev` — çözüm reçetesi (Sonnet'e görev kartıyla):
   - **SİL (4 eski-adlı migration):** `20260804194630_classes_shift.sql`,
     `20260804220414_veli_portali_sema.sql`, `20260805060341_mesajlasma_sema.sql`,
     `20260805061642_mesajlasma_rpc.sql` — yeni-adlıları (`20260805101000..104000`) dev'den kalır.
   - **SİL (G15 kararının dirilenleri):** `apps/web/src/routes/yakinda.tsx`,
     `apps/web/tests/ui/yakinda.test.tsx`.
   - #94'ün ~25 metin-atfı dosyası (messages/parent-portal api'leri, `teknik-mimari.md`,
     `audit-actions.ts` vb.): üç-yol merge; çakışmada **yeni damga-adı atıfları korunur**,
     g-zincirinin kendi değişiklikleri de korunur.
   - Kalan ~300 ortak dosya: iki taraf aynı değişiklik (squash vs orijinal) — otomatik temiz beklenir.
3. Merge commit mesajı Türkçe + Conventional Commits + Fable trailer.

**Doğrulama (bekçi komutları — hepsi boş/temiz dönmeli):**
- `git ls-files supabase/migrations | grep -E '20260804194630|20260804220414|20260805060341|20260805061642'` → boş
- `git ls-files | grep -i yakinda` → boş
- Migration damgaları tekil ve artan (script ile listele)
- `git diff origin/dev --stat` yalnız g-işini göstermeli (dev tarafından hiçbir şey kaybolmamalı)

## Faz 3 · Kapı koşuları (Sonnet koşar, Opus denetler)

1. `apps/web`: `npm run build` + `npm run lint` + vitest — hedef **197 dosya / 3568 test** yeşil,
   bundle bütçesi ~218.5/260 KB (design-guard + firebase-guard dahil).
2. Supabase yerel (scratchpad 55xxx port kopyası yöntemi): `db reset` — tüm migration'lar sıralı
   temiz uygulanmalı; pgTAP hedef **78 dosya / 3415+** yeşil.
3. Çıktılar rapor edilir; kırmızı varsa systematic-debugging ile kök neden, deneme-yanılma yok.

## Faz 4 · Push + PR → dev (dış etki; plan onayı = yetki)

1. `git push -u origin feat/g28-dev-entegrasyon`
2. `gh pr create --base dev` — başlık: "G11–G28 denetim serisi + düzeltmeler (toplu entegrasyon)";
   gövde: seri özeti, `docs/audit/` rapor listesi, kapı değerleri, çözüm reçetesi özeti; 🤖 trailer.
3. PR CI (saas-ci) yeşil beklenir.
4. **MERGE = KULLANICI** (squash; branch protection + ajan merge izni engelli). Not: squash 652
   commit'i tek commit'e indirir — görev-bazlı tarihçe yerel dallarda ve `docs/audit/`te yaşamaya
   devam eder (kalıcı politika zaten squash).
5. Merge sonrası dev push-CI yeşil kanıtı alınır.

## Faz 5 · Hotfix kapanışı (karar uygulaması)

- `fix/g09-medya-anon` standalone merge edilmez (Kritik bulgu 2). Dal, Faz 6 deploy'u doğrulandıktan
  sonra silinir (kullanıcı onayı). G09 raporuna kapanış notu: delik `20260823100000_g27_medya_anon_revoke`
  ile kapandı.

## Faz 6 · dev → main + deploy (🔒 kullanıcı ön koşulları + kullanıcı merge)

**Ön koşullar (panel/hukuk — kullanıcı):**
1. 🔴 **BLOKLAYICI:** G25 hosted TOTP panel bayrağı (Supabase Auth → MFA) — açılmazsa yönetici/muhasebe
   girişi kilitlenir (duman listesi madde 1).
2. 🔴 **MAIN ön koşulu:** G26 hukukçu metinleri (aydınlatma/rıza; saklama süreleri hukukçuda).
3. 🟡 G24 Netgsm/İYS + `SMS_MODE=live` secrets — yoksa D5 fail-safe test modunda kalır (bloklayıcı değil).
4. 🟡 Turnstile sırası: Cloudflare → env vars → deploy → EN SON panel zorlaması.

**Adımlar:**
1. Kullanıcı "hazır" der → `gh pr create --base main --head dev` (merge commit, squash DEĞİL — kalıcı kural).
2. Kullanıcı merge eder → saas-deploy koşar: Netlify build + `supabase db push`
   (yeni migration'lar `20260808100000..20260823130000`, hepsi prod son damgası `20260807160000`'den
   büyük — sıra temiz, `--include-all` GEREKMEZ ve KULLANILMAZ).
3. Deploy yeşili + ilkadimportal.netlify.app'te yeni sürüm kanıtı (ör. tasarım token'ları/çam paleti).

## Faz 7 · Canlı duman + kapanış

1. 🔒 Canlı duman: G28 raporu §4 listesi + G22–G27 duman maddeleri (raporlardaki birleşik liste).
2. Temizlik (kullanıcı onayıyla): `fix/g09-medya-anon` sil; `claude/preschool-security-audit-oo0pkj`
   ahead-4 kararı (bayat docs — önerim: pushlamadan bırak/sil); merge edilmiş dallar için `clean_gone`.
3. Hafıza + `teknik-mimari.md` senkron notları; kapanış raporu `docs/audit/`e.

---

## Anti-pattern korumaları (bağlayıcı)

- `--include-all` KULLANILMAZ (#94'te bilinçli reddedildi; sıra-dışılık maskeleme aracı değil).
- Force push, `--no-verify`, panelden şema değişikliği YASAK.
- **Görev-başına ardışık squash PR zinciri kurulmaz** (#90/#91 çakışma dersi) — tek entegrasyon PR.
- Yeni migration damgası her zaman deponun SON damgasından büyük seçilir (kalıcı ders).
- Merge çözümünde "identical-change" varsayımı körlemesine kabul edilmez — Faz 2 bekçi komutları şart.

## Riskler

| Risk | Etki | Önlem |
|---|---|---|
| Merge'de öngörülmeyen içerik çakışması | Faz 2 uzar | Çözüm reçetesi + Opus denetimi; kırmızı-kanıt disiplini |
| KRİTİK delik deploy'a kadar açık | Canlı güvenlik | Faz 4–6 aynı gün hedeflenir; kullanıcı ön koşulları erken başlatır |
| CI'da migration sırası sürprizi | PR kırmızı | Faz 3'te yerel `db reset` aynı sırayı önceden kanıtlar |
| Squash ile tarihçe kaybı endişesi | İzlenebilirlik | Yerel dallar + docs/audit raporları kalıcı |
