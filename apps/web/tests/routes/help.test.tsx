// apps/web/tests/routes/help.test.tsx — Yardım Merkezi sayfası (tek görünüm:
// konu listesi + sık sorulanlar). Sayfa eşzamanlıdır
// (ağ çağrısı yok): importOriginal ile features/help/api'nin sarmalaması —
// yalnız `yardimKatalogu` sabit bir test kataloğuna sahtelenir,
// `ekranaGoreKonuBul`/`konuyuBul` GERÇEK kalır.
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { createMemoryRouter, RouterProvider } from 'react-router';
import type { Membership, OrganizationContextValue } from '../../src/hooks/use-organization';
import type { YardimKatalogu, YardimKonuOzeti } from '../../src/features/help/api';

vi.mock('../../src/hooks/use-organization', () => ({ useOrganization: vi.fn() }));

vi.mock('../../src/features/help/api', async (importOriginal) => {
  const actual = await importOriginal<typeof import('../../src/features/help/api')>();
  return { ...actual, yardimKatalogu: vi.fn() };
});

import { useOrganization } from '../../src/hooks/use-organization';
import { yardimKatalogu } from '../../src/features/help/api';
import { YARDIM_METIN } from '../../src/features/help/messages';
import HelpPage from '../../src/routes/help';

const mockedUseOrganization = vi.mocked(useOrganization);
const mockedYardimKatalogu = vi.mocked(yardimKatalogu);

function membership(role: Membership['role']): Membership {
  return {
    organizationId: 'org-1',
    role,
    organization: { id: 'org-1', name: 'Yıldız Anaokulu', logoUrl: null },
  };
}

function orgValue(partial: Partial<OrganizationContextValue> = {}): OrganizationContextValue {
  const m = membership('owner');
  return {
    status: 'ready',
    memberships: [m],
    organization: m,
    setActiveOrganization: vi.fn(),
    refetch: vi.fn(),
    ...partial,
  };
}

const OGRENCILER_KONU: YardimKonuOzeti = {
  id: 'yonetici-ogrenciler',
  baslik: 'Öğrenciler',
  ozet: 'Öğrenci kaydı açma ve düzenleme.',
  adimlar: ['Menüden Öğrenciler ekranını açın.', 'Öğrenci Ekle düğmesine basın.'],
  ekran: { etiket: 'Öğrenciler', yol: '/children' },
  anahtarlar: ['kayıt', 'öğrenci', 'ekle'],
};

const AIDAT_KONU: YardimKonuOzeti = {
  id: 'yonetici-aidat-planlari',
  baslik: 'Aidat planları',
  ozet: 'Aylık ücret ve ödeme günlerini tanımlayın.',
  adimlar: ['Menüde Muhasebe başlığı altından Aidatlar ekranını açın, Planlar sekmesine geçin.', 'Yeni Plan düğmesine basın.'],
  ekran: { etiket: 'Aidat Planları', yol: '/fees/plans' },
  anahtarlar: ['taksit', 'tutar'],
};

const SSS_SORUSU = 'Yeni öğrenci nasıl eklerim?';

function katalogFixture(): YardimKatalogu {
  return {
    gruplar: [
      { baslik: 'Öğrenci Takibi', konular: [OGRENCILER_KONU] },
      { baslik: 'Muhasebe', konular: [AIDAT_KONU] },
    ],
    sss: [{ id: 'sss-1', soru: SSS_SORUSU, konuId: 'yonetici-ogrenciler' }],
  };
}

// Oturumdaki rolü ve döndürülecek test kataloğunu kurar.
function kur(role: Membership['role'] = 'owner') {
  mockedUseOrganization.mockReturnValue(
    orgValue({ organization: membership(role), memberships: [membership(role)] }),
  );
  mockedYardimKatalogu.mockReturnValue(katalogFixture());
}

function renderPage(initialEntry: string) {
  const router = createMemoryRouter([{ path: '/help', element: <HelpPage /> }], {
    initialEntries: [initialEntry],
  });
  return { router, ...render(<RouterProvider router={router} />) };
}

beforeEach(() => {
  vi.resetAllMocks();
});

afterEach(() => {
  vi.restoreAllMocks();
});

describe('HelpPage — 1) başlık ve açıklama', () => {
  it('h1 "Yardım Merkezi" ve YARDIM_METIN.aciklama görünür', () => {
    kur();
    renderPage('/help');

    expect(screen.getByRole('heading', { level: 1, name: YARDIM_METIN.baslik })).toBeInTheDocument();
    expect(screen.getByText(YARDIM_METIN.aciklama)).toBeInTheDocument();
  });
});

describe('HelpPage — 2) tek görünüm (her yönetim rolünde)', () => {
  it.each(['owner', 'admin'] as const)(
    '%s rolünde sekme çubuğu YOK; arama kutusu ve "Sık sorulanlar" başlığı var',
    (role) => {
      kur(role);
      renderPage('/help');

      expect(screen.queryByRole('tablist')).not.toBeInTheDocument();
      expect(screen.getByRole('searchbox', { name: YARDIM_METIN.konular.ara })).toBeInTheDocument();
      expect(screen.getByRole('heading', { name: YARDIM_METIN.sss.baslik })).toBeInTheDocument();
    },
  );
});

describe('HelpPage — 4) katalog parametresiz istenir', () => {
  // Y4-9b — yardım tek katalogdur: sayfa rol geçirmez.
  it.each(['owner', 'admin'] as const)('%s oturumunda katalog argümansız istenir', (role) => {
    kur(role);
    renderPage('/help');

    expect(mockedYardimKatalogu).toHaveBeenCalled();
    for (const cagri of mockedYardimKatalogu.mock.calls) expect(cagri).toEqual([]);
  });
});

describe('HelpPage — 5) sık sorulan', () => {
  it('sık sorulan tıklanınca ilgili konu açılır ve adres konu=<kimlik> taşır', async () => {
    kur();
    const user = userEvent.setup();
    const { router } = renderPage('/help');

    await user.click(
      within(screen.getByRole('region', { name: YARDIM_METIN.sss.baslik })).getByRole('button', { name: SSS_SORUSU }),
    );

    await waitFor(() =>
      expect(screen.getByRole('button', { name: 'Öğrenciler' })).toHaveAttribute('aria-expanded', 'true'),
    );
    expect(router.state.location.search).toBe('?konu=yonetici-ogrenciler');
  });

  it('arama doluyken sık sorulan seçilince arama temizlenir ve konu görünür', async () => {
    kur();
    const user = userEvent.setup();
    renderPage('/help');

    const arama = screen.getByLabelText(YARDIM_METIN.konular.ara);
    await user.type(arama, 'aidat');
    expect(screen.queryByRole('button', { name: 'Öğrenciler' })).not.toBeInTheDocument();

    await user.click(
      within(screen.getByRole('region', { name: YARDIM_METIN.sss.baslik })).getByRole('button', { name: SSS_SORUSU }),
    );

    expect(arama).toHaveValue('');
    const satir = await screen.findByRole('button', { name: 'Öğrenciler' });
    await waitFor(() => expect(satir).toHaveAttribute('aria-expanded', 'true'));
  });

  it('sık sorulan seçilince odak açılan konunun başlık düğmesine geçer', async () => {
    kur();
    const user = userEvent.setup();
    renderPage('/help');

    await user.click(
      within(screen.getByRole('region', { name: YARDIM_METIN.sss.baslik })).getByRole('button', { name: SSS_SORUSU }),
    );

    // Adres güncellemesi yönlendiricide ayrı bir işlemede işlenir: odak, konu
    // gerçekten açıldıktan sonra geçer.
    await waitFor(() => expect(screen.getByRole('button', { name: 'Öğrenciler' })).toHaveFocus());
  });
});

describe('HelpPage — 6) arama', () => {
  it('arama konuları başlığa göre süzer', async () => {
    kur();
    const user = userEvent.setup();
    renderPage('/help');

    expect(screen.getByRole('button', { name: 'Öğrenciler' })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Aidat planları' })).toBeInTheDocument();

    await user.type(screen.getByLabelText(YARDIM_METIN.konular.ara), 'aidat');

    expect(screen.queryByRole('button', { name: 'Öğrenciler' })).not.toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Aidat planları' })).toBeInTheDocument();
  });

  it('yalnız anahtar sözcüklerde geçen sözcükle de konu bulunur', async () => {
    kur();
    const user = userEvent.setup();
    renderPage('/help');

    // "taksit" yalnız Aidat planları konusunun anahtar sözcüklerindedir (başlık, özet ve ekran adında YOK).
    await user.type(screen.getByLabelText(YARDIM_METIN.konular.ara), 'taksit');

    expect(screen.getByRole('button', { name: 'Aidat planları' })).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Öğrenciler' })).not.toBeInTheDocument();
  });

  it('eşleşme yoksa boş sonuç metni görünür', async () => {
    kur();
    const user = userEvent.setup();
    renderPage('/help');

    await user.type(screen.getByLabelText(YARDIM_METIN.konular.ara), 'bulunamaz-xyz');

    expect(await screen.findByText(YARDIM_METIN.konular.bos)).toBeInTheDocument();
  });
});

describe('HelpPage — 7) konu açma', () => {
  it('konu açılınca adımlar ve "… ekranını aç" bağlantısı görünür; bağlantı ekran yoluna gider', async () => {
    kur();
    const user = userEvent.setup();
    renderPage('/help');

    await user.click(screen.getByRole('button', { name: 'Öğrenciler' }));

    const baglanti = await screen.findByRole('link', { name: YARDIM_METIN.konular.ekraniAc('Öğrenciler') });
    expect(baglanti).toHaveAttribute('href', '/children');
    expect(screen.getByText(OGRENCILER_KONU.adimlar[0])).toBeInTheDocument();
  });
});

describe('HelpPage — 8) derin bağlantılar (konu/ekran)', () => {
  it('?konu=<kimlik> ilgili konuyu açık getirir', () => {
    kur();
    renderPage(`/help?konu=${OGRENCILER_KONU.id}`);

    expect(screen.getByRole('button', { name: 'Öğrenciler' })).toHaveAttribute('aria-expanded', 'true');
  });

  it('?ekran=/children ilgili konuyu açık getirir', () => {
    kur();
    renderPage('/help?ekran=%2Fchildren');

    expect(screen.getByRole('button', { name: 'Öğrenciler' })).toHaveAttribute('aria-expanded', 'true');
  });

  it('?ekran=/children/123 Öğrenciler konusunu açık getirir (en uzun önek)', () => {
    kur();
    renderPage('/help?ekran=%2Fchildren%2F123');

    expect(screen.getByRole('button', { name: 'Öğrenciler' })).toHaveAttribute('aria-expanded', 'true');
  });

  it('bilinmeyen ?ekran=/yok → tüm satırlar kapalı', () => {
    kur();
    renderPage('/help?ekran=%2Fyok');

    expect(screen.getByRole('button', { name: 'Öğrenciler' })).toHaveAttribute('aria-expanded', 'false');
    expect(screen.getByRole('button', { name: 'Aidat planları' })).toHaveAttribute('aria-expanded', 'false');
  });

  // Eski yer imleri (sayfa artık sekme parametresini okumaz) çalışmaya devam eder: bu TEK test o adresi sınar.
  it('eski sekme parametresi taşıyan adres de aynı konuyu açar', () => {
    kur();
    renderPage('/help?sekme=konular&ekran=/children');

    expect(screen.getByRole('button', { name: 'Öğrenciler' })).toHaveAttribute('aria-expanded', 'true');
  });
});

describe('HelpPage — 9) açık satırı kapatma', () => {
  it('açık satır kapatılınca konu / ekran parametreleri silinir ve tüm satırlar kapalı kalır', async () => {
    kur();
    const user = userEvent.setup();
    const { router } = renderPage('/help?ekran=%2Fchildren');

    const satir = screen.getByRole('button', { name: 'Öğrenciler' });
    expect(satir).toHaveAttribute('aria-expanded', 'true');

    await user.click(satir);

    await waitFor(() => expect(satir).toHaveAttribute('aria-expanded', 'false'));
    expect(router.state.location.search).not.toMatch(/konu=|ekran=/);
    expect(screen.getByRole('button', { name: 'Aidat planları' })).toHaveAttribute('aria-expanded', 'false');
  });
});

describe('HelpPage — 10) destek kartı yok', () => {
  // Y4-9b — "Çözülmedi mi?" kartı kalktı (kurucu / yönetici onu zaten görmüyordu, Y3-2b): yan sütun
  // oturumdaki rolden bağımsızdır. Yokluk iddiası, yan sütunun çizildiği ("Sık sorulanlar" başlığı
  // görünür) kanıtlandıktan SONRA ölçülür; aksi hâlde boş bir render da sahte yeşil verirdi.
  it.each(['owner', 'admin'] as const)(
    '%s oturumunda "Çözülmedi mi?" kartı çizilmez',
    (role) => {
      kur(role);
      renderPage('/help');

      expect(screen.getByRole('heading', { name: YARDIM_METIN.sss.baslik })).toBeInTheDocument();
      expect(screen.queryByText('Çözülmedi mi?')).not.toBeInTheDocument();
      expect(screen.queryByText('Konular yeterli olmadıysa okul yöneticinize başvurun.')).not.toBeInTheDocument();
    },
  );
});
