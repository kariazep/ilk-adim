# G26 — KVKK Bölüm 2: Maskeleme denetim raporu

> **REVİZYON ŞERHİ 2026-08-21:** Başlıktaki tarih `2026-08-18` yazıyordu; raporun commit'i
> `b702cb8` (2026-08-17) olduğu için `2026-08-17` olarak düzeltildi. Gövdedeki `.superpowers/…`
> yolları yerel SDD defterine aittir — repoya dahil değildir. Başka hiçbir satır DEĞİŞMEDİ.

Tarih: 2026-08-17 · Dal: `feat/g26-kvkk-duzeltmeleri` (Bölüm 1 ucu `37536b0` üzerine
açıldı, bu tur Bölüm 1'in yerel commit'leri üzerine working tree'de) · Kart:
`docs/gorev-kartlari/G26-kvkk-duzeltmeleri.md` → yalnız **"2. MASKELEME (Yüksek)"**
bölümü · Kaynak denetim: `docs/audit/08-kvkk-envanteri.md` §3 (Maskeleme durumu) +
§5 (Bulgu listesi, özellikle #5/#17/#19).

Bu kart kod ÜRETMEZ — yalnız bu raporu ve `apps/web/tests/shared/mask.test.ts`
dosyasının 2. satırındaki tek yorumu ("G26 Bölüm 1 Görev S1" → "G26 Bölüm 2 Görev
S1") düzeltir; **commit atmaz** (orkestrasyon atacak). Bölüm 2'nin S1-S6
görevlerinin kod değişiklikleri bu kart açıldığında working tree'de zaten
commit'lenmemiş duruyordu — bu rapor o değişiklikleri denetler, üretmez.

## 1. Özet

G26 görev kartının 7 başlığından **yalnız 2. MASKELEME** bu turda kapandı.
**3-7 (sızıntı, rıza, saklama, veri sahibi hakları, erişim logu) KAPSAM DIŞI ve
KULLANICI ONAYI BEKLİYOR** — kart "her önem seviyesi bitince dur, rapor ver, devam
onayı al" diyor.

Kapanan G08 bulguları:

- **#17** — Reddedilen (rejected) ek/acil kişi kayıtlarında telefon artık maskeli
  (`kisiler-bolumu.tsx:409-411`); onaylı/bekleyen kayıtlarda tam telefon DEĞİŞMEDİ.
- **#19** — Öğretmenin kendi işiyle ilgisi olmayan personelin telefon/e-postasını
  görmesi artık ürün kararıyla belgelendi: teacher maskeli-ama-reveal-yok,
  owner/admin maskeli+reveal (`personel-listesi.tsx:211-249`).
- **§3.1 son satırı** — `packages/shared`'da ortak bir mask/redact yardımcısı
  yokluğu (altyapı eksiği) — `packages/shared/src/mask.ts` ile kapandı.
- **+ denetimde olmayan yeni bir kanal** — inceleme turunda bulundu: "Metin
  Kopyala" (pano) toplu evrak raporu (`documents/messages.ts`'in
  `buildTopluRaporMetni`'si) basılı çıktı maskeliyken ham telefon taşıyordu; S6'da
  kapatıldı (bkz. §4, §8 Ö4).

## 2. Kapanış sayıları (gerçek koşu)

Aşağıdaki `lint`/`typecheck`/`test`/`build`/`check:bundle` komutları bu raporun
hazırlığında **bizzat çalıştırıldı**, çıktıları birebir yapıştırılmıştır. pgTAP
satırı Bölüm 1'deki AYNI ortam kısıtı yüzünden (depo kökünde `npx supabase start`
Hyper-V ayrılmış-port çakışmasına düşüyor) scratchpad'e alınan bağımsız bir
kopyayla (55xxx port aralığı) inceleme turunda doğrulanmış rakamlardır — depodaki
`supabase/config.toml`'a dokunulmadı, bu rapor için tekrar çalıştırılmadı; kart
açıkça bu sayıları **aynen kullan** diyor.

```
$ cd apps/web && npm run lint
> @anaokulu/web@0.0.1 lint
> eslint .
(sıfır çıktı, exit 0 — temiz)

$ cd apps/web && npm run typecheck
> @anaokulu/web@0.0.1 typecheck
> tsc --noEmit
(sıfır çıktı, exit 0 — temiz)

$ cd apps/web && npm run test
> @anaokulu/web@0.0.1 test
> vitest run
 Test Files  184 passed (184)
      Tests  3166 passed (3166)
   Duration  48.19s

$ cd apps/web && npm run build
> tsc --noEmit && vite build
✓ built in 578ms
(bilinen büyük-chunk uyarısı — G19'dan beri borç, bu dalın ürettiği bir hata DEĞİL)

$ cd apps/web && npm run check:bundle
=== Bundle Boyut Bütçesi (ilk yükleme JS: entry + modulepreload) ===
  Toplam (ilk yükleme) : 259.39 KB
  Bütçe                : 260.00 KB
[check-bundle-budget] BAŞARILI: ilk yükleme JS toplam gzip boyutu (259.39 KB) bütçe içinde (<= 260.00 KB).
```

**pgTAP (scratchpad yöntemi, Bölüm 1'in AYNI 55xxx port ortamı, koşu sonrası
`--no-backup` + artık silindi):**

```
$ npx supabase test db   (scratchpad kopyası)
  /…/69_g26_maskeleme_log.sql ................. ok
  All tests successful.
  Files=69, Tests=2750
  Result: PASS
```

`Tests=2750` = Bölüm 1 ucu `2733` **+ 17** — kaynak `69_g26_maskeleme_log.sql:3`
(`select plan(17);`, bizzat okunarak doğrulandı) ve dosyanın 17 numaralı son
assert'i (`:167-168`, `finish()` öncesi) bu sayıyı kilitler.

**Bundle payı:** `259.39 / 260.00 KB`, **boşluk 0.61 KB**. Bölüm 1'in aksine bu
turda `apps/web/` dosyaları DEĞİŞTİ (5 yeni bileşen/dosya + 5 ekran wiring'i) —
bütçe hâlâ içeride ama boşluk Bölüm 1'deki "hiç ölçülmedi" durumundan farklı
olarak burada gerçekten daraldı (`check:bundle`'ın kendi çıktısı yukarıda).

**Görev başına dosya/test/assert katkısı (kod yorumlarındaki "G26 Bölüm 2 Görev
Sx" etiketleri taranarak doğrulandı — `grep -rl "Görev S1\|S2\|S4\|S5\|S6"`):**

| Görev | Dosya (YENİ/değişen) | İçerik | Test/assert |
|---|---|---|---|
| **S1** | `packages/shared/src/mask.ts` (YENİ, 96 satır) | 5 saf fonksiyon: `maskeleTC`/`maskeleTelefon`/`maskeleIBAN`/`maskeleAdres`/`maskeleEposta` | `apps/web/tests/shared/mask.test.ts` (YENİ, 212 satır) — **47 test** (`grep -c "it("`) |
| **S2** | `supabase/migrations/20260818130000_g26_maskeleme_log.sql` (YENİ, 107 satır, `log_pii_view` DEFINER RPC) + `packages/shared/src/audit-actions.ts` (+13 satır, `'pii.viewed'` anahtarı, satır 290) | Reveal (tam değer görüntüleme) denetim izi altyapısı | `supabase/tests/database/69_g26_maskeleme_log.sql` (YENİ, 171 satır) — **plan(17), 17 assert** |
| **S3** | **kod yorumlarında iz bulunamadı** — bkz. §4 not | — | — |
| **S4** | `routes/children/index.tsx` (+28/-2), `muhasebe-liste.tsx` (+44/-4), `personel-listesi.tsx` (+55/-2), `kisiler-bolumu.tsx` (+10/-3), `evrak-ozet.tsx` (kısmi, maskeleme satırı) | 5 ekranda liste görünümü varsayılan maskeli | `children-list.test.tsx` (+108/-2), `staff.test.tsx` (+75), `children-kisiler.test.tsx` (+30) içindeki yeni `it()` blokları (bazıları S5 fail-closed testiyle karışık — bkz. not altta) |
| **S5** | `components/ui/maskeli-deger.tsx` (YENİ, 103 satır, `MaskeliDeger` bileşeni), `features/privacy/reveal-api.ts` (YENİ, 38 satır, `logPiiView`), `features/privacy/reveal-messages.ts` (YENİ, 20 satır, `MASKELEME_METIN`), `routes/dev/showcase/maskeli-deger-section.tsx` (YENİ) + `showcase.tsx` kayıt (+2) | Göster/Gizle kontrollü bileşen + galeri | `apps/web/tests/ui/maskeli-deger.test.tsx` (YENİ, 99 satır) — **8 test**; ayrıca `children-list.test.tsx`'teki fail-closed entegrasyon testi (S5 Ö10 etiketli) |
| **S6** | `features/documents/messages.ts` (+10/-1) — `buildTopluRaporMetni`'de pano metni maskelemesi (Ö4 düzeltmesi) | inceleme turunda bulunan pano kanalı kapatıldı | `print-alanlari.test.tsx` (+47/-0) — **2 yeni test** (basılı tablo + "Metin Kopyala" panosu) |

**Not (S3):** `grep -rln "Görev S3"` working tree genelinde **sıfır eşleşme**
döndürdü — S1/S2/S4/S5/S6'nın hepsi en az bir dosyada kendini açıkça etiketlerken
S3'ün koda dair bir izi yok. Bölüm 1'in aksine (`.superpowers/sdd/g26-bolum1-erisim/
task-1..5-brief.md`), Bölüm 2 için depoda ayrı görev-kartı dosyaları da yok — bu
Sonnet katmanında S3'ün içeriği/kapsamı DOĞRULANAMADI, uydurulmadı; olduğu gibi
not düşülüyor.

## 3. Görev kartı Bölüm 2 maddelerinin karşılanma durumu

| Kart maddesi | Durum | Kanıt |
|---|---|---|
| maskeleTC/maskeleTelefon/maskeleIBAN/maskeleAdres | ✅ (+`maskeleEposta` eklendi) | `packages/shared/src/mask.ts:36` (TC), `:47` (Telefon), `:59` (IBAN), `:75` (Adres), `:85` (Eposta); `maskeleTC` SQL emsaliyle **birebir**: `20260813120000_g21_sofor_rpc.sql:84-85` (`case when d.national_id is null then null else substr(d.national_id,1,3) \|\| '*****' \|\| right(d.national_id,2) end`) — biçim tablosu aşağıda |
| Liste/tablo görünümlerinde varsayılan maskeli | ✅ 5 nokta | `routes/children/index.tsx:445` (Çocuklar listesi, telefon), `muhasebe-liste.tsx:108-129` (Muhasebe dar liste, telefon+e-posta), `personel-listesi.tsx:211-249` (Personel Listesi, telefon+e-posta, canManage dallı), `kisiler-bolumu.tsx:409-411` (yalnız `rejected` kayıt, telefon), `evrak-ozet.tsx:295` (toplu basılı rapor, telefon) |
| Tam değer yalnız yetkili rol + tekil kayıt görünümünde | ✅ | Tekil görünümler (çocuk detayı Veliler sekmesi, veli portalı, şoför/sağlık ekranları) **değişmedi** (bu turda dokunulmadı); listelerde reveal `log_pii_view`'in rol kapısına bağlı (`20260818130000_g26_maskeleme_log.sql:64-73`) |
| Tam değer görüntülemeyi logla | ✅ | `log_pii_view` DEFINER RPC + `audit_log.action='pii.viewed'` (`packages/shared/src/audit-actions.ts:290`), diff yalnız `{entity_type, field}` — `69_g26_maskeleme_log.sql:149-157` (`results_eq`) bunu kilitliyor |
| Dışa aktarma çıktılarında varsayılan maskeli; maskesiz çıktı ayrı yetki + ayrı log | ✅ **gerekçeli** | Basılı toplu evrak raporu (`evrak-ozet.tsx:295`) + pano metni (`documents/messages.ts:334`) maskeli; Excel kanallarının hiçbirinde veli telefonu **yok** (`evrak-ozet.tsx:80-93` EXCEL_KOLONLARI: ad/grup/eksik-sayısı/eksik-liste — telefon kolonu yok; sağlık Excel'i `saglik-istatistik.tsx:111-119` — ad/grup/şube/alerji/hastalık/diyet/diğer, telefon yok; şoför Excel'i `sofor-ozet-kartlari.tsx:49` `nationalIdMasked` kullanır, ham TC hiç yok). **Maskesiz toplu çıktı hiç ÜRETİLMEDİĞİ için** ayrı yetki/ayrı log gereksiz — yeni bir yetki anahtarı icat edilmedi. Tek istisna Tekil (N=1) `tebligat-modal.tsx:115` kanalı, bilinçli olarak maskesiz kaldı (bkz. §6) |

## 4. Bölüm 2'de yapılanlar (S1-S6)

**S1 — Merkezi maskeleme fonksiyonları** (`packages/shared/src/mask.ts`): 5 saf
fonksiyon, hepsi `null`/`undefined`/boş-string/yalnız-boşluk girdide `''` döner.
Biçim tablosu:

| Fonksiyon | Kural | Örnek (dosya:satır, `mask.test.ts`'ten doğrulandı) |
|---|---|---|
| `maskeleTC` | 11 hane değilse tam maske; 11 ise ilk3+`*****`+son2 (SQL emsaliyle birebir) | `'12345678901'` → `'123*****01'` (`mask.test.ts:27`) |
| `maskeleTelefon` | 4 haneden az ise tam maske; aksi halde son2 hane + geri kalan yıldız | `'0532 111 22 33'` → `'*********33'` (`:70`) |
| `maskeleIBAN` | 8 karakterden kısaysa tam maske; aksi halde ilk4+yıldız+son4, büyük harf+boşluksuz normalize | `'TR330006100519786457841326'` → `'TR33******************1326'` (`:113`) |
| `maskeleAdres` | HER ZAMAN sabit 8 yıldız (uzunluk bile sızmaz) | `'Atatürk Cd. No:5 Kadıköy'` → `'********'` (`:152`) |
| `maskeleEposta` | `@` yoksa/uçtaysa tam maske (8 yıldız); aksi halde yerel kısmın ilk harfi + yıldız + değişmeyen alan adı | `'ayse.yilmaz@ornek.com'` → `'a**********@ornek.com'` (`:189`) |

**S2 — Reveal log altyapısı** (`20260818130000_g26_maskeleme_log.sql`):
`log_pii_view(p_org, p_entity_type, p_entity_id, p_field)` DEFINER RPC'si, kapı
sırası KESİN: (1) kapalı girdi listesi (`child`→`guardian_phone`/`guardian_email`,
`staff_member`→`phone`/`email`, başkası `gecersiz_girdi`) → (2) rol kapısı
(`child` için `org.staff` VEYA `children.finance`; `staff_member` için yalnız
`staff.manage`, satır 64-73) → (3) satır guard'ı (org korelasyonu, çapraz-org
erken `yetkisiz`) → (4) `audit_log`'a `'pii.viewed'` insert, diff YALNIZ
`{entity_type, field}`. `driver.national_id_viewed`'in (`audit-actions.ts:195`)
GENELLEŞTİRİLMİŞ hâlidir. pgTAP (`69_g26_maskeleme_log.sql`) 17 assert: 3 pozitif
+ sayaç eşi (assert 1-6), 4 negatif rol/satır-guard'ı + sayaç sıfır kanıtı
(7-11, teacher69'un staff_member reddi assert 8), 2 negatif kapalı-girdi (12-13),
1 veri-minimizasyonu çapası (14), 3 ACL kilidi (15-17).

**S4 — Ekran wiring'i (5 madde):**
- (a) `routes/children/index.tsx:436-455` — Çocuklar listesi birincil veli
  telefonu varsayılan maskeli, `MaskeliDeger` + `logPiiView(orgId,'child',
  child.id,'guardian_phone')`.
- (b) `muhasebe-liste.tsx:86-133` — Muhasebe dar listesi telefon VE e-posta
  (bu ekran muhasebenin TEK öğrenci görünümü, tekil kayıt muafiyeti burada
  reveal'a dönüşür).
- (c) `personel-listesi.tsx:192-249` — Personel Listesi; `canManage` (owner/
  admin) `MaskeliDeger` + reveal görür, `canManage=false` (teacher) düz maskeli
  `<span>` (reveal YOK) — bulgu #19 ürün kararının UI kilidi.
- (d) `kisiler-bolumu.tsx:404-411` — yalnız `rejected` durumundaki kayıt maskeli
  metin (reveal YOK, terminal kayıt); `approved`/`pending` DEĞİŞMEDİ.
- (e) `evrak-ozet.tsx:289-295` — toplu basılı rapor veli telefonu varsayılan
  maskeli, reveal YOK (N öğrencilik toplu çıktı, tekil hedef değil).

**S5 — `MaskeliDeger` bileşeni + reveal API** (`components/ui/maskeli-deger.tsx`,
`features/privacy/reveal-api.ts`, `features/privacy/reveal-messages.ts`,
`routes/dev/showcase/maskeli-deger-section.tsx`): saf sunum bileşeni, `onGoster`
`Promise` reddederse `acik` state'i `false` kalır (fail-closed), `onGoster`
verilmezse buton HİÇ render edilmez (§ aşağıda Ö1), `degerClassName`
verilmezse iç `<span>` sınıfsız (Ö2). Galeri 4 durum gösterir (Kapalı→Açık /
Bekleyen-yükleniyor / Hata / Boş değer — `maskeli-deger-section.tsx:64-131`).

**S6 — inceleme turu bulgusu, pano kanalı** (`documents/messages.ts:319-340`):
`buildTopluRaporMetni` (evrak-ozet.tsx'in "Metin Kopyala" düğmesinin panoya
yazdığı düz-metin raporu) S4(e)'nin basılı tabloyla AYNI veriyi taşıyan
İKİZİYDİ ama telefon maskelenmemişti — satır 334'te `maskeleTelefon` eklendi.

**S5/S6 inceleme turu düzeltmeleri (Ö1-Ö4, `apps/web/tests/ui/maskeli-deger.test.tsx`
ve ilgili yorumlardan doğrulandı):**
- **Ö1 (log'suz reveal kaçak yolu)** — `MaskeliDeger`'in eski davranışı
  `onGoster` verilmeden de tıklamayla değeri açıyordu; düzeltme: `onGoster` YOKSA
  buton HİÇ render edilmez (`maskeli-deger.tsx:19,86`; test:
  `maskeli-deger.test.tsx:84-90`).
- **Ö2 (tipografi regresyonu)** — iç `<span>` önceden sabit bir sınıf
  taşıyordu; düzeltme: `degerClassName` verilmezse sınıfsız, ebeveyn tipografisini
  miras alır (`maskeli-deger.tsx:28-30,85`; test: `:92-98`).
- **Ö3 (aria tekrarı)** — `gosterAria`/`gizleAria` önceden alan-bazlıydı (aynı
  listede birden çok satır aynı etiketi paylaşıyordu); düzeltme: satır-bazlı,
  `kayit` (ad/soyad) parametresi etikete ön ek olur (`reveal-messages.ts:9-18`;
  kullanım: `muhasebe-liste.tsx:115-116,127-128`).
- **Ö4 (pano kanalı)** — yukarıda S6.

## 5. Karar kaydı

- **K1** Bulgu #5 (print-area karışması) **kod işi gerektirmedi** — G19 Görev
  1'de kapanmış, bu turda **doğrulandı**: `saglik-istatistik.tsx:127` (state
  bildirimi) + `:294-295` (koşullu render, `print:hidden` div'in KARDEŞİ) ·
  `evrak-ozet.tsx:98` (state) + `:214-215` (koşullu render) · `saglik-tablosu.
  tsx:111-124` (`printChildId` her yazdırma sonrası sıfırlanıyor). Aynı desen
  (tetikle → render → `window.print()` → state sıfırla → unmount) repo genelinde
  tutarlı — referans örneği `routes/children/index.tsx:145-167` (acil durum
  listesi yazdırma effect'i). `window.onafterprint` gerekmedi, repo zaten state-
  sıfırlama kalıbı kullanıyor.
- **K2** Toplu çıktı **loglanmıyor** — çıktı maskeli olduğu için ifşa yok;
  `communication_logs.log_type` genişletmesi kapsam dışı bir yazma yüzeyi açardı;
  genel okuma/çıktı loglaması G08 bulgu #6 = **Bölüm 7**'nin konusu.
- **K3** Bulgu #19 ürün kararı: teacher maskeli **ama reveal YOK**, owner/admin
  maskeli + reveal. İki kilit: UI (`personel-listesi.tsx:214-227` telefon,
  `:233-246` e-posta — `canManage` dallı ternary) + DB (`log_pii_view`'ın
  `staff_member` dalı yalnız `staff.manage`'e açık, `20260818130000:69-72`;
  pgTAP çapası `69_g26_maskeleme_log.sql:105-109` assert 8, "teacher69 staff_
  member rol kapisinda yetkisiz duser").
- **K4** Reveal log'u `driver.national_id_viewed`'in (`audit-actions.ts:195`)
  genelleştirilmesidir; `pii.viewed` (`:290`) tek anahtar + SQL'de kapalı
  entity/field listesi (`20260818130000:57-62`) — serbest metin action yasağı
  korunur.

## 6. Bilinçli istisnalar (maskelenmeyen yüzeyler)

- **Acil Durum Listesi çıktısı** (`routes/children/index.tsx:532`,
  `AcilDurumListesiYazdirmaAlani`) toplu basılı çıktıda **TAM** acil-kişi
  telefonu basar. **Doğru**: listenin amacı acil durumda aramaktır, maskeli
  numara işlevi yok eder. "Toplu çıktılar varsayılan maskeli" kuralının **açık
  istisnası**.
- **Tebligat yazısı** (`tebligat-modal.tsx:115`) N=1 tekil hedef → maskesiz
  kalır (hem modal içi görünüm hem `buildTebligatMetni`'nin ürettiği kopyala/
  yazdır metni).
- **Tekil kayıt görünümleri** (çocuk detayı, veli portalı, şoför detayı, sağlık
  ekranları) — kart kuralının kendisi ("tam değer … tekil kayıt görünümünde"),
  bu turda hiçbiri değiştirilmedi.
- **Onaylı/bekleyen ek-kişi kayıtları** (`kisiler-bolumu.tsx:409-411`) — teslim/acil
  arama gerekliliği; yalnız `rejected` maskelendi.

## 7. Mimari sınır (DEVİR — bu turda çözülmedi)

**Kritik dürüstlük maddesi:** veli/personel telefonunda ham değer PostgREST'ten
istemciye **zaten geliyor**; buradaki maskeleme **görsel**, reveal log'u
**beyan/iz** kaydıdır — teknik bir erişim kapısı DEĞİLDİR. `packages/shared/
src/mask.ts:5-15` başlık yorumu bunu AÇIKÇA yazıyor ("Bu modül asla bir yetki
kontrolü YERİNE GEÇMEZ"). Gerçek kapı emsali repoda var: `get_drivers`
(`20260813120000_g21_sofor_rpc.sql:44-50,84-85`) ham TC'yi istemciye **hiç
göndermez** (kolon-grant kapalı + SQL maskesi, `guardians.national_id`/
`payments.note` için de G26 Bölüm 1'de aynı desen `20260818120000_g26_
kolon_sigortalari.sql`'de uygulandı — ama `guardians.phone`/`staff_members.
phone` bu desenin DIŞINDA kaldı). Aynı modelin `guardians.phone`/`staff_
members.phone`'a uygulanması **ayrı bir görevin** konusudur (RPC + kolon-grant
+ liste sorgularının yeniden yazımı) — bu tur yalnız görsel katmanı ve
beyan/iz kaydını kurdu.

## 8. Açık maddeler / notlar

- **N1 (Ö8 — bu turda düzeltilmedi, açık madde)** `maskeleEposta` alan adını
  korur, aynı satırda ad-soyad tam görünür → kurumsal e-posta şemalarında değer
  yeniden kurulabilir (`Ayşe Yılmaz` + `a**********@ornek.com`). Görsel
  maskelemenin doğal sınırı, §7 ile aynı kök neden.
- **N2 (Ö6 — bilinçli kart kararı, düzeltilmedi)** `log_pii_view`'de girdi
  doğrulaması rol kapısından **önce** çalışıyor (`20260818130000_g26_
  maskeleme_log.sql:57-73` — kapalı girdi listesi 57-62, rol kapısı 64-73) →
  kapalı listenin şekli (hangi entity_type/field kombinasyonlarının geçerli
  olduğu) yetkisiz çağırana `gecersiz_girdi` hatasıyla sızabilir. Etki düşük —
  bu liste zaten istemci JS paketinde açık (`reveal-api.ts:22-23`,
  `PiiEntityType`/`PiiField` union'ları); ileride rol kontrolünü girdi
  kontrolünün önüne almak isteniyorsa ayrı bir düzeltme gerekir.
- **N3 (Ö7 — pgTAP kapsam boşluğu)** `69_g26_maskeleme_log.sql`'de "hiç üye
  olmadığı org id'siyle çağrı" negatifi (kullanıcının HİÇBİR org'a üye olmadığı
  bir `p_org` ile çağrı) ayrıca test edilmiyor; mevcut mantık `current_role`
  boş dönüp `''`e coalesce olarak (`:52`) her rol kontrolünü otomatik
  reddediyor, ama bunu doğrulayan bağımsız bir assert çapası yok.
- **N4** 🔒 **Canlı duman (kullanıcıda):** iki temada (açık/koyu) Çocuklar /
  Muhasebe / Personel listelerinde Göster/Gizle turu; ekran okuyucuyla satır-
  bazlı aria etiketinin (Ö3) okunuşu; `/documents` "Raporu Yazdır" **ve** "Metin
  Kopyala" çıktılarında maskeli telefon; `/dev/showcase` "Maskeli Değer (G26)"
  bölümünün 4 durumu (`maskeli-deger-section.tsx:64-131`: Kapalı→Açık / Bekleyen
  / Hata / Boş değer).
- **N5** 🔒 Push/PR kararı kullanıcıda; ⚠ `g09` hotfix hâlâ push bekliyor;
  merge sırası G22→G23→G24→G25→G26.

## 9. Kapsam dışı bulgular

- `teknik-mimari.md` §7.2c audit-action listesi **G21-G25 anahtarlarıyla senkron
  değil** (`driver.*`, `child_guardian.court_document_updated`, `bulletin.*`,
  `attendance_alert.*`, `member.2fa_*` eksik); `packages/shared/src/audit-
  actions.ts` bunları taşıyor. Bu turda `pii.viewed` eklendi
  (`teknik-mimari.md:1227-1235`, REVİZYON 2026-08-18 notu), **eski eksikler
  düzeltilmedi** — ayrı bir dokümantasyon-senkron görevi (not zaten
  `teknik-mimari.md:1232-1235`'te düşülmüş durumda).
- `supabase/tests/database/` numaralandırmasında `53_*` **atlanmış** (G21
  öncesinden gelen tarihsel boşluk, G26'nın işi değil — bu tur `69_*` ekledi,
  boşluğu değiştirmedi).
- **S3'ün kod tabanında iz bırakmaması** (bkz. §2 not) — bu bir "bulgu"
  değil, bu Sonnet katmanının kendi görev sınırları içinde doğrulayamadığı bir
  boşluktur; kapsam dışı olarak yalnız burada not düşülüyor.

## 10. Kapanış kontrol listesi

- [x] Kart Bölüm 2'nin 5 maddesi karşılandı (§3 tablosu — hepsi ✅)
- [x] `npm run build` hatasız (`✓ built in 578ms`, bilinen büyük-chunk uyarısı
      dışında hata yok)
- [x] `npm run lint` + `npm run typecheck` temiz (sıfır çıktı, exit 0)
- [x] Maskeleme merkezi fonksiyonlar (`@shared/mask`) üzerinden yapılıyor —
      hiçbir ekranda yerel/tekrarlanan bir maskeleme mantığı yok (5 ekranın
      hepsi `packages/shared/src/mask.ts`'i import ediyor)
- [x] Bundle bütçesi içinde: `259.39 / 260.00 KB`, boşluk `0.61 KB`
- [x] `npm run test` yeşil: **184 dosya / 3166 test**
- [x] pgTAP yeşil (inceleme turu, scratchpad): **Files=69, Tests=2750** (2733+17)
- [x] `apps/web/tests/shared/mask.test.ts:2` yorumu düzeltildi ("Bölüm 1" →
      "Bölüm 2"); `supabase/` altında G26 Bölüm 1'in kendi 4 dosyasındaki
      (`20260818100000/110000/120000_g26_*.sql` + `68_g26_erisim_grant.sql`)
      doğru "Bölüm 1" başlıklarına DOKUNULMADI (`grep -rn "Bölüm 1" supabase/`
      bu 4 dosyada 5 satır + G26 ile ilgisiz `20260812150000_g20_lokasyon_
      nakil.sql`'de kendi "Bölüm 1"ine [transfer_child fonksiyonu] ait 2 satır
      daha döndürüyor — toplam 7 eşleşme, hiçbirine dokunulmadı)
- [ ] **Rapor kullanıcıya sunuldu → ONAY BEKLE, Bölüm 3'e (sızıntı kapatma)
      GEÇME**

*Rapor: G26 Bölüm 2 (Maskeleme) kapanış kartı S7 · Uygulayan: Sonnet (üç
katmanlı protokol) · Kanıt biçimi: dosya:satır + gerçek komut çıktısı — her
dosya:satır referansı bu raporun hazırlığında ayrıca açılıp doğrulandı, kapanış
kartındaki bazı satır numaraları (ör. `muhasebe-liste.tsx`, `personel-listesi.
tsx`, `evrak-ozet.tsx`, `routes/children/index.tsx`'teki birkaç referans)
inceleme turundan sonraki S5/S6 düzeltmeleriyle kaymıştı, bu raporda güncel
satır numaralarıyla düzeltilmiştir. Bu rapor `docs/audit/26-maskeleme.md`
olarak tek çıktıdır; `apps/web/src`, `packages/shared/src`, `supabase/`e
DOKUNULMADI (tek istisna: `apps/web/tests/shared/mask.test.ts`'teki 1 yorum
satırı).*
