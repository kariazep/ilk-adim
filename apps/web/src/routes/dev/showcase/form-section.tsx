// apps/web/src/routes/dev/showcase/form-section.tsx
// Grup 1b — Input · Textarea · Select · Checkbox · Radio · Switch · FormField
// (teknik-mimari.md §9.3). Her kontrolün normal/dolu/error/disabled durumu +
// RHF/zod ile çalışan bir FormField mini örneği.
import { useState } from 'react';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { z } from 'zod';
import { Input } from '../../../components/ui/input';
import { Textarea } from '../../../components/ui/textarea';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '../../../components/ui/select';
import { Checkbox } from '../../../components/ui/checkbox';
import { RadioGroup, RadioGroupItem } from '../../../components/ui/radio-group';
import { Switch } from '../../../components/ui/switch';
import { Label } from '../../../components/ui/label';
import { FormField } from '../../../components/ui/form-field';
import { Button } from '../../../components/ui/button';

function ExampleCard({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <div className="flex flex-col gap-2 rounded-lg border border-natural-border-subtle bg-natural-surface-raised p-4">
      <p className="text-caption font-semibold text-natural-text-muted">{title}</p>
      {children}
    </div>
  );
}

function ControlGroup({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <div className="mb-8">
      <h3 className="text-body font-semibold text-natural-text">{title}</h3>
      <div className="mt-3 grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">{children}</div>
    </div>
  );
}

function InputExamples() {
  return (
    <ControlGroup title="Input">
      <ExampleCard title="Boş">
        <Label htmlFor="input-bos">Ad Soyad</Label>
        <Input id="input-bos" placeholder="Adınızı girin" />
      </ExampleCard>
      <ExampleCard title="Dolu">
        <Label htmlFor="input-dolu">Ad Soyad</Label>
        <Input id="input-dolu" defaultValue="Ayşe Yılmaz" />
      </ExampleCard>
      <ExampleCard title="Error">
        <Label htmlFor="input-error">Ad Soyad</Label>
        <Input id="input-error" defaultValue="" error aria-describedby="input-error-msg" />
        <p id="input-error-msg" className="text-caption text-semantic-danger">
          Ad soyad zorunludur
        </p>
      </ExampleCard>
      <ExampleCard title="Disabled">
        <Label htmlFor="input-disabled">Ad Soyad</Label>
        <Input id="input-disabled" defaultValue="Düzenlenemez" disabled />
      </ExampleCard>
    </ControlGroup>
  );
}

function TextareaExamples() {
  return (
    <ControlGroup title="Textarea">
      <ExampleCard title="Boş">
        <Label htmlFor="textarea-bos">Not</Label>
        <Textarea id="textarea-bos" placeholder="Not ekleyin" />
      </ExampleCard>
      <ExampleCard title="Dolu">
        <Label htmlFor="textarea-dolu">Not</Label>
        <Textarea id="textarea-dolu" defaultValue="Veli görüşmesinde alerji bilgisi paylaşıldı." />
      </ExampleCard>
      <ExampleCard title="Error">
        <Label htmlFor="textarea-error">Not</Label>
        <Textarea id="textarea-error" error aria-describedby="textarea-error-msg" />
        <p id="textarea-error-msg" className="text-caption text-semantic-danger">
          Not en az 3 karakter olmalı
        </p>
      </ExampleCard>
      <ExampleCard title="Disabled">
        <Label htmlFor="textarea-disabled">Not</Label>
        <Textarea id="textarea-disabled" defaultValue="Düzenlenemez" disabled />
      </ExampleCard>
    </ControlGroup>
  );
}

function SelectExamples() {
  return (
    <ControlGroup title="Select">
      <ExampleCard title="Boş">
        <Label htmlFor="select-bos">Sınıf</Label>
        <Select>
          <SelectTrigger id="select-bos">
            <SelectValue placeholder="Sınıf seçin" />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="ari">Arı Sınıfı</SelectItem>
            <SelectItem value="kelebek">Kelebek Sınıfı</SelectItem>
            <SelectItem value="papatya">Papatya Sınıfı</SelectItem>
          </SelectContent>
        </Select>
      </ExampleCard>
      <ExampleCard title="Dolu">
        <Label htmlFor="select-dolu">Sınıf</Label>
        <Select defaultValue="kelebek">
          <SelectTrigger id="select-dolu">
            <SelectValue placeholder="Sınıf seçin" />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="ari">Arı Sınıfı</SelectItem>
            <SelectItem value="kelebek">Kelebek Sınıfı</SelectItem>
            <SelectItem value="papatya">Papatya Sınıfı</SelectItem>
          </SelectContent>
        </Select>
      </ExampleCard>
      <ExampleCard title="Error">
        <Label htmlFor="select-error">Sınıf</Label>
        <Select>
          <SelectTrigger id="select-error" error aria-describedby="select-error-msg">
            <SelectValue placeholder="Sınıf seçin" />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="ari">Arı Sınıfı</SelectItem>
          </SelectContent>
        </Select>
        <p id="select-error-msg" className="text-caption text-semantic-danger">
          Sınıf seçimi zorunludur
        </p>
      </ExampleCard>
      <ExampleCard title="Disabled">
        <Label htmlFor="select-disabled">Sınıf</Label>
        <Select disabled defaultValue="ari">
          <SelectTrigger id="select-disabled">
            <SelectValue placeholder="Sınıf seçin" />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="ari">Arı Sınıfı</SelectItem>
          </SelectContent>
        </Select>
      </ExampleCard>
      <ExampleCard title="Strong">
        <Label htmlFor="select-strong">Kampüs</Label>
        <Select defaultValue="kampus-1">
          <SelectTrigger id="select-strong" strong>
            <SelectValue placeholder="Kampüs seçin" />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="kampus-1">Kampüs 1</SelectItem>
            <SelectItem value="kampus-2">Kampüs 2</SelectItem>
          </SelectContent>
        </Select>
        <p className="text-caption text-natural-text-muted">strong — araç çubuğu kenarlığı (G101)</p>
      </ExampleCard>
    </ControlGroup>
  );
}

function CheckboxExamples() {
  return (
    <ControlGroup title="Checkbox">
      <ExampleCard title="Boş">
        <div className="flex items-center gap-2">
          <Checkbox id="checkbox-bos" />
          <Label htmlFor="checkbox-bos">Şartları kabul ediyorum</Label>
        </div>
      </ExampleCard>
      <ExampleCard title="Dolu">
        <div className="flex items-center gap-2">
          <Checkbox id="checkbox-dolu" defaultChecked />
          <Label htmlFor="checkbox-dolu">Şartları kabul ediyorum</Label>
        </div>
      </ExampleCard>
      <ExampleCard title="Error">
        <div className="flex items-center gap-2">
          <Checkbox id="checkbox-error" error aria-describedby="checkbox-error-msg" />
          <Label htmlFor="checkbox-error">Şartları kabul ediyorum</Label>
        </div>
        <p id="checkbox-error-msg" className="text-caption text-semantic-danger">
          Devam etmek için şartları kabul edin
        </p>
      </ExampleCard>
      <ExampleCard title="Disabled">
        <div className="flex items-center gap-2">
          <Checkbox id="checkbox-disabled" disabled defaultChecked />
          <Label htmlFor="checkbox-disabled">Şartları kabul ediyorum</Label>
        </div>
      </ExampleCard>
    </ControlGroup>
  );
}

function RadioExamples() {
  return (
    <ControlGroup title="Radio">
      <ExampleCard title="Boş">
        <RadioGroup aria-label="Yaş grubu (boş)">
          <div className="flex items-center gap-2">
            <RadioGroupItem id="radio-bos-1" value="kucuk" />
            <Label htmlFor="radio-bos-1">1-3 yaş</Label>
          </div>
          <div className="flex items-center gap-2">
            <RadioGroupItem id="radio-bos-2" value="buyuk" />
            <Label htmlFor="radio-bos-2">4-6 yaş</Label>
          </div>
        </RadioGroup>
      </ExampleCard>
      <ExampleCard title="Dolu">
        <RadioGroup aria-label="Yaş grubu (dolu)" defaultValue="buyuk">
          <div className="flex items-center gap-2">
            <RadioGroupItem id="radio-dolu-1" value="kucuk" />
            <Label htmlFor="radio-dolu-1">1-3 yaş</Label>
          </div>
          <div className="flex items-center gap-2">
            <RadioGroupItem id="radio-dolu-2" value="buyuk" />
            <Label htmlFor="radio-dolu-2">4-6 yaş</Label>
          </div>
        </RadioGroup>
      </ExampleCard>
      <ExampleCard title="Error">
        <RadioGroup aria-label="Yaş grubu (error)" aria-describedby="radio-error-msg">
          <div className="flex items-center gap-2">
            <RadioGroupItem id="radio-error-1" value="kucuk" error />
            <Label htmlFor="radio-error-1">1-3 yaş</Label>
          </div>
          <div className="flex items-center gap-2">
            <RadioGroupItem id="radio-error-2" value="buyuk" error />
            <Label htmlFor="radio-error-2">4-6 yaş</Label>
          </div>
        </RadioGroup>
        <p id="radio-error-msg" className="text-caption text-semantic-danger">
          Yaş grubu seçimi zorunludur
        </p>
      </ExampleCard>
      <ExampleCard title="Disabled">
        <RadioGroup aria-label="Yaş grubu (disabled)" defaultValue="kucuk" disabled>
          <div className="flex items-center gap-2">
            <RadioGroupItem id="radio-disabled-1" value="kucuk" />
            <Label htmlFor="radio-disabled-1">1-3 yaş</Label>
          </div>
          <div className="flex items-center gap-2">
            <RadioGroupItem id="radio-disabled-2" value="buyuk" />
            <Label htmlFor="radio-disabled-2">4-6 yaş</Label>
          </div>
        </RadioGroup>
      </ExampleCard>
    </ControlGroup>
  );
}

function SwitchExamples() {
  return (
    <ControlGroup title="Switch">
      <ExampleCard title="Boş (kapalı)">
        <div className="flex items-center gap-2">
          <Switch id="switch-bos" />
          <Label htmlFor="switch-bos">E-posta bildirimleri</Label>
        </div>
      </ExampleCard>
      <ExampleCard title="Dolu (açık)">
        <div className="flex items-center gap-2">
          <Switch id="switch-dolu" defaultChecked />
          <Label htmlFor="switch-dolu">E-posta bildirimleri</Label>
        </div>
      </ExampleCard>
      <ExampleCard title="Error">
        <div className="flex items-center gap-2">
          <Switch id="switch-error" error aria-describedby="switch-error-msg" />
          <Label htmlFor="switch-error">E-posta bildirimleri</Label>
        </div>
        <p id="switch-error-msg" className="text-caption text-semantic-danger">
          Bir tercih seçmelisiniz
        </p>
      </ExampleCard>
      <ExampleCard title="Disabled">
        <div className="flex items-center gap-2">
          <Switch id="switch-disabled" disabled defaultChecked />
          <Label htmlFor="switch-disabled">E-posta bildirimleri</Label>
        </div>
      </ExampleCard>
    </ControlGroup>
  );
}

/* FormField mini örneği — RHF + zod ile çalışan gerçek doğrulama. */
const demoSchema = z.object({
  adSoyad: z.string().min(1, 'Ad soyad zorunludur'),
  sinif: z.string().min(1, 'Sınıf seçimi zorunludur'),
  not: z.string().optional(),
  bildirim: z.boolean(),
  kabul: z.boolean().refine((v) => v === true, { message: 'Devam etmek için şartları kabul edin' }),
});
type DemoValues = z.infer<typeof demoSchema>;

function FormFieldExample() {
  const [submitted, setSubmitted] = useState<DemoValues | null>(null);
  const { control, handleSubmit, reset } = useForm<DemoValues>({
    resolver: zodResolver(demoSchema),
    defaultValues: { adSoyad: '', sinif: '', not: '', bildirim: false, kabul: false },
  });

  return (
    <div className="mb-8">
      <h3 className="text-body font-semibold text-natural-text">
        FormField (RHF <code>Controller</code> + zod)
      </h3>
      <form
        className="mt-3 flex max-w-md flex-col gap-4 rounded-lg border border-natural-border-subtle bg-natural-surface-raised p-4"
        onSubmit={handleSubmit((values) => setSubmitted(values))}
        noValidate
      >
        <FormField name="adSoyad" control={control} label="Ad Soyad" required>
          {(field, meta) => (
            <Input id={meta.id} aria-describedby={meta.describedBy} error={meta.invalid} {...field} />
          )}
        </FormField>

        <FormField name="sinif" control={control} label="Sınıf" required>
          {(field, meta) => (
            <Select value={field.value} onValueChange={field.onChange}>
              <SelectTrigger id={meta.id} aria-describedby={meta.describedBy} error={meta.invalid} onBlur={field.onBlur}>
                <SelectValue placeholder="Sınıf seçin" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="ari">Arı Sınıfı</SelectItem>
                <SelectItem value="kelebek">Kelebek Sınıfı</SelectItem>
                <SelectItem value="papatya">Papatya Sınıfı</SelectItem>
              </SelectContent>
            </Select>
          )}
        </FormField>

        <FormField name="not" control={control} label="Not" description="İsteğe bağlı">
          {(field, meta) => (
            <Textarea id={meta.id} aria-describedby={meta.describedBy} error={meta.invalid} {...field} />
          )}
        </FormField>

        <FormField name="bildirim" control={control} label="E-posta bildirimleri">
          {(field, meta) => (
            <Switch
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

        <FormField name="kabul" control={control} label="Şartları kabul ediyorum" required>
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

        <div className="flex items-center gap-3">
          <Button type="submit">Kaydet</Button>
          <Button
            type="button"
            variant="ghost"
            onClick={() => {
              reset();
              setSubmitted(null);
            }}
          >
            Sıfırla
          </Button>
        </div>

        {submitted ? (
          <p className="text-caption text-natural-text-secondary" role="status">
            Gönderildi: {submitted.adSoyad} · {submitted.sinif}
          </p>
        ) : null}
      </form>
    </div>
  );
}

export default function FormSection() {
  return (
    <div>
      <p className="text-body text-natural-text-secondary">
        Grup 1b: Input · Textarea · Select · Checkbox · Radio · Switch · FormField
        (teknik-mimari.md §9.3). Ortak dil: <code>h-11</code> kontrol yüksekliği,
        <code> rounded-lg</code>, <code>border-natural-border</code>, odakta
        <code> outline-natural-accent</code>. Hepsi <code>error</code> prop'unda
        <code> border-semantic-danger</code> + <code>aria-invalid</code> alır.
      </p>
      <div className="mt-6">
        <InputExamples />
        <TextareaExamples />
        <SelectExamples />
        <CheckboxExamples />
        <RadioExamples />
        <SwitchExamples />
        <FormFieldExample />
      </div>
    </div>
  );
}
