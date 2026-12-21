// apps/web/tests/ui/date-picker.test.tsx
// Görev 12 — DatePicker (react-day-picker, tr locale) (teknik-mimari.md §9.3).
// jsdom notu: react-day-picker jsdom'da sorunsuz render eder. Tarihler sabit
// (2026 Temmuz) — 20'si Pazartesi (seçilebilir), 18'i Cumartesi (hafta sonu,
// disabled örneği). Tarih karşılaştırmalarında saat farkı tuzağına düşmemek
// için `toDateString()` ile aynı günü karşılaştırıyoruz.
//
// Düzeltme turu 1 (incelemeci bulgusu): react-day-picker'ın dahili varsayılan
// `labelDayButton`'ı locale'den bağımsız İngilizce "Today,"/"...selected"
// ekler üretiyordu (ekran okuyucuda karışık dil). `react-day-picker/locale`
// paketinin tr seti "Bugün, …"/"…, seçili" TÜRKÇE üretir — aşağıdaki test bu
// etiketin Türkçe olduğunu ve İngilizce "selected" kelimesini İÇERMEDİĞİNİ
// doğrular. "Bugün" (today) etiketi ayrıca test edilmiyor: gerçek sistem
// saatine bağlı olmadan deterministik doğrulamak sahte zamanlayıcı (fake
// timers) gerektirir ve Radix Popover'ın iç zamanlamasıyla (Presence/focus)
// çakışma riski taşır — kapsam dışı bırakıldı (isteğe bağlıydı).
import { describe, it, expect, vi, afterEach } from 'vitest';
import { render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { DatePicker, type DatePickerProps } from '../../src/components/ui/date-picker';
import { GunGezgini } from '../../src/components/ui/gun-gezgini';
import { UI_METIN } from '../../src/components/ui/messages';
import { TarihAraligiSecici } from '../../src/components/ui/tarih-araligi-secici';

const SABIT_TARIH = new Date(2026, 6, 15); // 15 Temmuz 2026 Çarşamba

afterEach(() => {
  // disableFuture testinin `vi.setSystemTime` ile sahtelediği `Date`'i
  // sonraki testlere SIZDIRMAMAK için (children-form.test.tsx'teki AYNI kalıp).
  vi.useRealTimers();
});

describe('DatePicker', () => {
  it('value verilmediğinde tetikte "Tarih seç" görünür', () => {
    render(<DatePicker onChange={vi.fn()} />);
    expect(screen.getByRole('button', { name: 'Tarih seç' })).toBeInTheDocument();
  });

  it('value verildiğinde tetikte dd.MM.yyyy formatlı metin görünür', () => {
    render(<DatePicker value={SABIT_TARIH} onChange={vi.fn()} />);
    expect(screen.getByRole('button', { name: '15.07.2026' })).toBeInTheDocument();
  });

  it('tetiğe tıklanınca takvim açılır ve Türkçe ay adı görünür', async () => {
    const user = userEvent.setup();
    render(<DatePicker value={SABIT_TARIH} onChange={vi.fn()} />);
    expect(screen.queryByRole('grid')).not.toBeInTheDocument();

    await user.click(screen.getByRole('button', { name: '15.07.2026' }));

    expect(await screen.findByRole('grid')).toBeInTheDocument();
    expect(screen.getByText('Temmuz 2026')).toBeInTheDocument();
  });

  it('seçili günün erişilebilir adı Türkçedir ("seçili" içerir, "selected" içermez)', async () => {
    const user = userEvent.setup();
    render(<DatePicker value={SABIT_TARIH} onChange={vi.fn()} />);

    await user.click(screen.getByRole('button', { name: '15.07.2026' }));
    await screen.findByRole('grid');

    const secilenGun = screen.getByRole('button', { name: /15 Temmuz 2026 Çarşamba, seçili/ });
    expect(secilenGun).toBeInTheDocument();
    expect(secilenGun.getAttribute('aria-label')).not.toMatch(/selected/i);
  });

  it('bir güne tıklanınca onChange doğru tarihle çağrılır ve takvim kapanır', async () => {
    const user = userEvent.setup();
    const onChange = vi.fn();
    render(<DatePicker value={SABIT_TARIH} onChange={onChange} />);

    await user.click(screen.getByRole('button', { name: '15.07.2026' }));
    await screen.findByRole('grid');

    await user.click(screen.getByRole('button', { name: '20 Temmuz 2026 Pazartesi' }));

    expect(onChange).toHaveBeenCalledTimes(1);
    const secilenTarih = onChange.mock.calls[0]?.[0] as Date;
    expect(secilenTarih.toDateString()).toBe(new Date(2026, 6, 20).toDateString());
    await waitFor(() => expect(screen.queryByRole('grid')).not.toBeInTheDocument());
  });

  it('disabled gün tıklanamaz — onChange ÇAĞRILMAZ', async () => {
    const user = userEvent.setup();
    const onChange = vi.fn();
    const haftaSonuKapali = (d: Date) => d.getDay() === 0 || d.getDay() === 6;
    render(<DatePicker value={SABIT_TARIH} onChange={onChange} disabled={haftaSonuKapali} />);

    await user.click(screen.getByRole('button', { name: '15.07.2026' }));
    await screen.findByRole('grid');

    const cumartesiGunu = screen.getByRole('button', { name: '18 Temmuz 2026 Cumartesi' });
    expect(cumartesiGunu).toBeDisabled();

    await user.click(cumartesiGunu);
    expect(onChange).not.toHaveBeenCalled();
    expect(screen.getByRole('grid')).toBeInTheDocument();
  });

  // Görev 5 (Aşama 9, /attendance) — gelecek-gün kapatma. `disabled` PROP'U
  // sözleşmesiyle AYNI mekanizmayı (react-day-picker `disabled`) kullanır,
  // yalnız sınırı bileşenin KENDİSİ hesaplar (`new Date()` — bugünün sonu).
  it('disableFuture: bugün seçilebilir, yarından itibaren günler kapalı', async () => {
    vi.setSystemTime(SABIT_TARIH);
    const user = userEvent.setup();
    const onChange = vi.fn();
    render(<DatePicker value={SABIT_TARIH} onChange={onChange} disableFuture />);

    await user.click(screen.getByRole('button', { name: '15.07.2026' }));
    await screen.findByRole('grid');

    const bugun = screen.getByRole('button', { name: /15 Temmuz 2026 Çarşamba/ });
    expect(bugun).not.toBeDisabled();

    const yarin = screen.getByRole('button', { name: '16 Temmuz 2026 Perşembe' });
    expect(yarin).toBeDisabled();

    await user.click(yarin);
    expect(onChange).not.toHaveBeenCalled();
  });

  it('error prop\'unda aria-invalid ve danger kenarlık sınıfı uygulanır', () => {
    render(<DatePicker onChange={vi.fn()} error />);
    const tetik = screen.getByRole('button', { name: 'Tarih seç' });
    expect(tetik).toHaveAttribute('aria-invalid', 'true');
    expect(tetik.className).toContain('border-semantic-danger');
  });
});

// G113 T4 — DatePicker v2: ay / yıl açılır listeleri (captionLayout dropdown), yazarak giriş
// (gg.aa.yyyy) ve açılışta odağın yazma kutusuna düşmemesi. jsdom düzen ve pointer-events ölçmez:
// gezinme çubuğunun açılır listeleri örtmemesi showcase'te elle doğrulanır.
async function takvimiAc(tetikAdi: string, ozellikler: Partial<DatePickerProps> = {}) {
  const user = userEvent.setup();
  const onChange = vi.fn();
  render(<DatePicker onChange={onChange} {...ozellikler} />);
  await user.click(screen.getByRole('button', { name: tetikAdi }));
  await screen.findByRole('grid');
  return { user, onChange };
}

const yilSecenekleri = () =>
  within(screen.getByRole('combobox', { name: 'Yılı seçin' })).getAllByRole('option');

describe('DatePicker v2 — ay / yıl listesi', () => {
  it('açılınca ay ve yıl açılır listeleri (combobox) görünür', async () => {
    await takvimiAc('15.07.2026', { value: SABIT_TARIH });
    expect(screen.getByRole('combobox', { name: 'Ayı seçin' })).toBeInTheDocument();
    expect(screen.getByRole('combobox', { name: 'Yılı seçin' })).toBeInTheDocument();
  });

  it('disableFuture: yıl listesinin son seçeneği bugünün yılıdır, sonraki yıl yok', async () => {
    vi.setSystemTime(SABIT_TARIH);
    await takvimiAc('15.07.2026', { value: SABIT_TARIH, disableFuture: true });
    expect(yilSecenekleri().at(-1)).toHaveTextContent('2026');
    expect(
      within(screen.getByRole('combobox', { name: 'Yılı seçin' })).queryByRole('option', { name: '2027' }),
    ).not.toBeInTheDocument();
  });

  it('startMonth verilince yıl listesi o yılda başlar, öncesi yok', async () => {
    await takvimiAc('15.07.2026', { value: SABIT_TARIH, startMonth: new Date(2018, 0) });
    expect(yilSecenekleri().at(0)).toHaveTextContent('2018');
    expect(
      within(screen.getByRole('combobox', { name: 'Yılı seçin' })).queryByRole('option', { name: '2017' }),
    ).not.toBeInTheDocument();
  });

  it('endMonth verilince yıl listesi o yılda biter, sonrası yok', async () => {
    await takvimiAc('15.07.2026', { value: SABIT_TARIH, endMonth: new Date(2028, 5) });
    expect(yilSecenekleri().at(-1)).toHaveTextContent('2028');
    expect(
      within(screen.getByRole('combobox', { name: 'Yılı seçin' })).queryByRole('option', { name: '2029' }),
    ).not.toBeInTheDocument();
  });

  it('varsayılan aralık: 1900 yılından bugünden 10 yıl sonrasına (disableFuture yokken)', async () => {
    vi.setSystemTime(SABIT_TARIH);
    await takvimiAc('15.07.2026', { value: SABIT_TARIH });
    expect(yilSecenekleri().at(0)).toHaveTextContent('1900');
    expect(yilSecenekleri().at(-1)).toHaveTextContent('2036');
  });

  it('4 yıl önceki doğum tarihi en çok 3 etkileşimde seçilir (yıl → ay → gün)', async () => {
    vi.setSystemTime(SABIT_TARIH);
    const { user, onChange } = await takvimiAc(UI_METIN.datePicker.sec, { disableFuture: true });

    // Takvimi açmak sayılmaz; yalnız seçim adımları sayılır.
    let adim = 0;
    await user.selectOptions(screen.getByRole('combobox', { name: 'Yılı seçin' }), '2022');
    adim += 1;
    await user.selectOptions(screen.getByRole('combobox', { name: 'Ayı seçin' }), 'Nisan');
    adim += 1;
    await user.click(screen.getByRole('button', { name: /^12 Nisan 2022/ }));
    adim += 1;

    expect(adim).toBeLessThanOrEqual(3);
    expect(onChange).toHaveBeenCalledTimes(1);
    expect((onChange.mock.calls[0]?.[0] as Date).toDateString()).toBe(new Date(2022, 3, 12).toDateString());
  });
});

describe('DatePicker v2 — yazarak giriş', () => {
  const yazmaKutusu = () => screen.getByRole('textbox', { name: UI_METIN.datePicker.yazarakGir });

  it('12.04.2022 + Enter → onChange bir kez doğru günle çağrılır ve takvim kapanır', async () => {
    const { user, onChange } = await takvimiAc(UI_METIN.datePicker.sec);
    await user.type(yazmaKutusu(), '12.04.2022{Enter}');

    expect(onChange).toHaveBeenCalledTimes(1);
    expect((onChange.mock.calls[0]?.[0] as Date).toDateString()).toBe(new Date(2022, 3, 12).toDateString());
    await waitFor(() => expect(screen.queryByRole('grid')).not.toBeInTheDocument());
  });

  it('ayraçsız 12042022 + Enter gg.aa.yyyy olarak okunur', async () => {
    const { user, onChange } = await takvimiAc(UI_METIN.datePicker.sec);
    await user.type(yazmaKutusu(), '12042022{Enter}');

    expect(onChange).toHaveBeenCalledTimes(1);
    expect((onChange.mock.calls[0]?.[0] as Date).toDateString()).toBe(new Date(2022, 3, 12).toDateString());
  });

  it('31.02.2022 + Enter → aria-invalid, hata metni görünür, onChange ÇAĞRILMAZ, takvim açık kalır', async () => {
    const { user, onChange } = await takvimiAc(UI_METIN.datePicker.sec);
    const girdi = yazmaKutusu();
    await user.type(girdi, '31.02.2022{Enter}');

    expect(girdi).toHaveAttribute('aria-invalid', 'true');
    expect(screen.getByText(UI_METIN.datePicker.gecersiz)).toBeInTheDocument();
    expect(girdi).toHaveAccessibleDescription(UI_METIN.datePicker.gecersiz);
    expect(onChange).not.toHaveBeenCalled();
    expect(screen.getByRole('grid')).toBeInTheDocument();
  });

  it('yeniden yazmaya başlayınca hata temizlenir', async () => {
    const { user } = await takvimiAc(UI_METIN.datePicker.sec);
    const girdi = yazmaKutusu();
    await user.type(girdi, '31.02.2022{Enter}');
    expect(screen.getByText(UI_METIN.datePicker.gecersiz)).toBeInTheDocument();

    await user.type(girdi, '1');
    expect(screen.queryByText(UI_METIN.datePicker.gecersiz)).not.toBeInTheDocument();
    expect(girdi).not.toHaveAttribute('aria-invalid');
  });

  it('disableFuture: gelecek bir tarih yazılırsa geçersiz sayılır, onChange çağrılmaz', async () => {
    vi.setSystemTime(SABIT_TARIH);
    const { user, onChange } = await takvimiAc(UI_METIN.datePicker.sec, { disableFuture: true });
    const girdi = yazmaKutusu();
    await user.type(girdi, '16.07.2026{Enter}');

    expect(girdi).toHaveAttribute('aria-invalid', 'true');
    expect(onChange).not.toHaveBeenCalled();
  });

  it('startMonth öncesi bir tarih yazılırsa geçersiz sayılır (yıl listesinde olmayan yıl yazılamaz)', async () => {
    const { user, onChange } = await takvimiAc(UI_METIN.datePicker.sec, { startMonth: new Date(2018, 0) });
    const girdi = yazmaKutusu();
    await user.type(girdi, '12.04.2017{Enter}');

    expect(girdi).toHaveAttribute('aria-invalid', 'true');
    expect(onChange).not.toHaveBeenCalled();
  });

  it('disabled gün eşleyicisi yazılan tarihe de uygulanır (hafta sonu kapalı)', async () => {
    const haftaSonuKapali = (d: Date) => d.getDay() === 0 || d.getDay() === 6;
    const { user, onChange } = await takvimiAc(UI_METIN.datePicker.sec, { disabled: haftaSonuKapali });
    const girdi = yazmaKutusu();
    // 18 Temmuz 2026 Cumartesi
    await user.type(girdi, '18.07.2026{Enter}');

    expect(girdi).toHaveAttribute('aria-invalid', 'true');
    expect(onChange).not.toHaveBeenCalled();
  });

  it('açılışta odak yazma kutusuna düşmez, açılır içeriğin içinde kalır', async () => {
    await takvimiAc('15.07.2026', { value: SABIT_TARIH });
    const icerik = screen.getByRole('dialog');

    await waitFor(() => expect(icerik).toContainElement(document.activeElement as HTMLElement));
    expect(document.activeElement).not.toBe(yazmaKutusu());
  });
});

// G113 T4 — TarihAraligiSecici: iki DatePicker + etiketler. Bitiş başlangıçtan önceye alınamaz;
// başlangıç mevcut bitişten sonraya alınırsa bitiş sıfırlanır (ters aralık oluşmaz).
describe('TarihAraligiSecici', () => {
  const BASLANGIC = new Date(2026, 2, 10);
  const BITIS = new Date(2026, 2, 20);

  it('varsayılan etiketler UI_METIN.tarihAraligi metnidir ve iki tetiği adlandırır', () => {
    render(<TarihAraligiSecici baslangic={undefined} bitis={undefined} onChange={vi.fn()} />);
    expect(screen.getByRole('button', { name: UI_METIN.tarihAraligi.baslangic })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: UI_METIN.tarihAraligi.bitis })).toBeInTheDocument();
  });

  it('etiketler prop\'u varsayılan etiketlerin yerine geçer', () => {
    render(
      <TarihAraligiSecici
        baslangic={undefined}
        bitis={undefined}
        onChange={vi.fn()}
        etiketler={{ baslangic: 'Giriş', bitis: 'Çıkış' }}
      />,
    );
    expect(screen.getByRole('button', { name: 'Giriş' })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Çıkış' })).toBeInTheDocument();
  });

  it('disabled iki tetiği de kapatır', () => {
    render(<TarihAraligiSecici baslangic={BASLANGIC} bitis={BITIS} onChange={vi.fn()} disabled />);
    expect(screen.getByRole('button', { name: UI_METIN.tarihAraligi.baslangic })).toBeDisabled();
    expect(screen.getByRole('button', { name: UI_METIN.tarihAraligi.bitis })).toBeDisabled();
  });

  it('error iki tetiğe de geçer (aria-invalid)', () => {
    render(<TarihAraligiSecici baslangic={BASLANGIC} bitis={BITIS} onChange={vi.fn()} error />);
    expect(screen.getByRole('button', { name: UI_METIN.tarihAraligi.baslangic })).toHaveAttribute('aria-invalid', 'true');
    expect(screen.getByRole('button', { name: UI_METIN.tarihAraligi.bitis })).toHaveAttribute('aria-invalid', 'true');
  });

  it('bitiş takviminde başlangıçtan önceki günler kapalı, başlangıç günü etkin', async () => {
    const user = userEvent.setup();
    render(<TarihAraligiSecici baslangic={BASLANGIC} bitis={BITIS} onChange={vi.fn()} />);
    await user.click(screen.getByRole('button', { name: UI_METIN.tarihAraligi.bitis }));
    await screen.findByRole('grid');

    expect(screen.getByRole('button', { name: /^5 Mart 2026/ })).toBeDisabled();
    expect(screen.getByRole('button', { name: /^10 Mart 2026/ })).not.toBeDisabled();
  });

  it('bitiş seçilince onChange başlangıcı koruyarak çağrılır', async () => {
    const user = userEvent.setup();
    const onChange = vi.fn();
    render(<TarihAraligiSecici baslangic={BASLANGIC} bitis={BITIS} onChange={onChange} />);
    await user.click(screen.getByRole('button', { name: UI_METIN.tarihAraligi.bitis }));
    await screen.findByRole('grid');
    await user.click(screen.getByRole('button', { name: /^25 Mart 2026/ }));

    expect(onChange).toHaveBeenCalledTimes(1);
    const aralik = onChange.mock.calls[0]?.[0] as { baslangic?: Date; bitis?: Date };
    expect(aralik.baslangic?.toDateString()).toBe(BASLANGIC.toDateString());
    expect(aralik.bitis?.toDateString()).toBe(new Date(2026, 2, 25).toDateString());
  });

  it('başlangıç mevcut bitişten sonraya alınırsa bitiş sıfırlanır', async () => {
    const user = userEvent.setup();
    const onChange = vi.fn();
    render(<TarihAraligiSecici baslangic={BASLANGIC} bitis={BITIS} onChange={onChange} />);
    await user.click(screen.getByRole('button', { name: UI_METIN.tarihAraligi.baslangic }));
    await screen.findByRole('grid');
    await user.click(screen.getByRole('button', { name: /^25 Mart 2026/ }));

    expect(onChange).toHaveBeenCalledTimes(1);
    const aralik = onChange.mock.calls[0]?.[0] as { baslangic?: Date; bitis?: Date };
    expect(aralik.baslangic?.toDateString()).toBe(new Date(2026, 2, 25).toDateString());
    expect(aralik.bitis).toBeUndefined();
  });
});

// G113 T4 — GunGezgini: önceki / sonraki gün, bugün ve tarih seçici tek grupta.
describe('GunGezgini', () => {
  it('grup erişilebilir adı UI_METIN.gunGezgini.aria; üç düğme ve tarih tetiği grubun içindedir', () => {
    render(<GunGezgini value={SABIT_TARIH} onChange={vi.fn()} />);
    const grup = screen.getByRole('group', { name: UI_METIN.gunGezgini.aria });
    expect(within(grup).getByRole('button', { name: UI_METIN.gunGezgini.onceki })).toBeInTheDocument();
    expect(within(grup).getByRole('button', { name: UI_METIN.gunGezgini.sonraki })).toBeInTheDocument();
    expect(within(grup).getByRole('button', { name: UI_METIN.gunGezgini.bugun })).toBeInTheDocument();
    expect(within(grup).getByRole('button', { name: '15.07.2026' })).toBeInTheDocument();
  });

  it('Önceki gün value − 1 gün, Sonraki gün value + 1 gün ile onChange çağırır', async () => {
    const user = userEvent.setup();
    const onChange = vi.fn();
    render(<GunGezgini value={SABIT_TARIH} onChange={onChange} />);

    await user.click(screen.getByRole('button', { name: UI_METIN.gunGezgini.onceki }));
    expect((onChange.mock.calls[0]?.[0] as Date).toDateString()).toBe(new Date(2026, 6, 14).toDateString());

    await user.click(screen.getByRole('button', { name: UI_METIN.gunGezgini.sonraki }));
    expect((onChange.mock.calls[1]?.[0] as Date).toDateString()).toBe(new Date(2026, 6, 16).toDateString());
  });

  it('disableFuture: değer bugünse Sonraki gün kapalı, dünse açık', () => {
    vi.setSystemTime(SABIT_TARIH);
    const { rerender } = render(<GunGezgini value={SABIT_TARIH} onChange={vi.fn()} disableFuture />);
    expect(screen.getByRole('button', { name: UI_METIN.gunGezgini.sonraki })).toBeDisabled();
    expect(screen.getByRole('button', { name: UI_METIN.gunGezgini.onceki })).not.toBeDisabled();

    rerender(<GunGezgini value={new Date(2026, 6, 14)} onChange={vi.fn()} disableFuture />);
    expect(screen.getByRole('button', { name: UI_METIN.gunGezgini.sonraki })).not.toBeDisabled();
  });

  it('disableFuture yokken Sonraki gün bugünden sonrasına da gider', () => {
    vi.setSystemTime(SABIT_TARIH);
    render(<GunGezgini value={SABIT_TARIH} onChange={vi.fn()} />);
    expect(screen.getByRole('button', { name: UI_METIN.gunGezgini.sonraki })).not.toBeDisabled();
  });

  it('Bugün düğmesi değer bugünse kapalı, değilse bugünü seçer', async () => {
    vi.setSystemTime(SABIT_TARIH);
    const user = userEvent.setup();
    const onChange = vi.fn();
    const { rerender } = render(<GunGezgini value={SABIT_TARIH} onChange={onChange} />);
    expect(screen.getByRole('button', { name: UI_METIN.gunGezgini.bugun })).toBeDisabled();

    rerender(<GunGezgini value={new Date(2026, 6, 10)} onChange={onChange} />);
    const bugun = screen.getByRole('button', { name: UI_METIN.gunGezgini.bugun });
    expect(bugun).not.toBeDisabled();
    await user.click(bugun);

    expect(onChange).toHaveBeenCalledTimes(1);
    expect((onChange.mock.calls[0]?.[0] as Date).toDateString()).toBe(SABIT_TARIH.toDateString());
  });

  it('tarih tetiğiyle seçilen gün onChange ile bildirilir; seçili güne yeniden tıklamak (temizleme) bildirilmez', async () => {
    const user = userEvent.setup();
    const onChange = vi.fn();
    render(<GunGezgini value={SABIT_TARIH} onChange={onChange} />);

    await user.click(screen.getByRole('button', { name: '15.07.2026' }));
    await screen.findByRole('grid');
    await user.click(screen.getByRole('button', { name: /^20 Temmuz 2026/ }));
    expect(onChange).toHaveBeenCalledTimes(1);
    expect((onChange.mock.calls[0]?.[0] as Date).toDateString()).toBe(new Date(2026, 6, 20).toDateString());

    await user.click(screen.getByRole('button', { name: '15.07.2026' }));
    await screen.findByRole('grid');
    await user.click(screen.getByRole('button', { name: /^15 Temmuz 2026.*seçili/ }));
    expect(onChange).toHaveBeenCalledTimes(1);
  });
});
