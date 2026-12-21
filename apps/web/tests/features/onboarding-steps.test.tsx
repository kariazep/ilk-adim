// apps/web/tests/features/onboarding-steps.test.tsx
// Aşama 6 Görev 5 — sihirbaz adım formları: Stepper (saf görsel), OrganizationStep,
// ClassesStep. İki form tuzağı (G2 incelemesinden devreden) burada kilitlenir:
// (a) capacity boş '' iken trSayi(z.number(…)) (G114-A) ön-işlemi onu undefined'a
//     çevirip pipe içindeki z.number()'a düşürmesin ve TAM_SAYI_HATA ile submit'i
//     engellemesin — form katmanında boş girdi undefined'a çevrilir.
// (b) academicYear RHF defaultValues'ta boş DEĞİL defaultAcademicYear(new Date())
//     ile önceden dolu başlar.
import { describe, it, expect, vi } from 'vitest';
import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { defaultAcademicYear } from '@shared/onboarding';
import { Stepper } from '../../src/features/onboarding/components/stepper';
import { OrganizationStep } from '../../src/features/onboarding/components/organization-step';
import { ClassesStep } from '../../src/features/onboarding/components/classes-step';
import { SuccessStep } from '../../src/features/onboarding/components/success-step';

describe('OrganizationStep', () => {
  // Y4-9c (F6) — davet e-postaları kalktı: alan açıklaması onları anmaz.
  it('okul adı alanının açıklaması F6 metnidir', () => {
    render(<OrganizationStep onNext={vi.fn()} />);
    expect(screen.getByText('Panelde ve belgelerde görünecek ad.')).toBeInTheDocument();
  });

  it('boş ad ile submit: Türkçe hata görünür, onNext çağrılmaz', async () => {
    const onNext = vi.fn();
    const user = userEvent.setup();
    render(<OrganizationStep onNext={onNext} />);

    await user.type(screen.getByLabelText('Şehir', { exact: false }), 'İzmir');
    await user.click(screen.getByRole('button', { name: 'Devam' }));

    await screen.findByText('Okul adı en az 3 karakter olmalı');
    expect(onNext).not.toHaveBeenCalled();
  });

  it('geçerli girdiyle submit: onNext değerlerle çağrılır', async () => {
    const onNext = vi.fn();
    const user = userEvent.setup();
    render(<OrganizationStep onNext={onNext} />);

    await user.type(screen.getByLabelText('Okul Adı', { exact: false }), 'Gökkuşağı Anaokulu');
    await user.type(screen.getByLabelText('Şehir', { exact: false }), 'İzmir');
    await user.click(screen.getByRole('button', { name: 'Devam' }));

    expect(onNext).toHaveBeenCalledWith(
      expect.objectContaining({ name: 'Gökkuşağı Anaokulu', city: 'İzmir' }),
    );
  });

  it('onBack verilmişse Geri butonu görünür ve tıklanınca çağrılır', async () => {
    const onBack = vi.fn();
    const user = userEvent.setup();
    render(<OrganizationStep onNext={vi.fn()} onBack={onBack} />);

    await user.click(screen.getByRole('button', { name: 'Geri' }));

    expect(onBack).toHaveBeenCalled();
  });
});

describe('ClassesStep', () => {
  // Y4-9c (F6) — gönder etiketi ve yükleniyor durumu dışarıdan gelir: bu adım sihirbazın
  // son adımıdır ve okulu kuran istek çağıran tarafta (bugün `features/masaustu/kurulum-sihirbazi.tsx`) yaşar.
  it('gönder etiketi dışarıdan gelir', () => {
    render(<ClassesStep submitLabel="Okulu Kur" onNext={vi.fn()} />);

    expect(screen.getByRole('button', { name: 'Okulu Kur' })).toHaveAttribute('type', 'submit');
    expect(screen.queryByRole('button', { name: 'Devam' })).not.toBeInTheDocument();
  });

  it('loading: gönder düğmesi yükleniyor ve kilitli, Geri kilitli; tıklama onNext / onBack çağırmaz', async () => {
    const onNext = vi.fn();
    const onBack = vi.fn();
    const user = userEvent.setup();
    render(<ClassesStep submitLabel="Okulu Kur" onNext={onNext} onBack={onBack} loading />);

    const gonder = screen.getByRole('button', { name: /Okulu Kur/ });
    const geri = screen.getByRole('button', { name: 'Geri' });
    expect(gonder).toBeDisabled();
    expect(gonder).toHaveAttribute('aria-busy', 'true');
    expect(geri).toBeDisabled();

    await user.click(gonder);
    await user.click(geri);
    expect(onNext).not.toHaveBeenCalled();
    expect(onBack).not.toHaveBeenCalled();
  });

  it('academicYear alanı defaultAcademicYear(new Date()) ile önceden dolu başlar (form tuzağı b)', () => {
    render(<ClassesStep submitLabel="Devam" onNext={vi.fn()} />);

    const input = screen.getByLabelText('Eğitim Yılı', { exact: false }) as HTMLInputElement;
    expect(input.value).toBe(defaultAcademicYear(new Date()));
  });

  it('boş listeyle Devam: onNext({ classes: [], academicYear }) çağrılır', async () => {
    const onNext = vi.fn();
    const user = userEvent.setup();
    render(<ClassesStep submitLabel="Devam" onNext={onNext} />);

    await user.click(screen.getByRole('button', { name: 'Devam' }));

    expect(onNext).toHaveBeenCalledWith(
      expect.objectContaining({ classes: [], academicYear: defaultAcademicYear(new Date()) }),
    );
  });

  it('Sınıf Ekle satır ekler; Sınıfı Kaldır satırı kaldırır', async () => {
    const user = userEvent.setup();
    render(<ClassesStep submitLabel="Devam" onNext={vi.fn()} />);

    await user.click(screen.getByRole('button', { name: 'Sınıf Ekle' }));
    expect(screen.getAllByLabelText('Sınıf Adı', { exact: false })).toHaveLength(1);

    await user.click(screen.getByRole('button', { name: 'Sınıf Ekle' }));
    expect(screen.getAllByLabelText('Sınıf Adı', { exact: false })).toHaveLength(2);

    await user.click(screen.getAllByRole('button', { name: 'Sınıfı Kaldır' })[0]);
    expect(screen.getAllByLabelText('Sınıf Adı', { exact: false })).toHaveLength(1);
  });

  it('kapasiteye "abc" girilirse coerce hatası görünür, onNext çağrılmaz', async () => {
    const onNext = vi.fn();
    const user = userEvent.setup();
    render(<ClassesStep submitLabel="Devam" onNext={onNext} />);

    await user.click(screen.getByRole('button', { name: 'Sınıf Ekle' }));
    await user.type(screen.getByLabelText('Sınıf Adı', { exact: false }), 'Kelebekler');
    await user.type(screen.getByLabelText('Kapasite', { exact: false }), 'abc');
    await user.click(screen.getByRole('button', { name: 'Devam' }));

    expect(await screen.findAllByText(/./, { selector: 'p.text-semantic-danger' })).not.toHaveLength(0);
    expect(onNext).not.toHaveBeenCalled();
  });

  it('boş kapasiteyle Devam GEÇER (form tuzağı a — coerce(0) hatası TETİKLENMEZ)', async () => {
    const onNext = vi.fn();
    const user = userEvent.setup();
    render(<ClassesStep submitLabel="Devam" onNext={onNext} />);

    await user.click(screen.getByRole('button', { name: 'Sınıf Ekle' }));
    await user.type(screen.getByLabelText('Sınıf Adı', { exact: false }), 'Kelebekler');
    // Kapasite kasıtlı olarak hiç dokunulmadan boş bırakılıyor (append'in
    // verdiği undefined'da kalır) — bu durum onChange dönüşümünü hiç
    // ÇALIŞTIRMAZ. Gerçek koruma senaryosu (yaz→temizle) ayrı testte.
    await user.click(screen.getByRole('button', { name: 'Devam' }));

    expect(onNext).toHaveBeenCalledWith(
      expect.objectContaining({
        classes: [expect.objectContaining({ name: 'Kelebekler', capacity: undefined })],
      }),
    );
  });

  it('kapasiteye yazıp temizleyince Devam GEÇER (form tuzağı a — asıl koruma senaryosu: yaz→temizle)', async () => {
    const onNext = vi.fn();
    const user = userEvent.setup();
    render(<ClassesStep submitLabel="Devam" onNext={onNext} />);

    await user.click(screen.getByRole('button', { name: 'Sınıf Ekle' }));
    await user.type(screen.getByLabelText('Sınıf Adı', { exact: false }), 'Kelebekler');
    const capacityInput = screen.getByLabelText('Kapasite', { exact: false });
    await user.type(capacityInput, '5');
    await user.clear(capacityInput);
    await user.click(screen.getByRole('button', { name: 'Devam' }));

    expect(onNext).toHaveBeenCalledWith(
      expect.objectContaining({
        classes: [expect.objectContaining({ name: 'Kelebekler', capacity: undefined })],
      }),
    );
    expect(screen.queryByText('Kapasite pozitif olmalı')).not.toBeInTheDocument();
  });

  it('dolu kapasiteyle Devam: sayıya coerce edilmiş değerle onNext çağrılır', async () => {
    const onNext = vi.fn();
    const user = userEvent.setup();
    render(<ClassesStep submitLabel="Devam" onNext={onNext} />);

    await user.click(screen.getByRole('button', { name: 'Sınıf Ekle' }));
    await user.type(screen.getByLabelText('Sınıf Adı', { exact: false }), 'Kelebekler');
    await user.type(screen.getByLabelText('Kapasite', { exact: false }), '15');
    await user.click(screen.getByRole('button', { name: 'Devam' }));

    expect(onNext).toHaveBeenCalledWith(
      expect.objectContaining({
        classes: [expect.objectContaining({ name: 'Kelebekler', capacity: 15 })],
      }),
    );
  });
});

// Y4-9c (F6) — davet bağlantıları listesi kalktı: başarı ekranı başlık ve tek düğmedir.
describe('SuccessStep', () => {
  it('başlık ve tek düğme; liste yok, düğme onGoToDashboard çağırır', async () => {
    const onGoToDashboard = vi.fn();
    const user = userEvent.setup();
    render(<SuccessStep onGoToDashboard={onGoToDashboard} />);

    expect(screen.getByRole('heading', { level: 2, name: 'Okulunuz hazır.' })).toBeInTheDocument();
    expect(screen.queryByRole('list')).not.toBeInTheDocument();
    expect(screen.getAllByRole('button')).toHaveLength(1);

    await user.click(screen.getByRole('button', { name: 'Genel Durum’a git' }));
    expect(onGoToDashboard).toHaveBeenCalledTimes(1);
  });
});

describe('Stepper', () => {
  it('aktif adım aria-current="step" alır, diğeri almaz', () => {
    render(<Stepper steps={['Okul Bilgileri', 'İlk Sınıflar']} currentStep={1} />);

    const active = screen.getByText('İlk Sınıflar').closest('li');
    const first = screen.getByText('Okul Bilgileri').closest('li');

    expect(active).toHaveAttribute('aria-current', 'step');
    expect(first).not.toHaveAttribute('aria-current');
  });
});
