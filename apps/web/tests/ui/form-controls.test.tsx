import { describe, it, expect, vi } from 'vitest';
import { createRef } from 'react';
import { render, screen, fireEvent, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { z } from 'zod';
import { Input } from '../../src/components/ui/input';
import { Textarea } from '../../src/components/ui/textarea';
import { Select, SelectTrigger, SelectValue, SelectContent, SelectItem } from '../../src/components/ui/select';
import { Checkbox } from '../../src/components/ui/checkbox';
import { RadioGroup, RadioGroupItem } from '../../src/components/ui/radio-group';
import { Switch } from '../../src/components/ui/switch';
import { Label } from '../../src/components/ui/label';
import { FormField } from '../../src/components/ui/form-field';

describe('Input', () => {
  it('boş: placeholder görünür + Label ile eşleşir', () => {
    render(
      <>
        <Label htmlFor="ad">Ad</Label>
        <Input id="ad" placeholder="Adınızı girin" />
      </>,
    );
    const input = screen.getByLabelText('Ad');
    expect(input).toHaveAttribute('placeholder', 'Adınızı girin');
    expect(input).toHaveValue('');
  });

  it('dolu: yazılan değeri tutar', async () => {
    const user = userEvent.setup();
    render(
      <>
        <Label htmlFor="ad">Ad</Label>
        <Input id="ad" />
      </>,
    );
    const input = screen.getByLabelText('Ad');
    await user.type(input, 'Ayşe');
    expect(input).toHaveValue('Ayşe');
  });

  it('error: aria-invalid + kenarlık sınıfı', () => {
    render(<Input aria-label="Ad" error />);
    const input = screen.getByRole('textbox', { name: 'Ad' });
    expect(input).toHaveAttribute('aria-invalid', 'true');
    expect(input.className).toContain('border-semantic-danger');
  });

  // G113 K-G113-9 / K-G113-10 / C05 — TAM sınıf token'ı (`split`): alt dize
  // eşleşmesi YANILTIR, `border-natural-border` `border-natural-border-strong`un
  // ön ekidir.
  it('G113 — varsayılan kenarlık border-natural-border-strong taşır, border-natural-border taşımaz', () => {
    render(<Input aria-label="Ad" />);
    const siniflar = screen.getByRole('textbox', { name: 'Ad' }).className.split(/\s+/);
    expect(siniflar).toContain('border-natural-border-strong');
    expect(siniflar).not.toContain('border-natural-border');
  });

  it('G113 — placeholder text-natural-text-secondary (muted DEĞİL), dokunmatikte pointer-coarse:text-dokunmatik', () => {
    render(<Input aria-label="Ad" />);
    const siniflar = screen.getByRole('textbox', { name: 'Ad' }).className.split(/\s+/);
    expect(siniflar).toContain('placeholder:text-natural-text-secondary');
    expect(siniflar).not.toContain('placeholder:text-natural-text-muted');
    expect(siniflar).toContain('pointer-coarse:text-dokunmatik');
  });

  it('disabled: etkileşime kapalı', () => {
    render(<Input aria-label="Ad" disabled />);
    expect(screen.getByRole('textbox', { name: 'Ad' })).toBeDisabled();
  });

  it('klavye: Tab ile odak alır', async () => {
    const user = userEvent.setup();
    render(<Input aria-label="Ad" />);
    await user.tab();
    expect(screen.getByRole('textbox', { name: 'Ad' })).toHaveFocus();
  });

  it('ref <input> elemanına ulaşır', () => {
    const ref = createRef<HTMLInputElement>();
    render(<Input ref={ref} aria-label="Ad" />);
    expect(ref.current).toBeInstanceOf(HTMLInputElement);
  });
});

describe('Textarea', () => {
  it('boş: placeholder görünür + Label ile eşleşir', () => {
    render(
      <>
        <Label htmlFor="not">Not</Label>
        <Textarea id="not" placeholder="Notunuzu girin" />
      </>,
    );
    const textarea = screen.getByLabelText('Not');
    expect(textarea).toHaveAttribute('placeholder', 'Notunuzu girin');
    expect(textarea).toHaveValue('');
  });

  it('dolu: yazılan değeri tutar', async () => {
    const user = userEvent.setup();
    render(
      <>
        <Label htmlFor="not">Not</Label>
        <Textarea id="not" />
      </>,
    );
    const textarea = screen.getByLabelText('Not');
    await user.type(textarea, 'Merhaba dünya');
    expect(textarea).toHaveValue('Merhaba dünya');
  });

  it('error: aria-invalid + kenarlık sınıfı', () => {
    render(<Textarea aria-label="Not" error />);
    const textarea = screen.getByRole('textbox', { name: 'Not' });
    expect(textarea).toHaveAttribute('aria-invalid', 'true');
    expect(textarea.className).toContain('border-semantic-danger');
  });

  // G113 K-G113-9 / K-G113-10 / C05 — Input ile aynı tam sınıf token'ı kalıbı.
  it('G113 — varsayılan kenarlık border-natural-border-strong taşır, border-natural-border taşımaz', () => {
    render(<Textarea aria-label="Not" />);
    const siniflar = screen.getByRole('textbox', { name: 'Not' }).className.split(/\s+/);
    expect(siniflar).toContain('border-natural-border-strong');
    expect(siniflar).not.toContain('border-natural-border');
  });

  it('G113 — placeholder text-natural-text-secondary (muted DEĞİL), dokunmatikte pointer-coarse:text-dokunmatik', () => {
    render(<Textarea aria-label="Not" />);
    const siniflar = screen.getByRole('textbox', { name: 'Not' }).className.split(/\s+/);
    expect(siniflar).toContain('placeholder:text-natural-text-secondary');
    expect(siniflar).not.toContain('placeholder:text-natural-text-muted');
    expect(siniflar).toContain('pointer-coarse:text-dokunmatik');
  });

  it('disabled: etkileşime kapalı', () => {
    render(<Textarea aria-label="Not" disabled />);
    expect(screen.getByRole('textbox', { name: 'Not' })).toBeDisabled();
  });

  it('klavye: Tab ile odak alır', async () => {
    const user = userEvent.setup();
    render(<Textarea aria-label="Not" />);
    await user.tab();
    expect(screen.getByRole('textbox', { name: 'Not' })).toHaveFocus();
  });

  it('ref <textarea> elemanına ulaşır', () => {
    const ref = createRef<HTMLTextAreaElement>();
    render(<Textarea ref={ref} aria-label="Not" />);
    expect(ref.current).toBeInstanceOf(HTMLTextAreaElement);
  });
});

describe('Checkbox', () => {
  it('boş: işaretsiz render edilir + Label ile eşleşir (tıklama)', async () => {
    const user = userEvent.setup();
    render(
      <>
        <Label htmlFor="kabul">Şartları kabul ediyorum</Label>
        <Checkbox id="kabul" />
      </>,
    );
    const checkbox = screen.getByRole('checkbox', { name: 'Şartları kabul ediyorum' });
    expect(checkbox).toHaveAttribute('data-state', 'unchecked');
    await user.click(screen.getByText('Şartları kabul ediyorum'));
    expect(checkbox).toHaveAttribute('data-state', 'checked');
  });

  it('dolu (checked): işaretli render edilir', () => {
    render(<Checkbox aria-label="Şartlar" checked />);
    expect(screen.getByRole('checkbox', { name: 'Şartlar' })).toHaveAttribute('data-state', 'checked');
  });

  it('error: aria-invalid + kenarlık sınıfı', () => {
    render(<Checkbox aria-label="Şartlar" error />);
    const checkbox = screen.getByRole('checkbox', { name: 'Şartlar' });
    expect(checkbox).toHaveAttribute('aria-invalid', 'true');
    expect(checkbox.className).toContain('border-semantic-danger');
  });

  // G113 K-G113-9 — TAM sınıf token'ı (alt dize `border-natural-border`i
  // `border-natural-border-strong` içinde de bulurdu).
  it('G113 — varsayılan kenarlık border-natural-border-strong taşır, border-natural-border taşımaz', () => {
    render(<Checkbox aria-label="Şartlar" />);
    const siniflar = screen.getByRole('checkbox', { name: 'Şartlar' }).className.split(/\s+/);
    expect(siniflar).toContain('border-natural-border-strong');
    expect(siniflar).not.toContain('border-natural-border');
  });

  it('disabled: etkileşime kapalı', () => {
    render(<Checkbox aria-label="Şartlar" disabled />);
    expect(screen.getByRole('checkbox', { name: 'Şartlar' })).toBeDisabled();
  });

  it('klavye: Space ile işaretler', async () => {
    const onCheckedChange = vi.fn();
    const user = userEvent.setup();
    render(<Checkbox aria-label="Şartlar" onCheckedChange={onCheckedChange} />);
    const checkbox = screen.getByRole('checkbox', { name: 'Şartlar' });
    checkbox.focus();
    await user.keyboard(' ');
    expect(onCheckedChange).toHaveBeenCalledWith(true);
  });
});

describe('RadioGroup', () => {
  it('boş: hiçbiri seçili değilken render edilir + Label ile eşleşir', () => {
    render(
      <RadioGroup aria-label="Yaş grubu">
        <div className="flex items-center gap-2">
          <RadioGroupItem id="kucuk" value="kucuk" />
          <Label htmlFor="kucuk">Küçük</Label>
        </div>
        <div className="flex items-center gap-2">
          <RadioGroupItem id="buyuk" value="buyuk" />
          <Label htmlFor="buyuk">Büyük</Label>
        </div>
      </RadioGroup>
    );
    const radios = screen.getAllByRole('radio');
    expect(radios).toHaveLength(2);
    expect(radios.every((r) => r.getAttribute('data-state') === 'unchecked')).toBe(true);
    expect(screen.getByRole('radio', { name: 'Küçük' })).toBeInTheDocument();
  });

  it('dolu: defaultValue ile bir seçenek işaretli gelir', () => {
    render(
      <RadioGroup aria-label="Yaş grubu" defaultValue="buyuk">
        <RadioGroupItem id="kucuk" value="kucuk" aria-label="Küçük" />
        <RadioGroupItem id="buyuk" value="buyuk" aria-label="Büyük" />
      </RadioGroup>
    );
    expect(screen.getByRole('radio', { name: 'Büyük' })).toHaveAttribute('data-state', 'checked');
    expect(screen.getByRole('radio', { name: 'Küçük' })).toHaveAttribute('data-state', 'unchecked');
  });

  it('error: aria-invalid + kenarlık sınıfı her item için', () => {
    render(
      <RadioGroup aria-label="Yaş grubu">
        <RadioGroupItem id="kucuk" value="kucuk" aria-label="Küçük" error />
      </RadioGroup>
    );
    const radio = screen.getByRole('radio', { name: 'Küçük' });
    expect(radio).toHaveAttribute('aria-invalid', 'true');
    expect(radio.className).toContain('border-semantic-danger');
  });

  // G113 K-G113-9 — TAM sınıf token'ı (checkbox ile aynı kalıp).
  it('G113 — varsayılan kenarlık border-natural-border-strong taşır, border-natural-border taşımaz', () => {
    render(
      <RadioGroup aria-label="Yaş grubu">
        <RadioGroupItem id="kucuk" value="kucuk" aria-label="Küçük" />
      </RadioGroup>
    );
    const siniflar = screen.getByRole('radio', { name: 'Küçük' }).className.split(/\s+/);
    expect(siniflar).toContain('border-natural-border-strong');
    expect(siniflar).not.toContain('border-natural-border');
  });

  it('disabled: grup etkileşime kapalı', () => {
    render(
      <RadioGroup aria-label="Yaş grubu" disabled>
        <RadioGroupItem id="kucuk" value="kucuk" aria-label="Küçük" />
      </RadioGroup>
    );
    expect(screen.getByRole('radio', { name: 'Küçük' })).toBeDisabled();
  });

  it('klavye: ok tuşları ile seçenekler arası gezinir', async () => {
    render(
      <RadioGroup aria-label="Yaş grubu">
        <RadioGroupItem id="kucuk" value="kucuk" aria-label="Küçük" />
        <RadioGroupItem id="buyuk" value="buyuk" aria-label="Büyük" />
      </RadioGroup>
    );
    const kucuk = screen.getByRole('radio', { name: 'Küçük' });
    const buyuk = screen.getByRole('radio', { name: 'Büyük' });
    kucuk.focus();
    // Not: user.keyboard() gerçekçi keydown+keyup çifti gönderiyor; Radix'in
    // roving-focus odak taşıma (setTimeout ile ertelenmiş) + "ok tuşu basılıydı"
    // referansı, keyup senkron olarak sıfırladığı için erken tetiklenen odakta
    // seçim gerçekleşmiyor (bilinen jsdom zamanlama inceliği). fireEvent.keyDown
    // yalnız keydown gönderir; gerçek klavye erişimini (odak + seçim) doğrular.
    fireEvent.keyDown(kucuk, { key: 'ArrowDown' });
    await waitFor(() => expect(buyuk).toHaveFocus());
    await waitFor(() => expect(buyuk).toHaveAttribute('data-state', 'checked'));
  });
});

describe('Switch', () => {
  it('boş (kapalı): render edilir + Label ile eşleşir (tıklama)', async () => {
    const user = userEvent.setup();
    render(
      <>
        <Label htmlFor="bildirim">Bildirimler</Label>
        <Switch id="bildirim" />
      </>,
    );
    const switchEl = screen.getByRole('switch', { name: 'Bildirimler' });
    expect(switchEl).toHaveAttribute('data-state', 'unchecked');
    await user.click(screen.getByText('Bildirimler'));
    expect(switchEl).toHaveAttribute('data-state', 'checked');
  });

  it('dolu (açık): checked render edilir, açık renk sınıfı uygulanır', () => {
    render(<Switch aria-label="Bildirimler" checked />);
    const switchEl = screen.getByRole('switch', { name: 'Bildirimler' });
    expect(switchEl).toHaveAttribute('data-state', 'checked');
    expect(switchEl.className).toContain('data-[state=checked]:bg-natural-sage');
  });

  it('error: aria-invalid + kenarlık sınıfı', () => {
    render(<Switch aria-label="Bildirimler" error />);
    const switchEl = screen.getByRole('switch', { name: 'Bildirimler' });
    expect(switchEl).toHaveAttribute('aria-invalid', 'true');
    expect(switchEl.className).toContain('border-semantic-danger');
  });

  // G113 K-G113-9 — kapalı iz bg-natural-border-strong (beyaz düğme noktasıyla
  // 3:1 arayüz eşiği); açık iz bg-natural-sage AYNEN. TAM sınıf token'ı:
  // `bg-natural-border`, `bg-natural-border-strong`un ön ekidir.
  it('G113 — kapalı iz bg-natural-border-strong taşır, bg-natural-border taşımaz; açık iz bg-natural-sage aynen', () => {
    render(<Switch aria-label="Bildirimler" />);
    const siniflar = screen.getByRole('switch', { name: 'Bildirimler' }).className.split(/\s+/);
    expect(siniflar).toContain('bg-natural-border-strong');
    expect(siniflar).not.toContain('bg-natural-border');
    expect(siniflar).toContain('data-[state=checked]:bg-natural-sage');
  });

  it('disabled: etkileşime kapalı', () => {
    render(<Switch aria-label="Bildirimler" disabled />);
    expect(screen.getByRole('switch', { name: 'Bildirimler' })).toBeDisabled();
  });

  it('klavye: Space ile açar/kapatır', async () => {
    const onCheckedChange = vi.fn();
    const user = userEvent.setup();
    render(<Switch aria-label="Bildirimler" onCheckedChange={onCheckedChange} />);
    const switchEl = screen.getByRole('switch', { name: 'Bildirimler' });
    switchEl.focus();
    await user.keyboard(' ');
    expect(onCheckedChange).toHaveBeenCalledWith(true);
  });
});

describe('Select', () => {
  // jsdom'da Radix Select'in pointer-capture/scrollIntoView davranışı eksik
  // (bkz. brief notu); açma/seçme etkileşimi yerine render + erişilebilirlik
  // ve durum (error/disabled) doğrulaması ile sınırlanıyor. Görsel/işlevsel
  // açma-seçme davranışı /dev/showcase'te elle doğrulanır.
  it('boş: placeholder görünür, tetikleyici combobox rolünde', () => {
    render(
      <>
        <Label htmlFor="sinif">Sınıf</Label>
        <Select>
          <SelectTrigger id="sinif">
            <SelectValue placeholder="Sınıf seçin" />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="a">A Sınıfı</SelectItem>
            <SelectItem value="b">B Sınıfı</SelectItem>
          </SelectContent>
        </Select>
      </>,
    );
    const trigger = screen.getByRole('combobox', { name: 'Sınıf' });
    expect(trigger).toBeInTheDocument();
    expect(screen.getByText('Sınıf seçin')).toBeInTheDocument();
  });

  it('dolu: defaultValue ile seçili etiket görünür', () => {
    render(
      <Select defaultValue="b">
        <SelectTrigger aria-label="Sınıf">
          <SelectValue placeholder="Sınıf seçin" />
        </SelectTrigger>
        <SelectContent>
          <SelectItem value="a">A Sınıfı</SelectItem>
          <SelectItem value="b">B Sınıfı</SelectItem>
        </SelectContent>
      </Select>,
    );
    expect(screen.getByRole('combobox', { name: 'Sınıf' })).toHaveTextContent('B Sınıfı');
  });

  it('error: aria-invalid + kenarlık sınıfı', () => {
    render(
      <Select>
        <SelectTrigger aria-label="Sınıf" error>
          <SelectValue placeholder="Sınıf seçin" />
        </SelectTrigger>
        <SelectContent>
          <SelectItem value="a">A Sınıfı</SelectItem>
        </SelectContent>
      </Select>,
    );
    const trigger = screen.getByRole('combobox', { name: 'Sınıf' });
    expect(trigger).toHaveAttribute('aria-invalid', 'true');
    expect(trigger.className).toContain('border-semantic-danger');
  });

  // G113 K-G113-9 / K-G113-10 — varsayılan kenarlık natural-border-strong,
  // dokunmatikte 16 px. TAM sınıf token'ı (`split`).
  it('G113 — tetik varsayılan kenarlık border-natural-border-strong, dokunmatikte pointer-coarse:text-dokunmatik taşır', () => {
    render(
      <Select>
        <SelectTrigger aria-label="Sınıf">
          <SelectValue placeholder="Sınıf seçin" />
        </SelectTrigger>
        <SelectContent>
          <SelectItem value="a">A Sınıfı</SelectItem>
        </SelectContent>
      </Select>,
    );
    const siniflar = screen.getByRole('combobox', { name: 'Sınıf' }).className.split(/\s+/);
    expect(siniflar).toContain('border-natural-border-strong');
    expect(siniflar).not.toContain('border-natural-border');
    expect(siniflar).toContain('pointer-coarse:text-dokunmatik');
  });

  it('disabled: tetikleyici etkileşime kapalı', () => {
    render(
      <Select disabled>
        <SelectTrigger aria-label="Sınıf">
          <SelectValue placeholder="Sınıf seçin" />
        </SelectTrigger>
        <SelectContent>
          <SelectItem value="a">A Sınıfı</SelectItem>
        </SelectContent>
      </Select>,
    );
    expect(screen.getByRole('combobox', { name: 'Sınıf' })).toBeDisabled();
  });

  it('klavye: Tab ile tetikleyici odak alır', async () => {
    const user = userEvent.setup();
    render(
      <Select>
        <SelectTrigger aria-label="Sınıf">
          <SelectValue placeholder="Sınıf seçin" />
        </SelectTrigger>
        <SelectContent>
          <SelectItem value="a">A Sınıfı</SelectItem>
        </SelectContent>
      </Select>,
    );
    await user.tab();
    expect(screen.getByRole('combobox', { name: 'Sınıf' })).toHaveFocus();
  });

  // G101 — `strong`: araç çubuğundaki (kampüs seçici) Select'in kenarlığı
  // düğme kenarlığıyla AYNI güçte (natural-border-strong, iki temada ≥ 3:1).
  // G113 K-G113-9: form alanlarının varsayılan kenarlığı da artık
  // natural-border-strong; `strong` varsayılanla AYNI sınıfı verir (prop ve
  // compoundVariants kampüs seçici tüketicisi için KORUNUR). Tam class
  // token'ı yalnız boşluk/uç sınırıyla eşlenir (`border-natural-border`,
  // `border-natural-border-strong`un ön ekidir). Aynı 'Sınıf' adıyla iki
  // combobox aynı anda DOM'da olmasın diye her alt durumdan sonra unmount.
  it('G101 — strong: araç çubuğu kenarlığı; error her zaman kazanır', () => {
    const strongKenarlik = /(^|\s)border-natural-border-strong(\s|$)/;
    const alanKenarligi = /(^|\s)border-natural-border(\s|$)/;
    // `strong` destructure edilmezse ...props ile DOM'a sızar ve React
    // "non-boolean attribute" uyarısı basar — özniteliği React hiç yazmadığı
    // için sızıntı ancak konsol uyarısından görülür.
    const hataSpy = vi.spyOn(console, 'error').mockImplementation(() => {});
    try {
      // (a) strong → natural-border-strong; varsayılan alan kenarlığı DÜŞER.
      const a = render(
        <Select>
          <SelectTrigger aria-label="Sınıf" strong>
            <SelectValue placeholder="Sınıf seçin" />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="a">A Sınıfı</SelectItem>
          </SelectContent>
        </Select>,
      );
      const strongTetik = screen.getByRole('combobox', { name: 'Sınıf' });
      expect(strongTetik.className).toMatch(strongKenarlik);
      expect(strongTetik.className).not.toMatch(alanKenarligi);
      expect(strongTetik).not.toHaveAttribute('aria-invalid');
      a.unmount();

      // (b) strong + error → error KAZANIR: danger kenarlığı, strong düşer.
      const b = render(
        <Select>
          <SelectTrigger aria-label="Sınıf" strong error>
            <SelectValue placeholder="Sınıf seçin" />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="a">A Sınıfı</SelectItem>
          </SelectContent>
        </Select>,
      );
      const hataTetik = screen.getByRole('combobox', { name: 'Sınıf' });
      expect(hataTetik.className).toContain('border-semantic-danger');
      expect(hataTetik.className).not.toMatch(strongKenarlik);
      expect(hataTetik).toHaveAttribute('aria-invalid', 'true');
      b.unmount();

      // (c) strong verilmese de varsayılan natural-border-strong (G113 K-G113-9).
      const c = render(
        <Select>
          <SelectTrigger aria-label="Sınıf">
            <SelectValue placeholder="Sınıf seçin" />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="a">A Sınıfı</SelectItem>
          </SelectContent>
        </Select>,
      );
      const varsayilanTetik = screen.getByRole('combobox', { name: 'Sınıf' });
      expect(varsayilanTetik.className).toMatch(strongKenarlik);
      expect(varsayilanTetik.className).not.toMatch(alanKenarligi);
      c.unmount();

      // `strong` DOM'a sızmadı: React'in uyarısı hiçbir çağrıda anılmaz.
      const strongUyarilari = hataSpy.mock.calls.filter((cagri) =>
        cagri.some((arg) => String(arg).includes('strong')),
      );
      expect(strongUyarilari).toEqual([]);
    } finally {
      hataSpy.mockRestore();
    }
  });
});

describe('FormField', () => {
  const schema = z.object({
    ad: z.string().min(1, 'Ad zorunludur'),
    kabul: z.boolean().refine((v) => v === true, { message: 'Onay zorunludur' }),
  });
  type FormValues = z.infer<typeof schema>;

  function TestForm({ onSubmit }: { onSubmit: (values: FormValues) => void }) {
    const { control, handleSubmit } = useForm<FormValues>({
      resolver: zodResolver(schema),
      defaultValues: { ad: '', kabul: false },
    });
    return (
      <form onSubmit={handleSubmit(onSubmit)}>
        <FormField name="ad" control={control} label="Ad" required>
          {(field, meta) => (
            <Input id={meta.id} aria-describedby={meta.describedBy} error={meta.invalid} {...field} />
          )}
        </FormField>
        <FormField name="kabul" control={control} label="Şartları kabul ediyorum">
          {(field, meta) => (
            <Checkbox
              id={meta.id}
              aria-describedby={meta.describedBy}
              error={meta.invalid}
              checked={field.value}
              onCheckedChange={field.onChange}
              onBlur={field.onBlur}
              ref={field.ref}
            />
          )}
        </FormField>
        <button type="submit">Gönder</button>
      </form>
    );
  }

  it('Label + kontrol id ile eşleşir, açıklama yokken describedby yok', () => {
    render(<TestForm onSubmit={vi.fn()} />);
    const input = screen.getByLabelText('Ad', { exact: false });
    expect(input).not.toHaveAttribute('aria-describedby');
  });

  it('geçersiz submit: zod Türkçe hata mesajı görünür + aria-describedby ile kontrole bağlı', async () => {
    const user = userEvent.setup();
    const onSubmit = vi.fn();
    render(<TestForm onSubmit={onSubmit} />);

    await user.click(screen.getByRole('button', { name: 'Gönder' }));

    const errorMessage = await screen.findByText('Ad zorunludur');
    const input = screen.getByLabelText('Ad', { exact: false });
    expect(input).toHaveAttribute('aria-invalid', 'true');
    expect(input.getAttribute('aria-describedby')).toContain(errorMessage.id);
    expect(onSubmit).not.toHaveBeenCalled();
  });

  it('geçerli submit: form değerleriyle çağrılır', async () => {
    const user = userEvent.setup();
    const onSubmit = vi.fn();
    render(<TestForm onSubmit={onSubmit} />);

    await user.type(screen.getByLabelText('Ad', { exact: false }), 'Ayşe');
    await user.click(screen.getByText('Şartları kabul ediyorum'));
    await user.click(screen.getByRole('button', { name: 'Gönder' }));

    expect(await screen.findByRole('button', { name: 'Gönder' })).toBeInTheDocument();
    expect(onSubmit).toHaveBeenCalledWith({ ad: 'Ayşe', kabul: true }, expect.anything());
  });
});
