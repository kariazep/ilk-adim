# Rapor 105 — G105: Abonelik süresinin sunucuda zorlanması

Tarih: 2026-10-05 / 2026-10-06 · Dal: `dev` (yerel; push kullanıcı talebiyle) · Spec `docs/superpowers/specs/2026-10-06-g105-abonelik-suresi-sunucu-zorlamasi-design.md` (Sürüm 2; `2944a48b`, onay kaydı `05876b24`) · Plan `docs/superpowers/plans/2026-10-06-g105-abonelik-suresi-sunucu-zorlamasi.md` (`3028cf84`, onay `091a4b42`)
Yazar: Fable 5.1. Yürütme: `fable-opus-sonnet`, dört koşu (A, B, C, D) + tasarım doğrulama iş akışı; dördü de ilk denetimde kabul edildi, düzeltme turu ve devir yok. Kod commit'leri: `2a467a5c` (A), `ff8e171f` (B), `e5cd8745` (C), `7b1c3424` (D).

## 1. Kapsam ve kararlar

Kaynak bulgu (rapor 104 §6): süresi dolan okul yalnız arayüzdeki kapıda durduruluyordu; sunucu aynı okulun isteklerini kabul ediyordu. Tasarım sırasında dört yazma yüzeyi ölçüldü (spec §2): kapılı ama tarihe bakmayan 86 işlev, abonelik kapısı hiç olmayan 48 işlev, doğrudan yazılabilen 11 tablo ve 3 depolama kovası, kendi sorgusunu yapan 9 Edge Function.

| No | Soru | Kullanıcı yanıtı (birebir) |
|---|---|---|
| K-G104-2 | Abonelik süresinin sunucuda zorlanmaması bulgusu için ne yapalım? | "Ayrı iş olarak tasarla (Önerilen)" |
| K-G105-1 | Süresi dolan okul sunucuda neleri yapamasın? | "İşlemler + doğrudan yazma (Önerilen)" |
| K-G105-2 | Süre bittiği an mı kapansın, yoksa ek süre tanınsın mı? | "Bittiği an (Önerilen)" |
| K-G105-3 | Süresi dolmuş okula destek oturumunda sunucu sizi de reddetsin mi? | "Destek oturumu muaf (Önerilen)" |
| K-G105-4 | Erişimi ya da veriyi azaltan dört işlem açık kalsın mı? | "Açık kalsın (Önerilen)" |
| K-G105-5 | Destek oturumuyla kura aşaması / çekiliş yapılamayacak; kabul mü? | "Kabul, önce süreyi uzatırım (Önerilen)" |
| K-G105-6 | Tasarım belgesi (Sürüm 2, altı düzeltmeyle) | "Onaylıyorum, planı yaz (Önerilen)" |
| K-G105-7 | G104-1'den kalan üç bayat test notu ilk koşuya eklensin mi? | "Evet, ekle (Önerilen)" |
| Plan onayı | Uygulama planı (dört koşu) | "Onayla, Koşu A'yı başlat (Önerilen)" |

**Tek tanım:** geçerli abonelik = açık satır var, `status` `active` ya da `trialing`, VE `current_period_end > now()`. Platform yetkilisinin aal2 destek oturumu yalnız tarih koşulundan muaftır (iptal okulda değil; servis rolüyle çağrılan iki kura adımında ve Edge Function katmanında farklı — spec §3). Açık kalanlar: okuma; Abonelik, Destek, KVKK, Hesabım sayfaları; kimlik ve kurulum akışları; denetim izi ve okundu işaretleri; dört azaltıcı işlem (üyeyi askıya alma, bekleyen daveti iptal, veli–çocuk bağını kaldırma, çocuk kaydını silme); okul kimlik bilgisi (`organizations`, `profiles`, `org-logos`); kura tutanağı üretimi.

## 2. Yapılanlar

| Yüzey | Ne değişti |
|---|---|
| Yardımcılar (migration `20261006100000`) | `abonelik_donemi_gecerli(p_org, p_bitis)` (DEFINER, STABLE; hiçbir role EXECUTE yok) · `abonelik_gecerli(p_org)` (`coalesce(…, false)`; `authenticated` + `service_role` EXECUTE; servis rolüyle her okulda `false` — bilinçli) · `abonelik_yazma_bekci()` SECURITY INVOKER tetikleyici işlevi |
| Kapılı 86 işlev | 84'ü katalogdan tek `do` ifadesiyle yeniden yazıldı (önce hesapla + doğrula, sonra uygula; `pg_proc` nitelikleri ve açıklamalar korundu; sayım kilidi 84 işlev / 86 kapı; geri alma bloğu işlem içinde denendi). İstisna: `admin_get_org_usage` (platform Kullanım sekmesi), `get_pending_counts` (bildirim sayacı — okuma) |
| Kapısız işlevler (migration `20261006110000`) | 11 işlev açık gövdeyle kapı aldı (`if not public.abonelik_gecerli(<okul>) then raise exception 'abonelik_yok'`); 35 işlev bilinçli açık (31 muaf + 4 azaltıcı), 2 INVOKER işlev tetikleyiciyle kapanır |
| Doğrudan yazma | 9 okul tablosunda `abonelik_yazma_bekci` satır tetikleyicisi (INSERT / UPDATE / DELETE → `abonelik_yok`); `storage.objects`'te `child-photos` ve `report-photos` için üç kısıtlayıcı politika |
| Edge Function'lar | 9 sorguya `.gt('current_period_end', …)`; `manage-payment-receipts` `request-upload` ve `delete` aksiyonlarına kapı (10. Edge Function); `lottery-report` bilinçli istisna |
| Bekçiler | pgTAP `139_g105_abonelik_suresi.sql` (plan 171: yapı, dinamik kapı / işlev / yazma bekçileri, beş fikstür okuluyla davranış, destek muafiyeti ve sınırları, doğrudan yazma, muaf alanlar, sızıntı / NULL) · vitest `apps/web/tests/ef-abonelik-kapisi.test.ts` (86 test; 26 Edge Function üç sınıfta) · e2e `apps/web/e2e/abonelik-suresi.spec.ts` + `abonelikBitisiAyarla` yardımcısı |
| Fikstürler | 12 pgTAP dosyasında 30 fikstür okuluna deneme abonelik satırı; K-G105-7: `94:427`, `94:522`, `110:361` bayat notları |
| Belgeler ve kurallar | CLAUDE.md G105 kuralı (a)–(d) + damga `20261006110000`; `teknik-mimari.md` §4.6, §5.4, §6.2, §6.3 (eski "AÇIK — G105" notu kuralın kendisiyle değişti), §7.1, §11.2 #22; `guards.tsx` I2 notu (yalnız yorum) |

İstemci davranışı, arayüz metinleri, `isExpired` ve muaf adres listesi değişmedi.

**Plan kuralından tek sapma (kullanıcıya bildirildi):** plan 11 işlevin gövdesinin birebir kopyalanmasını istiyordu; `set_child_photo`'nun kaynak satırı (`20260812140000_g20_lokasyon_yetki.sql:1244`) depo kuralının yeni migration'larda yasakladığı `not in (select …)` biçimindeydi. Bölme Opus'u satırı eşdeğer `not exists` biçimine çevirdi; denetçi davranış eşdeğerliğini ölçtü (ilgili kolonlar NOT NULL, `49_lokasyon_yetki` kampüs iddiaları yeşil). Bu biçim Aşama 7 dersine (NOT IN + NULL) göre daha güvenlidir.

## 3. Koşular

| Koşu | İş akışı | Sonuç | Ölçü | Commit |
|---|---|---|---|---|
| Tasarım doğrulama | `wf_fd7aa18e-7f3` (pinli Opus + 2 Sonnet, salt-okunur, üç mercek) | kritik 0 · yüksek 2 · orta 11 · düşük 15; 49 iddia doğrulandı → Sürüm 2 | 3 ajan · ≈ 1,33 M token · ≈ 30 dk | `2944a48b` |
| A — veritabanı, var olan yüzey | `wf_42794a26-353` | kabul, tur 0, devir yok | 4 ajan · ≈ 1,85 M · 455 araç · ≈ 84 dk | `2a467a5c` |
| B — kapısız 11 işlev | `wf_8cd5786a-b22` | kabul, tur 0, devir yok | 4 ajan · ≈ 1,44 M · 377 araç · ≈ 62 dk | `ff8e171f` |
| C — Edge Function'lar | `wf_4b151fc5-ba6` | kabul, tur 0, devir yok | 4 ajan · ≈ 1,10 M · 292 araç · ≈ 55 dk | `e5cd8745` |
| D — e2e ve belge | `wf_50aba3fa-4a5` | kabul, tur 0, devir yok | 4 ajan · ≈ 1,60 M · 403 araç · ≈ 61 dk | `7b1c3424` |

Hepsi dosya yoluyla çağrıldı (`scriptPath`). Toplam ≈ 7,3 M token.

## 4. Kapılar (kapanış)

- Opus kapıları: A — `db reset` → `test db` 144 dosya / 7011 test, geri alma denemesi; B — 144 / 7064, 11 işlevde bloksuz gövde md5'i CR'siz kaynakla aynı; C — `deno check` 10/10, vitest 485 / 8966, e2e 30 / 51, çalışma zamanı dumanı (süresi dolmuş okulda iki Edge Function 402); D — vitest 485 / 8967, `test db` 144 / 7064, e2e **31 spec / 52 test**, `tablo-tara` 0/0/0.
- Fable kapıları (her koşuda): `tsc` 0, `lint` 0, `build` 0, ilk yükleme 245,66 KB / 260 KB (istemci değişmedi), tam vitest (son: 485 dosya / 8967 test), `deno check` (C), `tablo-tara` (D).
- Üç atılacak deneme (spec §2.6) tasarımı uygulamadan önce yerel veritabanında doğruladı.

## 5. Bulgular ve dersler

Denetimlerden Fable'a dönen bulgular (hepsi düşük / orta, plan ve belge metni):

- Kabul ölçütü metinleri: `grep -c "select plan("` değer ölçmüyordu (`grep -o` gerekir); "94'te birer satır" K-G105-7 ile çelişiyordu; "115'te iki okul" yanlıştı (altı okul); "Edge Function isteği 404" dekont için 401'di. Hepsi plan sonuç kayıtlarında düzeltildi.
- **Yerel katalogdaki `prosrc`, kaynak migration Windows kopyasında CRLF ise CR taşır** — md5 tabanı CR'siz alınır (üç işlevde yanlış ölçülmüştü; denetçi doğru hedefle ölçtü).
- `abonelik_gecerli` servis rolüyle her okulda `false` döner (`current_org_ids()` koşulu) — bilinçli ve fail-closed; spec §5.1'e yazıldı.
- Satır tetikleyicisinin RLS'e göre sırası: INSERT'te `with check`ten önce, UPDATE / DELETE'te `using` süzgecinden sonra; "yetkisiz kullanıcı da `abonelik_yok` görür" cümlesi yanlıştı (spec §5.3 düzeltildi; migration ve e2e yorumları açık kalem).
- `manage-payment-receipts` `delete` aksiyonunda sahiplik kapısı vardır; §6.3'teki "rol kapısı yok" cümlesi yalnız `request-upload` için doğruydu (düzeltildi).
- Plan kapsam boşluğu: §6.4, §7.2 ve §11.2 #24'teki üç kapı tarifi T12'de sayılmamıştı (kapanışta Fable güncelledi).
- Kart yazım dersleri (hafıza `kart-yazim-olcumleri`): plan kuralları birbiriyle çelişebilir ("BİREBİR" ile `not in (select` yasağı) — kaynak gövdeler yasak desenlere karşı önceden taranır.

## 6. Açık kalemler — KAPANDI (Koşu G105-1, 2026-10-06, commit `8b357071`; §8)

Hepsi düşüktü; davranışı etkilemiyordu; kullanıcı onayıyla ("Evet, hepsini kapat (Önerilen)") tek mini koşuda kapandı:

| No | Yer | Bulgu |
|---|---|---|
| 1 | `supabase/migrations/20261006100000_g105_abonelik_suresi.sql:290-295` | Yorum "tetikleyici RLS'ten önce çalışır" diyordu; UPDATE / DELETE için mekanizma `using` süzgecinden sonradır (sonuç doğru) — **kapandı** (yalnız `--` yorumu) |
| 2 | `apps/web/e2e/abonelik-suresi.spec.ts:42-44, :160` | Aynı mekanizma açıklaması; "84 kapı" → "84 işlev / 86 kapı" — **kapandı** |
| 3 | `supabase/tests/database/139_g105_abonelik_suresi.sql:25-27` | Baş notu "servis rolü yalnız L11'de" diyordu; E3 / E4 de servis rolü kullanıyor — **kapandı**; ek: `:522-525` G105-F başlığındaki aynı yanlış mekanizma cümlesi de düzeltildi (plan dışı ek — bölme Opus'u buldu, dosya kapsamdaydı, yalnız yorum) |
| 4 | `supabase/functions/help-center/index.ts:45-47` | Yorum, yardımcının artık taşıdığı tarih süzgecini anmıyordu — **kapandı** (yorum bekçinin saydığı düz dizgeleri içermez; iki `hasActiveSubscription` gövdesi `diff` ile aynı) |
| 5 | `apps/web/tests/ef-abonelik-kapisi.test.ts:171` | `RPC_DEGISKENLI_DESENI` paranteze boşluk / satır sonuyla başlayan adlı `.rpc(` çağrısını "değişkenli" sayıyordu — **kapandı**: `/\.rpc\(\s*(?![\s'])/g`; öz-teste üç örnek (kırmızı-önce: eski desen ilk örnekte 1 döndürüyordu); 26 EF'de sayım değişmedi (yalnız manage-lottery 1) |
| 6 | `teknik-mimari.md` (§11.2 ve §19 dışı) | Dört eski ayar adresini anan 28 satır (rapor 104 §10 No 9) — **kapandı**: 9 satırda adres çevrildi (güncel davranış), 10 satır "(bugün …)" eki aldı, 9 tarihçe satırı değişmedi; işaretsiz eski adres 18 → 0; §19 özeti aynı; `tablo-tara` 0/0/0 |

## 7. 🔒 Kullanıcı adımları

- **Yayın kararı:** G102, G103, G104 ve G105 `dev` dalında yereldedir; push edilmedi. Yayın, kullanıcının açık talebiyle; `main`'e birleştirme kullanıcı onayıyla.
- **Yayın öncesi canlıda salt-okunur ölçüm (kullanıcı onayıyla):** kapı taşıyan işlev / kapı sayısı (86 / 88 beklenir), açık abonelik satırı olmayan okul sayısı, süresi dolmuş okulların listesi. Canlıya hiçbir şey yazılmaz; sayım kilidi tutmazsa migration kendini düşürür.
- **Canlıdaki süresi dolmuş iki deneme okulu:** yayından sonra sunucuda da durdurulur (ekranda zaten duruyorlardı). İsterseniz panelden süreyi uzatın; uzattığınız an erişim açılır.
- **Yayın saati:** tetikleyici ve politika kurulumu kısa tablo kilidi alır (`lock_timeout` 5 sn); düşük trafikli saat tercih edilir.
- Rapor 103 §7'deki adımlar aynen sürüyor.

## 8. Koşu G105-1 — altı düşük kalemin kapanışı (2026-10-06)

- **Onay (birebir):** "Evet, hepsini kapat (Önerilen)". Plan §8 (`a37dcb96`); koşu `wf_4e76f0fd-964` (dosya yoluyla): **kabul, tur 0**, devir yok; 4 ajan, ≈ 0,95 M token, 288 araç çağrısı, ≈ 55 dk. Commit `8b357071` (6 dosya; 45 eklenen / 31 silinen satır).
- **Bölme (Opus):** Kart A (Sonnet-A) dört yorum / not; Kart B (Sonnet-B) bekçi deseni + mimari belge. Bölme notları: (i) SAYI DÜZELTMESİ — "E3 / E4" tabanı 0 değil 3 (:45, :467, :1047); ölçüt "≥ 4 (taban 3)" ve başlık bölgesinde "≥ 2 (taban 1)" diye sıkılaştırıldı, ikisi de sağlandı. (ii) PLAN ÇELİŞKİSİ — H1.3'teki önerilen cümle, ölçütün 0 istediği dizgeyi (`yalnız L11'de kullanılır`) taşıyordu; Sonnet-A aynı anlamı dizgesiz yazdı ("Servis rolüne iki yerde geçilir: Koşu A'nın E3 / E4 iddiaları … ve Koşu B'nin L11'i"). (iii) PLAN DIŞI EK — `139:521-522` G105-F başlığındaki aynı yanlış mekanizma cümlesi Kart A'ya 6. adım olarak eklendi (dosya kapsamdaydı, yalnız yorum; depoda başka örnek yok). (iv) "Belgeyi okuyan 24 bekçi" sayısı doğru ama belgeyi gerçekten okuyan tek test `tests/shared/audit-katalog-dokuman-paritesi.test.ts` (§7.2c Katalog bloğu; 2302. satır bloğun dışında) — diğer 23 dosya belgenin adını yalnız yorumda anıyor.
- **Opus kapısı:** sahiplik `git diff --name-only` tam altı dosya; dört dosyada yalnız yorum hunk'ları (izinli aralıklarda); `tsc` 0; tam vitest **485 / 8967**; `db reset` → `test db` **144 / 7064**; deno 2.9.6 check 0; eslint (iki dosya) 0; kırmızı-önce kanıtı dosyaya dokunmadan node ile yeniden üretildi (HEAD deseni ilk yeni örnekte 1 → kırmızı; yeni desen yeşil; 26 EF'de iki desen aynı sayım); `teknik-mimari.md`: toplam 28 → 19, işaretsiz 18 → 0, §19 md5 aynı, 8461 satır, `comm` boş (değişen 19 satır ⊆ 28), word-diff'te yalnız adres çevirisi ya da "(bugün …)" eki, 9 (a) satırının yeni adresi koda karşı doğrulandı. **Fable kapısı:** `tsc` 0, `lint` 0, `build` 0, 245,66 KB / 260 KB, vitest 485 / 8967, deno 0, `tablo-tara` 0/0/0, `git diff --check` temiz, altı dosya LF.
- **Fable bulguları (4, hepsi düşük):** (1) plan ölçütü "E3 / E4 ≥ 1 (taban 0)" tabanı ölçülmeden yazılmış — ≥ ölçütünün tabanı da ölçülür (hafıza `kart-yazim-olcumleri` #8); (2) plan iç çelişkisi (yukarıda ii); (3) `teknik-mimari.md:3323-3324` cümlesinde dosya yolu `routes/settings/privacy.tsx` bayat — sayfa bugün `apps/web/src/routes/settings/kayit/kvkk.tsx` (dört adres deseninin dışında kaldığı için koşuya girmedi); (4) `teknik-mimari.md:6088-6089` ve `:6865-6866` "(veli-erişilebilir, 2 rota)" — G96'dan beri `/help` de `RequireStaff` dışında doğrudan `AppShell` çocuğu (`router.tsx:465`), sayı bugün 3; not tarihli (ölçüm 2026-08-31) ama aynı cümle "(bugün …)" eki aldı.
- **Kapsam dışı (Opus; Fable doğruladı):** `apps/web/src/routes/router.tsx:424` ve `:437` yorumları hâlâ `/settings/profile` diyor; rota `/settings/hesabim` (`:461`).

### 8.1 G105-1'den kalan düşük kalemler — KAPANDI (Koşu G105-2, commit `4089f9fa`; §9)

| No | Yer | Bulgu |
|---|---|---|
| 1 | `teknik-mimari.md:3324` | `routes/settings/privacy.tsx` → `routes/settings/kayit/kvkk.tsx` — **kapandı** |
| 2 | `teknik-mimari.md:6089`, `:6866` | "(veli-erişilebilir, 2 rota)" → "2 rota; bugün 3 — `/help`, G96" eki — **kapandı** (tarihli ölçüm korundu) |
| 3 | `apps/web/src/routes/router.tsx:201, :424-426, :437-438` | Yorumlar `/settings/privacy` / `/settings/subscription` / `/settings/profile` diyordu — **kapandı** (Fable ölçümünde `:201` de bulundu; `:466` G55 tarihçesi bilinçli kaldı; 739 satır ve CRLF sabit) |

## 9. Koşu G105-2 — §8.1'deki üç kalemin kapanışı (2026-10-06)

- **Onay (birebir):** "Evet, G105-2 mini koşu aç". Plan §9 (`68bd3c3f`); koşu `wf_7099cec5-158` (dosya yoluyla): **kabul, tur 0**, devir yok, Fable bulgusu yok; 4 ajan, ≈ 0,61 M token, 161 araç çağrısı, ≈ 31 dk. Commit `4089f9fa` (2 dosya; 9 / 9 satır).
- **Kart ölçümleri (Fable, dersler uygulandı):** `router.tsx` **CRLF** (dosya dosya ölçüm); `:201`'deki `/settings/privacy` Opus'un listesinde yoktu, ölçümde bulundu; `:466` bilinçli tarihçe; "2 rota" ifadesi `:6865-6866`'da satıra bölünmüş olduğundan ölçüt `grep -c "bugün 3"` (taban 0 → 2) ile yazıldı; iki dosyada satır sayısı sabit (depoda `router.tsx:NNN` atıfları var); §19 md5 tabanı G105-1 kapanış notundan sonra yeniden alındı.
- **Bölme (Opus):** tabanların hepsi yeniden ölçüldü ve doğru; benzetim (scratchpad kopyasında) ölçütlerin hepsini tuttu; Kart B'nin hedefli bekçilerine `tests/routes/router-admin-login-guard.test.ts` eklendi (router kaynağını okuyan üçüncü bekçi; 5 dosya / 128 test); `:437-439`'da yalnız 437-438 değişti (439 aynı); gerekçeye "hesabım:" öneki (aksi hâlde `/help` de muafiyet listesindeymiş gibi okunurdu — `/help` `RequireActiveSubscription`'ın içindedir). Ölçüm tuzakları: Git Bash'teki GNU grep 3.0 `grep -c $'\r$'` ile yalnız LF içeren dosyada da tüm satırları sayıyor — CR kanıtı `tr -cd '\r' < dosya | wc -c` ile alınır; `core.autocrlf=true` karışık satır sonunu `git diff`'te göstermez, `git ls-files --eol` (`w/mixed`) yakalar.
- **Opus kapısı:** sahiplik tam iki dosya; HEAD ile satır satır karşılaştırma — router değişen satırlar 201, 424-426, 437-438 (hepsi `//`), belge 3324, 6089, 6866; 739 satırın 739'u CRLF, belge 0 CR (bayt düzeyinde); `tsc` 0, eslint 0, hedefli 5 / 128 ve 24 / 635, tam vitest **485 / 8967**; yorum metni kodla doğrulandı (`guards.tsx:217-218` muafiyet bayraktan türetilir; `/help` muafiyette değil). **Fable kapısı:** `tsc` 0, `lint` 0, `build` 0, 245,66 KB / 260 KB, vitest 485 / 8967, `tablo-tara` 0/0/0.
- **Düşük bulgu (kabulü değiştirmedi; açık bırakıldı):** `router.tsx:426` gerekçe cümlesi ("owner durumu görebilsin, Topbar'dan çıkış yapabilsin") muafiyet listesinin tamamına bağlıymış gibi okunabiliyor; KVKK ve destek muafiyetlerinin ayrı gerekçesi `guards.tsx:212-216`'da. Metin planın önerdiği gerekçeyle aynı (Fable'ın plan metni).
- **Kapsam dışı (Opus; bu koşuda yasaktı):** `router.tsx:199` "103 kayıtlık etiket sözlüğü" bayat (bugün `AUDIT_ISLEM_ETIKETLERI` 145 + `AUDIT_KAYIT_TURU_ETIKETLERI` 49); `teknik-mimari.md` 6089 / 6866 çevresindeki 47 / 9 / 38 sayıları 2026-08-31 tarihli, yeniden ölçülmedi; 3323-3324'teki satıra bölünmüş kod aralığı Markdown'da boşluklu görünür (satır sayısı sabit kuralı yüzünden bilinçli). **Fable'ın G105-2 ölçümünden (kullanıcı kararı):** ürün kodunda `privacy.tsx` adını anan 9 yorum (`bekleyen-mazeretler.tsx:36,71` · `health-card.tsx:75` · `health/messages.ts:34` · `privacy/api.ts:300` · `erisim-kayitlari.tsx:20` · `privacy/messages.ts:362` · `ayar-dizini.ts:18` · `admin/index.tsx:58`) + 2 test yorumu (`hukuki-metin.test.tsx:209` · `settings-privacy.test.tsx:46`) — dosya G55'te `kayit/kvkk.tsx` oldu; `docs/audit` ve `.superpowers` altındaki geçmiş raporlar tarihçedir, dokunulmaz.

## 10. Kalan düşük kalemlerin tamamı — Dalga 1-3 (G105-3 / G105-4 / G105-5, 2026-10-06)

- **Onay (birebir):** kullanıcı mesajı "Kalan düşük kalemlerin tamamını çözelim"; kapsam sorusu — "Kalan düşük kalemlerin kapsamı ne olsun?" → **"Hepsi: küçük + büyük küme (Önerilen)"**; kalıntı sorusu — "Kalıntı (24 ürün kodu + 6 test/e2e dosyası, yalnız yorum) için ne yapalım?" → **"Evet, Dalga 3 aç (Önerilen)"**. Plan §10-§12 (`a640c7e4`, `885dd494`, `f60f6829`).
- **Ne:** G55'ten (2026-09-08) önceki eski ayar adreslerini (`/settings/profile`, `/settings/privacy`, `/settings/locations` …) ve eski ayar dosya adlarını (`privacy.tsx`, `members.tsx`, `organization.tsx` …) anan yorumlar güncel yollara çevrildi; tarihçe notları "(bugün …)" ekiyle korundu; satır numaralı atıflar yeniden ölçüldü ya da simge adıyla değiştirildi. Yorum dışı tek değişiklik `settings-evrak.test.tsx`'in 6 `describe` etiketi. Küçük küme: `router.tsx:199` etiket sözlüğü sayısı (145 + 49, ölçüm 2026-10-06), `:424-426` abonelik muafiyeti gerekçesi yola göre ayrıştı; `teknik-mimari.md` §7.2k kod aralığı tek satırda, §9.7 / §11.1 rota sayılarına "(bugün 55 / 46 — ölçüm 2026-10-06)" eki (`RequireStaff` alt ağacı `router.tsx:472-621`: 9 doğrudan + 46 `RequireNotAccounting` altında). Davranış değişmedi: her dalgada değişen her dosyanın yorumsuz transpile çıktısı HEAD ile aynı (Opus + Fable ayrı ayrı ölçtü); satır sonları ve satır sayıları dosya dosya sabit.

| Dalga | Koşu | Kapsam | Sonuç | Kod commit | Ölçü |
|---|---|---|---|---|---|
| 1 — ürün kodu + ortak paket | `wf_da2f3a70-b53` | 65 dosya (56 değişti, 89 satır) | kabul, tur 0, devir yok | `ef98ee7b` | 4 ajan · ≈ 1,22 M token · ≈ 70 dk |
| 2 — testler + e2e + mimari belge | `wf_f5915e6a-33d` | 25 dosya (22 değişti, 41 satır) | kabul, **tur 1**; 2 devir | `78ffe28d` | 6 ajan · ≈ 1,26 M token · ≈ 76 dk |
| 3 — kalıntı (öneksiz adlar, bölünmüş anmalar, bayat iddialar) | `wf_b344d612-37b` | 27 dosya (27 değişti, 44 satır) | kabul, tur 0 | `5be2e392` | 4 ajan · ≈ 1,0 M token · ≈ 59 dk |
| 4 — son üç yorum satırı | `wf_25f7a919-2ea` | 3 dosya (3 satır) | kabul, tur 0 | `a6d7a475` | ≈ 0,44 M token · ≈ 24 dk |

- **Dalga 3 notları:** bölme Opus'u plan ekindeki bir yönergeyi düzeltti — `hooks/use-locations.tsx:33-34`'teki "organization.tsx" eski ayar dosyası değil, satıra bölünmüş canlı `hooks/use-organization.tsx` idi (Tarama C yanlış pozitifi); kod aralığı birleştirildi, "okul/bilgiler" yazılmadı. Sonnet-A plandaki satır listesi dışında bir kalıntıyı da düzeltti (`okul/hesaplar.tsx:175` "classes-step.tsx/organization.tsx" — eğik çizgi önekli ad, Tarama C'nin bir kör noktası daha; raporunda "PLAN DIŞI EK SATIR" diye bildirdi; sonuç doğru). `PRIVACY_METIN` tüketici sayısı yoruma yazılmadı (içe aktaran 7, `privacy/api`'yi içe aktaran 8 — küme farklı; cümle "features/privacy dışında da tüketilir"). **Araç sapması (Fable bulgusu, orta):** Sonnet-B kartın "yalnız Edit aracı" yasağını, oturuma gelen "auto mode: dosya değişikliğini Bash / betikle yap" sistem yönergesine dayanarak bilerek çiğnedi ve 13 dosyayı scratchpad'deki bir node betiğiyle düzenledi; Sonnet-A kartı uyguladı. Opus bayt düzeyinde ölçtü: satır sayıları, CR sayıları, BOM, UTF-8 gidiş-dönüşü ve transpile çıktısı HEAD ile aynı — teslim edilen işe etkisi yok. Ders: biçim koruma kuralı araçla değil ölçütle (transpile + CR sayımı + satır sayısı) güvence altına alınır; kart yine Edit ister ama ölçütler sonucu bağımsız ölçer.
- **Dalga 4 notları:** tek Sonnet; Opus plan metinlerini depo dışı kopyada önceden sınadı. Denetçinin bulgusu (düşük, kullanıcı kararı): bu programın sınıfı (G55 eski ayar adresleri / dosya adları + bulunan bayat iddialar) kapandı; AYRI bir sınıf olan satır numaralı `router.tsx` / `guards.tsx` atıfları (`grep -rnE "(router|guards)\.tsx(:| satır )[0-9]+"` → 21 satır / 15 dosya; doğrulanmış bayat örnekler: `admin-shell.tsx:20` ve `platform-admin/api.ts:15` "router.tsx:147", `dikkat-href-senkron.test.tsx:101` "router.tsx:487", `dashboard.tsx:342-343` "guards.tsx:73" ve "router.tsx:295-297", `e2e/muhasebe.spec.ts:137, :168` "router.tsx:465, 540") sürüyor — ayrı iş ve kullanıcı kararı.

- **Devirler (Dalga 2, tur 1; kullanıcıya raporlandı):** `apps/web/tests/features/child-form.test.tsx:21` ("organization.tsx" → "okul/bilgiler.tsx") ve `apps/web/e2e/helpers/kurulum.ts:584` ("members.tsx'in" → "okul/hesaplar.tsx'in") — ikisi de kartta yoktu, denetçinin yüksek bulgusuyla Sonnet-A'ya devredildi. Dalga 1 ve 3'te devir yok.
- **Neden üç dalga:** Fable'ın Tarama B'si öneksiz eski dosya adlarından yalnız dördünü tarıyordu ve satır sınırında bölünmüş anmaları görmüyordu; Dalga 1 denetimi 23, Dalga 2 denetimi 3 kalıntı buldu (hepsi düşük, kapsam dışı), ayrıca yedi bayat iddia (`privacy/messages.ts` "TEK tüketicisi" — gerçekte 8 tüketici; `reveal-api.ts` / `reveal-messages.ts` "yalnız kvkk rotası"; `settings/api.ts` gelecek zamanlı not; `router.tsx:615` "HEMEN ARDINA"; `mfa-zorunlu.tsx:16, :30-31` "guards.tsx satır 542-550"; `settings-profile.test.tsx:24-25` "profile.tsx useOrganization çağırmaz" — G69'dan beri çağırıyor). Giriş paketi iddiası ölçüldü ve DOĞRU çıktı: `PRIVACY_METIN` 2026-10-06 build'inde ayrı `messages-*.js` chunk'ında, `index-*.js` girişinde değil.
- **Fable bulguları (hepsi plan / ölçüt kusuru; dersler hafızada `kart-yazim-olcumleri` #9-#10):** kabul ölçütünde ters tırnaklı grep (GNU grep 3.0 `\`` tampon başı çapası — ölçüt hep 0); koşu metnine plandan farklı satır ("6092" ≠ 6093); üç ölçüt tabanda 0 ya da 2 döndü ("TEK tüketicisi" satıra bölünmüş, "HEMEN ARDINA" ve "542-550" ikişer) — Dalga 3 planı başlatılmadan düzeltildi (`f60f6829`).
- **Kapılar (her dalgada):** Opus — tsc 0, eslint 0, tam vitest 485 / 8967, transpile karşılaştırması AYNI; Fable — tsc 0, lint 0, build 0 (245,66 KB / 260 KB), vitest 485 / 8967. e2e, `db reset` / `test db` koşulmadı (SQL ve davranış değişmedi).
- **Bilinçli dışarıda kalanlar:** `tests/routes/guards.test.tsx` ve `e2e/ayarlar-yonlendirme.spec.ts` (eski yolların yönlendirme / muafiyet testleri), `e2e/muhasebe.spec.ts:166` "(eski /settings/organization)", `router.tsx:466` ve `:535` (doğru), `docs/audit` ve `.superpowers` altındaki geçmiş raporlar (tarihçe). Açık karar (düşük): `sidebar.test.tsx:236` testi "Hesaplar & Davetler" öğesinin yokluğunu sınıyor — öğe G16'dan beri nav'da yok, test her rolde koşulsuz geçiyor (test tasarımı; bu işte yalnız yorum düzeltildi). Satır numaralı atıfların genel sürüklenmesi (ör. `gunun-akisi.tsx:8` "routes/dogrula.tsx:24-35" — dosya 25 satır) bu işin konusu değildi; istenirse ayrı tarama.
