// apps/web/tests/features/fees/odeme-belgeleri-dialog.test.tsx
// Y4-4 — Ödeme Belgeleri penceresi (OdemeBelgeleriDialog). Supabase istemcisi
// sahte; features/fees/api.ts GERÇEK çalışır — böylece pencerenin
// manage-payment-receipts EF'ine giden gövdeleri (request-upload → finalize,
// delete) doğrudan ölçülür.
import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { QueryClientProvider } from '@tanstack/react-query';

vi.mock('../../../src/lib/supabase', () => ({
  supabase: {
    from: vi.fn(),
    functions: { invoke: vi.fn() },
    rpc: vi.fn(),
    storage: { from: vi.fn() },
  },
}));

import { supabase } from '../../../src/lib/supabase';
import { createQueryClient } from '../../../src/lib/query';
import { Toaster } from '../../../src/components/ui/toast';
import { FEES_METIN } from '../../../src/features/fees/messages';
import type { InvoiceRow } from '../../../src/features/fees/api';
import { OdemeBelgeleriDialog } from '../../../src/features/fees/components/odeme-belgeleri-dialog';

const mockedFrom = vi.mocked(supabase.from);
const mockedInvoke = vi.mocked(supabase.functions.invoke);
const mockedStorageFrom = vi.mocked(supabase.storage.from);

const metin = FEES_METIN.belgeler;

interface BelgeSatiri {
  id: string;
  file_path: string;
  file_mime: string;
  created_at: string;
  status: 'bekliyor' | 'onaylandi' | 'reddedildi';
  payment_id: string | null;
  submitted_by: string;
}

function belge(overrides: Partial<BelgeSatiri> = {}): BelgeSatiri {
  return {
    id: 'r-1',
    file_path: 'org-1/inv-1/r-1.pdf',
    file_mime: 'application/pdf',
    created_at: '2026-11-20T10:00:00Z',
    status: 'onaylandi',
    payment_id: null,
    submitted_by: 'u-ben',
    ...overrides,
  };
}

// Thenable, kendini döndüren builder — fees-api.test.ts'teki kalıp.
function builder(result: { data: unknown; error: unknown }) {
  const b: Record<string, unknown> = {};
  for (const m of ['select', 'eq', 'is', 'order']) b[m] = vi.fn(() => b);
  b.then = (resolve: (v: unknown) => unknown, reject?: (e: unknown) => unknown) =>
    Promise.resolve(result).then(resolve, reject);
  return b;
}

// Belge listesi sorgusu: her çağrıda sıradaki sonucu döner (son sonuç tekrarlanır).
function belgeSorgusu(...sonuclar: { data: unknown; error: unknown }[]) {
  let i = 0;
  mockedFrom.mockImplementation(() => {
    const sonuc = sonuclar[Math.min(i, sonuclar.length - 1)];
    i += 1;
    return builder(sonuc) as never;
  });
}

function fatura(overrides: Partial<InvoiceRow> = {}): InvoiceRow {
  return {
    id: 'inv-1',
    childId: 'child-1',
    childFirstName: 'Elif',
    childLastName: 'Demir',
    classId: null,
    feePlanName: 'Tam Gün',
    dueDate: '2026-11-01',
    amount: 5000,
    paidTotal: 0,
    status: 'pending',
    note: null,
    ...overrides,
  };
}

function renderDialog() {
  return render(
    <QueryClientProvider client={createQueryClient()}>
      <Toaster />
      <OdemeBelgeleriDialog open onOpenChange={vi.fn()} orgId="org-1" invoice={fatura()} />
    </QueryClientProvider>,
  );
}

function dosyaGirisi(): HTMLInputElement {
  const input = document.querySelector('input[type="file"]');
  if (!(input instanceof HTMLInputElement)) throw new Error('dosya girişi yok');
  return input;
}

beforeEach(() => {
  vi.resetAllMocks();
});

describe('OdemeBelgeleriDialog — durumlar', () => {
  it('yükleniyor: sorgu beklerken liste yerine iskelet (aria-busy) görünür', async () => {
    mockedFrom.mockImplementation(() => ({ ...builder({ data: [], error: null }), then: () => new Promise(() => {}) }) as never);
    renderDialog();

    expect(await screen.findByRole('heading', { name: metin.baslik })).toBeInTheDocument();
    expect(screen.getByRole('dialog').querySelector('[aria-busy="true"]')).not.toBeNull();
    expect(screen.queryByText(metin.bos)).not.toBeInTheDocument();
  });

  it('boş: kartın boş durum metni', async () => {
    belgeSorgusu({ data: [], error: null });
    renderDialog();

    expect(await screen.findByText(metin.bos)).toBeInTheDocument();
    expect(screen.getByRole('dialog')).toHaveTextContent('Elif Demir');
  });

  it('hata: hata bloğu ve "Tekrar dene" sorguyu yeniden çalıştırır', async () => {
    // createQueryClient `retry: 1` — ilk iki deneme hata, üçüncüsü (Tekrar dene) boş liste.
    const hata = { data: null, error: { message: 'boom' } };
    belgeSorgusu(hata, hata, { data: [], error: null });
    renderDialog();

    // Varsayılan yeniden deneme gecikmesi ~1 sn; bekleme süresi buna göre uzatılır.
    const uyari = await screen.findByRole('alert', {}, { timeout: 4000 });
    expect(uyari).toHaveTextContent(metin.hata.baslik);
    await userEvent.click(within(uyari).getByRole('button'));
    expect(await screen.findByText(metin.bos)).toBeInTheDocument();
  });

  it('dolu: satırda tür ve eklenme günü, "Görüntüle" imzalı adresi yeni sekmede açar', async () => {
    belgeSorgusu({ data: [belge()], error: null });
    mockedInvoke.mockResolvedValue({ data: { url: 'https://ornek/payment-receipts/imzali' }, error: null });
    const acici = vi.spyOn(window, 'open').mockReturnValue(null);
    renderDialog();

    const liste = await screen.findByRole('list', { name: metin.listeAria });
    expect(within(liste).getByText('PDF')).toBeInTheDocument();
    expect(within(liste).getByText(metin.eklenme('20.11.2026'))).toBeInTheDocument();

    await userEvent.click(within(liste).getByRole('button', { name: metin.goruntule }));
    await waitFor(() =>
      expect(acici).toHaveBeenCalledWith('https://ornek/payment-receipts/imzali', '_blank', 'noopener,noreferrer'),
    );
    expect(mockedInvoke).toHaveBeenCalledWith('manage-payment-receipts', {
      body: { action: 'sign-view', path: 'org-1/inv-1/r-1.pdf' },
    });
    acici.mockRestore();
  });
});

describe('OdemeBelgeleriDialog — belge ekleme', () => {
  it('dosya seçimi request-upload → finalize zincirini declared_amount olmadan çağırır, liste tazelenir', async () => {
    belgeSorgusu({ data: [], error: null }, { data: [belge()], error: null });
    const uploadToSignedUrl = vi.fn().mockResolvedValue({ data: {}, error: null });
    mockedStorageFrom.mockReturnValue({ uploadToSignedUrl } as never);
    mockedInvoke
      .mockResolvedValueOnce({ data: { path: 'org-1/inv-1/r-1.pdf', token: 'tok', upload_sig: 'sig' }, error: null })
      .mockResolvedValueOnce({ data: { path: 'org-1/inv-1/r-1.pdf', receipt_id: 'r-1' }, error: null });
    renderDialog();
    await screen.findByText(metin.bos);

    const file = new File(['%PDF-1.4'], 'dekont.pdf', { type: 'application/pdf' });
    await userEvent.upload(dosyaGirisi(), file);

    expect(await screen.findByText(metin.eklendi)).toBeInTheDocument();
    expect(mockedInvoke.mock.calls.map((c) => (c[1] as { body: { action: string } }).body.action)).toEqual([
      'request-upload',
      'finalize',
    ]);
    expect(mockedInvoke.mock.calls[0]?.[1]).toEqual({
      body: {
        action: 'request-upload',
        organization_id: 'org-1',
        invoice_id: 'inv-1',
        file_name: 'dekont.pdf',
        content_type: 'application/pdf',
      },
    });
    expect((mockedInvoke.mock.calls[1]?.[1] as { body: object }).body).not.toHaveProperty('declared_amount');
    expect(uploadToSignedUrl).toHaveBeenCalledWith('org-1/inv-1/r-1.pdf', 'tok', file);
    expect(await screen.findByRole('list', { name: metin.listeAria })).toBeInTheDocument();
  });

  it('yanlış tür ağa çıkmadan kartın metniyle reddedilir', async () => {
    belgeSorgusu({ data: [], error: null });
    renderDialog();
    await screen.findByText(metin.bos);

    const kullanici = userEvent.setup({ applyAccept: false });
    await kullanici.upload(dosyaGirisi(), new File(['x'], 'not.txt', { type: 'text/plain' }));

    expect(await screen.findByText('Yalnız PDF, JPG, PNG ya da WebP dosyası eklenebilir.')).toBeInTheDocument();
    expect(mockedInvoke).not.toHaveBeenCalled();
    expect(mockedStorageFrom).not.toHaveBeenCalled();
  });

  it('10 MB üstü dosya ağa çıkmadan kartın metniyle reddedilir', async () => {
    belgeSorgusu({ data: [], error: null });
    renderDialog();
    await screen.findByText(metin.bos);

    const buyuk = new File(['x'], 'buyuk.pdf', { type: 'application/pdf' });
    Object.defineProperty(buyuk, 'size', { value: 10 * 1024 * 1024 + 1 });
    await userEvent.upload(dosyaGirisi(), buyuk);

    expect(await screen.findByText('Dosya en fazla 10 MB olabilir.')).toBeInTheDocument();
    expect(mockedInvoke).not.toHaveBeenCalled();
  });

  it('gecersiz_durum (iptal edilmiş aidat) → kartın metni', async () => {
    belgeSorgusu({ data: [], error: null });
    mockedStorageFrom.mockReturnValue({ uploadToSignedUrl: vi.fn().mockResolvedValue({ data: {}, error: null }) } as never);
    mockedInvoke
      .mockResolvedValueOnce({ data: { path: 'p', token: 't', upload_sig: 's' }, error: null })
      .mockResolvedValueOnce({
        data: null,
        error: {
          name: 'FunctionsHttpError',
          message: 'Edge Function returned a non-2xx status code',
          context: { json: vi.fn().mockResolvedValue({ error: 'gecersiz_durum' }) },
        } as never,
      });
    renderDialog();
    await screen.findByText(metin.bos);

    await userEvent.upload(dosyaGirisi(), new File(['%PDF'], 'd.pdf', { type: 'application/pdf' }));

    expect(await screen.findByText('İptal edilmiş aidata belge eklenemez.')).toBeInTheDocument();
  });
});

describe('OdemeBelgeleriDialog — Kaldır', () => {
  it('yalnız durumu uygun satırda görünür (bekliyor ya da tahsilata bağlanmamış onaylı)', async () => {
    belgeSorgusu({
      data: [
        belge({ id: 'izinli-onayli', submitted_by: 'u-ben' }),
        belge({ id: 'izinli-bekliyor', status: 'bekliyor', submitted_by: 'u-ben' }),
        belge({ id: 'tahsilata-bagli', payment_id: 'pay-1', submitted_by: 'u-ben' }),
        belge({ id: 'reddedildi', status: 'reddedildi', submitted_by: 'u-ben' }),
      ],
      error: null,
    });
    renderDialog();

    const liste = await screen.findByRole('list', { name: metin.listeAria });
    const satirlar = within(liste).getAllByRole('listitem');
    const kaldirVar = satirlar.map((s) => within(s).queryByRole('button', { name: metin.kaldir }) !== null);
    expect(kaldirVar).toEqual([true, true, false, false]);
  });

  it('kurucu / yönetici başkasının eklediği belgeyi de kaldırabilir', async () => {
    belgeSorgusu({ data: [belge({ submitted_by: 'u-baska' })], error: null });
    renderDialog();

    const liste = await screen.findByRole('list', { name: metin.listeAria });
    expect(within(liste).getByRole('button', { name: metin.kaldir })).toBeInTheDocument();
  });

  it('onay penceresinden sonra manage-payment-receipts delete eylemini çağırır, boş duruma döner', async () => {
    belgeSorgusu({ data: [belge()], error: null }, { data: [], error: null });
    mockedInvoke.mockResolvedValue({ data: { ok: true }, error: null });
    renderDialog();

    const liste = await screen.findByRole('list', { name: metin.listeAria });
    await userEvent.click(within(liste).getByRole('button', { name: metin.kaldir }));
    const onay = await screen.findByRole('dialog', { name: metin.kaldirOnay.baslik });
    expect(mockedInvoke).not.toHaveBeenCalled();
    await userEvent.click(within(onay).getByRole('button', { name: metin.kaldirOnay.onayla }));

    await waitFor(() =>
      expect(mockedInvoke).toHaveBeenCalledWith('manage-payment-receipts', {
        body: { action: 'delete', path: 'org-1/inv-1/r-1.pdf' },
      }),
    );
    expect(await screen.findByText(metin.kaldirildi)).toBeInTheDocument();
    expect(await screen.findByText(metin.bos)).toBeInTheDocument();
  });
});
