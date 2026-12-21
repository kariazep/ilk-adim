// apps/web/tests/features/masaustu/imha-karti.test.tsx
// Y7-3 kartı P3-2 … P3-4, G9, G12 — `ImhaKarti` ("Saklama ve İmha" bölümündeki bekleyen imha kartı) ve onay penceresi.
// Silme yalnız penceredeki "Onayla ve sil" ile, ekranda görülen üç sayıyla istenir; ardından kuyruktaki dosyalar
// `processPurgeQueue` ile silinir. Metinler kartın A5 tablosuyla BİREBİR (`MASAUSTU_METIN.imha`).
import { describe, it, expect, vi, afterEach, beforeEach } from 'vitest';
import { act, fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { QueryClientProvider } from '@tanstack/react-query';
import { MemoryRouter } from 'react-router';
import type { IlkadimKoprusu, ImhaDurumu, ImhaOnaySonucu, ImhaSayilari } from '@shared/masaustu-kopru';

vi.mock('../../../src/components/ui/toast', () => ({ toast: { error: vi.fn(), success: vi.fn() } }));
vi.mock('../../../src/features/privacy/api', async (ithalAt) => ({
  ...(await ithalAt<typeof import('../../../src/features/privacy/api')>()),
  processPurgeQueue: vi.fn(),
}));

import { toast } from '../../../src/components/ui/toast';
import { islemKaydiListesiOneki } from '../../../src/features/masaustu/imha-durumu';
import { ImhaKarti } from '../../../src/features/masaustu/imha-karti';
import { MASAUSTU_METIN } from '../../../src/features/masaustu/messages';
import { privacyKeys, processPurgeQueue } from '../../../src/features/privacy/api';
import { createQueryClient } from '../../../src/lib/query';

const D = MASAUSTU_METIN.imha;
const SAYILAR: ImhaSayilari = { ayrilanCocuk: 1, islemKaydi: 40, kuraBasvurusu: 100 };
const SIFIR: ImhaSayilari = { ayrilanCocuk: 0, islemKaydi: 0, kuraBasvurusu: 0 };
const mockedPurge = vi.mocked(processPurgeQueue);

const durum = (sayilar: ImhaSayilari): ImhaDurumu => ({ tamam: true, sayilar, hatirlat: true });

// Durum dizisi: her okumada sıradakini verir, dizi bitince sonuncuda kalır.
function sahteKopru(
  durumlar: ImhaDurumu[],
  onayla: (beklenen: ImhaSayilari) => Promise<ImhaOnaySonucu> = async (silinen) => ({ tamam: true, silinen }),
) {
  let i = 0;
  const kopru = {
    imhaDurumu: vi.fn(async () => durumlar[Math.min(i++, durumlar.length - 1)]!),
    imhaOnayla: vi.fn(onayla),
    imhaErtele: vi.fn(),
  };
  window.ilkadim = kopru as unknown as IlkadimKoprusu;
  return kopru;
}

function ciz(istemci = createQueryClient()) {
  return render(
    <QueryClientProvider client={istemci}>
      <ImhaKarti orgId="org-1" />
    </QueryClientProvider>,
  );
}

async function pencereyiAc(user: ReturnType<typeof userEvent.setup>) {
  await user.click(await screen.findByRole('button', { name: D.onayaGec }));
  return screen.findByRole('dialog', { name: D.pencereBaslik });
}

// Satırın sayısı: `<dt>` etiketinin yanındaki `<dd>`.
function sayi(kapsam: HTMLElement, etiket: string) {
  return within(kapsam).getByText(etiket).parentElement!.querySelector('dd')!.textContent;
}

function sayilar(kapsam: HTMLElement) {
  return [sayi(kapsam, D.ayrilanCocuk), sayi(kapsam, D.islemKaydi), sayi(kapsam, D.kuraBasvurusu)];
}

beforeEach(() => {
  vi.mocked(toast.success).mockClear();
  vi.mocked(toast.error).mockClear();
  mockedPurge.mockReset();
  mockedPurge.mockResolvedValue({ secilen: 0, silinen: 0, kalan: 0 });
});

afterEach(() => {
  delete window.ilkadim;
});

describe('ImhaKarti — durumlar', () => {
  it('köprü yokken (tarayıcı) hiçbir şey çizilmez', () => {
    const { container } = ciz();
    expect(container).toBeEmptyDOMElement();
  });

  it('yükleniyor: başlık ve iskelet çizilir, onay düğmesi yok', () => {
    const kopru = sahteKopru([durum(SAYILAR)]);
    kopru.imhaDurumu.mockReturnValue(new Promise(() => {}));
    const { container } = ciz();
    expect(screen.getByRole('heading', { name: 'Bekleyen imha' })).toBeInTheDocument();
    expect(
      screen.getByText('Süresi dolan kayıtlar kendiliğinden silinmez; siz onayladığınızda silinir.'),
    ).toBeInTheDocument();
    expect(container.querySelector('.animate-pulse')).toBeInTheDocument();
    expect(screen.queryByRole('button')).not.toBeInTheDocument();
  });

  it('boş: "Süresi dolan kayıt yok." yazar, onay düğmesi yok', async () => {
    sahteKopru([durum(SIFIR)]);
    ciz();
    expect(await screen.findByText('Süresi dolan kayıt yok.')).toBeInTheDocument();
    expect(screen.queryByRole('button')).not.toBeInTheDocument();
  });

  it('dolu: üç satır sayılarıyla ve "Gözden geçir ve onayla" düğmesi', async () => {
    sahteKopru([durum(SAYILAR)]);
    const { container } = ciz();
    expect(await screen.findByRole('button', { name: 'Gözden geçir ve onayla' })).toBeInTheDocument();
    expect(sayi(container, 'Ayrılan öğrenci kaydı')).toBe('1');
    expect(sayi(container, 'İşlem kaydı satırı')).toBe('40');
    expect(sayi(container, 'Kura başvurusu (kişisel bilgileri silinir)')).toBe('100');
  });

  it('hata: "Bekleyen kayıtlar okunamadı." yazar; "Tekrar dene" yeniden sorar', async () => {
    const kopru = sahteKopru([{ tamam: false }, durum(SAYILAR)]);
    const user = userEvent.setup();
    ciz();
    expect(await screen.findByText('Bekleyen kayıtlar okunamadı.')).toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: 'Tekrar dene' }));
    expect(await screen.findByRole('button', { name: D.onayaGec })).toBeInTheDocument();
    expect(kopru.imhaDurumu).toHaveBeenCalledTimes(2);
  });
});

describe('ImhaKarti — onay penceresi tek başına silmez', () => {
  it('"Gözden geçir ve onayla" pencereyi açar: üç sayı, geri alınamaz uyarısı, imhaOnayla 0 çağrı', async () => {
    const kopru = sahteKopru([durum(SAYILAR)]);
    const user = userEvent.setup();
    ciz();
    const pencere = await pencereyiAc(user);
    expect(
      within(pencere).getByText(
        'Aşağıdaki kayıtlar kalıcı olarak silinecek. Bu işlem geri alınamaz. Öğrencilerin fotoğraf ve belgeleri de silinir; fatura ve ödeme tutarları muhasebe için saklanır.',
      ),
    ).toBeInTheDocument();
    expect(sayilar(pencere)).toEqual(['1', '40', '100']);
    expect(kopru.imhaOnayla).not.toHaveBeenCalled();
    expect(mockedPurge).not.toHaveBeenCalled();
  });

  it.each<[string, (user: ReturnType<typeof userEvent.setup>, pencere: HTMLElement) => Promise<void>]>([
    ['"Vazgeç"', (user, pencere) => user.click(within(pencere).getByRole('button', { name: 'Vazgeç' }))],
    ['Esc', (user) => user.keyboard('{Escape}')],
  ])('%s pencereyi kapatır, imhaOnayla 0 çağrı', async (_ad, kapat) => {
    const kopru = sahteKopru([durum(SAYILAR)]);
    const user = userEvent.setup();
    ciz();
    const pencere = await pencereyiAc(user);
    await kapat(user, pencere);
    await waitFor(() => expect(screen.queryByRole('dialog')).not.toBeInTheDocument());
    expect(kopru.imhaOnayla).not.toHaveBeenCalled();
    expect(screen.getByRole('button', { name: D.onayaGec })).toBeInTheDocument();
  });
});

describe('ImhaKarti — "Onayla ve sil"', () => {
  it('çift tıklamada bile bir kez ve ekrandaki üç sayıyla çağrılır; dosyalar iki turda biter; başarı bildirimi', async () => {
    const kopru = sahteKopru([durum(SAYILAR), durum(SIFIR)]);
    mockedPurge
      .mockResolvedValueOnce({ secilen: 200, silinen: 200, kalan: 5 })
      .mockResolvedValueOnce({ secilen: 5, silinen: 5, kalan: 0 });
    const istemci = createQueryClient();
    const gecersizKil = vi.spyOn(istemci, 'invalidateQueries');
    const user = userEvent.setup();
    ciz(istemci);
    const pencere = await pencereyiAc(user);
    await user.dblClick(within(pencere).getByRole('button', { name: 'Onayla ve sil' }));
    await waitFor(() => expect(toast.success).toHaveBeenCalledWith('141 kayıt silindi.'));
    expect(kopru.imhaOnayla).toHaveBeenCalledTimes(1);
    expect(kopru.imhaOnayla).toHaveBeenCalledWith(SAYILAR);
    expect(mockedPurge).toHaveBeenCalledTimes(2);
    expect(mockedPurge).toHaveBeenCalledWith('org-1');
    expect(toast.error).not.toHaveBeenCalled();
    await waitFor(() => expect(screen.queryByRole('dialog')).not.toBeInTheDocument());
    expect(await screen.findByText(D.bos)).toBeInTheDocument();
    expect(gecersizKil).toHaveBeenCalledWith({ queryKey: privacyKeys.retentionSummary('org-1') });
  });

  it('kuyruk boşsa (secilen 0) tek turda durur', async () => {
    sahteKopru([durum(SAYILAR), durum(SIFIR)]);
    const user = userEvent.setup();
    ciz();
    const pencere = await pencereyiAc(user);
    await user.click(within(pencere).getByRole('button', { name: D.onayla }));
    await waitFor(() => expect(toast.success).toHaveBeenCalledTimes(1));
    expect(mockedPurge).toHaveBeenCalledTimes(1);
  });

  it('kuyruk hiç boşalmazsa 50 turda durur ve dosyaların kaldığı bildirilir', async () => {
    sahteKopru([durum(SAYILAR), durum(SIFIR)]);
    mockedPurge.mockResolvedValue({ secilen: 200, silinen: 0, kalan: 200 });
    const user = userEvent.setup();
    ciz();
    const pencere = await pencereyiAc(user);
    await user.click(within(pencere).getByRole('button', { name: D.onayla }));
    await waitFor(() => expect(toast.success).toHaveBeenCalledWith('141 kayıt silindi.'));
    expect(mockedPurge).toHaveBeenCalledTimes(50);
    expect(toast.error).toHaveBeenCalledWith(D.dosyaKaldi);
  });

  it('onay sürerken pencere kapatılamaz ve düğmeler kilitlidir', async () => {
    let bitir!: (sonuc: ImhaOnaySonucu) => void;
    sahteKopru([durum(SAYILAR), durum(SIFIR)], () => new Promise((coz) => { bitir = coz; }));
    const user = userEvent.setup();
    ciz();
    const pencere = await pencereyiAc(user);
    await user.click(within(pencere).getByRole('button', { name: D.onayla }));
    for (const dugme of within(pencere).getAllByRole('button')) expect(dugme).toBeDisabled();
    await user.keyboard('{Escape}');
    fireEvent.pointerDown(document.body);
    expect(screen.getByRole('dialog', { name: D.pencereBaslik })).toBeInTheDocument();
    await act(async () => bitir({ tamam: true, silinen: SAYILAR }));
    await waitFor(() => expect(screen.queryByRole('dialog')).not.toBeInTheDocument());
  });

  it('pencere açıkken durum yeniden okunursa penceredeki sayılar değişmez; onay görülen sayıyı taşır', async () => {
    const kopru = sahteKopru([durum(SAYILAR), durum({ ...SAYILAR, ayrilanCocuk: 9 })]);
    const istemci = createQueryClient();
    const user = userEvent.setup();
    ciz(istemci);
    const pencere = await pencereyiAc(user);
    await act(async () => {
      await istemci.invalidateQueries({ queryKey: ['masaustu', 'imha-durumu'] });
    });
    expect(kopru.imhaDurumu).toHaveBeenCalledTimes(2);
    expect(sayilar(pencere)).toEqual(['1', '40', '100']);
    await user.click(within(pencere).getByRole('button', { name: D.onayla }));
    expect(kopru.imhaOnayla).toHaveBeenCalledWith(SAYILAR);
  });
});

// Onay `audit_log`a satır yazar; aynı sayfadaki "İşlem ve Erişim Kayıtları" listesi hangi filtreyle açıksa açık olsun
// yeniden çekilir. Başarısız onay satır yazmaz, listeyi de tazelemez.
describe('ImhaKarti — işlem kaydı listesi', () => {
  it('önek, privacyKeys.auditEntries anahtarının yalnız filtresiz başıdır', () => {
    expect([...islemKaydiListesiOneki('org-1'), 'x']).toEqual(privacyKeys.auditEntries('org-1', 'x'));
  });

  it.each<[string, () => Promise<ImhaOnaySonucu>, string | null]>([
    ['onay başarılı: o okulun listesi her filtrede geçersiz kılınır', async () => ({ tamam: true, silinen: SAYILAR }), null],
    ['degisti: liste geçersiz kılınmaz', async () => ({ tamam: false, hata: 'degisti' }), D.degisti],
    ['bilinmeyen: liste geçersiz kılınmaz', async () => ({ tamam: false, hata: 'bilinmeyen' }), D.hata],
  ])('%s', async (_ad, onayla, hataMetni) => {
    const kopru = sahteKopru([durum(SAYILAR), durum(SIFIR)], onayla);
    const istemci = createQueryClient();
    const filtresiz = privacyKeys.auditEntries('org-1', '||__tumu__');
    const filtreli = privacyKeys.auditEntries('org-1', '2026-12-01|2026-12-14|retention.purge_approved');
    const baskaOkul = privacyKeys.auditEntries('org-2', '||__tumu__');
    for (const anahtar of [filtresiz, filtreli, baskaOkul]) istemci.setQueryData(anahtar, { rows: [], dahaVar: false });
    const gecersiz = (anahtar: readonly string[]) => istemci.getQueryState(anahtar)!.isInvalidated;
    const user = userEvent.setup();
    ciz(istemci);
    const pencere = await pencereyiAc(user);
    await user.click(within(pencere).getByRole('button', { name: D.onayla }));
    if (hataMetni === null) await waitFor(() => expect(toast.success).toHaveBeenCalledTimes(1));
    else await within(pencere).findByText(hataMetni);
    expect(kopru.imhaOnayla).toHaveBeenCalledTimes(1);
    expect(gecersiz(filtresiz)).toBe(hataMetni === null);
    expect(gecersiz(filtreli)).toBe(hataMetni === null);
    expect(gecersiz(baskaOkul)).toBe(false);
  });
});

describe('ImhaKarti — onay başarısız', () => {
  it('degisti: uyarı ve yeni sayılar, pencere açık, dosya adımı çağrılmaz; ikinci onay yeni sayıyla gider', async () => {
    const YENI = { ayrilanCocuk: 3, islemKaydi: 41, kuraBasvurusu: 100 };
    const kopru = sahteKopru([durum(SAYILAR), durum(YENI)], async () => ({ tamam: false, hata: 'degisti' }));
    const user = userEvent.setup();
    ciz();
    const pencere = await pencereyiAc(user);
    await user.click(within(pencere).getByRole('button', { name: D.onayla }));
    expect(
      await within(pencere).findByText(
        'Siz incelerken sayılar değişti. Hiçbir kayıt silinmedi; yeni sayıları kontrol edip yeniden onaylayın.',
      ),
    ).toBeInTheDocument();
    expect(sayilar(pencere)).toEqual(['3', '41', '100']);
    expect(mockedPurge).not.toHaveBeenCalled();
    expect(toast.success).not.toHaveBeenCalled();

    kopru.imhaOnayla.mockResolvedValueOnce({ tamam: true, silinen: YENI });
    await user.click(within(pencere).getByRole('button', { name: D.onayla }));
    expect(kopru.imhaOnayla).toHaveBeenLastCalledWith(YENI);
    await waitFor(() => expect(toast.success).toHaveBeenCalledWith('144 kayıt silindi.'));
  });

  it('degisti sonrası silinecek kayıt kalmadıysa onay düğmesi kapalıdır', async () => {
    sahteKopru([durum(SAYILAR), durum(SIFIR)], async () => ({ tamam: false, hata: 'degisti' }));
    const user = userEvent.setup();
    ciz();
    const pencere = await pencereyiAc(user);
    await user.click(within(pencere).getByRole('button', { name: D.onayla }));
    expect(await within(pencere).findByText(D.degisti)).toBeInTheDocument();
    expect(sayilar(pencere)).toEqual(['0', '0', '0']);
    expect(within(pencere).getByRole('button', { name: D.onayla })).toBeDisabled();
  });

  it('degisti sonrası yeni sayılar okunamazsa eski sayı onaylanamaz: pencere kapanır, kart hata durumuna geçer', async () => {
    sahteKopru([durum(SAYILAR), { tamam: false }], async () => ({ tamam: false, hata: 'degisti' }));
    const user = userEvent.setup();
    ciz();
    const pencere = await pencereyiAc(user);
    await user.click(within(pencere).getByRole('button', { name: D.onayla }));
    await waitFor(() => expect(screen.queryByRole('dialog')).not.toBeInTheDocument());
    expect(screen.getByText(D.okunamadi)).toBeInTheDocument();
    expect(toast.error).toHaveBeenCalledWith(D.hata);
  });

  it.each<[string, () => Promise<ImhaOnaySonucu>]>([
    ['bilinmeyen', async () => ({ tamam: false, hata: 'bilinmeyen' })],
    ['köprü hata fırlatıyor', async () => Promise.reject(new Error('kopru'))],
  ])('%s: pencerede hata metni, dosya adımı çağrılmaz', async (_ad, onayla) => {
    sahteKopru([durum(SAYILAR)], onayla);
    const user = userEvent.setup();
    ciz();
    const pencere = await pencereyiAc(user);
    await user.click(within(pencere).getByRole('button', { name: D.onayla }));
    expect(await within(pencere).findByText('İşlem tamamlanamadı. Lütfen tekrar deneyin.')).toBeInTheDocument();
    expect(within(pencere).getByRole('button', { name: D.onayla })).toBeEnabled();
    expect(mockedPurge).not.toHaveBeenCalled();
  });

  // Y8-3 kartı P3-5 (G10) — imhadan önce yedek alınamadı: hiçbir kayıt silinmedi; ayrı metin ve Yedekleme sayfasına
  // bağlantı; dosya adımı çağrılmaz, pencere açık kalır.
  it('yedek-alinamadi: ayrı metin ve Yedekleme bağlantısı, dosya adımı çağrılmaz', async () => {
    sahteKopru([durum(SAYILAR)], async () => ({ tamam: false, hata: 'yedek-alinamadi' }));
    const user = userEvent.setup();
    render(
      <QueryClientProvider client={createQueryClient()}>
        <MemoryRouter>
          <ImhaKarti orgId="org-1" />
        </MemoryRouter>
      </QueryClientProvider>,
    );
    const pencere = await pencereyiAc(user);
    await user.click(within(pencere).getByRole('button', { name: D.onayla }));
    expect(await within(pencere).findByText('Yedek alınamadığı için hiçbir kayıt silinmedi.')).toBeInTheDocument();
    expect(within(pencere).queryByText(D.hata)).toBeNull();
    expect(within(pencere).getByRole('link', { name: D.yedeklemeyeGit })).toHaveAttribute(
      'href',
      '/settings/okul/yedekleme',
    );
    expect(mockedPurge).not.toHaveBeenCalled();
  });

  it('dosya adımı düşerse kayıtların silindiği ve dosyaların kaldığı bildirilir, pencere kapanır', async () => {
    sahteKopru([durum(SAYILAR), durum(SIFIR)]);
    mockedPurge.mockRejectedValue(new Error('bilinmeyen'));
    const user = userEvent.setup();
    ciz();
    const pencere = await pencereyiAc(user);
    await user.click(within(pencere).getByRole('button', { name: D.onayla }));
    await waitFor(() =>
      expect(toast.error).toHaveBeenCalledWith(
        'Kayıtlar silindi ama bazı dosyalar silinemedi. "Bekleyen dosyaları sil" düğmesini kullanın.',
      ),
    );
    expect(mockedPurge).toHaveBeenCalledTimes(1);
    await waitFor(() => expect(screen.queryByRole('dialog')).not.toBeInTheDocument());
  });
});
