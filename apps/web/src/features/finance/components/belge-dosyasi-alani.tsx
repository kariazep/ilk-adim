import { useId, type ReactNode } from 'react';
import { FileText, Paperclip } from 'lucide-react';
import { cn } from '../../../lib/cn';
import { Button } from '../../../components/ui/button';
import { FileTrigger } from '../../../components/ui/file-trigger';
import { toast } from '../../../components/ui/toast';
import { FINANCE_DOC_ACCEPT_TYPES, FINANCE_DOC_MAX_BYTES } from '../api';
import { FINANCE_METIN } from '../messages';

// features/finance/components/belge-dosyasi-alani.tsx — G99 Koşu C (C3): gelir ve
// gider formlarının TEK kanıt belgesi alanı (spec §6.2). Alan kendi içinde durum
// tutmaz ve ağa çıkmaz: seçilen dosya, "mevcut dosya kaldırıldı" bayrağı ve
// görüntüleme formdadır; kaydetme sırası da formundur (önce kayıt, sonra dosya).
// Üç görünüm vardır ve aynı anda EN FAZLA bir dosya girişi (FileTrigger) bulunur:
//   1) seçilmiş dosya — ad + boyut + "Kaldır" (seçimi bırakır);
//   2) kayıtta mevcut dosya — ad + "Belgeyi görüntüle" + "Değiştir" + "Kaldır";
//      kaldırıldıysa ad + not ("Kaydedince mevcut dosya silinecek.") + "Geri al";
//   3) boş — "Dosya seç" + ipucu (izinli türler ve boyut sınırı).
//
// Tür ve boyut ön kontrolü seçim anındadır (ağ çağrısı yok): FileTrigger'ın
// `accept` değeri tarayıcı seçicisini daraltır, ama sürükle-bırak ve "tüm
// dosyalar" seçimi onu atlar — bu yüzden dosya yine de burada denetlenir.
// uploadFinanceDocument aynı iki kontrolü savunma olarak ayrıca yapar.
const MB_BAYT = 1024 * 1024;
const MB_BICIMI = new Intl.NumberFormat('tr-TR', { minimumFractionDigits: 1, maximumFractionDigits: 1 });

// Boyut metni: Türkçe ondalık virgül, en az "0,1" (küçük dosya "0,0" görünmesin).
function megabayt(bayt: number): string {
  return MB_BICIMI.format(Math.max(0.1, bayt / MB_BAYT));
}

export function dosyaOnKontrol(file: File): 'ok' | 'tur' | 'boyut' {
  if (!FINANCE_DOC_ACCEPT_TYPES.includes(file.type)) return 'tur';
  if (file.size > FINANCE_DOC_MAX_BYTES) return 'boyut';
  return 'ok';
}

export interface BelgeDosyasiAlaniProps {
  /** Kayıtta zaten bulunan dosyanın adı (düzenleme); yoksa undefined. */
  mevcutDosyaAdi?: string;
  /** Kullanıcı mevcut dosyayı kaldırdı; silme KAYDEDİNCE yapılır. */
  mevcutKaldirildi: boolean;
  /** Bu form oturumunda seçilen, henüz yüklenmemiş dosya. */
  secilen: File | null;
  onSec: (file: File) => void;
  onSecimiKaldir: () => void;
  onMevcutKaldir: () => void;
  onMevcutGeriAl: () => void;
  /** Verilmezse "Belgeyi görüntüle" düğmesi çizilmez. */
  onGoruntule?: () => void;
  goruntuleniyor?: boolean;
  /** Dosya seçme düğmesine geçirilir (en fazla bir tane çizilir). */
  id?: string;
}

function DosyaAdi({ ad, kaldirildi = false }: { ad: string; kaldirildi?: boolean }) {
  return (
    <div className="flex min-w-0 grow items-center gap-2">
      <FileText className="size-4 shrink-0 text-natural-text-muted" aria-hidden />
      <span
        className={cn(
          'min-w-0 truncate text-body',
          kaldirildi ? 'text-natural-text-muted line-through' : 'text-natural-text',
        )}
      >
        {ad}
      </span>
    </div>
  );
}

export function BelgeDosyasiAlani({
  mevcutDosyaAdi,
  mevcutKaldirildi,
  secilen,
  onSec,
  onSecimiKaldir,
  onMevcutKaldir,
  onMevcutGeriAl,
  onGoruntule,
  goruntuleniyor = false,
  id,
}: BelgeDosyasiAlaniProps) {
  const { belge, hatalar } = FINANCE_METIN;
  const baslikId = useId();

  function handleFileSelect(file: File) {
    const sonuc = dosyaOnKontrol(file);
    if (sonuc === 'tur') {
      toast.error(hatalar.dosyaTuru);
      return;
    }
    if (sonuc === 'boyut') {
      toast.error(hatalar.dosyaBoyutu);
      return;
    }
    onSec(file);
  }

  const dosyaGirisi = (etiket: string) => (
    <FileTrigger
      variant="secondary"
      size="sm"
      id={id}
      accept={FINANCE_DOC_ACCEPT_TYPES.join(',')}
      onFileSelect={handleFileSelect}
    >
      <Paperclip className="size-4" aria-hidden />
      {etiket}
    </FileTrigger>
  );

  let icerik: ReactNode;
  if (secilen) {
    icerik = (
      <div className="flex items-center gap-2">
        <DosyaAdi ad={secilen.name} />
        <span className="shrink-0 text-caption text-natural-text-muted">{belge.boyut(megabayt(secilen.size))}</span>
        <Button type="button" variant="ghost" size="sm" className="shrink-0" onClick={onSecimiKaldir}>
          {belge.kaldir}
        </Button>
      </div>
    );
  } else if (mevcutDosyaAdi && mevcutKaldirildi) {
    icerik = (
      <div className="flex flex-col gap-2">
        <DosyaAdi ad={mevcutDosyaAdi} kaldirildi />
        <p className="text-caption text-natural-text-secondary">{belge.kaldirildiNotu}</p>
        <Button type="button" variant="secondary" size="sm" className="self-start" onClick={onMevcutGeriAl}>
          {belge.geriAl}
        </Button>
      </div>
    );
  } else if (mevcutDosyaAdi) {
    icerik = (
      <div className="flex flex-col gap-2">
        <DosyaAdi ad={mevcutDosyaAdi} />
        <div className="flex flex-wrap items-center gap-2">
          {onGoruntule ? (
            <Button type="button" variant="ghost" size="sm" loading={goruntuleniyor} onClick={onGoruntule}>
              {belge.goruntule}
            </Button>
          ) : null}
          {dosyaGirisi(belge.degistir)}
          <Button type="button" variant="ghost" size="sm" onClick={onMevcutKaldir}>
            {belge.kaldir}
          </Button>
        </div>
      </div>
    );
  } else {
    icerik = (
      <div className="flex flex-col items-start gap-1.5">
        {dosyaGirisi(belge.sec)}
        <p className="text-caption text-natural-text-muted">{belge.ipucu}</p>
      </div>
    );
  }

  return (
    <div role="group" aria-labelledby={baslikId} data-testid="belge-dosyasi-alani" className="flex flex-col gap-1.5">
      <span id={baslikId} className="text-caption font-semibold text-natural-text-secondary">
        {belge.etiket}
      </span>
      {icerik}
    </div>
  );
}
