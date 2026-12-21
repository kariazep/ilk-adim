# G68 — Bağımsız Veliler Ekranı — Uygulama Planı

> **For agentic workers:** `fable-opus-sonnet` iş akışıyla dalga dalga koşulur (Opus böler → Sonnet-A ‖ Sonnet-B → Opus denetler). Fable kod yazmaz.

**Hedef:** `/guardians` — Veliler (liste/arama/detay/düzenle/çocuk bağla-kaldır/portal daveti/KVKK silme) + Diğer kişiler (okul geneli kuyruk:
onay/ret/düzenle/sil) sekmeleri; üç yeni DEFINER RPC.
**Spec:** `docs/superpowers/specs/2026-09-18-g68-veliler-ekrani-design.md` (K1-K4, F1-F6, §2 SQL, §3 istemci, §4 test).

## Küresel kısıtlar

- Migration `20260918100000_g68_veliler_rpc.sql` (dizin maksimumu `20260917150000`); üçlü `revoke` + `grant … to authenticated`; `service_role` YOK;
  `NOT IN (select …)` yasak; telefon normalizasyonu `regexp_replace(phone, '\D', '', 'g')` (upsert ile AYNI).
- UI metni yalnız `features/guardians/messages.ts` (+ `layout/messages.ts` nav etiketi); `dark:`/hex/ham `<button>`/`<input>` yok; Badge 5 tone;
  `localStorage` yok; yeni npm bağımlılığı yok; TCKN/meslek sütunları istemcide seçilmez.
- Sonnet'ler `npm run build` koşmaz (e2e dalgasında `npx vite build`); commit atmaz. Opus hedefli kapısına depo bekçileri + ayar/nav testleri girer.

---

## Dalga A — SQL (1 koşu · `G68-A`)

**Sonnet-A — `supabase/migrations/20260918100000_g68_veliler_rpc.sql` (YENİ):** spec §2 üç RPC (kapı `child.create`, doğrulamalar, telefon tekilliği,
`son_temsilci` ön denetimi, audit 3 eylem, dönüşler), rollback yorumu, üçlü revoke + grant ×3.
**Sonnet-B — `supabase/tests/database/116_g68_veliler.sql` (YENİ, ≥ 24) + `packages/shared/src/audit-actions.ts` (+3) + `teknik-mimari.md` §7.2c katalog
satırı (YALNIZ).**
**Kabul:** `db reset` + `test db` TÜM dosyalar PASS (116 ≥ 24; 95 grant paritesi); katalog testleri yeşil; `tsc`; `git diff --name-only` yalnız 4 dosya.

> **KAPANDI 2026-09-18 — koşu `wf_320e5377-4cf` (9 ajan, ≈ 1,20 M token, 38,8 dk, kabul tur 2). Commit `413f963a`.** Fable kapısı: `db reset` + pgTAP
> **121 / 5809** (116 `plan(32)`) · katalog/etiket vitest · `tsc` temiz. Opus tur 0 KRİTİK: `update_guardian` `v_alanlar := v_alanlar || 'literal'`
> PostgreSQL'de `anyarray || anyarray` çözülüp her başarılı güncellemede 22P02 veriyordu → `array_append`; tur 0/1 YÜKSEK: `AUDIT_ISLEM_ETIKETLERI:
> Record<AuditAction, string>` derleme kapısı — yeni katalog eylemi Türkçe etiket ister, `etiketler.ts` kartta yoktu → Opus kapsam genişletmesi.
> **Ders (karta yazılacak):** katalog +N eylem = `packages/shared/src/audit-actions.ts` + `features/audit/etiketler.ts` + teknik-mimari §7.2c ÜÇLÜSÜ.

---

## Dalga B — Veri katmanı + metinler + hook (1 koşu · `G68-B`)

**Sonnet-A — `features/guardians/api.ts` + `messages.ts` (YENİ ×2) + `tests/features/guardians-api.test.ts` (≥ 14).** Spec §3 api sözleşmesi (tipler
Opus önceden yazar); `messages.ts` Dalga C'nin TÜM metinlerini içerir; `mapGuardianError` ortak katman önce.
**Sonnet-B — `features/guardians/use-veliler.ts` (YENİ) + `tests/features/guardians/use-veliler.test.tsx` (≥ 8).** `?sekme=` parametresi, süzgeçler,
300 ms arama, imleçli sayfalama (`fetchChildrenPage` kalıbı), mutasyonlar + invalidasyon; api'yi `import type` + mock ile kullanır.
**Kabul:** testler yeşil; `tsc`/lint; UI literal'i yalnız messages; `git diff --name-only` yalnız listelenenler.

> **KAPANDI 2026-09-18 — koşu `wf_412b20f4-f7b` (4 ajan, ≈ 687 K token, 27,8 dk, kabul tur 0). Commit `adce8e70`.** Fable kapısı: hedefli vitest
> **116 / 116** (api 35 + hook 11 + turkce-yerel + use-locations bekçisi + ortak-hata-eşlemesi) · `tsc` · lint · build · bundle 247,74 / 260 KB.
> Opus bulguları (hepsi Dalga C1 kartına taşındı): ORTA — `kisiler.sutunlar.talepEden` metni var ama `CONTACT_SELECT` `requested_by` seçmiyor
> (Opus tip sözleşmesi boşluğu, A kusuru değil); DÜŞÜK ×3 — `kisiler.suzgec.onayli` 'Onaylı' ≠ `CONTACTS_METIN.durum.approved` 'Onaylandı';
> classId inner-join yan etkisi (sınıf süzgeci açıkken `cocuklar` yalnız o sınıf) belgelenmemiş; `kisiler` listesi `enabled`siz (Veliler
> sekmesinde de `child_contacts` isteği). Fable bulgusu: hook'un kişi/davet mutasyonları `kayit_referansli`/`abonelik_yok`/`zaten_uye`/
> `davet_zaten_var` fırlatabilir, `mapGuardianError` bunları 'bilinmeyen'e düşürüyordu → C1'de +4 kod.
> **Bölümleme kararı (Fable):** Dalga C tek koşu yerine **C1** (bileşenler + yamalar; `tipler.ts` YOK — her bileşen kendi Props'unu export
> eder) ‖ **C2** (rota + router + nav + layout/messages + showcase + rota/nav testleri) olarak koşulur.

> **C1 KAPANDI 2026-09-18 — koşu `wf_8f10ef46-1a1` (4 ajan, ≈ 915 K token, 33,5 dk, kabul tur 0). Commit `aef64e2e`.** Fable kapısı: hedefli vitest
> **184 / 184** (guardians 8 dosya + design-guard + turkce-yerel + h1-parite + ortak-hata + use-locations bekçileri) · `tsc` · lint · build ·
> bundle 247,73 KB. Opus bulguları (C2 kartına taşındı): ORTA — `KisiListesi` dialogları mutasyon sonucunu beklemeden kapanıyor (ret notu
> hata durumunda kaybolur) → Props Promise'li olur; ORTA — portal etiket eşlemesi iki bileşende ayrı yazılmış (`GUARDIANS_METIN.portal`
> camelCase ↔ `PortalDurumu` snake_case) → `PORTAL_ETIKET` messages.ts'te tek kaynak; DÜŞÜK ×4 — `KisiListesi`ye `orgId` prop'u (haklı,
> C2 rotası geçer), adres trim, `VARSAYILAN_ILISKI` ölü fallback, `veli-duzenle-dialog` testsiz. Fable: `sekmeler.sayi` ölü metin (imleçli
> sayfalamada toplam yok) → kaldırılır. Opus doğrulaması: `create_parent_invitation` `zaten_uye` FIRLATMAZ (kodları yetkisiz/abonelik_yok/
> gecersiz_girdi/zaten_bagli/davet_zaten_var) → +3 kod eklendi, `zaten_bagli` iki kaynaklı (yorumla belgeli).
> **Ders (Fable):** Bash'te `cd apps/web` yapılınca oturumun birincil çalışma dizini kayar ve `Workflow` aracı o dizinden başlar (betik yolu
> `E--Proje-Kay-t-apps-web` olur) — C2 ilk koşusu bu yüzden durdurulup (`wf_49f22581-3af`) kökten yeniden başlatıldı; Workflow'dan ÖNCE `cd` köke.

> **C2 KAPANDI 2026-09-18 — koşu `wf_618db349-2cc` (4 ajan, ≈ 736 K token, 27,8 dk, kabul tur 0). Commit `000f8e4b`.** Fable kapısı: TAM vitest
> **6409 / 6409** (354 dosya, 88 s) · `tsc` · lint · build · bundle 247,83 / 260 KB. Opus bulguları DÜŞÜK ×2 (Dalga D-1'e taşınır):
> `duzenle.dogrulama.epostaBicim` ölü metin (e-posta hatası `@shared/auth emailSchema`'nın noktasız mesajıyla gösteriliyor — noktalama
> tutarsızlığı); rota testi (5) sekme tıklamasında URL'yi doğrudan assert etmiyor (dolaylı kanıt). C1 bulgularının tamamı kapandı
> (Promise'li kapanış, `PORTAL_ETIKET`, adres trim, ölü fallback, `veli-duzenle-dialog` testi, `sekmeler.sayi`).

## Dalga C — Ekran (1 koşu · `G68-C`)

**Sonnet-A — `components/{veli-listesi,kisi-listesi,kisi-ret-dialog}.tsx` + showcase `routes/dev/showcase/veliler-section.tsx` + `showcase.tsx` +
testler `tests/features/guardians/{veli-listesi,kisi-listesi}.test.tsx` (≥ 6, ≥ 6).**
**Sonnet-B — `components/{veli-detay-sheet,veli-duzenle-dialog,cocuk-bagla-dialog}.tsx` + `routes/guardians.tsx` + `router.tsx` + `nav-items.ts` +
`layout/messages.ts` + testler `tests/features/guardians/{veli-detay-sheet,cocuk-bagla-dialog}.test.tsx` (≥ 8, ≥ 5), `tests/routes/guardians.test.tsx`
(≥ 8) + `nav-items-ozet` gibi nav testleri (yeni öğe sayısı).**
**Arayüz (Opus önceden yazar):** `tipler.ts` (bileşen prop'ları, `VeliSecimi`, `KisiSuzgeci`), hook dönüş sözleşmesi.
**Kabul:** rota ≥ 8 (4 durum, iki sekme, URL parametresi, yetkisiz); bekçiler (design-guard, turkce-yerel, h1-parite, appshell-lazy, nav-items-ozet,
token-showcase, ui/showcase, use-locations-mock-bekcisi, settings-shell/members) yeşil; Opus `npm run build` + `check:bundle`.

## Dalga D — e2e (1 Sonnet · `G68-D`) + Fable görsel tur

`apps/web/e2e/veliler.spec.ts` (spec §4 senaryosu; `kurulum.ts` yalnız ekleme: `kisiTalebiEkle` (RPC `request_child_contact` velinin tokenıyla ya da
`add_child_contact` kurucu ile status pending), `veliGetir`, `cocukVelileriniGetir`). Fable: 1280/375 × açık/koyu (liste, arama, detay sheet, düzenle,
bağla, kaldır onayı + `son_temsilci`, kişiler kuyruğu, ret notu, yetkisiz, boş) → D-1 (kullanıcı kararı).

> **D KAPANDI 2026-09-18 — koşu `wf_18f3f4f4-7cf` (3 ajan, ≈ 544 K token, 27,7 dk, kabul tur 0). Commit `a906ec7f`.** Fable kapısı: `vite build` +
> `veliler.spec.ts` **1 passed (3,8 s)** · `tsc` · lint. Opus DÜŞÜK ×2: GUARDIANS/CHILDREN metinleri spec'e import EDİLEMİYOR (`@shared/children`
> `zod` değer importu — Playwright çalışma zamanı `apps/web/node_modules/zod`'u çözmüyor; ogrenci-ice-aktar.spec.ts ile aynı 'METİN KAYNAĞI
> KARARI', 21 metin yerel `METIN` kopyası → rapor 69 §5 açık kalem: messages.ts'i yaprak modüle ayırma) · `cocukVelileriniGetir` org süzgeci yok (D-1).
> **Görsel tur (Fable, 22 görüntü `.playwright-mcp/g68/`):** ORTA F-1 Evraklar bölümü Çocuklar linklerini tekrar ediyor (çocuk kartı sekmesi
> URL'den okunmuyor) · F-3 Çocuk bağla boş/yükleniyor durumu yanıltıcı ('Arama sonucu bulunamadı') · F-12 375'te sheet alt çubuğu dağınık; DÜŞÜK
> F-2 dialog başlık/alan boşluğu (açıklama yok) · F-4 bayrak kutuları seyrek · F-6 kişiler arama placeholder'ı 'e-posta' diyor · F-8 ret açıklaması
> yalnız ad · F-9 kişi düzenle başlığı 'Düzenle', Teslim Alabilir etiketi satır dışı · F-11 375'te süzgeç genişlikleri farklı. BİLGİ: toast'lar
> 4,2 s görünüp kayboluyor — MCP araç gecikmesi yakalayamadı, MutationObserver ile kanıtlandı (`son_temsilci` metni doğru; ürün hatası DEĞİL —
> ders: görsel turda toast kanıtı için MutationObserver). Sorunsuz: liste/arama/süzgeç, boş durum, doğrulamalar, durum makinesi, yetkisiz + menü
> gizleme, koyu tema, yatay taşma yok. **Kullanıcı kararı: a) Hepsini kapat → D-1 koşusu** (+ C2 düşük epostaBicim/URL assert + D düşük org süzgeci).

## Dalga E — Fable

Tam kapı → commit → push → CI + otomatik e2e → rapor 69 → teknik-mimari §7.2x (YENİ: `/guardians` veri akışı + 3 RPC), §11.1 #34 ✅, §15.1, §19;
CLAUDE.md damga `20260918100000`; yol haritası 8.4 KAPANDI; hafıza.

> **E KAPANDI 2026-09-18.** Tam kapı: vitest __VITEST__ · pgTAP __PGTAP__ · build/bundle __BUNDLE__ · e2e __E2E__. Rapor `docs/audit/69-veliler-ekrani.md`;
> teknik-mimari §7.2x + §11.1 #34 ✅ + §15.1 + §19; CLAUDE.md damga; yol haritası 8.4 KAPANDI; hafıza `g68-veliler-ekrani`. Bulut kanıtı (CI + otomatik e2e)
> rapor 69 §4'e push sonrası ayrı commit'le eklenir.

---

## Dalga F — Rapor 69 §5 açık kalemleri (kullanıcı kararı 2026-09-18: "açık kalemleri tamamla, sonra 8.6 (a)")

Kapanacak kalemler: §5 #1 e2e metin kopyası · #2 sınıf süzgeci çocuk sütunu daralması · #3 kişi telefonu maskesi · #4 sekme sayaçları ·
#5 `zaten_bagli` iki kaynaklı · #6 davet yenileme akışı · #8 kişiler süzgeç şeridi mobil · #9 `aramaSonucYok` pozitif testi · #10 yanıltıcı yorum.
(#7 `?sekme=` ilk render kararı bilinçli — kalem değil, §7.2x'te belgeli.)

### Dalga F1 — Zod'suz sabit modülleri + messages yaprakları + e2e gerçek importlar (1 koşu, TEK Sonnet · `G68-F1`)

**Kök neden (#1):** `features/guardians/messages.ts` → `@shared/children` (`RELATIONS` DEĞER importu; dosya `zod` taşır) ve
`features/children/messages.ts` → `@shared/children` (`CHILD_PHOTO_MAX_BYTES`) + `@shared/children-import` (`IMPORT_*` sabitleri; `zod`).
Playwright'ın çalışma zamanı çözümleyicisi `packages/shared`'dan `zod`'u bulamaz (kök `node_modules` boş). Aynı neden `ogrenci-ice-aktar.spec.ts`'in
METİN kopyasını doğurmuştu.

- `packages/shared/src/children-sabitler.ts` (YENİ, `zod` YOK): `RELATIONS`, `Relation`, `CHILD_STATUSES`, `ChildStatus`, `normalizePhone`,
  `CHILD_PHOTO_MAX_BYTES` buraya TAŞINIR + YENİ `formatPhoneTR(raw)` (11 hane `0XXX XXX XX XX`; `+90`/`90` öneki normalize edilir; başka
  uzunlukta ham değer aynen döner). `children.ts` bunları `export { … } from './children-sabitler'` ile YENİDEN DIŞA AÇAR (mevcut importlar kırılmaz),
  kendi `normalizePhone` kullanımını sabit modülden alır.
- `packages/shared/src/children-import-sabitler.ts` (YENİ, `zod` YOK): `IMPORT_SATIR_TAVAN`, `IMPORT_DOSYA_TAVAN_BYTE`, `IMPORT_ALANLAR`, `ImportAlan`,
  `IMPORT_GENDERS`, `ImportGender`, `IMPORT_RELATIONS`, `ImportRelation`, `ICE_AKTAR_HATA_KODLARI`, `IceAktarHataKodu`, `ImportSatirKodu` (+ sabit
  olan diğer tipler) taşınır; `children-import.ts` yeniden dışa açar.
- `features/children/messages.ts` ve `features/guardians/messages.ts`: `@shared` DEĞER importları `*-sabitler` modüllerinden; guardians messages'a
  `sekmeler.sayi(n)` geri gelir, `davet.bekliyor` ('Davet gönderildi, kabul bekleniyor.') eklenir, `mapDavetError` (yalnız `zaten_bagli` →
  `davet.zatenPortalda`, kalanı `mapGuardianError`) eklenir.
- `e2e/veliler.spec.ts` + `e2e/ogrenci-ice-aktar.spec.ts`: yerel `METIN` kopyaları SİLİNİR, `GUARDIANS_METIN`/`CHILDREN_METIN`/`CONTACTS_METIN`
  gerçek import; `--list` + gerçek koşu kanıtı.
- `apps/web/tests/e2e-import-zinciri-bekcisi.test.ts` (YENİ bekçi): `e2e/*.spec.ts`'in `../src/...` importlarını `@shared/*` ve göreli
  importlar üzerinden özyineli tarar, zincirde `from 'zod'` bulursa KIRMIZI.
- Testler: `tests/shared/children.test.ts` +≥ 4 (`formatPhoneTR`), `children-import.test.ts` değişmeden yeşil, `turkce-yerel-guard`, `ortak-hata-eslemesi`.
**Kabul:** iki spec `--list` çalışır ve gerçek koşuda yeşil; bekçi yeşil (ve kopya geri gelirse kırmızı olduğu kanıtlanır); `tsc`/lint; tam vitest yeşil;
`git diff --name-only` yalnız listelenen 10 dosya.

> **F1 KAPANDI 2026-09-18 — koşu `wf_a5f4c848-b41` (3 ajan, ≈ 0,56 M token, 33,8 dk, kabul tur 0). Commit `56a84fd0`.** Fable kapısı: hedefli vitest
> **408 / 408** (21 dosya; bekçi 18) · `tsc` · lint · build · bundle 247,85 KB · `--list` 2 test · e2e `veliler` (3,6 s) + `ogrenci-ice-aktar` (4,2 s) YEŞİL
> gerçek importlarla. Opus DÜŞÜK ×3 → F2 kartına: bekçi ayrıştırıcısı satır-tabanlı (çok satırlı `import {…} from 'zod'` kaçar); `children-import-
> sabitler` K1 yorumu bayat konum; bekçi negatif dalı bellek-içi okuyucuyla (Opus bağımsız mutasyon testiyle gerçek okuyucuyu doğruladı). Engel notu:
> `e2e/node-globals.d.ts` dar ambient yüzeyi `os.tmpdir` tasarımına izin vermedi (kapsam dışı, dokunulmadı).

### Dalga F2 — Veri/ekran kalemleri (1 koşu · `G68-F2`)

**Sonnet-A — `features/guardians/api.ts` + `use-veliler.ts` + `routes/guardians.tsx` + testleri (`guardians-api`, `use-veliler`, `routes/guardians`):**
- (#2) sınıf süzgeci: `GUARDIAN_SELECT_SINIF_SUZGECLI` = tam `child_guardians(…)` gömmesi + AYRI takma adlı süzgeç gömmesi
  `sinif_suzgeci:child_guardians!inner(children!inner(class_id))`; `.eq('sinif_suzgeci.children.class_id', classId)`; satırın `cocuklar` dizisi
  TÜM çocuklar, `cokCocuk` tümünü sayar; dosya başı "daralma" yorumu kaldırılır; test güncellenir (select dizesi + sayfa içi süzgeç).
- (#4) `fetchGuardiansCount(orgId)` (`deleted_at is null`, `count: 'exact', head: true`) + `fetchPendingContactsCount(orgId)` (`status = 'pending'`);
  `guardianKeys.count` / `contactsCount`; hook `veliSayisi` / `bekleyenKisiSayisi` (useQuery, `guardianKeys.all` invalidasyonuyla tazelenir);
  rota sekme etiketi `sekmeler.sayi(n)` (sayı yüklenene kadar etiket sade).
- (#5) `davetGonder.onError` → `mapDavetError`.
**Sonnet-B — `components/{veli-detay-sheet,veli-listesi,kisi-listesi,veli-duzenle-dialog}.tsx` + testleri + `cocuk-bagla-dialog.test.tsx` + `e2e/veliler.spec.ts`:**
- (#6) sheet: `davet_gonderildi` → "Portala davet et" KAPALI + `davet.bekliyor` yardımcı metni (çocuk kartındaki "Davet bekliyor" rozetiyle tutarlı;
  `davet_zaten_var` artık UI'da tetiklenmez).
- (#3) telefon hücreleri `formatPhoneTR` ile (veli listesi, kişi listesi, sheet iletişim).
- (#8) kişiler süzgeç şeridi mobilde tam genişlik (veli şeridiyle aynı sınıflar).
- (#9) `cocuk-bagla-dialog.test.tsx` +1 pozitif `aramaSonucYok`; (#10) `veli-duzenle-dialog.tsx` yorum düzeltmesi.
- e2e: sınıf süzgeci adımı (bağlamadan sonra sınıf seçilince satırın çocuk sütunu TÜM çocukları gösterir) + sekme sayacı assert'i.
**Kabul:** ilgili vitest dosyaları + bekçiler yeşil; `tsc`/lint; Opus `build` + `check:bundle` + e2e `veliler`; `git diff --name-only` yalnız kapsam.
Fable: tam kapı (vitest, pgTAP gerekmez — SQL yok, e2e üçlü), commit'ler, rapor 69 §5 güncellemesi (kapanan kalemler), push + CI.

> **F2 KAPANDI 2026-09-18 — koşu `wf_1bbba5d9-030` (4 ajan, ≈ 0,72 M token, 32,5 dk, kabul tur 0). Commit `067883de`.** Fable kapısı: TAM vitest
> **355 / 6460** · `tsc` · lint · build · bundle 247,84 KB · e2e **4 / 4** (18,2 s). Opus DÜŞÜK ×2 bilgi (fake timer yerine `findByText`; e2e sınıf
> adımı aramayı temizler). Rapor 69 §5 #1-#6, #8-#10 KAPANDI; teknik-mimari §7.2x güncellendi. Sıradaki: G69 (8.6) Dalga A.
