// apps/web/tests/features/data-export/use-personel-paketi.test.tsx —
// G69-C/B Görev 2(f) (Sonnet-B). `usePersonelPaketi`in fail-closed sırası
// (logStaffExport → okuPersonelVerisi → personelPaketiUret → indirme).
// Y5-3b: kendi-kayıt kancası ve üç testi kaynakla birlikte kalktı.
// use-cari-yil.test.tsx / use-devir.test.tsx İLE AYNI kanonik kalıp:
// api.ts/uret.ts importOriginal ile KISMEN mock'lanır, toast modülü TAMAMEN
// sahte, `lib/excel` yalnız `workbookIndir` mock'lanır.
import { describe, it, expect, vi, beforeEach } from 'vitest';
import { renderHook, waitFor, act } from '@testing-library/react';
import { QueryClientProvider } from '@tanstack/react-query';
import type { ReactNode } from 'react';
import type { Workbook } from 'exceljs';
import { createQueryClient } from '../../../src/lib/query';
import type { PersonelVerisi } from '../../../src/features/data-export/tipler';

vi.mock('../../../src/features/data-export/api', async (ithalAt) => ({
  ...(await ithalAt<typeof import('../../../src/features/data-export/api')>()),
  logStaffExport: vi.fn(),
  okuPersonelVerisi: vi.fn(),
}));

vi.mock('../../../src/features/data-export/uret', async (ithalAt) => ({
  ...(await ithalAt<typeof import('../../../src/features/data-export/uret')>()),
  personelPaketiUret: vi.fn(),
}));

vi.mock('../../../src/lib/excel', async (ithalAt) => ({
  ...(await ithalAt<typeof import('../../../src/lib/excel')>()),
  workbookIndir: vi.fn(),
}));

vi.mock('../../../src/components/ui/toast', () => ({ toast: { error: vi.fn(), success: vi.fn() } }));

// api.ts gerçek modülü `lib/supabase`i ithal eder; istemci bu testte hiç
// çağrılmaz (iki api işlevi yukarıda sahte) — en küçük sahte yeter.
vi.mock('../../../src/lib/supabase', () => ({ supabase: { from: vi.fn() } }));

import { logStaffExport, okuPersonelVerisi } from '../../../src/features/data-export/api';
import { personelPaketiUret, dosyaAdiSlugla } from '../../../src/features/data-export/uret';
import { workbookIndir } from '../../../src/lib/excel';
import { toast } from '../../../src/components/ui/toast';
import { DATA_EXPORT_METIN } from '../../../src/features/data-export/messages';
import { usePersonelPaketi } from '../../../src/features/data-export/use-personel-paketi';

const mockedLogStaffExport = vi.mocked(logStaffExport);
const mockedOkuPersonelVerisi = vi.mocked(okuPersonelVerisi);
const mockedPersonelPaketiUret = vi.mocked(personelPaketiUret);
const mockedWorkbookIndir = vi.mocked(workbookIndir);
const mockedToastError = vi.mocked(toast.error);
const mockedToastSuccess = vi.mocked(toast.success);

function buildWrapper() {
  const client = createQueryClient();
  return ({ children }: { children: ReactNode }) => (
    <QueryClientProvider client={client}>{children}</QueryClientProvider>
  );
}

const PERSONEL_VERISI: PersonelVerisi = {
  kimlik: { id: 'staff-1', name: 'Ayşe Yılmaz' },
  vardiya: [],
  izinler: [],
  sinifAtamalari: [],
};

const SAHTE_WORKBOOK = {} as unknown as Workbook;

beforeEach(() => {
  vi.resetAllMocks();
  mockedOkuPersonelVerisi.mockResolvedValue(PERSONEL_VERISI);
  mockedPersonelPaketiUret.mockResolvedValue({ workbook: SAHTE_WORKBOOK, json: '{"surum":1}' });
  mockedWorkbookIndir.mockResolvedValue(undefined);
});

describe('usePersonelPaketi', () => {
  it('logStaffExport reddi → okuPersonelVerisi ÇAĞRILMAZ, toast.error basılır', async () => {
    mockedLogStaffExport.mockRejectedValue(new Error('yetkisiz'));
    const { result } = renderHook(() => usePersonelPaketi('org-1', 'Yıldız Anaokulu'), { wrapper: buildWrapper() });

    act(() => {
      result.current.indir('staff-1', 'Ayşe Yılmaz', 'xlsx');
    });

    await waitFor(() => expect(mockedToastError).toHaveBeenCalled());
    expect(mockedOkuPersonelVerisi).not.toHaveBeenCalled();
    expect(mockedPersonelPaketiUret).not.toHaveBeenCalled();
    expect(mockedWorkbookIndir).not.toHaveBeenCalled();
  });

  it('xlsx yolu → workbookIndir doğru dosya adı gövdesiyle çağrılır', async () => {
    mockedLogStaffExport.mockResolvedValue(undefined);
    const { result } = renderHook(() => usePersonelPaketi('org-1', 'Yıldız Anaokulu'), { wrapper: buildWrapper() });

    act(() => {
      result.current.indir('staff-1', 'Ayşe Yılmaz', 'xlsx');
    });

    await waitFor(() => expect(mockedWorkbookIndir).toHaveBeenCalled());
    // G69 Dalga D-1 (F-4) — dosya adı artık Türkçe karakter/boşluk TAŞIMAZ
    // (dosyaAdiSlugla, uret.ts — GERÇEK fonksiyon, mock'lanmadı).
    expect(mockedWorkbookIndir).toHaveBeenCalledWith(
      SAHTE_WORKBOOK,
      DATA_EXPORT_METIN.personelPaketi.dosyaAdi(dosyaAdiSlugla('Ayşe Yılmaz')),
    );
    expect(mockedLogStaffExport).toHaveBeenCalledWith({ organizationId: 'org-1', staffId: 'staff-1' });
    expect(mockedOkuPersonelVerisi).toHaveBeenCalledWith('org-1', 'staff-1');
  });

  // G69 Dalga D-1 (F-1/F-2) — personelPaketiUret'e geçen kapak nesnesinde
  // personelAdi VAR (JSON'a değil, yalnız Kapak sayfasına gider) ve tarih
  // Türkçe okunur biçimde.
  it('personelPaketiUret’e geçen kapak nesnesinde personelAdi VAR ve tarih "dd.MM.yyyy HH:mm" desenine uyar', async () => {
    mockedLogStaffExport.mockResolvedValue(undefined);
    const { result } = renderHook(() => usePersonelPaketi('org-1', 'Yıldız Anaokulu'), { wrapper: buildWrapper() });

    act(() => {
      result.current.indir('staff-1', 'Ayşe Yılmaz', 'xlsx');
    });

    await waitFor(() => expect(mockedPersonelPaketiUret).toHaveBeenCalled());

    const kapakArg = mockedPersonelPaketiUret.mock.calls[0]?.[1];
    expect(kapakArg?.personelAdi).toBe('Ayşe Yılmaz');
    expect(kapakArg?.okulAdi).toBe('Yıldız Anaokulu');
    expect(kapakArg?.tarih).toMatch(/^\d{2}\.\d{2}\.\d{4} \d{2}:\d{2}$/);
  });

  it('json yolu → Blob indirilir (a.download .json ile biter), workbookIndir ÇAĞRILMAZ', async () => {
    mockedLogStaffExport.mockResolvedValue(undefined);
    const createUrlSpy = vi.spyOn(URL, 'createObjectURL').mockReturnValue('blob:sahte-url');
    const revokeUrlSpy = vi.spyOn(URL, 'revokeObjectURL').mockImplementation(() => {});
    const clickSpy = vi.spyOn(HTMLAnchorElement.prototype, 'click').mockImplementation(() => {});
    const { result } = renderHook(() => usePersonelPaketi('org-1', 'Yıldız Anaokulu'), { wrapper: buildWrapper() });

    act(() => {
      result.current.indir('staff-1', 'Ayşe Yılmaz', 'json');
    });

    await waitFor(() => expect(createUrlSpy).toHaveBeenCalled());
    expect(createUrlSpy.mock.calls[0]?.[0]).toBeInstanceOf(Blob);
    expect(mockedWorkbookIndir).not.toHaveBeenCalled();
    expect(clickSpy).toHaveBeenCalled();
    await waitFor(() => expect(revokeUrlSpy).toHaveBeenCalledWith('blob:sahte-url'));
  });

  it('başarı → toast.success(personelPaketi.basari)', async () => {
    mockedLogStaffExport.mockResolvedValue(undefined);
    const { result } = renderHook(() => usePersonelPaketi('org-1', 'Yıldız Anaokulu'), { wrapper: buildWrapper() });

    act(() => {
      result.current.indir('staff-1', 'Ayşe Yılmaz', 'xlsx');
    });

    await waitFor(() => expect(mockedToastSuccess).toHaveBeenCalledWith(DATA_EXPORT_METIN.personelPaketi.basari));
  });

  it('indiriliyor ∧ aktifStaffId yalnız tıklanan satır için doludur (satır kilidi)', async () => {
    mockedLogStaffExport.mockReturnValue(new Promise(() => {})); // hiç çözülmez
    const { result } = renderHook(() => usePersonelPaketi('org-1', 'Yıldız Anaokulu'), { wrapper: buildWrapper() });

    expect(result.current.indiriliyor).toBe(false);
    expect(result.current.aktifStaffId).toBeNull();

    act(() => {
      result.current.indir('staff-1', 'Ayşe Yılmaz', 'xlsx');
    });

    await waitFor(() => expect(result.current.indiriliyor).toBe(true));
    expect(result.current.aktifStaffId).toBe('staff-1');
  });
});
