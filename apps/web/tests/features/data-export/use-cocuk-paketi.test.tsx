// apps/web/tests/features/data-export/use-cocuk-paketi.test.tsx — Y4-1.
// `useCocukPaketi`in fail-closed sırası (logCocukExport → okuCocukVerisi →
// cocukPaketiUret → workbookIndir). use-personel-paketi.test.tsx kalıbı:
// api.ts / uret.ts importOriginal ile KISMEN mock'lanır, toast tamamen sahte,
// `lib/excel` yalnız `workbookIndir` mock'lanır.
import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { renderHook, waitFor, act } from '@testing-library/react';
import { QueryClientProvider } from '@tanstack/react-query';
import type { ReactNode } from 'react';
import type { Workbook } from 'exceljs';
import { createQueryClient } from '../../../src/lib/query';
import type { CocukVerisi } from '../../../src/features/data-export/tipler';

vi.mock('../../../src/features/data-export/api', async (ithalAt) => ({
  ...(await ithalAt<typeof import('../../../src/features/data-export/api')>()),
  logCocukExport: vi.fn(),
  okuCocukVerisi: vi.fn(),
}));

vi.mock('../../../src/features/data-export/uret', async (ithalAt) => ({
  ...(await ithalAt<typeof import('../../../src/features/data-export/uret')>()),
  cocukPaketiUret: vi.fn(),
}));

vi.mock('../../../src/lib/excel', async (ithalAt) => ({
  ...(await ithalAt<typeof import('../../../src/lib/excel')>()),
  workbookIndir: vi.fn(),
}));

vi.mock('../../../src/components/ui/toast', () => ({ toast: { error: vi.fn(), success: vi.fn(), info: vi.fn() } }));

// Okuma yolu tümüyle `okuCocukVerisi` mock'u üzerinden; gerçek istemciye hiçbir
// çağrı gitmemeli — `from` çağrılırsa test bunu yakalar.
vi.mock('../../../src/lib/supabase', () => ({ supabase: { from: vi.fn(), rpc: vi.fn() } }));

import { logCocukExport, okuCocukVerisi } from '../../../src/features/data-export/api';
import { cocukPaketiUret, dosyaAdiSlugla } from '../../../src/features/data-export/uret';
import { workbookIndir } from '../../../src/lib/excel';
import { supabase } from '../../../src/lib/supabase';
import { toast } from '../../../src/components/ui/toast';
import { DATA_EXPORT_METIN, mapDataExportError } from '../../../src/features/data-export/messages';
import { useCocukPaketi } from '../../../src/features/data-export/use-cocuk-paketi';
import { MASAUSTU_METIN } from '../../../src/features/masaustu/messages';
import type { DiskSifrelemeDurumu, IlkadimKoprusu } from '@shared/masaustu-kopru';

const mockedLogCocukExport = vi.mocked(logCocukExport);
const mockedOkuCocukVerisi = vi.mocked(okuCocukVerisi);
const mockedCocukPaketiUret = vi.mocked(cocukPaketiUret);
const mockedWorkbookIndir = vi.mocked(workbookIndir);
const mockedFrom = vi.mocked(supabase.from);
const mockedToastError = vi.mocked(toast.error);
const mockedToastSuccess = vi.mocked(toast.success);

function buildWrapper() {
  const client = createQueryClient();
  return ({ children }: { children: ReactNode }) => (
    <QueryClientProvider client={client}>{children}</QueryClientProvider>
  );
}

const COCUK_VERISI = { saglikRizasi: false, satirlar: {} } as unknown as CocukVerisi;
const SAHTE_WORKBOOK = {} as unknown as Workbook;

beforeEach(() => {
  vi.resetAllMocks();
  mockedOkuCocukVerisi.mockResolvedValue(COCUK_VERISI);
  mockedCocukPaketiUret.mockResolvedValue(SAHTE_WORKBOOK);
  mockedWorkbookIndir.mockResolvedValue(undefined);
});

describe('useCocukPaketi', () => {
  it('logCocukExport reddederse hiçbir tablo okunmaz, dosya üretilmez ve hata gösterilir', async () => {
    mockedLogCocukExport.mockRejectedValue(new Error('yetkisiz'));
    const { result } = renderHook(() => useCocukPaketi('org-1', 'Yıldız Anaokulu'), { wrapper: buildWrapper() });

    act(() => {
      result.current.indir('child-1', 'Zeynep Aydın');
    });

    await waitFor(() => expect(mockedToastError).toHaveBeenCalledWith(mapDataExportError(new Error('yetkisiz'))));
    expect(mockedOkuCocukVerisi).not.toHaveBeenCalled();
    expect(mockedFrom).not.toHaveBeenCalled();
    expect(mockedCocukPaketiUret).not.toHaveBeenCalled();
    expect(mockedWorkbookIndir).not.toHaveBeenCalled();
    expect(mockedToastSuccess).not.toHaveBeenCalled();
  });

  it('başarılı yol: denetim önce, sonra okuma, üretim ve slug’lı dosya adıyla indirme', async () => {
    const sira: string[] = [];
    mockedLogCocukExport.mockImplementation(async () => {
      sira.push('log');
    });
    mockedOkuCocukVerisi.mockImplementation(async () => {
      sira.push('oku');
      return COCUK_VERISI;
    });
    const { result } = renderHook(() => useCocukPaketi('org-1', 'Yıldız Anaokulu'), { wrapper: buildWrapper() });

    act(() => {
      result.current.indir('child-1', 'Zeynep Aydın');
    });

    await waitFor(() => expect(mockedToastSuccess).toHaveBeenCalledWith(DATA_EXPORT_METIN.cocukPaketi.basari));
    expect(sira).toEqual(['log', 'oku']);
    expect(mockedLogCocukExport).toHaveBeenCalledWith({ organizationId: 'org-1', childId: 'child-1' });
    expect(mockedOkuCocukVerisi).toHaveBeenCalledWith('org-1', 'child-1');
    expect(mockedCocukPaketiUret).toHaveBeenCalledWith(
      COCUK_VERISI,
      expect.objectContaining({ okulAdi: 'Yıldız Anaokulu', cocukAdi: 'Zeynep Aydın' }),
    );
    expect(mockedWorkbookIndir).toHaveBeenCalledWith(
      SAHTE_WORKBOOK,
      DATA_EXPORT_METIN.cocukPaketi.dosyaAdi(dosyaAdiSlugla('Zeynep Aydın')),
    );
    expect(DATA_EXPORT_METIN.cocukPaketi.dosyaAdi(dosyaAdiSlugla('Zeynep Aydın'))).toBe(
      'cocuk-veri-paketi_zeynep-aydin',
    );
  });

  it('okuma hatası dosya üretmez ve hata gösterir', async () => {
    mockedLogCocukExport.mockResolvedValue(undefined);
    mockedOkuCocukVerisi.mockRejectedValue(new Error('bulunamadi'));
    const { result } = renderHook(() => useCocukPaketi('org-1', 'Yıldız Anaokulu'), { wrapper: buildWrapper() });

    act(() => {
      result.current.indir('child-1', 'Zeynep Aydın');
    });

    await waitFor(() => expect(mockedToastError).toHaveBeenCalledWith(DATA_EXPORT_METIN.hatalar.bulunamadi));
    expect(mockedCocukPaketiUret).not.toHaveBeenCalled();
    expect(mockedWorkbookIndir).not.toHaveBeenCalled();
  });
});

// Y6-7 envanter 9 — disk şifrelemesi açık değilken öğrenci veri paketi sağlık okunmadan iner ve "sağlık bölümü
// eklenmedi" bildirimi çıkar. Köprü yoksa (tarayıcı) davranış değişmez (yukarıdaki testler).
describe('useCocukPaketi — sağlık kilidi (Y6-7)', () => {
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

  it('envanter 9: kilitliyken sağlık atlanarak okunur, paket iner ve "sağlık bölümü eklenmedi" bildirimi çıkar', async () => {
    sahteKopru({ durum: 'kilitli', neden: 'kapali' });
    mockedLogCocukExport.mockResolvedValue(undefined);
    const { result } = renderHook(() => useCocukPaketi('org-1', 'Yıldız Anaokulu'), { wrapper: buildWrapper() });
    await waitFor(() => expect(result.current.saglikKilitli).toBe(true));

    act(() => {
      result.current.indir('child-1', 'Zeynep Aydın');
    });

    await waitFor(() => expect(mockedToastSuccess).toHaveBeenCalledWith(DATA_EXPORT_METIN.cocukPaketi.basari));
    expect(mockedOkuCocukVerisi).toHaveBeenCalledWith('org-1', 'child-1', { saglikAtla: true });
    expect(mockedCocukPaketiUret).toHaveBeenCalledWith(
      COCUK_VERISI,
      expect.objectContaining({ okulAdi: 'Yıldız Anaokulu', cocukAdi: 'Zeynep Aydın' }),
      { saglikAtla: true },
    );
    expect(mockedWorkbookIndir).toHaveBeenCalled();
    expect(vi.mocked(toast.info)).toHaveBeenCalledWith(MASAUSTU_METIN.diskSifreleme.saglikEklenmedi);
  });

  it('şifreleme açıkken sağlık okunur ve bildirim çıkmaz', async () => {
    sahteKopru({ durum: 'acik' });
    mockedLogCocukExport.mockResolvedValue(undefined);
    const { result } = renderHook(() => useCocukPaketi('org-1', 'Yıldız Anaokulu'), { wrapper: buildWrapper() });
    await waitFor(() => expect(window.ilkadim?.diskSifreleme).toHaveBeenCalled());
    await act(async () => {});

    act(() => {
      result.current.indir('child-1', 'Zeynep Aydın');
    });

    await waitFor(() => expect(mockedToastSuccess).toHaveBeenCalled());
    expect(result.current.saglikKilitli).toBe(false);
    expect(mockedOkuCocukVerisi).toHaveBeenCalledWith('org-1', 'child-1');
    expect(mockedCocukPaketiUret).toHaveBeenCalledWith(
      COCUK_VERISI,
      expect.objectContaining({ okulAdi: 'Yıldız Anaokulu', cocukAdi: 'Zeynep Aydın' }),
    );
    expect(vi.mocked(toast.info)).not.toHaveBeenCalled();
  });
});
