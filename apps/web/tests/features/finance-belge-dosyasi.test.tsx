// apps/web/tests/features/finance-belge-dosyasi.test.tsx
// G99 Koşu C (C3/C7) — features/finance/components/belge-dosyasi-alani.tsx:
// `dosyaOnKontrol` (tür/boyut ön kontrolü) ve `BelgeDosyasiAlani` bileşeninin üç
// görünümü (boş / seçilmiş dosya / mevcut dosya + kaldırıldı hâli). Ağ ya da
// veritabanı YOK: bileşen yalnız geri çağrıları tetikler; yükleme/silme/görüntüleme
// formun işidir (gider-formu/gelir-formu). Hata bildirimi `toast.error` ile
// verilir — bu yüzden her render <Toaster /> ile birlikte kurulur.
//
// `userEvent.setup({ applyAccept: false })`: varsayılan upload() input'un `accept`
// özniteliğine uymayan dosyaları SESSİZCE süzer (gerçek tarayıcı seçicisini
// taklit eder) ve change olayı hiç tetiklenmez; burada ölçülen şey TAM OLARAK
// accept'i atlayan yollara (sürükle-bırak, "tüm dosyalar" seçimi) karşı bileşenin
// KENDİ ön kontrolüdür (tests/routes/children-detail.test.tsx'teki `applyAccept: false` kalıbı).
import { describe, it, expect, vi } from 'vitest';
import type { ComponentProps } from 'react';
import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { BelgeDosyasiAlani, dosyaOnKontrol } from '../../src/features/finance/components/belge-dosyasi-alani';
import { FINANCE_DOC_ACCEPT_TYPES, FINANCE_DOC_MAX_BYTES } from '../../src/features/finance/api';
import { FINANCE_METIN } from '../../src/features/finance/messages';
import { Toaster } from '../../src/components/ui/toast';

const MB = 1024 * 1024;

// Büyük boyutlu dosya için gerçek bellek ayrılmaz: size özelliği örnek üzerinde
// geçersiz kılınır (File.prototype.size bir erişimcidir, kendi özellik onu gölgeler).
function dosya(ad: string, tur: string, boyut = 1024): File {
  const dosyaNesnesi = new File(['icerik'], ad, { type: tur });
  Object.defineProperty(dosyaNesnesi, 'size', { value: boyut });
  return dosyaNesnesi;
}

const BELGE = FINANCE_METIN.belge;
const HATA = FINANCE_METIN.hatalar;

describe('dosyaOnKontrol', () => {
  it('1 KB PDF geçer', () => {
    expect(dosyaOnKontrol(dosya('fatura.pdf', 'application/pdf'))).toBe('ok');
  });

  it('izinli dört türün hepsi geçer', () => {
    expect(FINANCE_DOC_ACCEPT_TYPES).toHaveLength(4);
    for (const tur of FINANCE_DOC_ACCEPT_TYPES) {
      expect(dosyaOnKontrol(dosya('belge', tur))).toBe('ok');
    }
  });

  it('izinli olmayan türler "tur" döner (exe, gif)', () => {
    expect(dosyaOnKontrol(dosya('kurulum.exe', 'application/x-msdownload'))).toBe('tur');
    expect(dosyaOnKontrol(dosya('animasyon.gif', 'image/gif'))).toBe('tur');
  });

  it('boş tür bilgisi de "tur" sayılır', () => {
    expect(dosyaOnKontrol(dosya('uzantisiz', ''))).toBe('tur');
  });

  it('11 MB dosya "boyut" döner', () => {
    expect(dosyaOnKontrol(dosya('buyuk.pdf', 'application/pdf', 11 * MB))).toBe('boyut');
  });

  it('tam 10 MB geçer; 10 MB + 1 bayt "boyut" olur (sınır değeri)', () => {
    expect(FINANCE_DOC_MAX_BYTES).toBe(10 * MB);
    expect(dosyaOnKontrol(dosya('sinir.pdf', 'application/pdf', FINANCE_DOC_MAX_BYTES))).toBe('ok');
    expect(dosyaOnKontrol(dosya('sinir.pdf', 'application/pdf', FINANCE_DOC_MAX_BYTES + 1))).toBe('boyut');
  });

  it('hem türü yanlış hem boyutu büyük dosyada TÜR önce raporlanır', () => {
    expect(dosyaOnKontrol(dosya('buyuk.exe', 'application/x-msdownload', 11 * MB))).toBe('tur');
  });
});

type AlanProps = ComponentProps<typeof BelgeDosyasiAlani>;

function renderAlan(ek: Partial<AlanProps> = {}) {
  const props: AlanProps = {
    mevcutKaldirildi: false,
    secilen: null,
    onSec: vi.fn(),
    onSecimiKaldir: vi.fn(),
    onMevcutKaldir: vi.fn(),
    onMevcutGeriAl: vi.fn(),
    ...ek,
  };
  const sonuc = render(
    <>
      <Toaster />
      <BelgeDosyasiAlani {...props} />
    </>,
  );
  const dosyaGirisleri = () => sonuc.container.querySelectorAll<HTMLInputElement>('input[type="file"]');
  return { props, dosyaGirisleri, ...sonuc };
}

describe('BelgeDosyasiAlani — boş görünüm', () => {
  it('başlık, "Dosya seç" düğmesi ve ipucu görünür; kök testid taşır', () => {
    renderAlan();

    const kok = screen.getByTestId('belge-dosyasi-alani');
    expect(kok).toHaveTextContent(BELGE.etiket);
    expect(screen.getByRole('group', { name: BELGE.etiket })).toBe(kok);
    expect(screen.getByRole('button', { name: BELGE.sec })).toBeInTheDocument();
    expect(screen.getByText(BELGE.ipucu)).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: BELGE.kaldir })).not.toBeInTheDocument();
  });

  it('DOM da tek dosya girişi var ve accept dört izinli türü taşır', () => {
    const { dosyaGirisleri } = renderAlan();

    expect(dosyaGirisleri()).toHaveLength(1);
    expect(dosyaGirisleri()[0]).toHaveAttribute('accept', 'application/pdf,image/jpeg,image/png,image/webp');
    expect(dosyaGirisleri()[0].getAttribute('accept')).toBe(FINANCE_DOC_ACCEPT_TYPES.join(','));
  });

  it('id verilirse "Dosya seç" düğmesine geçer', () => {
    renderAlan({ id: 'belge-giris' });

    expect(screen.getByRole('button', { name: BELGE.sec })).toHaveAttribute('id', 'belge-giris');
  });

  it('geçerli PDF seçilince onSec(file) çağrılır', async () => {
    const user = userEvent.setup({ applyAccept: false });
    const { props, dosyaGirisleri } = renderAlan();
    const pdf = dosya('fatura-ekim.pdf', 'application/pdf', 2 * MB);

    await user.upload(dosyaGirisleri()[0], pdf);

    expect(props.onSec).toHaveBeenCalledTimes(1);
    expect(props.onSec).toHaveBeenCalledWith(pdf);
  });

  it('11 MB PDF seçilince onSec ÇAĞRILMAZ ve dosya boyutu uyarısı görünür', async () => {
    const user = userEvent.setup({ applyAccept: false });
    const { props, dosyaGirisleri } = renderAlan();

    await user.upload(dosyaGirisleri()[0], dosya('buyuk.pdf', 'application/pdf', 11 * MB));

    expect(await screen.findByText(HATA.dosyaBoyutu)).toBeInTheDocument();
    expect(props.onSec).not.toHaveBeenCalled();
  });

  it('exe seçilince onSec ÇAĞRILMAZ ve dosya türü uyarısı görünür', async () => {
    const user = userEvent.setup({ applyAccept: false });
    const { props, dosyaGirisleri } = renderAlan();

    await user.upload(dosyaGirisleri()[0], dosya('kurulum.exe', 'application/x-msdownload'));

    expect(await screen.findByText(HATA.dosyaTuru)).toBeInTheDocument();
    expect(props.onSec).not.toHaveBeenCalled();
  });
});

describe('BelgeDosyasiAlani — seçilmiş dosya görünümü', () => {
  it('dosya adı ve boyutu (Türkçe ondalık virgül) görünür; mevcut dosya adı GİZLENİR', () => {
    renderAlan({ secilen: dosya('makbuz.pdf', 'application/pdf', 2.5 * MB), mevcutDosyaAdi: 'eski.pdf' });

    expect(screen.getByText('makbuz.pdf')).toBeInTheDocument();
    expect(screen.getByText(BELGE.boyut('2,5'))).toBeInTheDocument();
    expect(screen.queryByText('eski.pdf')).not.toBeInTheDocument();
  });

  it('çok küçük dosya en az "0,1 MB" gösterir', () => {
    renderAlan({ secilen: dosya('kucuk.pdf', 'application/pdf', 1024) });

    expect(screen.getByText(BELGE.boyut('0,1'))).toBeInTheDocument();
  });

  it('dosya girişi YOKTUR (aynı anda en fazla bir tetikleyici) ve "Kaldır" onSecimiKaldir çağırır', async () => {
    const user = userEvent.setup();
    const { props, dosyaGirisleri } = renderAlan({ secilen: dosya('makbuz.pdf', 'application/pdf') });

    expect(dosyaGirisleri()).toHaveLength(0);
    expect(screen.queryByRole('button', { name: BELGE.sec })).not.toBeInTheDocument();

    await user.click(screen.getByRole('button', { name: BELGE.kaldir }));

    expect(props.onSecimiKaldir).toHaveBeenCalledTimes(1);
    expect(props.onMevcutKaldir).not.toHaveBeenCalled();
  });
});

describe('BelgeDosyasiAlani — mevcut dosya görünümü', () => {
  it('mevcut dosya adı, "Belgeyi görüntüle", "Değiştir" ve "Kaldır" görünür; tek dosya girişi var', () => {
    const { dosyaGirisleri } = renderAlan({ mevcutDosyaAdi: 'fatura-ekim.pdf', onGoruntule: vi.fn() });

    expect(screen.getByText('fatura-ekim.pdf')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: BELGE.goruntule })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: BELGE.degistir })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: BELGE.kaldir })).toBeInTheDocument();
    expect(dosyaGirisleri()).toHaveLength(1);
    expect(screen.queryByRole('button', { name: BELGE.sec })).not.toBeInTheDocument();
  });

  it('"Belgeyi görüntüle" onGoruntule, "Kaldır" onMevcutKaldir çağırır', async () => {
    const user = userEvent.setup();
    const onGoruntule = vi.fn();
    const { props } = renderAlan({ mevcutDosyaAdi: 'fatura-ekim.pdf', onGoruntule });

    await user.click(screen.getByRole('button', { name: BELGE.goruntule }));
    expect(onGoruntule).toHaveBeenCalledTimes(1);

    await user.click(screen.getByRole('button', { name: BELGE.kaldir }));
    expect(props.onMevcutKaldir).toHaveBeenCalledTimes(1);
    expect(props.onSecimiKaldir).not.toHaveBeenCalled();
  });

  it('onGoruntule verilmezse "Belgeyi görüntüle" düğmesi YOKTUR', () => {
    renderAlan({ mevcutDosyaAdi: 'fatura-ekim.pdf' });

    expect(screen.queryByRole('button', { name: BELGE.goruntule })).not.toBeInTheDocument();
    expect(screen.getByRole('button', { name: BELGE.degistir })).toBeInTheDocument();
  });

  it('goruntuleniyor iken görüntüle düğmesi meşgul ve devre dışıdır', () => {
    renderAlan({ mevcutDosyaAdi: 'fatura-ekim.pdf', onGoruntule: vi.fn(), goruntuleniyor: true });

    const dugme = screen.getByRole('button', { name: new RegExp(BELGE.goruntule) });
    expect(dugme).toHaveAttribute('aria-busy', 'true');
    expect(dugme).toBeDisabled();
  });

  it('"Değiştir" ile seçilen geçerli dosya onSec çağırır', async () => {
    const user = userEvent.setup({ applyAccept: false });
    const { props, dosyaGirisleri } = renderAlan({ mevcutDosyaAdi: 'fatura-ekim.pdf' });
    const yeni = dosya('yeni.png', 'image/png', 3 * MB);

    await user.upload(dosyaGirisleri()[0], yeni);

    expect(props.onSec).toHaveBeenCalledWith(yeni);
  });

  it('mevcutKaldirildi iken not görünür; "Geri al" onMevcutGeriAl çağırır; Değiştir/Kaldır/görüntüle ve dosya girişi YOKTUR', async () => {
    const user = userEvent.setup();
    const { props, dosyaGirisleri } = renderAlan({
      mevcutDosyaAdi: 'fatura-ekim.pdf',
      mevcutKaldirildi: true,
      onGoruntule: vi.fn(),
    });

    expect(screen.getByText('fatura-ekim.pdf')).toBeInTheDocument();
    expect(screen.getByText(BELGE.kaldirildiNotu)).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: BELGE.kaldir })).not.toBeInTheDocument();
    expect(screen.queryByRole('button', { name: BELGE.degistir })).not.toBeInTheDocument();
    expect(screen.queryByRole('button', { name: BELGE.goruntule })).not.toBeInTheDocument();
    expect(dosyaGirisleri()).toHaveLength(0);

    await user.click(screen.getByRole('button', { name: BELGE.geriAl }));

    expect(props.onMevcutGeriAl).toHaveBeenCalledTimes(1);
  });
});
