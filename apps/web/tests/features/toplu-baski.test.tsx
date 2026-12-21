// apps/web/tests/features/toplu-baski.test.tsx
// G46 Dalga E Görev E2 (Adım 1) — `TopluKayitFormuDugmeleri` (features/
// registration-forms/components/toplu-baski.tsx) bekçisi: filtrelenmiş
// öğrenci kümesi için toplu EK-1 / Öğrenci Bilgi Formu baskısı. Kalıp
// `tests/features/kayit-formu-modal.test.tsx` (vi.mock importOriginal
// kısmi-mock + QueryClientProvider + Toaster + ortak fikstürler) ve
// `tests/print-alanlari.test.tsx`'teki 'EvrakOzet — yazdırma alanı eyleme koşullu' describe'ı (print alanı YALNIZ window.print
// mock'unun İÇİNDEN sorgulanır — KVKK bekçisi).
//
// Sonnet-A ile PARALEL yazıldı: bu dosya E1'in ÜRETTİĞİ arayüz sözleşmesine
// (görev kartı `arayuzler`, plan Görev E1'in "Arayüzler — Produces" bloğu) karşı yazıldı — bileşen
// henüz yoksa (Sonnet-A eşzamanlı yazıyor) bu dosya KIRMIZI'dır, bu beklenen
// durumdur (rapora bkz.).
import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { act, render, screen, waitFor } from '@testing-library/react';
import type { DiskSifrelemeDurumu, IlkadimKoprusu } from '@shared/masaustu-kopru';
import userEvent from '@testing-library/user-event';
import { QueryClientProvider } from '@tanstack/react-query';

vi.mock('../../src/features/registration-forms/api', async (importOriginal) => {
  const actual = await importOriginal<typeof import('../../src/features/registration-forms/api')>();
  return { ...actual, fetchRegistrationFormData: vi.fn() };
});
vi.mock('../../src/features/communication/api', () => ({ logCommunication: vi.fn() }));

import { fetchRegistrationFormData } from '../../src/features/registration-forms/api';
import { logCommunication } from '../../src/features/communication/api';
import {
  TopluKayitFormuDugmeleri,
  TOPLU_UST_SINIR,
  type TopluKayitFormuDugmeleriProps,
} from '../../src/features/registration-forms/components/toplu-baski';
import { REGISTRATION_FORMS_METIN, EK1_SURUM } from '../../src/features/registration-forms/messages';
import { createQueryClient } from '../../src/lib/query';
import { Toaster } from '../../src/components/ui/toast';
import { MASAUSTU_METIN } from '../../src/features/masaustu/messages';
import { kayitFormuVerisi, kayitFormuCocuk } from './registration-forms-fixtures';

const mockedFetchRegistrationFormData = vi.mocked(fetchRegistrationFormData);
const mockedLogCommunication = vi.mocked(logCommunication);

const T = REGISTRATION_FORMS_METIN.toplu;

function renderButtons(overrides: Partial<TopluKayitFormuDugmeleriProps> = {}) {
  const props: TopluKayitFormuDugmeleriProps = {
    orgId: 'org-1',
    childIds: ['c1'],
    okulAdi: 'Demo Anaokulu',
    ...overrides,
  };
  return render(
    <QueryClientProvider client={createQueryClient()}>
      <Toaster />
      <TopluKayitFormuDugmeleri {...props} />
    </QueryClientProvider>,
  );
}

beforeEach(() => {
  vi.resetAllMocks();
});

afterEach(() => {
  vi.restoreAllMocks();
});

// (a) N=0 → iki düğme de disabled, title YOK.
describe('TopluKayitFormuDugmeleri — üst/alt sınır (a, b)', () => {
  it('childIds boşken (N=0) EK-1 ve ÖBF düğmeleri disabled, title YOK', () => {
    renderButtons({ childIds: [] });

    const ek1Btn = screen.getByRole('button', { name: T.ek1(0) });
    const obfBtn = screen.getByRole('button', { name: T.obf(0) });

    expect(ek1Btn).toBeDisabled();
    expect(obfBtn).toBeDisabled();
    expect(ek1Btn).not.toHaveAttribute('title');
    expect(obfBtn).not.toHaveAttribute('title');
    expect(screen.queryByTestId('toplu-kayit-formu-ust-sinir')).toBeNull();
  });

  // (b) N=101 (TOPLU_UST_SINIR + 1) → iki düğme de disabled + görünür üst sınır uyarısı.
  it('childIds üst sınırın (100) üzerindeyken (N=101) iki düğme de disabled + görünür üst sınır uyarısı', () => {
    const childIds = Array.from({ length: TOPLU_UST_SINIR + 1 }, (_, i) => `c${i + 1}`);
    renderButtons({ childIds });

    const ek1Btn = screen.getByRole('button', { name: T.ek1(childIds.length) });
    const obfBtn = screen.getByRole('button', { name: T.obf(childIds.length) });

    expect(ek1Btn).toBeDisabled();
    expect(obfBtn).toBeDisabled();
    expect(screen.getByTestId('toplu-kayit-formu-ust-sinir')).toHaveTextContent(T.ustSinir);
    expect(screen.getByRole('status')).toBeInTheDocument();
  });
});

// (c) N=3, EK-1 tıkla → fetchRegistrationFormData doğru argümanlarla; print
// alanı yalnız window.print mock'unun İÇİNDE 3 sayfa (2 break-after-page);
// tıklama sonrası (mock dışında) alan YOK.
describe('TopluKayitFormuDugmeleri — EK-1 toplu baskı (c)', () => {
  it('EK-1 düğmesine tıklayınca fetchRegistrationFormData(org-1, acil-durum-formu, [3 id]) çağrılır; print alanı 3 sayfa (2 break-after-page); sonra alan kalkar', async () => {
    const childIds = ['c1', 'c2', 'c3'];
    mockedFetchRegistrationFormData.mockResolvedValue(
      kayitFormuVerisi({ cocuklar: childIds.map((id) => kayitFormuCocuk({ id })) }),
    );
    mockedLogCommunication.mockResolvedValue('log-1');
    const printSpy = vi.spyOn(window, 'print').mockImplementation(() => {
      // Effect print alanını commit ettiği ANDA window.print() çağrılır —
      // state HENÜZ sıfırlanmadı (print-alanlari.test.tsx kalıbı).
      expect(screen.queryByTestId('toplu-kayit-formu-yazdirma')).not.toBeNull();
      const sayfalar = screen.getAllByTestId('toplu-kayit-formu-sayfa');
      expect(sayfalar).toHaveLength(3);
      expect(sayfalar.filter((el) => el.classList.contains('break-after-page'))).toHaveLength(2);
    });
    const user = userEvent.setup();
    renderButtons({ childIds });

    await user.click(screen.getByRole('button', { name: T.ek1(3) }));

    await waitFor(() =>
      expect(mockedFetchRegistrationFormData).toHaveBeenCalledWith('org-1', 'acil-durum-formu', childIds),
    );
    await waitFor(() => expect(printSpy).toHaveBeenCalledTimes(1));
    // Yazdırma bitince (state sıfırlandıktan sonra) print alanı tekrar kalkar.
    expect(screen.queryByTestId('toplu-kayit-formu-yazdirma')).not.toBeInTheDocument();
  });

  // Adım 1b — log doğrulaması: logCommunication doğru başlık/hedef/sayı ile
  // çağrılır. Türkçe literal YOK — daima REGISTRATION_FORMS_METIN / EK1_SURUM.
  it('EK-1 toplu baskısı logCommunication\'ı org-1/kayit_belgesi/yazdirildi + doğru hedef ve sayı ile çağırır', async () => {
    const childIds = ['c1', 'c2', 'c3'];
    mockedFetchRegistrationFormData.mockResolvedValue(
      kayitFormuVerisi({ cocuklar: childIds.map((id) => kayitFormuCocuk({ id })) }),
    );
    mockedLogCommunication.mockResolvedValue('log-1');
    vi.spyOn(window, 'print').mockImplementation(() => {});
    const user = userEvent.setup();
    renderButtons({ childIds });

    await user.click(screen.getByRole('button', { name: T.ek1(3) }));

    await waitFor(() =>
      expect(mockedLogCommunication).toHaveBeenCalledWith(
        'org-1',
        'kayit_belgesi',
        'yazdirildi',
        REGISTRATION_FORMS_METIN.tur['acil-durum-formu'],
        T.logHedef(3, EK1_SURUM),
        3,
      ),
    );
  });
});

// (d) ÖBF tıkla → print alanı içinde obf-form sayfaları.
describe('TopluKayitFormuDugmeleri — ÖBF toplu baskı (d)', () => {
  it('ÖBF düğmesine tıklayınca print alanı İÇİNDE 3 obf-form sayfası render edilir', async () => {
    const childIds = ['c1', 'c2', 'c3'];
    mockedFetchRegistrationFormData.mockResolvedValue(
      kayitFormuVerisi({ form: 'ogrenci-bilgi-formu', cocuklar: childIds.map((id) => kayitFormuCocuk({ id })) }),
    );
    mockedLogCommunication.mockResolvedValue('log-1');
    const printSpy = vi.spyOn(window, 'print').mockImplementation(() => {
      expect(screen.getAllByTestId('obf-form')).toHaveLength(3);
    });
    const user = userEvent.setup();
    renderButtons({ childIds });

    await user.click(screen.getByRole('button', { name: T.obf(3) }));

    await waitFor(() =>
      expect(mockedFetchRegistrationFormData).toHaveBeenCalledWith('org-1', 'ogrenci-bilgi-formu', childIds),
    );
    await waitFor(() => expect(printSpy).toHaveBeenCalledTimes(1));
  });
});

// (e) yalnız İKİ düğme — sözleşme toplu düğmesi YOK (K-G46-4).
describe('TopluKayitFormuDugmeleri — sözleşme toplu düğmesi yok (e, K-G46-4)', () => {
  it('render\'da yalnız EK-1 ve ÖBF düğmeleri bulunur; sözleşme metni ekranda GEÇMEZ', () => {
    renderButtons({ childIds: ['c1', 'c2', 'c3'] });

    expect(screen.getByRole('button', { name: T.ek1(3) })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: T.obf(3) })).toBeInTheDocument();
    expect(screen.getAllByRole('button')).toHaveLength(2);
    expect(screen.queryByText(REGISTRATION_FORMS_METIN.turKisa['veli-sozlesmesi'])).not.toBeInTheDocument();
    expect(screen.queryByText(REGISTRATION_FORMS_METIN.tur['veli-sozlesmesi'])).not.toBeInTheDocument();
  });
});

// (f) fetchRegistrationFormData reject → toast hatalar.bulunamadi; print YOK.
describe('TopluKayitFormuDugmeleri — hata yolu (f)', () => {
  it('fetchRegistrationFormData Error("bulunamadi") ile reddedince toast REGISTRATION_FORMS_METIN.hatalar.bulunamadi gösterir; window.print HİÇ çağrılmaz', async () => {
    mockedFetchRegistrationFormData.mockRejectedValue(new Error('bulunamadi'));
    const printSpy = vi.spyOn(window, 'print').mockImplementation(() => {});
    const user = userEvent.setup();
    renderButtons({ childIds: ['c1', 'c2', 'c3'] });

    await user.click(screen.getByRole('button', { name: T.ek1(3) }));

    // createQueryClient retry:1 + ~1s backoff (kayit-formu-modal.test.tsx'teki 'KayitFormuModal — hata (b)' findByText
    // kalıbı AYNEN) — varsayılan findByText 1000ms zaman aşımı isError'a
    // geçişle YARIŞIR.
    expect(
      await screen.findByText(REGISTRATION_FORMS_METIN.hatalar.bulunamadi, {}, { timeout: 3000 }),
    ).toBeInTheDocument();
    expect(printSpy).not.toHaveBeenCalled();
    expect(screen.queryByTestId('toplu-kayit-formu-yazdirma')).not.toBeInTheDocument();
  });
});

// (g) aynı türe ardışık İKİ tıklama, her ikisi de hata → İKİ ayrı toast.
// İkinci toast YALNIZ Efekt C'nin `errorUpdatedAt` bağımlılığıyla gelir: aynı
// anahtarla ardışık ikinci hatada `query.isError` true→true kalır (değişmez),
// ama `query.errorUpdatedAt` her hatada yeni bir zaman damgasıyla değişir —
// bağımlılık dizisi bunu içermezse ikinci toast HİÇ tetiklenmez (Opus E
// denetimi, orta bulgu). Bu test o davranışı sabitler.
describe('TopluKayitFormuDugmeleri — ardışık iki hata (g)', () => {
  it('EK-1 aynı türe ardışık iki tıklamada fetchRegistrationFormData her ikisinde de reddedince İKİ toast gösterilir; window.print HİÇ çağrılmaz', async () => {
    mockedFetchRegistrationFormData.mockRejectedValue(new Error('bulunamadi'));
    const printSpy = vi.spyOn(window, 'print').mockImplementation(() => {});
    const user = userEvent.setup();
    renderButtons({ childIds: ['c1', 'c2', 'c3'] });

    await user.click(screen.getByRole('button', { name: T.ek1(3) }));

    await screen.findByText(REGISTRATION_FORMS_METIN.hatalar.bulunamadi, {}, { timeout: 3000 });

    // İlk hata sonrası `aktif` null'a döner → loading kalkar → düğme yeniden
    // etkin (Button: disabled={disabled || loading}, `disabled` N/üst-sınıra
    // bağlı, aktif'ten BAĞIMSIZ).
    await waitFor(() => expect(screen.getByRole('button', { name: T.ek1(3) })).toBeEnabled());

    await user.click(screen.getByRole('button', { name: T.ek1(3) }));

    await waitFor(
      () => expect(screen.getAllByText(REGISTRATION_FORMS_METIN.hatalar.bulunamadi)).toHaveLength(2),
      { timeout: 3000 },
    );
    // createQueryClient retry:1 → tıklama başına 2 çağrı (ilk deneme + 1 retry).
    expect(mockedFetchRegistrationFormData).toHaveBeenCalledTimes(4);
    expect(printSpy).not.toHaveBeenCalled();
  });
});

// (h) `aktif && query.isFetching` sürerken görünen "hazırlanıyor" durumu;
// getirme bitince (başarıyla ya da isFetching false olunca) DOM'dan kalkar.
describe('TopluKayitFormuDugmeleri — hazırlanıyor durumu (h)', () => {
  it('EK-1 tıklandığında getirme sürerken hazırlanıyor uyarısı görünür (role=status); getirme bitip yazdırma tamamlanınca kalkar', async () => {
    // 1) Asla çözülmeyen kurgu — hazırlanıyor durumu kalıcı olarak görünür kalır.
    mockedFetchRegistrationFormData.mockReturnValue(new Promise(() => {}));
    const user1 = userEvent.setup();
    const { unmount } = renderButtons({ childIds: ['c1', 'c2', 'c3'] });

    await user1.click(screen.getByRole('button', { name: T.ek1(3) }));

    const hazirlaniyor = await screen.findByTestId('toplu-kayit-formu-hazirlaniyor');
    expect(hazirlaniyor).toHaveTextContent(T.hazirlaniyor);
    expect(hazirlaniyor).toHaveAttribute('role', 'status');

    unmount();

    // 2) Çözülen kurgu ((c) testinin kalıbı) — print sonrası hazırlanıyor
    // uyarısı DOM'dan kalkmış olmalı.
    const childIds = ['c1', 'c2', 'c3'];
    mockedFetchRegistrationFormData.mockResolvedValue(
      kayitFormuVerisi({ cocuklar: childIds.map((id) => kayitFormuCocuk({ id })) }),
    );
    mockedLogCommunication.mockResolvedValue('log-1');
    const printSpy = vi.spyOn(window, 'print').mockImplementation(() => {});
    const user2 = userEvent.setup();
    renderButtons({ childIds });

    await user2.click(screen.getByRole('button', { name: T.ek1(3) }));

    await waitFor(() => expect(printSpy).toHaveBeenCalledTimes(1));
    expect(screen.queryByTestId('toplu-kayit-formu-hazirlaniyor')).toBeNull();
  });
});

// Y6-7 kartı K-Y6-20 envanter 7, K-Y6-21 (a), G8 — masaüstünde disk şifrelemesi açık değilken Öğrenci Bilgi Formu
// toplu baskısı hiç üretilmez: düğme kapalı, "kilitli" notu görünür, form verisi istenmez. EK-1 toplu baskısı çalışır.
describe('TopluKayitFormuDugmeleri — sağlık kilidi (Y6-7)', () => {
  function sahteKopru(ilk: DiskSifrelemeDurumu) {
    let durum = ilk;
    window.ilkadim = {
      diskSifreleme: vi.fn(async () => durum),
      diskSifrelemeYenile: vi.fn(async () => durum),
    } as unknown as IlkadimKoprusu;
    return { degistir: (yeni: DiskSifrelemeDurumu) => (durum = yeni) };
  }

  afterEach(() => {
    delete window.ilkadim;
  });

  it('envanter 7: kilitliyken ÖBF toplu baskısı kapalı ve kilitli notu görünür; EK-1 basılır', async () => {
    const childIds = ['c1', 'c2'];
    sahteKopru({ durum: 'kilitli', neden: 'kapali' });
    mockedFetchRegistrationFormData.mockResolvedValue(
      kayitFormuVerisi({ cocuklar: childIds.map((id) => kayitFormuCocuk({ id })) }),
    );
    mockedLogCommunication.mockResolvedValue('log-1');
    const printSpy = vi.spyOn(window, 'print').mockImplementation(() => {});
    const user = userEvent.setup();
    renderButtons({ childIds });

    expect(await screen.findByText(MASAUSTU_METIN.diskSifreleme.secenekKilitli)).toBeInTheDocument();
    expect(screen.getByRole('button', { name: T.obf(2) })).toBeDisabled();
    await user.click(screen.getByRole('button', { name: T.ek1(2) }));
    await waitFor(() => expect(printSpy).toHaveBeenCalledTimes(1));
    expect(mockedFetchRegistrationFormData).toHaveBeenCalledWith('org-1', 'acil-durum-formu', childIds);
    expect(mockedFetchRegistrationFormData).not.toHaveBeenCalledWith('org-1', 'ogrenci-bilgi-formu', childIds);
  });

  it('köprü yanıtı gelmeden ÖBF düğmesi kapalıdır', () => {
    window.ilkadim = {
      diskSifreleme: vi.fn(() => new Promise<DiskSifrelemeDurumu>(() => {})),
      diskSifrelemeYenile: vi.fn(),
    } as unknown as IlkadimKoprusu;
    renderButtons({ childIds: ['c1'] });
    expect(screen.getByRole('button', { name: T.obf(1) })).toBeDisabled();
    expect(screen.getByRole('button', { name: T.ek1(1) })).toBeEnabled();
  });

  it('kilit kalkınca ÖBF toplu baskısı açılır', async () => {
    const kopru = sahteKopru({ durum: 'kilitli', neden: 'kapali' });
    renderButtons({ childIds: ['c1'] });
    expect(await screen.findByText(MASAUSTU_METIN.diskSifreleme.secenekKilitli)).toBeInTheDocument();
    kopru.degistir({ durum: 'acik' });
    act(() => {
      window.dispatchEvent(new Event('focus'));
    });
    await waitFor(() => expect(screen.getByRole('button', { name: T.obf(1) })).toBeEnabled());
    expect(screen.queryByText(MASAUSTU_METIN.diskSifreleme.secenekKilitli)).not.toBeInTheDocument();
  });
});
