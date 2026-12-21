# 71 · Platform Paneli Sertleştirme + Operatör CRUD — Kapanış Raporu (G70)

**Tarih:** 2026-09-19 · **Dal:** `dev` (yerel; push toplu-push politikasına tabi) ·
**Spec:** `docs/superpowers/specs/2026-09-19-g70-platform-sertlestirme-crud-design.md` (Rev. 1: soğuma bitişi ayrı RPC `admin_get_support_cooldown`; **Rev. 2:**
K1 yalnız kasıtlı kapanış, K6 kurucu daveti yok — Dalga A yükseltmesi sonrası kullanıcı kararları) ·
**Plan:** `docs/superpowers/plans/2026-09-19-g70-platform-sertlestirme-crud.md` (Dalga A, B1, B2, C, D-1, D-2, D) ·
**Üst belge:** `docs/audit/61-platform-paneli-ap5.md` §5 "12 ürün kalemi" → `docs/audit/62-operator-araclari.md` §5 "kalan 8 kalem" ·
**Mimari:** teknik-mimari.md §7.2z (YENİ) / §4.3 (paket L KAPANDI) / §7.2q eki / §7.2c / §19 ·
**Yöntem:** `fable-opus-sonnet` × 8 koşu + 1 yarım (A yükseltildi → A-D1 tur 0; B1 tur 0; B2 iki boşa deneme → tur 1; C, D-1, D-2 tur 0).
Toplam alt-ajan maliyeti ≈ 7,3 M token / 47 ajan / ≈ 260 dk (4,3 saat) (§3). Kullanıcı kararları: paket seçimi **Paket 1 + Paket 2 birlikte**
(Paket 3 ertelendi) · K1 soğuma 30 dk okul bazında → **Rev. 2 yalnız kasıtlı kapanış** · K2 son 90 gün + yetkili e-postası · K4 aktör filtresi
+ güne göre gruplama · K6 "ikisi birden" → **Rev. 2 davet yok, K-G34-3 korunur** · K7 dört toplu eylem · D-1 ve D-2 onayları.

## §1 Özet

Platform yetkilisi paket ekleyip yayından kaldırabilir, kayıtlı bir kurucuya panelden okul açabilir, üç listede toplu işlem yapabilir; destek
oturumu kasıtlı kapanıştan sonra 30 dakika soğuma taşır; denetim listesi yetkiliye göre süzülür ve güne göre gruplanır. Okul kurucusu geçmiş destek
oturumlarını (yetkili e-postasıyla) görür. Askıya alınan okulun veli/öğretmen org-agnostik yolları tek noktadan kapanır (paket L).

| # | Kalem | Sonuç |
|---|---|---|
| A | SQL | Tek migration `20260920100000`: 3 org-agnostik yardımcıya `status='active'` (K3) · `admin_start_support_session` soğuma + `admin_get_support_cooldown` (K1) · `list_my_support_sessions(p_organization_id)` (K2) · `admin_list_audit` `aktor` + `admin_list_audit_actors` (K4) · `plans_admin_select` + `admin_create_plan` + `admin_set_plan_active` (K5) · `admin_create_organization` (K6, davet yok) · 4 toplu RPC (K7) · `admin_audit_actions` 24 → 28; pgTAP 118 (103) + 90/91/94 sözleşmeleri + katalog 4 yer |
| B1 | Paket 1 istemci | E1 okul detayında soğuma düğmesi + caption · E2 okul tarafı "Geçmiş destek oturumları" kartı (label map, 4 durum) · E3 "Yetkili" filtresi (`?aktor=` iki kipte) + gün grupları (`gun-gruplama.ts`) |
| B2 | Paket 2 istemci | E4 "Yeni paket" + Yayında/Yayında değil + Yayından kaldır/Yayınla (trial'da gizli) · E5 "Okul aç" diyaloğu (`OkulAcDugmesi`) · E6 üç listede seçim kolonu + `SecimCubugu` + dört toplu diyalog + showcase |
| C | e2e + ön düzeltme | `destek-gecmis-aski.spec.ts` (K2 kart; K3 askıda veli → `/organization-suspended`, `current_guardian_child_ids` 0 → 1) + `kurulum.ts` +2 yardımcı · B1/B2'nin 4 Opus notu (yazma izni "Karar verilmedi", ARIA grup, "listede yok" seçeneği, `topluHataCoz` UUID) |
| D-1 | Görsel tur | V-1 caption metni ek almayan kalıp ("… için en erken saat: HH:mm") · V-2 rozet `whitespace-nowrap` · V-4 caption `absolute` (düğme hizası) |
| D-2 | Kapanış kapısı | Katalog bekçisi CASE → `v_action` literal · `not in (select` → `not exists` (bekçi istisnasız) · toplu toast testi UUID fikstür |

## §2 Commit tablosu (`dev`, yerel)

| Commit | Tip | İçerik |
|---|---|---|
| `c26df1eb` · `5aeebe9b` | docs | Spec + plan (Rev. 1) |
| `9ac5fc10` | docs | Spec Rev. 2 + plan revizyonu (K1 kasıtlı kapanış, K6 davet yok, eski test sözleşmeleri Sonnet-B'ye) |
| `3eb91bfe` | feat | Dalga A: migration + pgTAP 118 + 90/91/94 + katalog 4 yer |
| `9d09978c` | feat | Dalga B1: E1 + E2 + E3 |
| `f6653639` | feat | Dalga B2: E4 + E5 + E6 + showcase |
| `393596b1` | test | Dalga C: e2e + kurulum.ts; B1/B2 notları |
| `41ee32ed` | fix | D-1: V-1, V-2, V-4 |
| `63b103d2` | fix | D-2: katalog bekçisi, `not in` bekçisi, UUID fikstür |
| (bu commit) | docs | Rapor 71, teknik-mimari §7.2z/§4.3/§7.2q/§19, CLAUDE.md damga `20260920100000`, yol haritası, plan notları |

## §3 Workflow koşu istatistikleri

| Koşu | Run ID | Ajan | Token | Süre | Sonuç | Bulgular |
|---|---|---|---|---|---|---|
| G70-A | `wf_8c1bce5d-193` | 10 | ≈ 1,87 M | 86,5 dk | **yükseltildi** (3 ret) | kritik: K6 owner daveti `invitations_role_check` (K-G34-3) ile çelişir; yüksek: K1 "expired" kapsamı G60 D2 a′ / `109_g60` ile çatışır; yüksek: 90/91/94 + `platform-audit-actions` sahipsiz — üçü de Fable planlama hatası |
| G70-A-D1 | `wf_ff63943d-bc6` | 4 | ≈ 0,82 M | 33,8 dk | kabul, tur 0 | düşük ×2 (yorum satırı grep'i, `audit_log` tekil ad) |
| G70-B1 | `wf_e156cf12-309` | 4 | ≈ 0,76 M | 31,7 dk | kabul, tur 0 | orta: yazma izni "istendi, karar yok" etiketi; düşük ×3 → C'de kapandı |
| G70-B2 (1) | `wf_c9e1a43f-c19` | — | — | — | yarım (oturum kapandı, bölme aşaması) | — |
| G70-B2 (2) | `wf_e1dd6d99-cee` | 10 | ≈ 0,99 M | 18,2 dk | **yükseltildi** (tetikleyici) | ajanlar kullanıcının son mesajını ("ilerleme ne aşamada") onay saymadı; sıfır dosya (ders: hafıza `workflow-onay-tetikleyici`) |
| G70-B2 (3) | `wf_4540672c-5ae` | 7 | ≈ 1,36 M | 43,7 dk | kabul, **tur 1** | tur 0 yüksek ×2: `AdminPlanRow.isActive` zorunlu alanının fixture tüketicileri sahipsiz (tsc); düşük ×2 |
| G70-C | `wf_be751ac1-273` | 4 | ≈ 0,70 M | 23,3 dk | kabul, tur 0 | düşük ×2 (mobil gün başlığı ekran okuyucuya başlık değil; e2e veli hesabı teardown deseni dışında — depo kalıbı) |
| G70-D1 | `wf_ab2b3f95-203` | 4 | ≈ 0,42 M | 11,3 dk | kabul, tur 0 | düşük ×2 (caption PageHeader dışına taşar, `gap-6` ile çakışmaz; grep yorum saydı) |
| G70-D2 | `wf_a12885be-f1a` | 4 | ≈ 0,38 M | 11,2 dk | kabul, tur 0 | düşük ×2 (oturum başı 'M' docs dosyaları; yorum satırı grep'i) |

Toplam: 47 ajan, ≈ 7,3 M token, ≈ 260 dk (4,3 saat). Ret: A tur 0/1/2 (yükseltme), B2(3) tur 0. Boşa giden: B2(1) + B2(2) ≈ 1,0 M.

## §4 Kapanış kapısı (Fable, 2026-09-19)

| Kapı | Sonuç |
|---|---|
| `npx tsc --noEmit` · `npm run lint` | temiz (her dalga) |
| Tam vitest | **373 dosya / 6 790 test** yeşil (92,5 s) — D-2 öncesi 3 kırmızı (§1 D-2) |
| pgTAP (`db reset` + `test db`) | **123 / 5 985 PASS** (118 `plan(103)`; 90 `plan(155)`; 91/94 kardinalite 28) |
| `npm run build` · `check:bundle` | temiz (878 ms); ilk yükleme 248,38 / 260 KB |
| e2e | `destek-gecmis-aski` 2 / 2 (10,4 s; Sonnet 3 ardışık koşu yeşil) — `--config=e2e/playwright.config.ts` bayrağı şart |
| Görsel tur | Playwright MCP, preview 4173 + `functions serve`, fikstür SQL (scratchpad), demo-mudur platform admin + gömülü MFA sihirbazı (RFC 6238 betiği); `.playwright-mcp/g70-*.png` 20 görüntü, açık/koyu, 375/1280. Uçtan uca DB kanıtı: `plan.created` / `plan.deactivated`, `org.created` diff e-postasız + owner üyeliği + `trialing` 14 gün + hukuki metinler, toplu uzat/ret/kapat 2'şer audit, soğuma caption 20:43 (bitiş 20:13 + 30), `?aktor=` filtresi, gün grupları, "listede yok" geri dönüşü, geçmiş kart 3 satır (100 günlük hariç), 375'te taşma yok (366 = 366), koyu tema tutarlı. Tur sonu `db reset`. |
| Bulut | push YOK (toplu push politikası) |

## §5 Kapsam dışı devirler

- **Paket 3 (ayrı brainstorm):** trend/kohort/Sentry oranı (Sentry API token 🔒 kullanıcı adımı) · Sistem kartı ayrı ekran. Rapor 61 §5'in 12
  ürün kaleminden 11'i kapandı (G60b 4 + G70 7).
- **Bilinçli sınırlar (spec §6):** plan silme yok (FK) · toplu paket değiştirme yok · "tüm sayfaları seç" yok · otomatik davet e-postası yok
  (Resend 🔒; K6 zaten davet taşımıyor) · soğuma 30 dk / pencere 90 gün / 50 satır sabit.
- **Görsel tur notları (düzeltilmedi, düşük):** paket kartı eylem düğmeleri kart içeriğine göre farklı sarıyor · denetim filtre çubuğu 1280'de
  5. alan ikinci satıra düşüyor · Okullar tablosu 10 kolonda okul adı iki satır (seçim kolonu daraltıyor) · mobil gün başlığı ekran okuyucuya
  başlık olarak duyurulmuyor (`li role=presentation`) · `?aktor=` seçeneği "Yetkili (listede yok)" — 90 gün dışı aktör için doğru ama e-posta yok.
- **Kod notları:** `topluHataCoz` yalnız UUID sonekini ayırır (id taşımayan `':'`lı mesaj tamamı kod) · D-1 caption `absolute top-full` PageHeader
  dışına taşar, sayfa `gap-6` ile çakışmaz (Opus notu) · e2e veli hesabı (`e2e-veli+…`) global-teardown deseni dışında kalır (mevcut depo kalıbı).

## §6 Dersler

- **Keşif grep'i CHECK kısıtlarını da taramalı:** K6 owner daveti, `alter table … add constraint invitations_role_check` (K-G34-3 kalıcı karar)
  ile çelişti; spec "invitations.role kolonunda CHECK yok" yazmıştı (yalnız `create table` satırına bakılmıştı). Yeni davet/rol akışı tasarlanırken
  §19 karar tablosu zorunlu okuma.
- **Davranış değiştiren RPC'de eski pgTAP sözleşmeleri plana girer:** K1 soğuma `90_g38` ve `109_g60`'ı kırdı; `admin_audit_actions` 24 → 28 `91/94`'ü
  ve vitest bekçisini. "Hangi eski test bu sözleşmeyi ölçüyor" listesi bölümlemeye baştan yazılır.
- **Önceden sabit arayüze ZORUNLU alan eklerken fixture tüketicileri sahiplenilir:** `AdminPlanRow.isActive` iki test dosyasında tsc'yi kırdı
  (B2 tur 0).
- **Kapanış kapısında TAM vitest zorunlu:** hedefli koşular `tests/shared/audit-actions.test.ts` (CASE çözmez) ve
  `tests/migration-not-in-guard.test.ts` (istisnasız) bekçilerini görmedi; SQL dalgasında bu ikisi Opus kapısına girer.
- **Workflow'u kullanıcının son mesajı durum sorusuyken başlatma:** ajanlar onay saymaz (≈ 1 M token boşa); aynı turda açık onay + görev kartının
  başına onay notu (hafıza `workflow-onay-tetikleyici`).
- **Türkçe saat/sayı metinlerine sabit ek yazılmaz:** "20:43'de" ses uyumuna aykırı; ek almayan kalıp ("… için en erken saat: HH:mm").
- **Playwright config `e2e/` içinde:** apps/web'den `--config=e2e/playwright.config.ts` bayrağı olmadan .env yüklenmez / baseURL yok.
- **Toast kanıtı MutationObserver ile:** sonner 4 s'de siler; `window.__toasts` kaydı G68 dersinin tekrarı.

## §7 Belge etkileri

teknik-mimari §7.2z (YENİ) · §4.3 KAPSAM DIŞI bloğu KAPANDI notu · §7.2q eki · §7.2c (4 anahtar, Dalga A) · §19 satırı · CLAUDE.md damga
`20260920100000` · yol haritası (G70 KAPANDI; Paket 3 açık) · plan dalga notları · hafıza `g70-platform-sertlestirme-crud`,
`workflow-onay-tetikleyici`, `kalan-isler-yol-haritasi`.
