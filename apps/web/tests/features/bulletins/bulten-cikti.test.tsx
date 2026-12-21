// apps/web/tests/features/bulletins/bulten-cikti.test.tsx — Y4-5b P1 (F1, F3, F8).
// Günlük Akış çıktısı: "Metni kopyala" panoya `bultenDuzMetni` ile aynı metni yazar;
// "Yazdır / PDF" yazdırma alanını yalnız o an DOM'a koyar (G19 kalıbı — print-alanlari bekçisiyle
// aynı "alan window.print sahtesinin İÇİNDEN sorulur" deseni).
import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { render, screen, within, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import type { OrganizationContextValue, Membership } from '../../../src/hooks/use-organization';
import type { BulletinRow, BulletinSettingsRow } from '../../../src/features/bulletins/api';

vi.mock('../../../src/hooks/use-organization', () => ({ useOrganization: vi.fn() }));

import { useOrganization } from '../../../src/hooks/use-organization';
import { Toaster } from '../../../src/components/ui/toast';
import { BultenCikti } from '../../../src/features/bulletins/components/bulten-cikti';
import { bultenDuzMetni, gorunurBolumler } from '../../../src/features/bulletins/icerik';
import {
  BULTEN_METIN,
  BULTEN_BOLUM_METIN,
  BULTEN_PORSIYON_METIN,
  formatBultenTarihi,
} from '../../../src/features/bulletins/messages';

const mockedUseOrganization = vi.mocked(useOrganization);

function orgValue(): OrganizationContextValue {
  const m: Membership = {
    organizationId: 'org-1',
    role: 'owner',
    organization: { id: 'org-1', name: 'Papatya Anaokulu', logoUrl: null },
  };
  return { status: 'ready', memberships: [m], organization: m, setActiveOrganization: vi.fn(), refetch: vi.fn() };
}

function ayar(overrides: Partial<BulletinSettingsRow> = {}): BulletinSettingsRow {
  return {
    bolumEtkinlikler: true,
    bolumBeslenme: true,
    bolumUyku: true,
    bolumRuhHali: true,
    bolumYarinNotlari: true,
    bolumFotograflar: true,
    ...overrides,
  };
}

function bulten(overrides: Partial<BulletinRow> = {}): BulletinRow {
  return {
    id: '33333333-3333-3333-3333-333333333333',
    classId: '11111111-1111-1111-1111-111111111111',
    locationId: '44444444-4444-4444-4444-444444444444',
    bulletinDate: '2026-08-06',
    status: 'draft',
    title: 'Bugünkü akış',
    content: {
      etkinlikler: 'Bahçede boyama yaptık.',
      beslenme: { kahvalti: 'all' },
      ruh_hali: 'Neşeli',
    },
    publishedAt: null,
    createdAt: '2026-08-06T06:00:00.000Z',
    updatedAt: '2026-08-06T06:00:00.000Z',
    ...overrides,
  };
}

function renderCikti(props: { bulten?: BulletinRow; ayar?: BulletinSettingsRow } = {}) {
  return render(
    <>
      <Toaster />
      <BultenCikti bulten={props.bulten ?? bulten()} sinifAdi="Kelebekler" ayar={props.ayar ?? ayar()} />
    </>,
  );
}

beforeEach(() => {
  mockedUseOrganization.mockReturnValue(orgValue());
});

afterEach(() => {
  vi.restoreAllMocks();
});

describe('BultenCikti — Metni kopyala (F1, F3)', () => {
  it('panoya bultenDuzMetni çıktısını yazar ve "Metin panoya kopyalandı." iletisini gösterir', async () => {
    const user = userEvent.setup();
    // jsdom'da navigator.clipboard yalnız getter — setup() ÖNCE, tanım SONRA (print-alanlari kalıbı).
    const writeText = vi.fn().mockResolvedValue(undefined);
    Object.defineProperty(navigator, 'clipboard', { value: { writeText }, configurable: true });
    const b = bulten();
    renderCikti({ bulten: b });

    await user.click(screen.getByRole('button', { name: BULTEN_METIN.cikti.kopyalaButonu }));

    const beklenen = bultenDuzMetni({
      baslik: b.title,
      sinifAdi: 'Kelebekler',
      tarih: b.bulletinDate,
      icerik: b.content,
      gorunur: gorunurBolumler(ayar()),
    });
    expect(writeText).toHaveBeenCalledWith(beklenen);
    expect(await screen.findByText(BULTEN_METIN.cikti.kopyalandi)).toBeInTheDocument();
    expect(BULTEN_METIN.cikti.kopyalandi).toBe('Metin panoya kopyalandı.');
    expect(BULTEN_METIN.cikti.kopyalaButonu).toBe('Metni kopyala');
  });
});

describe('BultenCikti — Yazdır / PDF (F3, F8)', () => {
  it('ilk render\'da yazdırma alanı DOM\'da yok', () => {
    renderCikti();
    expect(document.querySelector('[data-print-area]')).toBeNull();
  });

  it('tıklanınca alan DOM\'a girer, window.print çağrılır, sonra alan kalkar; alan antet, sınıf, tarih ve açık bölümleri taşır', async () => {
    const printSpy = vi.spyOn(window, 'print').mockImplementation(() => {
      const area = document.querySelector('[data-print-area]');
      expect(area).not.toBeNull();
      const alan = within(area as HTMLElement);
      expect(alan.getByText('Papatya Anaokulu')).toBeInTheDocument();
      expect(alan.getByText(BULTEN_METIN.cikti.belgeAdi)).toBeInTheDocument();
      expect(alan.getByText('Bugünkü akış')).toBeInTheDocument();
      expect(alan.getByText(BULTEN_METIN.cikti.etiketliSatir(BULTEN_METIN.form.sinifEtiketi, 'Kelebekler'))).toBeInTheDocument();
      expect(area?.textContent).toContain(formatBultenTarihi('2026-08-06'));
      expect(alan.getByText(BULTEN_BOLUM_METIN.etkinlikler)).toBeInTheDocument();
      expect(alan.getByText('Bahçede boyama yaptık.')).toBeInTheDocument();
      expect(area?.textContent).toContain(BULTEN_PORSIYON_METIN.all);
      // Ruh hâli kapalı (aşağıdaki ayar) — başlığı da içeriği de çıktıda yok.
      expect(alan.queryByText(BULTEN_BOLUM_METIN.ruh_hali)).toBeNull();
      expect(alan.queryByText('Neşeli')).toBeNull();
      // Fotoğraf bölümü çıktıya girmez: başlığı yok, logo dışında görsel yok.
      expect(alan.queryByText(BULTEN_BOLUM_METIN.fotograflar)).toBeNull();
      expect((area as HTMLElement).querySelectorAll('img')).toHaveLength(0);
    });
    const user = userEvent.setup();
    renderCikti({ ayar: ayar({ bolumRuhHali: false }) });

    await user.click(screen.getByRole('button', { name: BULTEN_METIN.cikti.yazdirButonu }));

    await waitFor(() => {
      expect(printSpy).toHaveBeenCalledTimes(1);
      expect(document.querySelector('[data-print-area]')).toBeNull();
    });
    expect(BULTEN_METIN.cikti.yazdirButonu).toBe('Yazdır / PDF');
  });
});
