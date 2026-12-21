# Kura v2 — Şeffaf, Mevzuata Uyumlu, Canlı Tören — Tasarım

**Tarih:** 2026-08-27 · **Durum:** kullanıcı onaylı tasarım (8 karar, brainstorming) → **revizyon 3**
(1. tur: 6 mercekli çürütme incelemesi, 122 bulgu → 117 ayakta; 2. tur: üç kontrolörlü tamlık
kontrolü, 44 kalem — tamamı bu sürümde ele alındı) · **Görev kodu:** G41 · **Öncülü:** §7.2b (2026-08-02 commit-reveal),
G30 Faz 5/C ön-kayıt + 5/D planlanan tarih · **Dayanak:** `docs/audit/41-kura-mevzuat-arastirmasi.md`.
**Master doküman:** `teknik-mimari.md` — bu spec onaylanınca §7.2b v3 + §19 karar satırları oradan
yazılır; çelişkide teknik-mimari.md kazanır.

## 0. Kararlar

### 0.1 Kullanıcı kararları (2026-08-27)

| # | Karar |
|---|---|
| K1 | **Özel anaokulu varsayılan, resmî şablon seçilebilir.** Kural seti kura tanımında şablondan (`ozel`/`resmi`) gelir; her parametre okulca düzenlenir. |
| K2 | **Kilit ve çekim ayrılır + dış rastgelelik (drand).** Taahhüt törenden ÖNCE ilan; tören anında tohum açılır. Yeni durum `locked`. |
| K3 | **Kimliksiz `/kura/:kod` + aday numarası.** Tam isim yalnız personel ekranı ve tutanakta. |
| K4 | **Aile grubu tek bilet, veli tercihi.** "Birlikte" → ya hepsi asil ya hepsi yedek; "ayrı" → bağımsız. Sınıf tercihi (`aynı/ayrı`) ayrıca. |
| K5 | **Doğrudan yerleştirme + havuz dışı**, ikisi de gerekçeli. |
| K6 | **Tek tören, yaş grubu başına ayrı asil/yedek kontenjanı**; 30 Eylül esaslı ay hesabı. |
| K7 | **Sınıf dağıtımı tören içinde** (aynı transaction); elle düzeltme yalnız kesin kayıtta gerekçeli sapma. |
| K8 | **Personel düğmesi, tören saati sonrası**; beacon 10 dk gelmezse salon entropisi. |

### 0.2 İnceleme sonrası mimari kararlar (Fable; kullanıcı spec incelemesinde onaylanır)

| # | Karar | Gerekçe |
|---|---|---|
| E1 | Dağıtım girdileri (kurallar, sınıf kapasiteleri, talepler, medyan, katman indeksi) **kilitte dondurulur ve payload'a girer**; tören motoru YALNIZ payload + gizli SE listesi + tohumla çalışır, tablo okumaz. | Tarayıcı ikizi sonucu üretemiyordu; kilit-tören arası kapasite/talep değişikliği sonucu değiştirebiliyordu. |
| E2 | Kamuya açık payload'da **sağlık bayrağı, ham öncelik bayrakları ve baş harf YOK**; katman indeksi + aile no + cinsiyet + yaş ayı var. Baş harf okul ayarıyla (`show_initials`, varsayılan KAPALI; baş harfler = **ad+soyadın** ilk grafemleri, §5.0). | Küçük havuzda "baş harf + cinsiyet + ay + kaynaştırma" kimliktir (KVKK md.6). K3'ün "baş harf" ayrıntısı ayara taşındı. |
| E3 | Dağıtım **asla çökmez**: yalnız kapasite serttir (kilit garantili); diğer kısıtlar yüksek ağırlıklı yumuşak, gevşetme olayı yazılır. | Tören anında çökme + kilit açılamaz = ölü uç. |
| E4 | `status`/`public` **IP sınırsızdır** (kod-başına tavanlar + önbellek başlıkları). `takip` yalnız **IP-bazlı kötüye-kullanım tavanı** taşır — fail 30/10dk, deneme 600/10dk (salon payı bol; N1, düzeltme turu 2 — önceki 10/240 tek-NAT salonu düşürebilirdi). | Salon Wi-Fi tek IP: onlarca izleyici kısa sürede takip sorgusu atar; dar bir eşik meşru trafiği 429'a düşürürdü. |
| E5 | `lottery_draw` **yalnız `service_role`**; EF kullanıcıyı doğrular, beacon'ı iki relay'den çeker, `actor_id` taşır. Relay'ler HER ZAMAN denenir; `salon` moduna yalnız kanıtlı başarısızlık + 10 dk sonrasında geçilir. | RPC BLS doğrulayamaz; authenticated grant'ı EF'i atlatırdı; "denemeden salon" şeffaflığı boşaltırdı. |
| E6 | Kilit açma/yeniden kilitleme **aday numarasını, nonce'u ve erişim kodunu korur**; yalnız yeni başvuru N+1 alır. Kilit açma/erteleme gerekçesi **kapalı kod listesi** (kamuya), serbest not yalnız denetimde. | Basılı aday kartı geçersizleşmesin; serbest metin PII sızdırır. |
| E7 | **Çekim sırası yaş gruplarında `max_months` AZALAN zorunlu** (büyükten küçüğe). Farklı gruptaki "birlikte" kardeşlerde **kader bağlama**: önceki (büyük) gruptaki bilet `placed` değilse sonraki gruptaki bilet asil çekilmez (önceki `reserve` → sonraki yedek kuyruğu başına; önceki `waitlisted` → sonraki da `waitlisted`); `placed` ise sonraki bilet en üst katman. | K4 vaadi gruplar arasında tutmuyordu; sıra okul-tanımlı kalsaydı bağ yönü ters dönebilirdi. |
| E8 | **Yedek çağırma** (`promote_reserve`, aile bileti atomik) ve **kilit sonrası vazgeçme** ürün akışına girer; onaylı kura satırları donuk, hareketler `lottery_placement_events`'te. | Yedek listesinin işlevi yoktu. |
| E9 | Tören saati **ertelenebilir** (`lottery_reschedule`; beacon turu yeniden hesaplanır, kamuya açık olay). | Tek yol tam kilit açmaydı. |
| E10 | Kamuya açık sayfa **`public_until`** (varsayılan `approved_at + 6 ay`) sonrası kapanır; hash kanıtları 410 gövdesinde kalır. | Süresiz açık veri (KVKK md.4). |
| E11 | **Havuz/doğrudan** her başvuru kilitte **erişim kodu** alır (8 karakter; ön-kayıt kökenli başvuruda `ON-…` takip kodu da kabul — önekle ayrışır); takip sorgusu kuranın `verify_code` bağlamında. `havuz_disi` başvurunun entry'si/kodu yoktur; velisi yalnız ön-kayıt koduyla ya da okuldan bilgi alır. | Panel başvurusunun velisine numara ulaştırma yolu yoktu; takip kodu org-yerel benzersizdi. |
| E12 | Ön-kayıt kabulü (`promote_prereg_submission`) velinin **rıza bayraklarını başvuruya taşır** (`consent_health_data := consent_sensitive`, `consent_at := consent_sensitive_at`, kanal panel). | Aksi hâlde `special_education` CHECK'i sağlanamazdı. |
| E13 | **Çekiliş ve dağıtım hash'i AYRILIR:** `result_hash` = çekiliş sonucu (grup\|rank\|no\|sonuç\|tür — kamu payload'ından BİT-BİT yeniden üretilir); `assignment_hash` = sınıf dağıtımı (SE girdisi gizli olduğundan sunucuda; kamu sınır denetimi: sınıf başına sayı + SE sayısı ≤ tavanlar). | Dağıtım skoru aday-bazlı SE'ye bağlı; SE kamuya açılamaz (E2) — tek hash'te tarayıcı ❌ görürdü. |
| E14 | Bir sınıf **yalnız BİR yaş grubunun** `class_ids`'inde yer alabilir (kilit hatası). | Paylaşımlı sınıfta kapasite/denge sayaçları gruplar arası bozulurdu. |

Yaklaşım (onaylı): canlı izleme = **`drawn_at`'e hizalı deterministik tekrar-oynatım + hafif
polling** (Realtime/websocket YOK); kural motoru = **DB saf plpgsql + `packages/shared` TS ikizi**.

## 1. Sorun

1. **Taahhüt kanıtı zayıf.** `lottery_lock_draw` kilit + tohum + çekim + açıklamayı TEK transaction'da
   yapar; `seed_hash` sonuçla aynı anda yayınlanır.
2. **Kural yok.** Öncelik yalnız elle `sibling`/`staff_child`. Yaş/ay, kardeş bağı, özel durum,
   kaynaştırma sınırı, sınıf dağıtımı yok; `classes.capacity` zorlanmıyor; `distributions` kodsuz.
3. **Veli yüzeyi yok.** Başvuru veli hesabına bağlı değil; `/dogrula` yalnız `sha256(seed)=seed_hash`
   doğrular; takip kodu sorgulanamaz. Yönetmelik md.11(5)(f): "**veliler huzurunda** kura".

## 2. Mevzuat → ürün kuralı

| Mevzuat | Ürün kuralı (v2) |
|---|---|
| Yaş 30 Eylül esaslı tamamlanmış ay (md.4, 11(5)(a)) | `reference_date` varsayılan = dönemin ilk yılı `-09-30`; kilitte yıl ≠ dönem ilk yılı → hata, gün-ay ≠ 09-30 → uyarı |
| Anaokulu 36-68; asıl 57-68; 36-56 kontenjan kalırsa; 69-71 ertelenmiş + önceki yıl okul öncesi almamış → öncelik (11(5)(c)) | `resmi` şablonu: **5 yaş 57-71 · 4 yaş 45-56 · 3 yaş 36-44**; `deferred_first_grade` bayrağı yalnız 69-71 ay + "önceki yıl okul öncesi almamış" (form yardım metni); kilitte bayrak-yaş uyumsuzluğu hata |
| Kayıt alanı önceliği (11(5)(f) ilk cümle) | `in_catchment` bayrağı (personel işaretler); resmî şablon katmanları `[['deferred_first_grade'],['in_catchment']]` (+ örtük "kalan herkes") |
| "Küçükler ancak kontenjan kalırsa" (TEGM SSS) | Resmî şablonda en büyük grupta aday > quota iken küçük gruba quota>0 → kilit UYARISI `kucuk_grup_kontenjani_mevzuat_uyarisi` (tutanakta not) |
| Özel kurum alt sınır 24 ay (ÖÖKY 51(2)(e)); 57 eşiği özel için de geçerli (51(1)) | `ozel` şablonu: **5 yaş 57-71 · 4 yaş 45-56 · 3 yaş 36-44 · 2 yaş 24-35** |
| Veliler huzurunda kura (11(5)(f)); usul boş | `/kura/:kod` + sahne modu; usul = bu spec'in şeffaf varsayılanı, okul takdiri |
| Şehit/gazi, RAM raporlu özel eğitim, koruma altındaki çocuk, millî sporcu (11(4), 12(5)); okul çalışanı çocuğu (12(7)) | `lottery_position='dogrudan'` + gerekçe kodu; kontenjandan düşer (`kalan_asil = quota − d`) |
| Kaynaştırma şube başına en fazla 2, **eşit sayıda** (ÖEHY 23(1)(ç)) | `special_education` (rıza kapılı) + `inclusion_max_per_class` (2) + skorda eşit dağılım terimi |
| Grup 10-20 (6(1)(b)); özel **en fazla 20, artırılamaz** (ÖÖKY 48(1)) | `class_capacity_max` varsayılan 20; `ozel`'de >20 HATA, `resmi`'de UYARI `kapasite_20_mevzuat_uyarisi` |
| Kardeş/ikiz aynı grup hükmü yok; cinsiyet/yaş dengesi uygulamada | Aile grubu + `class_preference`; denge yumuşak (§5.4 adım 6) |
| Kesin kayıt/yedek takvimi (uygulama örnekleri) | `ceremony_notes` (isteğe bağlı tarihler) tutanakta |
| %3 ücretsiz, adres doğrulama, e-Okul | Kapsam DIŞI |

## 3. Durum makinesi

`draft → locked → drawn → approved`. Yeni durum **`locked`** (`lotteries_status_check` genişler; mevcut
değerler DEĞİŞMEZ — §19). `lotteries_org_period_active_uq` → `where status in ('draft','locked','drawn')`.

| Durum | Giriş | Çıkış |
|---|---|---|
| draft | `save_lottery` | `lottery_lock` |
| locked | `lottery_lock` | `lottery_draw` · `lottery_unlock` (yalnız `now() < ceremony_at`) · `lottery_reschedule` |
| drawn | `lottery_draw` | `approve_lottery` |
| approved | `approve_lottery` | — |

- **`kura_onaylandi` kuralı (kapalı liste):** `approved` kurada `lotteries` / `lottery_results` /
  `lottery_entries` / `lottery_snapshots` satırlarını değiştiren her RPC `kura_onaylandi` fırlatır.
  MUAF (yalnız `applications.status` + `lottery_placement_events` yazar): `promote_reserve`,
  `save_application(withdraw → vacated)`, `enroll_application`; ayrıca `save_lottery` approved'da
  yalnız `ceremony_notes.onaylayan_unvan` ve `public_until` (yalnız KISALTMA) alanlarını kabul eder.
- **`save_lottery` durum-bazlı alan allowlist'i:** `draft` → tüm alanlar; `locked` → yalnız
  `commission_members`, `ceremony_notes` (kurallara/`ceremony_at`'a dokunuş → `gecersiz_durum`;
  saat değişikliği yalnız `lottery_reschedule`, kural değişikliği yalnız `lottery_unlock` sonrası);
  `approved` → yukarıdaki iki alan; `drawn` → hiçbiri (`gecersiz_durum`). Audit `lottery.updated {fields}`.
- **`kura_kilitli`** (locked/drawn/approved dönem): `save_application` create/update, `withdraw`
  (istisna §5.7), başvuru konum değişikliği (`save_application` dalı), `promote_prereg_submission`,
  `save_family_group`, `save_class_request` — 6 RPC dalı + `fetchPeriodLockStatus` + EF durum
  süzgeçleri `locked`'ı kapsar.
- **Kilit açma** `locked → draft`: yalnız `now() < ceremony_at` (aksi `toren_saati_gecti`);
  `unlock_reason_code` zorunlu (kapalı liste `gec_basvuru | geri_cekme | veri_duzeltme |
  kural_duzeltme | diger`, kamuya açık), `unlock_note` ≤500 yalnız `audit_log`. Adımlar §5.6.
- **Erteleme** `locked → locked`: yeni `ceremony_at > now() + 10 dk` (aksi `erteleme_araligi`);
  `reschedule_reason_code` kapalı liste `salon_gecikmesi | teknik_ariza | okul_karari | diger`
  (kamuya; not yalnız audit); `beacon_round` yeniden hesaplanır; `ceremony_stage := 'bekliyor'`;
  entries/tohum/hash'ler DEĞİŞMEZ; olay `rescheduled {old_ceremony_at, new_ceremony_at, old_round,
  new_round, reason_code}`. Bağlayıcı tur = son `beacon_pinned`/`rescheduled` olayındaki tur.
- **Tören evresi** (`lotteries.ceremony_stage`, kamuya açık): `bekliyor | baslatildi |
  beacon_bekleniyor | salon_girisi | cekildi`. Geçiş yazıcısı `lottery_set_stage(p{stage, failed?})`
  (service_role; izinli geçişler RPC'de denetlenir; `failed:true` → `draw_failed_at := now()`).
  "Töreni Başlat" düğmesi TEK'tir (K8): EF `draw` aksiyonu önce `baslatildi` yazar, beacon'ı çeker,
  `lottery_draw`'u çağırır; başarısızlıkta `beacon_bekleniyor`; yedek panel açılışı `salon_girisi`.

## 4. Veri modeli

Migration damgaları `20260828260000`'den BÜYÜK. G40 kuralı: yeni tablo/fonksiyon "kimse erişemez"
doğar; gereken `grant select … to authenticated` / `grant execute` açıkça verilir. **Gizli tablolar**
için açıkça `revoke all … from anon, authenticated, service_role` (G40 varsayılanları service_role'ü
kapsamaz; DEFINER RPC `postgres` sahipliğinde etkilenmez). Her yeni tabloya G38 `destek_yazma_bekci`
trigger'ı ve G25 `mfa_aal2_kapisi` restrictive policy (gizli tablolarda da: YALNIZ restrictive,
permissive policy yok). `applications`'a `unique (organization_id, id)` eklenir; yeni tabloların
`application_id` kolonları `(organization_id, application_id) → applications(organization_id, id)`
bileşik FK taşır (İSTİSNASIZ). Rollback SQL her migration başında yorum.

### 4.1 `lotteries` — yeni kolonlar

| Kolon | Tip | Anlam |
|---|---|---|
| `ceremony_at` | `timestamptz` | tören tarih-saati (K-D1 revizyonu). `planned_date` YALNIZ RPC-türetilir: `save_lottery`/`lottery_reschedule` `planned_date := (ceremony_at at time zone 'Europe/Istanbul')::date` yazar; istemci `planned_date` GÖNDERMEZ (üçlü sözleşme kaldırılır; TK3/TK4 pgTAP'ları `ceremony_at` üstünden yeniden yazılır). Pano şeridi `draft|locked` + dolu iken geri sayım. |
| `ceremony_stage` | `text not null default 'bekliyor'` | CHECK §3 listesi |
| `lock_no` | `int not null default 0` | kaçıncı kilit; `lottery_lock` başında `lock_no := lock_no + 1` (ilk kilit = 1), snapshot yeni `lock_no` ile yazılır |
| `unlock_count` | `int not null default 0` | kamuya açık |
| `beacon_chain` | `text` | `'quicknet'` — chain hash `52db9ba70e0cc0f6eaf7803dd07447a1f5477735fd3f661792ba94600c84e971`, period 3 sn, genesis 1692803367, `bls-unchained-g1-rfc9380` |
| `beacon_round` | `bigint` | `floor((extract(epoch from ceremony_at) - 1692803367) / 3) + 1` |
| `beacon_signature` | `text` | küçük harf hex 96 (`^[0-9a-f]{96}$`) |
| `beacon_randomness` | `text` | `sha256(decode(beacon_signature,'hex'))` hex — türetilir ve SAKLANIR |
| `beacon_mode` | `text` | CHECK `('drand','salon')` |
| `salon_entropy` | `text` | `^[0-9]{6}$`; `salon_entropy_method` CHECK `('veli_secimi','zar','diger')` |
| `mix_seed` | `text` | karma tohum hex (§5.0) |
| `rules_hash` | `text` | kanonik kural JSON sha256 |
| `assignment_hash` | `text` | sınıf dağıtımı hash'i (E13; `result_hash` çekilişin) |
| `commission_members` | `text[]` | ≤5 × ≤80 |
| `ceremony_notes` | `jsonb` | `{kesin_kayit_baslangic?, kesin_kayit_bitis?, yedek_cagirma_bitis?, itiraz_suresi_gun?, onaylayan_unvan?}` |
| `public_until` | `timestamptz` | E10; `lottery_draw` emniyet değeri `drawn_at + 12 ay` yazar (onaysız `drawn` süresiz açık kalmasın); `approve_lottery` `approved_at + 6 ay` ile daraltır; sonradan yalnız kısaltılabilir |
| `draw_failed_at` | `timestamptz` | `lottery_set_stage {failed:true}` yazar (tanı) |

`quota`/`reserve_count` **korunur, türetilir**: `save_lottery` `= Σ age_groups.*` yazar (UI göndermez);
verify/report/şerit toplam gösterir. `seed`/`seed_hash`/`payload_hash`/`result_hash`/`verify_code`/
`locked_at`/`drawn_at` korunur; `seed` = okul tohumu (törende açıklanır), `seed_hash` kilitte.

### 4.2 `applications` — yeni kolonlar

| Kolon | Kural |
|---|---|
| `lottery_position text not null default 'havuz'` | CHECK `('havuz','dogrudan','havuz_disi')` |
| `position_reason_code text` | CHECK konuma göre: `dogrudan` ∈ `('sehit_gazi','ozel_egitim','personel_cocugu','koruma_altinda','milli_sporcu','okul_karari','diger')`; `havuz_disi` ∈ `('yas_disi','belge_eksik','okul_karari','diger')`; `havuz` → NULL |
| `position_note text` | ≤500; `okul_karari`/`diger` için zorunlu |
| `age_group_key_override text` | yalnız `dogrudan`; kilitte grup listesinde olmalı |
| `special_education boolean not null default false` | CHECK `not special_education or consent_health_data`; CHECK `position_reason_code <> 'ozel_egitim' or (special_education and consent_health_data)`. Rıza geri çekilirse RPC `special_education := false` VE `position_reason_code='ozel_egitim'` ise `lottery_position := 'havuz', position_reason_code := null` yazar (audit diff not; kura kilitliyse payload zaten donuk — değişiklik yalnız sonraki kilide etki eder, audit'e `kura_kilitli_uyari` notu). |
| `family_group_id uuid` | bileşik FK → `application_family_groups(organization_id, id)`, FK NO ACTION; bağ temizliği `save_family_group` RPC'sinde (leave/delete dalı `applications.family_group_id`'yi açıkça null'lar) |
| `preferred_class_ids uuid[]` | sınıf tercihi (sabah/öğle) — yumuşak (§5.4 adım 6) |
| `withdrawn_after_lock boolean not null default false` | §5.7 |

Havuz sorgusu: `status='pending' and deleted_at is null and lottery_position in ('havuz','dogrudan')`.
`havuz_disi` `pending` kalır ("Kura dışı" rozeti; anonimleştirme cron'u `status='waitlisted' or
(status='pending' and lottery_position='havuz_disi')`, `position_note=null`). Ön-kayıt bağı:
`prereg_submissions.application_id` (MEVCUT kolon, unique) — yeni kolon gerekmez.

### 4.3 Yeni tablolar

```sql
create table application_family_groups (
  organization_id uuid not null references organizations(id) on delete cascade,
  id uuid primary key default gen_random_uuid(),
  period text not null,
  draw_together boolean not null default true,      -- K4
  class_preference text not null default 'ayni'
    check (class_preference in ('ayni','ayri','farketmez')),
  note text check (note is null or char_length(note) <= 500),
  created_by uuid not null references auth.users(id),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (organization_id, id)
);

create table application_class_requests (
  organization_id uuid not null references organizations(id) on delete cascade,
  id uuid primary key default gen_random_uuid(),
  period text not null,
  application_id uuid not null,
  other_application_id uuid not null,
  kind text not null check (kind in ('ayni','ayri')),
  source text not null default 'veli' check (source in ('veli','okul')),
  note text check (note is null or char_length(note) <= 500),
  created_by uuid not null references auth.users(id),
  created_at timestamptz not null default now(),
  check (application_id < other_application_id),   -- kanonik sıra; RPC girişte sıralar
  unique (application_id, other_application_id),
  foreign key (organization_id, application_id) references applications(organization_id, id) on delete cascade,
  foreign key (organization_id, other_application_id) references applications(organization_id, id) on delete cascade
);

create table lottery_entries (                 -- kilit artefaktı; kamuya açık kısım
  organization_id uuid not null references organizations(id) on delete cascade,
  id uuid primary key default gen_random_uuid(),
  lottery_id uuid not null references lotteries(id) on delete cascade,
  application_id uuid not null,
  candidate_no int not null,                   -- 1..N; kilit açılsa da KALICI (E6)
  age_group_key text not null,
  position text not null check (position in ('havuz','dogrudan')),
  tier_index int not null,                     -- §5.4 adım 5c; kilitte hesaplanır
  family_group_no int,                         -- candidate_no ASC ilk görülme sırası, 1'den
  draw_together boolean not null default false,
  class_preference text not null default 'farketmez',
  gender text not null default 'unspecified',
  age_months int not null,
  age_bucket text not null check (age_bucket in ('buyuk','kucuk')),
  preferred_class_ids uuid[] not null default '{}',  -- grubun class_ids'iyle kesişim, class_ids sırasında
  name_commitment text not null,               -- §5.0
  se_commitment text not null,                 -- §5.0; aday bazlı SE kamuya çıkmaz (E2)
  initials text not null,                      -- yalnız show_initials açıkken EF döndürür
  created_at timestamptz not null default now(),
  unique (lottery_id, candidate_no),
  unique (lottery_id, application_id),
  foreign key (organization_id, application_id) references applications(organization_id, id) on delete cascade
);

create table lottery_entry_secrets (           -- GİZLİ: üç rolden revoke; yalnız mfa restrictive policy
  organization_id uuid not null references organizations(id) on delete cascade,
  entry_id uuid primary key references lottery_entries(id) on delete cascade,
  nonce text not null,                         -- 16 hex; KALICI (E6)
  access_code text not null,                   -- 8 karakter, charset ABCDEFGHJKMNPQRSTUVWXYZ23456789
  special_education boolean not null
);
create unique index on lottery_entry_secrets (organization_id, access_code);

create table lottery_secrets (                 -- GİZLİ (aynı kalıp)
  organization_id uuid not null references organizations(id) on delete cascade,
  lottery_id uuid primary key references lotteries(id) on delete cascade,
  school_seed bytea not null
);

create table lottery_events (                  -- PII'siz; kamuya açık
  organization_id uuid not null references organizations(id) on delete cascade,
  id bigserial primary key,
  lottery_id uuid not null references lotteries(id) on delete cascade,
  seq int not null,
  kind text not null check (kind in ('locked','beacon_pinned','unlocked','rescheduled',
    'ceremony_started','beacon_fetched','beacon_fallback','seed_revealed','group_drawn',
    'assigned','constraint_relaxed','unmet_summary','drawn','approved','reserve_called')),
  payload jsonb not null default '{}',
  created_at timestamptz not null default now(),
  unique (lottery_id, seq)
);
-- PII kapısı (pgTAP): payload string alanlarında TCKN/telefon deseni yalnız hex-olmayan alanlarda
-- ve sınır kontrollü ((^|[^0-9a-f])\d{11}([^0-9a-f]|$)); tarih taşıyan alanlar sabit allowlist
-- (ceremony_at, old_ceremony_at, new_ceremony_at); isim alanı hiç yok.

create table lottery_unmet_requests (          -- personel; tutanak eki
  organization_id uuid not null references organizations(id) on delete cascade,
  id uuid primary key default gen_random_uuid(),
  lottery_id uuid not null references lotteries(id) on delete cascade,
  age_group_key text not null,
  candidate_no int not null,
  other_candidate_no int,
  kind text not null check (kind in ('ayni','ayri','aile_ayri','aile_gruplar_arasi',
    'aile_bolundu','tercih_sinif','kaynastirma_tavani','kapasite_bolme')),
  created_at timestamptz not null default now()
);

create table lottery_placement_events (        -- onay sonrası hareketler (E8)
  organization_id uuid not null references organizations(id) on delete cascade,
  id uuid primary key default gen_random_uuid(),
  lottery_id uuid not null references lotteries(id) on delete cascade,
  kind text not null check (kind in ('vacated','reserve_promoted')),
  application_id uuid not null,
  from_candidate_no int, to_candidate_no int,
  class_id uuid references classes(id) on delete set null,
  split boolean not null default false,        -- aile bileti gerekçeli bölündü
  note text check (note is null or char_length(note) <= 500),
  created_by uuid not null references auth.users(id),
  created_at timestamptz not null default now(),
  foreign key (organization_id, application_id) references applications(organization_id, id) on delete cascade
);
```

RLS: `application_family_groups`, `application_class_requests` → `applications` üzerinden `exists`
(org + `role_can('lottery.manage')` + lokasyon); `lottery_entries`, `lottery_events`,
`lottery_unmet_requests`, `lottery_placement_events` → `lottery_results_select` kalıbı (lotteries
join). Yazma policy'si YOK.

### 4.4 `lottery_results` / `lottery_snapshots` — değişiklik ve geçiş

`lottery_results`: `+age_group_key text not null`, `+candidate_no int not null`, `+placement_kind
text not null check in ('kura','dogrudan')`, `+class_id uuid references classes(id) on delete set
null` (`placed` için RPC garantisi NOT NULL). `outcome` CHECK DEĞİŞMEZ. `unique (lottery_id, rank)`
→ `unique (lottery_id, age_group_key, rank)` (yeni ad `lottery_results_lottery_id_age_group_key_rank_key`;
`05_lottery.sql` #22 güncellenir). `lottery_snapshots`: `+lock_no int not null default 0`,
`unique(lottery_id)` → `unique(lottery_id, lock_no)`; satırlar TARİHÇEDİR, unlock SİLMEZ.

**Geçiş (v1):** kolonlar `not null default` ile (`age_group_key 'v1'`, `placement_kind 'kura'`,
`candidate_no = rank` backfill) eklenir, default düşürülür. `criteria.version` yoksa **v1**: salt-okunur
(`save_lottery` UPDATE → `gecersiz_durum`); EF `public` `{engine:'v1'}` döner, `/kura` v1 modunda yalnız
hash kartı + `sha256(seed)=seed_hash` (bugünkü `/dogrula` davranışı); `enroll_application` v1'de
`class_id` zorunlu.

### 4.5 `criteria` v2 (`packages/shared/src/lottery.ts`, zod `strictObject`)

```ts
{
  version: 2,
  template: 'ozel' | 'resmi',
  reference_date: 'YYYY-MM-DD',
  show_initials: boolean,               // varsayılan false (E2)
  age_groups: [{                        // 1..6; sıra = çekim sırası; max_months KESİN AZALAN (E7, refine + kilit)
    key: /^[a-z0-9_]{1,20}$/, label: ≤40,
    min_months: int 0..120, max_months: int 0..120,   // kesişmez, min ≤ max
    quota: int 1..500, reserve_count: int 0..500,
    class_ids: uuid[] ≥1                // org + dönem + lokasyon uyumlu; GRUPLAR ARASI AYRIK (E14)
  }],
  priority_tiers: string[][] ≤5,        // anahtarlar PRIORITY_FLAG_KEYS; iç dizi min(1), tekrarsız
  family_unit: boolean,                 // false → draw_together/kader bağlama/sibling_placed yok
  balance: { gender: boolean, age: boolean },
  inclusion_max_per_class: int 0..10,   // varsayılan 2
  class_capacity_max: int 1..40,        // varsayılan 20; 'ozel' → ≤20 (refine + kilit)
  tie_note?: string ≤200
}
```

`PRIORITY_FLAG_KEYS_V2 = ['deferred_first_grade','in_catchment','sibling','staff_child']` (v1
`PRIORITY_FLAG_KEYS` korunur). Şablonlar
`packages/shared/src/lottery-templates.ts` (zod'suz saf sabit); EF **kopyası** (`accept-invite`
PASSWORD_MIN emsali — EF `packages/shared` import EDEMEZ) + vitest parite testi. `TIER_KEY_PHRASES`
dört anahtara genişler (EF kopyasında da).

### 4.6 RPC / EF envanteri

| RPC (DEFINER) | Grant | Idempotency | Audit |
|---|---|---|---|
| `save_lottery(p)` v2 (durum-bazlı allowlist §3) | authenticated | — | `lottery.created/updated` |
| `lottery_validate(p)` (dry-run; yazmaz) | authenticated | — | — |
| `lottery_lock(p)` | authenticated | ZORUNLU; anahtar `{key}:{lock_no}` ile saklanır (unlock sonrası eski yanıt dönmez) | `lottery.locked` |
| `lottery_unlock(p)` | authenticated | ZORUNLU | `lottery.unlocked {reason_code, note, unlock_count}` |
| `lottery_reschedule(p)` | authenticated | ZORUNLU | `lottery.rescheduled` |
| `lottery_set_stage(p)` | service_role | — | — |
| `lottery_draw(p)` | **service_role** (E5) | ZORUNLU (EF) | `lottery.drawn {…, beacon_mode}` |
| `approve_lottery(p)` (+`public_until`) | authenticated | — | `lottery.approved` |
| `enroll_application(p)` v2 | authenticated | — | `application.enrolled {assigned_class_id, deviation}` |
| `promote_reserve(p)` | authenticated | ZORUNLU | `lottery.reserve_promoted` |
| `save_application(p)` v2 (konum/SE/tercih alanları) | authenticated | — | mevcut |
| `save_family_group(p)` create/join/leave/update | authenticated | — | `family_group.saved` |
| `save_class_request(p)` upsert/delete | authenticated | — | `class_request.saved` |
| `get_entry_card(p)` (nonce + erişim kodu; toplu) | authenticated (`lottery.manage` + aal2) | — | `pii.viewed {field:'entry_card'}` |
| `promote_prereg_submission` v2 (E12) | mevcut | — | mevcut |
| Public (service_role): `lottery_public_status`, `lottery_public_payload`, `lottery_public_takip` | service_role | — | — |

Kapılar: authenticated-grant'lı TÜM kura RPC'leri ÜÇ KAPI + LOKASYON kapısından geçer
(`validate`/`unlock`/`reschedule` dâhil — kilitleyemediğin kurayı açamaz/erteleyemezsin);
service_role RPC'leri `actor_id` üzerinden aynı kapıları işletir (`lottery_draw`), public üçlüsü
kapısızdır (verify_code = yetki).

`manage-lottery` `ACTION_RPC`: `save_lottery, save_application, validate, lock, unlock, reschedule,
set_stage, draw, approve, enroll, promote_reserve, save_family_group, save_class_request, entry_card`.
`lock_draw` aksiyonu ve `lottery_lock_draw` fonksiyonu KALDIRILIR. Audit kataloğu ekleri:
`lottery.locked, lottery.unlocked, lottery.rescheduled, lottery.reserve_promoted, family_group.saved,
class_request.saved` (`packages/shared/src/audit-actions.ts` + bekçi testi).

### 4.7 Hata kodu tablosu

| Kod | Durum | HTTP |
|---|---|---|
| `gecersiz_durum` | durum makinesi dışı geçiş (örn. `locked` kurada `save_lottery` kural alanı) | 409 |
| `kura_onaylandi` | §3 kapalı listesi | 409 |
| `kura_kilitli` | §3 listesi; `drawn` kurada `draw` | 409 |
| `kilit_dogrulama` | lock/validate — `raise exception using detail = <json>`; EF `details[]` geçirir | 409 |
| `toren_saati_gelmedi` | draw, `now() < ceremony_at` | 409 |
| `toren_saati_gecti` | unlock, `now() ≥ ceremony_at` | 409 |
| `erteleme_araligi` | reschedule, yeni saat `≤ now()+10 dk` | 400 |
| `beacon_erisilemedi` | EF: iki relay'den en az biri yanıtsız (TEK relay KABUL EDİLMEZ) | 503 |
| `beacon_tutarsiz` | EF: imzalar farklı / `round ≠ beacon_round` / `randomness ≠ sha256(sig)` | 409 |
| `beacon_suresi_dolmadi` | RPC: imza yok ∧ `now() < ceremony_at + 10 dk` | 409 |
| `salon_gerekli` | RPC: imza yok, 10 dk geçti, entropi yok | 400 |
| `sinif_dolu` | enroll/promote kapasite (gövde `bekleyen_atanmis`) | 409 |
| `yedek_yok` | promote_reserve | 409 |
| `yedek_bilet_sigmaz` | promote_reserve: aile bileti > boşalma (`{family_no, needed, available}`) | 409 |
| `kod_suresi_doldu` | public: `public_until` geçti — gövde `{error, hashes:{rules_hash, payload_hash, seed_hash, beacon_round, result_hash, assignment_hash, drawn_at}}` | 410 |
| `kod_bulunamadi` | public/takip | 404 |
| `hiz_siniri` | oran sınırı | 429 |
| `gecersiz_girdi` | cast/aralık | 400 |
| `gecersiz_payload` | motor: payload sözleşme ihlali (eksik alan, yetim grup/tier, aile tier tutarsızlığı, korunum) | 500 |

`kilit_dogrulama.details[]` kodları: `havuz_bos`, `toren_saati_yakin`, `yas_grubu_yok {candidate_ids}`,
`referans_tarihi_donem_disi`, `referans_gunu_uyari`*, `aile_uye_sayisi`, `aile_donem_farkli`,
`dogrudan_kontenjan_asimi {group}`, `kapasite_yetersiz {group}`, `kaynastirma_sigmaz {group}`,
`aile_ayni_sinif_sigmaz {family_no}`, `aile_ayni_gruplar_arasi {family_no}`*,
`ertelenmis_bayrak_yas_uyumsuz {candidate_ids}`, `kucuk_grup_kontenjani_mevzuat_uyarisi`*,
`kapasite_20_mevzuat_uyarisi {class_id}`*, `sinif_lokasyon_uyumsuz {class_id}`,
`sinif_donem_uyumsuz {class_id}`, `sinif_birden_cok_grupta {class_id}`,
`grup_sirasi_yas_azalan_degil`, `ozel_kapasite_20 {class_id}`. (* = uyarı; kilidi engellemez,
tutanağa not düşer.)

## 5. Algoritma v2 (BAĞLAYICI — değişiklik ancak §19 karar satırıyla)

Motor: `lottery_engine(p_payload jsonb, p_secrets jsonb, p_mix_seed bytea) returns jsonb` — saf SQL
(`immutable`, pgcrypto `digest`, `search_path = public, extensions`; **tablo OKUMAZ**; kurallar
`p_payload.rules` içinde, E1). `p_secrets = {se: {"<candidate_no>": true|false, …}}` yalnız dağıtım
skoru için (E13); TS ikizi `packages/shared/src/lottery-engine.ts` — secrets'siz çağrıda ÇEKİLİŞİ tam
üretir (`result_hash`), dağıtım için sınır denetimi yapar. pgTAP + vitest AYNI vektörler (V4-V8);
`lottery_shuffle(uuid[], bytea)` (V1-V3) DEĞİŞMEZ.

### 5.0 Bayt/metin sözleşmesi

- `‖` = HAM BAYT. `school_seed` 32 B; `randomness_bytes = sha256(decode(beacon_signature,'hex'))`
  32 B (salon: 0 B); `salon_entropy` UTF-8 6 B (yoksa 0 B); `mix_seed_bytes = sha256(school_seed ‖
  randomness_bytes ‖ salon_entropy)`; saklanan `mix_seed` = hex.
- `tier_seed = sha256(mix_seed_bytes ‖ ascii(group.key) ‖ ':' ‖ ascii(tier_index ondalık))` — bytea
  olarak `lottery_shuffle`'a geçer.
- Hex her yerde küçük harf; `beacon_signature` normalize edilir.
- **Kanonik JSON:** RFC 8785 (JCS) alt kümesi — int, bool, string, dizi, nesne; anahtarlar bayt
  sırası (`collate "C"`); boşluksuz; opsiyonel alan yoksa YAZILMAZ, `null` yazılmaz; string kaçışı
  asgari JSON (`"` `\` U+0000-1F → `\uXXXX`). SQL özyinelemeli immutable fonksiyon + TS `canonicalJson()`.
- `name_commitment = sha256(utf8(nonce_hex) ‖ '|' ‖ utf8(first) ‖ '|' ‖ utf8(last) ‖ '|' ‖ 'YYYY-MM-DD')`
  (isimler DB'deki hâliyle, dönüşümsüz); `se_commitment = sha256(utf8(nonce_hex) ‖ '|se=' ‖ '0'|'1')`.
- `initials`: ad VE soyadın ilk grafemi Türkçe büyük (`upper(left(x,1)) collate "tr-x-icu"`;
  yoksa `translate(i→İ)`) + `.` ikişer parça hâlinde birleşir — `"<ad_baş_harfi>.<soyad_baş_harfi>."`
  (örn. "Irmak İnce" → `I.İ.`; G41 Görev 8 düzeltme turu 2, kontrolör kararı — TEK isimlik ilk
  taslak "yaygın baş harfler" anlamını KARŞILAMIYORDU). Kanonik metne GİRMEZ.

### 5.1 Yaş (ay)

`months(birth, ref) = (ref.y − birth.y)·12 + (ref.m − birth.m) − (ref.d < birth.d ? 1 : 0)` —
PostgreSQL `age()` KULLANILMAZ. Grup = ilk uyan aralık; `dogrudan` + override varsa o. Uymayan →
`kilit_dogrulama: yas_grubu_yok`.

### 5.2 Kilit (`lottery_lock`; `lottery_validate` aynısını yazmadan)

1. Üç kapı + lokasyon + advisory lock; `status<>'draft'` → `gecersiz_durum` (approved → `kura_onaylandi`).
2. Doğrulamalar (toplanır; hatalar `kilit_dogrulama`, yalnız uyarı → devam): `ceremony_at > now()+10 dk`;
   havuz ≠ ∅; her aday gruba düşer; grup sırası `max_months` azalan (E7); gruplar kesişmez; `class_ids`
   gruplar arası ayrık (E14) + dönem/lokasyon/silinmemiş; `reference_date` (yıl hata, gün-ay uyarı);
   aile üyeleri aynı dönem + ≥2; grup başına `d ≤ quota` ve **`Σ effective_cap ≥ quota`**
   (`effective_cap = min(coalesce(capacity, class_capacity_max), class_capacity_max)`; doğrudanlar
   quota'nın İÇİNDEN düşer, `kalan_asil = quota − d`); `se_count ≤ |class_ids| × inclusion_max_per_class`;
   `ayni`-aile aynı-grup boyutu ≤ max effective_cap; **`cap` burada HAM `coalesce(capacity,
   class_capacity_max)` değeridir — dağıtımda fiilen kullanılan `effective_cap` (yukarıdaki
   `min(...,class_capacity_max)` ile AYRICA kırpılmış) DEĞİL** (G41 Görev 8 düzeltme turu 1,
   kontrolör kararı — `effective_cap` 'ozel' şablonda `class_capacity_max` zaten ≤20'ye
   sıkıştırıldığından `effective_cap>20` yapısal olarak asla doğru olamazdı; okulun HAM
   `classes.capacity` sütunu criteria'dan BAĞIMSIZDIR ve 20'yi aşabilir — mevzuat ihlali BUDUR,
   dağıtımda kırpılsa bile): `ozel` ∧ cap>20 hata, `resmi` ∧ cap>20 uyarı;
   ertelenmiş bayrak yaş kapısı; şablon uyarıları.
3. **`lottery_entries` + `lottery_entry_secrets`:** İLK kilitte numaralar `gen_random_bytes(8)` sırasıyla
   1..N; YENİDEN kilitte havuz-sorgusu dışına düşen başvuruların (havuz_disi'ye alınan, silinen,
   çekilen) entry satırları silinir, kalanların `candidate_no/nonce/access_code` KORUNUR, diğer
   kolonlar yeniden hesaplanır, yeni başvurular `max+1`'den rastgele sırayla (E6). `family_group_no`
   1'den, `candidate_no` ASC ilk görülme. `tier_index` §5.4-5c formülüyle (kader bağlaması HARİÇ —
   o töre anında). `age_bucket`: grup adayları `age_months ASC, candidate_no ASC` dizisinde
   `medyan = dizi[floor((n−1)/2)].age_months`; `buyuk ⇔ age_months > medyan`. `preferred_class_ids`
   grubun `class_ids`'iyle kesişim, `class_ids` sırasında.
4. `rules_hash = sha256(canonicalJson(criteria))`.
5. **Payload** (`lottery_snapshots`, yeni `lock_no`) — jsonb şeması ALAN ADLARIYLA:
   `{version:2, rules:<criteria kanonik nesnesi>, rules_hash, groups:[{key, quota, reserve_count,
   direct_count, se_count, median, classes:[{class_id, effective_cap}]}], entries:[{no, group,
   position, family_no, together, class_pref, tier, gender, age_months, bucket, pref_classes[],
   name_c, se_c}], requests:[{no, other_no, kind}]}` (`se_count` = gruptaki TÜM havuz+doğrudan SE
   sayısı — toplam, aday bazlı değil). **Kanonik metin** (`\n`, sonda yok):
   - `rules=<rules_hash>`
   - grup başına: `group=<key>|<quota>|<reserve>|<direct_count>|<se_count>|<median>` + `class=<key>|<class_id>|<effective_cap>` (sıralı)
   - `entry=<no>|<group>|<position>|<family_no or ->|<together 0/1>|<class_pref>|<tier>|<gender f/m/u>|<age_months>|<bucket b/k>|<pref: id,… or ->|<name_c>|<se_c>` (`no` ASC)
   - `req=<no>|<other_no>|<ayni|ayri>` (`no`, sonra `other_no` ASC; iki taraf da entry'li)
   → `payload_hash`. İsim, doğum tarihi, ham bayrak, SE değeri, uuid (sınıf id hariç) YOK.
6. `school_seed` → `lottery_secrets` (yeniden kilitte YENİ); `seed_hash`; `beacon_round`; `locked_at`;
   `verify_code` (yoksa).
7. Olaylar: `locked {lock_no, entry_count, rules_hash, payload_hash, seed_hash, groups:[{key, count,
   direct, se_count}]}`, `beacon_pinned {chain, round, ceremony_at}`.
8. `audit_log('lottery.locked')`.

### 5.3 Tören — EF akışı (`manage-lottery` `draw`)

1. JWT doğrula; gövde `{organization_id, lottery_id, salon_entropy?, salon_entropy_method?}`;
   istemciden `beacon_signature` alınmaz. Idempotency-Key zorunlu. `lottery_set_stage('baslatildi')`.
2. İki relay HER ZAMAN paralel denenir (5 sn timeout): `https://api.drand.sh/v2/chains/{hash}/rounds/{round}`
   + `https://drand.cloudflare.com/{hash}/public/{round}`. İkisi de geldiyse: imzalar eşit, `round ==
   beacon_round`, relay `randomness` (varsa) `== sha256(signature)` — aksi `beacon_tutarsiz`. Başarı →
   `drand` modu ZORUNLU (entropi verilmişse yalnız ek girdi olarak geçer).
3. Fetch başarısız → `beacon_erisilemedi` (503) + `set_stage('beacon_bekleniyor')`; `server_now ≥
   ceremony_at + 10 dk` ∧ entropi verilmiş → `salon` yolu: RPC'ye `beacon_signature=null` + entropi;
   `beacon_fallback {method, relays_tried, error}` olayı denemeyi kanıtlar.
4. `lottery_draw` service client: `p = {actor_id, organization_id, lottery_id, beacon_signature,
   relays, salon_entropy?, salon_entropy_method?, beacon_error?}` (düzeltme turu 1, G41 Görev 9,
   B5 — `beacon_error` relay denemesinden yakalanan ham hata metni, ≤200 karakter, PII'siz; salon
   dalında `beacon_fallback` olayının `error` alanına AYNEN geçer). `BEACON_MODE=test` (yalnız
   yerel/CI `supabase/functions/.env`; prod tanımsız → fail-closed `drand`) deterministik sahte imza.
5. RPC beklenmeyen hatayla düşerse EF `set_stage({failed:true})`.

### 5.4 Tören — RPC (`lottery_draw`) ve motor

1. Actor kapıları (üç kapı + lokasyon, `p.actor_id`) + advisory lock; `status<>'locked'` →
   `gecersiz_durum` (`drawn` → `kura_kilitli`, `approved` → `kura_onaylandi`).
2. `now() < ceremony_at` → `toren_saati_gelmedi`.
3. Beacon: imza doluysa regex + `drand` + `beacon_randomness`; boşsa `now() < ceremony_at+10 dk` →
   `beacon_suresi_dolmadi`; entropi yoksa `salon_gerekli`; aksi `salon`.
4. `mix_seed` (§5.0); payload = snapshot (`lock_no` güncel); secrets = `lottery_entry_secrets`ten
   `{se}` haritası; `lottery_engine(payload, secrets, mix_seed)`.
5. **Motor — çekiliş** (grup sırası = `payload.rules.age_groups` sırası):
   a. **Doğrudan:** `candidate_no` ASC → rank 1..d, `placement_kind='dogrudan'`; `kalan_asil := quota − d`.
   b. **Biletler:** `havuz` adaylar; `rules.family_unit ∧ together` ise aynı `family_no` + aynı grup
      = TEK bilet (boyut n). **Kimlik/sıra:** `lottery_shuffle` KONUM-TABANLIDIR (girdi uuid değerleri
      permütasyonu etkilemez — V1-V3); girdi = biletlerin `candidate_no` ASC dizilişi; SQL yer tutucu
      olarak temsilci üyenin `lottery_entries.id`'sini, TS ikizi `String(temsilci_candidate_no)`'yu
      taşır; çıktı permütasyonu bilet KONUMLARINA uygulanır. `application_id`/entry uuid kamuya çıkmaz.
      V6'ya "uuid değerinden bağımsızlık" assert'i.
   c. **Katmanlar:** `tiers = [sibling_placed] + rules.priority_tiers + [rest]`, indeks 0'dan.
      `tier_index` (kilitte): bilet üyelerinin TÜMÜ katman anahtarlarını taşıyorsa ilk uyan
      `priority_tiers` katmanı (+1 kaydırma), yoksa `rest` indeksi. **Kader bağlama (E7; törene özgü,
      yalnız `family_unit ∧ together`):** aynı `family_no` üyesi ÖNCEKİ grupta `placed` (kura/dogrudan)
      → bilet katman 0; önceki grupta `reserve` → bilet asil çekilmez, yedek kuyruğu başına; önceki
      grupta `waitlisted` → bilet de `waitlisted` (kuyruğa girmez). `together=false` → bağ yok.
      Önceki grup = bu kurada daha önce işlenmiş herhangi bir grup; harita birikimlidir. Aile üyeleri
      farklı sonuçlar taşıyorsa öncelik placed > reserve > waitlisted.
   d. Katman içinde biletler `candidate_no` ASC; `lottery_shuffle(ids, tier_seed)`; katmanlar indeks
      sırasıyla birleşir.
   e. **Kova (tek geçiş):**
      ```
      yedek_kuyrugu = [kader-bağlı reserve-ertelenenler, candidate_no ASC]   -- FIFO
      for bilet in grup_sirasi:
        if boyut ≤ kalan_asil: placed (rank ardışık; üye sırası candidate_no ASC); kalan_asil -= boyut
        else: yedek_kuyrugu.push(bilet)                                       -- FIFO
      -- kalan_asil > 0 kalabilir (yalnız aile biletleri kaldıysa); tutanak notu
      kalan_yedek = reserve_count
      for bilet in yedek_kuyrugu:
        if boyut ≤ kalan_yedek: reserve (rank sürekli); kalan_yedek -= boyut
        else: waitlisted (BÜTÜN bilet; rank yok, results satırı yok)          -- K4 simetrisi
      ```
   → **`result_hash`** = sha256(gruplar sırası, rank ASC: `<group>|<rank>|<no>|<outcome>|<kind>` `\n`) —
   secrets'siz, kamu payload'ından TAM yeniden üretilir (E13).
6. **Motor — dağıtım** (grup başına; rastgelelik yok; secrets.se kullanır):
   - Birimler: `class_pref='ayni'` aile üyeleri (aynı grup) tek birim; AİLE BİRİMLERİ ÖNCE (min rank
     ASC), sonra tekiller (rank ASC).
   - **Sert kısıt (tek):** `count_after ≤ effective_cap`. Sığan sınıf yoksa birim BÖLÜNÜR (üyeler
     tekil devam; `constraint_relaxed {group, rule:'kapasite_bolme', family_no}` + unmet). Bölünen
     birimin üyeleri tekil olarak kuyruğun başına `candidate_no` ASC sırasıyla alınır. Tekil aday
     sığmıyorsa (kilit garantisiyle ulaşılmaz) en az dolu sınıfa + `constraint_relaxed
     {rule:'kapasite_asimi'}` (savunma; pgTAP ulaşılmazlık).
   - **Skor** (tamsayı; küçük iyi): `5000×[se_after > inclusion_max_per_class]` + `3000×[aile 'ayri'
     üyesi bu sınıfta]` + `1000×karşılanmayan talep` (yalnız karşı taraf AYNI grupta ZATEN atanmış:
     `ayni`∧farklı sınıf, `ayri`∧aynı sınıf; grup dışı → skor 0 + unmet `aile_gruplar_arasi`/`ayni`) +
     `500×|se_after − se_ideal|` (`se_ideal = ceil(group_se_placed / |classes|)`; `group_se_placed` =
     bu grupta yerleşen [kura+dogrudan] SE sayısı) + `300×[pref_classes ≠ ∅ ∧ class ∉ pref]` +
     `100×|f_after − m_after|` (yalnız `balance.gender`; `unspecified` sayılmaz) + `10×|buyuk_after −
     kucuk_after|` (yalnız `balance.age`) + `count_after`. Eşitlik → `class_ids` sırası. 5000/3000
     seçimi → `constraint_relaxed` (`kaynastirma_tavani`/`aile_ayri`) + unmet. **1000 ve 300 terimleri
     birim üyeleri üzerinden toplanır (Σ); 5000/3000 birim başına göstergedir** (kontrolör kararı,
     G41 Görev 5 düzeltme turu 1, B2).
   - Kamuya özet `unmet_summary {group, ayni, ayri, aile_ayri, aile_gruplar_arasi, aile_bolundu,
     tercih_sinif, kaynastirma_tavani, kapasite_bolme}` (kind listesiyle birebir); aday bazlı liste
     `lottery_unmet_requests` (personel).
   → **`assignment_hash`** = sha256(gruplar sırası, rank ASC: `<group>|<rank>|<no>|<class_id>` `\n`;
   yalnız placed) — sunucuda; tarayıcı SINIR DENETİMİ yapar: `assigned` olayındaki sınıf başına
   `{count ≤ effective_cap, se_count ≤ inclusion_max_per_class}` (belgeli bilinçli sınır, E13).
7. **Sonuç:** `lottery_results` (group, rank, candidate_no, outcome, placement_kind, class_id);
   `applications.status` `placed`/`waitlisted`.
8. **Reveal:** `seed = hex(school_seed)`, `beacon_*`, `salon_*`, `mix_seed`, `result_hash`,
   `assignment_hash`, `drawn_at = v_now`, `status='drawn'`, `ceremony_stage='cekildi'`.
9. Olaylar: `ceremony_started`, `beacon_fetched {round, signature, relays}` | `beacon_fallback`,
   `seed_revealed`, grup başına `group_drawn {key, direct, placed, reserve, waitlisted,
   tiers:[{index, tickets}]}`, `assigned {group, classes:[{class_id, count, se_count}]}`,
   `constraint_relaxed…`, `unmet_summary…`, `drawn {result_hash, assignment_hash}`.
10. `audit_log('lottery.drawn')`.

### 5.5 Kanıt zinciri

`rules_hash` → `payload_hash` (kilit; kurallar + dondurulmuş dağıtım girdileri dâhil, isimsiz) →
`seed_hash` (kilit) → `beacon_round` (kilit; erteleme olayıyla güncellenir — bağlayıcı tur son
`beacon_pinned`/`rescheduled` olayındaki) → `beacon_signature` (tören; drand API'sinden bağımsız
doğrulanır) → `mix_seed` → **`result_hash` (çekiliş: tarayıcı BİT-BİT yeniden üretir)** +
**`assignment_hash` (dağıtım: sunucu; tarayıcı sınır denetimi + komisyon denetim ekiyle)**. Veli kendi
`name_commitment`/`se_commitment`'ını nonce'uyla doğrular. BLS tarayıcıda doğrulanmaz (bağlantı verilir).

### 5.6 Kilit açma

`lottery_unlock` (`status='locked' ∧ now() < ceremony_at`, aksi `toren_saati_gecti`):
**SİLER:** `lottery_secrets` (school_seed). **KORUR:** `lottery_snapshots` (tarihçe, `lock_no` ile),
`lottery_entries` + `lottery_entry_secrets` (E6). `lotteries` sıfırlanır: `seed_hash/payload_hash/
rules_hash/beacon_round/locked_at := null`; `unlock_count++`; `status='draft'`;
`withdrawn_after_lock=true` başvurular `status:='withdrawn'` yapılır, bayrak sıfırlanır. Olay
`unlocked {reason_code, unlock_count, previous:{rules_hash, payload_hash, seed_hash, beacon_round,
lock_no}}`; audit.

### 5.7 Kilit sonrası vazgeçme (E8)

`save_application(withdraw)` `locked`'da izinli: `withdrawn_after_lock=true`, `status`/payload
DEĞİŞMEZ; aday çekilir, sonuç/tutanak "çekildi" notu; `placed` çıkarsa otomatik `vacated` olayı.
`drawn/approved`'da `placed` için `withdraw` → `vacated` (gerekçe zorunlu; `applications.status`
`withdrawn`; `lottery_results` DONUK).

Çekildi gösteriminin garantili kaynağı `applications.withdrawn_after_lock` bayrağıdır; `vacated`
olayı tazeleme noktalarında doğar (G41 Görev 10 düzeltme turu 1, Y2 — `lottery_draw`/`approve_lottery`
BAŞARIYLA tamamlandığında + `promote_reserve`nin kendi taramasında; Postgres statement atomikliği
yüzünden `enroll_application`ın KENDİ reddi bu kaydı YAZAMAZ, bkz. §5.9 son paragraf).

### 5.8 Yedek çağırma (`promote_reserve`; E8)

Yalnız `approved`; kullanılabilir boşalma = `vacated` − önceki terfiler; hedef = aynı gruptaki en
küçük rank'lı, henüz terfi etmemiş `reserve` **bileti** (aile bileti ATOMİK): bilet boyutu ≤ boşalma
değilse `yedek_bilet_sigmaz` — personel bekler ya da `aile_bolme_onayi:true` + gerekçeyle böler
(`reserve_promoted {split:true}` + unmet `aile_bolundu`). Terfi: `applications.status='placed'`;
`lottery_results` DEĞİŞMEZ; sınıf = boşalanın sınıfı (varsayılan; kapasite §5.9 sayımıyla denetlenir,
değişiklik sapma notlu); `lottery_placement_events reserve_promoted {from, to, class_id}`; kamu olayı
`reserve_called {group, candidate_no}`; audit. Gruplar arası kader bağlama TERFİDE UYGULANMAZ
(tutanak notu).

### 5.9 Kesin kayıt (`enroll_application` v2)

Sınıf kaynağı: `coalesce(p.class_id, son reserve_promoted.class_id, lottery_results.class_id)`;
`p.class_id` atanandan farklıysa `deviation_note` zorunlu; audit diff `{assigned_class_id,
deviation:true}`. **Kapasite rezervli sayım:** `enrolled + (sınıfa kurada atanmış ya da terfiyle
atanmış, kaydolmamış, vazgeçmemiş placed) + 1 ≤ effective_cap`, aksi `sinif_dolu {bekleyen_atanmis}`.
`classes.capacity` ilk kez burada zorlanır.

## 6. Yüzeyler

### 6.1 Personel (`/lottery/*`, `lottery.manage`)

- **Başvurular:** "Kura konumu" kolonu (havuz `neutral` / doğrudan `info` / havuz dışı `warning`,
  "Kura dışı"); form: konum + gerekçe + not, `special_education` (yalnız `consent_health_data`
  işaretliyken; `ozel_egitim` seçilince otomatik+kilitli), aile grubu (uyarı: üyeler farklı yaş
  grubunda → "birliktelik kader bağlamayla, garanti kontenjana bağlı"), sınıf talepleri, sınıf
  tercihi. Kilit sonrası: "Aday Kartı" (tekil + toplu A4×4: aday no, erişim kodu, `/kura/:kod`),
  "Kodu kopyala" (tek satır), CSV (veli adı, telefon, aday no, erişim kodu). `havuz_disi` velisi:
  kart/kod YOK (E11) — bilgilendirme okuldan.
- **Ön-kayıt kuyruğu:** beyan ≠ bayrak (K-C4); kabulde konum/aile/SE önerilir; rıza aktarımı E12.
- **Kura:** form v2 (şablon → gruplar [sıra büyükten küçüğe ZORUNLU — E7 yardım metni] / kontenjan /
  sınıf eşlemesi; tören saati; komisyon; katmanlar; aile kuralı; denge; tavanlar; `show_initials`;
  `ceremony_notes`). Draft: "Doğrula" + "Kilitle". Locked: taahhüt kartı, geri sayım, "Kilidi Aç"
  (kod + "herkese görünür" uyarısı), "Ertele" (kod), "Töreni Başlat" (saat gelmeden devre dışı),
  beacon yedek paneli (10 dk sonra; yöntem + yönlendirme), "Sahne modu" (`?sahne=1`). Locked'da
  komisyon/`ceremony_notes` düzenlenebilir (§3 allowlist).
- **Sonuçlar:** grup sekmeleri; doğrudan / asil / yedek (aday no + ad + `ClassBadge`); havuz dışı;
  karşılanamayanlar + gevşetmeler; "Kayda Dönüştür" (sapma notu); "Yedeği Çağır"; onay + tutanak v2 +
  denetim eki.
- Pano: şerit `locked` `warning` + `geriSayimBicimle` (>48 sa "N gün M saat"; 1-48 sa "HH:MM"; <1 sa
  "MM:SS"); checklist v2.

### 6.2 Herkese açık `/kura/:kod` (kimliksiz, kendi kabuğu, lazy chunk)

**Faz 0 — Hazırlanıyor** (`draft ∧ unlock_count>0`): "Kura yeniden hazırlanıyor", zaman çizelgesi
(kilit → kilit açıldı: gerekçe kodu). Aday listesi/taahhüt gizli. Hiç kilitlenmemiş taslak → 404.

**Faz A — Duyuru** (`locked`): tören saati + geri sayım (sunucu saati düzeltmeli, `geriSayimBicimle`),
gruplar (kontenjan/yedek/aday/doğrudan/SE toplamı), kurallar sade Türkçe ("gruplar tanımdaki sırayla
— büyükten küçüğe — çekilir; kardeş bağı önce çekilen gruba göre kurulur"), taahhüt kartı (hash'ler +
beacon turu bağlantısı + `lock_no`), aday listesi (aday no + grup; ayar açıksa baş harf), zaman
çizelgesi. Sayaç 0'da `ceremony_stage` metni: "Tören başlıyor…" / "Dış rastgelelik bekleniyor (en çok
10 dk)" / "Komisyon salon rakamlarını giriyor". "Aday numaram" kutusu (yerel).

**Faz B — Tören** (`drawn`): tarayıcı payload + tohumları alır, ÇEKİLİŞİ tam üretir, `result_hash`
karşılaştırır ("Çekiliş sonucunu tarayıcınız bağımsız üretti ✅/❌"); dağıtım için sınır denetimi +
`assignment_hash` gösterimi. Zaman çapası `drawn_at + GRACE_MS (20 s)`; GRACE'te "Sonuç hesaplandı,
tören başlıyor". Sahneler: kilit kanıtı (4 s) → beacon (4 s) → tohum ✅ (4 s) → grup başına: doğrudan
bloğu ("kontenjandan düşer", 3 s) → katman başlığı (2 s) → karıştırma (6 s) → biletler: yalnız
asil+yedek (`clamp(400, 60 000/(asil+yedek bilet), 1500) ms` — payda KURA GENELİNDEKİ asil+yedek
bilet sayısıdır, tek bir grup/katmanın DEĞİL; aile şeridi "Aile bileti · 2 kişi · 1
yer kaldı → yedeğin başına"); sırada kalanlar tek özet kart → sınıf dağıtımı (mobilde kart listesi;
sahnede sütun, ≥18 satırda 2 s sayfalama) → özet. Toplam ≤ 10 dk (`lottery-ceremony.ts` sabitleri;
adım tipleri `direct_block | tier_intro | ticket | ticket_skipped | assign | summary` motor
çıktısından). Geç giren kaldığı adımdan; "Baştan izle"/"Sonuca atla". `prefers-reduced-motion`:
normalde düğmeyle; **sahne modunda zamana bağlı otomatik, animasyonsuz kart değişimi**. Sahne
klavyesi: Boşluk duraklat, → sonraki, S sonuç, R baştan (ilk 5 s köşede; `aria-live`).

**Faz C — Sonuç** (`drawn`/`approved`): grup bazında listeler (aday no + sınıf adı), "aday numaram"
süzgeci, yedek çağırma olayları, zaman çizelgesi, kanıt kartı, `approved` damgası. `public_until`
sonrası: 410 gövdesindeki hash kartı + "sayfa süresi doldu".

**Veri yolu** (`lottery-verify` EF; `action` yok/`verify` = eski yanıt, geriye uyum):
- `status` (GET, `Cache-Control: public, max-age=3`): `{status, ceremony_stage, ceremony_at,
  server_now, drawn_at, approved_at, lock_no, unlock_count, event_count, public_until}`. Sınır:
  yalnız `lottery_status:{kod}` 3000/dk (kötüye kullanım tavanı; IP sınırı YOK — E4). Poll:
  `ceremony_at − 30 dk`'dan `drawn` görülene dek 10 s (sahne 3 s); diğer zaman 60 s. Bu uç
  `public_until`den BAĞIMSIZDIR (410'a düşmez — YALNIZ `public` ucu geçmiş `public_until`ta
  kapanır); yanıt `public_until`ı OLDUĞU GİBİ taşır, süreyi yönetmek istemcinin işidir (G41
  Görev 12 düzeltme turu 1, B7).
- `public` (`ETag` + `max-age=60`): `lotteries` allowlist `{title, period, status, ceremony_stage,
  ceremony_at, locked_at, drawn_at, approved_at, lock_no, unlock_count, rules_hash, payload_hash,
  seed_hash, beacon_chain, beacon_round, public_until, commission_members}` + yalnız `drawn/approved`:
  `{seed, beacon_signature, beacon_randomness, beacon_mode, salon_entropy, salon_entropy_method,
  mix_seed, result_hash, assignment_hash}` + `payload` (snapshot — `rules` TAM criteria'yı içerir;
  grup `key→label` eşlemesi `payload.rules.age_groups`'tan) + `entries` (candidate_no, group,
  initials?) + `results` (group, rank, candidate_no, outcome, kind, class_id, class_name) + `events`
  + `placement_events` (kamu alt kümesi). ASLA: `created_by, minutes_url, locked'da seed, nonce,
  access_code, isim, application_id`. Sınır: `lottery_public:{kod}` 600/dk.
- `takip` (POST `{verify_code, code}`): `code` önekle ayrışır — `ON-…` → prereg tracking (org =
  kuranın org'u; `prereg_submissions.application_id` → entry), aksi → `lottery_entry_secrets.access_code`.
  Yanıt `{candidate_no, nonce, group, position, position_reason_class ('yas'|'belge'|'okul'|null),
  status, result?{outcome, rank, class_name}, placement?}` — etiketler İSTEMCİDE i18n (EF Türkçe
  metin döndürmez); `havuz_disi` prereg-kökenliyse `candidate_no:null, position:'havuz_disi'`.
  Sınır (G41 Görev 12 düzeltme turu 1, B1 — GERÇEK kaba-kuvvet koruması; kod-bazlı BAŞARI sayacı
  KALKTI; düzeltme turu 2, N1 — eşikler salon payı için gevşetildi): (1) `rate_limit_peek(
  lottery_takip_fail:{ip})` ≥ 30 → 429, RPC'ye/sayaca HİÇ GİDİLMEZ; (2) `lottery_takip_deneme:{ip}`
  600/10 dk — genel IP-bazlı deneme tavanı (başarılı+başarısız TÜM istekler); istemci girdisi
  ÖNCE NORMALLEŞTİRİLİR (N2, düzeltme turu 2: verify_code trim+küçük harf; `code` trim + `ON-`
  önekini büyük/küçük harf FARK ETMEKSİZİN yakalar, gövdeyi büyük harfe çevirir — charset zaten
  yalnız büyük harf) SONRA (3) kod/erişim-kodu biçim kapısı denetlenir (verify_code
  `^[0-9a-f]{16}$`; `code` ya 8 karakterlik erişim kodu ya `ON-`+6 karakterlik takip kodu, charset
  `ABCDEFGHJKMNPQRSTUVWXYZ23456789`) — UYMAYAN girdi de bir DENEME'dir (adım 2'den muaf DEĞİL) ama
  RPC'ye GİTMEDEN kod_bulunamadi + fail-sayacı artışına düşer; (4) RPC; `kod_bulunamadi` dönerse
  `rate_limit_hit(lottery_takip_fail:{ip})` (eşik BURADA denetlenmez, SONRAKİ isteğin adım-1
  peek'i denetler). Kod-bazlı kilitleme YOK (DoS'u yalnız IP tarafında keser). `kod_bulunamadi`
  tek gövde. E2E: tek IP arkasında ≥50 paralel takip senaryosu (deneme tavanının altında kalacak
  şekilde).
Anon DB yüzeyi SIFIR; §8.9 tablosuna üç satır.

### 6.3 `/kura/:kod/takip` (kimliksiz)

Kod girişi → `takip` yanıtı: durum kartı, aday no + nonce + "adınla taahhüdü doğrula" (istemci
`name_commitment` yeniden hesaplar), tören sonrası kişisel sonuç. `/on-kayit` "Başvurunu takip et"
bağlantısı (K-C3 kapanır).

### 6.4 Eski `/dogrula/:kod`

`/kura/:kod`'a istemci `Navigate`; EF `verify` dalı geriye uyum; testler taşınır.

## 7. Güvenlik / KVKK

- **PII sınırı:** kamu yüzeyinde isim, doğum tarihi, telefon, TCKN, ham bayrak, SE değeri, iç uuid,
  (ayar kapalıyken) baş harf YOK. Açık: aday no, grup, katman indeksi, aile no, cinsiyet, yaş ayı,
  büyük/küçük, tercih sınıfı; aydınlatma metnine liste + tutanak paylaşım kapsamı (🔒 hukukçu).
- **Özel nitelikli veri:** rıza CHECK'leri; kamuya yalnız grup/sınıf SE toplamları; `se_commitment`
  nonce'lu; tutanakta kişi bazlı gerekçe yok (§8).
- **Gizli tohum/nonce:** grant-sıfır tablolar (service_role dâhil); `seed` yalnız `drawn` sonrası;
  `LOTTERY_SELECT` locked'da `seed` istemez.
- **Beacon:** E5; iki relay zorunlu ve HER ZAMAN denenir; imza regex; çapraz kontroller; dış
  doğrulama bağlantısı; `salon` kanıtlı (`beacon_fallback {relays_tried, error}`).
- **Idempotency-Key:** `lock, unlock, reschedule, draw, promote_reserve` (§8.10).
- **Kilit açma/erteleme:** kapalı kod kamuya, not yalnız audit; eski taahhütler `unlocked` olayında.
- **Takip:** verify_code bağlamı; IP-bazlı başarısızlık sayacı (kod-bazlı DoS yok).
- **Grant/bekçi:** G40 revoke üçlüsü; `95_g40`, `90_g38`, mfa bekçileri yeşil; bileşik FK istisnasız.
- **Saklama:** `public_until`; anonimleştirme cron'u `havuz_disi` + (yalnız `public_until` SONRASI)
  `lottery_entries.initials='', gender='unspecified'`; §16'ya satır (🔒 hukukçu süre).

## 8. Tutanak v2 + denetim eki (`lottery-report`)

**Tutanak:** (1) kimlik/komisyon/onaylayan · (2) Kurallar (şablon, referans tarih, gruplar+kontenjan,
katmanlar, aile+kova kuralı, kader bağlama ["kardeş bağı önce çekilen gruba göre; birliktelik
kontenjana bağlı"], denge, tavanlar, `ceremony_notes`) · (3) Kilit kanıtları (`locked_at`, `lock_no`,
sayılar, `rules_hash`, `payload_hash`, `seed_hash`, beacon turu, kilit-açma/erteleme olayları kodla) ·
(4) Tören kanıtları (`drawn_at`, beacon modu+imza+randomness, tohum, salon entropisi+yöntem, karma
formülü, `mix_seed`, `result_hash`, `assignment_hash`) · (5) Doğrudan yerleştirme: yalnız "mevzuat
dayanağı md.11(4)/12(5)/12(7) kapsamı" genel ifadesi + sıra/aday no/ad-soyad (kişi bazlı gerekçe kodu
YOK) · (6) Havuz dışı: aday no + ad-soyad + sınıf ("okul kararı/yaş/belge"; sağlık kodu yok) · (7)
grup başına Asil (sıra, aday no, ad, sınıf) / Yedek · (8) Karşılanamayanlar + gevşetmeler (aday no) ·
(9) doğrulama kodu + `/kura/:kod` + drand bağlantısı · (10) imza satırları · sayfa no.
**Denetim eki** (`…/{id}-ek.pdf`, `lottery.manage`): kişi bazlı gerekçe kodları (kaynastirma_tavani
DAHİL tüm `lottery_unmet_requests` kind'leri — tutanağın (8)'i bunu BİLEREK kişi bazlı YAZMAZ, KVKK
md.6; kişi bazlı karşılık YALNIZ burada), sapmalar, vazgeçme/terfi olayları. **Karar (G41 Görev 13
düzeltme turu 2):** Havuz dışı ve vazgeçme listeleri üretim anındaki canlı durumu yansıtır (kilit-anı
kaydı değildir).

## 9. Görsel / hareket (frontend-design skill ile)

Yeni bağımlılık YOK: CSS keyframes + Web Animations API; `@theme` motion token'ları (`--ease-toren`,
`--duration-kisa/orta/uzun`) + keyframe'ler (`bilet-cek`, `kart-ac`, `muhur-bas`, `akis`) §9.2'de
belgeli, `tokens.test.ts` assert'li. Sahne tipografisi `--text-sahne-*` (48/64 px) yalnız `/kura`
sahne modu (§9.2 istisna, §19). Kabuk `/dogrula` kalıbı; h1-parite istisnasına `kura.tsx`,
`kura-takip.tsx`; `data-print-hidden`. `ui/`: `LotteryTicket` v2 ("Sıra" i18n'e — gömülü literal
borcu kapanır), `AdayNumarasi`, `KanitKarti`, `SahneAdimi`. Showcase "Tören bileşenleri"; iki tema ×
4 durum; 375/768/1280/1920.

## 10. Test / kanıt

- **pgTAP:** `96_kura_v2_sema.sql` (tablolar, CHECK'ler, bileşik FK [placement_events dâhil],
  RLS/rol negatifleri, gizli tablolarda üç-rol-revoke + yalnız-restrictive-policy, `lottery_events`
  PII kapısı [hex-sınırlı regex + tarih allowlist]), `97_kura_v2_motor.sql` (V4 ay; V5 kova [aile
  yedeğe sığmaz→bütün waitlisted, iki sığmayan FIFO, d>0 `kalan_asil=quota−d`, boş kalan asil]; V6
  tier_seed + kader bağlama [placed/reserve/waitlisted üç hâl, together=false] + uuid-bağımsızlık;
  V7 dağıtım [çift-n medyan, unspecified, 3 sınıf/3 SE eşitleme, aile bölme, kapasite_asimi
  ulaşılmazlığı] + `assignment_hash`; V8 kanonik JSON/metin/commitment), `98_kura_v2_akis.sql`
  (validate/lock matrisi [resmî>20 uyarı, grup sırası, ayrık sınıf], `save_lottery × locked`
  allowlist, unlock→lock numara koruma + snapshot lock_no sayısı, withdraw-after-lock→unlock
  temizliği, reschedule, draw saat kapısı — **superuser `update lotteries set ceremony_at = now() −
  interval '1 minute'`**, beacon/salon, `kura_kilitli × locked` 6 dal, enroll sapma + rezervli sayım
  + terfi sınıf kaynağı, promote_reserve [aile atomik, `yedek_bilet_sigmaz`, split], SE rıza geri
  çekme, v1 salt-okunur).
- **Etkilenen mevcut dosyalar:** `05` (#22 kısıt adı, #24 `locked` artık geçerli), `18` (results
  insert'leri + `planned_date` TK bloğu ceremony_at'e), `46` yorum, `49`, `58`, `71` (insert'lere
  yeni NOT NULL kolonlar), `84` (E12 rıza aktarımı), `95` yeşil. **`lottery_lock_draw` bağımlıları
  (grep 2026-08-27):** pgTAP `17` (25), `18` (8), `49` (6) → her çağrı `lottery_lock` + superuser
  saat geri alma + `lottery_draw` (service_role/postgres, test-içi grant kalıbı) ikilisine; TS
  `features/lottery/api.ts` (`lockDraw` → `lock`+`draw`), `routes/lottery/draw.tsx`,
  `components/draw-confirm-dialog.tsx` (iki dialog: Kilitle / Töreni Başlat),
  `features/lottery/messages.ts`, `packages/shared/src/lottery.ts` yorumu; EF `manage-lottery`
  ACTION_RPC + `lottery-report`/`lottery-verify` yorumları; E2E `kurulum.ts`; vitest
  `lottery-api.test.ts`, `lottery-draw.test.tsx`.
- **vitest:** `lottery-engine.test.ts` (V4-V8; secrets'li/siz), `lottery-templates(-parite)`,
  `canonical-json`, `routes/kura.test.tsx` (4 durum × 4 faz × 2 tema), `lottery-ceremony.test.ts`
  (GRACE, geç giren, reduced-motion × sahne, süre tavanı), takip, audit-actions, bekçiler.
- **E2E:** `kura-kabul.spec.ts` v2: kurulum → başvurular (aile, doğrudan, havuz dışı) → validate →
  lock → `ceremony_at` geçmişe (service_role PATCH; prod bypass YOK) → `BEACON_MODE=test` (CI
  `saas-e2e.yml` `supabase start` öncesi `supabase/functions/.env` yazar) → draw → sonuç → kayıt →
  `/kura/:kod` `result_hash` ✅ → takip.
- **Duman (🔒 kullanıcı):** canlı drand; projeksiyon turu; salon Wi-Fi ≥50 izleyici poll.

## 11. Doküman güncellemeleri (planda görev)

`teknik-mimari.md`: §7.2b v3; §19 satırları (canlı tören = tekrar-oynatım; `locked`; drand; K-D1
saat + `planned_date` türetme; Realtime hâlâ yok; §9.2 sahne tipografi; `lottery_lock_draw`
kaldırıldı; E1-E14); §5.2 yetki matrisi; §7.3 audit kataloğu; §7.4 RPC listesi; §8.9; §8.10; §11.2
#27; §14.1/§15.1 bayat satırlar; §16 saklama. CLAUDE.md: değişiklik yok.

## 12. Kapsam dışı / devirler

SMS/e-posta (Netgsm/Resend 🔒 — CSV/kopyala köprüsü); `distributions` silinmesi; ikinci tur; BLS
tarayıcıda; kayıt alanı adres doğrulama/e-Okul; %3 ücretsiz; `lottery_snapshots.payload` saklama
(v2 isimsiz — risk azaldı); hukukçu incelemesi (aydınlatma + tutanak kapsamı + saklama süresi).

## 13. Sonraki adım

Kullanıcı spec'i inceler → `writing-plans` ile G41 uygulama planı (Opus dağıtır, Sonnet yazar; ≤3
ajan; her görev kendi `dev` commit'i; aşama sonunda toplu push).
