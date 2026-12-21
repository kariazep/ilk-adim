import { describe, expect, it } from 'vitest';
import { buildTebligatMetni } from '../src/features/documents/messages';
import type { DocumentBelgeHucresi } from '../src/features/documents/api';

// Görev 2 (B3, hukuki) — buildTebligatMetni sahte MEB kurum kimliği taşımamalı,
// imza org adına ait olmalı. Bkz. .superpowers/sdd/19-cikti-duzeltmeleri/task-2-brief.md
//
// G45 E13 (Görev 10) — imza `grup` (sabah/öğle) parametresini KAYBETTİ:
// get_document_compliance dönüşü shift TAŞIMAZ (features/documents/api.ts
// başlık yorumu) — eski "grup" assert'i bu yüzden KALDIRILDI, geri kalan
// iddialar (MEB kimliği yok/imza/Sayı biçimi/eksik liste) AYNEN korunur.
function belgeFixture(overrides: Partial<DocumentBelgeHucresi> = {}): DocumentBelgeHucresi {
  return {
    docType: 'asi-karti',
    etiket: 'Aşı Kartı',
    kisaEtiket: 'Aşı Kartı',
    aciklama: null,
    zorunluluk: 'zorunlu',
    yenileme: 'yillik',
    dosyaIzinli: true,
    sira: 10,
    gerekli: true,
    durum: 'bekleniyor',
    eksik: true,
    geciken: false,
    yenilenmeli: false,
    sonTarih: '2026-01-01',
    teslimTarihi: null,
    notMetni: null,
    dosyaVar: false,
    ...overrides,
  };
}

const eksikler: DocumentBelgeHucresi[] = [
  belgeFixture({ docType: 'asi-karti', etiket: 'Aşı Kartı' }),
  belgeFixture({ docType: 'kvkk-onayi', etiket: 'KVKK' }),
];

const childId = 'a1b2c3d4-e5f6-7890-abcd-ef1234567890';

describe('buildTebligatMetni', () => {
  const metin = buildTebligatMetni('Yeşil Vadi Anaokulu', 'Ayşe Yılmaz', 'Ahmet Yılmaz', eksikler, childId);

  it('sahte MEB evrak kimliğini içermez', () => {
    expect(metin).not.toContain('M.E.B.EY');
  });

  it('org adı + Okul Müdürlüğü imzasıyla biter (Bakanlık imza satırı yok)', () => {
    expect(metin.endsWith('Yeşil Vadi Anaokulu\nOkul Müdürlüğü')).toBe(true);
  });

  it('"Millî Eğitim Bakanlığı" ifadesi tam bir kez geçer (yönetmelik atfı)', () => {
    const adet = metin.split('Millî Eğitim Bakanlığı').length - 1;
    expect(adet).toBe(1);
  });

  it('Sayı satırı childId son-6 hanesinden EVR- kalıbı üretir', () => {
    const yil = new Date().getFullYear();
    expect(metin).toContain(`EVR-567890-${yil}`);
  });

  it('öğrenci adı, veli adı ve eksik belge etiketleri metinde geçer', () => {
    expect(metin).toContain('Ahmet Yılmaz');
    expect(metin).toContain('Ayşe Yılmaz');
    expect(metin).toContain('Aşı Kartı');
    expect(metin).toContain('KVKK');
  });

  it('belge açıklaması varsa parantez içinde eklenir; yoksa hiç eklenmez', () => {
    const aciklamaliMetin = buildTebligatMetni(
      'Yeşil Vadi Anaokulu',
      'Ayşe Yılmaz',
      'Ahmet Yılmaz',
      [belgeFixture({ etiket: 'Aşı Kartı', aciklama: 'Güncel aşı kartı fotokopisi' })],
      childId,
    );
    expect(aciklamaliMetin).toContain('Aşı Kartı (Güncel aşı kartı fotokopisi)');

    const aciklamasizMetin = buildTebligatMetni(
      'Yeşil Vadi Anaokulu',
      'Ayşe Yılmaz',
      'Ahmet Yılmaz',
      [belgeFixture({ etiket: 'Aşı Kartı', aciklama: null })],
      childId,
    );
    expect(aciklamasizMetin).toContain('Aşı Kartı');
    expect(aciklamasizMetin).not.toContain('Aşı Kartı (');
  });
});
