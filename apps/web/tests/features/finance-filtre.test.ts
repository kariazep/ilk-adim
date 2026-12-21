// apps/web/tests/features/finance-filtre.test.ts — G99 Koşu C (C5/C7-B).
// Gelir-Gider defterlerinin süzgeci (features/finance/filtre.ts) SAF bir modül:
// React ve veri tabanı istemcisi yok, bu yüzden `node` ortamında koşar (vite.config
// DOM_TS listesinde değil — DOM API'si KULLANILMAZ). Ölçülen sözleşme: grup ve
// kalem tam eşleşme, arama (açıklama + karşı taraf + belge no) Türkçe i/İ/ı/I
// varyantlarıyla, toplam kuruşa yuvarlanır, giriş dizisi DEĞİŞMEZ ve sıra korunur.
import { describe, it, expect } from 'vitest';
import {
  BOS_FILTRE,
  defterFiltrele,
  toplamTutar,
  type DefterFiltresi,
} from '../../src/features/finance/filtre';

interface SatirFikstur {
  id: string;
  category: string;
  kalem?: string;
  description: string;
  counterparty?: string;
  documentNo?: string;
  amount: number;
}

// Beş satır: iki fatura/kira, bir mutfak, bir sağlık (küçük harfli 'ilaçlama'),
// bir de kalemsiz/karşı tarafsız/belgesiz eski kayıt (opsiyonel alanlar undefined).
function satirlar(): SatirFikstur[] {
  return [
    {
      id: 'g1',
      category: 'mutfak-gida',
      kalem: 'gida-alimi',
      description: 'Haftalık gıda alışverişi',
      counterparty: 'Toptan Gıda Ltd.',
      documentNo: 'F-001',
      amount: 1200,
    },
    {
      id: 'g2',
      category: 'fatura-kira',
      kalem: 'elektrik',
      description: 'Elektrik faturası',
      counterparty: 'Enerjisa',
      documentNo: 'F-002',
      amount: 850.5,
    },
    {
      id: 'g3',
      category: 'fatura-kira',
      kalem: 'su',
      description: 'Su faturası',
      documentNo: 'F-003',
      amount: 300,
    },
    {
      id: 'g4',
      category: 'saglik-guvenlik',
      kalem: 'ilaclama',
      description: 'Aylık ilaçlama hizmeti',
      counterparty: 'Temiz Hijyen A.Ş.',
      documentNo: 'DEK-77',
      amount: 450,
    },
    { id: 'g5', category: 'diger', description: 'Kalemsiz eski kayıt', amount: 99.99 },
  ];
}

function filtre(yama: Partial<DefterFiltresi>): DefterFiltresi {
  return { ...BOS_FILTRE, ...yama };
}

function idler(rows: ReadonlyArray<{ id: string }>): string[] {
  return rows.map((row) => row.id);
}

describe('BOS_FILTRE', () => {
  it('üç alan da boş dize (boş = tümü)', () => {
    expect(BOS_FILTRE).toEqual({ grup: '', kalem: '', arama: '' });
  });

  it('tüm satırları aynı sırada döndürür', () => {
    const girdi = satirlar();
    const sonuc = defterFiltrele(girdi, BOS_FILTRE);
    expect(idler(sonuc)).toEqual(['g1', 'g2', 'g3', 'g4', 'g5']);
    expect(sonuc).toEqual(girdi);
  });

  it('boş girişte boş dizi döner', () => {
    expect(defterFiltrele([], BOS_FILTRE)).toEqual([]);
  });
});

describe('defterFiltrele — grup ve kalem', () => {
  it('grup süzgeci yalnız o gruptaki satırları bırakır', () => {
    expect(idler(defterFiltrele(satirlar(), filtre({ grup: 'fatura-kira' })))).toEqual(['g2', 'g3']);
  });

  it('kalem süzgeci yalnız o kalemdeki satırı bırakır; kalemsiz satır elenir', () => {
    expect(idler(defterFiltrele(satirlar(), filtre({ kalem: 'elektrik' })))).toEqual(['g2']);
  });

  it('grup ve kalem birlikte (VE) çalışır; uyuşmayan çift hiçbir satır bırakmaz', () => {
    expect(idler(defterFiltrele(satirlar(), filtre({ grup: 'fatura-kira', kalem: 'su' })))).toEqual(['g3']);
    expect(defterFiltrele(satirlar(), filtre({ grup: 'mutfak-gida', kalem: 'elektrik' }))).toEqual([]);
  });

  it('süzülen satırlar giriş sırasını korur ve aynı nesnelerdir', () => {
    const girdi = satirlar();
    const sonuc = defterFiltrele(girdi, filtre({ grup: 'fatura-kira' }));
    expect(sonuc[0]).toBe(girdi[1]);
    expect(sonuc[1]).toBe(girdi[2]);
  });
});

describe('defterFiltrele — arama', () => {
  it('açıklamada arar', () => {
    expect(idler(defterFiltrele(satirlar(), filtre({ arama: 'faturası' })))).toEqual(['g2', 'g3']);
  });

  it('karşı tarafta arar (büyük/küçük harf fark etmez)', () => {
    expect(idler(defterFiltrele(satirlar(), filtre({ arama: 'enerjisa' })))).toEqual(['g2']);
    expect(idler(defterFiltrele(satirlar(), filtre({ arama: 'TOPTAN' })))).toEqual(['g1']);
  });

  it('belge numarasında arar', () => {
    expect(idler(defterFiltrele(satirlar(), filtre({ arama: 'DEK-77' })))).toEqual(['g4']);
    expect(idler(defterFiltrele(satirlar(), filtre({ arama: 'f-00' })))).toEqual(['g1', 'g2', 'g3']);
  });

  it("'İLAÇ' araması küçük harfli 'ilaçlama' açıklamalı satırı bulur (i/İ varyantı)", () => {
    expect(idler(defterFiltrele(satirlar(), filtre({ arama: 'İLAÇ' })))).toEqual(['g4']);
    expect(idler(defterFiltrele(satirlar(), filtre({ arama: 'ilaç' })))).toEqual(['g4']);
  });

  it("'ISITMA' araması 'Isıtma' açıklamalı satırı bulur (I/ı varyantı)", () => {
    const girdi = [...satirlar(), { id: 'g6', category: 'fatura-kira', description: 'Isıtma gideri', amount: 10 }];
    expect(idler(defterFiltrele(girdi, filtre({ arama: 'ISITMA' })))).toEqual(['g6']);
    expect(idler(defterFiltrele(girdi, filtre({ arama: 'ısıtma' })))).toEqual(['g6']);
  });

  it('baştaki ve sondaki boşluk kırpılır', () => {
    expect(idler(defterFiltrele(satirlar(), filtre({ arama: '  elektrik  ' })))).toEqual(['g2']);
  });

  it('yalnız boşluktan oluşan arama süzgeç sayılmaz (hepsi döner)', () => {
    expect(idler(defterFiltrele(satirlar(), filtre({ arama: '   ' })))).toEqual(['g1', 'g2', 'g3', 'g4', 'g5']);
  });

  it('eşleşme yoksa boş dizi döner', () => {
    expect(defterFiltrele(satirlar(), filtre({ arama: 'zzzz-yok' }))).toEqual([]);
  });

  it('karşı tarafı ve belge numarası olmayan satır güvenle işlenir', () => {
    // g5'te counterparty ve documentNo undefined: arama açıklamadan eşleşir, çökmez.
    expect(idler(defterFiltrele(satirlar(), filtre({ arama: 'eski' })))).toEqual(['g5']);
    expect(defterFiltrele([satirlar()[4]], filtre({ arama: 'F-001' }))).toEqual([]);
  });

  it('arama, grup ve kalem süzgeçleriyle birlikte (VE) çalışır', () => {
    expect(idler(defterFiltrele(satirlar(), filtre({ grup: 'fatura-kira', arama: 'su' })))).toEqual(['g3']);
    expect(defterFiltrele(satirlar(), filtre({ grup: 'mutfak-gida', arama: 'su' }))).toEqual([]);
    expect(idler(defterFiltrele(satirlar(), filtre({ grup: 'fatura-kira', kalem: 'elektrik', arama: 'enerji' })))).toEqual([
      'g2',
    ]);
  });
});

describe('defterFiltrele — giriş dizisi değişmez', () => {
  it('donmuş dizi ve donmuş satırlarla çalışır; dizi ve satırlar aynı kalır', () => {
    const girdi = Object.freeze(satirlar().map((satir) => Object.freeze({ ...satir })));
    const once = JSON.stringify(girdi);

    const sonuc = defterFiltrele(girdi, filtre({ grup: 'fatura-kira', arama: 'fatura' }));

    expect(idler(sonuc)).toEqual(['g2', 'g3']);
    expect(sonuc).not.toBe(girdi);
    expect(JSON.stringify(girdi)).toBe(once);
    expect(girdi).toHaveLength(5);
  });

  it('BOS_FILTRE ile de giriş dizisinin kendisini değil kopyasını döndürür', () => {
    const girdi = satirlar();
    expect(defterFiltrele(girdi, BOS_FILTRE)).not.toBe(girdi);
  });
});

describe('toplamTutar', () => {
  it('boş listede 0', () => {
    expect(toplamTutar([])).toBe(0);
  });

  it('tutarları toplar', () => {
    expect(toplamTutar([{ amount: 1200 }, { amount: 850.5 }, { amount: 300 }])).toBe(2350.5);
    expect(toplamTutar(satirlar())).toBe(2900.49);
  });

  it('kayan nokta hatasını kuruşa yuvarlar (0,1 + 0,2 = 0,3)', () => {
    expect(toplamTutar([{ amount: 0.1 }, { amount: 0.2 }])).toBe(0.3);
    expect(toplamTutar([{ amount: 10.1 }, { amount: 20.2 }])).toBe(30.3);
  });

  it('süzülmüş kümenin toplamını verir', () => {
    const faturalar = defterFiltrele(satirlar(), filtre({ grup: 'fatura-kira' }));
    expect(toplamTutar(faturalar)).toBe(1150.5);
  });
});
