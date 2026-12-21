// apps/web/tests/evrak-saglik-kilidi.test.tsx — Y7-1 kartı G14, P4-15: evrak taramalarının sağlık kilidi.
// İki sağlık türünde (`SAGLIK_RIZASI_TURLERI`: aşı kartı, RAM raporu) disk şifrelemesi kapalıyken yükleme denetimi
// ve "Görüntüle" çizilmez, yerine kilit durumu çizilir (satır detayı ve çocuk kartında `SaglikKilitliDurum`, hücre
// menüsünde tek satırlık metin). Kilitsizken denetimler vardır; başka türde her iki durumda da vardır. Kilit gerçek
// `useSaglikKilidi` kancasıyla, sahte köprüden (`window.ilkadim`) okunur; köprü yokken (tarayıcı) kilit yoktur.
import { describe, it, expect, vi, afterEach } from 'vitest';
import { render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { QueryClientProvider } from '@tanstack/react-query';
import type { ReactElement } from 'react';
import type { DiskSifrelemeDurumu, IlkadimKoprusu } from '@shared/masaustu-kopru';
import type { DocumentBelgeHucresi, DocumentMatrixRow } from '../src/features/documents/api';

if (!window.HTMLElement.prototype.hasPointerCapture) {
  window.HTMLElement.prototype.hasPointerCapture = () => false;
}
if (!window.HTMLElement.prototype.releasePointerCapture) {
  window.HTMLElement.prototype.releasePointerCapture = () => {};
}
if (!window.HTMLElement.prototype.scrollIntoView) {
  window.HTMLElement.prototype.scrollIntoView = () => {};
}

vi.mock('../src/features/documents/api', async (importOriginal) => {
  const actual = await importOriginal<typeof import('../src/features/documents/api')>();
  return {
    ...actual,
    fetchDocumentCompliance: vi.fn(),
    fetchGeneratedDocuments: vi.fn(async () => []),
    uploadChildDocumentFile: vi.fn(),
    acDocumentDosyasi: vi.fn(),
  };
});

import { fetchDocumentCompliance } from '../src/features/documents/api';
import { CocukEvrakKarti } from '../src/features/documents/components/cocuk-evrak-karti';
import { EvrakHucreMenu } from '../src/features/documents/components/evrak-hucre-menu';
import { EvrakSatirDetay } from '../src/features/documents/components/evrak-satir-detay';
import { DOCUMENTS_METIN } from '../src/features/documents/messages';
import { MASAUSTU_METIN } from '../src/features/masaustu/messages';
import { SAGLIK_RIZASI_TURLERI } from '../src/features/settings/components/evrak-katalog-listesi';
import { UI_METIN } from '../src/components/ui/messages';
import { createQueryClient } from '../src/lib/query';

const KAPALI: DiskSifrelemeDurumu = { durum: 'kilitli', neden: 'kapali' };
const ACIK: DiskSifrelemeDurumu = { durum: 'acik' };
const KILITLI_BASLIK = UI_METIN.kilitli.baslik;
const TEK_SATIR = MASAUSTU_METIN.diskSifreleme.secenekKilitli;
const GORUNTULE = DOCUMENTS_METIN.yukleme.goruntule;
const DEGISTIR = DOCUMENTS_METIN.yukleme.degistirButon;

type Kip = 'tarayici' | 'acik' | 'kapali';

function kopruKur(kip: Kip): void {
  if (kip === 'tarayici') return;
  const durum = kip === 'acik' ? ACIK : KAPALI;
  window.ilkadim = {
    diskSifreleme: vi.fn(async () => durum),
    diskSifrelemeYenile: vi.fn(async () => durum),
  } as unknown as IlkadimKoprusu;
}

afterEach(() => {
  delete window.ilkadim;
});

function belge(docType: string, kisaEtiket: string): DocumentBelgeHucresi {
  return {
    docType,
    etiket: kisaEtiket,
    kisaEtiket,
    aciklama: null,
    zorunluluk: 'zorunlu',
    yenileme: 'tek_seferlik',
    dosyaIzinli: true,
    sira: 0,
    gerekli: true,
    durum: 'teslim_edildi',
    eksik: false,
    geciken: false,
    yenilenmeli: false,
    sonTarih: null,
    teslimTarihi: '2026-09-01',
    notMetni: null,
    dosyaVar: true,
  };
}

const SAGLIK = SAGLIK_RIZASI_TURLERI.map((t, i) => belge(t, `Sağlık ${i}`));
const KIMLIK = belge('kimlik-fotokopisi', 'Kimlik');

function satir(belgeler: DocumentBelgeHucresi[]): DocumentMatrixRow {
  return {
    childId: 'child-1',
    ad: 'Ada',
    soyad: 'Yılmaz',
    classId: 'class-1',
    sinif: 'Kelebekler',
    sinifRenk: null,
    specialEducation: false,
    gerekliSayisi: belgeler.length,
    tamamSayisi: belgeler.length,
    eksikSayisi: 0,
    gecikenSayisi: 0,
    belgeler,
    guardianName: null,
    guardianPhone: null,
  };
}

function cizim(oge: ReactElement) {
  return render(<QueryClientProvider client={createQueryClient()}>{oge}</QueryClientProvider>);
}

/** `kisaEtiket`i taşıyan kart: etiketin yuvarlak köşeli kutularından öbürlerini içine alanı (eylemi de taşır). */
function kart(kisaEtiket: string): HTMLElement {
  const adaylar = screen
    .getAllByText(kisaEtiket, { exact: true })
    .map((etiket) => etiket.closest<HTMLElement>('.rounded-xl, .rounded-2xl'))
    .filter((k): k is HTMLElement => k !== null);
  const kart = adaylar.find((a) => adaylar.every((b) => a.contains(b)));
  if (kart === undefined) throw new Error('kart bulunamadı');
  return kart;
}

async function kilitBelirlendi(kip: Kip): Promise<void> {
  if (kip === 'tarayici') return;
  await waitFor(() => expect(window.ilkadim?.diskSifreleme).toHaveBeenCalled());
}

describe('EvrakSatirDetay — sağlık taramalarının kilidi', () => {
  it('kilitliyken iki sağlık türünde yükleme ve "Görüntüle" yok, kilit durumu var; kimlik kartı değişmez', async () => {
    kopruKur('kapali');
    cizim(<EvrakSatirDetay row={satir([...SAGLIK, KIMLIK])} orgId="org-1" isim="Ada Yılmaz" />);
    await kilitBelirlendi('kapali');
    for (const b of SAGLIK) {
      const k = kart(b.kisaEtiket);
      await waitFor(() => expect(within(k).getByText(KILITLI_BASLIK)).toBeInTheDocument());
      expect(within(k).queryByRole('button', { name: GORUNTULE })).toBeNull();
      expect(within(k).queryByText(DEGISTIR)).toBeNull();
      expect(within(k).queryByTestId(`evrak-widget-${b.docType}`)).toBeNull();
    }
    const kimlik = kart(KIMLIK.kisaEtiket);
    expect(within(kimlik).getByRole('button', { name: GORUNTULE })).toBeInTheDocument();
    expect(within(kimlik).getByText(DEGISTIR)).toBeInTheDocument();
    expect(within(kimlik).queryByText(KILITLI_BASLIK)).toBeNull();
  });

  it.each(['acik', 'tarayici'] as const)('kilitsizken (%s) her türde yükleme ve "Görüntüle" var, kilit durumu yok', async (kip) => {
    kopruKur(kip);
    cizim(<EvrakSatirDetay row={satir([...SAGLIK, KIMLIK])} orgId="org-1" isim="Ada Yılmaz" />);
    await kilitBelirlendi(kip);
    for (const b of [...SAGLIK, KIMLIK]) {
      const k = kart(b.kisaEtiket);
      await waitFor(() => expect(within(k).getByRole('button', { name: GORUNTULE })).toBeInTheDocument());
      expect(within(k).getByText(DEGISTIR)).toBeInTheDocument();
    }
    expect(screen.queryByText(KILITLI_BASLIK)).toBeNull();
  });
});

describe('CocukEvrakKarti — sağlık taramalarının kilidi', () => {
  function cocukKartiCiz(kip: Kip) {
    kopruKur(kip);
    vi.mocked(fetchDocumentCompliance).mockResolvedValue({
      satirlar: [satir([...SAGLIK, KIMLIK])],
    } as unknown as Awaited<ReturnType<typeof fetchDocumentCompliance>>);
    cizim(<CocukEvrakKarti orgId="org-1" childId="child-1" />);
  }

  it('kilitliyken iki sağlık türünde "Görüntüle" yok, kilit durumu var; kimlik kartında "Görüntüle" var', async () => {
    cocukKartiCiz('kapali');
    await screen.findAllByText(KIMLIK.kisaEtiket);
    await kilitBelirlendi('kapali');
    for (const b of SAGLIK) {
      const k = kart(b.kisaEtiket);
      await waitFor(() => expect(within(k).getByText(KILITLI_BASLIK)).toBeInTheDocument());
      expect(within(k).queryByRole('button', { name: GORUNTULE })).toBeNull();
    }
    const kimlik = kart(KIMLIK.kisaEtiket);
    expect(within(kimlik).getByRole('button', { name: GORUNTULE })).toBeInTheDocument();
    expect(within(kimlik).queryByText(KILITLI_BASLIK)).toBeNull();
  });

  it.each(['acik', 'tarayici'] as const)('kilitsizken (%s) her türde "Görüntüle" var', async (kip) => {
    cocukKartiCiz(kip);
    await screen.findAllByText(KIMLIK.kisaEtiket);
    await kilitBelirlendi(kip);
    for (const b of [...SAGLIK, KIMLIK]) {
      await waitFor(() => expect(within(kart(b.kisaEtiket)).getByRole('button', { name: GORUNTULE })).toBeInTheDocument());
    }
    expect(screen.queryByText(KILITLI_BASLIK)).toBeNull();
  });
});

describe('EvrakHucreMenu — sağlık taramalarının kilidi', () => {
  async function menuyuAc(b: DocumentBelgeHucresi, kip: Kip) {
    kopruKur(kip);
    const onOnayla = vi.fn();
    cizim(
      <EvrakHucreMenu
        isim="Ada Yılmaz"
        orgId="org-1"
        childId="child-1"
        belge={b}
        onOnayla={onOnayla}
        onDuzeltmeIste={vi.fn()}
        onOnayiKaldir={vi.fn()}
      />,
    );
    await kilitBelirlendi(kip);
    await userEvent.click(screen.getByRole('button', { name: DOCUMENTS_METIN.tablo.hucreMenuEtiket('Ada Yılmaz', b.kisaEtiket) }));
    return { menu: await screen.findByRole('menu'), onOnayla };
  }

  it.each(SAGLIK)('kilitliyken $docType: "Görüntüle" yok, tek satırlık kilit metni var; "Onayla" çalışır', async (b) => {
    const { menu } = await menuyuAc(b, 'kapali');
    await waitFor(() => expect(within(menu).getByText(TEK_SATIR)).toBeInTheDocument());
    expect(within(menu).queryByRole('menuitem', { name: GORUNTULE })).toBeNull();
    expect(within(menu).getByRole('menuitem', { name: DOCUMENTS_METIN.hucreMenu.onayla })).not.toHaveAttribute(
      'aria-disabled',
    );
  });

  it('kilitliyken kimlik türünde "Görüntüle" var, kilit metni yok', async () => {
    const { menu } = await menuyuAc(KIMLIK, 'kapali');
    await waitFor(() => expect(window.ilkadim?.diskSifreleme).toHaveBeenCalled());
    expect(within(menu).getByRole('menuitem', { name: GORUNTULE })).toBeInTheDocument();
    expect(within(menu).queryByText(TEK_SATIR)).toBeNull();
  });

  it.each(['acik', 'tarayici'] as const)('kilitsizken (%s) sağlık türünde "Görüntüle" var', async (kip) => {
    const { menu } = await menuyuAc(SAGLIK[0], kip);
    await waitFor(() => expect(within(menu).getByRole('menuitem', { name: GORUNTULE })).toBeInTheDocument());
    expect(within(menu).queryByText(TEK_SATIR)).toBeNull();
  });
});
