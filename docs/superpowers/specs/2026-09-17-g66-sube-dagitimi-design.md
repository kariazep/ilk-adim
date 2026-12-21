# G66 — Şube dağıtımı ekranı (`/branches`) · Tasarım (2026-09-17)

**Üst belge:** `docs/superpowers/plans/2026-09-09-kalan-isler-yol-haritasi.md` Faz 8 madde 8.5 ← `teknik-mimari.md` §7.2b (`distributions`
şeması, "dengeli şube dağıtım algoritması — şema hazır, ekranı v1.1"), §11.1 (`/branches` redirect), §15.1 v1.1.
**Yöntem:** `fable-opus-sonnet` × 4 koşu (A SQL · B ortak modül · C ekran · D e2e) + Dalga E Fable. Fable kod yazmaz.
**Durum:** kullanıcı kararları K1-K4 (2026-09-17) + tasarım §1-§3 onaylı.

## 0. Keşif (Fable, koda karşı grep)

| Kalem | Bugünkü durum | Kaynak |
|---|---|---|
| `distributions` | `20260803110000_kura_sema.sql:143-170`: `organization_id, period, title, criteria jsonb, seed, status draft/applied, result jsonb, result_hash, applied_at, created_by, updated_at`; RLS yalnız `select` (owner/admin üyeler — `20260808120000:72`); yazma politikası YOK (RPC ile); tablo boş | migration + policy |
| Kura motoru dağıtımı | `packages/shared/src/lottery-engine.ts:704-1000` — aile birimleri → tekler; skor: özel eğitim tavanı 5000, "ayrı" 3000, cinsiyet/ay-yaş kova dengesi, doluluk; commit-reveal paritesiyle (SQL `lottery_engine`, `assignment_hash`, pgTAP sabit vektörler) kilitli → **dokunulmaz** | engine + `20260829130000` |
| Kura kayıt sınıfı | `enroll_application` v2'de `g41_atanan_sinif` (kurada atanan sınıf) → çocuk sınıflı doğar; Excel'den aktarılan (G64), nakledilen (G20) ya da sınıfı silinen çocuklar sınıfsız kalır | `20260903180000:505-525` |
| Sınıf | `classes.name, capacity int|null, age_group text|null ("3-4 yaş"), academic_year "2026-2027", shift sabah/ogle|null, location_id`; `fetchClasses` `children(count)` | `domain_core.sql:11-22`, `classes/api.ts:67` |
| Çocuk | `children.gender female/male/unspecified|null, birth_date, class_id, special_education, status, location_id`; kardeş = ortak veli (`child_guardians.guardian_id`) | `domain_core.sql:38-57` |
| Yetki | `class.manage: owner, admin` (`permissions.ts:29`) | — |
| Rota/menü | `router.tsx:545` `/branches → /` redirect; `nav-items.ts`'te `/branches` YOK | — |
| Yardımcılar | `lotteryShuffle(ids, seedHex)` (tohumlu, deterministik), `canonicalJson`, WebCrypto sha256 (`lottery-commitment.ts`), `AdimPatikasi`, `KaydedilmemisUyari`, `UyariKutusu`, `Badge` 5 tone, `Select` | `packages/shared/src/*`, `components/ui/*` |

## 1. Kararlar

- **K1 (a)** Dengeli yerleşim önerisi + elle düzeltme + uygula; taslak `distributions`'a (seed ile yeniden üretilebilir).
- **K2 (b)** Kapasite ve yaş grubu **sert**: öneri ihlal etmez, elle taşımada ihlal eden seçenek kapalı (+ sebep); uyan sınıf yoksa "yerleşemedi".
- **K3 (c)** İki mod: *Yalnız sınıfsızlar* (mevcut atamalar sabit, dengeye dâhil) / *Seçili sınıfları yeniden dengele* (uyarı kutusu; mevcut
  atamalar değişebilir).
- **K4 (a)** Kura motorunun kuralları aç/kapa anahtarlarıyla: cinsiyet dengesi · ay-yaş dengesi · kardeşler aynı sınıf · özel eğitim sınıf
  başına en çok N. Ağırlık kaydırıcısı yok. Kod: motora dokunmadan aynı skor mantığını taşıyan ayrı saf modül.
- **F1** Öneri istemcide (`@shared/class-distribution.ts`, saf, tohumlu), yazma sunucuda; sunucu sert kuralları yeniden doğrular.
- **F2** Yaş: eğitim yılı başlangıcı (`academic_year` ilk yılının 1 Eylül'ü) itibarıyla tam yıl; `age_group` `^\s*(\d{1,2})\s*-\s*(\d{1,2})\s*ya[sş]\s*$`
  (büyük/küçük harf duyarsız) → kapalı aralık; okunamıyorsa sınıfın yaş kısıtı YOK. Aynı desen SQL'de; parite testi.
- **F3** Ay-yaş kovaları: 12 aylık (`floor(ay/12)` → "3 yaş", "4 yaş", "5 yaş" …); denge = kova paylarının genel paya uzaklığı.
- **F4** Aile anahtarı: çocuğun velileri arasındaki EN KÜÇÜK `guardian_id`; aynı anahtarlı çocuklar kardeş birimi (zincir ilişkiler ayrı
  birim sayılabilir — bilinçli basitlik, spec §6).
- **F5** Tohum: 32 bayt rastgele (hex 64); "Yeniden üret" yeni tohum; taslak tohumu saklar → aynı girdi + tohum aynı sonuç (`result_hash`).
- **F6** Sürükle-bırak YOK; satırdaki `Select` ile taşıma (erişilebilirlik + 375).
- **F7** Yalnız `status='active'` çocuklar; kampüs süzgeci `current_location_ids` kapısıyla.

## 2. Algoritma (`@shared/class-distribution.ts`, saf)

Girdi: mod, seçili sınıflar (kapasite, yaş aralığı, mevcut sabit doluluk + sabit doluların cinsiyet/kova/özel eğitim sayıları), dağıtılacak
çocuklar, kurallar, referans tarihi, tohum. Adımlar:
1. Mod `yeniden_dengele`: seçili sınıflardaki çocuklar da havuza girer, o sınıfların sabit doluluğu 0 (seçili olmayan sınıflar hiç
   dokunulmaz). Mod `sinifsizlar`: yalnız `class_id null` çocuklar havuzda; seçili sınıfların mevcut çocukları sabit.
2. Birimler: `kardes` açıksa aynı aile anahtarlı çocuklar tek birim (boyut ≥ 2), diğerleri tek. Sıra: aile birimleri boyut azalan, sonra
   tekler; her grup içinde `lotteryShuffle` (tohum) sırası.
3. Her birim için uygun sınıflar: `kapasite null || mevcut + boyut ≤ kapasite` VE (yaş aralığı yoksa || her üyenin yaşı aralıkta).
   Uygun yoksa → `yerlesemeyen` (sebep: `kapasite` — hiçbir sınıfta yer yok; `yas_grubu` — yer var ama yaş uymuyor; `kardes` — birim
   birlikte sığmıyor: kardeş kuralı açıkken birim boyutu > her sınıfın kalan yeri ⇒ birim tekil olarak yeniden denenir, yine sığmıyorsa
   `kardes`).
4. Skor (küçük iyi): `ozelEgitimTavan != null` ise `5000 · max(0, seSonra − tavan)` + `cinsiyet` açıksa `1000 · |kızPayıSonra − genelKızPayı|`
   + `yas` açıksa `500 · Σ_kova |kovaPayıSonra − genelKovaPayı|` + `100 · dolulukSonra/kapasite` (kapasite null → 0). Eşitlikte tohumlu
   sınıf sırası. En düşük skorlu sınıfa yerleştir, sayaçları güncelle.
5. Çıktı: `yerlesen [{childId, classId}]`, `yerlesemeyen [{childId, sebep}]`, sınıf özetleri.
Deterministik; `Date.now`/`Math.random` YOK (tohum dışarıdan).

## 3. Sunucu (migration `20260917120000_g66_sube_dagitimi.sql`, üçlü revoke, `authenticated` grant)

- `get_distribution_roster(p jsonb)` STABLE DEFINER — `p = {organization_id, academic_year, location_id?}`; kapılar: `class.manage`,
  aktif abonelik; dönüş `{ cocuklar: [{child_id, first_name, last_name, birth_date, gender, class_id, special_education, family_key}],
  siniflar: [{class_id, name, capacity, age_group, academic_year, location_id, shift, mevcut}] }` — çocuklar `status='active'`,
  `deleted_at null`, `location_id in current_location_ids`, (`location_id` verildiyse eşit); sınıflar aynı süzgeç + `deleted_at null` +
  `academic_year`; `mevcut` = aktif çocuk sayısı; `family_key` = `min(guardian_id)` (yoksa null). PII: ad/soyad döner (owner/admin).
- `save_distribution(p jsonb)` DEFINER — `p = {organization_id, id?, title, period, criteria, result, result_hash}`; `criteria` şekli
  `{mod, class_ids[], location_id|null, kurallar:{cinsiyet,yas,kardes,ozel_egitim_tavan}, seed, referans_tarihi}`; `result` şekli
  `{yerlesen:[{child_id,class_id}], yerlesemeyen:[{child_id,sebep}]}`; `id` yoksa insert, varsa aynı org + `draft` şartıyla update
  (`applied` → `gecersiz_durum`); `title` 1-120; dönüş `id`.
- `apply_distribution(p jsonb)` DEFINER — `p = {organization_id, id}`; `pg_advisory_xact_lock(hashtext(org||':distribution'))`; taslak org'a
  ait + `draft`; her `yerlesen` satırı: çocuk aktif, silinmemiş, erişilebilir kampüste; sınıf org'da, silinmemiş, aynı kampüs; uygulama
  sonrası her sınıfın aktif çocuk sayısı ≤ `capacity` (null = sınırsız); yaş grubu SQL deseniyle; ihlal → `kapasite_asimi` / `yas_grubu_uyumsuz`
  / `gecersiz_girdi` (hiçbir yazma). Geçerse yalnız `class_id` değişenler `update children set class_id` (trigger'lar aynen); `status='applied'`,
  `applied_at=now()`; denetim: `distribution.applied` (`entity_type 'distribution'`, diff `{yerlesen, degisen, mod}`) + değişen her çocuk için
  `child.class_assigned` (`entity 'child'`, diff `{distribution_id, class_id_eski, class_id_yeni}` — ad YOK). Dönüş `{yerlesen, degisen}`.
- Katalog: `distribution.applied`, `child.class_assigned` → `audit-actions.ts` + `etiketler.ts` + teknik-mimari §7.2c + parite testi.
- Taslak listesi: doğrudan `select` (RLS `distributions_select`), son 10, `updated_at desc`.
- pgTAP `113_g66_sube_dagitimi.sql`: teacher yetkisiz · başka okulun sınıfı/çocuğu `gecersiz_girdi` · başka kampüs `gecersiz_girdi` ·
  kapasite aşımı reddi + 0 yazım (atomiklik) · yaş grubu uyumsuz reddi · `"3-4 yaş"`/`"3 - 4 YAŞ"` deseni geçer, `"karışık"` kısıt yok ·
  uygulama: `class_id` yalnız değişenlerde yazılır, `applied` + `applied_at`, `distribution.applied` 1 satır, `child.class_assigned` = değişen
  sayısı, ikinci uygulama `gecersiz_durum` · roster: `family_key` min guardian, `mevcut` sayısı, teacher görmez · save: applied taslağa
  update `gecersiz_durum`, başlık sınırı.

## 4. Ekran (`/branches`, `features/distribution/`)

Menü: "Kayıt" grubuna "Şube Dağıtımı" (`class.manage`). Üç adım (`AdimPatikasi`): (1) Kapsam ve kurallar — eğitim yılı (varsayılan en yeni),
kampüs (çoklu kampüste), mod (radio), sınıf çoklu seçimi (kapasite/yaş grubu/mevcut yanında), kural anahtarları + özel eğitim tavanı,
"Öneri üret"; taslak listesi (son 10; "Aç" → adım 2). (2) Öneri — sınıf kartları (doluluk `12/15`, kız/erkek, kova dağılımı, özel eğitim) +
satırlar (ad, yaş, cinsiyet, kardeş rozeti, özel eğitim rozeti, `Select` ile taşıma — ihlal eden seçenekler `disabled` + sebep metni);
"Yerleşemedi" bölümü (sebep); "Yeniden üret", "Taslağı kaydet" (başlık), "Uygula" (onay diyaloğu: "N öğrenci yerleşecek, M öğrencinin sınıfı
değişecek"). (3) Sonuç — sayılar + "Öğrenci listesine dön" + "Yeni dağıtım". Dört durum; kaydedilmemiş uyarısı; 375'te kartlar alt alta,
tablo `overflow-x-auto relative`.

## 5. Testler
- Shared: sabit vektörler (aynı tohum aynı sonuç; kapasite dolu → `kapasite`; yaş dışı → `yas_grubu`; kardeş birlikte; cinsiyet dengesi
  (10 kız 10 erkek 2 sınıf → 5/5); kova dengesi; `yeniden_dengele` seçili olmayan sınıfa dokunmaz; `tasimaUygunMu` ihlal kodları; yaş
  grubu ayrıştırma 6 örnek; yaş hesabı 1 Eylül).
- SQL↔TS parite: yaş grubu deseni.
- Rota/bileşen: 4 durum, mod uyarısı, öneri tablosu, `Select` kilidi, yerleşemedi, uygula onayı, sonuç, yetkisiz.
- e2e: yeni okul → Sınıflar'da 2 sınıf (kapasite 2) → 3 çocuk Excel'den (G64 senaryosunun yardımcısı) → `/branches` → sınıfsızlar → öneri:
  2 yerleşti 1 yerleşemedi (kapasite) → uygula → listede sınıflar.

## 6. Kapsam dışı
Sürükle-bırak · vardiya kriteri · veli bildirimi · kura sonuçlarını/tutanağını değiştirmek · öğretmen ataması · sınıf düzenleme ·
taslak yazdırma/paylaşım · zincir kardeş ilişkileri (A-B, B-C farklı veli) · birden çok eğitim yılı aynı anda · `distributions` grant'inin
daraltılması (`grant all … anon` mirası; RLS yazma politikası yok — G40 bekçisi kapsamında ayrı iş).
