# 58 · İşlevsel Küçük Boşluklar — Kapanış Raporu (G58)

**Tarih:** 2026-09-10 · **Dal:** `dev` (yerel, push YOK — toplu-push politikası) ·
**Plan:** `docs/superpowers/plans/2026-09-10-g58-islevsel-kucukler.md` ·
**Üst belge:** `docs/superpowers/plans/2026-09-09-kalan-isler-yol-haritasi.md` Faz 3 ·
**Yöntem:** `fable-opus-sonnet` × 3 koşu (Dalga A, B, C); üçü de Opus denetiminden tur 0'da
(düzeltme turu olmadan) geçti, her koşuda kanıtlar Opus tarafından yeniden üretildi. Toplam
alt-ajan maliyeti ≈ 1,7 M token / 12 ajan + 1 tek satırlık lint düzeltmesi (Sonnet) / ~55 dk
duvar saati.

## §1 Kapsam, keşif ve kararlar

Yol haritası Faz 3'ün beş maddesi (3.1–3.5) keşfe karşı doğrulandı. **Yarısından fazlası bayat
çıktı** — hepsi daha önceki görevlerde kapanmış, yol haritası envanteri bunu yakalamamıştı:

| Roadmap kalemi | Gerçek durum | Kapatan iş |
|---|---|---|
| 3.2 Şoför atama geçmişi RPC'si + "Geçmiş" sekmesi | `fetchDriverAssignments` tam geçmişi döner; detay diyaloğu kapanmış atamaları soluk satır + tarihle listeler; tablo SELECT RLS'i yeterli, RPC gerekmez | G21 Devir kapanışı A |
| 3.3a Güzergâh formu `locationId` | Form 5 alan toplar, `saveServiceRoute` `locationId` yollar | G21 Devir kapanışı B |
| 3.3b `transportKeys.counts` kampüs | Koşullu son-parça kalıbı var | G21 Devir kapanışı A |
| 3.3c `staffKeys.list` kampüs | `/staff` ve `/transport` `kampusAnahtari`+`kampusFiltresi` ile çağırır; `/leave` bare çağırır ama o ekranda kampüs seçici yok (org geneli bilinçli) | G20 Faz 5A |
| 3.5 Y4 tek-okullu poll 400 | Zil poll'u hata alınca üyelik tazelenir → `RequireOrg` askı ekranı | G43 P4 Görev 8 (KK9) |
| 3.5 `RequireOrg` error dalı | `status === 'error'` → `UyelikGuardHatasi` | G48 |
| 3.5 `verify-email` tekrar gönder sayacı | 60 sn sayaç + `tekrarGonderBekle(kalan)` | G42 T15 (`9e8c233a`) |

Kalan dört açık kalem için kullanıcı 2026-09-10'da planı ve dört kararı onayladı:

- **D1 (3.1)** Tek dialog: `LotteryFormDialog` `lottery?: LotteryRow` alır. Draft kurada tam form
  `updateDraftLottery` ile `lottery_id` dolu gider (TK-A: draft'ta temel alanlar her çağrıda zorunlu).
  Locked kurada temel alanlar (şablon/başlık/referans tarihi/**tören tarihi-saati**/gruplar/ayarlar)
  tek `<fieldset disabled>` ile salt-okunur; yalnız komisyon + tören notları mevcut `saveLotteryMeta`
  ile kaydedilir — temel alanlar payload'a hiç girmez, jsonb yeniden-serileştirme kaynaklı yanlış
  `gecersiz_durum` riski sıfır. Drawn/approved ve v1 satırda düğme yok.
- **D2 (3.3)** İki `/ozet` ekranı da seçili kampüse göre süzülür. Tek istisna `invitations`
  (tabloda `location_id` yok): davet sayısı okul geneli kalır, ekranda dipnotla söylenir. Roadmap'teki
  "pgTAP" kabul ölçütü düştü (yeni RPC yok, filtre istemci `.eq()`'sudur); yerine api + rota vitest.
- **D3 (3.4)** `child.view` **kaldırıldı**: hiçbir policy/RPC/`can()` çağrısı okumuyordu; gerçek kapı
  `children_select` RLS'idir. Aynı F8 notunu taşıyan `attendance.history`/`assistant.use` UI'da
  kullanıldığından korundu.
- **D4 (3.5)** Çok-okullu kullanıcıda aktif okul üyelik listesinden düşünce bayat `localStorage`
  anahtarı temizlenir, ilk okula geçilir, tek seferlik toast. `/organization-suspended`'a yönlendirme
  seçilmedi (hâlâ erişimi olan okulları kullanıcının önünden alırdı).

## §2 Teslim (commit'ler, `dev`)

| Commit | Dalga | İçerik |
|---|---|---|
| `cc5a5455` | A | `updateDraftLottery`; `LotteryFormDialog` düzenleme modu (draft tam form / locked `<fieldset disabled>` + `saveLotteryMeta`); `/lottery/draw` "Düzenle" düğmesi; 5 LOTTERY_METIN anahtarı; plan dosyası. Testler api +2, dialog +4, draw +3 |
| `d68fd80a` | B | `summaries/api.ts` 6 fetch'e `locationId`; staff_leaves gömme süzgeci; `message_threads` yalnız filtreyle `children!inner`; `child_guardians` daraltma; `summaryKeys` kampüs segmenti; rotalar `kampusAnahtari`/`kampusFiltresi`; `kampusVelileriniSuz`; davet dipnotu. Testler summaries-api (yeni, 12), hesaplar +2, ozet-ogretmen +2, ozet-veli +2 |
| `700ff596` | C | `20260910100000_g58_child_view_kaldir.sql` (role_can 31 when, G40 istisnası: revoke yok, grant aynen); `PERMISSIONS`'tan anahtar; `43_role_can.sql` false beklentisi; iki vitest fikstürü; teknik-mimari.md:1504-1506 |
| `e8a6977e` | C | `mfa-gate.tsx`/`guards.tsx` gAAL `.catch` (mevcut error dallarıyla aynı sonuç); `use-organization.tsx` askı kayması effect'i + `LAYOUT_METIN.okulDegisti`. Testler mfa-gate +1, guards +1, use-organization +2 |

Yeni migration: `20260910100000` (en büyük damga artık bu). Yeni pgTAP dosyası YOK (43 fikstürü
senkronlandı, `plan(25)` aynı). Yeni test dosyası: `tests/features/summaries-api.test.ts`.

## §3 Ölçümler

| Ölçüm | G57 kapanışı | G58 kapanışı |
|---|---|---|
| pgTAP | 112 dosya / 5449 test | **112 dosya / 5449 test** PASS (43/69/95 yeşil; migration yerel DB'ye uygulandı — 43'ün `false` beklentisi geçti) |
| vitest | 289 dosya / 5530 test | **290 dosya / 5561 test** — tam koşu yeşil (+31 test) |
| İlk yükleme JS gzip | 243.97 KB / 260 KB | **244.14 KB** / 260 KB (`check:bundle` BAŞARILI) |
| `useQuery` sayısı `/ozet/ogretmen` · `/ozet/veli` | 5 · 4 | **5 · 4** (K-E3 korundu) |
| `child.view` geçişi (`apps/web/src`, `packages/shared/src`) | 6 | **0** |

## §4 Doğrulama (Fable, bu oturumda)

- Her dalga sonrası: `npm run build` + `npm run lint` temiz; hedefli vitest; `git status` sahiplik
  (7 / 9 / 13 dosya — hepsi kapsam içi, tek sahipli). Dalga A'da lint 1 uyarı verdi (planın önerdiği
  `eslint-disable` yönergesi gereksizdi — kural repo genelinde kapalı); tek satır Sonnet ile silindi.
- Tam pgTAP (Dalga C, Sonnet-A + Opus): `db reset` + `test db`, CLI 2.116.0 — 112/5449 PASS.
- Tam vitest (kapanış): 290/5561 yeşil, ilk koşuda kırmızı yok.
- Anti-pattern grep'leri: `child.view` kaynakta 0 · `lottery_id` dialog bileşenlerinde 0 (tek eşleşme
  `yedek-cagir-dialog.tsx:21` eski yorum) · yeni migration yorum dışı `not in (select` 0 · dört commit'in
  `+` satırlarında ham hex / `dark:` 0; `<Button`/`<Input` eşleşmeleri `components/ui` bileşenleri
  (ham `<button|<input` yok) · `components/ui/` diff'i üç dalgada da BOŞ.
- Opus denetimlerinin düşük bulguları (ret gerektirmedi, kayda alındı): (a) düzenleme modunda
  `onSuccess` `form.reset(baslangicDegerleri)` kaydetmeden önceki satırdan üretilir — dialog hemen
  kapandığından ve her açılışta `useEffect` yeniden doldurduğundan etkisiz; (b) `summaries/api.ts`
  thread select dizesi `string` tipine genişletildi + `as unknown as` cast (dosyadaki mevcut cast
  kalıbıyla aynı); (c) `veli.tsx` `kampusSecili = activeLocationId !== 'all' && locations.length > 1`
  — tek kampüslü okulda veli daraltması uygulanmaz, davranış yalnız amaçlanan çok-kampüslü seçimde
  değişir; (d) `use-organization.tsx` effect'i `query.isSuccess` false iken ref'i günceller — hata
  sonrası ilk başarılı yanıtta `onceki` hata anındaki listedir; `gercekUyelikler` yalnız `query.data`
  değiştiğinde değiştiğinden pratik etkisi yok; (e) teknik-mimari.md satır sarması — Fable düzeltti.

## §5 Kalıcı bekçiler (bu görevle eklenen/güncellenen)

- `43_role_can.sql:14` — `role_can('parent','child.view')` artık `false` (fail-closed) beklenir;
  anahtar geri gelirse test kırılır.
- `permissions-bekci.test.ts` fikstürü — `PERMISSIONS` ile senkron; `child.view` eklenirse kırılır.
  Tip düzeyinde `'child.view'` `PermissionKey` değildir, `tsc` kalıcı bekçidir.
- `summaries-api.test.ts` — `!inner` gömmenin yalnız `locationId` doluyken uygulandığını, filtre
  yokken select dizesinin `'parent_last_read_at,last_message_at'` kaldığını kilitler.
- `lottery-form-dialog.test.tsx` — locked modda `saveLotteryMeta` çağrılır, `updateDraftLottery`
  çağrılmaz; tören tarihi/saati/başlık `toBeDisabled()`.
- `use-organization.test.tsx` — okul düşünce toast TAM 1 kez; kullanıcının kendi seçimi toast üretmez.

## §6 Kapsam dışı bulgular — **TAMAMI KAPANDI 2026-09-10 (Dalga D, kullanıcı talebi)**

> Kullanıcı "kapsam dışı bulguların tamamını hallet" dedi; iki karar verdi: **D5** `/leave` seçili kampüse
> göre süzülür (kişinin kendi kaydı listede kalır; teacher için filtre gönderilmez) · **D6** `/ozet/veli` her
> durumda yalnız kapsamdaki AKTİF çocuğa bağlı velileri sayar. Uygulama tek `fable-opus-sonnet` koşusu (tur 0),
> commit `89c45807`; bulgu 5 Fable'ın grep doğrulamasıyla yol haritası tablosuna işlendi (Faz 4-8: 6 satır).
> Aşağıdaki liste tarihsel kayıttır.


1. **`roleCan` bilinmeyen anahtarda TypeError** (`packages/shared/src/permissions.ts:203-205`):
   `PERMISSIONS[key].includes` — çalışma zamanında bilinmeyen anahtar `false` yerine istisna üretir.
   Tip sistemi bunu engeller; SQL tarafı (`else false`) fail-closed. `?.includes(...) ?? false`
   biçimine çekilmesi tek satırlık savunma katmanıdır (Faz 7 test/CI sertleştirme adayı).
2. **`/leave` `staffKeys.list(orgId)` bare çağrı** — ekranda kampüs seçici yok; çok kampüslü okulda
   izin listesi org geneli. Bilinçli mi belgesiz; kampüs filtresi istenirse `/staff` kalıbı hazır.
3. **Tek kampüslü okulda veli daraltması** (§4-c) — `kampusSecili` bayrağı `locations.length > 1`
   ister; tek kampüslü okulda aktif çocuğu olmayan veliler "Kayıtlı Veli" sayısında kalır (mevcut
   davranış). Ürün kararı: aktif çocuğu olmayan veli sayılmalı mı?
4. **Draft kura düzenlemede `form.reset(baslangicDegerleri)`** (§4-a) — `onSuccess`/kapanış dalı
   `bosDegerler()`/`satirdanDegerler()` yerine `useEffect`'in tek kaynağına bağlanabilir (okunabilirlik).
5. **Yol haritası envanteri bayatlığı** — 3.2, 3.3a/b/c ve 3.5'in üç kalemi daha önce kapanmıştı.
   Yol haritası dosyasına "Bayat kayıtlar" tablosu G58 satırlarıyla güncellendi; sonraki fazlar
   (G59-G62) açılmadan aynı grep doğrulaması tekrarlanmalı.

## §7 Açık kalemler ve 🔒 kullanıcı adımları

- **Duman (🔒, canlıya çıkınca):** (1) draft kurada "Düzenle" → başlık/tarih değiştir → kaydet →
  listede güncel; (2) kilitli kurada "Düzenle" → tarih alanı gri/tıklanamaz, komisyon üyesi ekle →
  kaydet → "Kura güncellendi"; (3) çok kampüslü okulda `/ozet/ogretmen` kampüs değiştir → sayılar
  değişir, `/ozet/veli`'de dipnot görünür; (4) platform panelinden bir okulu askıya al, o okulun
  çok-okullu bir kullanıcısında açık sekmede ≤60 sn içinde toast + diğer okula geçiş.
- **Prod migration:** `20260910100000_g58_child_view_kaldir.sql` `dev`→`main` merge ile Actions
  üzerinden uygulanır (Fable prod'a migration uygulamaz).
- Push YOK; `dev`'e toplu push aşama kapanışında ya da açık talepte.

## §8 Dersler

- **Envanter kaydı ≠ açık iş.** Roadmap'in "kayıt" statüsündeki kalemleri (3.2, 3.3a-c, 3.5×3)
  kodda çoktan kapanmıştı; Faz 0 keşfi olmadan iki dalga boşa koşulacaktı. Sonraki fazlarda
  görev tablosu açılmadan her kalem için `grep` + dosya okuma zorunlu.
- **Workflow `args` JSON'dur, JS değil.** İlk koşu `" + "` birleştirme yüzünden boş `args` gördü
  ve 11 ms'de "Eksik girdi" ile düştü — betik girdi doğrulaması işini yaptı, maliyet sıfır.
- **`components/ui`'ye dokunmadan kilit:** `DatePicker.disabled` gün yüklemidir; ata
  `<fieldset disabled>` tüm Radix tetikleyicileri kapatır ve jest-dom `toBeDisabled()` bunu tanır.
  Komisyon bloğunun JSX sırasında sarmalın ortasında kalması Opus'un bölme aşamasında yakalandı
  ("zorunlu yeniden sıralama") — bölme aşamasının dosyayı gerçekten okuması bu tür tuzakları
  Sonnet'e ulaşmadan çözüyor.
- **Docker kapalıysa pgTAP kanıtı yok.** Dalga C öncesi `supabase status` ile yığın kontrolü,
  Docker Desktop'ın kullanıcı-yerel kurulumdan (`%LOCALAPPDATA%\Programs\DockerDesktop`)
  başlatılması ve `db` konteynerinin hazır olmasının beklenmesi gerekti; koşu başlamadan önce
  yığın durumu artık kontrol listesinde.
