// apps/web/tests/features/kayit-formu-modal.test.tsx
// G46 Dalga D Görev D2 (Adım 1) — `KayitFormuModal` (features/registration-
// forms/components/kayit-formu-modal.tsx) bekçisi. Kalıp `tests/print-
// alanlari.test.tsx` (print alanı yalnız `window.print` mock'unun İÇİNDEN
// sorgulanır) + `tests/routes/children-detail.test.tsx` (importOriginal
// kısmi-mock). Fikstürler `./registration-forms-fixtures` (Dalga C2, bu
// dosyanın da tükettiği ORTAK üretici — plan Görev D2'nin "Arayüzler — Consumes" maddesi).
//
// Sonnet-A ile PARALEL yazıldı: bu dosya D1'in ÜRETTİĞİ arayüz sözleşmesine
// (görev kartı `arayuzler`) karşı yazıldı, gerçek bileşene karşı KOŞULDU
// (rapora bkz.).
import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { act, render, screen, within, waitFor } from '@testing-library/react';
import type { DiskSifrelemeDurumu, IlkadimKoprusu } from '@shared/masaustu-kopru';
import userEvent from '@testing-library/user-event';
import { QueryClientProvider } from '@tanstack/react-query';

vi.mock('../../src/features/registration-forms/api', async (importOriginal) => {
  const actual = await importOriginal<typeof import('../../src/features/registration-forms/api')>();
  return { ...actual, fetchRegistrationFormData: vi.fn(), logGuardianTcknView: vi.fn() };
});
vi.mock('../../src/features/documents/api', async (importOriginal) => {
  const actual = await importOriginal<typeof import('../../src/features/documents/api')>();
  return { ...actual, setChildDocument: vi.fn(), generateDocumentPdf: vi.fn(), signGeneratedDocumentView: vi.fn() };
});
vi.mock('../../src/features/communication/api', () => ({ logCommunication: vi.fn() }));

import { fetchRegistrationFormData, logGuardianTcknView } from '../../src/features/registration-forms/api';
import {
  setChildDocument,
  generateDocumentPdf,
  signGeneratedDocumentView,
  documentKeys,
} from '../../src/features/documents/api';
import { logCommunication } from '../../src/features/communication/api';
import {
  KayitFormuModal,
  type KayitFormuModalProps,
} from '../../src/features/registration-forms/components/kayit-formu-modal';
import { REGISTRATION_FORMS_METIN, EK1_SURUM } from '../../src/features/registration-forms/messages';
import { createQueryClient } from '../../src/lib/query';
import { Toaster } from '../../src/components/ui/toast';
import { UI_METIN } from '../../src/components/ui/messages';
import { kayitFormuVerisi, kayitFormuCocuk, kayitFormuVeli } from './registration-forms-fixtures';

const mockedFetchRegistrationFormData = vi.mocked(fetchRegistrationFormData);
const mockedLogGuardianTcknView = vi.mocked(logGuardianTcknView);
const mockedSetChildDocument = vi.mocked(setChildDocument);
const mockedLogCommunication = vi.mocked(logCommunication);
const mockedGenerateDocumentPdf = vi.mocked(generateDocumentPdf);
const mockedSignGeneratedDocumentView = vi.mocked(signGeneratedDocumentView);

const M = REGISTRATION_FORMS_METIN.modal;

const DEFAULT_PROPS: Omit<KayitFormuModalProps, 'onOpenChange'> = {
  open: true,
  orgId: 'org-1',
  childId: 'c1',
  cocukAdi: 'Elif Demir',
  baslangicTuru: 'acil-durum-formu',
};

function renderModal(overrides: Partial<KayitFormuModalProps> = {}, queryClient = createQueryClient()) {
  const onOpenChange = vi.fn();
  const props: KayitFormuModalProps = { ...DEFAULT_PROPS, onOpenChange, ...overrides };
  const utils = render(
    <QueryClientProvider client={queryClient}>
      <Toaster />
      <KayitFormuModal {...props} />
    </QueryClientProvider>,
  );
  return { ...utils, onOpenChange, queryClient };
}

function onizlemeKutusu(): HTMLElement {
  return screen.getByTestId('kayit-formu-onizleme');
}

beforeEach(() => {
  vi.resetAllMocks();
});

afterEach(() => {
  vi.restoreAllMocks();
});

// (a) yükleniyor → skeleton, hazır → `kayit-formu-onizleme` içinde `ek1-form`.
describe('KayitFormuModal — yükleniyor/hazır (a)', () => {
  it('sorgu beklemedeyken iskelet gösterir; ek1-form HENÜZ DOM\'da yok', () => {
    mockedFetchRegistrationFormData.mockReturnValue(new Promise(() => {})); // hiç çözülmez
    renderModal();

    // Dialog içeriği Radix Portal ile document.body'ye taşınır — render()'ın
    // döndürdüğü `container` (kök div) BUNU KAPSAMAZ; bu yüzden `screen`
    // üzerinden bulunan onizleme düğümünün KENDİSİ sorgulanır.
    expect(within(onizlemeKutusu()).queryByTestId('ek1-form')).not.toBeInTheDocument();
    expect(onizlemeKutusu().querySelector('.animate-pulse')).toBeInTheDocument();
  });

  it('veri gelince kayit-formu-onizleme İÇİNDE ek1-form render edilir', async () => {
    mockedFetchRegistrationFormData.mockResolvedValue(kayitFormuVerisi());
    renderModal();

    await within(onizlemeKutusu()).findByTestId('ek1-form');
  });
});

// (b) hata → REGISTRATION_FORMS_METIN.hatalar.bulunamadi + Tekrar dene.
describe('KayitFormuModal — hata (b)', () => {
  it('Error("bulunamadi") ile reddedince hata metni + Tekrar dene düğmesi gösterir', async () => {
    mockedFetchRegistrationFormData.mockRejectedValue(new Error('bulunamadi'));
    renderModal();

    expect(
      await screen.findByText(REGISTRATION_FORMS_METIN.hatalar.bulunamadi, {}, { timeout: 3000 }),
    ).toBeInTheDocument();
    expect(screen.getByRole('button', { name: M.hata.tekrarDene })).toBeInTheDocument();
  });
});

// (c) sekme sayısı — sözleşme sekmesi her zaman vardır.
describe('KayitFormuModal — sözleşme sekmesi görünürlüğü (c)', () => {
  it('3 sekme (sözleşme dahil)', async () => {
    mockedFetchRegistrationFormData.mockResolvedValue(kayitFormuVerisi());
    renderModal();

    await within(onizlemeKutusu()).findByTestId('ek1-form');
    expect(screen.getAllByRole('tab')).toHaveLength(3);
  });
});

// (d) sekme değişimi → fetchRegistrationFormData YENİ türle çağrılır.
describe('KayitFormuModal — sekme değişimi yeniden sorgular (d)', () => {
  it('ÖBF sekmesine tıklayınca fetchRegistrationFormData ogrenci-bilgi-formu ile çağrılır', async () => {
    mockedFetchRegistrationFormData.mockResolvedValue(kayitFormuVerisi());
    const user = userEvent.setup();
    renderModal();

    await within(onizlemeKutusu()).findByTestId('ek1-form');
    mockedFetchRegistrationFormData.mockResolvedValue(kayitFormuVerisi({ form: 'ogrenci-bilgi-formu' }));

    await user.click(screen.getByRole('tab', { name: REGISTRATION_FORMS_METIN.turKisa['ogrenci-bilgi-formu'] }));

    await waitFor(() =>
      expect(mockedFetchRegistrationFormData).toHaveBeenCalledWith('org-1', 'ogrenci-bilgi-formu', ['c1']),
    );
  });
});

// (e)+(f) Yazdır → printSpy + logCommunication + print alanı yalnız o an DOM'da.
describe('KayitFormuModal — Yazdır (e, f)', () => {
  it('Yazdır tıklanınca window.print 1 kez çağrılır, logCommunication doğru argümanlarla çağrılır; print alanı yalnız o an DOM\'da', async () => {
    mockedFetchRegistrationFormData.mockResolvedValue(kayitFormuVerisi());
    mockedLogCommunication.mockResolvedValue('log-1');
    const printSpy = vi.spyOn(window, 'print').mockImplementation(() => {
      // print-alanlari.test.tsx kalıbı — effect print alanını commit ettiği
      // ANDA window.print() çağrılır; state HENÜZ sıfırlanmadı.
      expect(screen.getByTestId('kayit-formu-yazdirma')).toBeInTheDocument();
    });
    const user = userEvent.setup();
    renderModal();

    await within(onizlemeKutusu()).findByTestId('ek1-form');
    await user.click(screen.getByRole('button', { name: M.yazdir }));

    expect(printSpy).toHaveBeenCalledTimes(1);
    expect(mockedLogCommunication).toHaveBeenCalledWith(
      'org-1',
      'kayit_belgesi',
      'yazdirildi',
      M.logBaslik(REGISTRATION_FORMS_METIN.tur['acil-durum-formu']),
      M.logHedef(EK1_SURUM),
      1,
    );
    // Yazdırma bitince (state sıfırlandıktan sonra) print alanı tekrar kalkar.
    expect(screen.queryByTestId('kayit-formu-yazdirma')).not.toBeInTheDocument();
  });
});

// (g) Teslim düğmesi Yazdır öncesi disabled, sonrası enabled; tıkla → yazma + kapama.
describe('KayitFormuModal — Teslim (g)', () => {
  it('Teslim Yazdır ÖNCESİ disabled, SONRASI enabled; tıkla → setChildDocument çağrılır ve onOpenChange(false) tetiklenir', async () => {
    mockedFetchRegistrationFormData.mockResolvedValue(kayitFormuVerisi());
    mockedLogCommunication.mockResolvedValue('log-1');
    mockedSetChildDocument.mockResolvedValue(undefined);
    vi.spyOn(window, 'print').mockImplementation(() => {});
    const user = userEvent.setup();
    const { onOpenChange } = renderModal();

    await within(onizlemeKutusu()).findByTestId('ek1-form');
    expect(screen.getByRole('button', { name: M.teslim })).toBeDisabled();

    await user.click(screen.getByRole('button', { name: M.yazdir }));
    expect(screen.getByRole('button', { name: M.teslim })).toBeEnabled();

    await user.click(screen.getByRole('button', { name: M.teslim }));

    expect(mockedSetChildDocument).toHaveBeenCalledWith('org-1', 'c1', {
      docType: 'acil-durum-formu',
      durum: 'teslim_edildi',
    });
    await waitFor(() => expect(onOpenChange).toHaveBeenCalledWith(false));
  });
});

// (h) sözleşme + TCKN'li veli → logGuardianTcknView bir kez; TCKN'siz → hiç.
describe('KayitFormuModal — TCKN görüntüleme logu (h, E4)', () => {
  it('sözleşme verisinde TCKN\'li veli için logGuardianTcknView BİR KEZ çağrılır (rerender sonrası tekrar YOK)', async () => {
    const veliTcknli = kayitFormuVeli({ tckn: '12345678901' });
    mockedFetchRegistrationFormData.mockResolvedValue(
      kayitFormuVerisi({ form: 'veli-sozlesmesi', cocuklar: [kayitFormuCocuk({ veliler: [veliTcknli] })] }),
    );
    mockedLogGuardianTcknView.mockResolvedValue(undefined);
    const user = userEvent.setup();
    renderModal({ baslangicTuru: 'veli-sozlesmesi' });

    await within(onizlemeKutusu()).findByTestId('sozlesme-form');
    await waitFor(() => expect(mockedLogGuardianTcknView).toHaveBeenCalledTimes(1));
    expect(mockedLogGuardianTcknView).toHaveBeenCalledWith('org-1', 'veli-anne');

    // Elle alan güncellemesi VeliSozlesmesi'yi yeniden render eder — effect
    // `[veri, orgId]`e bağlı, `veri` referansı DEĞİŞMEDİĞİ için TEKRAR tetiklenmez.
    await user.type(screen.getByLabelText(REGISTRATION_FORMS_METIN.sozlesme.elle.ekNot), 'not');
    expect(mockedLogGuardianTcknView).toHaveBeenCalledTimes(1);
  });

  it('sözleşme verisinde TCKN\'siz veliler için logGuardianTcknView HİÇ çağrılmaz', async () => {
    const veliTcknsiz = kayitFormuVeli({ tckn: null });
    mockedFetchRegistrationFormData.mockResolvedValue(
      kayitFormuVerisi({ form: 'veli-sozlesmesi', cocuklar: [kayitFormuCocuk({ veliler: [veliTcknsiz] })] }),
    );
    renderModal({ baslangicTuru: 'veli-sozlesmesi' });

    await within(onizlemeKutusu()).findByTestId('sozlesme-form');
    expect(mockedLogGuardianTcknView).not.toHaveBeenCalled();
  });
});

// (i) G89-A (K5) — indirim/yemek/servis ELLE alanları KALKTI (Ödeme planı
// artık modelden dolar); yalnız "Ek not" kaldı, Yazdır ARTIK bu alanlar
// yüzünden HİÇ disabled OLMAZ (eski `elleGecerli` kapısı SÖKÜLDÜ). Bu blok
// ÖNCEKİ "yemek ücreti" geçerlilik testlerinin (disabled + elleHata) YERİNE
// geçer — B11 kabul ölçütü.
describe('KayitFormuModal — sözleşme elle alanı artık yalnız "Ek not" (i, G89-A K5)', () => {
  it('indirim/yemek/servis etiketleri YOK, yalnız "Ek not" etiketli TEK alan var', async () => {
    mockedFetchRegistrationFormData.mockResolvedValue(kayitFormuVerisi({ form: 'veli-sozlesmesi' }));
    renderModal({ baslangicTuru: 'veli-sozlesmesi' });

    await within(onizlemeKutusu()).findByTestId('sozlesme-form');

    expect(screen.queryByLabelText('İndirim açıklaması')).not.toBeInTheDocument();
    expect(screen.queryByLabelText('İndirim tutarı')).not.toBeInTheDocument();
    expect(screen.queryByLabelText('Yemek ücreti')).not.toBeInTheDocument();
    expect(screen.queryByLabelText('Servis ücreti')).not.toBeInTheDocument();
    expect(screen.getByLabelText(REGISTRATION_FORMS_METIN.sozlesme.elle.ekNot)).toBeInTheDocument();
  });

  it('"Ek not" alanına ne yazılırsa yazılsın Yazdır düğmesi HİÇ disabled olmaz (eski elleGecerli kapısı kalktı)', async () => {
    mockedFetchRegistrationFormData.mockResolvedValue(kayitFormuVerisi({ form: 'veli-sozlesmesi' }));
    const user = userEvent.setup();
    renderModal({ baslangicTuru: 'veli-sozlesmesi' });

    await within(onizlemeKutusu()).findByTestId('sozlesme-form');
    expect(screen.getByRole('button', { name: M.yazdir })).toBeEnabled();

    await user.type(screen.getByLabelText(REGISTRATION_FORMS_METIN.sozlesme.elle.ekNot), 'serbest herhangi bir metin 123 !!!');

    expect(screen.getByRole('button', { name: M.yazdir })).toBeEnabled();
  });
});

// (j) logCommunication reject → toast M.logHata, yazdırma YİNE gerçekleşmiş olur.
describe('KayitFormuModal — yazdırma logu hata-toleranslı (j)', () => {
  it('logCommunication reddedilirse toast M.logHata gösterir AMA window.print zaten çağrılmıştır', async () => {
    mockedFetchRegistrationFormData.mockResolvedValue(kayitFormuVerisi());
    mockedLogCommunication.mockRejectedValue(new Error('log-fail'));
    const printSpy = vi.spyOn(window, 'print').mockImplementation(() => {});
    const user = userEvent.setup();
    renderModal();

    await within(onizlemeKutusu()).findByTestId('ek1-form');
    await user.click(screen.getByRole('button', { name: M.yazdir }));

    expect(printSpy).toHaveBeenCalledTimes(1);
    expect(await screen.findByText(M.logHata)).toBeInTheDocument();
  });
});

// (k) rıza='yok' ÖBF → obf-riza-dipnot.
describe('KayitFormuModal — ÖBF sağlık rızası dipnotu (k)', () => {
  it('saglikRizaDurumu="yok" olan ÖBF önizlemesinde obf-riza-dipnot gösterir', async () => {
    mockedFetchRegistrationFormData.mockResolvedValue(
      kayitFormuVerisi({
        form: 'ogrenci-bilgi-formu',
        cocuklar: [kayitFormuCocuk({ saglikRizaDurumu: 'yok' })],
      }),
    );
    renderModal({ baslangicTuru: 'ogrenci-bilgi-formu' });

    await within(onizlemeKutusu()).findByTestId('obf-riza-dipnot');
  });
});

// (m) G89-D — "PDF üret ve kaydet" düğmesi. Yazdır ile AYNI disabled kapısı
// (!cocuk); ayrı bir mutasyon — teslim/yazdırma akışlarını ETKİLEMEZ.
describe('KayitFormuModal — "PDF üret ve kaydet" (m, G89-D)', () => {
  it('pdf-uret düğmesi VAR ve cocuk hazır olunca enabled', async () => {
    mockedFetchRegistrationFormData.mockResolvedValue(kayitFormuVerisi());
    renderModal();

    await within(onizlemeKutusu()).findByTestId('ek1-form');
    expect(screen.getByTestId('pdf-uret')).toBeEnabled();
  });

  it('cocuk henüz gelmediyse (sorgu beklemede) pdf-uret disabled', () => {
    mockedFetchRegistrationFormData.mockReturnValue(new Promise(() => {}));
    renderModal();

    expect(screen.getByTestId('pdf-uret')).toBeDisabled();
  });

  it('tıklayınca generateDocumentPdf(orgId, childId, tur) doğru tur ile çağrılır; başarı toast\'ı + documentKeys.generated invalidasyonu', async () => {
    mockedFetchRegistrationFormData.mockResolvedValue(kayitFormuVerisi());
    mockedGenerateDocumentPdf.mockResolvedValue({ id: 'doc-1', byteSize: 245000 });
    const queryClient = createQueryClient();
    const invalidateSpy = vi.spyOn(queryClient, 'invalidateQueries');
    const user = userEvent.setup();
    renderModal({}, queryClient);

    await within(onizlemeKutusu()).findByTestId('ek1-form');
    await user.click(screen.getByTestId('pdf-uret'));

    await waitFor(() => expect(mockedGenerateDocumentPdf).toHaveBeenCalledWith('org-1', 'c1', 'acil-durum-formu'));
    expect(await screen.findByText(M.pdf.basarili)).toBeInTheDocument();
    expect(invalidateSpy).toHaveBeenCalledWith({ queryKey: documentKeys.generated('org-1', 'c1') });
  });

  it('generateDocumentPdf reddedilirse toast.error gösterir; başarı toast\'ı YOK', async () => {
    mockedFetchRegistrationFormData.mockResolvedValue(kayitFormuVerisi());
    mockedGenerateDocumentPdf.mockRejectedValue(new Error('yetkisiz'));
    const user = userEvent.setup();
    renderModal();

    await within(onizlemeKutusu()).findByTestId('ek1-form');
    await user.click(screen.getByTestId('pdf-uret'));

    expect(await screen.findByText(REGISTRATION_FORMS_METIN.hatalar.yetkisiz)).toBeInTheDocument();
    expect(screen.queryByText(M.pdf.basarili)).not.toBeInTheDocument();
    expect(mockedSignGeneratedDocumentView).not.toHaveBeenCalled();
  });
});

// (n) G93-B-2 (C1) — sekmelerin ALTINDAKİ grid sarmalayıcı artık
// `sekmePanelOzellikleri('kayit-formu', tur)` yayar (dialog kapsamında —
// başka bir dialog/tablist bu testte YOK ama sözleşme AYNEN korunur).
describe('KayitFormuModal — sekme paneli (n, G93-B-2)', () => {
  it('EK-1 (varsayılan) panel sarmalayıcısı role=tabpanel + aria-labelledby taşır', async () => {
    mockedFetchRegistrationFormData.mockResolvedValue(kayitFormuVerisi());
    renderModal();

    await within(onizlemeKutusu()).findByTestId('ek1-form');
    const dialog = screen.getByRole('dialog');
    const secili = within(dialog).getByRole('tab', { selected: true });
    const panel = within(dialog).getByRole('tabpanel');
    expect(panel).toHaveAttribute('aria-labelledby', secili.id);
    expect(document.getElementById(secili.getAttribute('aria-controls')!)).toBe(panel);
  });
});

// (l) F-1 (audit 60 §4, Dalga F-1) — önizleme grid'i sözleşme DIŞI sekmelerde
// ikinci (aside) sütunu AYIRMAZ; sözleşme sekmesine geçince sütun geri gelir.
// Kaynak: kayit-formu-modal.tsx önizleme kabının ebeveyni, `cn('grid grid-cols-1
// gap-4', tur === 'veli-sozlesmesi' && 'lg:grid-cols-[1fr_16rem]')` (satır no YOK — kayar).
describe('KayitFormuModal — önizleme grid genişliği (l, F-1)', () => {
  it('EK-1 sekmesinde ikinci grid sütunu YOK, Sözleşme sekmesine geçince EKLENİR', async () => {
    mockedFetchRegistrationFormData.mockResolvedValue(kayitFormuVerisi());
    const user = userEvent.setup();
    renderModal();

    await within(onizlemeKutusu()).findByTestId('ek1-form');
    expect(onizlemeKutusu().parentElement!.className).not.toContain('lg:grid-cols-[1fr_16rem]');

    mockedFetchRegistrationFormData.mockResolvedValue(kayitFormuVerisi({ form: 'veli-sozlesmesi' }));
    await user.click(
      within(screen.getByTestId('kayit-formu-sekmeler')).getByRole('tab', {
        name: REGISTRATION_FORMS_METIN.turKisa['veli-sozlesmesi'],
      }),
    );

    await within(onizlemeKutusu()).findByTestId('sozlesme-form');
    expect(onizlemeKutusu().parentElement!.className).toContain('lg:grid-cols-[1fr_16rem]');
  });
});

// Y6-7 kartı K-Y6-20 envanter 7, K-Y6-21 (a), G8 — masaüstünde disk şifrelemesi açık değilken Öğrenci Bilgi Formu hiç
// üretilmez: önizleme "kilitli", form verisi istenmez, yazdırma ve PDF kapalı. Acil Durum Formu ve Veli Sözleşmesi açılır.
describe('KayitFormuModal — sağlık kilidi (Y6-7)', () => {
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

  it('envanter 7: kilitliyken ÖBF önizlemesi kilitli, veri istenmez, Yazdır ve PDF kapalı', async () => {
    sahteKopru({ durum: 'kilitli', neden: 'kapali' });
    mockedFetchRegistrationFormData.mockResolvedValue(kayitFormuVerisi({ form: 'ogrenci-bilgi-formu' }));
    renderModal({ baslangicTuru: 'ogrenci-bilgi-formu' });

    expect(await within(onizlemeKutusu()).findByText(UI_METIN.kilitli.baslik)).toBeInTheDocument();
    expect(within(onizlemeKutusu()).queryByTestId('obf-form')).not.toBeInTheDocument();
    expect(screen.getByRole('button', { name: M.yazdir })).toBeDisabled();
    expect(screen.getByTestId('pdf-uret')).toBeDisabled();
    expect(mockedFetchRegistrationFormData).not.toHaveBeenCalled();
  });

  it('envanter 7: kilitliyken Acil Durum Formu ve Veli Sözleşmesi açılır', async () => {
    sahteKopru({ durum: 'kilitli', neden: 'kapali' });
    mockedFetchRegistrationFormData.mockResolvedValue(kayitFormuVerisi());
    const user = userEvent.setup();
    renderModal();

    await within(onizlemeKutusu()).findByTestId('ek1-form');
    expect(screen.getByRole('button', { name: M.yazdir })).toBeEnabled();
    mockedFetchRegistrationFormData.mockResolvedValue(kayitFormuVerisi({ form: 'veli-sozlesmesi' }));
    await user.click(
      within(screen.getByTestId('kayit-formu-sekmeler')).getByRole('tab', {
        name: REGISTRATION_FORMS_METIN.turKisa['veli-sozlesmesi'],
      }),
    );
    await within(onizlemeKutusu()).findByTestId('sozlesme-form');
    expect(mockedFetchRegistrationFormData).not.toHaveBeenCalledWith('org-1', 'ogrenci-bilgi-formu', ['c1']);
  });

  it('kilit kalkınca ÖBF önizlemesi sayfa yenilenmeden gelir', async () => {
    const kopru = sahteKopru({ durum: 'kilitli', neden: 'kapali' });
    mockedFetchRegistrationFormData.mockResolvedValue(kayitFormuVerisi({ form: 'ogrenci-bilgi-formu' }));
    renderModal({ baslangicTuru: 'ogrenci-bilgi-formu' });

    expect(await within(onizlemeKutusu()).findByText(UI_METIN.kilitli.baslik)).toBeInTheDocument();
    kopru.degistir({ durum: 'acik' });
    act(() => {
      window.dispatchEvent(new Event('focus'));
    });
    await within(onizlemeKutusu()).findByTestId('obf-form');
    expect(mockedFetchRegistrationFormData).toHaveBeenCalledWith('org-1', 'ogrenci-bilgi-formu', ['c1']);
  });
});
