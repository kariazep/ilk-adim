// apps/web/tests/features/fees/payment-sheet.test.tsx
// Y5-6 (K-Y5-18 (a)) — tahsilat penceresindeki "Tahsil eden" alanı.
// İki katman sınanır:
// (1) PaymentSheet bileşeni — `recordPayment` sahtedir; alanın değeri
//     `receivedByName` olarak gönderilir (boşken null).
// (2) features/fees/api.ts GERÇEK hâli (`vi.importActual`) — supabase istemcisi
//     sahtedir; `recordPayment` yükünde `received_by_name` anahtarı, `fetchChildFees`
//     ödeme seçiminde `received_by_name` kolonu ölçülür.
import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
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
vi.mock('../../../src/features/fees/api', async (importOriginal) => {
  const actual = await importOriginal<typeof import('../../../src/features/fees/api')>();
  return { ...actual, recordPayment: vi.fn() };
});

import { supabase } from '../../../src/lib/supabase';
import { createQueryClient } from '../../../src/lib/query';
import { Toaster } from '../../../src/components/ui/toast';
import { FEES_METIN } from '../../../src/features/fees/messages';
import { recordPayment, type InvoiceFilters, type InvoiceRow } from '../../../src/features/fees/api';
import { PaymentSheet } from '../../../src/features/fees/components/payment-sheet';

const mockedRecordPayment = vi.mocked(recordPayment);
const mockedFrom = vi.mocked(supabase.from);
const mockedInvoke = vi.mocked(supabase.functions.invoke);

const INVOICE_ID = '55555555-5555-4555-8555-555555555555';
const SABIT_TARIH = new Date(2026, 6, 15); // 15 Temmuz 2026 Çarşamba
const FILTRE: InvoiceFilters = { status: null, classId: null, month: null };
const alanlar = FEES_METIN.faturalar.tahsilat.alanlar;

function fatura(overrides: Partial<InvoiceRow> = {}): InvoiceRow {
  return {
    id: INVOICE_ID,
    childId: 'child-1',
    childFirstName: 'Elif',
    childLastName: 'Demir',
    classId: 'class-1',
    feePlanName: 'Tam Gün',
    dueDate: '2026-07-01',
    amount: 5000,
    paidTotal: 1000,
    status: 'partial',
    note: null,
    ...overrides,
  };
}

function renderSheet() {
  return render(
    <QueryClientProvider client={createQueryClient()}>
      <Toaster />
      <PaymentSheet open onOpenChange={vi.fn()} orgId="org-1" filters={FILTRE} invoice={fatura()} />
    </QueryClientProvider>,
  );
}

async function zorunlulariDoldur(user: ReturnType<typeof userEvent.setup>, sheet: HTMLElement) {
  await user.type(within(sheet).getByLabelText(alanlar.amount.etiket, { exact: false }), '4000');
  await user.click(within(sheet).getByLabelText(alanlar.paidAt.etiket, { exact: false }));
  await screen.findByRole('grid');
  await user.click(screen.getByRole('button', { name: /15 Temmuz 2026 Çarşamba/ }));
  await waitFor(() => expect(screen.queryByRole('grid')).not.toBeInTheDocument());
}

beforeEach(() => {
  vi.resetAllMocks();
});

afterEach(() => {
  vi.useRealTimers();
});

describe('PaymentSheet — "Tahsil eden" alanı (Y5-6)', () => {
  it('alan notun üstündedir ve yardım metnini gösterir', async () => {
    renderSheet();
    const sheet = await screen.findByRole('dialog');

    const tahsilEden = within(sheet).getByLabelText(alanlar.receivedByName.etiket, { exact: false });
    const not = within(sheet).getByLabelText(alanlar.note.etiket, { exact: false });
    expect(tahsilEden).toHaveAttribute('maxLength', '120');
    // DOCUMENT_POSITION_FOLLOWING: "Not" alanı "Tahsil eden"den SONRA gelir.
    expect(tahsilEden.compareDocumentPosition(not) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
    expect(within(sheet).getByText(alanlar.receivedByName.aciklama)).toBeInTheDocument();
  });

  it('alan doluyken recordPayment receivedByName: "Ayşe Yılmaz" ile çağrılır (kırpılmış)', async () => {
    vi.setSystemTime(SABIT_TARIH);
    mockedRecordPayment.mockResolvedValue('paid');
    const user = userEvent.setup();
    renderSheet();
    const sheet = await screen.findByRole('dialog');

    await zorunlulariDoldur(user, sheet);
    await user.type(within(sheet).getByLabelText(alanlar.receivedByName.etiket, { exact: false }), ' Ayşe Yılmaz ');
    await user.click(within(sheet).getByRole('button', { name: FEES_METIN.faturalar.tahsilat.kaydet }));

    await waitFor(() =>
      expect(mockedRecordPayment).toHaveBeenCalledWith('org-1', {
        invoiceId: INVOICE_ID,
        amount: 4000,
        paidAt: '2026-07-15',
        method: 'cash',
        note: null,
        receivedByName: 'Ayşe Yılmaz',
      }),
    );
  });

  it('alan boşken recordPayment receivedByName: null ile çağrılır', async () => {
    vi.setSystemTime(SABIT_TARIH);
    mockedRecordPayment.mockResolvedValue('paid');
    const user = userEvent.setup();
    renderSheet();
    const sheet = await screen.findByRole('dialog');

    await zorunlulariDoldur(user, sheet);
    await user.click(within(sheet).getByRole('button', { name: FEES_METIN.faturalar.tahsilat.kaydet }));

    await waitFor(() =>
      expect(mockedRecordPayment).toHaveBeenCalledWith('org-1', {
        invoiceId: INVOICE_ID,
        amount: 4000,
        paidAt: '2026-07-15',
        method: 'cash',
        note: null,
        receivedByName: null,
      }),
    );
  });
});

describe('features/fees/api.ts — received_by_name (Y5-6, gerçek modül)', () => {
  it('recordPayment yükünde received_by_name anahtarı vardır (boşken null)', async () => {
    const gercek = await vi.importActual<typeof import('../../../src/features/fees/api')>(
      '../../../src/features/fees/api',
    );
    mockedInvoke.mockResolvedValue({ data: { data: 'paid' }, error: null });

    await gercek.recordPayment('org-1', {
      invoiceId: INVOICE_ID,
      amount: 4000,
      paidAt: '2026-07-15',
      method: 'cash',
      note: null,
      receivedByName: 'Ayşe Yılmaz',
    });
    await gercek.recordPayment('org-1', {
      invoiceId: INVOICE_ID,
      amount: 4000,
      paidAt: '2026-07-15',
      method: 'cash',
      note: null,
      receivedByName: null,
    });

    const yukler = mockedInvoke.mock.calls.map(
      (cagri) => (cagri[1] as { body: { payload: Record<string, unknown> } }).body.payload,
    );
    expect(yukler[0]).toHaveProperty('received_by_name', 'Ayşe Yılmaz');
    expect(yukler[1]).toHaveProperty('received_by_name', null);
  });

  it('fetchChildFees ödeme seçim metni received_by_name içerir; değer receivedByName olarak döner', async () => {
    const gercek = await vi.importActual<typeof import('../../../src/features/fees/api')>(
      '../../../src/features/fees/api',
    );
    function builder(result: { data: unknown; error: unknown }) {
      const b = {
        select: vi.fn(),
        eq: vi.fn(),
        is: vi.fn(),
        in: vi.fn(),
        order: vi.fn(),
        limit: vi.fn(),
        then: (resolve: (v: typeof result) => unknown, reject?: (e: unknown) => unknown) =>
          Promise.resolve(result).then(resolve, reject),
      };
      for (const ad of ['select', 'eq', 'is', 'in', 'order', 'limit'] as const) b[ad].mockReturnValue(b);
      return b;
    }
    const invoices = builder({ data: [], error: null });
    const payments = builder({
      data: [
        {
          id: 'pay-1',
          amount: '1000.00',
          paid_at: '2026-07-20',
          method: 'cash',
          received_by_name: 'Ayşe Yılmaz',
          invoices: { due_date: '2026-08-01' },
        },
      ],
      error: null,
    });
    mockedFrom.mockImplementation(((tablo: string) =>
      tablo === 'payments' ? payments : invoices) as unknown as typeof supabase.from);

    const sonuc = await gercek.fetchChildFees('org-1', 'child-1');

    const secim = payments.select.mock.calls[0]?.[0] as string;
    expect(secim).toContain('received_by_name');
    expect(sonuc.recentPayments[0]?.receivedByName).toBe('Ayşe Yılmaz');
  });
});
