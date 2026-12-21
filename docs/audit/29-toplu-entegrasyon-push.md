# 29 · Toplu Entegrasyon G11–G28 → dev → main — Kapanış Raporu

> **GERİYE DÖNÜK YAZILDI (2026-08-21, G33 paketi P-7):** Bu rapor olayların gününde değil,
> sonradan — yalnız repodaki izlenen dosyalar ve `git` komut çıktıları kaynak alınarak —
> yazılmıştır. Oturum gözlemi, ekran çıktısı veya hafıza kaynak olarak KULLANILMAMIŞTIR;
> yalnız burada bir doğrulama komutuyla gösterilebilen sayılar yazılmıştır.

**Tarih:** 2026-08-18 (zincirin tamamı aynı gün — `git log -1 --format=%ad --date=short` ile
`984a210` / `e23707b` / `10e5468` için doğrulandı, üçü de `2026-08-18`)
**Dal:** `feat/g28-dev-entegrasyon` (uç `bab827b`, taban `feat/g28-tasarim-uygulama` uç `b143051`)
**Plan:** `docs/plans/29-toplu-entegrasyon-push.md`
**Süreç:** üç katmanlı orkestrasyon (Fable plan · Opus kart/inceleme · Sonnet uygulama);
merge'ler (birleştirme işlemleri) kullanıcıda.

---

## 1 · Özet — PR zinciri

| PR | Yön | Merge commit | Tür | Kanıt |
|---|---|---|---|---|
| #97 | `feat/g28-dev-entegrasyon` → `dev` | `984a210` | **merge commit** (bir dalın commit geçmişini koruyarak iki ebeveynle birleştirme; ebeveynler `c9bf8f4` ve `bab827b`) | `git rev-parse 984a210^1 984a210^2` |
| #98 | `dev` → `main` | `e23707b` | merge commit (ebeveynler `4695810` ve `984a210`) | `git rev-parse e23707b^1 e23707b^2` |
| #99 | `main` → `dev` geri-senkron | `10e5468` | merge commit | `git log -1 --format='%s' 10e5468` |

`e23707b` başlığı (`git log -1 --format='%s' e23707b`): `Merge pull request #98 from
kariazep/dev` — commit gövdesindeki iş tanımı `G11–G28 serisi canlıya: tasarım sistemi + 2FA +
KVKK + güvenlik (dev→main)` olarak bilinmektedir; ikisi de aynı merge commit'i işaret eder.

## 2 · Kapsam

Planın Faz 0–7'si: G11–G28 zincirinin tamamının `dev`'e ve oradan `main`'e (canlı ortama)
taşınması. Kapsam dışı olanlar: yeni özellik, davranış değişikliği — bu PR zinciri yalnız
biriktirilmiş işi taşıdı, iş mantığı üretmedi.

## 3 · Gerçekleşen büyüklük — doğrulanmış sayılar

| Ölçü | Değer | Komut |
|---|---|---|
| #97 ile `dev`'e giren commit | **656** | `git rev-list --count 984a210^1..984a210^2` |
| #98 ile `main`'e giren commit | **659** | `git rev-list --count e23707b^1..e23707b^2` |
| #97 ağaç etkisi | **702 dosya, +118660 / −3306** | `git diff --shortstat 984a210^1 984a210` |
| `e23707b` anında migration (veritabanı şema değişiklik dosyası) | **130** | `git ls-tree -r --name-only e23707b supabase/migrations \| wc -l` |
| `e23707b` anında pgTAP dosyası (Postgres için yazılmış otomatik test) | **78** | `git ls-tree -r --name-only e23707b supabase/tests \| wc -l` |
| `e23707b` anında Edge Function (Supabase'in sunucu tarafı fonksiyonu) | **18** | `git ls-tree -r --name-only e23707b supabase/functions \| grep -c "/index.ts"` |

Ayrıca `bab827b` commit **gövdesinden** alınan ölçümler (gövde birinci el kaynaktır —
`git log -1 --format=%B bab827b`): süit `2851 → 3568` test, migration `64 → 130`, pgTAP
`78 dosya / 3415 assert` (doğrulama iddiası — assert = testin tek bir kontrol noktası),
CI adım süreleri (`npm ci` 14sn · lint 13sn · typecheck 25sn · test 11dk28sn · build 28sn;
ürün kapıları toplam 12dk53sn, pgTAP adımına yalnız 2dk19sn kaldığı için CANCELLED oldu).
Bu sayıların kaynağı `bab827b` commit gövdesidir, ayrıca ölçülmedi.

## 4 · Entegrasyon merge'ü ve çözüm reçetesi

Entegrasyon merge commit'i `f162886` — ebeveynleri `b143051` (g28 tasarım dalının ucu) ve
`c9bf8f4` (o günkü `origin/dev`); doğrulama: `git log -1 --format='%P' f162886` →
`b1430516… c9bf8f41…`. Planın "Kritik bulgu 1"i (çift migration tuzağı) uygulandı:

- Silinen 4 eski-adlı migration: `20260804194630_classes_shift.sql`,
  `20260804220414_veli_portali_sema.sql`, `20260805060341_mesajlasma_sema.sql`,
  `20260805061642_mesajlasma_rpc.sql`.
- Bugün dizinde duran yeni-adlılar: `supabase/migrations/20260805101000_classes_shift.sql`,
  `supabase/migrations/20260805102000_veli_portali_sema.sql`,
  `supabase/migrations/20260805103000_mesajlasma_sema.sql`,
  `supabase/migrations/20260805104000_mesajlasma_rpc.sql` — doğrulama:
  `ls supabase/migrations/ | grep -E '2026080510[1-4]000'` → 4 satır (koşuldu, 4 satır döndü).
- Bekçi (koruma testi): `git ls-files supabase/migrations | grep -E
  '20260804194630|20260804220414|20260805060341|20260805061642'` → **boş** (koşuldu, çıkış kodu
  1, hiç satır yok).
- G15'te silinip merge'de dirilme riski olan dosyalar bugün yok: `git ls-files | grep -E
  'routes/yakinda\.tsx|tests/ui/yakinda\.test\.tsx'` → **boş** (koşuldu, çıkış kodu 1).
- Merge sızıntısına somut örnek: `0e1f1a4` —
  `fix(entegrasyon): print.css'e merge'de sızan yinelenen [data-print-area] bloğu kaldırıldı`
  (doğrulama: `git log -1 --format='%s' 0e1f1a4`).

## 5 · CI olayı ve kalıcı düzeltme

PR #97 CI koşusu (Actions çalıştırma numarası 32172551736), 15 dk sınırında "Supabase pgTAP (kiracı izolasyonu)" adımında
CANCELLED oldu; kod/test hatası yoktu (kaynak: `bab827b` commit gövdesi). Düzeltme `bab827b`
ile `timeout-minutes: 15 → 30`. Bugünkü hâli `.github/workflows/saas-ci.yml:25`
(`timeout-minutes: 30`) ve `:17-23` yorum bloğu — G33 P-3'te ölçüm tarihi 2026-08-21 ile
tazelendi (142 migration / 85 pgTAP / 4010 vitest, dosyanın içindeki yorumdan). Doğrulama:
`git log --oneline -S "timeout-minutes: 30" -- .github/workflows/saas-ci.yml` → tek satır,
`bab827b`.

## 6 · Hotfix kararı (planın "Kritik bulgu 2"si)

`fix/g09-medya-anon` (`676052e`, 2026-08-12) standalone merge EDİLMEDİ — merge edilseydi
prod'un son damgası öne kayar, zincirin `20260808100000..20260812170000` migration'ları
sıra-dışı kalır ve `supabase db push` reddederdi. Delik G27 ikiziyle kapandı:
`supabase/migrations/20260823100000_g27_medya_anon_revoke.sql` (varlığı `ls` ile doğrulandı).
Kaynak: `docs/audit/27-guvenlik-kritik.md` §2 ve aynı dosyanın 2026-08-21 kapanış şerhi. Dal
bugün repoda yok — `git branch -a | grep -i g09` → boş, çıkış kodu 1; yalnız `dev` + `main`
(ve karşılıkları `remotes/origin/dev`, `remotes/origin/main`) yaşıyor.

## 7 · Plan sapmaları (gerekçeli)

1. **Faz 4 "squash" (bir dalın tüm commit'lerini tek commit'e indirerek birleştirme)
   öngörmüştü; #97 gerçekte MERGE COMMIT olarak kapandı.** Kanıt: `984a210`'ın iki ebeveyni
   var ve `b143051` ile `f162886` bugün `HEAD`'in atası
   (`git merge-base --is-ancestor b143051 HEAD` → başarılı, `git merge-base --is-ancestor
   f162886 HEAD` → başarılı). Sonuç plandaki endişenin tersine olumlu: 656 commit'lik
   görev-bazlı tarihçe repoda YAŞIYOR, yalnız yerel dallarda değil.
2. **Planın Faz 2 bekçi komutu `git ls-files | grep -i yakinda` bugün BOŞ DÖNMEZ** —
   `apps/web/src/features/announcements/components/yakinda-sekme.tsx` ve
   `apps/web/src/features/teacher-portal/components/yakinda-sekme.tsx` meşru, ilgisiz
   dosyalardır (doğrulandı, 2 satır döner). Doğru bekçi dar kalıptır:
   `git ls-files | grep -E 'routes/yakinda\.tsx|tests/ui/yakinda\.test\.tsx'` (§4'te koşuldu,
   boş döndü). Bu kartta "bekçi komutu düzeltmesi" olarak kayıtlıdır.
3. **Faz 7'nin kapanış raporu 2026-08-18'de yazılmadı**, G33 P-7'ye (2026-08-21) kaldı — bu
   raporun kendisi o borcun kapanışıdır (kaynak: `docs/plans/29-toplu-entegrasyon-push.md:8`
   Durum satırı — "Kapanış raporu G33 paketi P-7'de yazılıyor").

## 8 · Zincirin devamı (bilgi)

Aynı hafta içinde: PR #100 `feat/g29-hukuki-metinler` → `dev` (`eb11939`, 2026-08-19,
"Varsayılan hukuki metinler — DB'ye kalıcı + yeni okulda otomatik") → PR #101 `dev` → `main`
(`45738ae`, "Varsayılan hukuki metinler canlıya") → PR #102 `main` → `dev` geri-senkron
(`ac09617`). Tarihler `git log -1 --format='%ad' --date=short <sha>` ile doğrulandı: üçü de
`2026-08-19`.

## 9 · Dersler (kalıcı)

- Bir taraf **squash**, diğer taraf **orijinal commit'ler** ile ilerlediyse merge-base (iki
  dalın ortak atası) iki tarafın eklediği dosyaları görmez: git çakışma DEMEDEN aynı içeriği
  iki damgayla yan yana bırakır. Merge sonrası dosya-adı bekçisi koşmadan yeşil kabul edilmez.
- Aynı mekanizmayla **silinmiş dosyalar dirilir** (silme bir taraftaydı, merge-base'te dosya
  yoktu) — silme kararları merge sonrası ayrıca doğrulanır.
- **Hotfix damgası zinciri bloklar:** küçük damgalı bağımsız bir hotfix, sonrasında gelen
  büyük zinciri sıra-dışı bırakır; damgayı büyütmek de çözmez. Doğru çözüm: hotfix'i zincirin
  içindeki ikizle kapatmak.
- **CI zaman aşımı bir kapasite kararıdır:** süit ve migration sayısı büyüdükçe tavan yeniden
  ölçülür; `timeout-minutes` tavandır, tüketim değildir.
- Bekçi komutları **dar** yazılır (`grep -i yakinda` gibi geniş kalıplar ilgisiz dosyalara
  takılır ve kapıyı gürültüye boğar).

## 10 · Ek · Bu raporda anılan, bugün repoda bulunmayan yollar

- `supabase/migrations/20260804194630_classes_shift.sql`,
  `supabase/migrations/20260804220414_veli_portali_sema.sql`,
  `supabase/migrations/20260805060341_mesajlasma_sema.sql`,
  `supabase/migrations/20260805061642_mesajlasma_rpc.sql` — #97'nin çözüm reçetesinde
  (§4) yeni-adlı karşılıklarıyla birlikte silindi.
- `apps/web/src/routes/yakinda.tsx` ve `apps/web/tests/ui/yakinda.test.tsx` — G15'te silindi;
  #97 merge'inde diriltilme riski vardı, gerçekleşmedi (§4/§7 md.2).
- `fix/g09-medya-anon` dalı — Faz 5 kararıyla (hotfix G27 ikiziyle kapatıldığı için) standalone
  merge edilmedi, dal bugün silinmiş durumda (§6).

Bu liste KAPI B'nin denetim listesidir.

---

## Kapılar (koşuldu)

**KAPI 0 — dosyalar var**
```
$ ls -la docs/audit/29-toplu-entegrasyon-push.md docs/audit/32-mfa-istege-bagli.md
-rw-r--r-- 1 omrko 197609 13932 Aug 23 23:49 docs/audit/29-toplu-entegrasyon-push.md
-rw-r--r-- 1 omrko 197609 10297 Aug 23 23:50 docs/audit/32-mfa-istege-bagli.md
$ wc -l docs/audit/29-toplu-entegrasyon-push.md docs/audit/32-mfa-istege-bagli.md
  233 docs/audit/29-toplu-entegrasyon-push.md
  188 docs/audit/32-mfa-istege-bagli.md
  421 total
```
Her iki satır sayısı da hedef aralıkta (G29 ~200–280, G32 ~130–190). Not: bu KAPI 0 çıktısı
kendi kendine göndermelidir — bu raporun kendi son satır sayısı, bu blok yazıldıktan sonraki
küçük düzenlemelerle birkaç satır oynayabilir; kesin son değer için raporu yeniden `wc -l`
ile ölçmek yeterlidir.

**KAPI A — docs içi Markdown bağlantı geçerliliği**
```
$ for f in docs/audit/29-toplu-entegrasyon-push.md docs/audit/32-mfa-istege-bagli.md; do \
  grep -oE '`(docs/[A-Za-z0-9_./-]+|teknik-mimari\.md|CLAUDE\.md|README\.md)`' "$f" | tr -d '`' | sort -u | while read -r p; do \
  [ -e "$p" ] || echo "EKSIK-DOCS: $f -> $p"; done; done; echo "KAPI-A-BITTI"
KAPI-A-BITTI
```
Yalnız `KAPI-A-BITTI` satırı döndü — `EKSIK-DOCS:` satırı YOK.

**KAPI B — kod yolu geçerliliği**
```
$ for f in docs/audit/29-toplu-entegrasyon-push.md docs/audit/32-mfa-istege-bagli.md; do \
  grep -oE '`(apps|packages|supabase|\.github)/[A-Za-z0-9_./-]+\.(ts|tsx|sql|css|yml|toml|json)`' "$f" | tr -d '`' | sort -u | while read -r p; do \
  [ -e "$p" ] || echo "YOK: $f -> $p"; done; done; echo "KAPI-B-BITTI"
YOK: docs/audit/29-toplu-entegrasyon-push.md -> apps/web/src/routes/yakinda.tsx
YOK: docs/audit/29-toplu-entegrasyon-push.md -> apps/web/tests/ui/yakinda.test.tsx
YOK: docs/audit/29-toplu-entegrasyon-push.md -> supabase/migrations/20260804194630_classes_shift.sql
YOK: docs/audit/29-toplu-entegrasyon-push.md -> supabase/migrations/20260804220414_veli_portali_sema.sql
YOK: docs/audit/29-toplu-entegrasyon-push.md -> supabase/migrations/20260805060341_mesajlasma_sema.sql
YOK: docs/audit/29-toplu-entegrasyon-push.md -> supabase/migrations/20260805061642_mesajlasma_rpc.sql
YOK: docs/audit/32-mfa-istege-bagli.md -> apps/web/src/routes/auth/mfa-kurulum.tsx
YOK: docs/audit/32-mfa-istege-bagli.md -> apps/web/tests/routes/mfa-kurulum.test.tsx
KAPI-B-BITTI
```
Bu 8 satırlık küme, bu raporun §10 Ek listesi + `docs/audit/32-mfa-istege-bagli.md` §11 Ek
listesinin bileşimiyle **birebir aynı** — beklenen sonuç budur (Ek bölümleri bu kapının
denetim listesi olarak tasarlandı).

**KAPI C — anılan her SHA gerçek**
```
$ grep -ohE '`[0-9a-f]{7,40}`' docs/audit/29-toplu-entegrasyon-push.md docs/audit/32-mfa-istege-bagli.md \
  | tr -d '`' | sort -u | while read -r s; do \
  git cat-file -e "$s^{commit}" 2>/dev/null || echo "GECERSIZ-SHA: $s"; done; echo "KAPI-C-BITTI"
KAPI-C-BITTI
```
İlk koşuda CI çalıştırma numarası (Actions run id, SHA değil — §5'te anılır) backtick içinde
saf-ondalık yazıldığı için regex'e yanlışlıkla takılmıştı (GECERSIZ-SHA satırı düştü); §5'te
backtick'ten çıkarılıp düzyazıya alındı, bu koşu (yukarıdaki çıktı) temiz döndü.

**KAPI D — çalışma ağacı yalnız iki yeni dosya**
```
$ git status --short
?? docs/audit/29-toplu-entegrasyon-push.md
?? docs/audit/32-mfa-istege-bagli.md
```
Tam olarak iki `??` satırı, başka hiçbir satır yok.

**KAPI E — kod kapıları**
```
$ npm run typecheck
> @anaokulu/web@0.0.1 typecheck
> tsc --noEmit
(çıktı yok — 0 hata)

$ npm run lint
> @anaokulu/web@0.0.1 lint
> eslint . && eslint ../../packages/shared
(çıktı yok — 0 uyarı)
```

**KAPI F — pahalı kapılar bilerek koşulmadı**
`npm run test` (vitest), `npm run build`, `npm run check:bundle` bu pakette KOŞULMADI.
Gerekçe repo kaynaklıdır: `.github/workflows/saas-ci.yml:5` ve `:10` satırlarındaki
`paths-ignore: ['**.md']` — depo yalnız-Markdown değişikliklerinde bu kapıları zaten atlar;
bu paket tek satır kod değiştirmez (KAPI D bunu kanıtlar: iki `??` dışında hiçbir değişiklik
yok). Opus incelemesi gerekli görürse tam süiti kendisi koşar.
