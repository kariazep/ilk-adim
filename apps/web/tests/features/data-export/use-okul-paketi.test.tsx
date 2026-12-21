// apps/web/tests/features/data-export/use-okul-paketi.test.tsx — G69-C Görev
// 1 (Sonnet-A). `useOkulPaketi`in durum makinesi: indirmenin mutlu yolu,
// fail-closed indirme sırası (K4 — log ÖNCE, hata → hiçbir okuma/
// üretim/indirme), ilerleme (PAKETLER katalog sırası), iptal (AbortError
// sessiz), hassas.tckn birleştirme, boş seçim.
//
// Kanonik kısmi mock kalıbı (görev kartı adım 8 AYNEN) — `api.ts`/`uret.ts`/
// `lib/excel.ts`in GERÇEK (mock'lanmamış) fonksiyonları (`mapDataExportError`,
// `duzlestir`, `sayfaEkle`...) importOriginal ile KORUNUR, yalnız ağ/DOM yan
// etkili beş fonksiyon taklit edilir. `paketler.ts` (PAKETLER/PAKET_KIMLIKLERI)
// GERÇEK kalır — Sonnet-B'nin Dalga B'de yazdığı katalog testin kendisidir
// (ilerleme sırası testi bu kataloğu okur).
import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { renderHook, waitFor, act } from '@testing-library/react';
import type { DiskSifrelemeDurumu, IlkadimKoprusu } from '@shared/masaustu-kopru';
import type { Workbook } from 'exceljs';

vi.mock('../../../src/features/data-export/api', async (ithalAt) => ({
  ...(await ithalAt<typeof import('../../../src/features/data-export/api')>()),
  logOrganizationExport: vi.fn(),
  fetchOrganizationPii: vi.fn(),
  okuTablo: vi.fn(),
  okuSaglikRoster: vi.fn(),
}));

vi.mock('../../../src/features/data-export/uret', async (ithalAt) => ({
  ...(await ithalAt<typeof import('../../../src/features/data-export/uret')>()),
  okulPaketiUret: vi.fn(),
}));

vi.mock('../../../src/lib/excel', async (ithalAt) => ({
  ...(await ithalAt<typeof import('../../../src/lib/excel')>()),
  workbookIndir: vi.fn(),
}));

vi.mock('../../../src/components/ui/toast', () => ({ toast: { error: vi.fn(), success: vi.fn() } }));

import { logOrganizationExport, fetchOrganizationPii, okuTablo, okuSaglikRoster } from '../../../src/features/data-export/api';
import { okulPaketiUret, dosyaAdiSlugla } from '../../../src/features/data-export/uret';
import { workbookIndir } from '../../../src/lib/excel';
import { toast } from '../../../src/components/ui/toast';
import { DATA_EXPORT_METIN, mapDataExportError } from '../../../src/features/data-export/messages';
import { PAKETLER, PAKET_KIMLIKLERI } from '../../../src/features/data-export/paketler';
import { useOkulPaketi } from '../../../src/features/data-export/use-okul-paketi';

const mockedLogOrganizationExport = vi.mocked(logOrganizationExport);
const mockedFetchOrganizationPii = vi.mocked(fetchOrganizationPii);
const mockedOkuTablo = vi.mocked(okuTablo);
const mockedOkuSaglikRoster = vi.mocked(okuSaglikRoster);
const mockedOkulPaketiUret = vi.mocked(okulPaketiUret);
const mockedWorkbookIndir = vi.mocked(workbookIndir);
const mockedToastError = vi.mocked(toast.error);
const mockedToastSuccess = vi.mocked(toast.success);

const SAHTE_WORKBOOK = {} as Workbook;

function hazirla() {
  const { result } = renderHook(() => useOkulPaketi('org-1', 'Yıldız Anaokulu', 'Ayşe Kurucu'));
  return result;
}

beforeEach(() => {
  vi.resetAllMocks();
  mockedOkuTablo.mockResolvedValue([]);
  mockedOkuSaglikRoster.mockResolvedValue([]);
  mockedFetchOrganizationPii.mockResolvedValue({ guardians: [], drivers: [] });
  mockedOkulPaketiUret.mockResolvedValue(SAHTE_WORKBOOK);
  mockedWorkbookIndir.mockResolvedValue(undefined);
  mockedLogOrganizationExport.mockResolvedValue(undefined);
});

describe('useOkulPaketi — indirmenin mutlu yolu', () => {
  it('varsayılan seçimle indirebilir=true; indir() logOrganizationExport BİR KEZ, doğru argümanlarla çağırır', async () => {
    const result = hazirla();

    expect(result.current.indirebilir).toBe(true);

    act(() => {
      result.current.indir();
    });

    await waitFor(() => expect(result.current.indiriliyor).toBe(false));

    expect(mockedLogOrganizationExport).toHaveBeenCalledTimes(1);
    expect(mockedLogOrganizationExport).toHaveBeenCalledWith({
      organizationId: 'org-1',
      paketler: [...PAKET_KIMLIKLERI],
      hassas: { tckn: false, saglik: false },
    });
  });
});

describe('useOkulPaketi — fail-closed sıra (K4)', () => {
  it('logOrganizationExport reddedilirse okuTablo/workbookIndir ÇAĞRILMAZ, tek toast.error mapDataExportError çıktısıyla', async () => {
    const hata = new Error('yetkisiz');
    mockedLogOrganizationExport.mockRejectedValue(hata);
    const result = hazirla();

    act(() => {
      result.current.indir();
    });

    await waitFor(() => expect(result.current.indiriliyor).toBe(false));

    expect(mockedOkuTablo).not.toHaveBeenCalled();
    expect(mockedWorkbookIndir).not.toHaveBeenCalled();
    expect(mockedToastError).toHaveBeenCalledTimes(1);
    expect(mockedToastError).toHaveBeenCalledWith(mapDataExportError(hata));
    expect(mockedToastError).toHaveBeenCalledWith(DATA_EXPORT_METIN.hatalar.yetkisiz);
  });

  it('seçim boşken indir() → toast.error(hicPaketSecilmedi), logOrganizationExport HİÇ ÇAĞRILMAZ', async () => {
    const result = hazirla();

    act(() => {
      result.current.secimGuncelle({ paketler: [], hassas: { tckn: false, saglik: false } });
    });
    act(() => {
      result.current.indir();
    });

    expect(mockedToastError).toHaveBeenCalledWith(DATA_EXPORT_METIN.okulPaketi.hicPaketSecilmedi);
    expect(mockedLogOrganizationExport).not.toHaveBeenCalled();
    expect(mockedOkuTablo).not.toHaveBeenCalled();
  });
});

describe('useOkulPaketi — ilerleme sırası (PAKETLER katalog sırası)', () => {
  it('okuTablo çağrı sırası, kullanıcının seçim sırası DEĞİL, PAKETLER katalog sırasını izler', async () => {
    const result = hazirla();

    // Bilinçli TERS seçim sırası — katalogda 'ogrenciler' 'siniflar'dan ÖNCE.
    act(() => {
      result.current.secimGuncelle({ paketler: ['siniflar', 'ogrenciler'], hassas: { tckn: false, saglik: false } });
    });
    act(() => {
      result.current.indir();
    });

    await waitFor(() => expect(result.current.indiriliyor).toBe(false));

    const beklenenTablolar = PAKETLER.filter((p) => p.kimlik === 'ogrenciler' || p.kimlik === 'siniflar').flatMap((p) =>
      p.sayfalar.map((s) => s.tablo),
    );
    const gercekTablolar = mockedOkuTablo.mock.calls.map(([arg]) => arg.tablo);
    expect(gercekTablolar).toEqual(beklenenTablolar);
  });
});

describe('useOkulPaketi — hassas.tckn birleştirme', () => {
  it('hassas.tckn açık + onaylı → fetchOrganizationPii çağrılır', async () => {
    const result = hazirla();

    act(() => {
      result.current.secimGuncelle({ paketler: ['veliler'], hassas: { tckn: true, saglik: false } });
    });
    act(() => {
      result.current.hassasOnayGuncelle(true);
    });
    act(() => {
      result.current.indir();
    });

    await waitFor(() => expect(result.current.indiriliyor).toBe(false));

    expect(mockedFetchOrganizationPii).toHaveBeenCalledTimes(1);
    expect(mockedFetchOrganizationPii).toHaveBeenCalledWith('org-1');
  });

  it('hassas.tckn kapalıyken fetchOrganizationPii ÇAĞRILMAZ', async () => {
    const result = hazirla();

    act(() => {
      result.current.secimGuncelle({ paketler: ['veliler'], hassas: { tckn: false, saglik: false } });
    });
    act(() => {
      result.current.indir();
    });

    await waitFor(() => expect(result.current.indiriliyor).toBe(false));

    expect(mockedFetchOrganizationPii).not.toHaveBeenCalled();
  });
});

describe('useOkulPaketi — iptal', () => {
  it('iptal() sonrası workbookIndir/toast.error ÇAĞRILMAZ (AbortError sessiz)', async () => {
    // okuTablo askıda kalır, YALNIZ signal abort edilince AbortError ile reddeder
    // (gerçek fetch/undici davranışının taklidi — hook başlığı yorumu).
    mockedOkuTablo.mockImplementation(
      ({ signal }) =>
        new Promise((_resolve, reject) => {
          const reddet = () => reject(new DOMException('The operation was aborted.', 'AbortError'));
          if (signal?.aborted) reddet();
          else signal?.addEventListener('abort', reddet);
        }),
    );
    const result = hazirla();

    act(() => {
      result.current.secimGuncelle({ paketler: ['veliler'], hassas: { tckn: false, saglik: false } });
    });
    act(() => {
      result.current.indir();
    });

    expect(result.current.indiriliyor).toBe(true);
    await waitFor(() => expect(mockedOkuTablo).toHaveBeenCalled());

    act(() => {
      result.current.iptal();
    });

    await waitFor(() => expect(result.current.indiriliyor).toBe(false));

    expect(result.current.ilerleme).toBeNull();
    expect(mockedWorkbookIndir).not.toHaveBeenCalled();
    expect(mockedToastError).not.toHaveBeenCalled();
    expect(mockedToastSuccess).not.toHaveBeenCalled();
  });

  // G69 Dalga F-1 (rapor 70 §5 #2) — okuSaglikRoster de artık `controller.
  // signal` taşır (okuTablo İLE AYNI iptal-edilebilirlik); roster askıdayken
  // iptal edilirse AYNI sessiz-iptal yolu izlenir, `okulPaketiUret`/indirme
  // ÇAĞRILMAZ.
  it('roster askıdayken iptal() → AbortError sessiz, okulPaketiUret/indirme ÇAĞRILMAZ, indiriliyor=false', async () => {
    mockedOkuSaglikRoster.mockImplementation(
      (_orgId, signal) =>
        new Promise((_resolve, reject) => {
          const reddet = () => reject(new DOMException('The operation was aborted.', 'AbortError'));
          if (signal?.aborted) reddet();
          else signal?.addEventListener('abort', reddet);
        }),
    );
    const result = hazirla();

    act(() => {
      result.current.secimGuncelle({ paketler: ['veliler'], hassas: { tckn: false, saglik: true } });
    });
    act(() => {
      result.current.hassasOnayGuncelle(true);
    });
    act(() => {
      result.current.indir();
    });

    expect(result.current.indiriliyor).toBe(true);
    await waitFor(() => expect(mockedOkuSaglikRoster).toHaveBeenCalled());
    expect(mockedOkuSaglikRoster).toHaveBeenCalledWith('org-1', expect.any(AbortSignal));

    act(() => {
      result.current.iptal();
    });

    await waitFor(() => expect(result.current.indiriliyor).toBe(false));

    expect(result.current.ilerleme).toBeNull();
    expect(mockedOkulPaketiUret).not.toHaveBeenCalled();
    expect(mockedWorkbookIndir).not.toHaveBeenCalled();
    expect(mockedToastError).not.toHaveBeenCalled();
    expect(mockedToastSuccess).not.toHaveBeenCalled();
  });
});

describe('useOkulPaketi — başarı yolu', () => {
  it('workbookIndir doğru dosya adı gövdesiyle çağrılır + toast.success(basari)', async () => {
    const result = hazirla();

    act(() => {
      result.current.secimGuncelle({ paketler: ['veliler'], hassas: { tckn: false, saglik: false } });
    });
    act(() => {
      result.current.indir();
    });

    await waitFor(() => expect(result.current.indiriliyor).toBe(false));

    expect(mockedOkulPaketiUret).toHaveBeenCalledTimes(1);
    expect(mockedWorkbookIndir).toHaveBeenCalledTimes(1);
    // G69 Dalga D-1 (F-4) — dosya adı artık Türkçe karakter/boşluk TAŞIMAZ
    // (dosyaAdiSlugla, uret.ts — GERÇEK fonksiyon, mock'lanmadı).
    expect(mockedWorkbookIndir).toHaveBeenCalledWith(
      SAHTE_WORKBOOK,
      DATA_EXPORT_METIN.okulPaketi.dosyaAdi(dosyaAdiSlugla('Yıldız Anaokulu')),
    );
    expect(mockedToastSuccess).toHaveBeenCalledWith(DATA_EXPORT_METIN.okulPaketi.basari);
  });

  // G69 Dalga D-1 (F-2) — Kapak 'Tarih' artık ham ISO DEĞİL, Türkçe okunur
  // biçim ('dd.MM.yyyy HH:mm' — date-fns).
  it('okulPaketiUret’e geçen kapak.tarih "dd.MM.yyyy HH:mm" desenine uyar', async () => {
    const result = hazirla();

    act(() => {
      result.current.secimGuncelle({ paketler: ['veliler'], hassas: { tckn: false, saglik: false } });
    });
    act(() => {
      result.current.indir();
    });

    await waitFor(() => expect(result.current.indiriliyor).toBe(false));

    const kapakArg = mockedOkulPaketiUret.mock.calls[0]?.[3];
    expect(kapakArg?.tarih).toMatch(/^\d{2}\.\d{2}\.\d{4} \d{2}:\d{2}$/);
  });
});

describe('useOkulPaketi — hassasOnay sıfırlanması', () => {
  it('hassas kutular KAPANINCA hassasOnay otomatik sıfırlanır (görev kartı ADIM 8)', async () => {
    const result = hazirla();

    act(() => {
      result.current.secimGuncelle({ paketler: ['veliler'], hassas: { tckn: true, saglik: false } });
    });
    act(() => {
      result.current.hassasOnayGuncelle(true);
    });
    expect(result.current.hassasOnay).toBe(true);

    act(() => {
      result.current.secimGuncelle({ paketler: ['veliler'], hassas: { tckn: false, saglik: false } });
    });

    expect(result.current.hassasOnay).toBe(false);
  });
});

describe('useOkulPaketi — beforeunload dinleyicisi', () => {
  it('YALNIZ indiriliyor İKEN window.addEventListener("beforeunload", …) kurulur; bitince kaldırılır', async () => {
    const addSpy = vi.spyOn(window, 'addEventListener');
    const removeSpy = vi.spyOn(window, 'removeEventListener');
    try {
      const result = hazirla();

      expect(addSpy).not.toHaveBeenCalledWith('beforeunload', expect.any(Function));

      act(() => {
        result.current.secimGuncelle({ paketler: ['veliler'], hassas: { tckn: false, saglik: false } });
      });
      act(() => {
        result.current.indir();
      });

      expect(addSpy).toHaveBeenCalledWith('beforeunload', expect.any(Function));

      await waitFor(() => expect(result.current.indiriliyor).toBe(false));

      expect(removeSpy).toHaveBeenCalledWith('beforeunload', expect.any(Function));
    } finally {
      addSpy.mockRestore();
      removeSpy.mockRestore();
    }
  });
});

// Y6-7 kartı K-Y6-20 envanter 8, G8 — masaüstünde disk şifrelemesi açık değilken "Sağlık" seçeneği işaretlenemez:
// seçim işaretli olsa bile paket sağlık sayfaları olmadan iner (sağlık okuması HİÇ yapılmaz); paketin geri kalanı iner.
describe('useOkulPaketi — sağlık kilidi (Y6-7)', () => {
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

  it('envanter 8: kilitliyken saglikKilitli=true; sağlık seçili olsa bile sağlık okunmaz, paketin geri kalanı iner', async () => {
    sahteKopru({ durum: 'kilitli', neden: 'kapali' });
    const result = hazirla();
    await waitFor(() => expect(result.current.saglikKilitli).toBe(true));

    act(() => {
      result.current.secimGuncelle({ paketler: ['veliler'], hassas: { tckn: false, saglik: true } });
    });
    expect(result.current.secim.hassas.saglik).toBe(false);
    expect(result.current.hassasAcik).toBe(false);
    act(() => {
      result.current.indir();
    });
    await waitFor(() => expect(result.current.indiriliyor).toBe(false));

    expect(mockedOkuSaglikRoster).not.toHaveBeenCalled();
    expect(mockedLogOrganizationExport).toHaveBeenCalledWith({
      organizationId: 'org-1',
      paketler: ['veliler'],
      hassas: { tckn: false, saglik: false },
    });
    expect(mockedOkuTablo).toHaveBeenCalled();
    expect(mockedWorkbookIndir).toHaveBeenCalledTimes(1);
  });

  it('köprü yokken (tarayıcı) saglikKilitli=false ve sağlık seçimi korunur', () => {
    const result = hazirla();
    expect(result.current.saglikKilitli).toBe(false);
    act(() => {
      result.current.secimGuncelle({ paketler: ['veliler'], hassas: { tckn: false, saglik: true } });
    });
    expect(result.current.secim.hassas.saglik).toBe(true);
  });

  it('kilit kalkınca sağlık seçeneği yeniden kullanılır', async () => {
    const kopru = sahteKopru({ durum: 'kilitli', neden: 'kapali' });
    const result = hazirla();
    await waitFor(() => expect(result.current.saglikKilitli).toBe(true));
    kopru.degistir({ durum: 'acik' });
    act(() => {
      window.dispatchEvent(new Event('focus'));
    });
    await waitFor(() => expect(result.current.saglikKilitli).toBe(false));
    act(() => {
      result.current.secimGuncelle({ paketler: ['veliler'], hassas: { tckn: false, saglik: true } });
    });
    expect(result.current.secim.hassas.saglik).toBe(true);
  });
});
