# Rapor 104 — G104: G103 devirleri (kullanılmayan talep listesi yolu, belge başlıkları, abonelik durumu notları)

Tarih: 2026-10-05 · Dal: `dev` (yerel; push kullanıcı talebiyle) · Plan `docs/superpowers/plans/2026-10-05-g104-g103-devirleri.md` (`fb5b1df5`) · Kod `e0e51f94`
Yazar: Fable 5.1. Yürütme: `fable-opus-sonnet`, tek koşu `wf_fe5992a3-0ac`; ilk denetimde kabul edildi (düzeltme turu yok, devir yok). Kapanış sonrası mini koşu G104-1 `wf_51debfcd-d84` (kod `5c078cef`) §7'deki altı bulguyu kapattı — §10.

## 1. Kapsam ve kararlar

Kullanıcı talebi (2026-10-05), birebir: "Kapsam dışı bulguları çözelim". Konu, rapor 103 §8'in sonunda açık kalan üç kalemdi:

1. İstemcide çağıranı kalmayan talep listesi yolunun sunucu tarafı (SQL işlevi `admin_list_subscription_requests` + Edge Function `platform-admin`'in `list_requests` dalı).
2. `teknik-mimari.md` §11.2'de eski sayfa adresi taşıyan ekran başlıkları.
3. "Ödeme gecikti" (`past_due`) durumunda bildirim sayacının hata vermesi.

Üçüncü kalem ölçülürken daha büyük bir açık bulundu: abonelik süresi sunucuda zorlanmıyor (§6). Kullanıcıya iki soru soruldu:

| No | Soru | Kullanıcı yanıtı (birebir) |
|---|---|---|
| K-G104-1 | G104 planını (kullanılmayan talep listesi yolunun kaldırılması + eski adresli başlıklar + iki belge notu) onaylıyor musunuz? | "Onayla, G104'ü başlat (Önerilen)" |
| K-G104-2 | Abonelik süresinin sunucuda zorlanmaması bulgusu için ne yapalım? | "Ayrı iş olarak tasarla (Önerilen)" |

Üçüncü kalemin düzeltilmiş tarifi: `past_due` durumuna ürünün hiçbir yolundan ulaşılamaz (değeri yazan işlev, Edge Function, zamanlanmış iş ya da seed yok); hata, durum elle yazıldığında görülmüştü. G104 bu gerçeği belgeye yazdı, kod değiştirmedi.

Sayı düzeltmesi: soruda "9 test iddiası" denmişti; kesin sayım 8 doğrudan iddia (`88`'de 7, `93`'te 1) ve sayım bekçisi `133`'ün dinamik gruplarında 2 iddiadır. `88`'e bir "işlev artık yok" iddiası eklendiği için veritabanı test toplamı 9 azaldı.

## 2. Ölçümler (taban; Fable + bölme Opus'u, HEAD `fb5b1df5`, yerel veritabanı taze)

- İşlev `public.admin_list_subscription_requests(p_status text)`: güncel tanım `20260924170000_g91_platform_mfa_zorlamasi.sql:1049-1093`; SECURITY DEFINER; onu çağıran başka işlev ya da görünüm yok.
- Tüketici zinciri: Edge Function `platform-admin/index.ts` `list_requests` dalı → `export-xlsx.ts` `listRequests` → işlev. Excel dışa aktarma bu yolu kullanmıyordu (`admin_search_subscription_requests`). İstemcide çağıran yoktu: Genel Bakış kartı G60-B1'de yeni işleve geçmiş, istemci işlevi G103 Koşu D'de silinmişti. Canlıdaki istemci de bu yolu çağırmıyor.
- Anma sayıları (yorumlar dahil): `supabase/functions` + `apps/web/src` 20 satır; `88` içinde `from admin_list_subscription_requests` 5; `93` içinde işlev adı 4.
- `admin_*` SECURITY DEFINER işlev sayısı (kill-switch hariç): 46.
- Veritabanı testleri: 143 dosya / 6902 test (rapor 103 kapanışı).
- §11.2: 30 başlık; 25'i güncel rotalarla eşleşiyor (ikisinde yalnız parametre adı farklı), 3'ü eski adres taşıyor (#18, #20, #20a), 2'sinde adres yok (#8, #38).

## 3. Yapılanlar (10 dosya)

| Dosya | Değişiklik |
|---|---|
| `supabase/migrations/20261005120000_g104_talep_listesi_temizlik.sql` (yeni) | `drop function public.admin_list_subscription_requests(text);` — `cascade` yok (bağımlı nesne çıkarsa hata verir); geri alma bloğu taban dosya:satır başvurusuyla |
| `supabase/functions/platform-admin/index.ts` | `list_requests` dalı ve `listRequests` içe aktarımı silindi; başlık notları güncellendi. Eski adla gelen istek dosya sonundaki 400 `gecersiz_girdi` yanıtına düşer |
| `supabase/functions/platform-admin/export-xlsx.ts` | `listRequests` yardımcısı silindi; yorumlar güncellendi. Dışa aktarma yolu değişmedi |
| `supabase/tests/database/88_g36_talep_merkezi.sql` | plan 46 → 40: yedi iddia kalktı, yerine `hasnt_function` geldi; talep kimliği `admin_search_subscription_requests` üzerinden okunuyor |
| `supabase/tests/database/93_g43_liste_rpc.sql` | plan 25 → 24: 200 satır tavanı iddiası kalktı |
| `supabase/tests/database/133_g91_platform_mfa_zorlamasi.sql` | sayım 46 → 45, plan 109 → 107 |
| `CLAUDE.md` | en büyük migration damgası `20261005120000`; G91 sayımı "bugün 45" |
| `teknik-mimari.md` | §11.2'de üç başlık güncel adrese çekildi ve eski adres notu eklendi; kaldırılan yolun üç anması güncellendi; G91 sayımını veren dört cümleye "G104'ten beri 45" eklendi; §7.1'e `past_due` notu, §6.3'e "AÇIK — G105" notu yazıldı |
| `apps/web/src/features/subscription/api.ts`, `apps/web/src/routes/admin/index.tsx` | yalnız birer yorum (kod satırı değişmedi) |

Davranışı değişen ekran yok. Canlıya etkisi: yayın sırasında migration işlevi düşürür; çağıranı olmadığı için görünür etki beklenmez.

## 4. Koşu

| Koşu | Bölümleme | Sonuç | Ölçü |
|---|---|---|---|
| `wf_fe5992a3-0ac` (dosya yoluyla çağrıldı) | Sonnet-A 7 dosya (sunucu, testler, `CLAUDE.md`) · Sonnet-B 3 dosya (belge, iki istemci yorumu) | kabul, tur 0; `kartDisiYonlendirilen` boş | 4 ajan · ≈ 1,09 M token · 402 araç çağrısı · ≈ 49 dk |

Bölme Opus'unun görev metnine düzeltmesi: kartta "`88`'de `admin_search_subscription_requests` çağıran iddialar emsal alınır" denmişti; `88`'de böyle bir çağrı yoktu. Doğru emsal (`100_g43_p4_liste_imlec.sql:86-91`, `138_g103_abonelik_modeli.sql:337-342`) karta yazıldı.

## 5. Kapılar

Opus kapısı (denetim): `tsc` 0 · `eslint` 0 · `deno check` 0 · tam vitest 484 dosya / 8880 test · `npm run build` 0 · `db reset` 0 → `test db` **143 dosya / 6893 test** (6902 − 9) · psql: işlev 0 (taban 1), `admin_*` DEFINER 45 (taban 46) · edge runtime yeniden başlatıldı → e2e 30 spec / 51 test (talepler Excel'i dahil). §19 ve §20 sonrası metnin özeti HEAD ile aynı. Sekiz kabul ölçütünün tamamı kanıtla sağlandı.

Fable kapısı (2026-10-05, commit öncesi): çalışma ağacında yalnız plandaki 10 dosya · `npx tsc --noEmit` 0 · `npm run lint` 0 · `npm run build` 0 · `npm run check:bundle` 245,66 KB / 260 KB · tam vitest 484 dosya / 8880 test · `npx -y deno@2.9.6 check supabase/functions/platform-admin/index.ts` 0 · `node .claude/araclar/tablo-tara.js teknik-mimari.md` 0/0/0 · `git diff --check` temiz · psql sayımları 0 ve 45.

## 6. G105'e devreden bulgu — abonelik süresi sunucuda zorlanmıyor

Ölçüm (2026-10-05, yerel veritabanı, yalnız okuma):

- `public` şemasındaki 86 işlev abonelik kapısında yalnız `status in ('active','trialing')` ölçer; hiçbiri `current_period_end` ile karşılaştırmaz.
- Aynı kapıyı taşıyan dokuz Edge Function da yalnız durumu ölçer: `ai-assistant`, `help-center`, `manage-attendance-alerts`, `manage-bulletin-photos`, `manage-child-documents`, `manage-driver-documents`, `manage-finance-documents`, `manage-guardian-documents`, `manage-media`.
- Süre dolunca `subscriptions.status` değerini değiştiren bir iş yok.
- Kanıt (geri alınan işlem): demo okulun deneme bitişi 10 gün geriye çekildi, `status` `trialing` kaldı; kurucu kimliğiyle `get_pending_counts` normal yanıt döndü.

Sonuç: süresi dolan okul bugün yalnız arayüzdeki kapıda (`RequireActiveSubscription` / `isExpired`) durduruluyor; sunucu aynı okulun isteklerini kabul ediyor. Bu, `teknik-mimari.md` §6.3'teki "arayüzdeki kontrol güvenlik değildir" ilkesine aykırı. Kullanıcı kararı (K-G104-2): ayrı iş olarak tasarlanır. G104 bu açık için kod değiştirmedi; yalnız §6.3 ve §7.1'e not yazdı.

## 7. Denetimden kalan altı düşük bulgu — Koşu G104-1'de kapandı (§10)

Satır numaraları bulgunun yazıldığı andaki (HEAD `871cdba1`) değerlerdir.

| No | Yer | Bulgu | Not |
|---|---|---|---|
| 1 | `supabase/functions/platform-admin/export-xlsx.ts:36` | Yorum, kaldırılan işlevin 200 satır tavanını `20260828170000` migration'ına bağlıyor; doğrusu `20260901140000_g43_liste_rpc.sql:176` | Hata G104'ten önce de vardı, yeniden yazımda taşındı. Yalnız yorum |
| 2 | `supabase/tests/database/110_g60b_operator_araclari.sql:353` | Yorumda "46'nın parçası" (küme artık 45) | Yalnız yorum; test yeşil |
| 3 | `supabase/tests/database/94_g43_oturum_kasasi.sql:466` | Yorumda "46'nın parçası" | Yalnız yorum; test yeşil |
| 4 | `supabase/tests/database/120_g72_deneme_bitis.sql:439` | Yorumda "46'lık STRICT küme" | Denetimde yeni bulundu; yalnız yorum |
| 5 | `teknik-mimari.md` §11.2 madde gövdeleri (`:6837` #20a, `:6841-6843` #22, `:7097` #38) | Eski adresler (`/settings/support`, `/settings/subscription`, `/settings/profile`, `/settings/privacy`) ve bayat `guards.tsx` satır atıfları | G104 yalnız başlıkları kapsıyordu |
| 6 | `teknik-mimari.md:571` | "tek yetki yolu artık **29** cross-tenant DEFINER RPC" sayacı bayat (bugün 45); hücrenin parantez dengesi G104'ten önce de bozuktu | Sayaç güncellensin mi, tarihsel diye mi etiketlensin: karar gerekir |

Bu altı kalem dosya listesini değiştirdiği için kullanıcı onayıyla ayrı bir mini koşuda kapatıldı (§10).

## 8. Dersler

- **Sayım değişikliğinde sayıyı anan yorumlar kavramla aranır, tam ifadeyle değil.** Plan "bugün 46", "46::bigint" ve "sayımı 46" ifadelerini ölçtü; "46'nın parçası" ve "46'lık küme" diyen üç test yorumu ile belgedeki üç cümle taramaya takılmadı. Belgedekileri bölme Opus'u buldu ve karta ekledi; test yorumları yasak listesinde kaldı (bulgu 2–4). Sayı değiştiren işte arama, sayının yanında geçen kavramla (`46` + `admin`, `STRICT`, `küme`, `parça`) depo genelinde yapılır. Bu, hafızadaki `kart-yazim-olcumleri` kaydının üçüncü maddesinin yeni bir örneğidir.
- **Kartta satır sonu biçimi beyan edilmeden önce her dosya ölçülür.** G104-1 kartı beş dosya için "çalışma ağacı biçimi LF" dedi; üç pgTAP dosyası CRLF'ydi (`git ls-files --eol` → `w/crlf`; dizindeki 71 dosya daha öyle). Bölme Opus'u ölçüp kartları düzeltti, biçim korundu. Beyan, kapsamdaki her dosya için `git ls-files --eol <dosya>` çıktısından yazılır.
- **Kullanıcıya söylenen sayı plana yazılmadan önce kesinleştirilir.** "9 test iddiası" ifadesi doğrudan iddia sayısı değil, toplamdaki net azalmaydı; fark planın onay kaydında düzeltildi.

## 9. 🔒 Kullanıcı adımları

- Yayın kararı: G102, G103 ve G104 `dev` dalında yereldedir; push edilmedi. Yayın, kullanıcının açık talebiyle yapılır.
- G105 tasarım kararları (ayrı belge).
- Rapor 103 §7'deki adımlar aynen sürüyor (ödeme bilgisi e-postası şablonu, iade kuralının hukukçu incelemesi, canlıdaki deneme okullarının süresi, "Başlangıç (eski)" paketinin silinmesi).

## 10. Kapanış sonrası — Koşu G104-1 (2026-10-05)

Kullanıcı onayı — soru: "G104 denetiminden kalan altı düşük bulgu için mini koşu açayım mı?"; yanıt birebir: "Evet, mini koşu aç (Önerilen)". Plan: aynı plan belgesinin §9'u (`f3395e8a`).

| Koşu | Bölümleme | Sonuç | Ölçü |
|---|---|---|---|
| `wf_51debfcd-d84` (dosya yoluyla çağrıldı) | Sonnet-A 4 dosya (bir Edge Function yorumu, üç pgTAP yorumu) · Sonnet-B 1 dosya (`teknik-mimari.md`) | kabul, tur 0; `kartDisiYonlendirilen` boş | 4 ajan · ≈ 0,75 M token · 232 araç çağrısı · ≈ 37 dk |

**Yapılan (kod `5c078cef`; kod satırı, pgTAP iddiası ve `plan()` değeri değişmedi):**

- `export-xlsx.ts:36`: kaynak atfı `20260901140000_g43_liste_rpc.sql:176` oldu.
- `110:353`, `94:466`, `120:439`: yorumlardaki "46" sayısı kalktı; yerine sayı içermeyen ifade ve bekçi atfı ("güncel sayım 133'te") geldi.
- `teknik-mimari.md` §11.2: #20a zil adresi `/settings/abonelik/destek`; #22 muaf adres listesi güncel koda göre yeniden yazıldı (satır numarası yerine simge adı: `RequireActiveSubscription`, `SUBSCRIPTION_EXEMPT_PATHS`, `abonelikMuafMi`); #38 kart adresi.
- `teknik-mimari.md` §5.1: sayaç "bugün **45** aal2 kapılı `admin_*` cross-tenant DEFINER RPC + kill-switch" oldu (ölçüm: `admin_*` 47 işlev, 46 DEFINER, aal2 kapılı 45); eski zincir tarihçe olarak kaldı; G104 notu zincirin sonuna taşındı; satırdaki parantez dengesi kuruldu (20 / 20).

**Kapılar.** Opus: `deno check` 0 · `tsc` 0 · tam vitest 484 dosya / 8880 test · `db reset` → `test db` 143 dosya / 6893 test; e2e ve build plan gereği koşulmadı. Fable: `tsc` 0 · `lint` 0 · `build` 0 · ilk yükleme 245,66 KB / 260 KB · `deno check` 0 · `tablo-tara` 0/0/0 · `git diff --check` temiz.

**Kart kusuru (Fable):** kart ve son kabul ölçütü beş dosya için `w/lf` dedi; üç pgTAP dosyası tabanda da `w/crlf` idi. Ölçütün amacı (biçim korunur) sağlandı: iki dosya `w/lf`, üç pgTAP dosyası `w/crlf`, CR sayısı satır sayısına eşit. Ayrıca kartta "3546 karakter" denen değer bayt sayısıydı.

**Bu koşunun bulduğu, kapsam dışı kalan yeni düşük bulgular (açık; kullanıcı onayı ister):**

| No | Yer | Bulgu |
|---|---|---|
| 7 (G105 Koşu A'da kapandı, `2a467a5c`) | `supabase/tests/database/94_g43_oturum_kasasi.sql:427` ve `:522` | Yorumlar "aal2 GEREKMEZ" diyor; iki işlev de G91'den beri aal2 ister (testin kendisi aal2 kimliğiyle koşuyor). Yalnız yorum |
| 8 (G105 Koşu A'da kapandı, `2a467a5c`) | `supabase/tests/database/110_g60b_operator_araclari.sql:361` | İddia açıklaması "(aal2 gerekmez)" bayat. Açıklama dizgesi değişirse test çıktısındaki metin değişir; iddia sayısı ve `plan()` değişmez |
| 9 (G105-1'de kapandı, `8b357071`; ürün kodu / test / e2e yorumları G105-3/4/5 ile) | `teknik-mimari.md` (§11.2 ve §19 dışı) | Dört eski ayar adresini anan 28 satır (G104-1'den önce de 28); bir kısmı §11.1'deki bilinçli "eski … yönlendirir" notları ve tarihçe. Toplu tarama rapor 105 §8 ve §10 |
