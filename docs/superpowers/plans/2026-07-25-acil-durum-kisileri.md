# Acil Durum & Yetkili Teslim Kişileri (Dalga Ü) Uygulama Planı

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Onaylı spec (docs/superpowers/specs/2026-07-25-acil-durum-kisileri-design.md) uyarınca öğrenci başına acil durum & yetkili teslim kişileri kaydı, Yönetici-onaylı veli önerisi, teslim anında yetkili gösterimi ve eksik-kayıt rozetleri.

**Architecture:** `Student.contacts` gömülü dizi (tek veri yolu, migrasyonsuz) + `contact_requests` onay koleksiyonu (kvkk_requests kural deseni, absenceNotices repository şablonu). Onay güvenli çift-yazım sırasıyla uygulanır. Tüm yeni UI, tasarım sistemi V0 kurallarıyla doğar.

**Tech Stack:** React 19 + TS, Firestore (+rules emülatör testleri), vitest (node+jsdom), @testing-library/react, Badge bileşeni (`src/components/ui/Badge.tsx`), Tailwind v4 token'ları.

## Global Constraints

- Dal: `claude/preschool-security-audit-oo0pkj`; push serbest, merge yok. Commit'ler Türkçe + `Co-Authored-By: Claude Fable 5 <noreply@anthropic.com>`.
- **Tasarım sistemi zorunlu (docs/arsiv/eski-uygulama/STYLE_GUIDE.md):** yeni UI'da yalnız `text-caption/body/subtitle/title/display` + 400/600 ağırlık; durum rozetleri `Badge`; ham slate/gray/stone/sky/indigo/purple ve `dark:` renk çifti YASAK (rol token'ları kullan); YENİ dosyalar `test/design-guard.ui.test.ts` `MIGRATED_FILES`'a eklenir. Mevcut BÜYÜK dosyalara (StudentForm/CompliancePanel/CheckinKiosk/AttendanceSection/StudentList) eklenen yeni bloklar kurallara uyar ama o dosyalar listeye ALINMAZ (V2/V3 işi).
- **KVKK (üçüncü kişi PII):** `contacts` localStorage'a yazılmaz; anonimleştirmede düşer; veli paketine alan-seçimli girer (`addedBy`/`addedAt`/`decidedBy`/`decidedAt` DIŞLANIR); AI agregalarına asla.
- Karar yetkisi: contact_requests update/delete YALNIZ Yönetici (Öğretmen decide ✗ testle kanıtlanır).
- i18n: her yeni anahtar ÜÇ dosyada (translations/contacts.ts TR + locale-en.ts contactsEn + locale-ar.ts contactsAr); `{param}` paritesi.
- KRT-7: öğrenci mutasyonlarında değişmeyen öğrenci AYNI referansla döner.
- ORTAM: `test:rules` Java 21 ister (sistemde 17) — scratchpad'deki taşınabilir Temurin 21 + komut-yerel JAVA_HOME workaround'ı (ayrıntı: önceki oturum raporları; zip silinmişse adoptium API'den yeniden indir).
- Kapı (görev sonlarında ilgili dilim; Görev 10'da tam): `npm run lint && npm run test:unit && npm run test:ui && npm run build` (+`test:rules` kural görevlerinde).

---

### Görev 1: Tipler + saf yardımcılar (`src/utils/contacts.ts`)

**Files:**
- Modify: `src/types.ts` (Student'a `contacts?`; yeni tipler — KvkkRequest tiplerinin yanına)
- Create: `src/utils/contacts.ts`
- Test: `test/contacts.unit.test.ts`

**Interfaces (sonraki görevler birebir bunları kullanır):**
- `ContactRelation`, `EmergencyContact`, `ContactRequest`, `ContactRequestStatus` (spec §2'deki alanlarla birebir — spec'ten kopyala).
- `MAX_CONTACT_NAME = 128`, `MAX_CONTACT_NOTE = 200`
- `isValidTrPhone(phone: string): boolean` — ÖNCE paylaşılan doğrulayıcı ara: `grep -rn "phone" src/utils/*.ts src/lib/*.ts | grep -i "valid\|format\|regex"`; VARSA onu re-export et ve raporla; YOKSA burada tanımla: boşluk/parantez/tire toleranslı, `+90`/`0` önekli 10 haneli TR numarası (`/^(\+90|0)?\s*\(?5\d{2}\)?[\s-]?\d{3}[\s-]?\d{2}[\s-]?\d{2}$/` mobil VE `/^(\+90|0)?\s*\(?[2-4]\d{2}\)?[\s-]?\d{3}[\s-]?\d{2}[\s-]?\d{2}$/` sabit hat — ikisinden biri geçerse true).
- `validateContactInput(input: { name: string; phone: string; relation?: string; note?: string }): { ok: true } | { ok: false; error: 'name' | 'phone' | 'relation' | 'note' }` — sıra: name (boş/128+) → phone (isValidTrPhone) → relation (ContactRelation üyesi) → note (200+).
- `contactCompleteness(student: Pick<Student,'contacts'>): { hasEmergency: boolean; hasPickup: boolean }`
- `findDuplicateContact(contacts: EmergencyContact[] | undefined, name: string, phone: string): EmergencyContact | null` — ad (locale-duyarsız trim/lower, TR locale) VE normalize telefon (rakam-dışı karakterler atılıp son 10 hane) eşleşirse döner.
- `applyContactApproval<T extends Student>(student: T, request: ContactRequest): T` — `ctc_${Date.now()}_${Math.random().toString(36).slice(2,8)}` id; `addedBy: request.requestedBy`, `addedAt: new Date().toISOString()`; mevcut `contacts` spread + yeni kişi; öğrencinin diğer alanları aynı referans (KRT-7: yeni nesne yalnız kök + contacts).

- [ ] **Step 1: Başarısız testleri yaz** — `test/contacts.unit.test.ts`:

```ts
import { describe, expect, it } from 'vitest';
import {
  applyContactApproval, contactCompleteness, findDuplicateContact,
  isValidTrPhone, validateContactInput,
} from '../src/utils/contacts';
import type { ContactRequest, EmergencyContact } from '../src/types';

const contact = (o: Partial<EmergencyContact> = {}): EmergencyContact => ({
  id: 'ctc_1', name: 'Ayşe Yılmaz', phone: '0555 123 45 67', relation: 'Akraba',
  isEmergency: true, canPickup: true, addedBy: 'Yönetici', addedAt: '2026-07-25T10:00:00Z', ...o,
});

describe('isValidTrPhone', () => {
  it('geçerli biçimler', () => {
    for (const p of ['05551234567', '+90 555 123 45 67', '0 (555) 123-45-67', '02121234567']) {
      expect(isValidTrPhone(p)).toBe(true);
    }
  });
  it('geçersiz biçimler', () => {
    for (const p of ['', '12345', '0655 123 45 67', 'abc', '+1 555 1234567']) {
      expect(isValidTrPhone(p)).toBe(false);
    }
  });
});

describe('validateContactInput', () => {
  it('sıra: name → phone → relation → note', () => {
    expect(validateContactInput({ name: '', phone: 'x' })).toEqual({ ok: false, error: 'name' });
    expect(validateContactInput({ name: 'A', phone: 'x', relation: 'Akraba' })).toEqual({ ok: false, error: 'phone' });
    expect(validateContactInput({ name: 'A', phone: '05551234567', relation: 'Komşu' })).toEqual({ ok: false, error: 'relation' });
    expect(validateContactInput({ name: 'A', phone: '05551234567', relation: 'Bakıcı', note: 'x'.repeat(201) })).toEqual({ ok: false, error: 'note' });
    expect(validateContactInput({ name: 'A', phone: '05551234567', relation: 'Bakıcı' })).toEqual({ ok: true });
  });
});

describe('contactCompleteness', () => {
  it('boş/kısmi/tam kombinasyonlar', () => {
    expect(contactCompleteness({ contacts: undefined })).toEqual({ hasEmergency: false, hasPickup: false });
    expect(contactCompleteness({ contacts: [contact({ canPickup: false })] })).toEqual({ hasEmergency: true, hasPickup: false });
    expect(contactCompleteness({ contacts: [contact({ isEmergency: false })] })).toEqual({ hasEmergency: false, hasPickup: true });
    expect(contactCompleteness({ contacts: [contact()] })).toEqual({ hasEmergency: true, hasPickup: true });
  });
});

describe('findDuplicateContact', () => {
  it('ad (case/trim) + normalize telefon eşleşmesi', () => {
    const list = [contact()];
    expect(findDuplicateContact(list, '  ayşe yılmaz ', '+90 555 123 45 67')?.id).toBe('ctc_1');
    expect(findDuplicateContact(list, 'Ayşe Yılmaz', '0555 999 99 99')).toBeNull();
    expect(findDuplicateContact(undefined, 'X', '05551234567')).toBeNull();
  });
});

describe('applyContactApproval', () => {
  const req: ContactRequest = {
    id: 'req_1', tenantId: 't1', studentId: 's1', name: 'Veli Dede', phone: '05551112233',
    relation: 'Büyükanne/Büyükbaba', isEmergency: true, canPickup: true,
    status: 'Beklemede', requestedBy: 'Ayşe (veli)', requestedAt: '2026-07-25T09:00:00Z',
  };
  it('kişiyi ekler; addedBy=requestedBy; mevcut liste korunur', () => {
    const s = { id: 's1', contacts: [contact()] } as any;
    const out = applyContactApproval(s, req);
    expect(out.contacts).toHaveLength(2);
    expect(out.contacts![1].name).toBe('Veli Dede');
    expect(out.contacts![1].addedBy).toBe('Ayşe (veli)');
    expect(out.contacts![1].id).toMatch(/^ctc_/);
  });
  it('contacts alanı yoksa oluşturur; diğer alanlar aynı referans (KRT-7)', () => {
    const docs = { asiKarti: true };
    const s = { id: 's1', documents: docs } as any;
    const out = applyContactApproval(s, req);
    expect(out.contacts).toHaveLength(1);
    expect(out.documents).toBe(docs);
    expect(out).not.toBe(s);
  });
});
```

- [ ] **Step 2: FAIL doğrula** — `npm run test:unit -- contacts` → "Cannot find module".
- [ ] **Step 3: Tipleri ekle** — spec §2'deki dört tip `src/types.ts`'e (KvkkRequest bloğunun yanına; `contacts?: EmergencyContact[]` Student'ta `attendanceMeta`'nın altına, `// FAZ-Ü` yorumu ve "üçüncü kişi PII — localStorage'a yazılmaz (bkz. students.ts sanitize)" notuyla).
- [ ] **Step 4: `src/utils/contacts.ts`'i yaz** — Interfaces'teki imzalarla; dosya başı yorumu: FAZ-Ü saf yardımcılar, React/Firestore bağımsız. Telefon normalize yardımcısı (`normalizePhone`: rakam-dışını at, son 10 hane) modül-içi.
- [ ] **Step 5: PASS + kapı + commit** — `npm run test:unit -- contacts && npm run lint`; `git add src/types.ts src/utils/contacts.ts test/contacts.unit.test.ts && git commit -m "feat(kisiler): EmergencyContact/ContactRequest tipleri ve saf yardımcılar (FAZ-Ü)"`.

---

### Görev 2: Firestore kuralları + emülatör testleri

**Files:**
- Modify: `firestore.rules` (isValidStudent hasOnly + contacts temel doğrulama; absence_notices bloğunun ALTINA yeni blok)
- Test: `test/firestore.rules.test.ts` (yeni describe — absence_notices describe'ı desen şablonu)

**Interfaces:**
- Kural sözleşmesi (spec §3): create = Yönetici ∨ (Veli + isParentOfStudent + status=='Beklemede'); read = Yönetici(tenant) ∨ Veli(kendi); update = YALNIZ Yönetici, çekirdek sabit + id pin, geçiş yalnız 'Beklemede'→('Onaylandı'|'Reddedildi'); delete = Yönetici.

- [ ] **Step 1: Başarısız rules testlerini yaz** — absence_notices describe'ının yardımcı desenini (seedUser/seedDoc/authedContext/TENANT_A) birebir izleyerek yeni describe "FAZ-Ü: /contact_requests kural sözleşmesi"; payload fabrikası:

```ts
function baseContactRequestPayload(overrides: Record<string, unknown> = {}) {
  return {
    id: 'req_1', tenantId: TENANT_A, studentId: 'student_ctc_1',
    name: 'Veli Dede', phone: '05551112233', relation: 'Büyükanne/Büyükbaba',
    isEmergency: true, canPickup: true, status: 'Beklemede',
    requestedBy: 'veli_ctc@ornek.com', requestedAt: '2026-07-25T09:00:00.000Z', ...overrides,
  };
}
```

  Test matrisi (11 test): Veli kendi çocuğu 'Beklemede' create ✓ · başka çocuk ✗ · 'Onaylandı' statüsüyle create ✗ · ghost field ✗ · Veli update ✗ ve delete ✗ · **Öğretmen decide ('Onaylandı') ✗ — sıkılaştırmanın kanıtı** · Yönetici decide 'Onaylandı' ✓ (yalnız status+decidedBy+decidedAt değişimiyle) · Yönetici decide 'Reddedildi' ✓ · update'te id değiştirme ✗ · update'te çekirdek alan (phone) değiştirme ✗ · geri-çevirme ('Onaylandı'→'Beklemede') ✗. Ayrıca students testi: `contacts` dizili yazım ✓ (Yönetici; `contacts: [{...tam kişi...}]`) + hasOnly ghost ✗ zaten mevcut desenle.

- [ ] **Step 2: FAIL doğrula** — Java workaround'la `npm run test:rules` → yeni testlerden create-✓/decide-✓ olanlar FAIL (koleksiyon kuralı yok).
- [ ] **Step 3: Kuralları yaz** — absence_notices match bloğunun kapanışından sonra:

```
    // --- FAZ-Ü: Acil durum & teslim kişisi önerileri (contact_requests) ---
    // kvkk_requests deseni; TESLİM YETKİSİ GÜVENLİK-KRİTİK olduğundan karar
    // absence_notices'tan bilinçli olarak DAHA SIKI: yalnız Yönetici.
    function isValidContactRequest(data) {
      return data.id is string && data.id.size() > 0 && data.id.size() <= 128
        && data.tenantId is string && data.tenantId.size() > 0 && data.tenantId.size() <= 128
        && data.studentId is string && data.studentId.size() > 0 && data.studentId.size() <= 128
        && data.name is string && data.name.size() > 0 && data.name.size() <= 128
        && data.phone is string && data.phone.size() > 0 && data.phone.size() <= 32
        && data.relation in ['Anne', 'Baba', 'Büyükanne/Büyükbaba', 'Akraba', 'Bakıcı', 'Diğer']
        && data.isEmergency is bool && data.canPickup is bool
        && (!('note' in data) || (data.note is string && data.note.size() <= 200))
        && data.status in ['Beklemede', 'Onaylandı', 'Reddedildi']
        && data.requestedBy is string && data.requestedBy.size() > 0 && data.requestedBy.size() <= 256
        && data.requestedAt is string && data.requestedAt.size() > 0 && data.requestedAt.size() <= 64
        && (!('decidedBy' in data) || (data.decidedBy is string && data.decidedBy.size() > 0 && data.decidedBy.size() <= 256))
        && (!('decidedAt' in data) || (data.decidedAt is string && data.decidedAt.size() > 0 && data.decidedAt.size() <= 64))
        && data.keys().hasOnly([
          'id', 'tenantId', 'studentId', 'name', 'phone', 'relation',
          'isEmergency', 'canPickup', 'note', 'status',
          'requestedBy', 'requestedAt', 'decidedBy', 'decidedAt'
        ]);
    }

    match /contact_requests/{requestId} {
      allow read: if isSignedIn() && getUserData() != null && (
        (isYonetici() && (resource == null || existing().tenantId == getUserData().tenantId)) ||
        (isVeli() && resource != null && existing().tenantId == getUserData().tenantId &&
         isParentOfStudent(existing().studentId))
      );
      allow create: if isSignedIn() && getUserData() != null &&
        isValidContactRequest(incoming()) &&
        incoming().tenantId == getUserData().tenantId && (
          isYonetici() ||
          (isVeli() && incoming().status == 'Beklemede' && isParentOfStudent(incoming().studentId))
        );
      allow update: if isYonetici() && getUserData() != null &&
        existing().tenantId == getUserData().tenantId &&
        incoming().tenantId == existing().tenantId &&
        isValidContactRequest(incoming()) &&
        incoming().id == existing().id &&
        incoming().studentId == existing().studentId &&
        incoming().name == existing().name &&
        incoming().phone == existing().phone &&
        incoming().relation == existing().relation &&
        incoming().isEmergency == existing().isEmergency &&
        incoming().canPickup == existing().canPickup &&
        ((!('note' in existing()) && !('note' in incoming())) ||
         ('note' in existing() && 'note' in incoming() && incoming().note == existing().note)) &&
        incoming().requestedBy == existing().requestedBy &&
        incoming().requestedAt == existing().requestedAt &&
        existing().status == 'Beklemede' &&
        incoming().status in ['Onaylandı', 'Reddedildi'];
      allow delete: if isYonetici() && getUserData() != null && existing().tenantId == getUserData().tenantId;
    }
```

  `isValidStudent` hasOnly listesine `'contacts'` + fonksiyon gövdesine `&& (!('contacts' in data) || data.contacts is list)`.
- [ ] **Step 4: TAM YEŞİL** — `npm run test:rules` (mevcut 186 + yeni ~12) + `npm run lint`.
- [ ] **Step 5: Commit** — `git add firestore.rules test/firestore.rules.test.ts && git commit -m "feat(kisiler): contact_requests kuralları (yalnız-Yönetici karar) + students.contacts + emülatör matrisi"`.

---

### Görev 3: Repository (`src/lib/repositories/contactRequests.ts`)

**Files:**
- Create: `src/lib/repositories/contactRequests.ts` (şablon: `src/lib/repositories/absenceNotices.ts` — BİREBİR desen)

**Interfaces (Produces):**
- `subscribeStudentAbsenceNotices` muadilleri: `subscribeStudentContactRequests(tenantId, studentId, cb, limit?)` (tenantId+studentId çift filtre — veli rules uyumu), `subscribeTenantContactRequests(tenantId, cb, limit?)`, `addContactRequest(input: Omit<ContactRequest,'id'|'requestedAt'>): Promise<ContactRequest>` (`req_` id öneki; `note === undefined` anahtarı düşürülür), `decideContactRequest(request, status: 'Onaylandı'|'Reddedildi', decidedBy): Promise<ContactRequest>`.
- STORAGE_KEY: `'anaokulu_contact_requests'`; sıralama `requestedAt` DESC; koleksiyon `'contact_requests'`.

- [ ] **Step 1:** absenceNotices.ts'i oku, birebir uyarla (adlar/anahtar/koleksiyon/statüler); dosya başı yorumu FAZ-Ü + "karar yalnız Yönetici — rules zorlar".
- [ ] **Step 2:** `npm run lint` temiz; commit `feat(kisiler): contactRequests repository (absenceNotices şablonu)`.

---

### Görev 4: StudentForm "Acil Durum & Teslim Yetkisi" bölümü + i18n modülü

**Files:**
- Modify: `src/components/StudentForm.tsx` (sağlık bölümünün — grep `healthAllergies` — ALTINA yeni bölüm)
- Create: `src/lib/i18n/translations/contacts.ts` + `translations.ts` import/spread + `locale-en.ts` contactsEn + `locale-ar.ts` contactsAr

**Interfaces:**
- Consumes: Görev 1 tipleri/yardımcıları. Form state deseni: StudentForm mevcut `formData` akışını incele (grep `healthAllergies` kullanımını) ve `contacts` alanını AYNI desenle taşı (kaydetme yolu değişmez — contacts Student alanı olarak saveStudents'a gider).
- Produces (i18n TR — EN/AR karşılıklarıyla üç dosyaya):

```ts
export const contactsTr = {
  'contacts.sectionTitle': 'Acil Durum & Teslim Yetkisi',
  'contacts.sectionHint': 'Acil durumda aranacak ve çocuğu teslim almaya yetkili kişiler.',
  'contacts.name': 'Ad Soyad',
  'contacts.phone': 'Telefon',
  'contacts.relation': 'Yakınlık',
  'contacts.relationAnne': 'Anne', 'contacts.relationBaba': 'Baba',
  'contacts.relationBuyuk': 'Büyükanne/Büyükbaba', 'contacts.relationAkraba': 'Akraba',
  'contacts.relationBakici': 'Bakıcı', 'contacts.relationDiger': 'Diğer',
  'contacts.isEmergency': 'Acil durumda aranır',
  'contacts.canPickup': 'Teslim almaya yetkili',
  'contacts.note': 'Not (isteğe bağlı)',
  'contacts.add': 'Kişi Ekle', 'contacts.save': 'Kaydet', 'contacts.remove': 'Kaldır', 'contacts.edit': 'Düzenle',
  'contacts.empty': 'Henüz kişi eklenmedi.',
  'contacts.missingEmergency': 'En az bir acil durum kişisi ekleyin.',
  'contacts.missingPickup': 'En az bir teslim yetkilisi ekleyin.',
  'contacts.errName': 'Ad Soyad zorunludur (en fazla 128 karakter).',
  'contacts.errPhone': 'Geçerli bir telefon numarası girin.',
  'contacts.errRelation': 'Yakınlık seçin.',
  'contacts.errNote': 'Not 200 karakteri aşamaz.',
  'contacts.duplicateWarn': 'Bu ad ve telefonla kayıtlı bir kişi zaten var: {name}',
  'contacts.badgeMissing': 'Kişi kaydı eksik',
  'contacts.pickupTitle': 'Teslim almaya yetkili kişiler',
  'contacts.pickupNone': 'Kayıtlı yetkili alıcı yok — teslimden önce yönetimle doğrulayın.',
  'contacts.kvkkNotice': 'Eklediğiniz kişinin bilgilerini paylaşma sorumluluğu size aittir; bilgiler yalnız okul personelince acil durum ve teslim amaçlı görülür.',
  'contacts.parentTitle': 'Acil Durum & Teslim Kişileri',
  'contacts.suggestTitle': 'Kişi Öner',
  'contacts.suggestSubmit': 'Öneriyi Gönder',
  'contacts.suggestSent': 'Öneriniz yönetici onayına gönderildi.',
  'contacts.offlineError': 'Bağlantı yok — kişi önerisi için internet gerekir.',
  'contacts.submitFailed': 'Öneri gönderilemedi: {message}',
  'contacts.myRequests': 'Önerilerim',
  'contacts.statusPending': 'Beklemede', 'contacts.statusApproved': 'Onaylandı', 'contacts.statusRejected': 'Reddedildi',
  'contacts.approvalsTitle': 'Bekleyen Kişi Talepleri',
  'contacts.approvalsEmpty': 'Bekleyen talep yok.',
  'contacts.approve': 'Onayla', 'contacts.reject': 'Reddet',
  'contacts.approveFailed': 'Onay uygulanamadı: {message}',
  'contacts.approvedToast': 'Kişi eklendi ve talep onaylandı.',
  'contacts.rejectedToast': 'Talep reddedildi.',
  'contacts.requestedBy': 'Öneren: {name}',
} as const;
```

- [ ] **Step 1: i18n modülü** — üç dosyaya; `{name}`/`{message}` paritesi; `translations.ts` spread. EN/AR karşılıkları anlam-doğru üretilir; şu 7 kritik anahtar SABİT (birebir kullan): `sectionTitle` EN "Emergency & Pickup Authorization" / AR "الطوارئ وتفويض الاستلام" · `canPickup` EN "Authorized for pickup" / AR "مخوَّل بالاستلام" · `pickupNone` EN "No registered authorized pickup person — verify with administration before handover." / AR "لا يوجد شخص مخوَّل مسجَّل — تحقق من الإدارة قبل التسليم." · `kvkkNotice` EN "You are responsible for sharing this person's details; they are visible only to school staff for emergency and pickup purposes." / AR "أنت مسؤول عن مشاركة بيانات هذا الشخص؛ ولا يطلع عليها إلا موظفو المدرسة لأغراض الطوارئ والاستلام." · `statusApproved` EN "Approved" / AR "تمت الموافقة" · `statusRejected` EN "Rejected" / AR "مرفوض" · `badgeMissing` EN "Contacts incomplete" / AR "بيانات جهات الاتصال ناقصة". `npm run test:ui -- i18n` PASS.
- [ ] **Step 2: Bölüm UI'ı** — StudentForm'da sağlık bölümü emsal alınarak: kişi listesi (satır: ad/telefon/yakınlık + iki `Badge` — `tone="danger" dense` "Acil" / `tone="info" dense` "Teslim" — yalnız true bayraklar) + satır Düzenle/Kaldır; ekleme/düzenleme mini formu (`validateContactInput` hataları alan altında `text-caption text-semantic-danger`; `findDuplicateContact` uyarısı `contacts.duplicateWarn` — engellemez); `contactCompleteness` eksiklerinde bölüm üstünde uyarı bandı (`bg-semantic-warning-bg text-semantic-warning border-semantic-warning/25`, `text-caption`) — kaydetmeyi ENGELLEMEZ. Tüm sınıflar STYLE_GUIDE uyumlu.
- [ ] **Step 3: Kapı + commit** — `npm run lint && npm run test:unit && npm run test:ui && npm run build`; görsel: `npm run dev` ile formda ekle/düzenle/sil + açık/koyu hızlı kontrol. `git commit -m "feat(kisiler): StudentForm kişi bölümü + contacts i18n modülü (3 dil)"`.

---

### Görev 5: Veli kartı (`ParentContactsCard`) + design-guard

**Files:**
- Create: `src/components/contacts/ParentContactsCard.tsx` (şablon: `src/components/attendance/ParentAbsenceNoticeCard.tsx` — BİREBİR desen: props `{tenantId, student, parentDisplayName}`, abonelik/cleanup/öğrenci-değişimi sıfırlama, `navigator.onLine` kontrolü, toast desenleri)
- Modify: `src/components/ParentPortalPanel.tsx` (kart grid'ine, ParentAbsenceNoticeCard'ın yanına mount)
- Modify: `test/design-guard.ui.test.ts` (MIGRATED_FILES += `/src/components/contacts/ParentContactsCard.tsx`)
- Test: mevcut a11y kapsamına ekleme — `test/a11y-panels.ui.test.tsx`'teki gerçek-öğrencili ParentPortalPanel vakasının fixture'ına `contacts: [contact]` + localStorage'a bir `'Beklemede'` contact_request seed'i; `getByText` ile kartın hem onaylı kişiyi hem 'Beklemede' rozetini render ettiği assert edilir; axe 0 ihlal.

**Interfaces:**
- Consumes: Görev 3 repository (subscribeStudent/add), Görev 1 doğrulayıcılar, Görev 4 i18n anahtarları, `Badge`.
- Kart yapısı: (1) "Onaylı kişiler" salt-okunur liste (`student.contacts` — ad/yakınlık/telefon + Acil/Teslim dense Badge'leri; boşsa `contacts.empty`); (2) `contacts.kvkkNotice` bilgi metni (`text-caption text-natural-text-muted`); (3) öneri formu (ad/telefon/yakınlık seçimi/iki checkbox/not; submit: `navigator.onLine` değilse `contacts.offlineError` toast + çık; `validateContactInput` hatası ilgili `contacts.err*`; başarıda `addContactRequest({tenantId, studentId: student.id, ...alanlar, status:'Beklemede', requestedBy: parentDisplayName})` + `contacts.suggestSent` + form sıfırla; catch → `contacts.submitFailed` {message}); (4) `contacts.myRequests` listesi (statü Badge: Beklemede=warning, Onaylandı=success, Reddedildi=danger).

- [ ] **Step 1:** Kartı yaz (ParentAbsenceNoticeCard'ı aç, yapıyı birebir uyarla; id'ler `parent-contacts-*`).
- [ ] **Step 2:** ParentPortalPanel mount + a11y fixture genişletmesi + MIGRATED_FILES.
- [ ] **Step 3: Kapı + commit** — tam 4'lü + design-guard PASS; görsel açık/koyu veli portalı. `git commit -m "feat(kisiler): veli kişi öneri kartı (onay akışlı) + a11y kapsamı"`.

---

### Görev 6: CompliancePanel onay kuyruğu kartı

**Files:**
- Modify: `src/components/CompliancePanel.tsx` (panel üst bölümüne "Bekleyen Kişi Talepleri" kartı — mevcut kart desenlerini izle)

**Interfaces:**
- Consumes: `subscribeTenantContactRequests` (Görev 3), `applyContactApproval` (Görev 1), `decideContactRequest` (Görev 3), Görev 4 i18n. CompliancePanel'in `students` + `onUpdateStudents` prop'ları VAR MI kontrol et (grep) — öğrenci güncelleme kapısı yoksa App.tsx'ten geçir (mevcut prop akış desenine uyarak; değişikliği raporla).
- Onay akışı (spec §4 güvenli sıra): (1) `const updated = students.map(s => s.id === req.studentId ? applyContactApproval(s, req) : s)` → `await onUpdateStudents(updated)`; (2) BAŞARILIYSA `await decideContactRequest(req, 'Onaylandı', currentUserName)` + `contacts.approvedToast`; students yazımı throw ederse decide ÇAĞRILMAZ + `contacts.approveFailed` {message}. Red: yalnız decide('Reddedildi') + `contacts.rejectedToast`.
- Kart: `'Beklemede'` talepleri listeler (öğrenci adı — students'tan id eşle, ad+telefon+yakınlık+bayrak Badge'leri+not+`contacts.requestedBy`); Onayla/Reddet butonları; boşsa `contacts.approvalsEmpty`. Talep sayısı >0 ise kart başlığında `Badge tone="warning"` sayaç.

- [ ] **Step 1:** Kartı ekle (yeni sınıflar STYLE_GUIDE uyumlu).
- [ ] **Step 2: Kapı + commit** — tam 4'lü; görsel: onay/red akışı dev'de uçtan uca (veli kartından öneri → CompliancePanel'de onay → StudentForm/veli kartında kişi görünür). `git commit -m "feat(kisiler): CompliancePanel bekleyen talep kuyruğu — güvenli çift-yazım onayı"`.

---

### Görev 7: Teslim anı gösterimi (CheckinKiosk + AttendanceSection)

**Files:**
- Modify: `src/components/checkin/CheckinKiosk.tsx` (başarılı taramada gösterilen öğrenci kartına "Teslim almaya yetkili" bloğu — grep `resolveCheckin`/başarı kartı render'ı)
- Modify: `src/components/teacher/AttendanceSection.tsx` (öğrenci genişletilmiş detayında aynı blok — karne editörünün üstüne kompakt liste)

**Interfaces:**
- Consumes: `Student.contacts`, Görev 4 i18n (`contacts.pickupTitle`/`pickupNone`), Badge.
- Blok: `const pickups = (student.contacts ?? []).filter(c => c.canPickup);` — varsa `contacts.pickupTitle` başlığı (`text-caption font-semibold text-natural-text-secondary`) + kişi satırları (ad — yakınlık — telefon, `text-caption`); YOKSA `contacts.pickupNone` uyarısı (`bg-semantic-danger/10 text-semantic-danger border border-semantic-danger/25 rounded-lg p-2 text-caption`, `role="alert"`). Kiosk dokunma hedefi kuralı: bu blok salt-okunur metin — etkileşimli öğe eklenmiyor, 44px kuralı tetiklenmez.

- [ ] **Step 1:** İki dosyaya bloğu ekle (kiosk'ta tarama-başarı kartında; AttendanceSection'da mevcut genişletilmiş öğrenci alanında).
- [ ] **Step 2: Kapı + commit** — tam 4'lü + e2e `checkin.spec` yeşil kalmalı (blok salt eklemeli; spec'in tıkladığı seçicilere dokunma). Görsel: kioskta örnek tarama açık/koyu. `git commit -m "feat(kisiler): teslim anında yetkili alıcı listesi (kiosk + öğretmen)"`.

---

### Görev 8: Eksik-kayıt rozetleri (StudentList + CompliancePanel)

**Files:**
- Modify: `src/components/StudentList.tsx` (satır rozet alanına — mevcut rozet/etiket hücresini grep'le bul), `src/components/CompliancePanel.tsx` (öğrenci evrak satırlarına aynı rozet)

**Interfaces:** `contactCompleteness` (Görev 1); rozet: `!hasEmergency || !hasPickup` ise `<Badge tone="warning" dense>{t('contacts.badgeMissing')}</Badge>` + `title` ile hangi parçanın eksik olduğu (`contacts.missingEmergency`/`missingPickup` birleşimi). `acilDurumFormu` checkbox'ına DOKUNULMAZ.

- [ ] **Step 1:** İki yüzeye rozet + title.
- [ ] **Step 2: Kapı + commit** — tam 4'lü; `git commit -m "feat(kisiler): eksik kişi kaydı rozetleri (liste + uyum)"`.

---

### Görev 9: KVKK entegrasyonu

**Files:**
- Modify: `src/lib/repositories/students.ts` (`sanitizeStudentForStorage`: `delete sanitized.contacts;` + FAZ-Ü yorumu)
- Modify: `src/utils/kvkk.ts` (`anonymizeStudent`: contacts düşer + sözleşme yorumu maddesi; `collectStudentDataBundle`: `StudentDataBundleInput`'a `contactRequests?: ContactRequest[]`; çıktıya alan-seçimli `contacts` (addedBy/addedAt DIŞLANIR: `{id,name,phone,relation,isEmergency,canPickup,...(note)}`) ve `contactRequests` (decidedBy/decidedAt DIŞLANIR: `{id,name,phone,relation,isEmergency,canPickup,...(note),status,requestedAt}`))
- Modify: `src/components/kvkk/ParentDataRightsCard.tsx` (`subscribeStudentContactRequests` aboneliği — mevcut absenceNotices aboneliği deseniyle — ve bundle input'una geçirme)
- Test: `test/kvkk.unit.test.ts` (+2), `test/repositories.unit.test.ts` (+1)

- [ ] **Step 1: Başarısız testler** — kvkk: (a) `anonymizeStudent` contacts'ı düşürür (attendance korunur assert'iyle aynı test gövdesine ek); (b) bundle: girdiye addedBy/addedAt'lı contact + decidedBy'lı request ver → çıktıda `bundle.student.contacts[0]`'da `addedBy`/`addedAt` YOK (`not.toHaveProperty`) + seçili alanlar doğru; `bundle.contactRequests[0]`'da `decidedBy`/`decidedAt` YOK. repositories: contacts'lı öğrenci kaydet → localStorage kopyasında `contacts` alanı YOK (mevcut attendanceMeta testi deseni).
- [ ] **Step 2: FAIL → uygula → PASS** — Görev 13/final-fix'te kurulan desenler birebir (alan-seçimli map + conditional-spread note).
- [ ] **Step 3: Kapı + commit** — `npm run test:unit -- kvkk repositories contacts && npm run lint && npm run test:ui`; `git commit -m "feat(kisiler): KVKK — contacts localStorage'a yazılmaz, anonimleştirmede düşer, pakete alan-seçimli girer"`.

---

### Görev 10: Kapanış — tam kapı + kayıt + push-hazır

**Files:**
- Modify: `docs/arsiv/eski-uygulama/ROADMAP.md` (§4 Faz 2 altına tek satır: `- [x] Acil durum & yetkili teslim kişileri ✅ 2026-07-25 — onay akışlı kayıt, kiosk gösterimi, rozetler (FAZ-Ü)`), `docs/UCLU_DENETIM_2026-07-25.md` (§1 boşluk #1 satırına `→ ✅ FAZ-Ü ile kapandı (2026-07-25)` eki)

- [ ] **Step 1: Tam kapı** — `npm run lint && npm run test:unit && npm run test:ui && npm run build` + Java workaround'la `npm run test:rules` + `npx playwright test` (design-screenshots bayraksız skip). Sayıları raporla.
- [ ] **Step 2: Dokümanlar + commit** — `git add -A && git commit -m "feat(kisiler): FAZ-Ü tamamlandı — roadmap/denetim işaretleri"`. PUSH KONTROLÖRDE.

---

## Görev Bağımlılıkları

```
1 ─► 2 ─► 3 ─► 4 ─► 5 ─► 6 ─► 7 ─► 8 ─► 9 ─► 10   (tam sıralı — i18n/design-guard/CompliancePanel zincirleri paralelliği engeller)
```
