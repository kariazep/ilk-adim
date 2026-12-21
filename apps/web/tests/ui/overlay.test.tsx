// apps/web/tests/ui/overlay.test.tsx
// Görev 10 — Grup 4a: Dialog · Sheet · ConfirmDialog (teknik-mimari.md §9.3/§9.4).
// jsdom notu: Radix Dialog jsdom'da sorunsuz çalışır — modal açıkken body'ye yazılan
// `pointer-events: none` user-event tıklamasını engellemez (overlay ve içerik
// `pointer-events: auto` taşır; body değeri 'diyalog kapanınca body pointer-events geri gelir'
// testinde ölçülür); animasyon (data-state) sınıfları burada görsel doğrulanamaz, yalnız
// açık/kapalı davranış ve erişilebilirlik bağları test edilir.
import { createRef, StrictMode, useEffect, useRef, useState } from 'react';
import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import {
  Dialog,
  DialogTrigger,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogDescription,
  DialogBody,
  DialogFooter,
} from '../../src/components/ui/dialog';
import {
  Sheet,
  SheetTrigger,
  SheetContent,
  SheetTitle,
  SheetDescription,
  SheetBody,
} from '../../src/components/ui/sheet';
import { ConfirmDialog } from '../../src/components/ui/confirm-dialog';
import { Button } from '../../src/components/ui/button';
import { Input } from '../../src/components/ui/input';

// Sınıf dizesi TAM token olarak okunur: `flex` gibi bir ad, alt dize eşleşmesiyle
// (`inline-flex`, `max-sm:flex`) sahte yeşil üretmesin diye `toContain` yalnız bu
// dizi üzerinde kullanılır.
function siniflar(el: Element): string[] {
  return el.className.split(/\s+/).filter(Boolean);
}

function TestDialog() {
  return (
    <Dialog>
      <DialogTrigger asChild>
        <Button>Aç</Button>
      </DialogTrigger>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>Çocuk Ekle</DialogTitle>
          <DialogDescription>Yeni bir çocuk kaydı oluşturun.</DialogDescription>
        </DialogHeader>
        <p>Form içeriği burada.</p>
        <DialogFooter>
          <Button variant="primary">Kaydet</Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}

describe('Dialog', () => {
  it('trigger tıklanınca içerik görünür; başlık/açıklama aria-labelledby/aria-describedby ile bağlı', async () => {
    const user = userEvent.setup();
    render(<TestDialog />);
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();

    await user.click(screen.getByRole('button', { name: 'Aç' }));

    const dialog = await screen.findByRole('dialog');
    const titleId = dialog.getAttribute('aria-labelledby');
    const descId = dialog.getAttribute('aria-describedby');
    expect(titleId).toBeTruthy();
    expect(descId).toBeTruthy();
    expect(document.getElementById(titleId as string)).toHaveTextContent('Çocuk Ekle');
    expect(document.getElementById(descId as string)).toHaveTextContent('Yeni bir çocuk kaydı oluşturun.');
  });

  it('açıldığında odak Content içine taşınır', async () => {
    const user = userEvent.setup();
    render(<TestDialog />);
    await user.click(screen.getByRole('button', { name: 'Aç' }));
    const dialog = await screen.findByRole('dialog');
    expect(dialog.contains(document.activeElement)).toBe(true);
  });

  it('Esc tuşuyla kapanır', async () => {
    const user = userEvent.setup();
    render(<TestDialog />);
    await user.click(screen.getByRole('button', { name: 'Aç' }));
    await screen.findByRole('dialog');

    await user.keyboard('{Escape}');
    await waitFor(() => expect(screen.queryByRole('dialog')).not.toBeInTheDocument());
  });

  // Modal Dialog açıkken Radix DismissableLayer `document.body`ye `pointer-events: none` yazar; kapanınca eski
  // değer geri yazılmazsa sayfa tıklanamaz kalır (upstream #4189 ikinci bulgusu; G116 K7).
  it('diyalog kapanınca body pointer-events geri gelir (Radix 1.3.1, #4189)', async () => {
    const user = userEvent.setup();
    render(<TestDialog />);
    await user.click(screen.getByRole('button', { name: 'Aç' }));
    await screen.findByRole('dialog');
    expect(document.body.style.pointerEvents).toBe('none');

    await user.keyboard('{Escape}');
    await waitFor(() => expect(screen.queryByRole('dialog')).not.toBeInTheDocument());
    await waitFor(() => expect(document.body.style.pointerEvents).toBe(''));
  });

  it('sağ üst X (aria-label="Kapat") butonuyla kapanır', async () => {
    const user = userEvent.setup();
    render(<TestDialog />);
    await user.click(screen.getByRole('button', { name: 'Aç' }));
    await screen.findByRole('dialog');

    await user.click(screen.getByRole('button', { name: 'Kapat' }));
    await waitFor(() => expect(screen.queryByRole('dialog')).not.toBeInTheDocument());
  });

  it('overlay (karartma) tıklanınca kapanır', async () => {
    // Radix DialogOverlay'in test-id'si yok (§9.4 — komponent koduna test'e
    // özel prop eklenmez); Overlay'i class imzasından ayırt ediyoruz: yalnız
    // Overlay `inset-0` taşır, Content ise `sm:inset-x-4 max-sm:inset-x-0
    // top-1/2` (Dialog v2 varsayılanı — altSayfa true; `max-sm:inset-x-0`
    // altSayfa varyantından gelir, öneksiz `inset-0` YALNIZ Overlay'de kalır,
    // seçici hâlâ tek elemana düşer) — `.fixed.inset-0.z-50` seçici DOM'da tek
    // elemana düşer.
    // Radix'in dışarı-tıklama (outside pointerdown) algısı gerçek bir
    // pointer olayı ister; jsdom'da Testing Library `user.click` bunu üretir
    // (brief §5 notu: body'deki `pointer-events: none` overlay tıklamasını engellemez —
    // overlay `pointer-events: auto` taşır; bkz. dosya başı jsdom notu).
    const user = userEvent.setup();
    render(<TestDialog />);
    await user.click(screen.getByRole('button', { name: 'Aç' }));
    await screen.findByRole('dialog');

    const overlay = document.querySelector('.fixed.inset-0.z-50');
    expect(overlay).not.toBeNull();
    await user.click(overlay as Element);
    await waitFor(() => expect(screen.queryByRole('dialog')).not.toBeInTheDocument());
  });

  it('DialogContent 375 px kalıbı: sm:inset-x-4 + mx-auto taşır; öneksiz inset-x-4, left-1/2 / w-full / -translate-x-1/2 taşımaz (G74 K2)', async () => {
    const user = userEvent.setup();
    render(<TestDialog />);
    await user.click(screen.getByRole('button', { name: 'Aç' }));
    const panel = await screen.findByRole('dialog');
    const kok = siniflar(panel);

    expect(kok).toContain('sm:inset-x-4');
    expect(kok).toContain('mx-auto');
    expect(kok).toContain('max-w-md');
    expect(kok).toContain('print:hidden');
    expect(kok).not.toContain('inset-x-4');
    expect(kok).not.toContain('left-1/2');
    expect(kok).not.toContain('w-full');
    expect(kok).not.toContain('-translate-x-1/2');
  });
});

describe('Dialog v2 — boyut sözleşmesi (G113 T3)', () => {
  // altSayfa sızıntı bekçisi — `altSayfa` DialogContent'te cva varyantıdır ve
  // `...props`tan ayrıştırılmazsa Radix Content üzerinden DOM öğesine akar. React,
  // bilinmeyen bir camelCase prop için "React does not recognize the `%s` prop…"
  // uyarısını DOSYA BAŞINA YALNIZ BİR KEZ verir ve prop adı biçim dizesinde değil
  // sonraki argümandadır (child-form.test.tsx'teki `String(c[0])` kalıbı burada
  // yetmez: her argüman taranır). Boolean değerli bilinmeyen nitelik DOM'a hiç
  // yazılmadığından nitelik iddiası tek başına sızıntıyı yakalayamaz — bu yüzden
  // altSayfa anahtarlı İLK render bu describe'ın içindedir ve bekçi yalnız burada
  // kuruludur.
  let hataCasusu: { mock: { calls: unknown[][] }; mockRestore: () => void } | undefined;

  beforeEach(() => {
    hataCasusu = vi.spyOn(console, 'error');
  });

  afterEach(() => {
    const sizan = (hataCasusu?.mock.calls ?? []).filter((cagri) =>
      cagri.some((arg) => String(arg).includes('altSayfa')),
    );
    hataCasusu?.mockRestore();
    hataCasusu = undefined;
    expect(sizan, 'altSayfa DOM öğesine sızmamalı (React bilinmeyen-prop uyarısı)').toEqual([]);
  });

  function BodyDialog({ kapatDugmesi, altSayfa }: { kapatDugmesi?: boolean; altSayfa?: boolean }) {
    return (
      <Dialog defaultOpen>
        <DialogContent kapatDugmesi={kapatDugmesi} {...(altSayfa === undefined ? {} : { altSayfa })}>
          <DialogHeader>
            <DialogTitle>Uzun içerik</DialogTitle>
            <DialogDescription>Açıklama satırı.</DialogDescription>
          </DialogHeader>
          <DialogBody className="flex flex-col gap-5" data-testid="govde">
            <p>İçerik</p>
          </DialogBody>
          <DialogFooter data-testid="altlik">
            <Button>Kaydet</Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    );
  }

  it('DialogContent kökü sütun düzeni ve azami yükseklik taşır; kök p-6 KALIR', () => {
    render(<BodyDialog />);
    const kok = siniflar(screen.getByRole('dialog'));

    for (const token of ['flex', 'flex-col', 'max-h-diyalog-azami', 'p-6', 'mx-auto', 'max-w-md']) {
      expect(kok, `kök sınıfı eksik: ${token}`).toContain(token);
    }
  });

  it('640 px altında alt sayfa: max-sm sınıfları kenara yaslar, üst yuvarlaklık kalır', () => {
    render(<BodyDialog />);
    const kok = siniflar(screen.getByRole('dialog'));

    for (const token of [
      'max-sm:inset-x-0',
      'max-sm:bottom-0',
      'max-sm:top-auto',
      'max-sm:translate-y-0',
      'max-sm:rounded-b-none',
      'max-sm:rounded-t-2xl',
      'sm:inset-x-4',
      'print:hidden',
    ]) {
      expect(kok, `kök sınıfı eksik: ${token}`).toContain(token);
    }
    expect(kok).not.toContain('inset-x-4');
  });

  it('DialogContent kökü overflow-y-auto taşır (güvenlik ağı: DialogBody kullanmayan uzun içerik panelin içinde kayar)', () => {
    render(<BodyDialog />);

    expect(siniflar(screen.getByRole('dialog'))).toContain('overflow-y-auto');
  });

  it('altSayfa={false}: alt sayfa sınıflarının hiçbiri yok; top-1/2 ve -translate-y-1/2 durur; 640 px altında iki yanda max-sm:inset-x-4', () => {
    render(<BodyDialog altSayfa={false} />);
    const kok = siniflar(screen.getByRole('dialog'));

    for (const token of [
      'max-sm:inset-x-0',
      'max-sm:bottom-0',
      'max-sm:top-auto',
      'max-sm:translate-y-0',
      'max-sm:rounded-b-none',
      'max-sm:rounded-t-2xl',
    ]) {
      expect(kok, `alt sayfa sınıfı olmamalı: ${token}`).not.toContain(token);
    }
    for (const token of ['top-1/2', '-translate-y-1/2', 'max-sm:inset-x-4', 'sm:inset-x-4']) {
      expect(kok, `kök sınıfı eksik: ${token}`).toContain(token);
    }
    expect(kok).not.toContain('inset-x-4');
  });

  it('altSayfa açıkça true: alt sayfa sınıfları varsayılandaki gibi var, max-sm:inset-x-4 yok', () => {
    render(<BodyDialog altSayfa />);
    const kok = siniflar(screen.getByRole('dialog'));

    for (const token of [
      'max-sm:inset-x-0',
      'max-sm:bottom-0',
      'max-sm:top-auto',
      'max-sm:translate-y-0',
      'max-sm:rounded-b-none',
      'max-sm:rounded-t-2xl',
    ]) {
      expect(kok, `kök sınıfı eksik: ${token}`).toContain(token);
    }
    expect(kok).not.toContain('max-sm:inset-x-4');
  });

  it('DialogBody kaydırma kabıdır: relative -mx-6 min-h-0 flex-1 overflow-y-auto px-6 pt-4 pb-1 + verilen className', () => {
    render(<BodyDialog />);
    const govde = screen.getByTestId('govde');
    const sinif = siniflar(govde);

    for (const token of ['relative', '-mx-6', 'min-h-0', 'flex-1', 'overflow-y-auto', 'px-6', 'pt-4', 'pb-1', 'flex', 'flex-col', 'gap-5']) {
      expect(sinif, `DialogBody sınıfı eksik: ${token}`).toContain(token);
    }
    // Açıklama ile gövde arası ≥ 16 px: gövde başlık bloğunun hemen ardından gelir
    // ve araya yalnız kendi üst dolgusu (pt-4 = 1rem = 16 px) girer.
    expect(govde.previousElementSibling).toBe(screen.getByRole('dialog').firstElementChild);
  });

  it('DialogBody ref iletir ve displayName taşır', () => {
    const ref = createRef<HTMLDivElement>();
    render(<DialogBody ref={ref}>İçerik</DialogBody>);

    expect(ref.current).toBeInstanceOf(HTMLDivElement);
    expect(DialogBody.displayName).toBe('DialogBody');
  });

  // Tam sınıf listesi (sıra dahil) — kaynaktaki tam dize grep'inin vitest karşılığı.
  // `relative` ilk token'dır: Radix Checkbox / Switch / Select form içinde `position: absolute`
  // gizli ayna öğeleri çizer; konumsuz gövdede bunlar DialogContent köküne bağlanıp kök
  // güvenlik ağını taşırıyordu (iki kaydırma kabı). jsdom yerleşim ölçmez; gerçek tarayıcı
  // kapısı masaüstü gerçek pencere testi `apps/desktop/tests/e2e/diyalog-boyut.spec.ts`tir.
  it('DialogBody className verilmezse sınıf listesi sözleşmenin tam dizesidir (sıra dahil, ilk token relative)', () => {
    render(<DialogBody data-testid="yalin-govde">İçerik</DialogBody>);

    expect(siniflar(screen.getByTestId('yalin-govde'))).toEqual(['relative', '-mx-6', 'min-h-0', 'flex-1', 'overflow-y-auto', 'px-6', 'pt-4', 'pb-1']);
  });

  it('DialogFooter mt-6 taşır; DialogHeader sınıfları aynen', () => {
    render(<BodyDialog />);

    expect(siniflar(screen.getByTestId('altlik'))).toContain('mt-6');
    const baslik = screen.getByRole('dialog').firstElementChild as HTMLElement;
    expect(siniflar(baslik)).toEqual(['flex', 'flex-col', 'gap-1.5', 'pr-8']);
  });

  it('kapatDugmesi verilmezse sağ üst Kapat düğmesi VAR (varsayılan true)', () => {
    render(<BodyDialog />);

    expect(screen.getByRole('button', { name: 'Kapat' })).toBeInTheDocument();
  });

  it('kapatDugmesi={false} sağ üst Kapat düğmesini çizmez ve DOM niteliği olmaz', () => {
    render(<BodyDialog kapatDugmesi={false} />);

    expect(screen.queryByRole('button', { name: 'Kapat' })).not.toBeInTheDocument();
    const nitelikler = screen
      .getByRole('dialog')
      .getAttributeNames()
      .map((ad) => ad.toLowerCase());
    expect(nitelikler).not.toContain('kapatdugmesi');
  });

  it('altSayfa DOM niteliği olmaz (false ve true)', () => {
    const nitelikAdlari = () =>
      screen
        .getByRole('dialog')
        .getAttributeNames()
        .map((ad) => ad.toLowerCase());

    const { unmount } = render(<BodyDialog altSayfa={false} />);
    expect(nitelikAdlari()).not.toContain('altsayfa');
    unmount();

    render(<BodyDialog altSayfa />);
    expect(nitelikAdlari()).not.toContain('altsayfa');
  });
});

describe('Sheet', () => {
  it('side="right" ve side="left" farklı konum sınıfları üretir', () => {
    const { rerender } = render(
      <Sheet defaultOpen>
        <SheetContent side="right" data-testid="panel">
          <SheetTitle>Menü</SheetTitle>
        </SheetContent>
      </Sheet>,
    );
    expect(screen.getByTestId('panel').className).toContain('right-0');

    rerender(
      <Sheet defaultOpen>
        <SheetContent side="left" data-testid="panel">
          <SheetTitle>Menü</SheetTitle>
        </SheetContent>
      </Sheet>,
    );
    expect(screen.getByTestId('panel').className).toContain('left-0');
  });

  it('trigger tıklanınca kenardan panel açılır', async () => {
    const user = userEvent.setup();
    render(
      <Sheet>
        <SheetTrigger asChild>
          <Button>Menüyü aç</Button>
        </SheetTrigger>
        <SheetContent side="right">
          <SheetTitle>Menü</SheetTitle>
          <SheetDescription>Gezinme bağlantıları.</SheetDescription>
        </SheetContent>
      </Sheet>,
    );
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: 'Menüyü aç' }));
    expect(await screen.findByRole('dialog')).toBeInTheDocument();
  });

  it('size verilmezse w-80 (bugünkü genişlik) taşır; kök flex-col ve p-6 kalır; size DOM niteliği olmaz', () => {
    render(
      <Sheet defaultOpen>
        <SheetContent data-testid="panel">
          <SheetTitle>Menü</SheetTitle>
        </SheetContent>
      </Sheet>,
    );
    const panel = screen.getByTestId('panel');
    const sinif = siniflar(panel);

    expect(sinif).toContain('w-80');
    expect(sinif).toContain('flex-col');
    expect(sinif).toContain('p-6');
    expect(sinif).not.toContain('w-full');
    expect(panel).not.toHaveAttribute('size');
  });

  it("size='md' w-full + max-w-md taşır, w-80 taşımaz", () => {
    render(
      <Sheet defaultOpen>
        <SheetContent size="md" data-testid="panel">
          <SheetTitle>Form</SheetTitle>
        </SheetContent>
      </Sheet>,
    );
    const sinif = siniflar(screen.getByTestId('panel'));

    expect(sinif).toContain('w-full');
    expect(sinif).toContain('max-w-md');
    expect(sinif).not.toContain('w-80');
  });

  it("size='lg' w-full + max-w-2xl taşır, w-80 taşımaz", () => {
    render(
      <Sheet defaultOpen>
        <SheetContent size="lg" data-testid="panel">
          <SheetTitle>Geniş form</SheetTitle>
        </SheetContent>
      </Sheet>,
    );
    const sinif = siniflar(screen.getByTestId('panel'));

    expect(sinif).toContain('w-full');
    expect(sinif).toContain('max-w-2xl');
    expect(sinif).not.toContain('w-80');
  });

  it('SheetBody kaydırma kabıdır: relative -mx-6 min-h-0 flex-1 overflow-y-auto px-6 pt-4 pb-1 + verilen className', () => {
    const ref = createRef<HTMLDivElement>();
    render(
      <Sheet defaultOpen>
        <SheetContent>
          <SheetTitle>Menü</SheetTitle>
          <SheetBody ref={ref} className="flex flex-col gap-3" data-testid="govde">
            İçerik
          </SheetBody>
        </SheetContent>
      </Sheet>,
    );
    const sinif = siniflar(screen.getByTestId('govde'));

    for (const token of ['relative', '-mx-6', 'min-h-0', 'flex-1', 'overflow-y-auto', 'px-6', 'pt-4', 'pb-1', 'flex', 'flex-col', 'gap-3']) {
      expect(sinif, `SheetBody sınıfı eksik: ${token}`).toContain(token);
    }
    expect(ref.current).toBeInstanceOf(HTMLDivElement);
    expect(SheetBody.displayName).toBe('SheetBody');
  });

  it('SheetBody className verilmezse sınıf listesi DialogBody ile aynı tam dizedir (sıra dahil, ilk token relative)', () => {
    render(<SheetBody data-testid="yalin-govde">İçerik</SheetBody>);

    expect(siniflar(screen.getByTestId('yalin-govde'))).toEqual(['relative', '-mx-6', 'min-h-0', 'flex-1', 'overflow-y-auto', 'px-6', 'pt-4', 'pb-1']);
  });
});

describe('ConfirmDialog', () => {
  const acilisOzellikleri = {
    title: 'Çocuk kaydını sil',
    description: 'Bu işlem geri alınamaz. Çocuğun tüm kayıtları kalıcı olarak silinecek.',
    confirmLabel: 'Evet, sil',
    tone: 'danger' as const,
    trigger: <Button variant="ghost">Kaydı sil</Button>,
  };

  it('onay butonuna tıklanınca onConfirm çağrılır; tone=danger onay butonuna danger sınıfı verir', async () => {
    const user = userEvent.setup();
    const onConfirm = vi.fn();
    render(<ConfirmDialog {...acilisOzellikleri} onConfirm={onConfirm} />);

    await user.click(screen.getByRole('button', { name: 'Kaydı sil' }));
    const confirmButton = await screen.findByRole('button', { name: 'Evet, sil' });
    expect(confirmButton.className).toContain('bg-semantic-danger');

    await user.click(confirmButton);
    expect(onConfirm).toHaveBeenCalledTimes(1);
  });

  it('Vazgeç butonuna tıklanınca onConfirm ÇAĞRILMAZ ve dialog kapanır', async () => {
    const user = userEvent.setup();
    const onConfirm = vi.fn();
    render(<ConfirmDialog {...acilisOzellikleri} onConfirm={onConfirm} />);

    await user.click(screen.getByRole('button', { name: 'Kaydı sil' }));
    await screen.findByRole('dialog');

    await user.click(screen.getByRole('button', { name: 'Vazgeç' }));
    await waitFor(() => expect(screen.queryByRole('dialog')).not.toBeInTheDocument());
    expect(onConfirm).not.toHaveBeenCalled();
  });

  it('sağ üst X (aria-label="Kapat") ile kapanır ve onConfirm ÇAĞRILMAZ', async () => {
    const user = userEvent.setup();
    const onConfirm = vi.fn();
    render(<ConfirmDialog {...acilisOzellikleri} onConfirm={onConfirm} />);

    await user.click(screen.getByRole('button', { name: 'Kaydı sil' }));
    await screen.findByRole('dialog');

    await user.click(screen.getByRole('button', { name: 'Kapat' }));
    await waitFor(() => expect(screen.queryByRole('dialog')).not.toBeInTheDocument());
    expect(onConfirm).not.toHaveBeenCalled();
  });

  it('loading=true iken onay butonu devre dışıdır', async () => {
    const user = userEvent.setup();
    render(<ConfirmDialog {...acilisOzellikleri} onConfirm={vi.fn()} loading />);

    await user.click(screen.getByRole('button', { name: 'Kaydı sil' }));
    const confirmButton = await screen.findByRole('button', { name: /evet, sil/i });
    expect(confirmButton).toBeDisabled();
  });

  it('tone=default (varsayılan) onay butonu primary sınıfı taşır (danger DEĞİL)', async () => {
    const user = userEvent.setup();
    render(
      <ConfirmDialog
        title="Değişiklikleri kaydet"
        description="Formdaki değişiklikler kaydedilecek."
        confirmLabel="Kaydet"
        onConfirm={vi.fn()}
        trigger={<Button variant="secondary">Kaydet ve kapat</Button>}
      />,
    );
    await user.click(screen.getByRole('button', { name: 'Kaydet ve kapat' }));
    const confirmButton = await screen.findByRole('button', { name: 'Kaydet' });
    expect(confirmButton.className).toContain('bg-natural-sage');
    expect(confirmButton.className).not.toContain('bg-semantic-danger');
  });
});

// Radix FocusScope kapanış odağını içerik DOM'dan kalktıktan SONRA bir setTimeout(0)
// içinde taşır; bu yüzden odak iddiaları `waitFor` ile beklenir (Esc'ten hemen sonra
// senkron `toHaveFocus` daima body görür). Açan düğmeler DialogTrigger / SheetTrigger
// KULLANMAZ: Fatura Üret, formlar ve Ctrl+K komut kutusu gibi durumla açılan diyaloglar
// Radix'in tetikleyici referansına sahip değildir.
describe('Odak dönüşü — açan öğe (K-G113-20)', () => {
  function DurumluDiyalog({
    onOpenChange,
    onCloseAutoFocus,
  }: {
    onOpenChange?: (acik: boolean) => void;
    onCloseAutoFocus?: (olay: Event) => void;
  }) {
    const [acik, setAcik] = useState(false);
    return (
      <>
        <Button onClick={() => setAcik(true)}>Fatura Üret</Button>
        <Dialog
          open={acik}
          onOpenChange={(deger) => {
            setAcik(deger);
            onOpenChange?.(deger);
          }}
        >
          <DialogContent onCloseAutoFocus={onCloseAutoFocus}>
            <DialogHeader>
              <DialogTitle>Faturalar</DialogTitle>
              <DialogDescription>Dönem faturaları üretilir.</DialogDescription>
            </DialogHeader>
            <DialogFooter>
              <Button>Tamam</Button>
            </DialogFooter>
          </DialogContent>
        </Dialog>
      </>
    );
  }

  function DurumluSheet({ onOpenChange }: { onOpenChange?: (acik: boolean) => void }) {
    const [acik, setAcik] = useState(false);
    return (
      <>
        <Button onClick={() => setAcik(true)}>Paneli aç</Button>
        <Sheet
          open={acik}
          onOpenChange={(deger) => {
            setAcik(deger);
            onOpenChange?.(deger);
          }}
        >
          <SheetContent>
            <SheetTitle>Panel</SheetTitle>
            <SheetDescription>Yan panel içeriği.</SheetDescription>
          </SheetContent>
        </Sheet>
      </>
    );
  }

  // Komut kutusu deseni: içerikte autoFocus taşıyan bir alan var. Odak içeriğe zaten
  // girdiği için Radix açılış kancasını hiç çağırmaz.
  function OtomatikOdakliDiyalog() {
    const [acik, setAcik] = useState(false);
    return (
      <>
        <Button onClick={() => setAcik(true)}>Ara</Button>
        <Dialog open={acik} onOpenChange={setAcik}>
          <DialogContent>
            <DialogTitle>Arama</DialogTitle>
            <DialogDescription>Aranacak metni yazın.</DialogDescription>
            <Input autoFocus aria-label="Arama metni" />
          </DialogContent>
        </Dialog>
      </>
    );
  }

  // PageContainer yönlendirme odağının benzetimi: diyalog kapanınca sayfanın başlığı
  // odağı alır. Tüketici kancası preventDefault ETMEZ.
  function SayfaOdakliDiyalog({ kapanis }: { kapanis: (olay: Event) => void }) {
    const [acik, setAcik] = useState(false);
    const oncekiAcik = useRef(false);
    const baslik = useRef<HTMLHeadingElement>(null);
    useEffect(() => {
      if (oncekiAcik.current && !acik) baslik.current?.focus();
      oncekiAcik.current = acik;
    }, [acik]);
    return (
      <>
        <h1 ref={baslik} tabIndex={-1}>
          Yeni sayfa
        </h1>
        <Button onClick={() => setAcik(true)}>Kaydet ve git</Button>
        <Dialog open={acik} onOpenChange={setAcik}>
          <DialogContent onCloseAutoFocus={kapanis}>
            <DialogTitle>Kayıt</DialogTitle>
            <DialogDescription>Kayıt tamamlanınca sayfa değişir.</DialogDescription>
          </DialogContent>
        </Dialog>
      </>
    );
  }

  it('durumla açılan Dialog (DialogTrigger yok) Esc ile kapanınca odak açan düğmeye döner', async () => {
    const user = userEvent.setup();
    const degisim = vi.fn();
    render(<DurumluDiyalog onOpenChange={degisim} />);
    const acan = screen.getByRole('button', { name: 'Fatura Üret' });

    await user.click(acan);
    const diyalog = await screen.findByRole('dialog');
    await waitFor(() => expect(diyalog.contains(document.activeElement)).toBe(true));

    await user.keyboard('{Escape}');
    expect(degisim).toHaveBeenLastCalledWith(false);
    await waitFor(() => expect(screen.queryByRole('dialog')).not.toBeInTheDocument());
    await waitFor(() => expect(acan).toHaveFocus());
  });

  it('durumla açılan Sheet (SheetTrigger yok) Esc ile kapanınca odak açan düğmeye döner', async () => {
    const user = userEvent.setup();
    const degisim = vi.fn();
    render(<DurumluSheet onOpenChange={degisim} />);
    const acan = screen.getByRole('button', { name: 'Paneli aç' });

    await user.click(acan);
    const panel = await screen.findByRole('dialog');
    await waitFor(() => expect(panel.contains(document.activeElement)).toBe(true));

    await user.keyboard('{Escape}');
    expect(degisim).toHaveBeenLastCalledWith(false);
    await waitFor(() => expect(screen.queryByRole('dialog')).not.toBeInTheDocument());
    await waitFor(() => expect(acan).toHaveFocus());
  });

  it('tüketici onCloseAutoFocus içinde preventDefault ederse açan düğmeye dönülmez, odak tüketicinin hedefinde kalır', async () => {
    const user = userEvent.setup();
    let hedef: HTMLElement | null = null;
    render(
      <>
        <Button>Özel hedef</Button>
        <DurumluDiyalog
          onCloseAutoFocus={(olay) => {
            olay.preventDefault();
            hedef?.focus();
          }}
        />
      </>,
    );
    hedef = screen.getByRole('button', { name: 'Özel hedef' });
    const acan = screen.getByRole('button', { name: 'Fatura Üret' });

    await user.click(acan);
    await screen.findByRole('dialog');
    await user.keyboard('{Escape}');

    await waitFor(() => expect(hedef).toHaveFocus());
    expect(acan).not.toHaveFocus();
  });

  it('DialogTrigger ile açılan diyalogda Esc sonrası odak tetikleyiciye döner (regresyon)', async () => {
    const user = userEvent.setup();
    render(<TestDialog />);
    const tetikleyici = screen.getByRole('button', { name: 'Aç' });

    await user.click(tetikleyici);
    await screen.findByRole('dialog');
    await user.keyboard('{Escape}');

    await waitFor(() => expect(tetikleyici).toHaveFocus());
  });

  it('içerikte autoFocus alanı varken (komut kutusu deseni, StrictMode altında) Esc sonrası odak açan düğmeye döner', async () => {
    const user = userEvent.setup();
    render(
      <StrictMode>
        <OtomatikOdakliDiyalog />
      </StrictMode>,
    );
    const acan = screen.getByRole('button', { name: 'Ara' });

    await user.click(acan);
    await waitFor(() => expect(screen.getByRole('textbox', { name: 'Arama metni' })).toHaveFocus());

    await user.keyboard('{Escape}');
    await waitFor(() => expect(acan).toHaveFocus());
  });

  it('kapanışta odağı başka bir öğe aldıysa (yönlendirme sonrası H1 benzetimi) açan düğme odağı geri almaz', async () => {
    const user = userEvent.setup();
    const kapanis = vi.fn();
    render(<SayfaOdakliDiyalog kapanis={kapanis} />);
    const acan = screen.getByRole('button', { name: 'Kaydet ve git' });
    const baslik = screen.getByRole('heading', { name: 'Yeni sayfa' });

    await user.click(acan);
    await screen.findByRole('dialog');
    await user.keyboard('{Escape}');

    await waitFor(() => expect(kapanis).toHaveBeenCalledTimes(1));
    expect(baslik).toHaveFocus();
    expect(acan).not.toHaveFocus();
  });
});
