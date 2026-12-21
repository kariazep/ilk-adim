// apps/web/tests/features/guardians/cocuk-bagla-dialog.test.tsx — G68-C1
// Görev 2 (Sonnet-B). `CocukBaglaDialog` `../../children/api`teki
// `fetchChildrenPage`'i TÜKETİR (kanonik `importOriginal` mock, çıplak
// fabrika YASAK). Radix Select/RadioGroup jsdom polyfill'i —
// kapsam-adimi.test.tsx İLE AYNI blok.
import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, fireEvent, act } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { QueryClientProvider } from '@tanstack/react-query';
import { RELATIONS } from '@shared/children';
import { createQueryClient } from '../../../src/lib/query';
import {
  CocukBaglaDialog,
  type CocukBaglaDialogProps,
  type CocukBaglaDegerleri,
} from '../../../src/features/guardians/components/cocuk-bagla-dialog';
import { GUARDIANS_METIN } from '../../../src/features/guardians/messages';
import type { ChildRow } from '../../../src/features/children/api';

if (!window.HTMLElement.prototype.hasPointerCapture) {
  window.HTMLElement.prototype.hasPointerCapture = () => false;
}
if (!window.HTMLElement.prototype.releasePointerCapture) {
  window.HTMLElement.prototype.releasePointerCapture = () => {};
}
if (!window.HTMLElement.prototype.setPointerCapture) {
  window.HTMLElement.prototype.setPointerCapture = () => {};
}
if (!window.HTMLElement.prototype.scrollIntoView) {
  window.HTMLElement.prototype.scrollIntoView = () => {};
}

vi.mock('../../../src/features/children/api', async (importOriginal) => ({
  ...(await importOriginal<typeof import('../../../src/features/children/api')>()),
  fetchChildrenPage: vi.fn(),
}));

import { fetchChildrenPage } from '../../../src/features/children/api';

const mockedFetchChildrenPage = vi.mocked(fetchChildrenPage);

// migration 20260918100000_g68_veliler_rpc.sql `link_guardian_child`'ın
// coalesce varsayılanı — RELATIONS[0] ('anne') ile BİREBİR (dosya başı
// yorumu: cocuk-bagla-dialog.tsx VARSAYILAN_ILISKI = secenekler[0].deger).
const VARSAYILAN_ILISKI = RELATIONS[0];

function childRow(overrides: Partial<ChildRow> = {}): ChildRow {
  return {
    id: 'child-1',
    firstName: 'Elif',
    lastName: 'Demir',
    birthDate: '2020-01-01',
    status: 'active',
    photoUrl: null,
    photoConsent: false,
    classId: 'c1',
    className: 'Kelebekler',
    classColorIndex: 1,
    primaryGuardian: null,
    createdAt: '2026-01-01T00:00:00Z',
    ...overrides,
  };
}

const COCUK_MERT = childRow({ id: 'child-2', firstName: 'Mert', lastName: 'Kaya', className: 'Papatyalar' });

function renderDialog(overrides: Partial<CocukBaglaDialogProps> = {}) {
  const client = createQueryClient();
  const onBagla = vi.fn<(v: CocukBaglaDegerleri) => void>();
  const props: CocukBaglaDialogProps = {
    open: true,
    onOpenChange: vi.fn(),
    orgId: 'org-1',
    mevcutCocukIdleri: [],
    loading: false,
    onBagla,
    ...overrides,
  };
  const utils = render(
    <QueryClientProvider client={client}>
      <CocukBaglaDialog {...props} />
    </QueryClientProvider>,
  );
  return { ...utils, client, props, onBagla };
}

beforeEach(() => {
  mockedFetchChildrenPage.mockReset();
  mockedFetchChildrenPage.mockResolvedValue({ rows: [childRow(), COCUK_MERT], nextCursor: null });
});

describe('CocukBaglaDialog — arama debounce', () => {
  it('300 ms öncesi YENİ aramayla çağrılmaz, 300 ms sonra çağrılır (fake timers)', async () => {
    vi.useFakeTimers();
    try {
      renderDialog();

      await act(async () => {
        await Promise.resolve();
        await Promise.resolve();
      });
      const ilkCagriSayisi = mockedFetchChildrenPage.mock.calls.length;
      expect(ilkCagriSayisi).toBeGreaterThan(0);

      const arama = screen.getByLabelText(GUARDIANS_METIN.cocukBagla.cocukAra);
      fireEvent.change(arama, { target: { value: 'eli' } });

      act(() => {
        vi.advanceTimersByTime(299);
      });
      expect(mockedFetchChildrenPage.mock.calls.length).toBe(ilkCagriSayisi);

      act(() => {
        vi.advanceTimersByTime(1);
      });
      await act(async () => {
        await Promise.resolve();
        await Promise.resolve();
        await Promise.resolve();
      });

      expect(mockedFetchChildrenPage).toHaveBeenCalledWith(
        'org-1',
        expect.objectContaining({ search: 'eli' }),
        null,
      );
    } finally {
      vi.useRealTimers();
    }
  });
});

describe('CocukBaglaDialog — çocuk listesi', () => {
  it('mevcutCocukIdleri içindeki çocuk listede GÖRÜNMEZ', async () => {
    renderDialog({ mevcutCocukIdleri: ['child-1'] });
    expect(await screen.findByText(/Mert Kaya/)).toBeInTheDocument();
    expect(screen.queryByText(/Elif Demir/)).not.toBeInTheDocument();
  });

  it('çocuk seçilmeden Bağla DISABLED; seçilince etkinleşir', async () => {
    const user = userEvent.setup();
    renderDialog();
    const baglaButonu = screen.getByRole('button', { name: GUARDIANS_METIN.cocukBagla.bagla });
    expect(baglaButonu).toBeDisabled();

    const radio = await screen.findByRole('radio', { name: /Elif Demir/ });
    await user.click(radio);
    expect(baglaButonu).not.toBeDisabled();
  });
});

describe('CocukBaglaDialog — onBagla değerleri', () => {
  it('varsayılan bayraklarla onBagla TAM beklenen nesneyle çağrılır (canPickup=true, receivesNotifications=true, diğerleri false)', async () => {
    const user = userEvent.setup();
    const { onBagla } = renderDialog();

    const radio = await screen.findByRole('radio', { name: /Elif Demir/ });
    await user.click(radio);
    await user.click(screen.getByRole('button', { name: GUARDIANS_METIN.cocukBagla.bagla }));

    expect(onBagla).toHaveBeenCalledWith({
      childId: 'child-1',
      relation: VARSAYILAN_ILISKI,
      isPrimary: false,
      canPickup: true,
      isEmergency: false,
      isLegal: false,
      receivesNotifications: true,
    });
  });

  it('bayrak checkbox\'ları değiştirilince onBagla güncel değerlerle çağrılır', async () => {
    const user = userEvent.setup();
    const { onBagla } = renderDialog();

    const radio = await screen.findByRole('radio', { name: /Elif Demir/ });
    await user.click(radio);

    await user.click(screen.getByRole('checkbox', { name: GUARDIANS_METIN.cocukBagla.bayraklar.birincil }));
    // canPickup varsayılan TRUE — kapatılıyor.
    await user.click(screen.getByRole('checkbox', { name: GUARDIANS_METIN.cocukBagla.bayraklar.teslimAlabilir }));
    await user.click(screen.getByRole('checkbox', { name: GUARDIANS_METIN.cocukBagla.bayraklar.acilKisi }));

    await user.click(screen.getByRole('button', { name: GUARDIANS_METIN.cocukBagla.bagla }));

    expect(onBagla).toHaveBeenCalledWith({
      childId: 'child-1',
      relation: VARSAYILAN_ILISKI,
      isPrimary: true,
      canPickup: false,
      isEmergency: true,
      isLegal: false,
      receivesNotifications: true,
    });
  });
});

describe('CocukBaglaDialog — üç durum (G68-D-1 F-3)', () => {
  it('sorgu yükleniyorken (hiç çözülmez) Skeleton dalı — ne bosAday ne aramaSonucYok görünür', () => {
    mockedFetchChildrenPage.mockReturnValue(new Promise(() => {})); // hiç çözülmez
    renderDialog();
    expect(screen.queryByText(GUARDIANS_METIN.cocukBagla.bosAday)).not.toBeInTheDocument();
    expect(screen.queryByText(GUARDIANS_METIN.bosDurum.aramaSonucYok)).not.toBeInTheDocument();
  });

  it('sonuç boş + arama boş → cocukBagla.bosAday görünür (aramaSonucYok DEĞİL)', async () => {
    renderDialog({ mevcutCocukIdleri: ['child-1', 'child-2'] });
    expect(await screen.findByText(GUARDIANS_METIN.cocukBagla.bosAday)).toBeInTheDocument();
    expect(screen.queryByText(GUARDIANS_METIN.bosDurum.aramaSonucYok)).not.toBeInTheDocument();
  });

  // (#9, görev kartı) — aday sorgusu BOŞ dizi dönerken arama DOLU: F-3'ün
  // aksi dalı — burada "henüz aranmadı" DEĞİL, "arandı ve sonuç yok"tur.
  // NOT — dosyadaki debounce testi (üstteki describe) GERÇEK zamanlayıcıyla
  // yalnız "çağrıldı mı" doğrular, UI'ın isPending'den ÇIKTIĞINI beklemez.
  // Burada DOM'un "boş" durumuna OTURDUĞUNU kanıtlamak gerektiğinden — sahte
  // zamanlayıcı + React Query'nin promise zincirini `advanceTimersByTimeAsync`
  // ile senkronlamak GÜVENİLMEZ bulundu (isPending'de asılı kaldı) — dosyanın
  // DİĞER üç-durum testleriyle AYNI, GERÇEK zamanlayıcı + `findByText` (auto-
  // retry) kalıbı kullanılır.
  it('sonuç boş + arama DOLU (debounce sonrası) → bosDurum.aramaSonucYok görünür (cocukBagla.bosAday DEĞİL)', async () => {
    mockedFetchChildrenPage.mockResolvedValue({ rows: [], nextCursor: null });
    renderDialog();

    const arama = screen.getByLabelText(GUARDIANS_METIN.cocukBagla.cocukAra);
    fireEvent.change(arama, { target: { value: 'zzz' } });

    expect(await screen.findByText(GUARDIANS_METIN.bosDurum.aramaSonucYok)).toBeInTheDocument();
    expect(screen.queryByText(GUARDIANS_METIN.cocukBagla.bosAday)).not.toBeInTheDocument();
  });
});

describe('CocukBaglaDialog — DialogDescription (G68-D-1 F-2)', () => {
  it('cocukBagla.aciklama render edilir', () => {
    renderDialog();
    expect(screen.getByText(GUARDIANS_METIN.cocukBagla.aciklama)).toBeInTheDocument();
  });
});

describe('CocukBaglaDialog — sıfırlama', () => {
  it('open false→true geçişinde arama/seçim/bayraklar varsayılana sıfırlanır', async () => {
    const user = userEvent.setup();
    const { rerender, client, props } = renderDialog();

    const arama = screen.getByLabelText(GUARDIANS_METIN.cocukBagla.cocukAra);
    fireEvent.change(arama, { target: { value: 'el' } });
    const radio = await screen.findByRole('radio', { name: /Elif Demir/ });
    await user.click(radio);
    await user.click(screen.getByRole('checkbox', { name: GUARDIANS_METIN.cocukBagla.bayraklar.birincil }));

    rerender(
      <QueryClientProvider client={client}>
        <CocukBaglaDialog {...props} open={false} />
      </QueryClientProvider>,
    );
    rerender(
      <QueryClientProvider client={client}>
        <CocukBaglaDialog {...props} open />
      </QueryClientProvider>,
    );

    expect(screen.getByLabelText(GUARDIANS_METIN.cocukBagla.cocukAra)).toHaveValue('');
    expect(screen.getByRole('button', { name: GUARDIANS_METIN.cocukBagla.bagla })).toBeDisabled();
    expect(screen.getByRole('checkbox', { name: GUARDIANS_METIN.cocukBagla.bayraklar.birincil })).not.toBeChecked();
  });
});
