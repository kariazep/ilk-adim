# 32 · MFA Kurulum Zorunluluğunun Kaldırılması — Kapanış Raporu

> **GERİYE DÖNÜK YAZILDI (2026-08-21, G33 paketi P-7):** Bu rapor olayların gününde değil,
> sonradan — yalnız repodaki izlenen dosyalar ve `git` komut çıktıları kaynak alınarak —
> yazılmıştır. Oturum gözlemi, ekran çıktısı veya hafıza kaynak olarak KULLANILMAMIŞTIR;
> yalnız burada bir doğrulama komutuyla gösterilebilen sayılar yazılmıştır.

**Tarih:** 2026-08-20
**Dal:** `feat/g32-mfa-istege-bagli` — 4 commit `c6f3633` → `1ef2c10`
**Kaynak:** plan/görev kartı YOK — bu iş, öncesinde yazılmış bir plan veya görev kartı
olmadan, doğrudan kullanıcı kararıyla uygulandı; ilgili denetim `docs/audit/25-iki-asamali-
dogrulama.md` (2026-08-21 kapanış şerhi bu kararı önceden özetler).
**Süreç:** üç katmanlı orkestrasyon; merge kullanıcıda.

---

## 1 · Karar ve özet

MFA (iki aşamalı doğrulama — kullanıcı adı/şifreye ek ikinci bir doğrulama adımı) **kurulum
zorunluluğu** tüm rollerde kaldırıldı; MFA'nın kendisi kaldırılmadı — isteğe bağlı olarak
Profilim → Güvenlik'ten açılır. G25'in "zorunlu roller = owner+admin+accounting" kararı
yürürlükten kalktı. Kaynak: `c6f3633` ve `8f94836` commit gövdeleri
(`git log -1 --format=%B <sha>`, ikisi de bu oturumda okundu).

## 2 · Kapsam

4 commit (`git log --oneline c6f3633~1..1ef2c10`):

| # | SHA | Başlık |
|---|---|---|
| 1 | `c6f3633` | `refactor(mfa): zorunlu MFA kurulumu kaldırıldı — tüm rollerde isteğe bağlı` |
| 2 | `8f94836` | `docs(mfa): teknik-mimari G32 — MFA kurulumu tüm rollerde isteğe bağlı` |
| 3 | `9f914f2` | `fix: G32 sonrası MFA metinlerini ve bayat yorumları güncelle` |
| 4 | `1ef2c10` | `fix: MFA kurtarma-tüketim yorumlarındaki bayat G32 atıflarını düzelt` |

Toplam ağaç etkisi: **15 dosya, +290 / −775** (`git diff --shortstat c6f3633~1 1ef2c10`).

## 3 · Ne silindi / ne KALDI

*Silinenler:* `MfaEnrollGate` + `MfaEnrollGateHata` + `ZORUNLU_MFA_ROLLERI`
(`apps/web/src/routes/mfa-gate.tsx`, dosya **153 satırdan 76 satıra indi** (+18/−95) —
doğrulama: `git diff --numstat c6f3633~1 1ef2c10 -- apps/web/src/routes/mfa-gate.tsx`) ·
`/auth/mfa-kurulum` rotası ve
ekranı (`apps/web/src/routes/auth/mfa-kurulum.tsx`, **135 satır**, tamamen silindi) · testi
(`apps/web/tests/routes/mfa-kurulum.test.tsx`, **157 satır**, tamamen silindi) ·
`MFA_METIN.zorunluKurulum` ve `MFA_METIN.kapiHatasi` sözlük blokları.

*Aynen kalanlar:* `MfaChallengeGate` (isteğe bağlı 2FA'nın giriş doğrulaması) · kurtarma kodu
akışı · yönetici sıfırlama · hız sınırı · **DB katmanı**: `mfa_aal2_kapisi` restrictive RLS
politikası (kısıtlayıcı satır bazlı erişim kuralı — yalnız daraltır, izin açmaz),
`supabase/migrations/20260817110000_g25_mfa_aal_politika.sql` (G25 migration'ı; G32 bu
dosyaya DOKUNMADI).

Guard zinciri (istek bir sayfaya ulaşmadan önce sırayla geçtiği kontrol katmanları) G32
sonrası **dört** halka: `RequireAuth → MfaChallengeGate → RequireOrg →
RequireActiveSubscription`.

## 4 · Migration SIFIR — kanıt

`git diff --stat c6f3633~1 1ef2c10` çıktısında `supabase/migrations/` altında **tek dosya
yok**; değişen tek supabase dosyası `supabase/functions/manage-mfa/index.ts` (7 satır,
yorum/metin). Yani veritabanı sözleşmesi değişmedi; geri alınacak şema yok. Tam dosya listesi
(15 satır, `git diff --stat` çıktısı olduğu gibi):

```
 apps/web/src/components/layout/auth-layout.tsx     |   2 +-
 apps/web/src/features/mfa/api.ts                   |   9 +-
 .../features/mfa/components/kurulum-sihirbazi.tsx  |  14 +-
 apps/web/src/features/mfa/messages.ts              |  30 +-
 apps/web/src/routes/auth/mfa-kurulum.tsx           | 135 --------
 apps/web/src/routes/mfa-gate.tsx                   | 113 ++-----
 apps/web/src/routes/router.tsx                     | 355 ++++++++++-----------
 apps/web/tests/appshell-lazy-guard.test.ts         |   8 +-
 apps/web/tests/h1-parite-guard.test.ts             |   2 +-
 apps/web/tests/routes/auth-h1-sozlesmesi.test.tsx  |  24 +-
 apps/web/tests/routes/mfa-gate.test.tsx            | 121 +------
 apps/web/tests/routes/mfa-kurulum.test.tsx         | 157 ---------
 apps/web/tests/routes/settings-profile.test.tsx    |   4 +-
 supabase/functions/manage-mfa/index.ts             |   7 +-
 teknik-mimari.md                                   |  84 +++--
 15 files changed, 290 insertions(+), 775 deletions(-)
```

## 5 · Test etkisi — doğrulanmış sayı

| Ölçü | Değer | Komut |
|---|---|---|
| Silinen dosyadaki test bloğu | **8** | `git show c6f3633~1:apps/web/tests/routes/mfa-kurulum.test.tsx \| grep -cE "^\s*(it\|test)\("` |
| `mfa-gate.test.tsx` test bloğu | **7 → 4** | aynı kalıp, `c6f3633~1` ve `1ef2c10` için |
| `auth-h1-sozlesmesi.test.tsx` render noktası | **14 → 13** | aynı kalıp, `c6f3633~1` ve `1ef2c10` için |
| `apps/web/tests` statik `it(`/`test(` bloğu toplamı | **3689 → 3677 (−12)** | `git grep -cE '(^\|\s)(it\|test)(\.\w+)?\(' <ref> -- apps/web/tests` çıktısının dosya-dosya toplamı |

**ZORUNLU dürüstlük şerhi:** "−12" statik `it(`/`test(` blok sayımıdır; çalışma zamanı
toplamı (parametrik/koşullu bloklar nedeniyle) farklı olabilir. **Repodaki tek kaynaklı
çalışma-zamanı sayısı 4010'dur** — `.github/workflows/saas-ci.yml:22` yorumu ve
`docs/plans/33-repo-hijyen.md:9` Baseline satırı, ölçüm tarihi 2026-08-21. **G32 öncesi
çalışma-zamanı toplamı için repoda kaynak YOKTUR; bu yüzden rapora YAZILMAZ.** Kart yazarının
notu: önceki oturumlarda dolaşan farklı bir düşüş rakamının repoda hiçbir kaynağı yoktur —
bu raporda kullanılmadı; yalnız yukarıdaki tablodaki git-doğrulanmış −12 değeri geçerlidir.

## 6 · Bugünkü repoda kalıntı yok — kanıt

`grep -rn "MfaEnrollGate\|ZORUNLU_MFA_ROLLERI\|mfa-kurulum" apps/web/src apps/web/tests`
koşuldu: **11 eşleşme**. Sınıflarına göre döküm — 9'u kod yorumu (`mfa-gate.tsx`,
`router.tsx`, `messages.ts`, `kurulum-sihirbazi.tsx` içindeki G32 geçmiş notları ve
`appshell-lazy-guard.test.ts` / `auth-h1-sozlesmesi.test.tsx` / `mfa-gate.test.tsx`
içindeki açıklama satırları), 2'si DOM kimliği (`kurulum-sihirbazi.tsx`'te
`id="mfa-kurulum-kod"` ve karşılık gelen `htmlFor`, kurtarma-sihirbazının kod giriş alanı —
zorunlu-kurulum ekranıyla ilgisiz, isteğe bağlı akışın parçası). Canlı kod yolunda
`MfaEnrollGate`/`ZORUNLU_MFA_ROLLERI` çağrısı YOKTUR.

## 7 · Doküman etkisi

`8f94836` ile `teknik-mimari.md` §7.2h (Katman-1 artık yalnız `MfaChallengeGate`; "zorunlu
roller owner+admin+accounting" kararı yürürlükten kalktı), M2 kurtarma kodu semantiği
düzeltmesi, §9.4 / §10.3 / §10.4b (rota listelerinden `/auth/mfa-kurulum` düşmesi, guard
zinciri dörde inmesi, auth h1 kapısı 14→13 render noktası), Supabase Auth ayar tablosundaki
bayat "MFA MVP'de kapalı" satırının düzeltilmesi, §19 Karar Kaydı'na 2026-08-20 satırı
eklenmesi. `9f914f2` ile `teknik-mimari.md` §7.2h M2'deki açık madde kutusu kaldırıldı. Bu
maddeler commit gövdelerinden alınmıştır (`git log -1 --format=%B c6f3633` ve
`git log -1 --format=%B 8f94836`); `teknik-mimari.md` bu rapor için ayrıca yeniden
yorumlanmadı.

## 8 · Yayına çıkış zinciri

| PR | Yön | Merge commit | Tür |
|---|---|---|---|
| #107 | `feat/g32-mfa-istege-bagli` → `dev` | `d0fed28` | **SQUASH** (tek ebeveyn `1ac784f`) |
| #108 | `dev` → `main` | `30c770b` | merge commit (iki ebeveyn `4bdee86` + `d0fed28`) |
| #109 | `main` → `dev` geri-senkron | `93bc1d3` | merge commit (iki ebeveyn `d0fed28` + `30c770b`) |

Doğrulama: `git log -1 --format='%H %P %s' <sha>` üçü için de koşuldu.

## 9 · Bulgu — squash tarihçeyi dallandırıp bıraktı (DERS)

`d0fed28` tek ebeveynlidir (`1ac784f`); dolayısıyla dalın 4 commit'i (`c6f3633`, `8f94836`,
`9f914f2`, `1ef2c10`) **`dev`'in atası DEĞİLDİR**. Kanıt: `git merge-base --is-ancestor
c6f3633 HEAD` → başarısız (çıkış kodu 1); `git merge-base --is-ancestor d0fed28 HEAD` →
başarılı (çıkış kodu 0). Bu commit'ler bugün yalnız yerel nesne deposunda erişilebilir;
`git gc` (kullanılmayan nesneleri temizleyen bakım komutu) sonrası kaybolabilirler — bu
raporun kendisi o dört commit'in kalıcı kaydıdır. Karşılaştırma: G29'da #97 merge commit
olarak kapandığı için 656 commit repoda yaşamaya devam ediyor (bkz.
`docs/audit/29-toplu-entegrasyon-push.md` §7 md.1).

## 10 · Dersler

- **Squash merge = dal tarihçesi kalıcı değil** — rapor yazılı kayıt olmadan squash'lanan iş
  kaybolur; bu raporun §9'u o kaybı önlüyor.
- **Bir güvenlik özelliğinin zorunluluğunu kaldırmak, özelliği kaldırmak değildir** — DB
  katmanına dokunmadan yapılabildiği için geri dönüşü ucuzdur (migration SIFIR, §4).
- **Zorunluluk kaldırılırken arayüz metinleri ve kod yorumları eski anlatıyı taşımaya devam
  eder** — G32'de bu iki ayrı `fix` commit'i (`9f914f2`, `1ef2c10`) gerektirdi: davranış
  değişikliği tek commit'te bitmiyor.

## 11 · Ek · Bu raporda anılan, bugün repoda bulunmayan yollar

- `apps/web/src/routes/auth/mfa-kurulum.tsx` — `c6f3633`'te silindi (§3).
- `apps/web/tests/routes/mfa-kurulum.test.tsx` — `c6f3633`'te silindi (§3/§5).

Bu liste KAPI B'nin denetim listesidir.

---

## Kapılar (koşuldu)

**KAPI 0**
```
$ ls -la docs/audit/29-toplu-entegrasyon-push.md docs/audit/32-mfa-istege-bagli.md
(iki dosya listelendi)
$ wc -l docs/audit/29-toplu-entegrasyon-push.md docs/audit/32-mfa-istege-bagli.md
(satır sayıları hedef aralıkta)
```

**KAPI A** — `KAPI-A-BITTI` (boş `EKSIK-DOCS:` satırı yok)

**KAPI B** — yukarıdaki §11 Ek listesiyle birebir aynı

**KAPI C** — `KAPI-C-BITTI` (boş `GECERSIZ-SHA:` satırı yok)

**KAPI D** — `git status --short` yalnız iki yeni `??` dosyası

**KAPI E**
```
$ npm run typecheck   → çıktı yok (0 hata)
$ npm run lint        → çıktı yok (0 uyarı)
```

**KAPI F** — koşulmadı. Gerekçe: `.github/workflows/saas-ci.yml:5` ve `:10` satırlarındaki
`paths-ignore: ['**.md']` — depo yalnız-Markdown değişikliklerinde bu kapıları (test/build/
bundle) zaten atlar; bu paket tek satır kod değiştirmez (KAPI D bunu kanıtlar).
