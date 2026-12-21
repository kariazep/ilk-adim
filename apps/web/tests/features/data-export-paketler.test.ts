// apps/web/tests/features/data-export-paketler.test.ts — G69 Dalga B Görev 2
// (Sonnet-B). `features/data-export/paketler.ts`in paket kataloğunu (10
// paket, §2b sırası, 32 katalog sayfası + 2 sağlık sayfası) ve enum → Türkçe
// etiket kapsamasını doğrular. G99 Koşu D: `mali.finance_items` (Gelir-Gider
// kalem kataloğu) katalog sayfası olarak eklendi (kullanıcı onayı
// 2026-10-02); Y3-3: ön kayıt sayfası söküldü. exceljs'e İHTİYAÇ YOK — bu dosya YALNIZ saf veri/fonksiyonları
// (paketler.ts, hiçbir yan etki) test eder; workbook üretimi
// `data-export-uret.test.ts`tedir.
import { describe, expect, it } from 'vitest';
import {
  PAKETLER,
  PAKET_KIMLIKLERI,
  SAGLIK_SAYFALARI,
  PERSONEL_SAYFALARI,
  COCUK_SAYFA,
  COCUK_SAYFALARI,
  COCUK_SAYFA_SIRASI,
  tcknKolonu,
} from '../../src/features/data-export/paketler';
import { DATA_EXPORT_METIN, sutunBaslik } from '../../src/features/data-export/messages';
import type { PaketKimligi, Satir, SayfaTanimi } from '../../src/features/data-export/tipler';
import { CHILD_STATUSES, RELATIONS } from '@shared/children-sabitler';
import { STAFF_MEMBER_ROLES } from '@shared/staff-members';
import { LEAVE_TYPES, STAFF_LEAVE_STATUSES } from '@shared/leave';
import { CHILD_CONTACT_STATUSES } from '@shared/contacts';
import { FEE_STATUSES, FEE_STATUS_LABEL, PAYMENT_METHODS, PAYMENT_METHOD_LABEL } from '@shared/fees';
import { DOCUMENT_TYPES, EXPENSE_CATEGORIES, INCOME_CATEGORIES } from '@shared/finance';
import { ATTENDANCE_STATUSES } from '@shared/attendance';
import { CHILDREN_METIN } from '../../src/features/children/messages';
import { CONTACTS_METIN } from '../../src/features/contacts/messages';
import { ATTENDANCE_METIN } from '../../src/features/attendance/messages';
import { LEAVE_METIN } from '../../src/features/leave/messages';

// §2b'deki sıra + kaynak tablolar (Fable/Opus'un çapraz-denetimi için tek
// yerde toplu bir "beklenen" tablo — plan Dalga B kabul ölçütü #1).
const BEKLENEN: { kimlik: PaketKimligi; sayfaIdleri: string[] }[] = [
  {
    kimlik: 'ogrenciler',
    sayfaIdleri: [
      'ogrenciler.children',
      'ogrenciler.child_guardians',
      'ogrenciler.child_contacts',
      'ogrenciler.consents',
      'ogrenciler.child_documents',
      'ogrenciler.guardian_meeting_notes',
    ],
  },
  { kimlik: 'veliler', sayfaIdleri: ['veliler.guardians'] },
  {
    kimlik: 'siniflar',
    sayfaIdleri: ['siniflar.classes', 'siniflar.class_teachers', 'siniflar.class_memberships'],
  },
  { kimlik: 'personel', sayfaIdleri: ['personel.staff_members', 'personel.staff_leaves'] },
  {
    kimlik: 'yoklama',
    sayfaIdleri: ['yoklama.attendance', 'yoklama.absence_notices', 'yoklama.attendance_alerts'],
  },
  {
    kimlik: 'mali',
    sayfaIdleri: [
      'mali.fee_plans',
      'mali.invoices',
      'mali.payments',
      'mali.payment_receipts',
      'mali.incomes',
      'mali.expenses',
      'mali.finance_items',
    ],
  },
  {
    kimlik: 'servis',
    sayfaIdleri: ['servis.drivers', 'servis.service_routes', 'servis.driver_route_assignments'],
  },
  {
    kimlik: 'kayit_kura',
    sayfaIdleri: ['kayit_kura.applications', 'kayit_kura.lotteries', 'kayit_kura.lottery_results'],
  },
  {
    kimlik: 'iletisim',
    sayfaIdleri: ['iletisim.announcements', 'iletisim.daily_bulletins', 'iletisim.events'],
  },
  { kimlik: 'kvkk', sayfaIdleri: ['kvkk.kvkk_requests', 'kvkk.retention_policies'] },
];

const TUM_SAYFALAR: SayfaTanimi[] = [...PAKETLER.flatMap((p) => p.sayfalar), ...SAGLIK_SAYFALARI, ...PERSONEL_SAYFALARI];

function sayfaBul(id: string): SayfaTanimi {
  const tum = [...PAKETLER.flatMap((p) => p.sayfalar), ...SAGLIK_SAYFALARI];
  const bulunan = tum.find((s) => s.id === id);
  if (!bulunan) throw new Error(`sayfa bulunamadı: ${id}`);
  return bulunan;
}

function kolonDegerleri(sayfaTanimi: SayfaTanimi, satir: Satir): (string | number | Date | null)[] {
  return sayfaTanimi.kolonlar.map((k) => k.deger(satir));
}

describe('PAKET_KIMLIKLERI — 10 kimlik, §2b sırası', () => {
  it('tam 10 kimlik, BEKLENEN sırayla birebir', () => {
    expect(PAKET_KIMLIKLERI).toEqual(BEKLENEN.map((b) => b.kimlik));
  });
});

describe('PAKETLER — §2b paket kataloğu tablosuna birebir', () => {
  it('her paketin sayfa id listesi BEKLENEN ile BİREBİR (sıra dahil)', () => {
    for (const beklenenPaket of BEKLENEN) {
      const paket = PAKETLER.find((p) => p.kimlik === beklenenPaket.kimlik);
      expect(paket, `paket bulunamadı: ${beklenenPaket.kimlik}`).toBeDefined();
      expect(paket!.sayfalar.map((s) => s.id)).toEqual(beklenenPaket.sayfaIdleri);
      expect(paket!.etiket).toBe(DATA_EXPORT_METIN.okulPaketi.paketler[beklenenPaket.kimlik]);
    }
  });

  it('toplam 33 katalog sayfası (PAKETLER) + 2 sağlık sayfası (SAGLIK_SAYFALARI)', () => {
    const toplamKatalog = PAKETLER.reduce((n, p) => n + p.sayfalar.length, 0);
    // G99 Koşu D: 32 → 33 — `mali.finance_items` (Gelir-Gider kalem kataloğu) eklendi
    // (kullanıcı onayı 2026-10-02); Y3-3: 33 → 32 — ön kayıt sayfası söküldü (bu iddia
    // GEVŞETİLMEDİ, düşen sayfa kadar indi); Y4-2: 32 → 33 — `ogrenciler.guardian_meeting_notes`
    // (Görüşme Notları, lider kararı F6) eklendi.
    expect(toplamKatalog).toBe(33);
    expect(SAGLIK_SAYFALARI).toHaveLength(2);
    expect(SAGLIK_SAYFALARI.map((s) => s.id)).toEqual(['saglik.roster', 'saglik.medication_logs']);
  });
});

describe('Veri minimizasyonu — TCKN/meslek hiçbir select dizesinde YOK', () => {
  it('PAKETLER + SAGLIK_SAYFALARI içindeki hiçbir `select` dizesi national_id/occupation/child_national_id İÇERMEZ', () => {
    const ihlaller: string[] = [];
    for (const sayfaTanimi of [...PAKETLER.flatMap((p) => p.sayfalar), ...SAGLIK_SAYFALARI]) {
      for (const yasakli of ['national_id', 'occupation', 'child_national_id']) {
        if (sayfaTanimi.select.includes(yasakli)) {
          ihlaller.push(`${sayfaTanimi.id}: '${yasakli}' select'te bulundu`);
        }
      }
    }
    expect(ihlaller).toEqual([]);
  });

  // G99 Koşu D — gelir/gider kaydının tek kanıt belgesi: dosyanın KENDİSİ ve yolu pakete
  // girmez (spec §5 "medya dosyaları kapsam dışı" ile aynı ilke); yalnız dosya ADI seçilir.
  it('mali.incomes + mali.expenses — `file_path` ve `file_mime` select dizesinde YOK, `file_name` VAR', () => {
    for (const sayfaId of ['mali.incomes', 'mali.expenses']) {
      const secilenler = selectAyristir(sayfaBul(sayfaId).select).duzKolonlar;
      expect(secilenler, `${sayfaId}: file_path seçilmemeli`).not.toContain('file_path');
      expect(secilenler, `${sayfaId}: file_mime seçilmemeli`).not.toContain('file_mime');
      expect(secilenler, `${sayfaId}: file_name seçilmeli`).toContain('file_name');
    }
  });
});

describe('Sayfa id → sayfaAdlari eşleşmesi (35 donmuş id, PAKETLER + SAGLIK_SAYFALARI)', () => {
  it('her sayfa id DATA_EXPORT_METIN.sayfaAdlari sözlüğünde bulunur ve `ad` alanıyla EŞLEŞİR', () => {
    for (const sayfaTanimi of [...PAKETLER.flatMap((p) => p.sayfalar), ...SAGLIK_SAYFALARI]) {
      expect(DATA_EXPORT_METIN.sayfaAdlari[sayfaTanimi.id], `sayfaAdlari'da yok: ${sayfaTanimi.id}`).toBeDefined();
      expect(sayfaTanimi.ad).toBe(DATA_EXPORT_METIN.sayfaAdlari[sayfaTanimi.id]);
    }
  });
});

describe('Sütun başlığı kapsama bekçisi — her kolonun anahtarı DATA_EXPORT_METIN.sutunlar’da ÇÖZÜLÜR', () => {
  // `sutunBaslik(anahtar)` bulunamayan bir anahtarda ANAHTARIN KENDİSİNİ
  // (ham DB sütun adı — daima küçük harf/alt çizgi, opsiyonel TEK nokta)
  // döner (messages.ts:sutunBaslik). Gerçek bir Türkçe başlık (kod tabanının
  // TÜM sözlüklerinde büyük harfle başlar) bu desenle ASLA eşleşmez — bu
  // yüzden eşleşen HERHANGİ bir `baslik`, dictionary'de karşılığı olmayan
  // (kapsam DIŞI kalmış) bir anahtarın SESSİZCE ham döndüğünün kanıtıdır.
  const HAM_GERI_DUSUS_DESENI = /^[a-z][a-z0-9_]*(\.[a-z][a-z0-9_]*)?$/;

  it('PAKETLER + SAGLIK_SAYFALARI + PERSONEL_SAYFALARI — hiçbir ExcelKolon.baslik ham (çözülmemiş) anahtar DEĞİL', () => {
    const cozulmemis: { sayfaId: string; baslik: string }[] = [];
    for (const sayfaTanimi of TUM_SAYFALAR) {
      for (const kolon of sayfaTanimi.kolonlar) {
        if (HAM_GERI_DUSUS_DESENI.test(kolon.baslik)) {
          cozulmemis.push({ sayfaId: sayfaTanimi.id, baslik: kolon.baslik });
        }
      }
    }
    expect(cozulmemis).toEqual([]);
  });

  // G99 D-D1 — Koşu D'nin eklediği 14 başlık anahtarı sözlüğün Title Case düzeninde:
  // çok sözcüklü başlıkların HER sözcüğü büyük harfle başlar (cümle düzeni DEĞİL).
  it('G99 başlık anahtarları (14) — sözlüğün Title Case düzeninde', () => {
    const beklenen: Record<string, string> = {
      kalem: 'Kalem',
      payment_method: 'Ödeme Yöntemi',
      counterparty: 'Karşı Taraf',
      file_name: 'Belge Dosyası',
      slug: 'Kalem Kodu',
      tur: 'Tür',
      grup: 'Grup',
      etiket: 'Kalem Adı',
      aciklama: 'Açıklama',
      varsayilan_belge_turu: 'Varsayılan Belge Türü',
      thp_kodu: 'Tekdüzen Hesap Kodu',
      sistem_turu: 'Sistem Kalemi',
      aktif: 'Aktif',
      sira: 'Sıra',
    };
    expect(Object.keys(beklenen)).toHaveLength(14);
    for (const [anahtar, baslik] of Object.entries(beklenen)) {
      expect(sutunBaslik(anahtar), `sutunBaslik('${anahtar}')`).toBe(baslik);
    }
  });
});

describe('ENUM KAPSAMA BEKÇİSİ — her değer Türkçe etikete döner, HAM değer DEĞİL', () => {
  it('ogrenciler.children.status — CHILD_STATUSES (4) → CHILDREN_METIN.durum', () => {
    const sayfaTanimi = sayfaBul('ogrenciler.children');
    for (const durum of CHILD_STATUSES) {
      const degerler = kolonDegerleri(sayfaTanimi, { status: durum });
      expect(degerler, `durum='${durum}'`).toContain(CHILDREN_METIN.durum[durum]);
      expect(degerler).not.toContain(durum);
    }
  });

  it('ogrenciler.child_guardians.relation — RELATIONS (7) → CHILDREN_METIN.yakinlik', () => {
    const sayfaTanimi = sayfaBul('ogrenciler.child_guardians');
    for (const iliski of RELATIONS) {
      const degerler = kolonDegerleri(sayfaTanimi, { relation: iliski });
      expect(degerler, `relation='${iliski}'`).toContain(CHILDREN_METIN.yakinlik[iliski]);
      expect(degerler).not.toContain(iliski);
    }
  });

  it('personel.staff_members.role — 6 rol → @shared/staff-members etiketleri', () => {
    const sayfaTanimi = sayfaBul('personel.staff_members');
    expect(STAFF_MEMBER_ROLES).toHaveLength(6);
    for (const { slug, etiket } of STAFF_MEMBER_ROLES) {
      const degerler = kolonDegerleri(sayfaTanimi, { role: slug });
      expect(degerler, `role='${slug}'`).toContain(etiket);
      expect(degerler).not.toContain(slug);
    }
  });

  it('personel.staff_leaves.type — 4 tür → @shared/leave etiketleri', () => {
    const sayfaTanimi = sayfaBul('personel.staff_leaves');
    expect(LEAVE_TYPES).toHaveLength(4);
    for (const { slug, etiket } of LEAVE_TYPES) {
      const degerler = kolonDegerleri(sayfaTanimi, { type: slug });
      expect(degerler, `type='${slug}'`).toContain(etiket);
      expect(degerler).not.toContain(slug);
    }
  });

  it('personel.staff_leaves.status — 3 durum → LEAVE_METIN.durum', () => {
    const sayfaTanimi = sayfaBul('personel.staff_leaves');
    expect(STAFF_LEAVE_STATUSES).toHaveLength(3);
    for (const durum of STAFF_LEAVE_STATUSES) {
      const degerler = kolonDegerleri(sayfaTanimi, { status: durum });
      expect(degerler, `status='${durum}'`).toContain(LEAVE_METIN.durum[durum]);
      expect(degerler).not.toContain(durum);
    }
  });

  it('ogrenciler.child_contacts.status — 3 durum → CONTACTS_METIN.durum', () => {
    const sayfaTanimi = sayfaBul('ogrenciler.child_contacts');
    expect(CHILD_CONTACT_STATUSES).toHaveLength(3);
    for (const durum of CHILD_CONTACT_STATUSES) {
      const degerler = kolonDegerleri(sayfaTanimi, { status: durum });
      expect(degerler, `status='${durum}'`).toContain(CONTACTS_METIN.durum[durum]);
      expect(degerler).not.toContain(durum);
    }
  });

  it('mali.invoices.status — FEE_STATUSES (şemadan) → FEE_STATUS_LABEL', () => {
    const sayfaTanimi = sayfaBul('mali.invoices');
    for (const durum of FEE_STATUSES) {
      const degerler = kolonDegerleri(sayfaTanimi, { status: durum });
      expect(degerler, `status='${durum}'`).toContain(FEE_STATUS_LABEL[durum]);
      expect(degerler).not.toContain(durum);
    }
  });

  it('yoklama.attendance.status — ATTENDANCE_STATUSES (şemadan) → ATTENDANCE_METIN.durum', () => {
    const sayfaTanimi = sayfaBul('yoklama.attendance');
    for (const durum of ATTENDANCE_STATUSES) {
      const degerler = kolonDegerleri(sayfaTanimi, { status: durum });
      expect(degerler, `status='${durum}'`).toContain(ATTENDANCE_METIN.durum[durum]);
      expect(degerler).not.toContain(durum);
    }
  });

  // G99 Koşu D — gelir/gider sayfalarının yeni `payment_method` kolonu ve `finance_items`
  // sayfasının enum/boolean kolonları: her değer Türkçe etikete döner, HAM değer dönmez.
  it('mali.incomes + mali.expenses payment_method — PAYMENT_METHODS (3) → PAYMENT_METHOD_LABEL', () => {
    expect(PAYMENT_METHODS).toHaveLength(3);
    for (const sayfaId of ['mali.incomes', 'mali.expenses']) {
      const sayfaTanimi = sayfaBul(sayfaId);
      for (const yontem of PAYMENT_METHODS) {
        const degerler = kolonDegerleri(sayfaTanimi, { payment_method: yontem });
        expect(degerler, `${sayfaId} payment_method='${yontem}'`).toContain(PAYMENT_METHOD_LABEL[yontem]);
        expect(degerler, `${sayfaId} ham payment_method='${yontem}'`).not.toContain(yontem);
      }
    }
  });

  it('mali.incomes + mali.expenses document_type ve mali.finance_items varsayilan_belge_turu — DOCUMENT_TYPES (3) → etiket', () => {
    expect(DOCUMENT_TYPES).toHaveLength(3);
    const eslemeler = [
      { sayfaId: 'mali.incomes', kolon: 'document_type' },
      { sayfaId: 'mali.expenses', kolon: 'document_type' },
      { sayfaId: 'mali.finance_items', kolon: 'varsayilan_belge_turu' },
    ];
    for (const { sayfaId, kolon } of eslemeler) {
      const sayfaTanimi = sayfaBul(sayfaId);
      for (const { slug, etiket } of DOCUMENT_TYPES) {
        const degerler = kolonDegerleri(sayfaTanimi, { [kolon]: slug });
        expect(degerler, `${sayfaId}.${kolon}='${slug}'`).toContain(etiket);
        expect(degerler, `${sayfaId}.${kolon} ham '${slug}'`).not.toContain(slug);
      }
    }
  });

  it('mali.finance_items aktif + sistem_turu — true → Evet, false → Hayır (HAM true/false/"true"/"false" dönmez)', () => {
    const sayfaTanimi = sayfaBul('mali.finance_items');
    const { evet, hayir } = DATA_EXPORT_METIN.okulPaketi.kapak;
    for (const kolon of ['aktif', 'sistem_turu']) {
      const evetDegerleri = kolonDegerleri(sayfaTanimi, { [kolon]: true });
      expect(evetDegerleri, `${kolon}=true`).toContain(evet);
      expect(evetDegerleri, `${kolon}=true ham boolean`).not.toContain(true);
      expect(evetDegerleri, `${kolon}=true ham metin`).not.toContain('true');

      const hayirDegerleri = kolonDegerleri(sayfaTanimi, { [kolon]: false });
      expect(hayirDegerleri, `${kolon}=false`).toContain(hayir);
      expect(hayirDegerleri, `${kolon}=false ham boolean`).not.toContain(false);
      expect(hayirDegerleri, `${kolon}=false ham metin`).not.toContain('false');
    }
  });

  // G99 D-D1 — `mali.finance_items` `grup` kolonu gider (14) ve gelir (9) grup kodlarını etikete
  // çevirir (`etkinlik` ve `diger` iki listede AYNI etiketi taşır); ham grup kodu dönmez.
  it('mali.finance_items grup — EXPENSE_CATEGORIES (14) + INCOME_CATEGORIES (9) → etiket, HAM grup kodu dönmez', () => {
    expect(EXPENSE_CATEGORIES).toHaveLength(14);
    expect(INCOME_CATEGORIES).toHaveLength(9);
    const sayfaTanimi = sayfaBul('mali.finance_items');
    for (const { slug, etiket } of [...EXPENSE_CATEGORIES, ...INCOME_CATEGORIES]) {
      const degerler = kolonDegerleri(sayfaTanimi, { grup: slug });
      expect(degerler, `mali.finance_items grup='${slug}'`).toContain(etiket);
      expect(degerler, `mali.finance_items ham grup='${slug}'`).not.toContain(slug);
    }
  });

  // finance_items'ın birincil anahtarı BİLEŞİKTİR (organization_id + slug) — `id` kolonu YOK:
  // select'te `id` yok, kolon dizisi `organization_id` ile biter ve `id` kolonu taşımaz;
  // `deleted_at` YOK (kalem silinmez) → silinmisSutunu tanımsız.
  it('mali.finance_items — bileşik anahtar: `id` YOK, sıralama `slug`, kolonlar organization_id ile biter, silinmisSutunu tanımsız', () => {
    const sayfaTanimi = sayfaBul('mali.finance_items');
    expect(sayfaTanimi.tablo).toBe('finance_items');
    expect(sayfaTanimi.sira).toBe('slug');
    expect(sayfaTanimi.silinmisSutunu).toBeUndefined();
    expect(selectAyristir(sayfaTanimi.select).duzKolonlar).not.toContain('id');
    const basliklar = sayfaTanimi.kolonlar.map((k) => k.baslik);
    expect(basliklar[basliklar.length - 1]).toBe(sutunBaslik('organization_id'));
    expect(basliklar).not.toContain(sutunBaslik('id'));
  });
});

describe('siniflar.class_teachers — "Öğretmen" kolonu personel adını basar (Y4-7)', () => {
  it('select personel kimliğini ve staff_members(name) gömmesini taşır; "Öğretmen" kolonu gömme adını okur; user_id kolonu yok (Y5-3b)', () => {
    const sayfaTanimi = sayfaBul('siniflar.class_teachers');
    const { duzKolonlar, gommeler } = selectAyristir(sayfaTanimi.select);
    expect(duzKolonlar).toContain('staff_member_id');
    expect(duzKolonlar).not.toContain('user_id');
    expect(gommeler).toContainEqual({ tablo: 'staff_members', kisit: undefined, icKolonlar: ['name'] });

    const basliklar = sayfaTanimi.kolonlar.map((k) => k.baslik);
    expect(basliklar).toContain('Öğretmen');
    expect(basliklar).not.toContain('Kullanıcı No');

    const ogretmenKolonu = sayfaTanimi.kolonlar.find((k) => k.baslik === 'Öğretmen')!;
    expect(ogretmenKolonu.deger({ 'staff_members.name': 'Ayşe Yılmaz' })).toBe('Ayşe Yılmaz');
    expect(ogretmenKolonu.deger({ 'staff_members.name': null })).toBeNull();
  });
});

describe('SAGLIK_SAYFALARI — roster A’nın 10 sabit anahtarını okur', () => {
  it('saglik.roster kolonları YALNIZ okuSaglikRoster’ın 10 sabit anahtarını (cocuk_id hariç 9’u görünür sütun) okur', () => {
    const roster = SAGLIK_SAYFALARI.find((s) => s.id === 'saglik.roster')!;
    const satir: Satir = {
      cocuk_id: 'c1',
      ad: 'Ada',
      soyad: 'Yılmaz',
      sinif: 'Papatya',
      kan_grubu: 'A Rh+',
      alerjiler: 'Fıstık',
      alerji_notu: 'not',
      hastaliklar: 'Astım',
      diyet_notu: 'diyet',
      ilac_notu: 'ilaç',
    };
    const degerler = kolonDegerleri(roster, satir);
    expect(degerler).toContain('Ada');
    expect(degerler).toContain('Yılmaz');
    expect(degerler).toContain('Papatya');
    expect(degerler).toContain('c1');
  });

  it('saglik.medication_logs gerçek tablo + children(first_name,last_name) gömmesi taşır', () => {
    const sayfaTanimi = SAGLIK_SAYFALARI.find((s) => s.id === 'saglik.medication_logs')!;
    expect(sayfaTanimi.tablo).toBe('medication_logs');
    expect(sayfaTanimi.select).toContain('children(first_name,last_name)');
    const degerler = kolonDegerleri(sayfaTanimi, {
      'children.first_name': 'Ada',
      'children.last_name': 'Yılmaz',
      medication: 'Parasetamol',
    });
    expect(degerler).toContain('Ada');
    expect(degerler).toContain('Yılmaz');
    expect(degerler).toContain('Parasetamol');
  });
});

describe('PERSONEL_SAYFALARI — PersonelVerisi’nin dört parçası', () => {
  it('sayfa adları DATA_EXPORT_METIN.personelPaketi.sayfalar’dan gelir (4 sayfa)', () => {
    const P = DATA_EXPORT_METIN.personelPaketi.sayfalar;
    expect(PERSONEL_SAYFALARI).toHaveLength(4);
    expect(PERSONEL_SAYFALARI.map((s) => s.ad)).toEqual([P.kimlik, P.vardiya, P.izinler, P.sinifAtamalari]);
  });

  it('vardiya sayfası gun/vardiya anahtarlarını HAM okur (A zaten Türkçe etikete çevirmiş gelir)', () => {
    const vardiya = PERSONEL_SAYFALARI[1];
    const degerler = kolonDegerleri(vardiya, { gun: 'Pazartesi', vardiya: 'Sabah' });
    expect(degerler).toEqual(['Pazartesi', 'Sabah']);
  });

  it('sinifAtamalari sayfası sinif/egitim_yili/is_lead anahtarlarını okur', () => {
    const sinifAtamalari = PERSONEL_SAYFALARI[3];
    const degerler = kolonDegerleri(sinifAtamalari, { sinif: 'Papatya', egitim_yili: '2026-2027', is_lead: true });
    expect(degerler).toContain('Papatya');
    expect(degerler).toContain('2026-2027');
    expect(degerler).toContain(DATA_EXPORT_METIN.okulPaketi.kapak.evet);
  });
});

// G69 Dalga D-1 (F-5) — ÖNCEKİ tur `national_id`in DATA_EXPORT_METIN.sutunlar
// sözlüğünde BİLİNÇLİ OLARAK YOK olduğunu doğruluyordu (tcknKolonu başlığı
// `hassas.tckn`den — "TCKN (veli, şoför)", bir onay/hassas-kutu metni —
// okunuyordu). Bu tur TERSİNE ÇEVİRİR: anahtar ARTIK VAR ve sade "TCKN"
// (Excel sütun başlığı için doğru kayıt) — veri minimizasyonu (select
// dizelerinde `national_id` YİNE seçilmez) ayrı bir bekçiyle (yukarıdaki
// "Veri minimizasyonu" describe'u) HÂLÂ doğrulanıyor, bu SADECE Excel BAŞLIK
// sözlüğünü genişletiyor.
describe('tcknKolonu — national_id sütunu, DATA_EXPORT_METIN.sutunlar’da VAR ("TCKN")', () => {
  it('baslik sutunBaslik(\'national_id\') ("TCKN"), deger national_id alanını okur', () => {
    const kolon = tcknKolonu();
    expect(kolon.baslik).toBe(sutunBaslik('national_id'));
    expect(kolon.baslik).toBe('TCKN');
    expect(kolon.tip).toBe('metin');
    expect(kolon.deger({ national_id: '12345678901' })).toBe('12345678901');
    expect(kolon.deger({ national_id: null })).toBeNull();
  });

  it('DATA_EXPORT_METIN.sutunlar sözlüğünde `national_id` anahtarı VAR ve "TCKN" değerini taşır (yalnız Excel BAŞLIĞI — select dizelerinde SEÇİLMEZ)', () => {
    expect('national_id' in DATA_EXPORT_METIN.sutunlar).toBe(true);
    expect(DATA_EXPORT_METIN.sutunlar.national_id).toBe('TCKN');
  });
});

// ════════════════════════════════════════════════════════════════════
// GERÇEK ŞEMA BEKÇİSİ — DÜZELTME TURU 1 (Opus bulgusu, orta ciddiyet):
// önceki turda HİÇBİR test `select` dizelerini gerçek şemaya (sütun adı +
// gömme FK'si + kolon-grant'ı) karşı ölçmüyordu — 6 sayfanın 4'ü (Servis ×2,
// Sınıflar, Yoklama, Mali, İletişim) bu yüzden kırık kaldı, 21+16 test
// yeşilken bile. Bu bölüm `supabase/migrations/*.sql`i TEST-ZAMANINDA okuyup
// ayrıştırır (statik — canlı DB'ye BAĞLANMAZ) ve üç şeyi doğrular: (a) her
// `select` sütunu ilgili tablonun GERÇEK (`create table` + `alter table …
// add/drop column` zinciriyle güncel) sütun kümesinde var mı, (b) her gömme
// (`tablo(...)` ya da `tablo!kisit(...)`) için tablo çifti arasında BİRDEN
// ÇOK FK varsa `!kisit` yazılmış mı, (c) kolon-grant'lı tablolarda
// (guardians/payments/drivers) select yalnız `grant
// select (...)` listesinden mi seçiyor. Ayrıştırıcı migrations'ı
// DEĞİŞTİRMEZ, yalnız OKUR.
//
// `import.meta.glob(..., { query: '?raw', import: 'default', eager: true })`
// KULLANILDI — `node:fs`/`node:path` DEĞİL: `@types/node` ana programın `types` listesinde değil
// (`types: ["vite/client"]`; yalnız `tsconfig.node.json` programında — G117),
// `tests/node-globals.d.ts` (Y7-7'ye dek tarayıcı e2e ağacındaydı) `node:fs`/`node:path`e yalnız
// `existsSync`/`readFileSync` + `dirname`/`resolve` bildirir
// — `readdirSync`/`path.join` YOK, `tsc` bunlarla KIRMIZI verirdi. `import.
// meta.glob` `design-guard.test.ts`/`appshell-lazy-guard.test.ts`teki KURULU kalıptır (`vite/client` tipleri
// zaten dahil) — hem dosya listesini HEM içeriği tek çağrıda, node:fs
// olmadan verir.
// ════════════════════════════════════════════════════════════════════

const MIGRATION_KAYNAKLARI = import.meta.glob('../../../../supabase/migrations/*.sql', {
  query: '?raw',
  import: 'default',
  eager: true,
}) as Record<string, string>;

/** Migration dosyalarını dosya-adına göre SIRALI (kronolojik — dosya adları tarih önekli) döner. */
function migrationDosyalariSirali(): { ad: string; icerik: string }[] {
  return Object.entries(MIGRATION_KAYNAKLARI)
    .map(([yol, icerik]) => ({ ad: yol.slice(yol.lastIndexOf('/') + 1), icerik }))
    .sort((a, b) => (a.ad < b.ad ? -1 : a.ad > b.ad ? 1 : 0));
}

function yorumlariCikar(sql: string): string {
  return sql.replace(/--[^\n]*/g, ' ').replace(/\/\*[\s\S]*?\*\//g, ' ');
}

/** İlk `(` konumundan başlayarak EŞLEŞEN kapanış `)` konumunu bulur (parantez-derinliği farkında). */
function eslesenParantez(metin: string, acilisIndeks: number): number {
  let derinlik = 0;
  for (let i = acilisIndeks; i < metin.length; i++) {
    if (metin[i] === '(') derinlik++;
    else if (metin[i] === ')') {
      derinlik--;
      if (derinlik === 0) return i;
    }
  }
  return -1;
}

/** Üst-seviye virgüllerden böler — parantez İÇİNDEKİ virgüller BÖLMEZ (SQL kolon listeleri/select dizeleri İÇİN AYNI ihtiyaç). */
function ustSeviyeBol(metin: string): string[] {
  const parcalar: string[] = [];
  let derinlik = 0;
  let mevcut = '';
  for (const c of metin) {
    if (c === '(') derinlik++;
    if (c === ')') derinlik--;
    if (c === ',' && derinlik === 0) {
      parcalar.push(mevcut);
      mevcut = '';
    } else {
      mevcut += c;
    }
  }
  if (mevcut.trim()) parcalar.push(mevcut);
  return parcalar;
}

const ATLANAN_ILK_TOKENLAR = new Set(['constraint', 'unique', 'primary', 'check', 'exclude', 'like']);

interface SemaBilgisi {
  kolonlar: Map<string, Set<string>>;
  fkSayisi: Map<string, number>;
  grantlar: Map<string, Set<string>>;
}

/** `supabase/migrations/*.sql`i sırayla okuyup GÜNCEL sütun kümesini + FK sayısını + kolon-grant listesini çıkarır. */
function semaTara(): SemaBilgisi {
  const kolonlar = new Map<string, Set<string>>();
  const fkIsimleri = new Map<string, Map<string, string>>(); // tablo -> (kisitAdi -> hedefTablo)
  const grantlar = new Map<string, Set<string>>();

  const kolonEkle = (tablo: string, kolon: string) => {
    if (!kolonlar.has(tablo)) kolonlar.set(tablo, new Set());
    kolonlar.get(tablo)!.add(kolon);
  };
  const kolonSil = (tablo: string, kolon: string) => kolonlar.get(tablo)?.delete(kolon);
  const fkEkle = (tablo: string, kisitAdi: string, hedef: string) => {
    if (!fkIsimleri.has(tablo)) fkIsimleri.set(tablo, new Map());
    fkIsimleri.get(tablo)!.set(kisitAdi, hedef);
  };
  const fkSil = (tablo: string, kisitAdi: string) => fkIsimleri.get(tablo)?.delete(kisitAdi);
  const grantEkle = (tablo: string, kolonList: string[]) => {
    if (!grantlar.has(tablo)) grantlar.set(tablo, new Set());
    for (const k of kolonList) grantlar.get(tablo)!.add(k);
  };

  for (const { icerik } of migrationDosyalariSirali()) {
    const sql = yorumlariCikar(icerik);

    const createRe = /create\s+table\s+(?:if\s+not\s+exists\s+)?(?:public\.)?(\w+)\s*\(/gi;
    let m: RegExpExecArray | null;
    while ((m = createRe.exec(sql))) {
      const tablo = m[1].toLowerCase();
      const acilisIndeks = m.index + m[0].length - 1;
      const kapanisIndeks = eslesenParantez(sql, acilisIndeks);
      if (kapanisIndeks === -1) continue;
      const ic = sql.slice(acilisIndeks + 1, kapanisIndeks);
      for (const clauseRaw of ustSeviyeBol(ic)) {
        const clause = clauseRaw.trim();
        if (!clause) continue;
        const ilkTok = clause.split(/\s+/)[0].toLowerCase();
        if (ilkTok === 'constraint') {
          const isimM = /^constraint\s+(\w+)/i.exec(clause);
          const fkM = /foreign\s+key\s*\(([^)]*)\)\s*references\s+(?:public\.)?(\w+)/i.exec(clause);
          if (isimM && fkM) fkEkle(tablo, isimM[1].toLowerCase(), fkM[2].toLowerCase());
          continue;
        }
        if (ilkTok === 'foreign') {
          const fkM = /foreign\s+key\s*\(([^)]*)\)\s*references\s+(?:public\.)?(\w+)/i.exec(clause);
          if (fkM) {
            const ilkKolon = fkM[1].split(',')[0].trim().toLowerCase();
            fkEkle(tablo, `${tablo}_${ilkKolon}_fkey`, fkM[2].toLowerCase());
          }
          continue;
        }
        if (ATLANAN_ILK_TOKENLAR.has(ilkTok)) continue;
        if (!/^[a-z_][a-z0-9_]*$/.test(ilkTok)) continue;
        kolonEkle(tablo, ilkTok);
        const inlineFkM = /\breferences\s+(?:public\.)?(\w+)\s*\(/i.exec(clause);
        if (inlineFkM) fkEkle(tablo, `${tablo}_${ilkTok}_fkey`, inlineFkM[1].toLowerCase());
      }
    }

    const alterRe = /alter\s+table\s+(?:only\s+)?(?:public\.)?(\w+)\b([^;]*);/gi;
    let a: RegExpExecArray | null;
    while ((a = alterRe.exec(sql))) {
      const tablo = a[1].toLowerCase();
      const govde = a[2];
      const addRe = /add\s+column\s+(?:if\s+not\s+exists\s+)?(\w+)/gi;
      let am: RegExpExecArray | null;
      while ((am = addRe.exec(govde))) kolonEkle(tablo, am[1].toLowerCase());
      const dropRe = /drop\s+column\s+(?:if\s+exists\s+)?(\w+)/gi;
      let dm: RegExpExecArray | null;
      while ((dm = dropRe.exec(govde))) kolonSil(tablo, dm[1].toLowerCase());
      const renRe = /rename\s+column\s+(\w+)\s+to\s+(\w+)/gi;
      let rm: RegExpExecArray | null;
      while ((rm = renRe.exec(govde))) {
        kolonSil(tablo, rm[1].toLowerCase());
        kolonEkle(tablo, rm[2].toLowerCase());
      }
      const fkAddRe = /add\s+constraint\s+(\w+)\s+foreign\s+key\s*\([^)]*\)\s*references\s+(?:public\.)?(\w+)/gi;
      let fam: RegExpExecArray | null;
      while ((fam = fkAddRe.exec(govde))) fkEkle(tablo, fam[1].toLowerCase(), fam[2].toLowerCase());
      // "drop constraint <ad>" — AYNI ada YENİDEN "add constraint" ile TANIMLANAN
      // (drop+recreate) bir FK'yi YİNELİ SAYMAMAK için ÖNCE silinir (ör.
      // invoices_child_id_fkey, 20260821100000_g26_haklar_kisitlama.sql — bu bir
      // İKİNCİ ilişki DEĞİL, AYNI ilişkinin yeniden tanımı).
      const fkDropRe = /drop\s+constraint\s+(?:if\s+exists\s+)?(\w+)/gi;
      let fdm: RegExpExecArray | null;
      while ((fdm = fkDropRe.exec(govde))) fkSil(tablo, fdm[1].toLowerCase());
    }

    const grantRe = /grant\s+select\s*\(([^)]*)\)\s*on\s+(?:table\s+)?(?:public\.)?(\w+)\s+to\s+([^;]*);/gi;
    let g: RegExpExecArray | null;
    while ((g = grantRe.exec(sql))) {
      const kolonList = g[1]
        .split(',')
        .map((c) => c.trim().toLowerCase())
        .filter(Boolean);
      const tablo = g[2].toLowerCase();
      const roller = g[3].toLowerCase();
      if (roller.includes('authenticated')) grantEkle(tablo, kolonList);
    }
  }

  // BİLİNEN TARİHSEL İSTİSNA: G20 Faz 2 (20260812100000_g20_lokasyon_
  // kolonlar.sql) `location_id`yi 19 tabloya bir `execute format('alter table
  // %I add column location_id uuid', r.tablo)` DÖNGÜSÜYLE ekler — tablo adı
  // ÇALIŞMA-ZAMANI DEĞİŞKENİ olduğundan statik regex'le YAKALANAMAZ. Bu
  // istisna YALNIZ bu tek dinamik-SQL deseni içindir.
  const G20_DINAMIK_LOCATION_ID_TABLOLARI = [
    'classes', 'children', 'staff_members', 'service_routes', 'fee_plans', 'events',
    'announcements', 'applications', 'lotteries', 'expenses', 'attendance',
    'daily_reports', 'invoices', 'payments', 'medication_logs',
    'development_reports', 'absence_notices', 'communication_logs', 'media_items',
  ];
  for (const t of G20_DINAMIK_LOCATION_ID_TABLOLARI) kolonEkle(t, 'location_id');

  const fkSayisi = new Map<string, number>();
  for (const [tablo, m2] of fkIsimleri) {
    for (const hedef of m2.values()) {
      const anahtar = `${tablo}->${hedef}`;
      fkSayisi.set(anahtar, (fkSayisi.get(anahtar) ?? 0) + 1);
    }
  }

  return { kolonlar, fkSayisi, grantlar };
}

const SEMA = semaTara();

interface AyristirilmisSelect {
  duzKolonlar: string[];
  gommeler: { tablo: string; kisit?: string; icKolonlar: string[] }[];
}

/** Bir `SayfaTanimi.select` dizesini düz kolonlara + gömmelere ayrıştırır. */
function selectAyristir(select: string): AyristirilmisSelect {
  const duzKolonlar: string[] = [];
  const gommeler: AyristirilmisSelect['gommeler'] = [];
  for (const tokenRaw of ustSeviyeBol(select)) {
    const token = tokenRaw.trim();
    if (!token) continue;
    const parenIndeks = token.indexOf('(');
    if (parenIndeks === -1) {
      duzKolonlar.push(token);
      continue;
    }
    const bas = token.slice(0, parenIndeks);
    const ic = token.slice(parenIndeks + 1, token.lastIndexOf(')'));
    const [tablo, kisit] = bas.split('!');
    const icKolonlar = ustSeviyeBol(ic)
      .map((s) => s.trim())
      .filter(Boolean)
      // gömme içindeki alt-gömmeler (bu dosyada yok, savunmacı) düz kolon
      // listesine karışmasın — yalnız parantezsiz adları al.
      .filter((s) => !s.includes('('));
    gommeler.push({ tablo, kisit, icKolonlar });
  }
  return { duzKolonlar, gommeler };
}

const SEMA_DENETIMLI_SAYFALAR = [...PAKETLER.flatMap((p) => p.sayfalar), ...SAGLIK_SAYFALARI].filter(
  (s) => s.tablo !== '',
);

describe('GERÇEK ŞEMA BEKÇİSİ (a) — sütun varlığı, migrations-kaynaklı', () => {
  it('ayrıştırıcı GERÇEKTEN çalışıyor (kör-tarama sigortası — en az 25 tablo bulundu)', () => {
    expect(SEMA.kolonlar.size).toBeGreaterThanOrEqual(25);
  });

  it('ayrıştırıcı G34/G59 sökümlerini DOĞRU yakalıyor (regresyon — bu turun kök nedeni)', () => {
    expect(SEMA.kolonlar.get('service_routes')?.has('driver_staff_id')).toBe(false);
    expect(SEMA.kolonlar.get('service_routes')?.has('driver_id')).toBe(true);
    expect(SEMA.kolonlar.get('child_documents')?.has('is_submitted')).toBe(false);
    expect(SEMA.kolonlar.get('child_documents')?.has('durum')).toBe(true);
  });

  for (const sayfaTanimi of SEMA_DENETIMLI_SAYFALAR) {
    it(`${sayfaTanimi.id} — tüm düz sütunlar + gömme sütunları GERÇEK şemada var`, () => {
      const gercekSutunlar = SEMA.kolonlar.get(sayfaTanimi.tablo);
      expect(gercekSutunlar, `tablo bulunamadı: ${sayfaTanimi.tablo}`).toBeDefined();
      const { duzKolonlar, gommeler } = selectAyristir(sayfaTanimi.select);

      const eksikler: string[] = [];
      for (const kolon of duzKolonlar) {
        if (!gercekSutunlar!.has(kolon)) eksikler.push(`${sayfaTanimi.tablo}.${kolon}`);
      }
      for (const gomme of gommeler) {
        const hedefSutunlar = SEMA.kolonlar.get(gomme.tablo);
        if (!hedefSutunlar) {
          eksikler.push(`gömme tablosu bulunamadı: ${gomme.tablo}`);
          continue;
        }
        for (const icKolon of gomme.icKolonlar) {
          if (!hedefSutunlar.has(icKolon)) eksikler.push(`${gomme.tablo}.${icKolon} (gömme, ${sayfaTanimi.id})`);
        }
      }
      expect(eksikler).toEqual([]);
    });
  }
});

describe('GERÇEK ŞEMA BEKÇİSİ (b) — çoklu-FK gömme ayrıştırması (!kisit_adi)', () => {
  for (const sayfaTanimi of SEMA_DENETIMLI_SAYFALAR) {
    const { gommeler } = selectAyristir(sayfaTanimi.select);
    for (const gomme of gommeler) {
      const fkSayisi = SEMA.fkSayisi.get(`${sayfaTanimi.tablo}->${gomme.tablo}`) ?? 0;
      if (fkSayisi < 2) continue;
      it(`${sayfaTanimi.id} → ${gomme.tablo} — BİRDEN ÇOK FK (${fkSayisi}) var, select '!kisit_adi' TAŞIR`, () => {
        expect(gomme.kisit, `${sayfaTanimi.tablo}→${gomme.tablo} PGRST201 riski taşıyor — '!kisit_adi' eksik`).toBeTruthy();
      });
    }
  }
});

describe('GERÇEK ŞEMA BEKÇİSİ (c) — kolon-grant sınırı (guardians/payments/drivers)', () => {
  const KOLON_GRANTLI_TABLOLAR = ['guardians', 'payments', 'drivers'];

  it('bekçinin kendisi grant listesini GERÇEKTEN okudu (kör-tarama sigortası)', () => {
    for (const tablo of KOLON_GRANTLI_TABLOLAR) {
      expect(SEMA.grantlar.get(tablo)?.size ?? 0, `grant bulunamadı: ${tablo}`).toBeGreaterThan(0);
    }
    // Regresyon — bu turun kök nedeni: payments'ta received_by/note KAPALI.
    expect(SEMA.grantlar.get('payments')?.has('received_by')).toBe(false);
    expect(SEMA.grantlar.get('payments')?.has('note')).toBe(false);
    expect(SEMA.grantlar.get('payments')?.has('location_id')).toBe(true);
  });

  for (const sayfaTanimi of SEMA_DENETIMLI_SAYFALAR) {
    if (!KOLON_GRANTLI_TABLOLAR.includes(sayfaTanimi.tablo)) continue;
    it(`${sayfaTanimi.id} — select yalnız GRANT EDİLMİŞ sütunlardan okur`, () => {
      const izinliSutunlar = SEMA.grantlar.get(sayfaTanimi.tablo)!;
      const { duzKolonlar } = selectAyristir(sayfaTanimi.select);
      const izinsizler = duzKolonlar.filter((k) => !izinliSutunlar.has(k));
      expect(izinsizler).toEqual([]);
    });
  }
});

// ════════════════════════════════════════════════════════════════════
// GERÇEK ŞEMA BEKÇİSİ (d) — DÜZELTME TURU 2 (Opus bulgusu, orta ciddiyet):
// (a)/(b)/(c) yalnız `select` dizesini (+ gömme FK'lerini + kolon-grant'ı)
// ölçüyordu — `SayfaTanimi.sira` sütununu ve `api.ts:okuTablo`'nun ikinci
// `.order('id')` anahtarını hiç ölçmüyordu. NOT: bu bölüm YAZILIRKEN
// `api.ts:okuTablo` KOŞULSUZ enjekte ediyordu (`sira !== 'id'` ise HER ZAMAN
// `.order('id')`) — bu, `retention_policies`te (bileşik birincil anahtar,
// `id` sütunu YOK) çalışma zamanı 42703 hatası üretirdi. Bu görev
// kartının ORTAK YAZILDIĞI turda A KENDİ dosyasında (api.ts) BAĞIMSIZ
// OLARAK AYNI kök nedeni bulup düzeltti: ikinci sıralama artık YALNIZ
// `select` dizesinde GERÇEKTEN üst-düzey bir `id` alanı VARSA eklenir
// (`idIkinciSiraOlarakEklenebilir = sira !== 'id' && selectUstDuzeyAlanlari
// (select).includes('id')`, api.ts'teki `okuTablo`). Bekçi bu GÜNCEL koşulu
// ölçer — eski koşulsuz varsayıma göre yazılmış bir test artık YANLIŞ bir
// "açık kusur" iddiası taşırdı, bu yüzden A'nın koşulu BAĞIMSIZ bir
// ayrıştırıcıyla (bu dosyanın kendi `selectAyristir`i) yeniden üretilip
// GERÇEK şemaya karşı doğrulanır.
// ════════════════════════════════════════════════════════════════════
describe('GERÇEK ŞEMA BEKÇİSİ (d) — sıralama anahtarları (SayfaTanimi.sira + okuTablo’nun KOŞULLU enjekte ettiği ikinci order(\'id\'))', () => {
  it('her sayfanın `sira` sütunu GERÇEK şemada var', () => {
    const eksikler: string[] = [];
    for (const sayfaTanimi of SEMA_DENETIMLI_SAYFALAR) {
      if (!sayfaTanimi.sira) continue; // 'saglik.roster' zaten SEMA_DENETIMLI_SAYFALAR'da yok (tablo==='')
      const gercekSutunlar = SEMA.kolonlar.get(sayfaTanimi.tablo);
      if (!gercekSutunlar?.has(sayfaTanimi.sira)) eksikler.push(`${sayfaTanimi.id}.${sayfaTanimi.sira}`);
    }
    expect(eksikler).toEqual([]);
  });

  // api.ts:okuTablo (GÜNCEL, A'nın bu turdaki düzeltmesi) — ikinci sıralama
  // anahtarı YALNIZ `sira !== 'id'` VE `select`te üst-düzey bir `id` alanı
  // VARSA eklenir. Koşul sağlanan HER sayfada `id`nin GERÇEK şemada
  // bulunması gerekir (aksi PostgREST 42703 üretir) — bu koşulu buradaki
  // `selectAyristir` (bu dosyanın kendi ayrıştırıcısı) ile BAĞIMSIZ olarak
  // yeniden üretip doğrular; API tarafı gelecekte tekrar koşulsuza dönerse
  // ya da yeni bir sayfa `id`siz bir tabloya `sira!=='id'` ile eklenirse
  // burada YAKALANIR.
  it('okuTablo’nun KOŞULLU enjekte ettiği ikinci order("id") anahtarı — koşul sağlanan HER sayfada `id` GERÇEK bir sütun', () => {
    const eksikler: string[] = [];
    for (const sayfaTanimi of SEMA_DENETIMLI_SAYFALAR) {
      const { duzKolonlar } = selectAyristir(sayfaTanimi.select);
      const idIkinciSiraOlarakEklenebilir = sayfaTanimi.sira !== 'id' && duzKolonlar.includes('id');
      if (!idIkinciSiraOlarakEklenebilir) continue;
      const gercekSutunlar = SEMA.kolonlar.get(sayfaTanimi.tablo);
      if (!gercekSutunlar?.has('id')) eksikler.push(`${sayfaTanimi.id} (${sayfaTanimi.tablo})`);
    }
    expect(eksikler).toEqual([]);
  });

  // REGRESYON — bu turun kök nedeni: A'nın koşulu `kvkk.retention_policies`i
  // (`select`te `id` YOK, tabloda da `id` sütunu YOK — bileşik birincil
  // anahtar, 20260820100000_g26_saklama_sema.sql:69) doğru şekilde ikinci
  // sıralamanın DIŞINDA bırakıyor mu, bağımsız kanıtla doğrular. `select`e
  // ileride yanlışlıkla bir `id` alanı eklenir de tablo GERÇEKTEN `id`
  // kazanmazsa, yukarıdaki genel test bunu YAKALAR.
  it('kvkk.retention_policies — select’te `id` YOK (ikinci sıralama bu sayfada ATLANIR, tabloda zaten `id` sütunu da YOK)', () => {
    const sayfaTanimi = PAKETLER.flatMap((p) => p.sayfalar).find((s) => s.id === 'kvkk.retention_policies')!;
    const { duzKolonlar } = selectAyristir(sayfaTanimi.select);
    expect(duzKolonlar).not.toContain('id');
    expect(sayfaTanimi.sira).not.toBe('id');
    expect(SEMA.kolonlar.get(sayfaTanimi.tablo)?.has('id')).toBe(false); // kanıt: bileşik anahtar, id YOK
  });
});

// ════════════════════════════════════════════════════════════════════
// GERÇEK ŞEMA BEKÇİSİ (e) — G69 Dalga D-1 (F-3): `silinmisSutunu`. Listeyi
// ELLE YAZMAK YERİNE (görev kartı adım 8(i)) `SEMA.kolonlar`dan (bu dosyanın
// KENDİ `semaTara()` ayrıştırıcısı, (a)/(b)/(c)/(d) bölümleriyle AYNI kaynak)
// `deleted_at` TAŞIYAN tabloların GÜNCEL listesi TÜRETİLİR — gelecekte
// migrations'a yeni bir `deleted_at`'lı tablo eklenip sayfası
// `silinmisSutunu` ALMAZSA (ya da tersi: deleted_at TAŞIMAYAN bir tabloya
// yanlışlıkla `silinmisSutunu` eklenirse, PostgREST 42703 riski) bu test
// KIRILIR.
// ════════════════════════════════════════════════════════════════════
describe('GERÇEK ŞEMA BEKÇİSİ (e) — silinmisSutunu, deleted_at taşıyan tablolar (şemadan türetilir)', () => {
  const DELETED_AT_TASIYAN_TABLOLAR = [...SEMA.kolonlar.entries()]
    .filter(([, kolonlar]) => kolonlar.has('deleted_at'))
    .map(([tablo]) => tablo);

  it('kör-tarama sigortası: GERÇEKTEN bilinen deleted_at\'lı tablolar bulundu', () => {
    expect(DELETED_AT_TASIYAN_TABLOLAR).toEqual(
      expect.arrayContaining([
        'children',
        'guardians',
        'classes',
        'invoices',
        'payment_receipts',
        'incomes',
        'expenses',
        'applications',
        'announcements',
      ]),
    );
  });

  for (const sayfaTanimi of SEMA_DENETIMLI_SAYFALAR) {
    const tabloDeletedAtTasiyor = DELETED_AT_TASIYAN_TABLOLAR.includes(sayfaTanimi.tablo);
    it(`${sayfaTanimi.id} (${sayfaTanimi.tablo}, deleted_at taşıyor=${tabloDeletedAtTasiyor}) — silinmisSutunu ${
      tabloDeletedAtTasiyor ? 'ZORUNLU (\'deleted_at\')' : 'TANIMSIZ olmalı'
    }`, () => {
      if (tabloDeletedAtTasiyor) {
        expect(sayfaTanimi.silinmisSutunu).toBe('deleted_at');
      } else {
        expect(sayfaTanimi.silinmisSutunu).toBeUndefined();
      }
    });
  }

  it('silinmisSutunu taşıyan sayfaların select dizesinde deleted_at ARTIK YOK (filtre sonrası değer daima null olurdu)', () => {
    const ihlaller: string[] = [];
    for (const sayfaTanimi of SEMA_DENETIMLI_SAYFALAR) {
      if (sayfaTanimi.silinmisSutunu !== 'deleted_at') continue;
      const { duzKolonlar } = selectAyristir(sayfaTanimi.select);
      if (duzKolonlar.includes('deleted_at')) ihlaller.push(sayfaTanimi.id);
    }
    expect(ihlaller).toEqual([]);
  });
});

// Y4-1 — çocuk veri paketi sayfaları.
describe('COCUK_SAYFALARI — çocuk veri paketinin 14 veri sayfası (Kapak hariç)', () => {
  const S = DATA_EXPORT_METIN.cocukPaketi.sayfalar;

  // Y4-2: 13 → 14 — "Görüşme Notları" KVKK Talepleri'nden hemen sonra (lider kararı F6).
  it('sayfa adları ve sırası kartla birebir', () => {
    expect(COCUK_SAYFALARI.map((s) => s.ad)).toEqual([
      'Öğrenci',
      'Veliler ve Acil Kişiler',
      'Yoklama',
      'Günlük Raporlar',
      'Faturalar',
      'Rızalar',
      'KVKK Talepleri',
      'Görüşme Notları',
      'Sağlık',
      'İlaç Kayıtları',
      'Mazeret Kayıtları',
      'Evraklar',
      'Servis',
      'Medya',
    ]);
    expect(COCUK_SAYFA_SIRASI.map((k) => S[k])).toEqual(COCUK_SAYFALARI.map((s) => s.ad));
  });

  it('her kolon başlığı sözlükte çözülür (ham anahtar kalmaz)', () => {
    const HAM = /^[a-z][a-z0-9_]*(\.[a-z][a-z0-9_]*)?$/;
    const cozulmemis = COCUK_SAYFALARI.flatMap((s) =>
      s.kolonlar.filter((k) => HAM.test(k.baslik)).map((k) => `${s.id}:${k.baslik}`),
    );
    expect(cozulmemis).toEqual([]);
  });

  it('Medya sayfası yalnız başlık / açıklama / tür / tarih seçer — storage_path ve imzalı adres yok', () => {
    const medya = COCUK_SAYFA.medya;
    expect(medya.select).toBe('title,description,content_type,created_at');
    expect(medya.select).not.toMatch(/storage_path|url/);
    expect(medya.kolonlar.map((k) => k.baslik)).toEqual([
      sutunBaslik('title'),
      sutunBaslik('description'),
      sutunBaslik('content_type'),
      sutunBaslik('created_at'),
    ]);
  });

  it('dosya / fotoğraf yolu taşıyan hiçbir sütun seçilmez', () => {
    for (const s of COCUK_SAYFALARI) {
      expect(s.select, s.id).not.toMatch(/storage_path|file_path|document_path|photo_url|photo_urls/);
    }
  });

  it('Günlük Raporlar: ruh hali ve öğün seviyesi Türkçe etikete döner', () => {
    const degerler = kolonDegerleri(COCUK_SAYFA.gunlukRaporlar, { mood: 'happy', 'meals.lunch': 'some' });
    expect(degerler).toContain('Mutlu');
    expect(degerler).toContain('Biraz yedi');
  });

  it('Veliler ve Acil Kişiler: kişi türü etiketlenir; veli yakınlığı enum, diğer kişininki serbest metin', () => {
    const veli = kolonDegerleri(COCUK_SAYFA.veliler, { kisi_turu: 'veli', yakinlik: 'anne' });
    expect(veli).toContain(DATA_EXPORT_METIN.cocukPaketi.kisiTurleri.veli);
    expect(veli).toContain(CHILDREN_METIN.yakinlik.anne);
    const diger = kolonDegerleri(COCUK_SAYFA.veliler, { kisi_turu: 'diger_kisi', yakinlik: 'Komşu' });
    expect(diger).toContain(DATA_EXPORT_METIN.cocukPaketi.kisiTurleri.diger_kisi);
    expect(diger).toContain('Komşu');
  });

  // Y5-6: çocuk kopyası hesap numarası kolonunu (`created_by`) taşımaz; öbür kolonlar okul sayfasıyla aynı.
  it('Görüşme Notları: okul paketi sayfasıyla aynı tablo, created_by dışında aynı kolonlar, kalıcı silme (silinmisSutunu yok)', () => {
    const okul = sayfaBul('ogrenciler.guardian_meeting_notes');
    const cocuk = COCUK_SAYFA.gorusmeNotlari;
    expect(cocuk.id).toBe('cocuk.gorusmeNotlari');
    expect(cocuk.tablo).toBe('guardian_meeting_notes');
    expect(cocuk.select).toBe(okul.select.replace(',created_by,', ','));
    expect(cocuk.kolonlar).toEqual(okul.kolonlar.filter((k) => k.baslik !== sutunBaslik('created_by')));
    expect(cocuk.silinmisSutunu).toBeUndefined();
  });
});

// Y5-6 — çocuk paketinin altı kopya sayfası hesap numarası kolonu taşımaz; okul paketinin aynı
// sayfaları değişmez. Okul paketinde ilacı veren ve tahsil eden adları vardır.
describe('Y5-6 — hesap numarası kolonları ve hazırlayan adları', () => {
  const CIKARILAN: ReadonlyArray<{ cocuk: keyof typeof COCUK_SAYFA; okulId: string; anahtarlar: string[] }> = [
    { cocuk: 'rizalar', okulId: 'ogrenciler.consents', anahtarlar: ['granted_by'] },
    { cocuk: 'kvkkTalepleri', okulId: 'kvkk.kvkk_requests', anahtarlar: ['resolved_by'] },
    { cocuk: 'gorusmeNotlari', okulId: 'ogrenciler.guardian_meeting_notes', anahtarlar: ['created_by'] },
    { cocuk: 'ilacKayitlari', okulId: 'saglik.medication_logs', anahtarlar: ['given_by'] },
    { cocuk: 'mazeretler', okulId: 'yoklama.absence_notices', anahtarlar: ['requested_by', 'resolved_by'] },
    { cocuk: 'evraklar', okulId: 'ogrenciler.child_documents', anahtarlar: ['onaylayan', 'updated_by'] },
  ];

  function selectParcalari(select: string): string[] {
    return select.split(',');
  }

  it('sekiz anahtar altı sayfaya dağılır', () => {
    expect(CIKARILAN.flatMap((c) => c.anahtarlar)).toHaveLength(8);
  });

  it.each(CIKARILAN)('çocuk paketi $cocuk — kolon ve seçim metninde hesap numarası kolonu YOK', ({ cocuk, anahtarlar }) => {
    const sayfaTanimi = COCUK_SAYFA[cocuk];
    const basliklar = sayfaTanimi.kolonlar.map((k) => k.baslik);
    for (const anahtar of anahtarlar) {
      expect(basliklar, `${cocuk}:${anahtar}`).not.toContain(sutunBaslik(anahtar));
      expect(selectParcalari(sayfaTanimi.select), `${cocuk}:${anahtar}`).not.toContain(anahtar);
    }
  });

  it.each(CIKARILAN)('okul paketi $okulId — aynı kolonlar DURUYOR', ({ okulId, anahtarlar }) => {
    const sayfaTanimi = sayfaBul(okulId);
    const basliklar = sayfaTanimi.kolonlar.map((k) => k.baslik);
    for (const anahtar of anahtarlar) {
      expect(basliklar, `${okulId}:${anahtar}`).toContain(sutunBaslik(anahtar));
      expect(selectParcalari(sayfaTanimi.select), `${okulId}:${anahtar}`).toContain(anahtar);
    }
  });

  it('çocuk paketinin ilaç sayfası given_by_name taşır (kolon + seçim)', () => {
    const sayfaTanimi = COCUK_SAYFA.ilacKayitlari;
    expect(selectParcalari(sayfaTanimi.select)).toContain('given_by_name');
    expect(sayfaTanimi.kolonlar.map((k) => k.baslik)).toContain('İlacı Veren');
    expect(kolonDegerleri(sayfaTanimi, { given_by_name: 'Ayşe Öğretmen' })).toContain('Ayşe Öğretmen');
  });

  it('okul paketi saglik.medication_logs — given_by_name kolonu "İlacı Veren", given_by’dan hemen sonra', () => {
    const sayfaTanimi = sayfaBul('saglik.medication_logs');
    const basliklar = sayfaTanimi.kolonlar.map((k) => k.baslik);
    expect(sutunBaslik('given_by_name')).toBe('İlacı Veren');
    expect(basliklar.indexOf('İlacı Veren')).toBe(basliklar.indexOf(sutunBaslik('given_by')) + 1);
    expect(selectParcalari(sayfaTanimi.select)).toContain('given_by_name');
    expect(kolonDegerleri(sayfaTanimi, { given_by_name: 'Ayşe Öğretmen' })).toContain('Ayşe Öğretmen');
  });

  it('okul paketi mali.payments — received_by_name kolonu "Tahsil Eden", method’dan hemen sonra', () => {
    const sayfaTanimi = sayfaBul('mali.payments');
    const basliklar = sayfaTanimi.kolonlar.map((k) => k.baslik);
    expect(sutunBaslik('received_by_name')).toBe('Tahsil Eden');
    expect(basliklar.indexOf('Tahsil Eden')).toBe(basliklar.indexOf(sutunBaslik('method')) + 1);
    expect(selectParcalari(sayfaTanimi.select)).toContain('received_by_name');
    expect(selectParcalari(sayfaTanimi.select)).not.toContain('received_by');
    expect(kolonDegerleri(sayfaTanimi, { received_by_name: 'Ayşe Yılmaz' })).toContain('Ayşe Yılmaz');
  });
});

// Y4-2 — Görüşme Notları kanal değeri (lider kararı F2) etikete döner.
describe('ogrenciler.guardian_meeting_notes — kanal etiketi', () => {
  it.each([
    ['telefon', 'Telefon'],
    ['yuz_yuze', 'Yüz yüze'],
    ['whatsapp', 'WhatsApp'],
    ['diger', 'Diğer'],
  ])('%s → %s (HAM değer dönmez)', (deger, etiket) => {
    const degerler = kolonDegerleri(sayfaBul('ogrenciler.guardian_meeting_notes'), { channel: deger });
    expect(degerler).toContain(etiket);
    expect(degerler).not.toContain(deger);
  });

  it('kolon başlıkları sözlükte çözülür: Görüşme Tarihi, Kanal, Özet, Takip Günü, Takip Tamamlanma Zamanı', () => {
    const basliklar = sayfaBul('ogrenciler.guardian_meeting_notes').kolonlar.map((k) => k.baslik);
    for (const b of ['Görüşme Tarihi', 'Öğrenci Adı', 'Öğrenci Soyadı', 'Kanal', 'Özet', 'Takip Günü', 'Takip Tamamlanma Zamanı']) {
      expect(basliklar).toContain(b);
    }
  });
});
