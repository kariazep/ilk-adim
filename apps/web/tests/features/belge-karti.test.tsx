// apps/web/tests/features/belge-karti.test.tsx — G45 Faz 3 Görev 4 (E26).
// Ortak BelgeKarti bileşeninin birim testleri. Adım 1'in diff'i (bkz. görev
// raporu) İKİ mevcut kartın (evrak-satir-detay.tsx:EvrakBelgeKarti,
// cocuk-evrak-karti.tsx:CocukEvrakBelgeKarti) TEK doğru kaynağıydı; iki
// noktada kaynak, görev brief'inin TAHMİN ettiği davranıştan SAPTI —
// aşağıdaki testler kaynağın GERÇEK davranışını doğrular, tahmini DEĞİL:
//
// 1) "simge" (icon): NE evrak-satir-detay.tsx NE DE cocuk-evrak-karti.tsx
//    durum başına bir ikon çizer (yalnız Badge metin+tone taşır — ikon yalnız
//    evrak-matrisi.tsx'in AYRI hücre bileşeninde var, bu görevin kapsamı
//    DIŞINDA). Bu yüzden test 1 yalnız tone'u sınar, var olmayan bir ikonu
//    İCAT ETMEZ (icat, "GÖRSEL ÇIKTI DEĞİŞMEMELİ" kabul ölçütünü bozardı).
// 2) sonTarih: null — iki kaynak kart da bu durumda satırı GİZLEMEZ, sabit
//    `D.sonTarihYok` ("Son tarih belirtilmemiş") metniyle satırı YİNE ÇİZER
//    (iki kart `sonTarih={belge.sonTarih}` geçirir; `D.sonTarihYok` dalı ortak belge-karti.tsx'te — birebir
//    aynı). "Satır hiç çizilmez" davranışı UYGULANSAYDI personel ekranlarında
//    GERÇEK bir görsel değişiklik olurdu — kabul ölçütüyle ÇELİŞİR. Test 5 bu
//    yüzden "gerçek tarih metni basılmaz, sabit fallback satırı YİNE görünür"
//    şeklinde yazıldı.
import { describe, it, expect } from 'vitest';
import { render, screen } from '@testing-library/react';
import type { DocumentDurum } from '@shared/documents';
import { BelgeKarti, belgeTone, type BelgeKartiProps } from '../../src/features/documents/components/belge-karti';
import { BELGE_DURUM_ETIKETLERI, DOCUMENTS_METIN } from '../../src/features/documents/messages';

const TUM_DURUMLAR: DocumentDurum[] = ['bekleniyor', 'teslim_edildi', 'onaylandi', 'duzeltme_istendi'];

// evrak-matrisi.tsx'teki hücre bekçisinin AYNI ölçtüğü eşleme (BELGE_DURUM_TONE
// + geciken önceliği) — belgeTone bu iddiayı BAĞIMSIZ olarak burada da taşır.
const BEKLENEN_TONE: Record<DocumentDurum, string> = {
  bekleniyor: 'neutral',
  teslim_edildi: 'info',
  onaylandi: 'success',
  duzeltme_istendi: 'warning',
};

function baseProps(overrides: Partial<BelgeKartiProps> = {}): BelgeKartiProps {
  return {
    etiket: 'Acil Durum Formu',
    kisaEtiket: 'Acil Durum',
    durum: 'bekleniyor',
    geciken: false,
    sonTarih: '2026-09-10',
    teslimTarihi: null,
    notMetni: null,
    ...overrides,
  };
}

describe('belgeTone — saf fonksiyon', () => {
  for (const durum of TUM_DURUMLAR) {
    it(`durum=${durum}, geciken=false → ${BEKLENEN_TONE[durum]}`, () => {
      expect(belgeTone({ durum, geciken: false })).toBe(BEKLENEN_TONE[durum]);
    });
  }

  for (const durum of TUM_DURUMLAR) {
    it(`durum=${durum}, geciken=true → HER ZAMAN danger (öncelik kuralı)`, () => {
      expect(belgeTone({ durum, geciken: true })).toBe('danger');
    });
  }
});

describe('BelgeKarti', () => {
  it('1) dört durumun her biri doğru tone rozetiyle render edilir (kaynakta ikon YOK — icat edilmedi)', () => {
    for (const durum of TUM_DURUMLAR) {
      const { unmount } = render(<BelgeKarti {...baseProps({ durum })} />);
      const rozet = screen.getByText(BELGE_DURUM_ETIKETLERI[durum]);
      expect(rozet.className).toContain(`bg-semantic-${BEKLENEN_TONE[durum] === 'neutral' ? 'neutral' : BEKLENEN_TONE[durum]}-bg`);
      unmount();
    }
  });

  it("2) geciken:true HER durumda tone rozetini danger'a ezer", () => {
    for (const durum of TUM_DURUMLAR) {
      const { unmount } = render(<BelgeKarti {...baseProps({ durum, geciken: true })} />);
      const rozet = screen.getByText(BELGE_DURUM_ETIKETLERI[durum]);
      expect(rozet.className).toContain('bg-semantic-danger-bg');
      unmount();
    }
  });

  it('3) notMetni verilince UyariKutusu tone="warning" içinde (role="alert" DEĞİL — yalnız danger alert alır) görünür', () => {
    render(
      <BelgeKarti
        {...baseProps({ durum: 'duzeltme_istendi', notMetni: 'Fotoğraf bulanık, yeniden yükle.' })}
      />,
    );
    const kutu = screen.getByText('Fotoğraf bulanık, yeniden yükle.').closest('div[role], div');
    expect(screen.getByText('Fotoğraf bulanık, yeniden yükle.')).toBeInTheDocument();
    // UyariKutusu tone="warning" → role YOK (yalnız danger role="alert" alır,
    // bkz. uyari-kutusu.tsx) — burada tone'un warning olduğunu, yanlışlıkla
    // danger/role="alert" OLMADIĞINI da doğruluyoruz.
    expect(kutu).not.toHaveAttribute('role', 'alert');
  });

  it('notMetni YOKKEN (durum duzeltme_istendi olsa bile) UyariKutusu render EDİLMEZ', () => {
    render(<BelgeKarti {...baseProps({ durum: 'duzeltme_istendi', notMetni: null })} />);
    expect(screen.queryByText('Fotoğraf bulanık, yeniden yükle.')).not.toBeInTheDocument();
  });

  it('4) readOnly iken aksiyon render EDİLMEZ', () => {
    render(
      <BelgeKarti {...baseProps()} readOnly aksiyon={<button type="button">{DOCUMENTS_METIN.yukleme.goruntule}</button>} />,
    );
    expect(screen.queryByRole('button', { name: DOCUMENTS_METIN.yukleme.goruntule })).not.toBeInTheDocument();
  });

  it('readOnly YOKKEN aksiyon AYNEN render edilir', () => {
    render(<BelgeKarti {...baseProps()} aksiyon={<button type="button">{DOCUMENTS_METIN.yukleme.goruntule}</button>} />);
    expect(screen.getByRole('button', { name: DOCUMENTS_METIN.yukleme.goruntule })).toBeInTheDocument();
  });

  it('5) sonTarih: null iken gerçek bir tarih METNİ basılmaz — kaynak kartların İKİSİ de bu durumda satırı GİZLEMEZ, sabit "sonTarihYok" metniyle YİNE çizer', () => {
    render(<BelgeKarti {...baseProps({ sonTarih: null })} />);
    expect(screen.getByText(DOCUMENTS_METIN.satirDetay.sonTarihYok)).toBeInTheDocument();
    expect(screen.queryByText(/Son tarih: \d/)).not.toBeInTheDocument();
  });

  it('sonTarih doluyken formatlanmış tarih metni basılır', () => {
    render(<BelgeKarti {...baseProps({ sonTarih: '2026-09-10' })} />);
    expect(screen.getByText('Son tarih: 10.09.2026')).toBeInTheDocument();
  });

  it('teslimTarihi: null iken teslim satırı HİÇ çizilmez (kaynakta koşullu render — fallback YOK)', () => {
    render(<BelgeKarti {...baseProps({ teslimTarihi: null })} />);
    expect(screen.queryByText(/Teslim tarihi/)).not.toBeInTheDocument();
  });

  it('teslimTarihi doluyken formatlanmış teslim tarihi metni basılır', () => {
    render(<BelgeKarti {...baseProps({ teslimTarihi: '2026-08-05' })} />);
    expect(screen.getByText('Teslim tarihi: 05.08.2026')).toBeInTheDocument();
  });

  it('kısa etiket accent pill olarak render edilir (semantic tone ALMAZ — kategori/kimlik etiketi)', () => {
    render(<BelgeKarti {...baseProps({ etiket: 'Acil Durum Formu Tam Adı', kisaEtiket: 'Acil Durum' })} />);
    const pill = screen.getByText('Acil Durum');
    expect(pill.className).toContain('bg-accent-purple-bg');
    expect(pill.className).toContain('text-accent-purple');
    expect(pill).toHaveAttribute('title', 'Acil Durum Formu Tam Adı');
  });
});
