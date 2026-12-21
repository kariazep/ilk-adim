// apps/web/tests/features/masaustu/disk-sifreleme-bildirimi.test.tsx
// Y6-7 kartı A5, K-Y6-23 (a), P2-2 — `DiskSifrelemeBildirimi` (her ekranın üstündeki kapatılamayan şerit),
// `SaglikKilitliDurum` (kilitli ekran) ve ikisinin açtığı "Disk şifrelemesi nasıl açılır?" rehberi. Metinler kartın
// "Metin taslağı" tablosuyla BİREBİR (`MASAUSTU_METIN.diskSifreleme`).
import { describe, it, expect, vi, afterEach, beforeEach } from 'vitest';
import { render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import type { DiskSifrelemeDurumu, IlkadimKoprusu } from '@shared/masaustu-kopru';

vi.mock('../../../src/components/ui/toast', () => ({ toast: { error: vi.fn(), success: vi.fn() } }));

import { toast } from '../../../src/components/ui/toast';
import {
  DiskSifrelemeBildirimi,
  SaglikKilitliDurum,
} from '../../../src/features/masaustu/disk-sifreleme-bildirimi';
import { MASAUSTU_METIN } from '../../../src/features/masaustu/messages';
import { UI_METIN } from '../../../src/components/ui/messages';

const D = MASAUSTU_METIN.diskSifreleme;
type Neden = Extract<DiskSifrelemeDurumu, { durum: 'kilitli' }>['neden'];

function sahteKopru(
  durum: () => Promise<DiskSifrelemeDurumu>,
  yenile: () => Promise<DiskSifrelemeDurumu> = durum,
) {
  const kopru = { diskSifreleme: vi.fn(durum), diskSifrelemeYenile: vi.fn(yenile) };
  window.ilkadim = kopru as unknown as IlkadimKoprusu;
  return kopru;
}

beforeEach(() => {
  vi.mocked(toast.success).mockClear();
});

afterEach(() => {
  delete window.ilkadim;
});

// Kartın şerit tablosu: neden → metin ve "Nasıl açılır?" düğmesi var mı.
const TABLO: Array<[Neden, string, boolean]> = [
  ['kapali', 'Bu bilgisayarda disk şifrelemesi kapalı. Sağlık bilgileri kilitli.', true],
  ['etkin-degil', 'Bu bilgisayarda disk şifrelemesi etkinleştirilmemiş. Sağlık bilgileri kilitli.', true],
  ['sifreleniyor', 'Disk şifreleniyor. İşlem bitince sağlık bilgileri kendiliğinden açılır.', false],
  ['cozuluyor', 'Disk şifrelemesi kapatılıyor. Sağlık bilgileri kilitli.', true],
  [
    'askida',
    'Disk şifrelemesi geçici olarak durdurulmuş. Bilgisayarı yeniden başlatın; o zamana dek sağlık bilgileri kilitli.',
    false,
  ],
  ['okunamadi', 'Disk şifrelemesinin durumu doğrulanamadı. Sağlık bilgileri kilitli.', true],
];

describe('DiskSifrelemeBildirimi — şerit', () => {
  it.each(TABLO)('neden %s: kartın metni ve doğru düğme', async (neden, metin, dugme) => {
    sahteKopru(async () => ({ durum: 'kilitli', neden }));
    render(<DiskSifrelemeBildirimi />);
    const serit = await screen.findByRole('status', { name: D.seritEtiketi });
    expect(within(serit).getByText(metin)).toBeInTheDocument();
    if (dugme) {
      expect(within(serit).getByRole('button', { name: D.nasilAcilir })).toBeInTheDocument();
    } else {
      expect(within(serit).queryByRole('button')).not.toBeInTheDocument();
    }
  });

  it('şifreleme açıkken hiçbir şey çizmez', async () => {
    const kopru = sahteKopru(async () => ({ durum: 'acik' }));
    const { container } = render(<DiskSifrelemeBildirimi />);
    await waitFor(() => expect(kopru.diskSifreleme).toHaveBeenCalled());
    await Promise.resolve();
    expect(container).toBeEmptyDOMElement();
  });

  it('köprü yokken (tarayıcı) hiçbir şey çizmez', () => {
    const { container } = render(<DiskSifrelemeBildirimi />);
    expect(container).toBeEmptyDOMElement();
  });

  it('köprü yanıtı gelmeden çizilmez', () => {
    sahteKopru(() => new Promise<DiskSifrelemeDurumu>(() => {}));
    const { container } = render(<DiskSifrelemeBildirimi />);
    expect(container).toBeEmptyDOMElement();
  });

  it('kapatma düğmesi yoktur (kapatılamaz)', async () => {
    sahteKopru(async () => ({ durum: 'kilitli', neden: 'kapali' }));
    render(<DiskSifrelemeBildirimi />);
    const serit = await screen.findByRole('status', { name: D.seritEtiketi });
    expect(within(serit).getAllByRole('button')).toHaveLength(1);
  });
});

describe('Rehber penceresi', () => {
  it('"Nasıl açılır?" rehberi açar: başlık, giriş, beş adım, Cihaz şifrelemesi notu', async () => {
    sahteKopru(async () => ({ durum: 'kilitli', neden: 'kapali' }));
    const user = userEvent.setup();
    render(<DiskSifrelemeBildirimi />);
    await user.click(await screen.findByRole('button', { name: D.nasilAcilir }));
    const pencere = await screen.findByRole('dialog', { name: D.rehber.baslik });
    expect(within(pencere).getByText(D.rehber.giris)).toBeInTheDocument();
    const adimlar = within(pencere).getAllByRole('listitem');
    expect(adimlar.map((a) => a.textContent)).toEqual([...D.rehber.adimlar]);
    expect(within(pencere).getByText(D.rehber.bulamazsaniz)).toBeInTheDocument();
    expect(within(pencere).queryByRole('link')).not.toBeInTheDocument();
  });

  it('"Yeniden denetle" hâlâ kilitliyse "hâlâ açık görünmüyor" der, pencere açık kalır', async () => {
    const kopru = sahteKopru(async () => ({ durum: 'kilitli', neden: 'kapali' }));
    const user = userEvent.setup();
    render(<DiskSifrelemeBildirimi />);
    await user.click(await screen.findByRole('button', { name: D.nasilAcilir }));
    const pencere = await screen.findByRole('dialog', { name: D.rehber.baslik });
    await user.click(within(pencere).getByRole('button', { name: D.rehber.yenidenDenetle }));
    expect(await within(pencere).findByText(D.rehber.halaKapali)).toBeInTheDocument();
    expect(kopru.diskSifrelemeYenile).toHaveBeenCalledTimes(1);
    expect(toast.success).not.toHaveBeenCalled();
  });

  it('"Yeniden denetle" açık bulursa "Sağlık bilgileri açıldı" bildirir ve şerit kalkar', async () => {
    sahteKopru(
      async () => ({ durum: 'kilitli', neden: 'kapali' }),
      async () => ({ durum: 'acik' }),
    );
    const user = userEvent.setup();
    render(<DiskSifrelemeBildirimi />);
    await user.click(await screen.findByRole('button', { name: D.nasilAcilir }));
    const pencere = await screen.findByRole('dialog', { name: D.rehber.baslik });
    await user.click(within(pencere).getByRole('button', { name: D.rehber.yenidenDenetle }));
    await waitFor(() => expect(toast.success).toHaveBeenCalledWith(D.rehber.acildi));
    await waitFor(() => expect(screen.queryByRole('status', { name: D.seritEtiketi })).not.toBeInTheDocument());
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
  });

  it('"Kapat" pencereyi kapatır, şerit yerinde kalır', async () => {
    sahteKopru(async () => ({ durum: 'kilitli', neden: 'okunamadi' }));
    const user = userEvent.setup();
    render(<DiskSifrelemeBildirimi />);
    await user.click(await screen.findByRole('button', { name: D.nasilAcilir }));
    const pencere = await screen.findByRole('dialog', { name: D.rehber.baslik });
    const kapat = within(pencere).getAllByRole('button', { name: D.rehber.kapat });
    await user.click(kapat[kapat.length - 1]);
    await waitFor(() => expect(screen.queryByRole('dialog')).not.toBeInTheDocument());
    expect(screen.getByRole('status', { name: D.seritEtiketi })).toBeInTheDocument();
  });
});

describe('SaglikKilitliDurum — kilitli ekran', () => {
  it('"Bu bölüm kilitli" başlığı, açıklaması ve rehberi açan "Nasıl açılır?" düğmesi', async () => {
    sahteKopru(async () => ({ durum: 'kilitli', neden: 'kapali' }));
    const user = userEvent.setup();
    render(<SaglikKilitliDurum />);
    expect(screen.getByText(UI_METIN.kilitli.baslik)).toBeInTheDocument();
    expect(screen.getByText(UI_METIN.kilitli.aciklama)).toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: D.nasilAcilir }));
    expect(await screen.findByRole('dialog', { name: D.rehber.baslik })).toBeInTheDocument();
  });
});
