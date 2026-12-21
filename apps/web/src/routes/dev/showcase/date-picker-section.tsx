// apps/web/src/routes/dev/showcase/date-picker-section.tsx
// Görev 12 — DatePicker (react-day-picker, tr locale) (teknik-mimari.md §9.3).
import { useState } from 'react';
import { DatePicker } from '../../../components/ui/date-picker';
import { GunGezgini } from '../../../components/ui/gun-gezgini';
import { Label } from '../../../components/ui/label';
import { TarihAraligiSecici } from '../../../components/ui/tarih-araligi-secici';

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
      <div className="mt-3 grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">{children}</div>
    </div>
  );
}

function haftaSonuKapali(date: Date): boolean {
  const gun = date.getDay();
  return gun === 0 || gun === 6;
}

function DatePickerExamples() {
  const [kayitTarihi, setKayitTarihi] = useState<Date | undefined>(undefined);
  const [ziyaretTarihi, setZiyaretTarihi] = useState<Date | undefined>(new Date(2026, 6, 20));
  const [yoklamaTarihi, setYoklamaTarihi] = useState<Date | undefined>(new Date());
  const [dogumTarihi, setDogumTarihi] = useState<Date | undefined>(undefined);
  const [basvuruTarihi, setBasvuruTarihi] = useState<Date | undefined>(undefined);
  const [aralik, setAralik] = useState<{ baslangic?: Date; bitis?: Date }>({});
  const [gun, setGun] = useState<Date>(new Date());

  return (
    <ControlGroup title="DatePicker — Radix Popover + react-day-picker (tr)">
      <ExampleCard title="Kontrollü örnek (boş başlar)">
        <Label htmlFor="dp-kayit">Kayıt tarihi</Label>
        <DatePicker id="dp-kayit" value={kayitTarihi} onChange={setKayitTarihi} />
      </ExampleCard>
      <ExampleCard title="Devre dışı günlü örnek (hafta sonları kapalı)">
        <Label htmlFor="dp-ziyaret">Ziyaret tarihi</Label>
        <DatePicker
          id="dp-ziyaret"
          value={ziyaretTarihi}
          onChange={setZiyaretTarihi}
          disabled={haftaSonuKapali}
        />
      </ExampleCard>
      <ExampleCard title="disableFuture — bugün DAHİL, yarından itibaren kapalı (Görev 5: /attendance)">
        <Label htmlFor="dp-yoklama">Yoklama tarihi</Label>
        <DatePicker id="dp-yoklama" value={yoklamaTarihi} onChange={setYoklamaTarihi} disableFuture />
      </ExampleCard>
      <ExampleCard title="Error">
        <Label htmlFor="dp-error">Doğum tarihi</Label>
        <DatePicker id="dp-error" value={undefined} onChange={() => {}} error aria-describedby="dp-error-msg" />
        <p id="dp-error-msg" className="text-caption text-semantic-danger">
          Doğum tarihi zorunludur
        </p>
      </ExampleCard>
      <ExampleCard title="Doğum tarihi (disableFuture; yıl / ay listesi + yazarak giriş)">
        <Label htmlFor="dp-dogum">Doğum tarihi</Label>
        <DatePicker id="dp-dogum" value={dogumTarihi} onChange={setDogumTarihi} disableFuture />
      </ExampleCard>
      <ExampleCard title="startMonth — 2018 Ocak öncesi yıl listesinde yok">
        <Label htmlFor="dp-basvuru">Başvuru tarihi</Label>
        <DatePicker
          id="dp-basvuru"
          value={basvuruTarihi}
          onChange={setBasvuruTarihi}
          startMonth={new Date(2018, 0)}
        />
      </ExampleCard>
      <ExampleCard title="TarihAraligiSecici — bitiş başlangıçtan önceye alınamaz">
        <TarihAraligiSecici baslangic={aralik.baslangic} bitis={aralik.bitis} onChange={setAralik} />
      </ExampleCard>
      <ExampleCard title="GunGezgini — önceki / sonraki gün, bugün (disableFuture)">
        <GunGezgini value={gun} onChange={setGun} disableFuture />
      </ExampleCard>
    </ControlGroup>
  );
}

export default function DatePickerSection() {
  return (
    <div>
      <p className="text-body text-natural-text-secondary">
        Radix Popover içinde react-day-picker (tr locale, Pazartesi başlangıçlı hafta). Tetik Input
        görünümlü buton — seçim <code>dd.MM.yyyy</code>, boşken &quot;Tarih seç&quot;
        (teknik-mimari.md §9.3). Başlık satırı ay / yıl açılır listesidir; takvimin üstündeki
        kutuya <code>gg.aa.yyyy</code> yazılıp Enter&apos;a basılarak da tarih seçilir.
      </p>
      <div className="mt-6">
        <DatePickerExamples />
      </div>
    </div>
  );
}
