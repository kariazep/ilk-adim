# 70 · Okul Veri Paketi + Personel Veri Paketi — Kapanış Raporu (G69)

**Tarih:** 2026-09-18 · **Dal:** `dev` (push: bkz. §4 bulut satırı) ·
**Spec:** `docs/superpowers/specs/2026-09-18-g69-veri-disa-aktarma-design.md` (Rev. 1: K2 MFA fail-open — kullanıcı; Rev. 2: `children` TCKN'si yok, girdi sertliği; §2b paket kataloğu; **Rev. 3 (2026-09-19): §5 devirlerinin kapanışı — §8**) ·
**Plan:** `docs/superpowers/plans/2026-09-18-g69-veri-disa-aktarma.md` (Dalga A, A-1, B, C, D, D-1, E; **F** 2026-09-19) ·
**Üst belge:** yol haritası Faz 8 madde 8.6 ← `teknik-mimari.md` §16, §7.2l (v1.1 sözü), §15.1 v1.1 "Excel dışa aktarma" ·
**Mimari:** teknik-mimari.md §7.2y (YENİ) / §7.2l / §11.1 #36 / §15.1 / §16 / §19 ·
**Yöntem:** `fable-opus-sonnet` × 7 koşu (A, A-1, C, D, D-1 kabul tur 0; B kabul **tur 2**). Toplam alt-ajan maliyeti ≈ 6,08 M token /
32 ajan / ≈ 232 dk (3,9 saat) (§3). Kullanıcı kararları: K1 (a) iki parça tek G · K2 (a) KVKK & Onaylar, yalnız kurucu; **MFA zorunlu olmasın**
(fail-open, G32 kalıbı) · K3 (c) seçmeli paketler + hassas kutular varsayılan kapalı · K4 (a) istemcide üretim · K5 (c) personel paketi iki giriş ·
görsel tur (a) hepsini kapat.

## §1 Özet

Kurucu, okulun kayıtlı tüm verisini seçtiği paketler hâlinde tek Excel dosyası olarak indirir (10 paket, 33 sayfa; TCKN ve sağlık ayrı onaylı hassas
kutular; sunucu tarafı denetim + oran sınırı; MFA kurmuş kurucudan aal2 istenir). Personel kendi veri paketini (Excel + JSON) profilinden, yönetici
personel kartından indirir.

| # | Kalem | Sonuç |
|---|---|---|
| A + A-1 | SQL | `log_organization_export` (kurucu, MFA fail-open, kapalı paket kümesi, `rate_limit_hit` 20/saat, `data.exported`), `export_organization_pii` (toplu TCKN — yalnız veli + şoför; `pii.viewed`), `log_staff_export` (kendi/yönetici yolu); girdi sertliği (null eleman, boolean cast → `gecersiz_girdi`); migration `20260918110000`; pgTAP 117 (63) |
| B | İstemci veri katmanı | `features/data-export/{tipler, api, messages, paketler, uret}` — `okuTablo` 1000'lik dilim + `abortSignal` + düzleştirme + deterministik sıralama; 10 paket kataloğu + **gerçek şema bekçisi** (migrations ayrıştırma); Kapak + çok sayfalı üretici; personel `.xlsx` + `.json`; `lib/excel.ts` `bosWorkbook` + `sayfaEkle` |
| C | Ekranlar | `useOkulPaketi` (fail-closed sıra, MFA istemci kuralı, hassas onay kilidi, ilerleme + iptal, `beforeunload`) + KVKK & Onaylar bölümü (yalnız kurucu) · `usePersonelPaketi` + profil kartı + personel listesi eylemi · showcase |
| D | e2e | `veri-disa-aktarma.spec.ts` (okul paketi: hassas TCKN onay kilidi → indirme → ExcelJS Kapak/≥ 11 sayfa/TCKN sütunu → 2 denetim satırı; personel paketi yönetici yolu; profil kartı gizli) + `kurulum.ts` +2 |
| D-1 | Görsel tur | F-1 personel paketine Kapak · F-2 Kapak tarihi `dd.MM.yyyy HH:mm` · F-3 soft-silinmiş satırlar süzülür (`silinmisSutunu` + `.is(deleted_at, null)`, şema bekçisinden türetilen 10 tablo) · F-4 dosya adı slug (`dosyaAdiSlugla`) · F-5 TCKN sütun başlığı 'TCKN' · F-6 bölüm `KatlanirBolum` · F-7 showcase üç durum · C düşükleri (`abortHatasiMi` daraltıldı, `aktif=false` → hazır, `hassasOnay`/`beforeunload` testleri); Opus tur 0 RET YÜKSEK: e2e TCKN başlık beklentisi bayat (F-5 ile çelişti) → tur 1; DÜŞÜK ×2 → §5 #9-10 |

## §2 Commit tablosu (`dev`)

| Commit | Tip | İçerik |
|---|---|---|
| `d8a06391` · `278966e3` · `117b41cb` | docs | Spec + Rev. 1 (MFA fail-open) + plan |
| `5a628e59` | feat | Dalga A: 3 RPC + pgTAP 117 (50) |
| `e3e8c5c7` · `390c90a7` | docs | Spec Rev. 2 (çocuk TCKN'si yok) + §2b paket kataloğu |
| `907901eb` · `a2ffeb12` | fix · docs | Dalga A-1: girdi sertliği, PII `{guardians, drivers}`; pgTAP 63 |
| `92010de9` · `30a98ad1` | feat · docs | Dalga B: istemci veri katmanı + katalog + üretici |
| `dca80605` · `a916fa73` | feat · docs | Dalga C: hook'lar + bölüm + kart + eylem + showcase |
| `5f025e13` · `89482eaf` | test · docs | Dalga D: e2e + helpers |
| `a3b1d344` | fix | Dalga D-1: F-1..F-7 + C düşükleri |
| (bu commit) | docs | Rapor 70, teknik-mimari §7.2y/§7.2l/#36/§15.1/§16/§19, CLAUDE.md damga, yol haritası, plan E notu |

## §3 Workflow koşu istatistikleri

| Koşu | Run ID | Ajan | Token | Süre | Sonuç | Bulgular |
|---|---|---|---|---|---|---|
| G69-A | `wf_0fc86535-455` | 4 | ≈ 0,67 M | 27,1 dk | kabul, tur 0 | orta ×3: paket `null` elemanı kapıyı açıyor, `hassas` boolean 22P02, **`children.national_id` yok** (ürün boşluğu → spec Rev. 2) |
| G69-A1 | `wf_3875a56d-c53` | 4 | ≈ 0,52 M | 21,5 dk | kabul, tur 0 | düşük ×3 |
| G69-B | `wf_fbb77216-99c` | 10 | ≈ 2,23 M | 97,5 dk | kabul, **tur 2** | tur 0 kritik ×4 (var olmayan sütun/FK, kaldırılmış sütun, geri alınmış kolon-grant, PGRST201 belirsizlik) → gerçek şema bekçisi; tur 1 kritik: ikincil `order('id')` regresyonu |
| G69-C | `wf_67725387-0dc` | 4 | ≈ 0,95 M | 31,2 dk | kabul, tur 0 | orta: showcase'te bölüm yok; düşük ×6 |
| G69-D | `wf_deed0341-301` | 3 | ≈ 0,54 M | 18,6 dk | kabul, tur 0 | düşük ×2 |
| G69-D1 | `wf_2c345407-64c` | 7 | ≈ 1,17 M | 36,0 dk | kabul, **tur 1** | (bkz. §1 D-1) |

Toplam: 32 ajan, ≈ 6,08 M token, ≈ 232 dk (3,9 saat). Ret: B tur 0 ve tur 1.

## §4 Kapanış kapısı (Fable, 2026-09-18)

| Kapı | Sonuç |
|---|---|
| `npx tsc --noEmit` · `npm run lint` | temiz (her dalga) |
| Tam vitest | **364 dosya / 6677 test** yeşil |
| pgTAP (`db reset` + `test db`) | **122 / 5872 PASS** (117 `plan(63)`) |
| `npm run build` · `check:bundle` | temiz; ilk yükleme 248,07 / 260 KB (exceljs dinamik; kvkk chunk ≈ 41 kB / gzip 9,7) |
| e2e | `veri-disa-aktarma` (4,5 s) · `veliler` · `ogrenci-ice-aktar` · `sube-dagitimi` · `yil-devri` — 5 / 5 yeşil (23,1 s) |
| Görsel tur | 1280/375 × açık/koyu, `.playwright-mcp/g69/01-09`: bölüm, hassas onay kilidi, gerçek indirme (33 sayfa, ilerleme 0,95 s, toast MutationObserver ile), personel eylemi + onay, profil kartı gizli; konsol temiz |
| Bulut | push `9b19f3a0..5489c745` (10 commit) → CI `35385532801` **yeşil** (19:22 → 19:45, 23 dk) → otomatik e2e `35387716712` aynı dakika (K8) **14 passed (2.7m)** (`veri-disa-aktarma` dahil) |

## §5 Kapsam dışı devirler — **TAMAMI KAPANDI 2026-09-19 (Dalga F, §8)**

1. ~~Ön kayıt TCKN'si (`prereg_submissions.child_national_id`) pakete girmiyor~~ → **KAPANDI (düzeltme, kullanıcı kararı):** `export_organization_pii`
   `prereg[{id, child_national_id}]` (`deleted_at is null`), Ön Kayıtlar sayfasına TCKN sütunu, pgTAP + e2e kanıtı — `6deaf8fd` / `4ab03e94`.
2. ~~`okuSaglikRoster` `signal` almıyor~~ → **KAPANDI (düzeltme):** `fetchHealthProfiles(orgId, locationId?, signal?)` → `.abortSignal`; hook geçirir — `6deaf8fd`.
3. ~~`log_staff_export` `bulunamadi` kapısı yetki kapısından önce~~ → **KAPANDI (düzeltme, kullanıcı kararı):** `current_role(org) is null → yetkisiz`
   üyelik ön kapısı; org dışı çağıran için varlık oracle'ı kapandı, üye `bulunamadi` almaya devam eder — `6deaf8fd`. Not: askıya alınmış üye/okulda `kendi`
   yolu da kapanır (diğer export kapılarıyla tutarlı; Opus F-1 düşük kaydı).
4. Arşivli (`active=false`) personel profilinde 'Verilerim' kartını görür → **KAPANDI (karar kaydı):** KVKK m.11 erişim hakkı, bilinçli — spec Rev. 3.
5. ~~`FEE_DURUM_ETIKETLERI`/gün-vardiya etiket kopyaları; api testinde elle senkron select kopyası~~ → **KAPANDI (düzeltme):** `FEE_STATUS_LABEL` tek
   tanım `@shared/fees` (badge dahil 7 ithalatçı), gün/vardiya `staff-members/messages.ts`ten, test select dizesini `paketler.ts`ten okur — `6deaf8fd`.
6. ~~İlerleme çubuğu/iptal e2e'de assert edilmiyor; veli adı konuma bağlı~~ → **KAPANDI (düzeltme):** `children` isteğine 3 s gecikme → progressbar →
   İptal → indirme yok/toast yok/`data.exported` 1 → 2; veli adı başlık indeksiyle — `4ab03e94`.
7. ~~pgTAP iki `lives_ok` boşluğu~~ → **KAPANDI (düzeltme):** `hassas` anahtarsız çağrı `lives_ok` + diff `{tckn:false, saglik:false}`; üye olmayan +
   `[null]` paket → `yetkisiz`; `plan(72)` — `6deaf8fd`.
8. ~~Veli JSON paketi Excel'e çevrilmedi~~ → **KAPANDI (düzeltme, kullanıcı kararı):** `veriPaketiExcelIndir` (Kapak + 10 liste + 4 Alan/Değer sayfası),
   KVKK kartında "JSON olarak indir" + "Excel olarak indir" — `ef4790fa` / `7db00d54`. Sunucu tarafı üretim/Storage → **karar kaydı:** K4 korunur (spec Rev. 3 §5).

**Dalga F'den kalan kapsam dışı bulgular (kod yorumu/test başlığı, işlevsel etki yok):** `apps/web/src/features/privacy/messages.ts:103,112` eski
"Verilerimi İndir" adını anan iki yorum · `apps/web/tests/routes/parent-portal.test.tsx:2655` it() başlığı eski etiketi anıyor (buton sorgusu
`metin.indirmeButonu` ile dinamik, test yeşil) · `supabase/migrations/20260919100000_g69_f_kapanis.sql` `grant  execute` çift boşluk (taban dosyanın biçimi).

## §6 Dersler

- **Select dizeleri gerçek şemaya karşı bekçiyle ölçülmeli:** B tur 0'da dört kritik (var olmayan sütun, kaldırılmış sütun, geri alınmış kolon-grant,
  PGRST201 gömme belirsizliği) yalnız Opus'un canlı yığına karşı koşmasıyla çıktı → `data-export-paketler.test.ts` migrations'ı ayrıştıran şema bekçisi.
- **Gömme belirsizliğinde `!kisit_adi`:** aynı tablo çifti arasında iki FK varsa PostgREST `alias:tablo!fk_adi(...)` ister.
- **Şema varsayımı spec'e girmeden grep'lenmeli:** `children.national_id` yoktu; Opus canlı `information_schema` taramasıyla yakaladı.
- **NULL tuzağının ters yönü:** `x <> all(array)` NULL elemanda NULL döner, `exists` false olur, kapı açılır — jsonb girdilerde tip doğrulaması önce.
- **Fix turu regresyonu:** ikincil `order('id')` `id` sütunu olmayan tabloda kırıldı; düzeltme turlarında da bekçi/gerçek koşu şart.
- **MFA isteğe bağlı kalıbı:** yeni aal2 kapıları `mfa_dogrulanmis_faktor_var()` ile fail-open olmalı (kullanıcı kararı; G32 tutarlılığı).

## §7 Belge etkileri

teknik-mimari §7.2y (YENİ) · §7.2l (v1.1 sözü kapandı) · §11.1 #36 · §15.1 (Excel dışa aktarma ✅; `export:{org_id}` kovası) · §16 · §19 satırı ·
CLAUDE.md damga `20260918110000` · yol haritası 8.6 KAPANDI · plan E notu · hafıza `g69-veri-disa-aktarma` + `kalan-isler-yol-haritasi`.

## §8 Dalga F — §5 kapanışı (2026-09-19)

**Kullanıcı kararları (2026-09-19):** #1 ön kayıt TCKN'si pakete GİRER · #3 üyelik ön kapısı · #8 veli paketine Excel eşi; #4 ve sunucu tarafı
üretim karar kaydıyla. Spec Rev. 3 + plan Dalga F (`c9639743`). Yöntem: `fable-opus-sonnet` × 3 koşu (hepsi kabul **tur 0**); toplam 11 ajan,
≈ 2,03 M token, ≈ 72 dk.

| Koşu | Run ID | Ajan | Token | Süre | Sonuç | Bulgular |
|---|---|---|---|---|---|---|
| G69-F1 | `wf_4375761b-59e` | 4 | ≈ 0,85 M | 31,6 dk | kabul, tur 0 | düşük ×3: `grant  execute` çift boşluk (literal grep); üyelik kapısı askıya alınmış okulda `kendi` yolunu da kapatır (tutarlı, ürün kaydı — `staff_members.user_id` yazan her yol `organization_members` ister, Opus doğruladı); parent-portal/messages.ts bayat badge yorumu (F-2'de kapandı) |
| G69-F2 | `wf_21d10028-f33` | 4 | ≈ 0,81 M | 28,1 dk | kabul, tur 0 | **ORTA:** Kapak "Satır sayısı" Alan/Değer sayfalarında sabit 1 (→ F-3); düşük: `getCell(1)` grep ölçütü Kapak arama döngüsünü de sayıyor (formülasyon). Opus e2e'yi kendisi 3 kez koştu: 8,3 / 8,1 / 8,1 s |
| G69-F3 | `wf_922d7c9d-c72` | 3 | ≈ 0,36 M | 12,2 dk | kabul, tur 0 | düşük ×2 (kapsam dışı): `privacy/messages.ts:103,112` eski buton adını anan yorumlar; `parent-portal.test.tsx:2655` it() başlığı — §5 sonundaki liste |

**Fable kapısı (Dalga F sonu, F-3 sonrası):** `tsc` · lint temiz · tam vitest **364 dosya / 6695 test** · pgTAP **122 / 5881 PASS** (117 `plan(72)`,
F-1 ve F-2 sonrası iki kez) · build + `check:bundle` 248,06 / 260 KB · e2e `veri-disa-aktarma` + `veli-portal` + `veliler` 3 / 3 (19,5 s; F-2 build'i)
· görsel tur (`.playwright-mcp/g69-f/`, geçici Playwright betiğiyle veli daveti → portal): KVKK kartı iki düğme 1280/375 × açık/koyu, 375'te yatay
taşma yok, gerçek Excel indirme `veri-paketi_2026-09-19.xlsx` 15 sayfa + JSON indirme çalışıyor.
**Görsel tur bulguları → F-3:** Kapak satır sayısı Alan/Değer sayfalarında 1 (Opus ORTA ile aynı) · Veli Bilgilerim "Oluşturulma Tarihi" ham ISO ·
boş "Adres" hücresi boş ("—" bekleniyordu) · JSON düğmesinin biçimi belirsizdi ("Verilerimi İndir" → "JSON olarak indir", Fable kararı).

**Commit'ler:** `c9639743` docs (spec Rev. 3 + plan Dalga F) · `6deaf8fd` feat F-1 (migration `20260919100000`, pgTAP 72, istemci, etiketler, signal) ·
`4ab03e94` test F-2 e2e · `ef4790fa` feat F-2 veli paketi Excel · `7db00d54` fix F-3 · (bu commit) docs. Push YOK (toplu push politikası).

**Belge etkileri:** teknik-mimari §7.2y (migration, RPC dönüşü `prereg`, kapı sırası, `okuSaglikRoster` signal, Ön Kayıtlar TCKN, pgTAP 72, devirler
satırı KAPANDI) + §7.2l (veli paketi Excel eşi) · spec Rev. 3 · plan Dalga F notu · CLAUDE.md damga `20260919100000` · hafıza `g69-veri-disa-aktarma`.

**Ortam notu:** oturum başında Docker Desktop kapalıydı (kullanıcı profili kurulumu `%LOCALAPPDATA%\Programs\DockerDesktop`); Supabase yığını
restart politikasıyla kalktı, `edge_runtime` durmuş olduğundan e2e öncesi `supabase stop` + `start`. İlk F-1 ve F-2 koşuları durdurulup yeniden
başlatıldı (F-1: kapsamda eksik test dosyası `children-detail.test.tsx`; F-2: Workflow `apps/web` kökünden başladı — hafıza dersi 3. kez).

**Dersler (Dalga F):** Kapak/manifesto sayıları elle sabit yazılmaz, üretilen satır dizisinin uzunluğundan türetilir (tek üretim, iki tüketim) ·
Alan/Değer türü "anahtar → değer" sayfalarında ISO dizeler biçimlenmeli, boş değer "—" · görsel tur için veli oturumu gerektiren ekranlarda
geçici Playwright betiği (`e2e/_gorsel-tur-*.spec.ts`, commit edilmez) MCP tıklamalarından daha güvenilir · üyelik ön kapısı eklenirken
`current_role`'ün askıya alınmış üye/okul için de null döndüğü not edilmeli.
