import { describe, it, expect } from 'vitest';
import { AUDIT_ACTIONS } from '@shared/audit-actions';
import { AUDIT_ISLEM_ETIKETLERI, kayitTuruEtiketi } from '../../src/features/privacy/audit-etiketleri';

// tests/features/audit-etiketleri.test.ts — G26 Bölüm 7 Görev 3 çalışma-anı
// bekçisi. `AUDIT_ISLEM_ETIKETLERI`nin (features/privacy/audit-etiketleri.ts)
// `AUDIT_ACTIONS` (packages/shared/src/audit-actions.ts) kataloğuyla İKİ
// YÖNLÜ senkron kaldığını denetler — derleme-anı bekçisi (Record<AuditAction,
// string> tip imzası) yalnız EKSİK anahtarı yakalar, fazlalık anahtarı
// YAKALAMAZ (TypeScript fazla anahtara izin verir); bu dosya HER İKİ yönü de
// sınar.
describe('AUDIT_ISLEM_ETIKETLERI — kapsam senkronu', () => {
  it('kataloğun HER anahtarı map te var', () => {
    const eksik = AUDIT_ACTIONS.filter((action) => !(action in AUDIT_ISLEM_ETIKETLERI));
    expect(eksik).toEqual([]);
  });

  it('map te katalogda OLMAYAN fazladan anahtar YOK (iki yönlü senkron)', () => {
    const fazladan = Object.keys(AUDIT_ISLEM_ETIKETLERI).filter(
      (key) => !(AUDIT_ACTIONS as readonly string[]).includes(key),
    );
    expect(fazladan).toEqual([]);
  });

  it('HER etiket bos olmayan bir string', () => {
    for (const action of AUDIT_ACTIONS) {
      expect(AUDIT_ISLEM_ETIKETLERI[action].trim().length).toBeGreaterThan(0);
    }
  });

  it('kor-tarama sigortasi: katalog en az 50 anahtar tasiyor', () => {
    expect(AUDIT_ACTIONS.length).toBeGreaterThan(50);
  });

  it('etiketler ham Ingilizce anahtar bicimine (a.b) SIZMADI', () => {
    for (const action of AUDIT_ACTIONS) {
      expect(AUDIT_ISLEM_ETIKETLERI[action]).not.toMatch(/^[a-z_]+\.[a-z_]+$/);
    }
  });
});

// G89-C — `document-pdf` Edge Function'ının ürettiği `document.generated`
// eylemi (20260924160000_g89_uretilen_belgeler.sql). Genel kapsam-senkronu
// testleri yukarıda zaten dolaylı olarak doğrular (kataloğun HER anahtarı
// map'te var + ham anahtar biçimine sızmadı); bu blok POZİTİF olarak somut
// etiket metnini de kilitler.
describe("G89-C — 'document.generated' etiketi", () => {
  it('etiketsiz DEĞİL, somut Türkçe metin taşıyor', () => {
    expect(AUDIT_ISLEM_ETIKETLERI['document.generated']).toBe('Belge PDF\'i üretildi');
  });
});

// G99 A-D1: save_income/delete_income denetim satırları entity_type 'income' yazar;
// bu tür G30'dan beri etiketsizdi ve ekranda 'Diğer' görünüyordu. save_finance_item
// entity_type 'finance_item' yazar. Davranış A-D1'den beri var: regresyon iddiası.
describe('G99 — kayıt türü etiketleri (income, finance_item)', () => {
  it("'income' kayıt türü 'Gelir' etiketini taşır", () => {
    expect(kayitTuruEtiketi('income')).toBe('Gelir');
  });

  it("'finance_item' kayıt türü 'Gelir-gider kalemi' etiketini taşır", () => {
    expect(kayitTuruEtiketi('finance_item')).toBe('Gelir-gider kalemi');
  });
});

// Y4-2 — Görüşme Notları: iki eylemin ve 'meeting_note' kayıt türünün somut etiketi.
describe('Y4-2 — görüşme notu etiketleri', () => {
  it("'meeting_note.saved' ve 'meeting_note.deleted' somut Türkçe etiket taşır", () => {
    expect(AUDIT_ISLEM_ETIKETLERI['meeting_note.saved']).toBe('Görüşme notu kaydedildi');
    expect(AUDIT_ISLEM_ETIKETLERI['meeting_note.deleted']).toBe('Görüşme notu silindi');
  });

  it("'meeting_note' kayıt türü 'Görüşme notu' etiketini taşır", () => {
    expect(kayitTuruEtiketi('meeting_note')).toBe('Görüşme notu');
  });
});

// Y8-3 (G18), Y8-4 (G12) — yedeğin dört eylemi ve 'backup' kayıt türü: sade Türkçe etiket.
describe('Y8-3 — yedek etiketleri', () => {
  it('GY-18 — geri yükleme eylemi somut Türkçe etiket taşır', () => {
    expect(AUDIT_ISLEM_ETIKETLERI['backup.restored']).toBe('Yedekten geri yüklendi');
  });

  it('YG-11 — üç yedek eylemi somut Türkçe etiket taşır', () => {
    expect(AUDIT_ISLEM_ETIKETLERI['backup.created']).toBe('Yedek alındı');
    expect(AUDIT_ISLEM_ETIKETLERI['backup.folder_changed']).toBe('Yedek klasörü değiştirildi');
    expect(AUDIT_ISLEM_ETIKETLERI['backup.recovery_key_renewed']).toBe('Kurtarma anahtarı yenilendi');
  });

  it("YG-11 — 'backup' kayıt türü 'Yedek' etiketini taşır", () => {
    expect(kayitTuruEtiketi('backup')).toBe('Yedek');
  });
});
