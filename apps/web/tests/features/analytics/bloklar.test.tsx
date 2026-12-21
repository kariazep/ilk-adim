// apps/web/tests/features/analytics/bloklar.test.tsx — G87 Dalga B Sonnet-B.
// Üç analitik bloğunun (`yoklama-blogu`/`ogrenci-blogu`/`kartlar-blogu`;
// İletişim bloğu Y4-5a'da kalktı) 4 durumu (yükleniyor/hata/boş/hazır), StatDelta yön
// metinleri, doluluk aşımı rozeti, kura null↔dolu ve Excel sayfa sayısı
// kanıtı. Sorgular ELLE kurulmuş `UseQueryResult`-benzeri nesnelerdir
// (görev kartı adım 11 — gerçek `useAnalitik`/react-query akışı BURADA
// SINANMAZ, `tests/routes/reports-analytics.test.tsx`in işi). YALNIZ
// `../../../src/features/analytics/components/grafikler` (recharts,
// Sonnet-A) ve `../../../src/lib/excel` (exceljs) `vi.mock`'lanır — üç
// blok bileşeni, `BlokKabugu`, `StatDelta`, `ExcelAktarDugmesi`, `Badge`,
// `EmptyState`, `Stat` GERÇEKTİR (Sonnet-A'nın dosyaları — bkz. yoklama-
// blogu.tsx başlık yorumundaki ANALYTICS_METIN bağımlılık notu: bu dosyaların
// henüz diske düşmemiş olması "Cannot find module" ile sonuçlanabilir, bu
// BEKLENEN bir ara durumdur, bkz. rapor `engeller`).
import { describe, it, expect, vi, beforeEach } from 'vitest';
import type { ReactElement } from 'react';
import type { UseQueryResult } from '@tanstack/react-query';
import { render, screen, within, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { createMemoryRouter, RouterProvider } from 'react-router';
import type {
  AnalyticsAttendance,
  AnalyticsChildren,
  AnalyticsCards,
} from '@shared/analytics';

vi.mock('../../../src/features/analytics/components/grafikler', () => ({
  KatilimSerisi: () => <div data-testid="grafik-katilim" />,
  YeniKayitSerisi: () => <div data-testid="grafik-yeni-kayit" />,
  DagilimCubugu: (props: { satirlar: { etiket: string; deger: number }[] }) => (
    <div data-testid="grafik-dagilim">{props.satirlar.map((s) => `${s.etiket}:${s.deger}`).join(', ')}</div>
  ),
}));

vi.mock('../../../src/lib/excel', () => ({
  bosWorkbook: vi.fn().mockResolvedValue({}),
  sayfaEkle: vi.fn(),
  workbookIndir: vi.fn().mockResolvedValue(undefined),
}));

import { sayfaEkle } from '../../../src/lib/excel';
import { ANALYTICS_METIN } from '../../../src/features/analytics/messages';
import { LOTTERY_METIN } from '../../../src/features/lottery/messages';
import { YoklamaBlogu } from '../../../src/features/analytics/components/yoklama-blogu';
import { OgrenciBlogu } from '../../../src/features/analytics/components/ogrenci-blogu';
import { KartlarBlogu } from '../../../src/features/analytics/components/kartlar-blogu';

const mockedSayfaEkle = vi.mocked(sayfaEkle);

function sorguYukleniyor<T>(): UseQueryResult<T, Error> {
  return {
    data: undefined,
    isPending: true,
    isError: false,
    isSuccess: false,
    error: null,
    refetch: vi.fn(),
    status: 'pending',
  } as unknown as UseQueryResult<T, Error>;
}

function sorguHata<T>(refetch = vi.fn()): UseQueryResult<T, Error> {
  return {
    data: undefined,
    isPending: false,
    isError: true,
    isSuccess: false,
    error: new Error('boom'),
    refetch,
    status: 'error',
  } as unknown as UseQueryResult<T, Error>;
}

function sorguHazir<T>(data: T): UseQueryResult<T, Error> {
  return {
    data,
    isPending: false,
    isError: false,
    isSuccess: true,
    error: null,
    refetch: vi.fn(),
    status: 'success',
  } as unknown as UseQueryResult<T, Error>;
}

/** react-router `<Link>` bileşeni (kartlar-blogu.tsx) bir Router bağlamı gerektirir. */
function renderRotali(ui: ReactElement) {
  const router = createMemoryRouter([{ path: '/', element: ui }], { initialEntries: ['/'] });
  return render(<RouterProvider router={router} />);
}

const ARALIK_OZETI = '1-30 Eylül 2026';

// ════════════════════════════════════════════════════════════════════
// Sabit fikstürler — @shared/analytics şemalarına uyar (Dalga A, commit'li).
// ════════════════════════════════════════════════════════════════════

const YOKLAMA_BOS: AnalyticsAttendance = {
  ozet: { oran: null, onceki_oran: null, isaretli_gun: 0, okul_gunu: 20 },
  seri: [],
  siniflar: [],
  devamsizlar: [],
  mazeret: { pending: 0, approved: 0, rejected: 0 },
};

const YOKLAMA_HAZIR: AnalyticsAttendance = {
  ozet: { oran: 92, onceki_oran: 80, isaretli_gun: 10, okul_gunu: 12 },
  seri: [{ gun: '2026-09-01', present: 8, late: 1, excused: 1, absent: 0, oran: 90 }],
  siniflar: [{ class_id: 'class-1', name: 'Kelebekler', oran: 92, kayit: 10 }],
  devamsizlar: [{ child_id: 'child-1', ad: 'Ali Veli', absent: 3, excused: 1 }],
  mazeret: { pending: 2, approved: 1, rejected: 0 },
};

const OGRENCI_BOS: AnalyticsChildren = {
  ozet: { aktif: 0, yeni_kayit: 0, onceki_yeni_kayit: 0 },
  yeni_kayit_seri: [],
  durum: { active: 0, on_leave: 0, graduated: 0, left: 0 },
  yas_grubu: [],
  kampus: [],
  doluluk: [],
};

const OGRENCI_HAZIR: AnalyticsChildren = {
  ozet: { aktif: 24, yeni_kayit: 3, onceki_yeni_kayit: 1 },
  yeni_kayit_seri: [{ ay: '2026-09', sayi: 3 }],
  durum: { active: 24, on_leave: 1, graduated: 0, left: 0 },
  yas_grubu: [
    { age_group: '3-4 yaş', sayi: 10 },
    { age_group: 'sinifsiz', sayi: 2 },
  ],
  kampus: [{ location_id: 'loc-1', ad: 'Merkez', sayi: 24 }],
  doluluk: [
    { class_id: 'class-1', name: 'Kelebekler', capacity: 10, mevcut: 12 },
    { class_id: 'class-2', name: 'Arılar', capacity: 8, mevcut: 5 },
  ],
};

const KARTLAR_BOS: AnalyticsCards = {
  tahsilat: { faturalanan: 0, tahsil: 0, oran: null, onceki_oran: null, gecikmis: 0 },
  kura: null,
};

const KARTLAR_HAZIR: AnalyticsCards = {
  tahsilat: { faturalanan: 10000, tahsil: 9000, oran: 90, onceki_oran: 80, gecikmis: 2 },
  kura: {
    lottery_id: 'lot-1',
    period: '2027-2028',
    title: '2027-2028 Kura',
    status: 'locked',
    basvuru: 40,
    kontenjan: 20,
    yerlesen: 0,
  },
};

// `mockedSayfaEkle` modül-düzeyinde TEK mock — her testten önce çağrı
// sayacı sıfırlanır (her "Excel düğmesi" testinin kendi sayfa sayısını
// izole ölçmesi için, finance-analytics.test.tsx'teki `vi.resetAllMocks()`
// kalıbının dar kapsamlı eşdeğeri).
beforeEach(() => {
  mockedSayfaEkle.mockClear();
});

describe('YoklamaBlogu — 4 durum + StatDelta + Excel', () => {
  it('yükleniyor → iskelet (içerik YOK)', () => {
    const { container } = renderRotali(<YoklamaBlogu sorgu={sorguYukleniyor()} aralikOzeti={ARALIK_OZETI} />);
    expect(container.querySelector('.animate-pulse')).toBeInTheDocument();
    expect(screen.queryByText(ANALYTICS_METIN.yoklama.katilimOrani)).not.toBeInTheDocument();
  });

  it('hata → "Tekrar dene" tıklanınca refetch çağrılır', async () => {
    const refetch = vi.fn();
    const user = userEvent.setup();
    renderRotali(<YoklamaBlogu sorgu={sorguHata(refetch)} aralikOzeti={ARALIK_OZETI} />);

    const dugme = await screen.findByRole('button', { name: /tekrar dene/i });
    await user.click(dugme);
    expect(refetch).toHaveBeenCalled();
  });

  it('boş veri → ANALYTICS_METIN.durum.bos', async () => {
    renderRotali(<YoklamaBlogu sorgu={sorguHazir(YOKLAMA_BOS)} aralikOzeti={ARALIK_OZETI} />);
    expect(await screen.findByText(ANALYTICS_METIN.durum.bos)).toBeInTheDocument();
  });

  it('dolu veri → başlık + StatDelta değerleri + sınıf/devamsız tabloları', async () => {
    renderRotali(<YoklamaBlogu sorgu={sorguHazir(YOKLAMA_HAZIR)} aralikOzeti={ARALIK_OZETI} />);

    await screen.findByText(ANALYTICS_METIN.yoklama.baslik);
    expect(screen.getByText('10')).toBeInTheDocument(); // işaretli gün
    expect(screen.getByText('2')).toBeInTheDocument(); // bekleyen mazeret
    expect(screen.getByText('Kelebekler')).toBeInTheDocument(); // sınıf tablosu
    expect(screen.getByText('Ali Veli')).toBeInTheDocument(); // devamsız listesi
    // katılım oranı 92 > önceki 80 → 'artis' yönü.
    expect(screen.getAllByText(ANALYTICS_METIN.delta.artis).length).toBeGreaterThan(0);
    await screen.findByTestId('grafik-katilim');
  });

  it('Excel düğmesi blok başına TAM 3 sayfa ekler (seri/sınıflar/devamsızlar)', async () => {
    const user = userEvent.setup();
    renderRotali(<YoklamaBlogu sorgu={sorguHazir(YOKLAMA_HAZIR)} aralikOzeti={ARALIK_OZETI} />);

    const dugme = await screen.findByRole('button', { name: /excel/i });
    await user.click(dugme);

    await waitFor(() => expect(mockedSayfaEkle).toHaveBeenCalledTimes(3));
  });

  // G99-H2 — "Gün" kolonu gerçek tarih hücresidir: RPC `gun` alanını 'YYYY-AA-GG'
  // METNİ verir, kolonun `deger` fonksiyonu bunu UTC gece yarısı Date'e çevirir
  // (exceljs seri tarihi UTC'den hesaplar). Seri sayfası ADIYLA bulunur — çağrı
  // sırası varsayılmaz. Beklenen değer yalnız `Date.UTC(...)` ile yazılır: makine
  // saat diliminden bağımsız (yerel kurucu ya da getter KULLANILMAZ).
  async function gunKolonuAl(yoklama: AnalyticsAttendance) {
    const user = userEvent.setup();
    renderRotali(<YoklamaBlogu sorgu={sorguHazir(yoklama)} aralikOzeti={ARALIK_OZETI} />);

    await user.click(await screen.findByRole('button', { name: /excel/i }));
    await waitFor(() => expect(mockedSayfaEkle).toHaveBeenCalledTimes(3));

    const seriSayfasi = mockedSayfaEkle.mock.calls
      .map(([, sayfa]) => sayfa)
      .find((sayfa) => sayfa.sayfaAdi === ANALYTICS_METIN.excel.yoklama.sayfa.seri);
    expect(seriSayfasi).toBeDefined();
    const gunKolonu = seriSayfasi!.kolonlar.find((kolon) => kolon.baslik === ANALYTICS_METIN.excel.yoklama.kolon.gun);
    expect(gunKolonu).toBeDefined();
    return { gunKolonu: gunKolonu!, satir: seriSayfasi!.satirlar[0] };
  }

  it('Excel seri sayfasının Gün kolonu UTC gece yarısı Date döndürür', async () => {
    const { gunKolonu, satir } = await gunKolonuAl(YOKLAMA_HAZIR);

    expect(gunKolonu.tip).toBe('tarih');
    const deger = gunKolonu.deger(satir);
    expect(deger).toBeInstanceOf(Date);
    expect((deger as Date).getTime()).toBe(Date.UTC(2026, 8, 1)); // fikstür gun: '2026-09-01'
  });

  it('biçim dışı gün değeri boş hücre (null) verir', async () => {
    const bicimDisi: AnalyticsAttendance = {
      ...YOKLAMA_HAZIR,
      seri: [{ ...YOKLAMA_HAZIR.seri[0], gun: '01.09.2026' }],
    };
    const { gunKolonu, satir } = await gunKolonuAl(bicimDisi);

    expect(gunKolonu.deger(satir)).toBeNull();
  });
});

describe('OgrenciBlogu — 4 durum + doluluk aşımı rozeti + Excel', () => {
  it('yükleniyor → iskelet', () => {
    const { container } = renderRotali(<OgrenciBlogu sorgu={sorguYukleniyor()} aralikOzeti={ARALIK_OZETI} />);
    expect(container.querySelector('.animate-pulse')).toBeInTheDocument();
  });

  it('hata → "Tekrar dene" tıklanınca refetch çağrılır', async () => {
    const refetch = vi.fn();
    const user = userEvent.setup();
    renderRotali(<OgrenciBlogu sorgu={sorguHata(refetch)} aralikOzeti={ARALIK_OZETI} />);
    const dugme = await screen.findByRole('button', { name: /tekrar dene/i });
    await user.click(dugme);
    expect(refetch).toHaveBeenCalled();
  });

  it('boş veri → ANALYTICS_METIN.durum.bos', async () => {
    renderRotali(<OgrenciBlogu sorgu={sorguHazir(OGRENCI_BOS)} aralikOzeti={ARALIK_OZETI} />);
    expect(await screen.findByText(ANALYTICS_METIN.durum.bos)).toBeInTheDocument();
  });

  it('dolu veri → doluluk aşımı satırında rozet VAR, aşım yokken YOK', async () => {
    renderRotali(<OgrenciBlogu sorgu={sorguHazir(OGRENCI_HAZIR)} aralikOzeti={ARALIK_OZETI} />);

    await screen.findByText(ANALYTICS_METIN.ogrenci.baslik);
    // Kelebekler: capacity 10, mevcut 12 → aşım rozeti VAR.
    const kelebeklerSatiri = (await screen.findByText('Kelebekler')).closest('tr');
    expect(kelebeklerSatiri).not.toBeNull();
    expect(within(kelebeklerSatiri as HTMLElement).getByText(ANALYTICS_METIN.ogrenci.kapasiteAsimi)).toBeInTheDocument();
    // Arılar: capacity 8, mevcut 5 → aşım YOK.
    const arilarSatiri = screen.getByText('Arılar').closest('tr');
    expect(arilarSatiri).not.toBeNull();
    expect(within(arilarSatiri as HTMLElement).queryByText(ANALYTICS_METIN.ogrenci.kapasiteAsimi)).not.toBeInTheDocument();
    // DÜZELTME TURU 1 (Opus bulgusu, orta) — KÖK NEDEN BULUNDU ve ÇÖZÜLDÜ
    // (gevşetilmiş [data-testid*="dagilim"] seçici KALKTI, mock sınırını
    // ÖLÇEN tam eşleşmeye dönüldü): sorun "kararsız" değildi, DETERMİNİSTİKTİ
    // — OgrenciBlogu'nun İKİ farklı `lazy()` sarmalı (`YeniKayitSerisi` +
    // `DagilimCubugu`) AYNI render içinde AYRI AYRI `import('./grafikler')`
    // çağırıyordu; aynı modül belirtecine yapılan İKİNCİ ayrı dinamik
    // `import()` çağrısı `vi.mock`'un sahtesini DEĞİL gerçek (recharts)
    // modülü çözüyordu (yalnız BİRİNCİ çağrı — burada YeniKayitSerisi —
    // sahteleniyordu; tek-lazy'li diğer üç blokta bu ayrışma hiç DOĞMUYOR).
    // ogrenci-blogu.tsx artık İKİ lazy sarmalı TEK üst-kapsam `import()`
    // promise'inde PAYLAŞIYOR (bkz. o dosyanın başlık yorumu) — kök neden
    // ORTADAN KALKTI, bu assert artık mock sınırının GERÇEKTEN tuttuğunu
    // kanıtlar (tam 3 mock kapsayıcısı, gerçek testid `analitik-grafik-
    // dagilim` SIFIR).
    await waitFor(() => {
      expect(document.querySelectorAll('[data-testid="grafik-dagilim"]').length).toBe(3);
      expect(document.querySelectorAll('[data-testid="analitik-grafik-dagilim"]').length).toBe(0);
    });
  });

  it('Excel düğmesi blok başına TAM 3 sayfa ekler (seri/dağılımlar/doluluk)', async () => {
    const user = userEvent.setup();
    renderRotali(<OgrenciBlogu sorgu={sorguHazir(OGRENCI_HAZIR)} aralikOzeti={ARALIK_OZETI} />);
    const dugme = await screen.findByRole('button', { name: /excel/i });
    await user.click(dugme);
    await waitFor(() => expect(mockedSayfaEkle).toHaveBeenCalledTimes(3));
  });
});

describe('KartlarBlogu — 4 durum + kura null↔dolu + Excel', () => {
  it('yükleniyor → iskelet', () => {
    const { container } = renderRotali(<KartlarBlogu sorgu={sorguYukleniyor()} aralikOzeti={ARALIK_OZETI} />);
    expect(container.querySelector('.animate-pulse')).toBeInTheDocument();
  });

  it('hata → "Tekrar dene" tıklanınca refetch çağrılır', async () => {
    const refetch = vi.fn();
    const user = userEvent.setup();
    renderRotali(<KartlarBlogu sorgu={sorguHata(refetch)} aralikOzeti={ARALIK_OZETI} />);
    const dugme = await screen.findByRole('button', { name: /tekrar dene/i });
    await user.click(dugme);
    expect(refetch).toHaveBeenCalled();
  });

  it('boş veri (faturasız + kurasız) → ANALYTICS_METIN.durum.bos', async () => {
    renderRotali(<KartlarBlogu sorgu={sorguHazir(KARTLAR_BOS)} aralikOzeti={ARALIK_OZETI} />);
    expect(await screen.findByText(ANALYTICS_METIN.durum.bos)).toBeInTheDocument();
  });

  it('kura === null → EmptyState (kuraYok); finans/kura bağlantıları GERÇEK rotalara gider', async () => {
    const dolu: AnalyticsCards = { tahsilat: KARTLAR_HAZIR.tahsilat, kura: null };
    renderRotali(<KartlarBlogu sorgu={sorguHazir(dolu)} aralikOzeti={ARALIK_OZETI} />);

    await screen.findByText(ANALYTICS_METIN.kartlar.kuraYok);
    expect(screen.getByRole('link', { name: ANALYTICS_METIN.kartlar.finansBag })).toHaveAttribute(
      'href',
      '/finance/analytics',
    );
    expect(screen.getByRole('link', { name: ANALYTICS_METIN.kartlar.kuraBag })).toHaveAttribute(
      'href',
      '/lottery/results',
    );
  });

  it('kura dolu → durum Badge (LOTTERY_METIN.cekim.durum) + başvuru/kontenjan/yerleşen', async () => {
    renderRotali(<KartlarBlogu sorgu={sorguHazir(KARTLAR_HAZIR)} aralikOzeti={ARALIK_OZETI} />);

    await screen.findByText('2027-2028 Kura');
    expect(screen.getByText(LOTTERY_METIN.cekim.durum.locked)).toBeInTheDocument();
    expect(screen.getByText('40')).toBeInTheDocument();
    expect(screen.getByText('20')).toBeInTheDocument();
    expect(screen.queryByText(ANALYTICS_METIN.kartlar.kuraYok)).not.toBeInTheDocument();
  });

  it('bilinmeyen kura status → durum Badge HİÇ render edilmez (ham status YAZILMAZ, uydurma etiket de YOK)', async () => {
    const bilinmeyenDurum: AnalyticsCards = {
      tahsilat: KARTLAR_HAZIR.tahsilat,
      kura: { ...KARTLAR_HAZIR.kura!, status: 'bilinmeyen_durum' },
    };
    renderRotali(<KartlarBlogu sorgu={sorguHazir(bilinmeyenDurum)} aralikOzeti={ARALIK_OZETI} />);

    await screen.findByText('2027-2028 Kura');
    expect(screen.queryByText('bilinmeyen_durum')).not.toBeInTheDocument();
    // Kartın geri kalanı (başvuru/kontenjan/yerleşen) yine de görünür —
    // yalnız durum Badge'i tanımadığı statüde SESSİZCE atlanır.
    expect(screen.getByText('40')).toBeInTheDocument();
  });

  it('Excel düğmesi blok başına TAM 1 sayfa ekler (Özet)', async () => {
    const user = userEvent.setup();
    renderRotali(<KartlarBlogu sorgu={sorguHazir(KARTLAR_HAZIR)} aralikOzeti={ARALIK_OZETI} />);
    const dugme = await screen.findByRole('button', { name: /excel/i });
    await user.click(dugme);
    await waitFor(() => expect(mockedSayfaEkle).toHaveBeenCalledTimes(1));
  });
});
