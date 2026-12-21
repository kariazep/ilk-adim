# 76 — G76 Küçük Borç Süpürmesi (Envanter Rev. 2 P2) — Kapanış Raporu

**Tarih:** 2026-09-21 · **Yazan:** Fable 5.1 (şef) · **Plan:** `docs/superpowers/plans/2026-09-21-g76-kucuk-borc-supurmesi.md` (`174cd237`) ·
**Üst belge:** `docs/superpowers/plans/2026-09-21-kalan-isler-envanteri-rev2.md` §B1/§B2, §D P2 · **Dal:** `dev`, yerel commit'ler (push YOK — toplu
push politikası) · **Yöntem:** `fable-opus-sonnet` × 1 koşu (`wf_7832242d`; Opus böldü → Sonnet-A ‖ Sonnet-B → Opus denetledi, **kabul tur 0**).

## §1 Özet

Envanter Rev. 2'nin sıfır-riskli 10 kalemi tek dalgada kapandı; hiçbir sözleşme, migration, RPC, RLS ya da EF davranışı değişmedi.
Ürün kodundaki **son ham `<button>`** (kura sahne düğmesi) `Button`'a taşındı ve design-guard istisna listesi boşaldı. `components/ui` →
`features/` yönündeki **tek içe aktarım** (toast) kaldırıldı ve aynı yön kuralı kalıcı bekçiye bağlandı. KVKK "Bu sayfada" çıpası bölüm
render koşuluyla birebir oldu (rıza sorgusu sürerken/hata verirken ölü çıpa yok). `documents` arama debounce ref'i render gövdesinden
efekte alındı. Beş bayat yorum, bir bayat test başlığı, iki ölü sözlük anahtarı, bir arayüz tipi ve bir test fikstürü düzeltildi.
Envanterdeki B1.9 kalemi keşifte **bayat** çıktı (rapor 62 §5 notu G60b sonrasında zaten kapanmıştı).

## §2 Karar / keşif tablosu (plan §0)

| # | Kalem | Sonuç |
|---|---|---|
| K1 | B1.9 `baslikZorunlu` tek metin | **BAYAT** — `min(1, H.baslikZorunlu).max(120, H.baslikUzun)`; envanter §0'a taşındı |
| K2 | B1.6 MFA sözlüğü çift görev · B2.3 çip X 4 px | **P4'e ertelendi** (düşük, görünmez) |
| K3 | Kura sahne düğmesi | `Button variant="ghost" size="sm"` + bağlantı görünümü sınıfları; `link` varyantı AÇILMADI (tasarım sistemi/showcase işi); elle `focus-visible:*` ve `font-semibold` cva tabanından geldiği için düştü |
| K4 | Toast metinleri | `UI_METIN.toastTekil` (3 anahtar) — `support-session/messages.ts` aynı sabitleri referans eder; dizeler bayt-bayt aynı; `toast-tekil.test.ts` DEĞİŞMEDEN yeşil |
| K5 | KVKK çıpası | Memo `consentsQuery` tanımından sonraya taşındı; koşul `Boolean(childId) && !isPending && !isError`; `:578` bölüm koşulu değişmedi |
| K6 | `documents` debounce ref | `useEffect(() => { debounceRef.current = … })` bağımlılıksız, 300 ms efektinin üstünde; Select-sırasında-debounce senaryosu aynen yeşil |
| K7 | Ölü `vazgec` anahtarları | `kapsamaDonOnay.vazgec` VE `uygulaOnay.vazgec` ikisi de kaldırıldı (ConfirmDialog vazgeç metnini `UI_METIN`'den alır) |
| K8 | `useImlecliListe.dahaFazla` | `() => Promise<void>`; 7 tüketici dosyası değişmedi (`git diff --name-only` kanıtı) |
| K9 | EF yorumları | Yalnız `:765` ve `:955`; `:593` doğru, dokunulmadı; kod-satırı diff 0; deno check 0 |
| K10 | pgTAP 93 satır referansları | `[A]` karşılaştırma (:99) · `[B]` `set local role` (:149) · `[C]` `t93_tumu` (:192) blok etiketleri; yalnız `--` satırları |
| K11 | "Verilerimi İndir" bayatlığı | Yorumlar + it() başlığı "JSON olarak indir / Excel olarak indir" diline; depo genelinde 0 kalıntı |

## §3 Commit tablosu

| Commit | Tip | İçerik |
|---|---|---|
| `174cd237` | docs | Plan (§0 K1-K11, iki kart, Opus kapısı mutasyon kanıtları) |
| `ef4342a1` | fix | Sonnet-A 9 dosya: kura düğmesi + design-guard istisnası + yeni test · yön bekçisi + `UI_METIN.toastTekil` · KVKK çıpa memosu + 2 test · documents ref efekti |
| `9096c403` | refactor | Sonnet-B 7 dosya: EF yorumları · privacy yorum + test başlığı · distribution ölü anahtarlar · `dahaFazla` tipi · pgTAP 93 etiketleri · group3a fikstürü |
| (bu belge) | docs | Rapor 76 · teknik-mimari §19 · envanter Rev. 2 satırları · plan dalga notu · hafıza |

## §4 Koşu maliyeti

| Koşu | Ajan | Token | Süre | Tur | Not |
|---|---|---|---|---|---|
| `wf_7832242d` (G76-A) | 4 (Opus böl + Sonnet-A + Sonnet-B + Opus denet) | ≈ 0,56 M | ≈ 19,4 dk | 0 | Opus bölümlemeyi plandan aynen aldı; dosya sayısını 14 → 16 düzeltti; Sonnet-A kartına A6-b (mevcut testte senkron assert → `waitFor`) risk adımı ekledi |

## §5 Kapanış kapısı (Fable, 2026-09-21)

| Kapı | Sonuç |
|---|---|
| `npm run build` (tsc + vite) | ✓ 917 ms |
| `npm run lint` (web + shared) | ✓ 0 |
| `check:bundle` | ✓ 241,85 / 260 KB (G74: 241,64; +0,21 — kura sayfası `Button` zaten ithaldi, fark cva sınıf dizesi) |
| TAM `vitest run` | ✓ 383 dosya / **6883** test (G74: 6879; +4 = kura 1, design-guard 1, settings-privacy 2), 93,4 s |
| `deno check ai-assistant` | ✓ 0 |
| Yorum-dışı diff (EF, pgTAP 93) | 0 / 0 |
| Grep ölçütleri | ham `<button` kura.tsx 0 · design-guard istisna kura.tsx 0 · `components/ui` → `features` import 0 · "Verilerimi İndir" 0 · distribution `vazgec` 0 · EF bayat yorum 0 · pgTAP `satır ~` 0 · group3a ham `<button` 0 · `dahaFazla: () => Promise<void>` :42 |
| Opus mutasyon kanıtları | (a) Button → ham `<button>`: design-guard + kura yeni test KIRMIZI · (b) toast.tsx eski import: yön bekçisi KIRMIZI · (c) memodan `!isPending` çıkarılınca settings-privacy yeni test KIRMIZI — üçü Opus'ça yeniden üretildi, sha256 ile geri alındı |
| Sahiplik | `git diff --name-only` = 16 dosya, iki kart arasında ortak dosya YOK |

## §6 Kapsam dışı / devirler

- **P4 sepeti (G76 K2):** `MFA_METIN.hatalar` çift görevi (`hataBasliklari` ayrımı) · prereg çip X düğmesi `Button` tabanı mirası (~4 px).
- **Süreç notu (Opus düşük):** Sonnet-A, kvkk.tsx memo taşımasını (A6) kırmızı testten (A5) önce uyguladı; sonuç etkilenmedi, mutasyon (c)
  testin koruyucu olduğunu bağımsız kanıtladı. Kayıt amaçlı.
- **A6-b (Opus keşfi, plan yazmamıştı):** `settings-privacy.test.tsx` mevcut "çocuk seçilince VAR" testi senkron assert kullanıyordu; yeni
  pending koşuluyla `waitFor({ timeout: 3000 })`'a alındı (bekçi gevşetilmedi, yalnız bekleme eklendi).
- Envanter Rev. 2'de kalan kod borcu: B1.3 · B1.6 · B2.3-B2.8 · B2.10-B2.14 (P4) · B3.* (P5) · B4.* (P3).

## §7 Dersler

1. **Plan dosya sayımı:** plan "14 dosya" dedi, gerçek 16 — kabul ölçütüne sayı yazılacaksa kapsam listesinden `wc -l` ile üretilir.
2. **Yeni pending koşulu eski senkron assert'i kırar:** bir render koşuluna `isPending` eklenirken o durumu `getBy*` ile senkron ölçen mevcut
   testler taranmalı (Opus A6-b ile yakaladı; plan şablonuna "etkilenen mevcut testleri `grep -n getBy` ile listele" adımı).
3. **Metin taşıma kalıbı:** `components/ui` ↔ `features` yön ihlali, dizeleri `UI_METIN`'e taşıyıp feature sözlüğünün referans vermesiyle
   çözülür — tüketici ve test değişmez; yön bekçisi (`design-guard`) artık kalıcı.
4. **"Yalnız yorum" ölçütü** kod-satırı diff komutuyla (`git diff -U0 | grep -vE '^[-+]\s*(//|--|\*|/\*)'`) ölçülür; grep ölçütleri yorum
   metnini sayar (G74 dersi tekrar doğrulandı).
5. Maliyet: 16 dosya / 10 kalem tek koşuda ≈ 0,56 M token / 19 dk — küçük borçları toplu süpürmek, kalem başına ayrı koşudan ucuz.
