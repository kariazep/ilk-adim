# G45 Faz 3 — Başvuru Sihirbazı, Veli Evrak Yüzeyi ve Hatırlatma Bağları — Uygulama Planı

> **Ajan uygulayıcılar için:** ZORUNLU ALT BECERİ: bu planı görev görev uygulamak için
> `superpowers:subagent-driven-development` (önerilen) ya da `superpowers:executing-plans`
> kullanın. Adımlar takip için checkbox (`- [ ]`) sözdizimi taşır.

**Amaç:** G45'in son fazı. Üç yüzey: (1) başvuru ekleme/düzenlemenin dialogdan dört adımlı tam
sayfa sihirbaza taşınması, (2) velinin kendi çocuğunun evrak listesini görebilmesi, (3) eksik
evrak hatırlatmasının zil ve dashboard'a bağlanması. Ayrıca Faz 2'nin devrettiği toplu tebligat
ve belge kartı çoğaltması bu fazda kapanır.

**Mimari:** İki migration vardır ve ikisi de kullanıcı kararından doğar: veli düzeltme notunu
görecek (`get_guardian_documents`'a `not_metni`) ve `children.special_education` çocuk formundan
sağlık rızası kapısıyla düzenlenebilecek. Geri kalan her şey frontend'dir. Sihirbaz `save_application`
payload'ını **birebir bugünkü şekliyle** gönderir (E10) — RPC'ye DOKUNULMAZ.

**Teknoloji:** React 19 · Vite · Tailwind v4 (@theme token) · TanStack Query v5 · react-router v8 ·
Radix + cva · react-hook-form + Zod · Supabase (Postgres/RLS) · vitest + Testing Library · pgTAP.

**Spec:** `docs/superpowers/specs/2026-09-03-g45-evrak-takibi-design.md` (§6.4, §6.5, §6.7, §8).
**⚠ Spec'te üç doğrulanmış hata var** — Görev 13 düzeltir, ama uygulayıcılar BUGÜNDEN itibaren
aşağıdaki "Spec düzeltmeleri" bölümünü bağlayıcı sayar.
**Faz 2 kapanış raporu:** `docs/audit/45-evrak-takibi.md` §9 (devirler §9.5).

---

## Global Kısıtlar

Her görevin gereksinimleri bu bölümü ÖRTÜK olarak içerir.

### Süreç
- Dal **yalnız `dev`** — feature dalı AÇILMAZ. Her görev kendi commit'iyle kapanır. **PUSH YOK.**
- Commit tipi SABİT liste: `feat|fix|docs|test|refactor|chore`. Gövde Türkçe.
  Trailer ZORUNLU: `Co-Authored-By: Claude Opus 5 (1M context) <noreply@anthropic.com>`
- `--no-verify` ve force push YASAK. Yeni npm paketi EKLENMEZ.
- **Dosya silmek KULLANICI ONAYI ister** (CLAUDE.md). Görev 11 bunun tek yeridir ve kendi
  onay adımını taşır.

### Veritabanı
- Faz 2'nin ucu `20260904120000`. **Faz 3 damgaları `20260905100000`'den başlar.**
- Her migration'ın BAŞINA geri alma (rollback) SQL'i yorumu.
- **G40:** `create or replace` edilen HER fonksiyon için
  `revoke all on function public.<ad>(<imza>) from public, anon, authenticated;` + mevcut grant
  AYNEN yeniden basılır, GENİŞLETİLMEZ.
- **⚠ "Gövdeyi şu dosyadan kopyala" talimatı GÜVENİLMEZ.** Faz 2'de bu kalıp İKİ KEZ bayat
  kaynak gösterdi (biri bir denetim dalını sessizce silecekti). Her kopyalamadan ÖNCE:
  `grep -ln "function public.<ad>" supabase/migrations/*.sql` → EN BÜYÜK damgalıyı taban al →
  `diff` ile tek farkın senin eklemen olduğunu KANITLA.
- Literal rol YASAK — `role_can(coalesce(current_role(...), ''), '<anahtar>')`.
- DB enum/CHECK değerleri DEĞİŞTİRİLMEZ.
- Yerel Supabase komutları sürüme pinli: `npx -y supabase@2.116.0 …`.

### Kod ve tasarım
- Arayüzde görünen hiçbir metin koda gömülmez — ilgili `messages.ts` üzerinden.
- Ham `<button>`/`<input>`/`<select>`/`<textarea>` YASAK — yalnız `components/ui/`.
- Ham hex, rastgele ölçü (`w-[347px]`), `dark:` öneki YASAK.
- `Badge` 5 tone ile SINIRLI. Kategori/kimlik etiketi semantic tone ALMAZ (`accent-*` pill).
- Tipografi yalnız beş ölçek. Yeni kodda `space-y-*` YOK. Sayaçlar `tabular-mono`.
- Her ekranda dört durum: yükleniyor / boş / hata / yetkisiz.
- **Hook'lar KOŞULSUZ** — `rules-of-hooks` `error` seviyesinde; koşullu hook bir Critical'dır.
- Yeni rotalar `lazy`; entry bundle ≤ 260 KB (Faz 2 kapanışı 241.48).
- Türkçe sıralama/biçimleme: `localeCompare(..., 'tr')`, `formatEvrakTarihi`. Ham
  `toLocaleDateString` YASAK (`turkce-yerel` bekçisi bayraklıyor); repo kalıbı
  `Intl.DateTimeFormat(...).formatToParts(...)`.
- **Gösterim yolunda tarih kurarken `Z` son eki KULLANILMAZ** (`new Date(\`${t}T00:00:00\`)`).
  `Z` yalnız FARK hesaplayan yerlerde doğrudur (`gecikme.ts`).

### Test ve kanıt
- Her görev TDD ile ilerler.
- **Mutasyon kanıtı ZORUNLU ve AMPİRİK.** Faz 2'de önerilen mutasyonlardan **beşi sahte-yeşil**
  çıktı — kodu bozunca test yeşil kaldı. Her mutasyonun gerçekten KIRMIZI düştüğünü GÖR;
  düşmüyorsa test o davranışı tutmuyordur, testi güçlendir ve rapora yaz.
- **Bir RPC'nin ya da bileşenin sözleşmesi değişirse onu mock'layan TÜM testler AYNI commit'te
  güncellenir.**
- Görev bitiminde: `npm run lint` · `npm run build` · `npm run test` · `npm run check:bundle` ·
  `npx -y supabase@2.116.0 test db` (çıktılar rapora yapıştırılır, TAHMİN EDİLMEZ).

---

## Spec düzeltmeleri (doğrulanmış — bugünden itibaren bağlayıcı)

Keşif üç gerçek spec hatası buldu. Görev 13 spec'i düzeltir; uygulayıcılar bunları BUGÜNDEN
doğru kabul eder:

1. **§6.5 son madde YANLIŞ.** "Dönem kilitliyken sayfa `gecersiz_durum` bilgilendirmesiyle
   listeye döner" diyor. Sunucu gerçekte **`kura_kilitli`** fırlatıyor
   (`20260829140000_g41_tanim_rpc.sql:1114-1119` update dalı, `:1135-1141` create dalı).
   `gecersiz_durum` yalnız `status <> 'pending'` iken atılır (`:1121-1123`).
   `mapLotteryError` ikisini AYRI metinlere eşliyor (`messages.ts:1165` ve `:1168`).
2. **§12 ile §0.2 çelişiyor.** §12 "tebligat modalının veli-iletişim ek sorgusu (R12c) AÇIK
   kaldı — Faz 3'e devir" diyor; §0.2'nin **E17** kararı "RPC'ye TAŞINMAZ" diyor.
   **E17 geçerlidir** (daha yeni ve karar niteliğinde; `teknik-mimari.md:6550` de böyle
   kaydediyor). Faz 3 bunu bir iş kalemi SAYMAZ.
3. **§6.6 ZATEN KAPANDI.** Ön kayıt belge adımı Faz 1'de (`097a4b0a`) yapıldı;
   `PREREG_DOCUMENT_SLUGS`/`PREREG_DOCUMENT_LABELS` sembolleri repoda YOK. Plana girmez.
4. **§10.1'in pgTAP `plan(N)` sayıları bayat.** Gerçek: `100_g45_evrak_katalog.sql` → `plan(33)`,
   `101_g45_uyum.sql` → `plan(29)`, `34_child_documents.sql` → `plan(55)`.

---

## Bu fazda alınan kararlar

### Kullanıcı kararları (2026-09-04, bağlayıcı)

| # | Karar | Sonucu |
|---|---|---|
| **K-G45-11** | **Toplu tebligat Faz 3'e DAHİL.** | Görev 12. Seçim modeli E34'te. |
| **K-G45-12** | **Veli "düzeltme istendi" NOTUNU görecek.** | `get_guardian_documents`'a `not_metni` eklenir → **migration** (Görev 2). Personele "nota kişisel veri yazma" uyarısı eklenir. |
| **K-G45-13** | **`children.special_education` çocuk formundan düzenlenebilir + sağlık rızası kapısı.** | Kura dışı eklenen çocuklarda RAM raporu artık istenebiliyor. **Migration** (Görev 3). |
| **K-G45-14** | **`bekleniyor` nötr gri KALIYOR.** Yalnız GECİKMİŞ olan kırmızı. | Faz 2'nin açık ürün sorusu kapandı. Hatırlatma vurgusu gecikme üzerine kurulur. |

### Mimari kararlar (kontrolör; keşif bulgularına dayanır)

| # | Karar | Gerekçe | Yanlışsa maliyeti |
|---|---|---|---|
| **E19** | `applicationV2Schema` `packages/shared/src/lottery.ts`'e TAŞINIR (`applicationSchema.extend(...)` olarak). | Bugün `application-form-dialog.tsx:104-155` içinde dosya-yerel; dialog silinince istemci v2 doğrulaması TAMAMEN kaybolurdu (derleme kırılmaz, hiçbir test kırmızıya dönmez — sessiz kural kaybı). `applicationSchema` zaten shared'da. | `packages/shared` bir şema kadar büyür. |
| **E20** | Yeni sözleşme: `fetchApplication(orgId, applicationId): Promise<ApplicationRow \| null>`. | Bugün tek başvuru getiren fonksiyon YOK — düzenleme rotası adresten açıldığında (ya da sayfa yenilendiğinde) form BOŞ doğardı. `APPLICATION_LIST_SELECT` + `.eq('id', …)` yeter; RLS zaten org-izole. Migration GEREKMEZ. | Bir sorgu fazladan; geri alması tek fonksiyon. |
| **E21** | Çapraz-adım kuplajı **host state makinesinde** yaşar; adım formları dar kalır. | Silinecek dialog ÜÇ senkron `useEffect` taşıyor (`:214-259`); dar adım formları bunları taşıyamaz. Host tam değer nesnesini tutar, her adıma dilimini verir, geçişte çapraz kuralları uygular. Sunucu CHECK'i (`applications_special_education_consent_check`) son güvenlik ağıdır. | Kural host'ta yanlış yazılırsa sunucu reddeder — sessiz veri bozulması YOK. |
| **E22** | Sihirbazın 1. adımında **"özel eğitim" kutusu SERBEST** (kilitli değil); 4. adım `specialEducation` işaretliyse sağlık rızasını **zorunlu** işaretler ve nedenini yazar. | Bugünkü dialog kutuyu rızaya bağlı kilitliyor (`:196`, `:515`). Sihirbazda rıza 4. adımda alındığı için kutu HER ZAMAN kilitli açılırdı — özel eğitimli çocuk hiç işaretlenemezdi. | Kullanıcı 1. adımda işaretleyip 4. adımda rızayı vermezse ileri gidemez; mesaj bunu açıklar. |
| **E23** | **`AdimPatikasi` tıklanabilir YAPILMAZ.** Özetten dönüş, 4. adımdaki her özet bloğunun başındaki "Düzenle" düğmesiyle olur. | `components/ui/adim-patikasi.tsx:97-111` düz `role="listitem"` div; düğme/onClick yok. Ortak ui bileşenini tıklanabilir yapmak onu kullanan diğer ekranları (`on-kayit/form.tsx`) etkiler. | Özete dönüş bir tık daha uzun. |
| **E24** | Oto-taslak: `draft:{orgId}:{uid}:basvuru:{applicationId ?? 'yeni'}` (biçim K-G45-17 ile 2026-09-05'te uid eklendi — bkz. teknik-mimari.md §10.4/§19), 10 sn'de bir yazılır, **başarılı kayıtta SİLİNİR**, **24 saatten eski taslak okunmaz ve silinir**. **Rıza onayları (`consent*`) taslağa YAZILMAZ.** | Bu kuralın repoda İLK uygulaması (`teknik-mimari.md:5187-5215`, "v1.1'e ertelenmiş"). Silinmezse kaydedilmiş bir başvurudan sonra sihirbaz her açılışta eski taslakla doğar. Rıza bilinçli bir eylemdir; tarayıcı deposundan geri yüklenmesi rızanın anlamını zedeler. | Taslak kaybı: kullanıcı formu yeniden doldurur. |
| **E25** | Veli evrak bileşenleri `features/documents/components/` altına yazılır; `veli-kart-basligi` bekçisinin glob'u bu dosyaları kapsayacak şekilde GENİŞLETİLİR. | `parent-portal` altına konursa `documents/messages.ts` cross-feature import edilir (keşif: ~24.7 KB modül sızıntısı). `documents` altına konunca bekçi kapsamı düşer — o yüzden glob genişletilir. | Bir bekçi dosyası dokunulur. |
| **E26** | **Ortak `BelgeKarti` bileşeni ÇIKARILIR**; `evrak-satir-detay.tsx` ve `cocuk-evrak-karti.tsx` ona devreder. | Faz 2'nin M-3 borcu. Veli yüzeyi ÜÇÜNCÜ kopyayı doğuracaktı. Kart `readOnly` ve opsiyonel `notMetni` farkını prop'la taşır. | Üç ekran aynı anda etkilenir; testler bunu kilitler. |
| **E27** | `dikkat-href-senkron` bekçisi `pathname + search` karşılaştırır. | Derin bağlantı `?durum=eksik` taşıyor; bekçi bugün yalnız `pathname` kıyaslıyor ve KESİN kırılır. Sorguyu atmak derin bağlantıyı öldürür. | Bekçi bir satır değişir. |
| **E28** | Zil/dashboard satırının etiketi **çocuk sayar**: "Eksik evrakı olan çocuk: N". Veli sayfası çocuk seçiciyi GÖRÜNÜR tutar. | `20260903180000_g45_sayac_ve_kayit.sql:322` `count(distinct r.id)` — nesne değil ÖZNE sayıyor. "Eksik belge: 2" yazmak yanlış olurdu. Veli zili tüm çocukları toplar, sayfa tek çocuk gösterir; seçici bu farkı görünür kılar. | Etiket uzun; alternatifi yanlış sayı. |
| **E29** | Veli `get_guardian_documents`'tan `yetkisiz` alırsa **bilgilendirici boş durum** gösterilir; yeni hata kodu AÇILMAZ. | İki farklı sebep aynı kodu döndürüyor (mezun/ayrılmış çocuk · aynı okulda personel rolü de olan guardian). Veliye "yetkin yok" demek ikisinde de yanıltıcı. Migration gerektirmeyen çözüm. | Nadir bir durumda mesaj genel kalır. |
| **E30** | `/lottery/applications/yeni` liste sayfasının `?period=` parametresini TAŞIR; dönem 4. adım özetinde **salt-okunur** görünür. | `applications.tsx:95` dönemi URL'den okuyor; sihirbaz dönemi sormuyor ama payload'da göndermek zorunda ve RPC güncellemede dönem değişimini reddediyor. | Yanlış dönemde başvuru açılır; özet bunu görünür kılar. |
| **E31** | Zil ve dashboard'un **öğretmen dalı da** bağlanır. | RPC (`20260903180000:257`) ve pgTAP assert 28 öğretmen dalını zaten hesaplıyor ve kilitliyor; spec §8 "Öğretmen kendi sınıfının eksiklerini görür" diyor. | Öğretmen fazladan bir satır görür. |
| **E32** | `GorevlerChecklist`'e (yönetici "Bugünkü Görevler") `eksik_evrak` **EKLENMEZ**. | Spec §6.7 bu üçüncü tüketiciyi hiç anmıyor. Kapsamı şişirir. | Aynı dashboard'da iki kart aynı veriden farklı sonuç göstermez — çünkü checklist bu anahtarı hiç taşımaz. Devir listesine yazılır. |
| **E33** | Veli menüsünde **`EVRAKLAR`** öğesi, Sağlık'tan SONRA; **ayrı metin anahtarı** (`evraklar`), personelin `evrak` anahtarı PAYLAŞILMAZ. | G15'in "H1 = menü etiketiyle birebir" sözleşmesi iki ayrı ekrana bağlanırsa çakışır. | Bir metin anahtarı fazladan. |
| **E34** | Toplu tebligat seçim modeli: **matrise checkbox kolonu EKLENMEZ.** Özet şeridine "Filtrelenenlerin tümüne tebligat" düğmesi gelir; `communication_logs`'a **TEK satır** yazılır (`recipient_count = N`). | Matris zaten yoğun (Faz 2'de yeni tasarlandı) ve sayfalama YOK; satır başına bir kontrol daha eklemek dört durumlu hücre tasarımını yeniden açardı. Filtre zinciri (sınıf, durum, arama) Faz 2'de zaten kuruldu — "filtrelenenler" doğal seçim kümesi. | Tek tek seçim yapılamaz; okul filtreyle daraltır. |
| **E35** | `hukuki-metin.test.tsx` §D bloğu (`:288-316`) **yeniden yazılır**, silinmez. | Bugün `ApplicationFormDialog`'u doğrudan import ediyor (`:45`); dialog silinince **bu dosya DERLENMEZ**. Test hukuki metin modalının başvuru akışında açıldığını ölçüyor — değeri gerçek. | Mock kurulumu baştan yazılır. |

**Kapsam dışı bırakılanlar (Faz 3'e GİRMEZ, ayrı kart):** matris sayfalama/performans ·
`is_submitted` kolonunun düşürülmesi · `acDocumentDosyasi`'nın reddedilen görüntülemeyi de
`pii.viewed` yazması (bilinçli karar, veli yüzeyinde dosya görüntüleme YOK) ·
`sihirbaz-adimlari.tsx:151-159` ham `<button>` (⚠ sihirbaz o dosyayı EMSAL alacak —
**o satırları KOPYALAMA**) · `react-hooks/exhaustive-deps` (30 uyarı/22 dosya).

---

## Dosya haritası

### Yeni dosyalar

| Dosya | Sorumluluk |
|---|---|
| `supabase/migrations/20260905100000_g45_veli_duzeltme_notu.sql` | `get_guardian_documents`'a `not_metni` (K-G45-12) |
| `supabase/migrations/20260905110000_g45_ozel_egitim_riza_kapisi.sql` | `upsert_child_with_guardians`'a `special_education` rıza kapısı (K-G45-13) |
| `supabase/tests/database/103_g45_faz3.sql` | İki migration'ın pgTAP'ı (numaralar `102`'ye kadar dolu) |
| `apps/web/src/features/documents/components/belge-karti.tsx` | Ortak belge kartı (E26) — üç ekranın tek kaynağı |
| `apps/web/src/features/documents/components/veli-evrak-listesi.tsx` | Veli evrak sayfasının gövdesi (E25) |
| `apps/web/src/routes/portal/parent/evraklar.tsx` | `/portal/parent/evraklar` (lazy) |
| `apps/web/src/features/lottery/components/basvuru-sihirbazi.tsx` | Sihirbaz host state makinesi (E21) |
| `apps/web/src/features/lottery/components/sihirbaz-adimlari.tsx` | Dört adım bileşeni |
| `apps/web/src/features/lottery/taslak.ts` | Oto-taslak oku/yaz/sil (E24) |
| `apps/web/src/routes/lottery/basvuru-sihirbazi.tsx` | `/lottery/applications/yeni` + `/:applicationId/duzenle` (lazy) |
| `apps/web/tests/routes/lottery-application-sihirbaz.test.tsx` | Sihirbaz testleri (**spec §10.2'nin adı** — iki farklı ad kullanma) |
| `apps/web/tests/routes/portal-parent-evraklar.test.tsx` | Veli evrak sayfası testleri |

### Değişen dosyalar

| Dosya | Değişiklik |
|---|---|
| `packages/shared/src/lottery.ts` | `applicationV2Schema` + `ApplicationV2Input` (E19) |
| `apps/web/src/features/lottery/api.ts` | `fetchApplication` (E20) |
| `apps/web/src/features/notifications/api.ts` | `PendingCounts.eksik_evrak` |
| `apps/web/src/components/layout/notification-bell.tsx` | Zil satırı (personel/öğretmen/veli) |
| `apps/web/src/features/dashboard/components/dikkat-gerektirenler.tsx` | `KURUCU_SATIRLARI` + `OGRETMEN_SATIRLARI` |
| `apps/web/src/components/layout/nav-items.ts` | Veli ağacına `EVRAKLAR` (E33) |
| `apps/web/src/components/layout/messages.ts` | Veli `evraklar` metin anahtarı |
| `apps/web/src/features/parent-portal/rotalar.ts` | `VELI_ALT_ROTALAR` + `evraklar` |
| `apps/web/src/features/parent-portal/components/bugun-ozeti.tsx` | Dördüncü eylem satırı + ızgara |
| `apps/web/src/features/documents/api.ts` | `GuardianBelgeHucresi.notMetni` |
| `apps/web/src/features/documents/components/evrak-satir-detay.tsx` | `BelgeKarti`'ya devreder (E26) |
| `apps/web/src/features/documents/components/cocuk-evrak-karti.tsx` | `BelgeKarti`'ya devreder (E26) |
| `apps/web/src/features/documents/components/evrak-ozet.tsx` | Toplu tebligat düğmesi (E34) |
| `apps/web/src/features/documents/components/tebligat-modal.tsx` | Toplu mod |
| `apps/web/src/routes/children/form.tsx` | `specialEducation` alanı + rıza kapısı (K-G45-13) |
| `apps/web/src/routes/lottery/applications.tsx` | Dialog state SİLİNİR, düğmeler `Link` olur |
| `apps/web/src/routes/router.tsx` | Üç yeni lazy rota |
| `apps/web/tests/features/dikkat-href-senkron.test.tsx` | `pathname+search` (E27) + yeni anahtar |
| `apps/web/tests/ui/sidebar.test.tsx` | Veli düz öğe sayısı 11 → 12 |
| `apps/web/tests/routes/parent-portal.test.tsx` | Rota ağacı kopyasına `evraklar` |
| `apps/web/tests/features/hukuki-metin.test.tsx` | §D bloğu yeniden yazılır (E35) |
| `apps/web/tests/routes/lottery-applications.test.tsx` | Dialog testleri taşınır/silinir |
| `teknik-mimari.md` · `docs/audit/45-evrak-takibi.md` · spec | Görev 13 |

### Görev sırası ve bağımlılıklar

```
Görev  1  PendingCounts tipi + eksik_evrak kablosu   (tip zinciri — İLK olmalı)
Görev  2  migration: veli düzeltme notu              (K-G45-12)
Görev  3  migration + UI: özel eğitim rıza kapısı    (K-G45-13)
Görev  4  ortak BelgeKarti bileşeni                  (E26; 5 ve 8 bunu tüketir)
Görev  5  veli evrak sayfası + dört dokunuş          (2, 4'e bağlı)
Görev  6  hatırlatma bağları: zil + dashboard + menü (1, 5'e bağlı)
Görev  7  applicationV2Schema taşınması + fetchApplication  (E19, E20 — sihirbaz altyapısı)
Görev  8  sihirbaz iskeleti + adım 1-2               (7'ye bağlı)
Görev  9  sihirbaz adım 3 (kura ve öncelik)          (8'e bağlı)
Görev 10  sihirbaz adım 4 + oto-taslak               (8, 9'a bağlı)
Görev 11  dialog silinmesi + test taşınması          (KULLANICI ONAYI; 8-10'a bağlı)
Görev 12  toplu tebligat                             (E34)
Görev 13  doküman senkronu + Faz 3 kapanış           (SON)
```

---

## Görev 1: `PendingCounts` tipi ve `eksik_evrak` kablosu

**Neden ilk:** `eksik_evrak` sunucuda Faz 1'den beri var ama `apps/web`'de **hiç geçmiyor**
(grep sonucu SIFIR). Tip genişletilmeden zil/dashboard satırı yazılamaz — sıra bozulursa üç
dosya birden derleme hatası verir.

**Files:**
- Modify: `apps/web/src/features/notifications/api.ts`
- Modify: `apps/web/tests/features/` altındaki `PendingCounts` fikstürünü kullanan testler

**Interfaces:**
- Consumes: `get_pending_counts` RPC dönüşü (`20260903180000_g45_sayac_ve_kayit.sql`).
- Produces: `PendingCounts.eksik_evrak?: number` — Görev 6 tüketir.

- [ ] **Adım 1: Sunucu dönüşünü doğrula**

```bash
grep -n "eksik_evrak" supabase/migrations/*.sql | head
```
RPC'nin hangi rol dallarında bu anahtarı döndürdüğünü OKU (owner/admin · teacher · parent) ve
rapora yaz. Öğretmen dalının kendi sınıfıyla sınırlı olduğunu `101_g45_uyum.sql`'in 28-29
numaralı assert'lerinden teyit et.

- [ ] **Adım 2: Kırmızı test**

`PendingCounts`'u tüketen mevcut bir teste `eksik_evrak` alanı ekle ve tipin bunu kabul
ettiğini iddia et. `npm run build` (tsc) KIRMIZI düşmeli — alan henüz yok.

- [ ] **Adım 3: Tipi genişlet**

`apps/web/src/features/notifications/api.ts:17-38` içindeki `PendingCounts`'a ekle:

```ts
  // G45 Faz 3 — Faz 1'in get_pending_counts'a eklediği sayaç (20260903180000).
  // ⚠ Bu sayaç ÇOCUK sayar, belge DEĞİL (`count(distinct r.id)`, :322) — etiket buna
  // göre yazılır (E28).
  eksik_evrak?: number;
```

Alanın alfabetik/mantıksal yerini dosyanın mevcut düzenine uydur.

- [ ] **Adım 4: Yeşil + tam süit + commit**

```bash
npm run lint && npm run build && npm run test && npm run check:bundle
git add apps/web/src/features/notifications/api.ts apps/web/tests/
git commit -m "feat(evrak): G45 Faz 3 Görev 1 — PendingCounts'a eksik_evrak eklendi

Sayaç Faz 1'den beri sunucuda vardı ama istemci tipinde yoktu; zil ve
dashboard satırları bu alan olmadan yazılamıyor. Sayacın ÇOCUK saydığı
(belge değil) koda yorumla işlendi.

Co-Authored-By: Claude Opus 5 (1M context) <noreply@anthropic.com>"
```

---

## Görev 2: Migration — veli düzeltme notunu görüyor (K-G45-12)

**Neden bu görev var:** Bugün `GuardianBelgeHucresi` `notMetni` TAŞIMIYOR
(`features/documents/api.ts:163-175`) — veli "düzeltme istendi" rozetini görür ama NEYİN
düzeltileceğini öğrenemez. Kullanıcı kararı: notu görsün.

**Files:**
- Create: `supabase/migrations/20260905100000_g45_veli_duzeltme_notu.sql`
- Create: `supabase/tests/database/103_g45_faz3.sql`
- Modify: `apps/web/src/features/documents/api.ts`
- Modify: `apps/web/src/features/documents/messages.ts`

**Interfaces:**
- Produces: `GuardianBelgeHucresi.notMetni: string | null` — Görev 5 tüketir.

**⚠ KVKK sınırı:** not veliye gösterilecek. Personelin nota kişisel veri yazmaması için
`/documents` ekranındaki "Düzeltme iste" dialoguna tek satırlık uyarı eklenir (Görev 5'te
değil, BURADA — metin `documents/messages.ts`'e girer).

- [ ] **Adım 1: Kaynağı DOĞRULA (bayat-kaynak kuralı)**

```bash
grep -ln "function public.get_guardian_documents" supabase/migrations/*.sql
```
TÜM tanımları bul, EN BÜYÜK damgalıyı taban al, hangisini seçtiğini rapora YAZ.

- [ ] **Adım 2: Kırmızı pgTAP — `103_g45_faz3.sql`**

`select plan(6);` ile aç. İlk üç assert bu göreve ait:
1. `get_guardian_documents` dönüşündeki her belge nesnesi `not_metni` anahtarını TAŞIR.
2. `duzeltme_istendi` durumundaki bir belgede `not_metni` gerçek notu döndürür.
3. **`file_path` HÂLÂ DÖNMEZ** (E3 koruması — regresyon kapısı).

```bash
npx -y supabase@2.116.0 db reset && npx -y supabase@2.116.0 test db
```
Beklenen: assert 1 KIRMIZI.

- [ ] **Adım 3: Migration**

Taban aldığın gövdeyi BİREBİR kopyala, yalnız `belgeler` jsonb'sine `not_metni` ekle.
Dosya başına geri alma yorumu + G40 üçlü revoke + mevcut grant'ın AYNEN yeniden basılması.

**`diff` ile kanıtla:** eski ve yeni gövde arasındaki TEK fark `not_metni` satırı olmalı.
`diff` çıktısını rapora yapıştır.

- [ ] **Adım 4: İstemci sözleşmesi**

`features/documents/api.ts`:
```ts
export interface GuardianBelgeHucresi {
  // … mevcut alanlar …
  // G45 Faz 3 (K-G45-12) — veli "düzeltme istendi" durumunda NEYİN düzeltileceğini görür.
  // file_path HÂLÂ YOK ve eklenmeyecek (E3).
  notMetni: string | null;
}
```
`fetchGuardianDocuments`'ın eşlemesine `notMetni: (b.not_metni as string | null) ?? null` ekle.

**⚠ Bu bir dönüş şekli değişikliğidir** — `fetchGuardianDocuments`'ı mock'layan TÜM testleri
AYNI commit'te güncelle (`grep -rln "fetchGuardianDocuments" apps/web/tests`).

- [ ] **Adım 5: Personel uyarısı**

`documents/messages.ts`'e `duzeltmeNotuUyari` anahtarı ekle:
`'Bu not veliye gösterilir — kişisel veri yazmayın.'`
`evrak-hucre-menu.tsx`'teki düzeltme dialogunda `Textarea`'nın yardım metni olarak göster.

- [ ] **Adım 6: Yeşil + mutasyon + commit**

Mutasyon: migration'dan `not_metni` satırını çıkar → assert 1 ve 2 KIRMIZI düşsün → geri al.
`file_path` assert'ini de mutasyonla sına (gövdeye `file_path` ekle → assert 3 kırmızı).

```bash
npx -y supabase@2.116.0 db reset && npx -y supabase@2.116.0 test db
npm run lint && npm run build && npm run test && npm run check:bundle
git commit -m "feat(evrak): G45 Faz 3 Görev 2 — veli düzeltme notunu görüyor

Veli 'düzeltme istendi' rozetini görüyordu ama neyin düzeltileceğini
öğrenemiyordu (K-G45-12). get_guardian_documents artık not_metni döndürüyor;
file_path hâlâ dönmüyor (E3 koruması assert'le kilitli). Personele 'bu not
veliye gösterilir' uyarısı eklendi.

Co-Authored-By: Claude Opus 5 (1M context) <noreply@anthropic.com>"
```

---

## Görev 3: Özel eğitim işareti çocuk formundan düzenlenebiliyor (K-G45-13)

**Neden bu görev var:** `children.special_education` bugün YALNIZ kura başvurusundan kesin
kayda taşınıyor (`enroll_application`). Kura dışı doğrudan eklenen çocuklarda RAM raporu HİÇ
gerekli olmuyor ve düzeltme yolu yok — evrak takibinin koşullu belge ayağı o çocuklarda
sessizce çalışmıyor. Spec E6 bunu vaat ediyordu, hiç yapılmadı.

Kullanıcı kararı: alan çocuk formuna eklenir **ve sağlık rızası kapısına bağlanır**.

**Files:**
- Create: `supabase/migrations/20260905110000_g45_ozel_egitim_riza_kapisi.sql`
- Modify: `supabase/tests/database/103_g45_faz3.sql` (`plan(6)` → `plan(10)`)
- Modify: `apps/web/src/routes/children/form.tsx`
- Modify: `apps/web/src/features/children/messages.ts`
- Modify: `apps/web/tests/routes/children-form.test.tsx`

**Interfaces:**
- Consumes: `upsert_child_with_guardians` (Faz 1 `special_education` anahtarını zaten yazıyor —
  `20260903200000_g45_faz1_final_duzeltmeler.sql:299-302`, "anahtar yoksa KORU" dalıyla).
- Produces: davranış değişikliği — rıza yokken `special_education: true` yazılamaz.

- [ ] **Adım 1: Mevcut durumu doğrula**

`upsert_child_with_guardians`'ın `special_education` dalını OKU. "Anahtar yoksa KORU" mantığı
(Faz 1'in Critical düzeltmesi) BOZULMAMALI — yeni kapı yalnız anahtar GÖNDERİLDİĞİNDE devreye
girer.

Sağlık rızasının nasıl okunduğunu bul: `consents` tablosunda `subject_type='child'`,
`consent_type='health_data'`, `revoked_at is null`. **Faz 2'nin sürüm-duyarlı kuralı burada
UYGULANMAZ** — o kural yalnız TARAMA yüklemesi içindir; `special_education` bir işarettir,
belge değil. Gerekçeyi migration yorumuna yaz.

- [ ] **Adım 2: Kırmızı pgTAP (assert 7-10)**

7. Sağlık rızası OLAN çocukta `special_education: true` yazılabilir.
8. Sağlık rızası OLMAYAN çocukta `special_education: true` → `riza_yok` (403 eşleniği).
9. Sağlık rızası OLMAYAN çocukta `special_education: false` yazılabilir (kapı yalnız `true`
   için).
10. Anahtar HİÇ gönderilmediğinde mevcut değer KORUNUR (Faz 1 davranışı bozulmadı).

- [ ] **Adım 3: Migration**

Bayat-kaynak kuralını uygula, en güncel gövdeyi taban al, kapıyı ekle:

```sql
  -- G45 Faz 3 (K-G45-13) — `special_education` bir özel eğitim ihtiyacı beyanıdır ve
  -- KVKK m.6 kapsamında özel nitelikli sayılabilir. `true` yazmak açık rıza ister.
  -- `false` yazmak ve anahtarı hiç göndermemek kapıdan MUAFTIR (geri alma her zaman
  -- serbest; Faz 1'in "anahtar yoksa KORU" davranışı aynen sürer).
  --
  -- ⚠ Faz 2'nin SÜRÜM-DUYARLI kuralı burada UYGULANMAZ: o kural taranmış BELGE
  -- saklamak içindi (manage-child-documents). Buradaki bir işaret, belge değil.
```

- [ ] **Adım 4: Çocuk formu alanı**

`routes/children/form.tsx`'e `Switch` ekle (Sağlık bölümüne). Rıza yoksa:
- `disabled`
- Yanında açıklama: `CHILDREN_METIN.form.ozelEgitimRizaGerekli` =
  `'Bu alanı işaretlemek için velinin sağlık verisi onayı gerekir.'`

Rıza durumunu formun zaten çektiği veriden oku; AYRI bir sorgu açman gerekiyorsa
`enabled` kapısını koşulsuz hook sırasına dikkat ederek kur.

**Metinler:** `ozelEgitimEtiket` = `'Özel eğitim ihtiyacı var'`,
`ozelEgitimAciklama` = `'İşaretlenirse RAM raporu zorunlu belgeler arasına eklenir.'`

- [ ] **Adım 5: Yeşil + mutasyon + commit**

Mutasyon: rıza kapısını kaldır → assert 8 KIRMIZI düşsün. Ayrı olarak: "anahtar yoksa KORU"
dalını boz → assert 10 KIRMIZI düşsün. İkisini de geri al.

```bash
git commit -m "feat(evrak): G45 Faz 3 Görev 3 — özel eğitim işareti çocuk formuna geldi

Kura dışı eklenen çocuklarda special_education hiç işaretlenemiyordu; RAM
raporu o çocuklarda hiç istenmiyordu (spec E6'nın uygulanmamış yarısı).
Alan çocuk formuna eklendi ve sağlık verisi rızasına bağlandı (K-G45-13).
false yazmak ve anahtarı göndermemek kapıdan muaf.

Co-Authored-By: Claude Opus 5 (1M context) <noreply@anthropic.com>"
```

---

## Görev 4: Ortak `BelgeKarti` bileşeni (E26)

**Neden bu görev var:** Faz 2 aynı belge kartını İKİ dosyada yazdı
(`evrak-satir-detay.tsx:56-101` ve `cocuk-evrak-karti.tsx:137-168` — neredeyse aynı JSX).
Görev 5'in veli yüzeyi ÜÇÜNCÜ kopyayı doğuracaktı. Ayrıca `geciken ? 'danger' : BELGE_DURUM_TONE[durum]`
kuralı ÜÇ dosyada tekrarlanıyor.

**Files:**
- Create: `apps/web/src/features/documents/components/belge-karti.tsx`
- Modify: `apps/web/src/features/documents/components/evrak-satir-detay.tsx`
- Modify: `apps/web/src/features/documents/components/cocuk-evrak-karti.tsx`
- Modify: `apps/web/src/features/documents/messages.ts`
- Modify: `apps/web/tests/routes/documents.test.tsx`, `children-detail.test.tsx`

**Interfaces:**
- Produces:
  ```ts
  export function belgeTone(belge: { durum: DocumentDurum; geciken: boolean }): BadgeTone
  export interface BelgeKartiProps {
    etiket: string; kisaEtiket: string; durum: DocumentDurum;
    geciken: boolean; sonTarih: string | null; teslimTarihi: string | null;
    notMetni?: string | null;
    aksiyon?: ReactNode;      // "Görüntüle" düğmesi ya da yükleme widget'ı
    readOnly?: boolean;       // veli yüzeyi: eylem yok
  }
  export function BelgeKarti(props: BelgeKartiProps): JSX.Element
  ```
  Görev 5 tüketir.

**⚠ İki gerçek fark:** veli kartında `notMetni` VAR (Görev 2'den sonra) ama `dosyaVar`/eylem
YOK; `sonTarih` veli sözleşmesinde `string` (NULL olamaz), personel sözleşmesinde
`string | null`. Bileşen bu farkı prop'la taşır, iki ayrı bileşen doğurmaz.

- [ ] **Adım 1: İki mevcut kartı yan yana koy**

`evrak-satir-detay.tsx:56-101` ve `cocuk-evrak-karti.tsx:137-168` diff'ini çıkar. Ortak olan
ve ayrışan her satırı rapora yaz. Bu, prop yüzeyini tasarlarken tek doğru kaynağın.

- [ ] **Adım 2: Kırmızı test**

`tests/ui/` altında değil — `tests/routes/documents.test.tsx` ve `children-detail.test.tsx`
zaten kartı ölçüyor. Yeni bir `tests/features/belge-karti.test.tsx` aç:
- Dört durumun her biri doğru tone + simge alır
- `geciken: true` HER durumda `danger`'a ezer
- `notMetni` verilince `UyariKutusu tone="warning"` içinde görünür
- `readOnly` iken `aksiyon` render EDİLMEZ
- `sonTarih: null` iken tarih satırı HİÇ çizilmez

- [ ] **Adım 3: Bileşeni yaz, iki kartı devret**

`evrak-satir-detay.tsx` ve `cocuk-evrak-karti.tsx` kendi JSX'lerini SİLER ve `BelgeKarti`
çağırır. **Görsel çıktı DEĞİŞMEMELİ** — mevcut testler DEĞİŞTİRİLMEDEN yeşil kalmalı.
Kırmızı düşerlerse testi değil bileşeni düzelt.

- [ ] **Adım 4: Mutasyon + tam süit + commit**

Mutasyon: `belgeTone`'dan `geciken` önceliğini kaldır → hem yeni test hem `documents.test.tsx`'in
"geciken danger" testi KIRMIZI düşsün → geri al.

---

## Görev 5: Veli evrak sayfası

**Files:**
- Create: `apps/web/src/routes/portal/parent/evraklar.tsx`
- Create: `apps/web/src/features/documents/components/veli-evrak-listesi.tsx`
- Create: `apps/web/tests/routes/portal-parent-evraklar.test.tsx`
- Modify: `apps/web/src/features/parent-portal/rotalar.ts` · `routes/router.tsx` ·
  `components/layout/nav-items.ts` · `components/layout/messages.ts`
- Modify: `apps/web/tests/ui/sidebar.test.tsx` · `tests/routes/parent-portal.test.tsx` ·
  `veli-kart-basligi` bekçisi (E25)

**Interfaces:**
- Consumes: `fetchGuardianDocuments` (+`notMetni`, Görev 2) · `documentKeys.guardian(orgId, childId)` ·
  `BelgeKarti` (Görev 4) · `useOutletContext<VeliPortalOutletContext>()` (`{cocuklar, seciliCocuk}`) ·
  `veliAltRotaYolu('evraklar')`.

**⚠ ALTI DOKUNUŞ** (keşif düzeltmesi — spec "üç" diyor, gerçek altı):
1. `features/parent-portal/rotalar.ts` — `VELI_ALT_ROTALAR`'a `'evraklar'`
2. `routes/router.tsx` — `veliAltRotaElemanlari` (lazy)
3. `components/layout/nav-items.ts` — `VELI_OGELERI` (Sağlık'tan SONRA, E33)
4. `components/layout/messages.ts` — **ayrı** `evraklar` anahtarı (personelin `evrak`'ı DEĞİL)
5. `tests/ui/sidebar.test.tsx:244-266` — **`toHaveLength(11)` → `12`** ve etiket listesi
6. `tests/routes/parent-portal.test.tsx` — veli rota ağacının elle kopyası

Altısı da AYNI commit'te. Biri unutulursa test "etiket bulunamadı" der ve gerçek sebep gizlenir.

- [ ] **Adım 1: Mevcut bir alt-rotayı baştan sona izle**

`mesajlar` ya da `aidat` alt-rotasını seç, altı dokunuşun hepsini o rotada bul ve rapora yaz.
Kendi eklemeni bu listeye karşı kontrol et.

- [ ] **Adım 2: Kırmızı testler**

```tsx
it('velinin kendi çocuğunun belge listesini gösterir', async () => { /* etiket + durum rozeti */ });
it('yükleme kontrolü HİÇ render edilmez (K-G45-2)', async () => {
  expect(document.querySelector('input[type=file]')).toBeNull();
  expect(screen.queryByRole('button', { name: /yükle/i })).toBeNull();
});
it('düzeltme istendi belgesinde okulun notu görünür', async () => { /* Görev 2 */ });
it('eksiksiz çocukta mühür rozeti basılır', async () => {});
it('mezun/pasif çocukta bilgilendirici boş durum gösterir, hata ekranı DEĞİL', async () => {
  // fetchGuardianDocuments 'yetkisiz' fırlatır → E29
});
it('çocuk seçici görünür kalır (zil tüm çocukları sayar, sayfa tek çocuk gösterir)', async () => {});
it('aşı kartı satırında e-Nabız bilgi notu görünür', async () => {});
it('dört durum: yükleniyor / hata / boş / içerik', async () => {});
```

- [ ] **Adım 3: Sayfa**

Spec §6.4'ün istediği içerik: tamamlanma çubuğu (`IlerlemeCubugu`) + belge listesi
(`BelgeKarti readOnly`) + her satırda "neden isteniyor" açıklaması + son tarih metni
(`'15 Eylül'e kadar'` / `'4 gün gecikti'`) + üstte tek cümlelik yönlendirme
(`'Eksik belgeleri okul idaresine elden teslim edebilirsiniz.'`) + aşı kartı satırında
e-Nabız notu.

**Tarih biçimi:** spec `'15 Eylül'e kadar'` (yılsız) istiyor; repoda bu biçim YOK.
`documents/messages.ts`'e `formatEvrakTarihiKisa` ekle (`Intl.DateTimeFormat('tr-TR', {day:'numeric', month:'long'}).formatToParts(...)`
kalıbıyla — ham `toLocaleDateString` YASAK). Gecikmiş belgede `gecikmeGunSayisi` ile
`'N gün gecikti'`.

**E29:** `yetkisiz` hatası bilgilendirici boş duruma eşlenir — `mapDocumentsError` bu yüzeyde
"yetkin yok" DEMEZ.

- [ ] **Adım 4: Altı dokunuş + bekçi glob'u (E25)**

`veli-kart-basligi` bekçisinin glob'unu `features/documents/components/veli-*.tsx`'i kapsayacak
şekilde genişlet. Bekçinin ne ölçtüğünü OKU ve yeni bileşenin kuralı sağladığını doğrula.

- [ ] **Adım 5: Bundle + tam süit + commit**

Rota lazy olmalı; entry bundle ARTMAMALI. `npm run check:bundle` çıktısını rapora yaz.

---

## Görev 6: Hatırlatma bağları — zil, dashboard, menü

**Files:**
- Modify: `apps/web/src/components/layout/notification-bell.tsx`
- Modify: `apps/web/src/features/dashboard/components/dikkat-gerektirenler.tsx`
- Modify: `apps/web/src/components/layout/messages.ts` · `features/dashboard/messages.ts`
- Modify: `apps/web/src/features/parent-portal/components/bugun-ozeti.tsx`
- Modify: `apps/web/tests/features/dikkat-href-senkron.test.tsx` (E27)

**Interfaces:**
- Consumes: `PendingCounts.eksik_evrak` (Görev 1) · `veliAltRotaYolu('evraklar')` (Görev 5) ·
  `filtreleriYaz` sözleşmesi (`?durum=eksik`, Faz 2).

**Üç dal, üç farklı hedef:**
| Rol | Etiket (E28) | href |
|---|---|---|
| owner/admin | `'Eksik evrakı olan çocuk'` | `/documents?durum=eksik` |
| teacher (E31) | `'Eksik evrakı olan çocuk'` | `/documents?durum=eksik` |
| parent | `'Eksik evrakı olan çocuğunuz'` | `veliAltRotaYolu('evraklar')` — **query string TAŞIMAZ** |

⚠ Veli dalında tam-eşleşme bekçisi var; href TAM olarak `veliAltRotaYolu('evraklar')` olmalı.

- [ ] **Adım 1: `dikkat-href-senkron` bekçisini oku ve E27'yi uygula**

`tests/features/dikkat-href-senkron.test.tsx:72-80` `TUM_ANAHTARLAR_BIR` sekiz anahtarı
sabitliyor. Üç şey aynı commit'te:
1. `eksik_evrak` anahtarını sabit listeye ekle
2. Karşılaştırmayı `pathname` → `pathname + search`'e çevir (E27)
3. Sabit veri setine ve router rota listesine yeni satırı ekle

**Bunu ÖNCE yap ve kırmızı düştüğünü gör** — sonra kabloyu çek.

- [ ] **Adım 2: Zil + dashboard satırları**

`notification-bell.tsx:53-98` `satirTanimlariniOlustur(rol)` — üç dala da satır ekle.
`dikkat-gerektirenler.tsx` `KURUCU_SATIRLARI` ve `OGRETMEN_SATIRLARI` (E31).

**⚠ `notification-bell.tsx` dosya başındaki "dondurulmuş kabuk dosyası" yorumu artık geçersiz** —
Faz 3 bu dosyayı düzenliyor. Yorumu gerçeğe uydur.

- [ ] **Adım 3: Menü ve veli eylem şeridi**

`nav-items.ts` veli ağacına `EVRAKLAR` — Görev 5'te eklendiyse ATLA (çift ekleme yapma).

`bugun-ozeti.tsx:53` ızgara `grid-cols-1 gap-3 sm:grid-cols-3`. Dördüncü kart tek başına
ikinci satıra düşer. **Ham ölçü YASAK** — `sm:grid-cols-2 lg:grid-cols-4` gibi token'lı bir
düzene geç ve iki temada görsel dengeyi kodla gerekçelendir (görsel tur kullanıcıda).

- [ ] **Adım 4: Mutasyon + tam süit + commit**

Mutasyon: veli dalının href'ine `?durum=eksik` ekle → tam-eşleşme bekçisi KIRMIZI düşsün.
Ayrı olarak: `eksik_evrak`'ı personel dalından çıkar → `dikkat-href-senkron` KIRMIZI düşsün.

---

## Görev 7: `applicationV2Schema` taşınması + `fetchApplication` (E19, E20)

**Neden ayrı görev:** Sihirbaz altyapısı. Bu iki sözleşme kurulmadan Görev 8-10 yazılamaz;
ayrıca `applicationV2Schema`'nın taşınması Görev 11'in silme işleminin ÖN KOŞULU (taşınmazsa
silme, istemci v2 doğrulamasını sessizce yok eder).

**Files:**
- Modify: `packages/shared/src/lottery.ts`
- Modify: `apps/web/src/features/lottery/api.ts`
- Modify: `apps/web/tests/shared/` altındaki lottery şema testi
- Modify: `apps/web/tests/features/lottery-api.test.ts` (varsa)

**Interfaces:**
- Produces:
  ```ts
  // packages/shared/src/lottery.ts
  export const applicationV2Schema: ZodType   // applicationSchema.extend({...})
  export type ApplicationV2Input = z.infer<typeof applicationV2Schema>
  // apps/web/src/features/lottery/api.ts
  export function fetchApplication(orgId: string, applicationId: string): Promise<ApplicationRow | null>
  ```

- [ ] **Adım 1: Şemayı OKU ve TÜM kurallarını yaz**

`application-form-dialog.tsx:104-155` — her alan, her `superRefine`/`refine` kuralı, her
çapraz-alan koşulu. Rapora TAM liste yaz. Bu liste Görev 9'un test matrisi olacak.

Bilinen kurallar (doğrula, eksik varsa ekle):
- `lotteryPosition` × `positionReasonCode` eşleşmesi (`dogrudan` → `DOGRUDAN_REASON_CODES`,
  `havuz_disi` → `HAVUZ_DISI_REASON_CODES`, `havuz` → kod YOK)
- `okul_karari` / `diger` gerekçesinde `positionNote` ZORUNLU
- `ageGroupKeyOverride` yalnız `dogrudan`'da izinli
- `specialEducation` ⇒ `consentHealthData` zinciri

- [ ] **Adım 2: Kırmızı test**

`packages/shared` şema testine `applicationV2Schema`'nın her kuralı için bir assert yaz
(pozitif + negatif). Şema henüz shared'da olmadığı için KIRMIZI.

- [ ] **Adım 3: Taşı**

`packages/shared/src/lottery.ts`'e `applicationSchema`'nın HEMEN ARDINA taşı.
`application-form-dialog.tsx` şimdilik shared'dan import eder (Görev 11'de dosya silinecek).
**Kuralları DEĞİŞTİRME** — birebir taşı; `diff` ile kanıtla.

- [ ] **Adım 4: `fetchApplication`**

```ts
// G45 Faz 3 (E20) — düzenleme rotası adresten açıldığında (ya da sayfa yenilendiğinde)
// tek başvuruyu getirir. Bugüne kadar veri liste satırından prop olarak geliyordu.
export async function fetchApplication(orgId: string, applicationId: string): Promise<ApplicationRow | null> {
  const { data, error } = await supabase
    .from('applications')
    .select(APPLICATION_LIST_SELECT)
    .eq('organization_id', orgId)
    .eq('id', applicationId)
    .maybeSingle();
  if (error) throw new Error(error.message);
  return data ? mapApplicationRow(data as Record<string, unknown>) : null;
}
```
`mapApplicationRow` yoksa liste eşlemesinden çıkar (tek kaynak) — kopyalama.

- [ ] **Adım 5: Yeşil + mutasyon + commit**

Mutasyon: `specialEducation ⇒ consentHealthData` kuralını şemadan kaldır → ilgili assert
KIRMIZI düşsün.

---

## Görev 8: Sihirbaz iskeleti + adım 1-2

**Files:**
- Create: `apps/web/src/routes/lottery/basvuru-sihirbazi.tsx`
- Create: `apps/web/src/features/lottery/components/basvuru-sihirbazi.tsx`
- Create: `apps/web/src/features/lottery/components/sihirbaz-adimlari.tsx`
- Create: `apps/web/tests/routes/lottery-application-sihirbaz.test.tsx`
- Modify: `apps/web/src/routes/router.tsx` · `features/lottery/messages.ts`

**Interfaces:**
- Consumes: `applicationV2Schema` · `fetchApplication` (Görev 7) · `AdimPatikasi` ·
  `saveApplication` · `fetchPeriodLockStatus`.
- Produces: host state makinesi; Görev 9-10 adım ekler.

**⚠ EMSAL ama KOPYALAMA TUZAĞI:** `features/prereg/components/sihirbaz-adimlari.tsx` ANA
emsaldir (host `useState` makinesi + adım başına dar RHF formu). Ama `:151-159` **ham
`<button>` taşıyor** — o satırları KOPYALAMA. `AdimBaslik` (`:166-173`) ve `AdimEylemleri`
(`:175-200`) kalıplarını izle ama kendi dosyanda `components/ui/` kullan.

**⚠⚠ SIRA İÇGÖRÜSÜ — Görev 8, 9 ve 10 boyunca `ApplicationFormDialog` HÂLÂ DURUYOR.**
Silme Görev 11'de. Yani sihirbazın alan JSX'ini, etiket kullanımını, koşullu gösterim
kurallarını **doğrudan o dosyadan okuyabilirsin** — plan bu JSX'i tekrarlamıyor, çünkü
kaynağı ayaktayken kopyalamak tahminden daha güvenilir. Her adımda hangi satırlardan
yararlandığını rapora yaz; Görev 11 silme envanterini o raporlara dayandıracak.

- [ ] **Adım 1: Emsali oku**

`routes/on-kayit/form.tsx:36-260` (host) ve `features/prereg/components/sihirbaz-adimlari.tsx`
(adımlar). Host'un `adimSirasi → AdimTanimi[]` türetmesini (`:101-116`) ve `AdimPatikasi`
montajını (`:149`) rapora yaz.

Ayrıca `routes/children/form.tsx:40-200` — tam sayfa create/edit rota emsali
(`isEdit = Boolean(childId)`, edit'te detay sorgusu, dört durum, başarıda `navigate`).

- [ ] **Adım 2: Kırmızı testler (iskelet)**

```tsx
it('yeni rotası dört adımlı patikayla açılır, ilk adım Çocuk', async () => {});
it('adım 1 doğrulaması geçmeden İleri gitmez', async () => {});
it('Geri gitmek serbest ve girilen veri korunur', async () => {});
it('düzenleme rotası başvuruyu id ile yükler ve alanları doldurur', async () => {
  // fetchApplication mock'u — E20
});
it('kilitli dönemde sihirbaz listeye döner ve kura_kilitli mesajı gösterir', async () => {
  // ⚠ gecersiz_durum DEĞİL — spec düzeltmesi #1
});
it('ağ çağrısı 4. adımın gönderiminden ÖNCE HİÇ yapılmaz', async () => {
  expect(saveApplicationSpy).not.toHaveBeenCalled();
});
```

- [ ] **Adım 3: Rota ve host**

`router.tsx`: iki lazy rota, `/lottery/applications`'ın HEMEN ARDINA, AYNI guard grubu
(`RequireNotAccounting`). Kapılar liste sayfasıyla AYNI: `lottery.manage` + `lottery` özelliği
+ dönem kilidi.

**E30:** `?period=` taşınır. Yeni rotada `searchParams.get('period')`; düzenleme rotasında
dönem başvurudan gelir.

**Kilit kontrolü:** `fetchPeriodLockStatus(period)`. Düzenleme rotasında `period` ancak
başvuru yüklendikten SONRA bilinir → kilit kontrolü veri geldikten sonra çalışır; o ana kadar
yükleniyor durumu gösterilir.

Host (`features/lottery/components/basvuru-sihirbazi.tsx`):
```tsx
// G45 Faz 3 (E21) — çapraz-adım kuplajı BURADA yaşar. Silinecek dialog üç senkron
// useEffect taşıyordu (application-form-dialog.tsx:214-259); dar adım formları bunları
// taşıyamaz. Host tam değer nesnesini tutar, her adıma dilimini verir, geçişte çapraz
// kuralları uygular. Sunucu CHECK'i son güvenlik ağıdır.
const [adim, setAdim] = useState(1);
const [deger, setDeger] = useState(baslangicDegeri);
```
Adım geçişinde ileri gitmek o adımın doğrulamasını gerektirir; geri gitmek serbest.
`KaydedilmemisUyari kirli={...}` sayfadan ayrılışta devrede.

- [ ] **Adım 4: Adım 1 (Çocuk) ve adım 2 (Veli)**

Adım 1 alanları: `childFirstName`, `childLastName`, `birthDate`, `gender`, **`specialEducation`**.
**E22: `specialEducation` kutusu SERBEST** — kilitli değil. Yanında açıklama:
`'İşaretlerseniz son adımda sağlık verisi onayı gerekecek.'`

Adım 2: `guardianName`, `guardianPhone`, `guardianEmail`.

Her adım kendi dar RHF formunu kurar (`applicationV2Schema`'nın o adıma ait `pick`'i),
geçerse `onNext(values)` ile host'a döner.

- [ ] **Adım 5: Mutasyon + tam süit + commit**

Mutasyon: adım 1'in doğrulama kapısını kaldır → "adım 1 doğrulaması geçmeden İleri gitmez"
KIRMIZI düşsün. Ayrı olarak: `saveApplication`'ı adım 2'de çağır → "ağ çağrısı 4. adımdan
önce yapılmaz" KIRMIZI düşsün.

---

## Görev 9: Sihirbaz adım 3 — Kura ve Öncelik

**Neden ayrı görev:** Fazın en karmaşık doğrulaması. Spec §7 bu adımı iki bölüme ayırmayı
istiyor: "Bu başvuru kuraya nasıl girsin?" ve "Öncelik ve sınıf tercihi".

**Files:**
- Modify: `apps/web/src/features/lottery/components/sihirbaz-adimlari.tsx`
- Modify: `apps/web/tests/routes/lottery-application-sihirbaz.test.tsx`
- Modify: `apps/web/src/features/lottery/messages.ts`

**Interfaces:**
- Consumes: Görev 7'nin `applicationV2Schema` kural listesi · `LOTTERY_POSITIONS` ·
  `DOGRUDAN_REASON_CODES` · `HAVUZ_DISI_REASON_CODES` · `fetchClasses` (preferredClassIds).

- [ ] **Adım 1: Kural matrisini kur**

Görev 7'nin raporundaki TAM kural listesini al ve her kural için bir pozitif + bir negatif test
yaz. En az:
- `havuz` seçiliyken gerekçe alanı HİÇ görünmez
- `dogrudan` seçiliyken yalnız `DOGRUDAN_REASON_CODES` sunulur
- `havuz_disi` seçiliyken yalnız `HAVUZ_DISI_REASON_CODES` sunulur
- `okul_karari` seçilince not ZORUNLU (boş bırakılırsa İleri gitmez)
- `diger` seçilince not ZORUNLU
- `ageGroupKeyOverride` yalnız `dogrudan`'da görünür
- Konum değişince eski gerekçe TEMİZLENİR (dialogun senkron `useEffect`'inin karşılığı)

- [ ] **Adım 2: Uygula**

Görsel: spec §7 iki bölüm istiyor. `RadioGroup` ile konum, altında koşullu gerekçe alanı,
ayrı bir bölümde öncelik bayrakları + sınıf tercihi.

**E21:** konum→gerekçe temizliği host'ta yapılır, adım formunda `useEffect` ile DEĞİL.

- [ ] **Adım 3: Mutasyon + commit**

Mutasyon (üç ayrı): `okul_karari` not zorunluluğunu kaldır · `ageGroupKeyOverride` kapısını
kaldır · konum değişiminde gerekçe temizliğini kaldır. Üçü de KIRMIZI düşsün.

---

## Görev 10: Sihirbaz adım 4 — Onaylar, Özet, Oto-taslak

**Files:**
- Modify: `apps/web/src/features/lottery/components/sihirbaz-adimlari.tsx` ·
  `basvuru-sihirbazi.tsx`
- Create: `apps/web/src/features/lottery/taslak.ts`
- Modify: `apps/web/tests/routes/lottery-application-sihirbaz.test.tsx`

**Interfaces:**
- Consumes: `CONSENT_TYPES` · `HukukiMetinModal` · `fetchDocumentCatalog` (belge bilgi şeridi) ·
  `saveApplication`.

- [ ] **Adım 1: Kırmızı testler**

```tsx
it('özet dört adımın verisini künye olarak gösterir (form alanı tekrarı DEĞİL)', async () => {});
it('her özet bloğunda Düzenle düğmesi var ve ilgili adıma döner', async () => {}); // E23
it('specialEducation işaretliyse sağlık onayı zorunlu işaretlenir ve nedeni yazar', async () => {}); // E22
it('sağlık onayı verilmeden gönderilemez (specialEducation işaretliyken)', async () => {});
it('belge bilgi şeridi katalogdan aktif zorunlu belgeleri listeler', async () => {});
it('specialEducation işaretliyse şeritte RAM raporu da görünür', async () => {});
it('gönderim TEK saveApplication çağrısı yapar ve payload bugünküyle BİREBİR aynıdır', async () => {});
it('dönem özette salt-okunur görünür', async () => {}); // E30
it('taslak 10 sn sonra yazılır ve dönüşte geri yükleme sorulur', async () => {});
it('başarılı kayıttan sonra taslak SİLİNİR', async () => {}); // E24
it('24 saatten eski taslak okunmaz ve silinir', async () => {}); // E24
it('rıza onayları taslağa YAZILMAZ', async () => {}); // E24
```

- [ ] **Adım 2: Belge bilgi şeridi**

K-G45-1 gereği evrak SORULMAZ; 4. adımın altında bilgi şeridi:
`'Kesin kayıtta şu belgeler istenecek: …'` — `fetchDocumentCatalog(orgId)`'den
`aktif && zorunluluk === 'zorunlu'`; `specialEducation` işaretliyse ek olarak
`kosul === 'ozel_egitim'` (RAM) satırı.

- [ ] **Adım 3: Oto-taslak (`taslak.ts`)**

```ts
// features/lottery/taslak.ts — G45 Faz 3 (E24). teknik-mimari.md §10.4'ün repodaki İLK
// uygulaması. Emsal: features/dashboard/components/gorevler-checklist.tsx:34-83
// (try/catch'li oku/yaz — localStorage her ortamda çalışmaz).
//
// ⚠ Rıza onayları (consent*) taslağa YAZILMAZ: rıza bilinçli bir eylemdir, tarayıcı
// deposundan geri yüklenmesi anlamını zedeler.
const TTL_MS = 24 * 60 * 60 * 1000;
export function taslakAnahtari(orgId: string, applicationId: string | null): string
export function taslakOku(anahtar: string, simdi: number): TaslakDeger | null  // TTL'i geçmişse siler
export function taslakYaz(anahtar: string, deger: TaslakDeger, simdi: number): void
export function taslakSil(anahtar: string): void
```
`simdi` parametre olarak geçer (test edilebilirlik; `Date.now()` bileşende okunur).

Host 10 sn'de bir yazar (debounce), başarılı kayıtta `taslakSil` çağırır.
Dönüşte taslak varsa `ConfirmDialog` ile "Taslağı geri yükle?" sorulur.
**Düzenleme modunda taslak yalnız kullanıcı bir alana dokunduktan SONRA yazılır.**

- [ ] **Adım 4: Mutasyon + tam süit + commit**

Mutasyon (üç): başarıda `taslakSil`'i kaldır · TTL kontrolünü kaldır · rıza alanlarını taslağa
ekle. Üçü de KIRMIZI düşsün.

---

## Görev 11: `ApplicationFormDialog` siliniyor

**⚠⚠ BU GÖREV KULLANICI ONAYI GEREKTİRİR.** CLAUDE.md: "Dosya veya kod bloğu silmeden önce
bana sor." G45 serisinde bugüne kadar hiçbir dosya silinmedi — emsal yok.

**Uygulayıcı: Adım 1'i yapıp DUR ve kontrolöre bildir. Onay gelmeden silme.**

**Files:**
- Delete: `apps/web/src/features/lottery/components/application-form-dialog.tsx` (652 satır)
- Modify: `apps/web/src/routes/lottery/applications.tsx`
- Modify: `apps/web/tests/routes/lottery-applications.test.tsx`
- Modify: `apps/web/tests/features/hukuki-metin.test.tsx` (E35)

- [ ] **Adım 1: Silme envanteri çıkar ve ONAY BEKLE**

Rapora yaz:
- Dosyanın dışa açtığı her sembol ve her çağıranı (`grep`)
- İçinde olup BAŞKA YERDE KULLANILMAYANLAR (silinecek)
- İçinde olup BAŞKA YERDE DE kullanılanlar (Görev 7 `applicationV2Schema`'yı taşıdı — başka
  var mı?)
- `applications.tsx`'te ölü kalacak importlar: `ApplicationInput` (tip-only import — eslint
  bazen sessiz kalır, ELLE kontrol et) · `dialogDefaultValues` · dialog state'i.
  **`PRIORITY_FLAG_KEYS` ÖLÜ DEĞİLDİR — SİLME.**
- Test envanteri: her `describe`/`it` için "silinecek / sihirbaza taşınacak / aynen kalır"

**DUR. Kontrolör onayı gelmeden Adım 2'ye geçme.**

- [ ] **Adım 2: Düğmeler `Link` olur**

`applications.tsx`: "Başvuru Ekle" (İKİ ayrı yerde — `messages.ts:90 yeniBasvuru` ve
`:148 bos.eylem`) ve satır "Düzenle" → `<Button asChild><Link to="…">`.

**⚠ TUZAK:** mevcut testlerde kilitli dönem koruması `queryByRole('button', …)` ile negatif
iddia ediyor. `Link`'e dönüşünce bu iddialar **sessiz yeşil** olur — kilit koruması kırılsa
bile test geçer. Üç iddiayı `queryByRole('link', …)` olarak YENİDEN YAZ.

- [ ] **Adım 3: Testleri taşı, dosyayı sil**

Taşınacak `describe`'lar → `lottery-application-sihirbaz.test.tsx`.
`classes/api` mock'u da taşınır (sihirbaz 3. adım `preferredClassIds` için kullanıyor).

**E35:** `hukuki-metin.test.tsx:288-316` §D bloğunu sihirbaz 4. adımını hedefleyecek şekilde
YENİDEN YAZ (mock kurulumu baştan: `use-organization`, `use-permission`, router sarmalayıcı).
Silme — testin ölçtüğü şey (hukuki metin modalının başvuru akışında açılması) gerçek.

**Flake:** `lottery-applications.test.tsx`'in flake'i üç `setSystemTime`'lı testten geliyor
(geriye alınan saat canlı TanStack timer'ını taşırıyor) ve üçü de dialog testi — zaten
taşınıyor. Sihirbaz test dosyasında `setSystemTime`'ı **render'dan ÖNCE** al.

- [ ] **Adım 4: Tam süit + commit**

`npm run build` (tsc) ölü import kalmadığını kanıtlar. Bundle ölçümünü rapora yaz —
**sihirbaz lazy olduğu için entry DEĞİŞMEMELİ**; değiştiyse statik import kaçmıştır.

---

## Görev 12: Toplu tebligat (K-G45-11, E34)

**Files:**
- Modify: `apps/web/src/features/documents/components/evrak-ozet.tsx`
- Modify: `apps/web/src/features/documents/components/tebligat-modal.tsx`
- Modify: `apps/web/src/features/documents/messages.ts`
- Modify: `apps/web/tests/routes/documents.test.tsx`

**Interfaces:**
- Consumes: `filterDocumentRows` + `sortDocumentRows` (Faz 2) · `missingDocs` ·
  `buildTebligatMetni(orgAdi, veliAdi, ogrenciAdi, eksikler, childId)` ·
  `logCommunication(orgId, 'tebligat', action, title, targetSummary, recipientCount)` ·
  `belgeAdiylaYazdir`.

**E34:** matrise checkbox kolonu EKLENMEZ. Özet şeridine "Filtrelenenlerin tümüne tebligat"
düğmesi gelir. Seçim kümesi = ekranda filtrelenmiş ve eksik evrakı olan satırlar.

- [ ] **Adım 1: Kırmızı testler**

```tsx
it('toplu tebligat düğmesi filtrelenmiş ve EKSİĞİ OLAN satır sayısını gösterir', async () => {});
it('tıklayınca her öğrenci için ayrı tebligat metni üretir (birleştirilmiş tek metin DEĞİL)', async () => {});
it('yazdırma alanı yalnız düğmeye basılınca render edilir', async () => {
  // ⚠ koşulsuz render KVKK sızıntısı bekçisini tetikler; EvrakOzet'in state-kapılı kalıbı
});
it('communication_logs a TEK satır yazar, recipient_count = N', async () => {});
it('eksiği olan öğrenci yoksa düğme devre dışı', async () => {});
```

- [ ] **Adım 2: Uygula**

Her öğrenci için `buildTebligatMetni` ayrı ayrı çağrılır; çıktılar ayrı sayfalar olarak
yazdırma alanına dizilir (resmî yazı biçimi bozulmaz — birleştirme YOK).

`logCommunication` **tek çağrı**: `recipientCount = N`, `targetSummary` filtre özetini taşır.

**Yazdırma alanı state-kapılı** (`EvrakOzet`'in mevcut `raporYazdir` kalıbı) — koşulsuz render
edilirse özet şeridinin "Yazdır" düğmesi N tebligatı da basar.

- [ ] **Adım 3: Mutasyon + commit**

Mutasyon: yazdırma alanını koşulsuz render et → ilgili test KIRMIZI düşsün.
Ayrı olarak: `recipientCount`'u 1 yap → log testi KIRMIZI düşsün.

---

## Görev 13: Doküman senkronu ve Faz 3 kapanış raporu

**⚠ BU GÖREV KOD VE MIGRATION'A DOKUNMAZ.** Kırık bulursan DÜZELTME — raporun "Kapsam dışı
bulgular" bölümüne yaz.

**Files:**
- Modify: `teknik-mimari.md` · `docs/audit/45-evrak-takibi.md` ·
  `docs/superpowers/specs/2026-09-03-g45-evrak-takibi-design.md`

- [ ] **Adım 1: Spec'in DÖRT hatasını düzelt**

Bu planın "Spec düzeltmeleri" bölümündeki dördü: `kura_kilitli` · E17 çelişkisi · §6.6'nın
KAPANDI işareti · `plan(N)` sayıları. **Her düzeltmeyi gerçek dosyadan doğrula** — Faz 2'nin
en pahalı doküman hatası bir sayının ilerleme kaydından kopyalanıp dosyanın okunmamasıydı.

- [ ] **Adım 2: `teknik-mimari.md`**

- §7.2r — `get_guardian_documents` `not_metni` · `upsert_child_with_guardians` rıza kapısı
- §7.4 — iki migration + `fetchApplication`
- §9.3 — `BelgeKarti` bileşeni
- §11.1 — başvuru sihirbazı (iki rota) · veli `evraklar` alt-rotası · `/documents` toplu tebligat
- §16 — KVKK: veliye gösterilen düzeltme notu · `special_education` rıza kapısı
- §19 — K-G45-11..14 ve E19..E35

- [ ] **Adım 3: Kapanış raporu §10**

Faz 2'nin §9'unu SİLME; §10 olarak Faz 3 bölümü ekle: teslim · **bizzat koşulan** beş komutun
çıktısı · kontrolörün TÜM ruling'leri (ilerleme kaydından, EKSİKSİZ) · planın kusurları ·
devirler · 🔒 kullanıcı adımları.

**🔒 kullanıcı adımlarına MUTLAKA:**
- **İki temada görsel tur — Faz 2'den DEVREDEN borçla birlikte.** Faz 2'nin üç ekranı hiç
  tarayıcıda görülmedi; Faz 3 üç yüzey daha ekliyor. Birikmiş borç: `/documents` · `/settings/evrak` ·
  çocuk detayı Evraklar · sihirbazın dört adımı · veli evrak sayfası · veli "Bugün" şeridinin
  dört kartlı ızgarası.
- v3.0 hukuki metin yayın uyarısı (Faz 2'den devam).
- Spec §10.3'ün el ile duman listesi.

- [ ] **Adım 4: Son doğrulama ve commit**

Beş komutu bizzat koş, çıktıları rapora yapıştır. `git status` temiz olmalı.

---

## Faz 3 kapanış ölçütleri

1. On üç görev DONE, her biri kendi commit'inde.
2. `npx -y supabase@2.116.0 test db` → `Result: PASS`, dosya sayısı ≥ 107.
3. `npm run test` → tüm dosyalar PASS, `skip` YOK.
4. `npm run lint` → çıktı BOŞ.
5. `npm run build` → yalnız bilinen rolldown chunk uyarısı.
6. `npm run check:bundle` → ≤ 260 KB.
7. Bütün-dal final incelemesi (fresh reviewer, tüm Faz 3 diff'i) temiz.
8. `git status` temiz; **PUSH YAPILMADI**.
9. Kapanış raporu §10 yazılı, ölçümler bizzat koşulmuş.
10. Görev 11'in silme işlemi için **kullanıcı onayı alınmış ve ledger'a yazılmış**.
