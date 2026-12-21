# Aşama 8 — Çocuk Listesi + Ekle/Düzenle + Detay + Fotoğraf Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** teknik-mimari.md §14 Hafta 8-9 — çocuk listesi (`/children`), ekle/düzenle (veli yönetimi + kardeş tekilleştirme, tek EF/tek transaction, §6.3 limit), detay (`/children/:id`), fotoğraf (child-photos private bucket + KVKK onayı); kabul ölçütü: **"20 çocuk girilebiliyor"**.

**Architecture:** Yerleşik kalıp: iş kuralı SECURITY DEFINER SQL'de (`upsert_child_with_guardians` — tek transaction: children+guardians+child_guardians; telefonla kardeş-veli tekilleştirme; §6.3 çocuk limiti), `manage-child` EF ince katman. Okumalar client→PostgREST (RLS Aşama 0-2'den hazır: teacher kendi sınıfının çocukları, guardian kendi çocuğu). Liste **cursor tabanlı** (keyset, 25'lik sayfa, TanStack `useInfiniteQuery`). Fotoğraf: `child-photos` PRIVATE bucket (signed URL 1 saat, §8.5) — bu görevle birlikte **storage negatif-izolasyon pgTAP kalıbı** kurulur (A6 deviri). A7 deviri **classes soft-delete → children.class_id NULL trigger'ı** da bu migration'da.

**Tech Stack:** Mevcut temel — YENİ bağımlılık YOK.

## Global Constraints

- Yerleşik kurallar aynen: TS strict/`any` yasak · design-guard (ham hex/px/`dark:` yok) · ham `<button>/<input>` yok · metinler feature `messages.ts`'te, Türkçe · RHF+zod (`@shared`) · dört durum (§10.3) · invalidation'lar SPY-KİLİTLİ · kalıcı mock + `resetAllMocks` · Radix jsdom kalıpları (dosya-yerel polyfill, within(listbox), RegExp name) · commit Türkçe Conventional + `Co-Authored-By: Claude Fable 5 <noreply@anthropic.com>` · PUSH YOK · throws_ok 4-arg · migration grant bloğu.
- **KALICI GÜVENLİK DERSİ (A7 CRITICAL):** SQL guard'larında `coalesce(public.current_role(org), '') not in (...)` (fail-closed); pgTAP'e DAİMA cross-tenant + hiç-üye-değil + askıdaki-çağıran senaryoları.
- Çocuk yazma YALNIZ owner/admin (§5.2 — RLS'te zaten kilitli); teacher okur (kendi sınıfı), medical_notes dahil okur ama YAZAMAZ; parent MVP'de ekransız (RLS hazır).
- §6.3 çocuk limiti: aktif (deleted_at null, status='active') çocuk sayısı ≥ plans.max_children (aktif/trialing abonelikten; null=sınırsız) → `cocuk_limiti` (EF'te 402).
- Kardeş tekilleştirme (§11.2 #8): veli TELEFONLA aranır (normalize: rakam-dışı karakterler atılır; aynı org, deleted_at null) — varsa YENİDEN KULLANILIR (bilgileri değiştirilmez), yoksa insert.
- Veliler: ≥1 zorunlu; TAM 1 `is_primary`; alanlar: full_name, phone(zorunlu), relation (anne|baba|anneanne|dede|vasi|diger), can_pickup, is_emergency_contact, email? — hepsi `gecersiz_girdi` korumalı.
- KVKK (§16): `photo_consent` checkbox; onay YOKSA fotoğraf yüklenemez (UI engeli + fonksiyonda photo_url set edilirken consent şartı).
- Fotoğraf: `child-photos` PRIVATE bucket; yol `{organization_id}/{child_id}/foto.<ext>`; SELECT: owner/admin VEYA çocuğu-görme-yetkili teacher; INSERT/UPDATE/DELETE: owner/admin; gösterim `createSignedUrl(3600)`; tip/boyut sınırları logo kalıbı (2MB, png/jpeg/webp).
- Liste (§11.2 #7): kolonlar foto(Avatar)/ad soyad/yaş/sınıf(ClassBadge)/birincil veli+telefon/durum(Badge)/alerji ikonu; filtre isim(ilike)+sınıf+durum; **keyset cursor 25** (`order by created_at desc, id desc` + `or(created_at.lt.X, and(created_at.eq.X, id.lt.Y))` deseni ya da eşdeğeri) — `useInfiniteQuery` + "Daha Fazla Yükle".
- Query key'ler: `['org', orgId, 'children', 'list', filters]` · `['org', orgId, 'children', 'detail', id]`. classes seçenekleri mevcut `classKeys.list`ten.
- Detay sekmeleri REVİZYON (kontrolör doc-commit'iyle): Aşama 8'de **genel · veliler · notlar**; devam/raporlar/aidat sekmeleri KENDİ modül haftalarında eklenir (§11.2 #9'a not düşülür).
- Durum etiketleri: active→"Aktif"(success) · on_leave→"İzinli"(warning) · graduated→"Mezun"(info) · left→"Ayrıldı"(neutral).
- Yaş: birth_date'ten yıl (date-fns differenceInYears) — "4 yaş".
- Baseline: **510 vitest + 129 pgTAP** yeşil kalmalı. Komutlar önceki aşamalarla aynı (npx supabase + docker PATH).

## Dosya Yapısı

```
supabase/migrations/20260730100000_children.sql       # trigger + 2 fn + bucket/policies + grant
supabase/tests/database/09_children.sql               # pgTAP (~26)
supabase/functions/manage-child/index.ts              # ince EF (create/update/delete)
packages/shared/src/children.ts                       # çocuk + veli zod şemaları, telefon normalize
apps/web/src/features/children/{api.ts,messages.ts}
apps/web/src/features/children/components/child-form.tsx        # temel+sağlık+sınıf bölümleri
apps/web/src/features/children/components/guardians-form.tsx    # veli useFieldArray bölümü
apps/web/src/features/children/components/photo-section.tsx     # foto + KVKK (FileTrigger)
apps/web/src/routes/children/index.tsx                # /children
apps/web/src/routes/children/form.tsx                 # /children/new + /children/:childId/edit
apps/web/src/routes/children/detail.tsx               # /children/:childId
apps/web/src/routes/classes/detail.tsx                # DEĞİŞİR — "Sınıfın çocukları" bölümü
apps/web/src/routes/router.tsx                        # 3 rota
apps/web/src/components/layout/sidebar.tsx            # Çocuklar aktif (end:false)
teknik-mimari.md                                      # kontrolör: #9 sekme revizyonu + #11 çocuk-ekle notu
```

---

### Görev 1: Migration — trigger + upsert_child_with_guardians + soft_delete_child + child-photos + pgTAP

**Files:** Create `supabase/migrations/20260730100000_children.sql`, `supabase/tests/database/09_children.sql`

**Sözleşmeler (Produces):**

1. **Trigger (A7 deviri):** `classes.deleted_at` NULL→NOT-NULL geçişinde o sınıftaki çocukların `class_id`'si NULL'lanır:

```sql
create or replace function public.on_class_soft_delete()
returns trigger language plpgsql security definer set search_path = public as $$
begin
  if old.deleted_at is null and new.deleted_at is not null then
    update children set class_id = null where class_id = new.id;
  end if;
  return new;
end; $$;
create trigger class_soft_delete_children after update on public.classes
  for each row execute function public.on_class_soft_delete();
```

2. **`public.upsert_child_with_guardians(p jsonb) returns uuid`** — SECURITY DEFINER; guard `coalesce(current_role((p->>'organization_id')::uuid),'') not in ('owner','admin')` → `yetkisiz`. Girdi:

```json
{
  "organization_id": "...", "child_id": null | "...",
  "child": { "first_name","last_name","birth_date","gender","class_id","blood_type",
             "allergies","medical_notes","special_notes","status","photo_consent" },
  "guardians": [ { "guardian_id": null|"...", "full_name","phone","email",
                   "relation","is_primary","can_pickup","is_emergency_contact" } ]
}
```

Kurallar: first/last/birth_date zorunlu; guardians ≥1 ve TAM 1 is_primary; relation geçerli küme — aksi `gecersiz_girdi`. CREATE modunda §6.3 limiti (`cocuk_limiti`). Veli çözümü sırayla: guardian_id doluysa AYNI ORG'daki mevcut veli (yoksa `gecersiz_girdi`); değilse normalize telefonla ara (`regexp_replace(phone,'\D','','g')`, guardians.phone aynı normalize ile karşılaştır, deleted_at null) → bulursa KULLAN (alanları değiştirme); bulamazsa insert. UPDATE modunda children update + bağ senkronu (gönderilmeyen mevcut bağlar child_guardians'tan silinir — veli kaydı SİLİNMEZ; yeni/mevcut bağlar upsert `on conflict (child_id, guardian_id) do update` relation/bayraklar). photo_url bu fonksiyonda DEĞİŞMEZ (ayrı akış). audit_log `child.created`/`child.updated`. Dönen: child id.

3. **`public.set_child_photo(p_child_id uuid, p_photo_url text) returns void`** — owner/admin guard (coalesce kalıbı, çocuğun org'u üzerinden); `p_photo_url` NULL → foto kaldırma; NULL değilse çocuğun `photo_consent` true olmalı → değilse `kvkk_onayi_yok`; update photo_url; audit `child.photo_updated`.

4. **`public.soft_delete_child(p_child_id uuid) returns void`** — owner/admin guard; `deleted_at=now()`, `status` değişmez; audit `child.deleted`.

5. **child-photos bucket (PRIVATE) + storage policy'leri** (adlar `child_photos_*`): SELECT `bucket_id='child-photos' AND (coalesce(current_role(folder1),'') in ('owner','admin') OR folder2 in (select current_teacher_child_ids()))` (folder1=(storage.foldername(name))[1]::uuid, folder2=[2]::uuid); INSERT/UPDATE/DELETE yalnız owner/admin (folder1 org'unda). Public DEĞİL.

6. Grant bloğu: 3 fonksiyon `authenticated, service_role` (anon YOK); trigger fn'e grant gerekmez.

**pgTAP 09 (plan(N) gerçek sayıya göre; ~26 assert):** yapı (has_function ×3 + bucket private + policy sayısı) · kabul: tam kurulum (çocuk + 2 veli, 1 primary) → id döner, bağlar doğru, audit satırı · kardeş: 2. çocuk aynı telefonlu veliyle → guardians COUNT ARTMAZ, bağ yeni · limit: max_children'a doldur → `cocuk_limiti` · primary 0 veya 2 → `gecersiz_girdi` · veli 0 → `gecersiz_girdi` · teacher çağırırsa → `yetkisiz` · **cross-tenant + üyeliksiz + askıdaki-çağıran → `yetkisiz` (kalıcı ders)** · update modu: bağ senkronu (bir veli çıkar → bağ silinir, veli kaydı durur) · KVKK: consent=false iken set_child_photo → `kvkk_onayi_yok`; true iken geçer · soft_delete_child → deleted_at dolu · **trigger: sınıf soft-delete → çocukların class_id NULL** · RLS: teacher yalnız kendi sınıfının çocuklarını sayar; guardian (user_id bağlı) yalnız kendi çocuğunu · **storage negatif-izolasyon (A6 deviri):** B-org owner'ı A-org yoluna INSERT policy reddi; teacher kendi-çocuğu yolunu SELECT edebilir, BAŞKA çocuğunkini edemez.

**Adımlar (TDD):** 09'u yaz → düş → migration → `npx supabase db reset && npx supabase test db` tamamı yeşil → commit `feat(cocuklar): upsert/soft-delete fonksiyonları + child-photos bucket + sınıf-silme trigger'ı + pgTAP` (+trailer).

---

### Görev 2: manage-child Edge Function

**Files:** Create `supabase/functions/manage-child/index.ts`

manage-staff kalıbı (verify_jwt varsayılan true; CORS; kullanıcı-JWT'li anon client; service_role YOK). Aksiyonlar: `upsert` {payload: jsonb-gövde} → rpc upsert_child_with_guardians → 200 {childId}; `set-photo` {childId, photoUrl|null} → rpc → {ok:true}; `delete` {childId} → rpc → {ok:true}. Hata eşleme: yetkisiz→401 · gecersiz_girdi→400 · cocuk_limiti→402 · kvkk_onayi_yok/`cocuk_bulunamadi`→409/404 · bilinmeyen→500.

**Adımlar:** EF yaz → duman (401; owner JWT geçerli upsert 200; limit senaryosu 402 — psql'le limit doldurup dene; temizle) → tam kapı → commit `feat(cocuklar): manage-child Edge Function` (+trailer).

---

### Görev 3: @shared/children şemaları

**Files:** Create `packages/shared/src/children.ts`; Test `apps/web/tests/shared/children.test.ts`

```ts
export const RELATIONS = ['anne','baba','anneanne','dede','vasi','diger'] as const;
export const CHILD_STATUSES = ['active','on_leave','graduated','left'] as const;
export function normalizePhone(raw: string): string;   // rakam-dışı at; '' dönebilir
export const guardianItemSchema = z.object({
  guardianId: z.string().uuid().optional(),
  fullName: min3 Türkçe, phone: normalize sonrası min 10 'Geçerli bir telefon girin',
  email: emailSchema.optional().or(z.literal('')), relation: z.enum(RELATIONS,'Yakınlık seç'),
  isPrimary/canPickup/isEmergencyContact: z.boolean(),
});
export const childFormSchema = z.object({
  firstName/lastName: min2 Türkçe; birthDate: 'YYYY-AA-GG' geçerli tarih + gelecekte olamaz;
  gender: z.enum(['female','male','unspecified']).optional(); classId: uuid optional/'';
  bloodType/allergies/medicalNotes/specialNotes: optional; status: z.enum(CHILD_STATUSES);
  photoConsent: z.boolean();
  guardians: z.array(guardianItemSchema).min(1,'En az bir veli gerekli'),
}).superRefine(tam-1-primary kontrolü — değilse guardians path'ine 'Tam olarak bir birincil veli seçilmeli');
```

**Adımlar (TDD):** test (normalize; primary 0/2 reddi; telefon kısa reddi; geçerli geçer; tarih gelecekte reddi) → düş → implement → yeşil + tam kapı → commit `feat(cocuklar): @shared çocuk + veli şemaları` (+trailer).

---

### Görev 4: features/children — api + messages

**Files:** Create `apps/web/src/features/children/{api.ts,messages.ts}`; Test `apps/web/tests/features/children-api.test.ts`

```ts
export const childrenKeys = {
  list: (orgId, filters) => ['org', orgId, 'children', 'list', filters] as const,
  detail: (orgId, childId) => ['org', orgId, 'children', 'detail', childId] as const,
};
export interface ChildListFilters { search: string; classId: string | null; status: ChildStatus | null }
export interface ChildRow { id; firstName; lastName; birthDate; status; photoUrl; allergies: string|null;
  classId: string|null; className: string|null; classColorIndex: ClassColorIndex|null;
  primaryGuardian: { fullName: string; phone: string } | null; createdAt: string }
export interface ChildPage { rows: ChildRow[]; nextCursor: { createdAt: string; id: string } | null }
export async function fetchChildrenPage(orgId, filters, cursor|null): Promise<ChildPage>;
// select: id,first_name,last_name,birth_date,status,photo_url,allergies,class_id,created_at,
//   classes(name,color), child_guardians(is_primary, guardians(full_name,phone))
// .is('deleted_at',null) + filtreler (search: or(first_name.ilike.*q*,last_name.ilike.*q*); classId eq; status eq)
// keyset: order created_at desc, id desc; cursor varsa
//   .or(`created_at.lt.${c.createdAt},and(created_at.eq.${c.createdAt},id.lt.${c.id})`)
// limit 25; 25 döndüyse nextCursor son satırdan, azsa null. classes gömmesi FK'lı — ÇALIŞIR
// (children.class_id→classes FK); child_guardians→guardians da FK'lı — ÇALIŞIR (G4-A7'deki
// PGRST200 sorunu yalnız auth.users üzerinden geçen profil bağlarındaydı). Yine de implementer
// curl'le canlı doğrular; çalışmazsa iki-sorgu desenine düşer + raporlar.
export async function fetchChildDetail(orgId, childId): Promise<ChildDetail>;  // tüm kolonlar + veliler(bağ bayraklarıyla) + sınıf
export async function upsertChild(payload: UpsertChildPayload): Promise<string>;   // EF 'upsert' — camelCase→snake_case
export async function setChildPhoto(childId, photoUrl|null): Promise<void>;        // EF 'set-photo'
export async function deleteChild(childId): Promise<void>;                          // EF 'delete'
export async function uploadChildPhoto(orgId, childId, file): Promise<string>;
// logo kalıbı: tip/boyut doğrula → storage.from('child-photos').upload(`${orgId}/${childId}/foto.<ext>`,{upsert:true})
// → dönen PATH (public URL DEĞİL — private); ardından setChildPhoto(childId, path) EF'le yazılır
export async function getChildPhotoUrl(path): Promise<string|null>;                 // createSignedUrl(path, 3600)
export function childAge(birthDate: string, today?: Date): number;                  // saf, testli
```

messages: CHILDREN_METIN (liste/form/detay/sil onayı/KVKK metni "Fotoğraf, veli onayı (KVKK) olmadan yüklenemez." + hata eşleme mapChildError: cocuk_limiti→"Paketinin çocuk limitine ulaştın — paketini yükselt.", kvkk_onayi_yok→..., diğerleri yerleşik).

**Adımlar (TDD):** api testleri (keyset or() ifadesi; filtre zincirleri; nextCursor 25/24 durumları; upsert gövde eşlemesi snake_case; foto yol+signed; childAge) → düş → implement → yeşil + tam kapı → commit `feat(cocuklar): children api + metinler` (+trailer).

---

### Görev 5: /children listesi

**Files:** Create `apps/web/src/routes/children/index.tsx`; Modify `router.tsx` (+`/children`), `sidebar.tsx` (Çocuklar aktif, end:false); Test `apps/web/tests/routes/children-list.test.tsx`

- PageContainer "Çocuklar"; owner/admin "Çocuk Ekle" → `/children/new`; parent yetkisiz (role==='parent'); teacher liste görür (RLS daraltır), ekle butonu YOK (can('child.create')).
- Filtre şeridi: arama Input (debounce 300ms — `useEffect`+setTimeout; testte fake timer YOK, findBy ile bekle) · sınıf Select (classKeys.list'ten; teacher'da RLS zaten daraltıyor) · durum Select. Filtre değişimi yeni query key → sıfırdan sayfa.
- `useInfiniteQuery` (initialPageParam null, getNextPageParam → nextCursor); satırlar: Avatar (signed URL — liste için TEK TEK signed url ÇAĞIRMA: photo_url yoksa baş harf; varsa `getChildPhotoUrl` React Query ile satır-bazlı sorgulanır... MALİYET: 25 satır × istek. KARAR: listede foto AVATAR BAŞ HARF fallback'iyle; signed URL yalnız DETAYDA. Liste kolonundaki "fotoğraf" spec maddesi Avatar'la karşılanır — foto varsa da baş harf gösterilir + doc'a not DEĞİL: küçük UX ödünü, kontrolör raporunda belirtilir.) · ad soyad (satır → detay linki) · yaş (`childAge` — "4 yaş") · ClassBadge/"Sınıf yok" muted · birincil veli adı + telefon · durum Badge · alerji: `allergies` doluysa `TriangleAlert` ikonu (`aria-label="Alerji var"`, semantic-warning rengi).
- "Daha Fazla Yükle" butonu (hasNextPage; loading durumlu); dört durum tam.
- **Testler (8):** satır render (tüm kolonlar+alerji ikonu) · parent yetkisiz + sorgu yok · teacher'da ekle-buton yok · arama filtresi yeni sorgu tetikler (debounce sonrası fetch çağrı argümanı) · sınıf filtresi · Daha Fazla Yükle → fetchNextPage (2. sayfa cursor'lu çağrı) · boş durum ("Henüz çocuk kaydı yok" + owner'da "Çocuk Ekle") · hata+Tekrar dene.

**Adımlar:** TDD → tam kapı → commit `feat(cocuklar): çocuk listesi (cursor + filtreler) + Sidebar` (+trailer).

---

### Görev 6: Çocuk formu — temel + sağlık + sınıf bölümleri (component)

**Files:** Create `apps/web/src/features/children/components/child-form.tsx`; Test `apps/web/tests/features/child-form.test.tsx`

- Prop sözleşmesi: `({ defaultValues, onSubmit(values: ChildFormInput), submitLabel, submitting })` — RHF formunu KENDİ kurar (login kalıbı; zodResolver(childFormSchema)); bölümler: **Temel** (ad/soyad/doğum tarihi DatePicker Mİ input date Mİ → `components/ui/date-picker.tsx` MEVCUT (react-day-picker) — onu kullan; cinsiyet Select; sınıf Select (prop'la gelen seçenekler `classOptions: {id,name,childCount,capacity}[]` — **kapasite uyarısı**: seçilen sınıfta childCount>=capacity ise warning satırı "Kapasite dolu — yine de eklenebilir" ENGELLEMEZ; durum Select) · **Sağlık** (kan grubu Select A+... 0-; alerji Input; tıbbi not Textarea; özel not Textarea) · **Veliler** bölümü G7'de ayrı komponent — child-form onu `<GuardiansForm control={...}/>` olarak GÖMER (aynı RHF form context; bu görevde GuardiansForm henüz yok → bu görev formu veliler HARİÇ kurar, G7 ekler... HAYIR: tek form tek şema (guardians dahil). SIRALAMA DEĞİŞİKLİĞİ: G6 child-form'u guardians alanı DAHİL kurar ama veli UI'ı basit yer tutucu bölümdür; G7 GuardiansForm'u yazıp yer tutucuyu değiştirir. Testler G6'da guardians'ı programatik default ile doldurur.)
- KVKK/foto bu komponentte DEĞİL (route görevinde — foto child_id ister).
- **Testler (6):** zorunlu alan hataları (ad boş/veli yok — programatik boş guardians ile submit → şema mesajı) · geçerli submit onSubmit değerlerle · kapasite uyarısı görünür/engellNEmez (dolu sınıfla submit geçer) · gelecek doğum tarihi reddi · DatePicker Türkçe seçim (date-picker test kalıbı) · boş kapasiteli sınıfta uyarı yok.

**Adımlar:** TDD → tam kapı → commit `feat(cocuklar): çocuk form komponenti (temel+sağlık+sınıf, kapasite uyarısı)` (+trailer).

---

### Görev 7: GuardiansForm + form rotaları (/children/new, /children/:childId/edit) + foto bölümü

**Files:** Create `guardians-form.tsx`, `photo-section.tsx`, `apps/web/src/routes/children/form.tsx`; Modify `router.tsx`, `child-form.tsx` (yer tutucu → GuardiansForm); Test `apps/web/tests/routes/children-form.test.tsx`

- **GuardiansForm:** `useFieldArray(control,'guardians')`; satır: ad/telefon/e-posta/yakınlık Select/birincil RadioGroup-vari (TEK primary: radio davranışı — bir satır işaretlenince diğerleri false; Checkbox DEĞİL Radix RadioGroup tek grup)/teslim alabilir Checkbox/acil kişi Checkbox/Kaldır; "Veli Ekle"; bilgi satırı: "Aynı telefonlu veli zaten kayıtlıysa yeniden oluşturulmaz." (kardeş tekilleştirme sunucuda).
- **photo-section:** `({ childId|null, photoUrl, photoConsent, onUploaded })` — consent false → FileTrigger disabled + KVKK metni; childId null (create modunda henüz yok) → "Fotoğraf, kayıt oluşturulduktan sonra eklenebilir" bilgi notu (create akışı: kaydet → edit sayfasına yönlen → foto yükle); consent+childId varsa: FileTrigger → uploadChildPhoto → setChildPhoto → detail invalidate + toast; mevcut foto varsa signed URL ile Avatar + "Fotoğrafı Kaldır" (setChildPhoto null).
- **form.tsx rotası:** `/children/new` → boş defaultValues (guardians: [tek boş satır isPrimary:true], status 'active') → submit: `upsertChild` → toast + list invalidate (SPY) → `navigate('/children/'+id+'/edit')` (foto için) — VEYA detaya? KARAR: detaya (`/children/:id`) gidilir; foto DETAYDAN da yüklenebilir (photo-section detayda da kullanılır — G8). Edit modu: fetchChildDetail → defaultValues eşle (veliler bağ bayraklarıyla) → submit upsert (childId'li) → detail+list invalidate (SPY) → toast + detaya dön. Yetki: owner/admin (can('child.create')); değilse yetkisiz.
- **Testler (7):** create submit → upsertChild doğru payload (snake_case guardians dahil) + invalidation SPY + detaya navigasyon · edit modda mevcut değerler forma gelir + upsert childId'li · primary radio davranışı (2. satır işaretlenince 1. false) · veli Kaldır → diziden düşer · consent=false foto disabled + metin · cocuk_limiti hatası Türkçe toast · yetkisiz.

**Adımlar:** TDD → tam kapı → commit `feat(cocuklar): veli formu + çocuk ekle/düzenle rotaları + KVKK foto bölümü` (+trailer).

---

### Görev 8: /children/:childId detay

**Files:** Create `apps/web/src/routes/children/detail.tsx`; Modify `router.tsx`; Test `apps/web/tests/routes/children-detail.test.tsx`

- PageHeader: Avatar (photo_url varsa signed URL sorgusu — `useQuery(['org',orgId,'children','photo',path])` — yoksa baş harf) + ad soyad + durum Badge; owner/admin aksiyonlar: "Düzenle" → edit rotası · "Sil" ConfirmDialog → deleteChild → toast + `/children` + list invalidate (SPY).
- Tabs (ui/tabs): **Genel** (doğum tarihi dd.MM.yyyy + yaş, cinsiyet, sınıf ClassBadge + kayıt tarihi, kan grubu/alerji/tıbbi not (teacher görür — RLS zaten izinli)/özel not, KVKK onay durumu) · **Veliler** (kart listesi: ad, yakınlık Türkçe, telefon, e-posta, rozetler: Birincil/Teslim Alabilir/Acil Kişi) · **Notlar** (special_notes gösterimi — ayrı not modülü değil; boşsa EmptyState).
- Foto yönetimi (photo-section yeniden kullanımı) owner/admin'e Genel sekmesinde.
- teacher: salt-okunur (aksiyon butonları yok); parent: yetkisiz (MVP).
- **Testler (6):** genel sekme alanları + yaş · veliler sekmesi rozetleriyle · teacher salt-okunur · sil akışı → deleteChild + navigasyon + SPY · foto bölümü consent'e bağlı · sekme geçişi (Radix Tabs keyboard/klik — fireEvent kalıbı).

**Adımlar:** TDD → tam kapı → commit `feat(cocuklar): çocuk detayı (genel/veliler/notlar + foto + sil)` (+trailer).

---

### Görev 9: Sınıf detayına "Sınıfın Çocukları" bölümü + doc senkron taslağı

**Files:** Modify `apps/web/src/routes/classes/detail.tsx`; Test `tests/routes/classes-detail.test.tsx` (ek describe)

- Sınıf detayına bölüm: bu sınıftaki çocuklar (fetchChildrenPage {classId, ...} İLK sayfa — 25'ten fazlası için "/children?class=... görüntüle" linki); satır: ad + yaş + detay linki; owner/admin'e "Çocuk Ekle" → `/children/new` (sınıf önseçimi: `navigate` state ile classId taşınır; form.tsx defaultValues'ta kullanır — G7'de state okuma zaten eklenmeli — G9 implementer'ı form.tsx'e küçük ekleme yapabilir).
- Boş durum: "Bu sınıfta henüz çocuk yok".
- **Testler (3):** bölüm render (çocuk satırları) · boş durum · Çocuk Ekle state'li navigasyon.

**Adımlar:** TDD → tam kapı → commit `feat(siniflar): sınıf detayında çocuk listesi + önseçimli ekleme` (+trailer).

---

### Görev 10: Aşama kapanış doğrulaması (KONTROLÖR)

- [ ] Tam kapı + pgTAP + bundle taraması.
- [ ] **KABUL E2E (Playwright, gerçek EF/SQL):** owner → okul+sınıf kur → Çocuk 1 (tam form: sağlık + 2 veli [1 primary] + KVKK onay) → detayda foto yükle (setInputFiles, küçük png) → Çocuk 2'de AYNI telefonlu veli (kardeş) → detayda velinin TEK kayıt olduğu (DB'den psql doğrulaması: guardians count) → listede 2 çocuk + filtreler + alerji ikonu → teacher bağlamı: yalnız kendi sınıfının çocukları. Ekran görüntüleri.
- [ ] 375px taşma (/children, form, detay) + dört-durum taraması.
- [ ] Doc senkron commit'i: §11.2 #9 sekme revizyonu ("Aşama 8'de genel/veliler/notlar; devam/rapor/aidat kendi haftalarında") + #11 çocuk ekle/çıkarın form-üzerinden karşılandığı notu + #7 liste-fotoğrafının Avatar-başharf ödünü.
- [ ] Ledger final + minor triage; final tüm-dal incelemesi (BASE dev=1dc2f44) → temiz → push + PR (base dev).

## Self-Review Notları

- Hafta 8-9 kalemleri → liste (G5), ekle/düzenle+veli+kardeş (G1/G6/G7), detay (G8), foto+KVKK (G1/G4/G7/G8); "20 çocuk girilebiliyor" → trial max_children=30 (§6.1) + E2E giriş akışı + pgTAP limit.
- Devirler kapanıyor: classes trigger (G1), storage negatif-izolasyon kalıbı (G1 pgTAP), kapasite uyarısı form akışında (G6).
- Bilinçli kararlar: listede foto yerine baş-harf Avatar (25×signed-URL maliyeti — doc notu); create'te foto sonradan (child_id gereksinimi); detay sekmelerinden devam/rapor/aidat modül haftalarında; parent ekransız (RLS hazır).
