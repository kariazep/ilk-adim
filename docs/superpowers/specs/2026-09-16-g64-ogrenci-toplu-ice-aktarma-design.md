# G64 — Öğrenci toplu içe aktarma (Excel) · Tasarım (2026-09-16)

**Üst belge:** `docs/superpowers/plans/2026-09-09-kalan-isler-yol-haritasi.md` Faz 8 madde 8.2 ←
`teknik-mimari.md` §11.1 #35 (`/children/import`, "papaparse + kardeş-veli eşleme + Idempotency-Key"),
§14.1 / §15.1 v1.1 "öğrenci toplu içe aktarma", §15.2 ikinci müşteri kontrol listesi.
**Yöntem:** `fable-opus-sonnet` iş akışı, dalga başına bir koşu; Fable kod yazmaz.
**Durum:** kullanıcı kararları K1-K4 alındı (2026-09-16), tasarım §1-§4 bölüm bölüm onaylandı.
**Numara:** G64 — G63 yol haritasında deneme-bitiş e-postasına (Faz 0 U3, 🔒) ayrılmıştır, dokunulmaz.

## 0. Kapsam ve kararlar

Keşif (Fable, bugünkü koda karşı grep; alt ajan yok):

| Kalem | Bugünkü durum | Kaynak |
|---|---|---|
| Yazma yolu | tarayıcı → `manage-child` EF (`action:'upsert'`) → `upsert_child_with_guardians(jsonb)` SECURITY DEFINER; çocuk başına tek çağrı; EF ince katman, idempotency/oran sınırı YOK | `supabase/functions/manage-child/index.ts:90-98`, `apps/web/src/features/children/api.ts:481-558` |
| RPC kuralları | `child.create` yetkisi · ≥1 veli, tam 1 birincil, ≥1 yasal temsilci · yakınlık beyaz listesi `anne,baba,anneanne,babaanne,dede,vasi,diger` · payload içi mükerrer telefon/guardian_id reddi · **kardeş tekilleştirme**: normalize telefonla mevcut `guardians` satırı YENİDEN KULLANILIR (ad güncellenmez) · kota `plans.max_children` (advisory lock, `cocuk_limiti`; aktif/trialing abonelik yoksa `abonelik_yok`) · `child.created` denetim kaydı | `supabase/migrations/20260909110000_g57_upsert_class_id_koruma.sql:37-571` |
| Kampüs | `children.location_id` BEFORE INSERT trigger'ıyla türer: `class_id` → `classes.location_id`, yoksa org'un TEK aktif lokasyonu, yoksa NULL → NOT NULL reddeder. RPC INSERT'i `location_id` almaz → **çok kampüslü okulda sınıfsız çocuk yaratılamaz** | `20260812100000_g20_lokasyon_kolonlar.sql:104-146` |
| Sınıf adı | `classes.name` okul içinde TEKİL DEĞİL (yalnız `(organization_id, id)` unique); `academic_year` zorunlu | `20260727221226_domain_core.sql:11-22`, `20260815110000_g23:69` |
| Kota değerleri | trial 30 · starter 50 · pro 150 · enterprise NULL (sınırsız) | `20260727214711_platform.sql:220-224` |
| Excel altyapısı | `exceljs@^4.4.0` yalnız dinamik import; `lib/excel.ts` YALNIZ yazma (`xlsxWorkbookOlustur`/`xlsxIndir`); okuma (`workbook.xlsx.load`) hiç kullanılmamış; `papaparse` repoda YOK | `apps/web/src/lib/excel.ts`, `apps/web/package.json:41`, `teknik-mimari.md:119` |
| Sihirbaz kalıbı | G45 dört adımlı başvuru sihirbazı: host state makinesi + `AdimPatikasi` + `KaydedilmemisUyari` | `features/lottery/components/basvuru-sihirbazi.tsx`, `components/ui/adim-patikasi.tsx` |
| Dosya seçme | `components/ui/file-trigger.tsx` (`accept` + `onFileSelect`) | — |
| Idempotency | `_shared/idempotency.ts` `withIdempotency(service, key, orgId, fn)`; anahtar çıplak UUID; yalnız service_role client | `supabase/functions/_shared/idempotency.ts:60-120`, `manage-lottery/index.ts:54` |
| Oran sınırı | `_shared/rate-limit.ts` `assertRate(service, key, limit, windowSec)` → `RateLimitExceededError` (`hiz_siniri`) | `supabase/functions/_shared/rate-limit.ts:43-49` |
| Denetim kataloğu | `AUDIT_ACTIONS` union + `AUDIT_ISLEM_ETIKETLERI: Record<AuditAction,string>` + teknik-mimari §7.2c listesi + parite testi; yeni eylem = 4 yer birlikte (G46 dersi) | `packages/shared/src/audit-actions.ts`, `features/audit/etiketler.ts:33`, `teknik-mimari.md:1817`, `tests/shared/audit-katalog-dokuman-paritesi.test.ts` |
| Rota | `/children` liste + `/children/new`/`:childId/edit`/`:childId` `RequireNotAccounting` bloğunda; `/children/import` YOK | `routes/router.tsx:440,470-473` |
| Damgalar | en büyük migration `20260916100000`; en büyük pgTAP `111_g61_hukuki_onay.sql` | `ls supabase/migrations`, `ls supabase/tests/database` |

**Kullanıcı kararları (2026-09-16):**
- **K1 (a) Dar şablon:** çocuk 5 alan + Veli 1 / Veli 2 beşer alan + birincil veli sütunu (**16 sütun**; brainstorm'da "17"
  denmişti, iki "birincil mi" kutusu tek sütuna indi). Vasi satırı, fotoğraf rızası, sağlık verisi, çocuk durumu şablona GİRMEZ.
- **K2 (a) Zaten kayıtlıysa atla ve uyar:** aynı ad + soyad + doğum tarihi (büyük/küçük harf duyarsız, silinmemiş) → satır
  "Zaten kayıtlı" rozetiyle işaretlenir, yazılmaz, sonuçta sayılır. Güncelleme YOK.
- **K3 (a) Hepsi ya hiç:** önizlemede tüm satırlar doğrulanır; hatalı satır varken düğme kapalı; temiz dosya TEK transaction'da
  yazılır (yeni RPC, mevcut çocuk RPC'sini içeriden çağırır); `Idempotency-Key` zorunlu.
- **K4 (a) Veli daveti YOK:** içe aktarma yalnız kayıt oluşturur; davet mevcut akışla tek tek (Resend 🔒, Auth e-posta sayı sınırı).

**Fable kararları (kullanıcıya bildirildi, itiraz gelmedi):**
- **F1** Dosya tavanı 500 satır ve 2 MB; üstü tek mesajla reddedilir (önizleme açılmaz). Kota aşımı (hazır > kalan) düğmeyi kilitler.
- **F2** Excel okuma `exceljs` ile (yeni bağımlılık YOK); teknik-mimari `papaparse` satırı "kullanılmadı" olarak revize edilir. CSV kabul edilmez.
- **F3** Oto-taslak YOK: önizleme yalnız bellekte; kişisel veri tarayıcı deposuna (localStorage) yazılmaz (G45 sihirbazından bilinçli sapma).
- **F4** Dosya sunucuya GİTMEZ; yalnız ayrıştırılmış satırlar JSON olarak gider. Sunucu her kuralı yeniden koşar (istemci doğrulaması UX içindir).
- **F5** Önizleme tablosu masaüstü işi: 375 px'te yatay kaydırma kabul (`overflow-x-auto relative`, G59 C-1 dersi); yapışkan kolon yok.
- **F6** Oran sınırı: okul başına saatte 20 yazma denemesi; deneme (dry run) çağrıları sayılmaz.

## 1. Akış ve ekran

**Giriş noktası:** `/children` liste sayfası başlığına "Excel'den içe aktar" düğmesi; yalnız `roleCan(role,'child.create')`
(owner, admin) görür. Hedef `/children/import` — `RequireNotAccounting` bloğunda, `/children/new` ile aynı sarmalayıcı; sayfa içinde
ikinci savunma `roleCan` → `UnauthorizedState`. Sidebar öğesi YOK.

**Sihirbaz (3 adım, `AdimPatikasi`; host state makinesi `use-ice-aktar.ts`):**

1. **Şablonu indir.** Tek düğme → tarayıcıda üretilen `ogrenci-sablonu_<tarih>.xlsx` iner (`lib/excel.ts` kalıbı, exceljs dinamik).
   Üç sayfa: **Öğrenciler** (16 başlık + 1 örnek satır, başlık satırı dondurulmuş) · **Sınıflar** (okulun aktif sınıflarının
   kopyalanacak metni; aynı ad birden çok dönemde varsa `Ad [2026-2027]` biçimi) · **Kurallar** (yakınlık, cinsiyet, Evet/Hayır
   değerleri, tarih biçimi `gg.aa.yyyy`, "Vasi formdan eklenir", tavan 500). Örnek satır gerçek kişi içermez.
2. **Dosyayı yükle ve önizle.** `FileTrigger` (`accept=".xlsx"`). Dosya tarayıcıda okunur → satır nesneleri → istemci doğrulaması
   (§2) → sunucu **deneme çağrısı** (`dry_run:true`, §3) → birleşik önizleme tablosu: satır no, ad soyad, doğum tarihi, sınıf, veli 1,
   veli 2, **durum rozeti** (*Hazır* / *Hata* / *Zaten kayıtlı*; Badge 5 tone içinde: success / danger / warning). Hatalı hücrede kısa
   mesaj; sarı uyarı satır altında ("Mevcut veli kaydı … kullanılır"). Üstte özet şeridi: toplam · hazır · hatalı · zaten kayıtlı ·
   **kalan kota** (sınırsız planda "sınırsız"). "İçe aktar" düğmesi yalnız `hatalı = 0 && hazır ≥ 1 && (kalan = null || hazır ≤ kalan)`
   iken açık; kapalıysa sebep görünür metinle (`role="status"`, G46 E-2 dersi — `title` yetmez). Yeni dosya seçilirse önizleme sıfırlanır.
3. **Sonuç.** "N öğrenci eklendi · M satır zaten kayıtlı olduğu için atlandı" + "Öğrenciler listesine dön" (query invalidation:
   `childKeys` kökü) + "Yeni dosya yükle" (adım 2'ye döner).

**Dört durum (her adım):** yükleniyor (sınıf listesi + deneme çağrısı; skeleton) · boş (dosyada satır yok → `EmptyState`) · hata
(§6) · yetkisiz (`UnauthorizedState`). Adım 2'de önizleme doluyken rota değişimi/sekme kapatma → `KaydedilmemisUyari`.

## 2. Şablon sütunları ve doğrulama

**Sütunlar (16; başlık metinleri `CHILDREN_METIN.iceAktar.sutunlar` — tek kaynak, şablon üretimi VE ayrıştırma bunu kullanır):**

| # | Grup | Başlık | Değer | Zorunlu |
|---|---|---|---|---|
| 1 | Çocuk | Ad | metin ≥ 2 | evet |
| 2 | Çocuk | Soyad | metin ≥ 2 | evet |
| 3 | Çocuk | Doğum tarihi | `gg.aa.yyyy` metni, Excel tarih hücresi ya da `yyyy-aa-gg`; geçerli takvim günü, gelecekte değil | evet |
| 4 | Çocuk | Cinsiyet | Kız / Erkek / boş (= Belirtilmemiş) → `female/male/unspecified` | hayır |
| 5 | Çocuk | Sınıf | "Sınıflar" sayfasındaki metin; boş bırakılabilir (tek kampüslü okulda) | hayır |
| 6-10 | Veli 1 | Ad Soyad · Telefon · E-posta · Yakınlık · Yasal temsilci | ad ≥ 3 · ≥ 10 rakam (rakam dışı temizlenir) · biçim (varsa) · Anne/Baba/Anneanne/Babaanne/Dede/Diğer · Evet/Hayır (boş = Evet) | ad, telefon, yakınlık |
| 11-15 | Veli 2 | aynı beş sütun | tamamı boşsa veli 2 yok; e-posta ve yasal temsilci hariç kısmen doluysa hata | hayır |
| 16 | — | Birincil veli | `1` ya da `2`; boş = 1 | hayır |

**İstemci doğrulaması (`@shared/children-import.ts` zod şeması + `dogrula.ts`; anında, ağsız):**
- Zorunlu alan / uzunluk / biçim kuralları yukarıdaki tablo; `guardianItemSchema`/`childFormSchema`'nın telefon, e-posta, doğum tarihi
  kuralları YENİDEN KULLANILIR (kopyalanmaz — ortak yardımcılar `normalizePhone`, `emailSchema`, `isValidCalendarDate`).
- Liste değerleri büyük/küçük harf ve Türkçe karakter toleranslı eşlenir (`kız`, `KIZ`, `Kiz` → `female`); tanınmayan değer hata.
- Yakınlık "Vasi" → hata `vasiFormdan` ("Vasi mahkeme kararıyla çocuk formundan eklenir").
- Veli 2 doluysa telefonu Veli 1'den farklı olmalı. Birincil `2` ise Veli 2 dolu olmalı. Her iki yasal temsilci de Hayır → hata.
- Dosya içi mükerrer: aynı ad + soyad + doğum tarihi (normalize) iki satırda → ikisi de hata `dosyaIciMukerrer`.
- Tamamen boş satırlar atlanır ve sayılmaz. Başlıklar **ada göre** eşlenir (sıra serbest, fazladan sütun yok sayılır); eksik başlık →
  dosya düzeyinde tek hata `sutunEksik` (eksik adlar listelenir), önizleme açılmaz.
- Formül hücresinde sonuç değeri okunur (`{formula,result}` → `result`); zengin metin düz metne indirgenir.
- Tavan: > 500 veri satırı ya da dosya > 2 MB → dosya düzeyinde hata.

**Sunucu doğrulaması (deneme çağrısı; §3'teki RPC, yazma modunda AYNI kod yolu):**
- Sınıf çözümü, çok-kampüs/sınıfsız, zaten kayıtlı, kalan kota, veli telefon-ad uyarısı.

**Engellemeyen uyarı:** veli telefonu okulda kayıtlı bir veliyle eşleşiyor ve ad (büyük/küçük harf duyarsız) farklı →
`veli_adi_farkli` + mevcut ad; metin: "Bu telefon kayıtlı veli **{ad}** ile eşleşiyor; mevcut kayıt kullanılır, dosyadaki ad yazılmaz."
(RPC'nin kardeş tekilleştirme davranışı; owner/admin zaten veli adlarını görür.)

## 3. Sunucu — RPC `public.import_children(p jsonb) returns jsonb`

Migration `supabase/migrations/20260917100000_g64_import_children.sql` (damga `20260916100000`'den BÜYÜK; plan kesinleştirir). Başında geri-alma SQL'i yorumu. `security definer`, `set search_path = public`. G40: üçlü revoke + `grant execute … to
authenticated, service_role`. Bekçi `95_g40_grant_paritesi.sql` otomatik ölçer.

**Girdi:**
```
{ organization_id: uuid, dry_run: boolean,
  rows: [ { index: int,                       -- Excel satır numarası (kullanıcıya geri yansır)
            child: { first_name, last_name, birth_date: 'YYYY-MM-DD',
                     gender: 'female'|'male'|'unspecified'|null, class_ref: text|null },
            guardians: [ { full_name, phone, email: text|null,
                           relation: 'anne'|'baba'|'anneanne'|'babaanne'|'dede'|'diger',
                           is_primary: bool, is_legal_representative: bool } ]   -- 1 ya da 2 öğe
          } ] }
```

**Kapılar (sırayla, her iki modda):**
1. `role_can(coalesce(current_role(v_org),''),'child.create')` değilse `yetkisiz` (coalesce fail-closed — Aşama 7 dersi).
2. `rows` dizi değil / 0 satır / > 500 satır / satır şekli bozuk (child veya guardians eksik, guardians 1-2 değil) → `gecersiz_girdi`.
3. Satır başına (yazmadan, sıra `index`):
   - **Sınıf:** `class_ref` normalize (trim, lower, çoklu boşluk tek). Aday küme: `classes` where `organization_id = v_org and
     deleted_at is null and location_id in (select public.current_location_ids(v_org))` (erişilemeyen kampüsün sınıfı "yok" sayılır —
     fail-closed, sızdırmaz). Eşleme: (a) `lower(name) = ref` → tam 1 → `class_id`; > 1 → `sinif_belirsiz`; (b) `ref ~ '^(.+) \[(.+)\]$'`
     → `lower(name) = grup1 and academic_year = grup2` → tam 1 → `class_id`; 0 → `sinif_bulunamadi`. `class_ref` NULL → `class_id` NULL.
   - **Çok kampüs:** `(select count(*) from locations where organization_id = v_org and is_active) > 1` ve `class_id` NULL → `kampus_gerekli`.
   - **Zaten kayıtlı:** `exists (select 1 from children c where c.organization_id = v_org and c.deleted_at is null and
     lower(trim(c.first_name)) = lower(trim(first_name)) and lower(trim(c.last_name)) = lower(trim(last_name)) and c.birth_date = birth_date)`
     → durum `zaten_kayitli` (hata DEĞİL, yazılmaz).
   - **Payload içi mükerrer** (aynı üçlü iki satırda) → her ikisi `gecersiz_girdi` (istemci zaten engeller; ikinci savunma).
   - **Veli uyarısı:** her veli için normalize telefonla `guardians` (org, silinmemiş) araması; bulunduysa ve `lower(full_name)` farklıysa
     `uyari: 'veli_adi_farkli', mevcut_veli_adi`.
   - Alan biçimleri (boş ad, geçersiz tarih, yakınlık listesi dışı, `vasi`, birincil sayısı ≠ 1, yasal temsilci 0, aynı telefon iki
     velide) → satır `hata` + `gecersiz_girdi` (RPC'nin kendi kapılarının erken aynası; tarih dönüşümü `begin/exception` ile 22007/22008
     sızdırmadan — G21 üslubu).
4. **Kota:** `select pl.max_children from subscriptions s join plans pl on pl.code = s.plan_code where s.organization_id = v_org and
   s.status in ('active','trialing') limit 1`; `not found` → `abonelik_yok`. `aktif = count(children active, deleted_at null)`;
   `kalan = limit − aktif` (limit NULL → NULL = sınırsız). Yazma modunda `kalan not null and yeni > kalan` → `cocuk_limiti` (döngüden ÖNCE).

**`dry_run = true` dönüşü (hiçbir yazma yok — pgTAP kilitler):**
```
{ dry_run: true, yeni: n, atlanan: m, hatali: h,
  kota: { limit: int|null, aktif: int, kalan: int|null }, cok_kampuslu: bool,
  satirlar: [ { index, durum: 'yeni'|'zaten_kayitli'|'hata', kod?: 'sinif_bulunamadi'|'sinif_belirsiz'|'kampus_gerekli'|'gecersiz_girdi',
                class_id?: uuid, uyari?: 'veli_adi_farkli', mevcut_veli_adi?: text } ] }
```

**`dry_run = false`:** herhangi bir satır `hata` ise `gecersiz_girdi` (tümü reddedilir). `durum = 'yeni'` satırlar `index` sırasıyla:
`perform public.upsert_child_with_guardians(jsonb_build_object('organization_id', v_org, 'child', jsonb_build_object('first_name',…,
'last_name',…,'birth_date',…,'gender',…,'class_id', class_id, 'status','active','photo_consent',false), 'guardians', <öğeler +
can_pickup true, is_emergency_contact false, receives_notifications true>))`. `special_education` anahtarı GÖNDERİLMEZ (K-G45-13 kapısı).
İç RPC'nin yetki/kota/advisory lock/kardeş tekilleştirme/`child.created` denetim kaydı AYNEN çalışır (yeniden yazılmaz). Döngü bitince
**tek** özet denetim kaydı: `audit_log(organization_id, actor_id, action='child.imported', entity_type='organization', entity_id=v_org,
diff={eklenen, atlanan, satir})` — çocuk/veli adı YAZILMAZ (D4 veri minimizasyonu; `entity_type` değeri plan aşamasında mevcut
org-düzeyi kayıtlarla hizalanır). Dönüş `{ dry_run:false, eklenen, atlanan }`. PL/pgSQL tek transaction → herhangi bir `raise`
tümünü geri alır (atomiklik pgTAP ile kanıtlanır).

**Performans:** 500 satır × iç RPC (advisory lock aynı transaction'da yeniden girilebilir) — hedef < 5 s yerel; plan Dalga A'da
`supabase/perf/` ölçüm betiği ile 500 satır ölçülür (G59 ölçüm reçetesi: db reset + ANALYZE).

## 4. Edge Function `manage-child` — `import` eylemi

- Gövde `{ action:'import', payload:{ organization_id, dry_run, rows } }`. Şekil ön kontrolü (dizi, ≤ 500) → `gecersiz_girdi`.
- `dry_run:true` → `userClient.rpc('import_children', { p })` → 200 + RPC gövdesi. Idempotency/oran sınırı YOK.
- `dry_run:false` → `Idempotency-Key` başlığı ZORUNLU (çıplak UUID; yoksa/biçimsizse 400 `gecersiz_idempotency_key`);
  `assertRate(service, 'import-children:' + orgId, 20, 3600)` (F6) → aşımda 429 `hiz_siniri`; `withIdempotency(service, key, orgId,
  fn)` içinde `userClient.rpc(...)`. `service` = yalnız bu iki yardımcı için oluşturulan service_role client (manage-lottery kalıbı;
  anahtar EF dışına çıkmaz, RPC çağrısı KULLANICI JWT'siyle kalır — kiracı izolasyonu RPC'de).
- `ERROR_STATUS`'a `hiz_siniri: 429`, `gecersiz_idempotency_key: 400` eklenir; `Access-Control-Allow-Headers`'a `idempotency-key`.
- `retryAfterSec` taşınmaz (G61 devri, ayrı Faz 8 kalemi); istemci sabit "bir saat içinde en fazla 20 deneme" metni gösterir.
- `npx -y deno@2 check supabase/functions/manage-child/index.ts` yeşil (CI `deno` adımı).

## 5. İstemci modülleri, metinler, denetim kataloğu

- `packages/shared/src/children-import.ts`: `IMPORT_SATIR_TAVAN = 500`, `IMPORT_DOSYA_TAVAN_BYTE = 2 * 1024 * 1024`,
  `importRowSchema` (alan adları İngilizce: `firstName…guardian2LegalRep, primaryGuardian`), `normalizeImportDate` (üç biçim →
  `YYYY-MM-DD`), `importRowToRpc` (satır → §3 `rows[i]` şekli), `dosyaIciMukerrerIndeksleri`. Etiket→değer eşlemeleri (Kız/Erkek,
  yakınlık, Evet/Hayır) ŞEMADA DEĞİL — `features/children/messages.ts` haritalarından beslenen `ayristir.ts`'de (metin UI'ya aittir).
- `apps/web/src/features/children/import/`: `sablon.ts` (3 sayfalı workbook; `xlsxWorkbookOlustur` genişletilmez — kendi küçük üreticisi,
  exceljs dinamik) · `ayristir.ts` (`File` → `HamSatir[]`; `workbook.xlsx.load(arrayBuffer)`; başlık eşleme; Date/formül/zengin metin) ·
  `dogrula.ts` (`HamSatir[]` → `OnizlemeSatiri[]`) · `use-ice-aktar.ts` (adım state makinesi, deneme sorgusu `useQuery`, yazma
  `useMutation`; idempotency anahtarı her ÖNİZLEME için bir kez `crypto.randomUUID()` ile üretilir ve o önizlemenin tüm yeniden
  denemelerinde AYNI kalır; yeni dosya → yeni anahtar) · `components/ice-aktar-sihirbazi.tsx`, `onizleme-tablosu.tsx`, `sonuc-adimi.tsx`.
- `features/children/api.ts`: `importChildren(payload, { idempotencyKey? })` → `supabase.functions.invoke('manage-child', { body,
  headers })`; hata `edgeErrorCode` ile koda çevrilir. `CHILDREN_HATA_MESAJLARI`'na `hiz_siniri`, `gecersiz_idempotency_key`,
  `cocuk_limiti` (varsa mevcut) eklenir; `mapChildError` kullanılır.
- `routes/children/import.tsx` (lazy chunk; exceljs dinamik → ana paket değişmez, `check:bundle` yeşil); `routes/children/index.tsx`
  başlığına düğme (`PageHeader` eylem yuvası); `router.tsx`'e rota.
- Metinler: `CHILDREN_METIN.iceAktar.*` (sütun başlıkları, kurallar sayfası satırları, adım adları, rozetler, özet, düğme sebepleri,
  hata/uyarı kodları → metin). Gömülü Türkçe literal YOK (UI_METIN bekçisi).
- Denetim kataloğu **4 yer birlikte**: `AUDIT_ACTIONS` + `'child.imported'` · `AUDIT_ISLEM_ETIKETLERI['child.imported'] = 'Öğrenciler
  Excel'den içe aktarıldı'` · teknik-mimari §7.2c listesi (satır 1817) · parite testi otomatik. `privacy/messages.ts:395` yorumu plan
  aşamasında kontrol edilir (ek harita varsa o da).
- Tasarım sistemi: yalnız `components/ui/`; Badge tone'ları success/danger/warning (rozet); tablo `overflow-x-auto relative`; iki tema;
  `/dev/showcase`'e önizleme tablosu + rozet üçlüsü bölümü (design-guard zorunlu).

## 6. Hata durumları (kullanıcıya görünen)

| Durum | Nerede | Davranış |
|---|---|---|
| Dosya okunamıyor (bozuk, `.xls`, CSV) | adım 2 | hata kutusu: "Dosya okunamadı. Şablonu indirip `.xlsx` olarak kaydedin." |
| Başlık eksik | adım 2 | dosya düzeyi hata, eksik başlıklar listelenir |
| > 500 satır / > 2 MB | adım 2 | dosya düzeyi hata, önizleme açılmaz |
| Deneme çağrısı düştü (ağ, 5xx) | adım 2 | hata durumu + "Yeniden dene" (aynı satırlarla) |
| Yazma: `cocuk_limiti` / `gecersiz_girdi` (liste bu arada değişti) | adım 2 | toast + deneme çağrısı otomatik yenilenir, rozetler güncellenir; düğme yeniden değerlendirilir |
| Yazma: `hiz_siniri` | adım 2 | toast "Bir saat içinde en fazla 20 içe aktarma denenebilir." |
| Yazma: ağ koptu / zaman aşımı | adım 2 | aynı `Idempotency-Key` ile otomatik 1 yeniden deneme; yine düşerse "Yeniden dene" düğmesi (aynı anahtar) |
| Yazma: `abonelik_yok` | adım 2 | mevcut abonelik mesajı (`CHILDREN_HATA_MESAJLARI.abonelik_yok`) |
| Oturum/yetki | her adım | `UnauthorizedState` |

## 7. Testler ve kabul kapıları

- **pgTAP** `supabase/tests/database/112_g64_import_children.sql` (≥ 16 assert): teacher/accounting `yetkisiz` · başka okulun sınıf adı
  `sinif_bulunamadi` · başka okuldaki aynı ad+doğum tarihi çocuk **yeni** sayılır (izolasyon) · erişilemeyen kampüsün sınıfı `sinif_bulunamadi`
  · `dry_run` sonrası `children`/`guardians`/`child_guardians`/`audit_log` sayıları DEĞİŞMEZ · `zaten_kayitli` atlanır, `eklenen` doğru ·
  payload içi mükerrer `gecersiz_girdi` · aynı ad iki dönemde → `sinif_belirsiz`; `Ad [yıl]` biçimi çözülür · iki aktif lokasyon + sınıfsız
  → `kampus_gerekli` · kota: `kalan` hesabı, yazmada `cocuk_limiti` ve 0 yazım · atomiklik: 3 satırın 3.'sü hatalı → 0 yazım · kardeş:
  aynı telefonlu iki satır → `guardians` +1, `child_guardians` +2, `veli_adi_farkli` uyarısı · `child.created` sayısı = `eklenen`;
  `child.imported` TEK satır, diff'te ad yok · > 500 satır `gecersiz_girdi` · abonelik yok `abonelik_yok`. Fikstür: `pgtap` mevcut demo
  org + ikinci org; `plan(N)` güncel. `has_index` yasak (90/91 notu).
- **vitest** (`tests/shared/children-import.test.ts`, `tests/features/children/import/*.test.ts(x)`, `tests/routes/children-import.test.tsx`):
  şema kuralları (her satır kuralı için kırmızı/yeşil çift) · tarih üç biçim · etiket toleransı (`kız/KIZ/Kiz`) · şablon: 3 sayfa,
  başlıklar `CHILDREN_METIN.iceAktar.sutunlar` ile BİREBİR (mutasyon kanıtı: başlık değişince kırmızı) · ayrıştırma: Date hücre, formül
  hücre, boş satır, sütun sırası karışık, eksik başlık · sihirbaz: 4 durum, düğme kilidi 4 kuralı, sonuç adımı, yeni dosya sıfırlama,
  idempotency anahtarı yeniden denemede sabit, yetkisiz · liste düğmesi rol görünürlüğü (owner/admin var, teacher yok) · audit katalog
  parite (otomatik) · design-guard/UI_METIN/ham-buton bekçileri.
- **Deno:** `deno check` manage-child.
- **Playwright** `apps/web/e2e/ogrenci-ice-aktar.spec.ts` (1 senaryo): demo-mudur → `/children/import` → şablon indir (download olayı,
  dosya adı) → fikstür `.xlsx` (test anında exceljs ile üretilir, depoda ikili dosya YOK; 3 satır: 2 yeni + 1 mevcut demo çocuk) →
  önizleme 2 Hazır / 1 Zaten kayıtlı → içe aktar → sonuç "2" → `/children` listesinde iki yeni ad. `global-setup` fikstür temizliği
  (63 §5 devri) bu spec'in KAPSAMI DIŞI; senaryo kendi eklediği çocukları benzersiz adla ekler.
- **Fable görsel tur (Dalga D):** 1280 ve 375 × açık/koyu, 3 adım + hata/boş/yetkisiz; Playwright MCP; bulgular D-1 dalgasına.
- **Tam kapı (Faz 9):** `tsc --noEmit` · `npm run lint` · `npm run test` · `npm run build` · `check:bundle` · pgTAP tam · deno;
  anti-pattern grep'leri (ham hex, `dark:`, ham `<button|<input`, gömülü literal, `not in (select`, `service_role` istemcide, damga sırası).

## 8. Kapsam dışı (bu spec'te YOK)

- Vasi satırları (mahkeme üçlüsü belge akışı ister — çocuk formu) · fotoğraf rızası ve sağlık verisi (rıza metin sürümü + kanal + IP ile
  kaydedilir, dosyadan alınamaz) · çocuk durumu (izinli/mezun/ayrıldı) · veli portal daveti (K4) · mevcut kaydı güncelleme (K2) · CSV
  (F2) · personel içe aktarma · servis güzergâhı / aidat planı atamaları · `retryAfterSec` (G61 devri) · e2e fikstür temizliği (G62
  devri) · 500 üstü dosyalar (parçalayıp iki kez yükleme).

## 9. Dalgalar (plan aşamasında görev kartına dönüşür; her dalga bir `fable-opus-sonnet` koşusu)

| Dalga | İçerik | Kabul (özet; plan ayrıntılandırır) |
|---|---|---|
| **A** | migration `import_children` + pgTAP 112 + perf betiği | pgTAP tam yeşil, 95 bekçisi yeşil, 500 satır ölçümü raporda |
| **B** | EF `import` eylemi + `@shared/children-import.ts` + `api.ts` + `messages.ts` + denetim kataloğu 4 yer | deno check, vitest şema/katalog, tsc |
| **C** | `sablon.ts` / `ayristir.ts` / `dogrula.ts` / hook / sihirbaz bileşenleri / rota / liste düğmesi / showcase + vitest | vitest, design-guard, bundle |
| **D** | Fable görsel tur + Playwright senaryosu (+ D-1 düzeltme dalgası gerekirse) | 8 ekran görüntüsü, e2e yeşil |
| **E** | docs: `docs/audit/65-ogrenci-toplu-ice-aktarma.md`, teknik-mimari (§7.2c, §11.1 #35, satır 119 papaparse, §19), CLAUDE.md damga notu, yol haritası 8.2, hafıza | Fable yazar |

Dosya sahipliği: A ve B ayrık; C'de `sablon/ayristir/dogrula` ile `hook/bileşen/rota` iki Sonnet'e bölünür, arayüz (`OnizlemeSatiri`,
`HamSatir`, `IceAktarDurumu`) Opus tarafından ÖNCEDEN yazılır.

## 10. Doküman etkileri

- `teknik-mimari.md`: §7.2c `child.imported` · §11.1 #35 ✅ G64 (papaparse → exceljs sapması) · satır 119 tablo (papaparse "KULLANILMADI") ·
  §19 satırı · §16'ya not: içe aktarma dosyası sunucuya gitmez, tarayıcı deposuna yazılmaz.
- `CLAUDE.md`: "yeni migration damgası" notu güncellenir (yeni en büyük damga).
- Yol haritası 8.2 KAPANDI; hafıza `kalan-isler-yol-haritasi` + yeni `g64-ogrenci-toplu-ice-aktarma`.
