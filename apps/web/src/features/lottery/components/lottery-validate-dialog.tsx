import { Link } from 'react-router';
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription, DialogFooter } from '../../../components/ui/dialog';
import { Button } from '../../../components/ui/button';
import { Badge } from '../../../components/ui/badge';
import type { KilitDogrulamaDetay, ValidateLotteryResult } from '../api';
import { LOTTERY_METIN, KAPASITE_YONLENDIRME_KODLARI, kilitDetayMetni } from '../messages';

// features/lottery/components/lottery-validate-dialog.tsx — G41 Kura v2
// Görev 15 (§5.2 md.2, §4.7 "kilit_dogrulama.details[]"). "Doğrula" butonunun
// sonucunu gösterir: hatalar (kilidi ENGELLER, kırmızı) + uyarılar (tutanağa
// not düşülür, kilidi engellemez, sarı). `KilitDetayListesi` AYNI render'ı
// draw-confirm-dialog.tsx'in `kilit_dogrulama` (409) hatasıyla da paylaşır —
// TEK bileşen, İKİ çağrı yeri (validate dry-run VE lock'un kendi savunması).
//
// KONTROLÖR EKİ (task-15-brief) — `ozel_kapasite_20`/`kapasite_20_mevzuat_
// uyarisi` sınıf KAPASİTESİ sorunudur (`classes.capacity`, criteria'dan
// BAĞIMSIZ) — bu iki koddan biri geldiğinde satır `/classes/:id`'ye
// yönlendiren bir bağlantı taşır (KAPASITE_YONLENDIRME_KODLARI).
export function KilitDetaySatiri({ detay }: { detay: KilitDogrulamaDetay }) {
  const kapasiteYonlendirme =
    (KAPASITE_YONLENDIRME_KODLARI as readonly string[]).includes(detay.code) && detay.class_id;
  return (
    <li className="flex flex-col gap-1">
      <span>{kilitDetayMetni(detay)}</span>
      {kapasiteYonlendirme ? (
        <Link
          to={`/classes/${detay.class_id}`}
          target="_blank"
          rel="noreferrer"
          className="text-caption font-semibold text-natural-accent underline-offset-4 hover:underline"
        >
          {LOTTERY_METIN.cekim.dogrula.kapasiteDuzelt}
        </Link>
      ) : null}
    </li>
  );
}

export function KilitDetayListesi({
  hatalar,
  uyarilar,
}: {
  hatalar: KilitDogrulamaDetay[];
  uyarilar: KilitDogrulamaDetay[];
}) {
  const { dogrula } = LOTTERY_METIN.cekim;
  return (
    <div className="flex flex-col gap-4">
      {hatalar.length > 0 ? (
        <div className="flex flex-col gap-2">
          <p className="text-caption font-semibold text-semantic-danger">{dogrula.hatalarBaslik}</p>
          <ul className="flex flex-col gap-2 text-body text-semantic-danger">
            {hatalar.map((detay, i) => (
              <KilitDetaySatiri key={`${detay.code}-${i}`} detay={detay} />
            ))}
          </ul>
        </div>
      ) : null}
      {uyarilar.length > 0 ? (
        <div className="flex flex-col gap-2">
          <p className="text-caption font-semibold text-semantic-warning">{dogrula.uyarilarBaslik}</p>
          <ul className="flex flex-col gap-2 text-body text-semantic-warning">
            {uyarilar.map((detay, i) => (
              <KilitDetaySatiri key={`${detay.code}-${i}`} detay={detay} />
            ))}
          </ul>
        </div>
      ) : null}
      {hatalar.length === 0 && uyarilar.length === 0 ? (
        <p className="text-body text-natural-text-secondary">{dogrula.hatasiz}</p>
      ) : null}
    </div>
  );
}

// Düzeltme turu 1 (B10, kontrolör kararı) — `ValidateLotteryResult.gruplar`
// ÖNCEDEN sorgulanıyor ama HİÇ RENDER EDİLMİYORDU. Ham `<table>` YERİNE
// (routes/lottery/draw.tsx'in KENDİ tarihçesi — 375px'te yatay kaydırma
// sorunu — kart-satır listesine dönüştü, aynı ilke burada da) satır-kartı
// deseni: grup anahtarı + aday/doğrudan/SE sayıları TEK satırda flex-wrap.
function GruplarOzetTablosu({ gruplar }: { gruplar: ValidateLotteryResult['gruplar'] }) {
  const { dogrula } = LOTTERY_METIN.cekim;
  if (gruplar.length === 0) return null;
  return (
    <div className="flex flex-col gap-2">
      <p className="text-caption font-semibold text-natural-text-muted">{dogrula.gruplarBaslik}</p>
      <ul className="flex flex-col gap-2">
        {gruplar.map((grup) => (
          <li
            key={grup.key}
            className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-natural-border-subtle p-3"
          >
            <span className="font-mono text-caption text-natural-text">{grup.key}</span>
            <div className="flex flex-wrap gap-3 text-caption text-natural-text-secondary">
              <span>
                {dogrula.gruplarKolon.aday}: {grup.count}
              </span>
              <span>
                {dogrula.gruplarKolon.dogrudan}: {grup.direct}
              </span>
              <span>
                {dogrula.gruplarKolon.se}: {grup.seCount}
              </span>
            </div>
          </li>
        ))}
      </ul>
    </div>
  );
}

export interface LotteryValidateDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  result: ValidateLotteryResult | null;
}

export function LotteryValidateDialog({ open, onOpenChange, result }: LotteryValidateDialogProps) {
  const { dogrula } = LOTTERY_METIN.cekim;
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-lg">
        <DialogHeader>
          <DialogTitle>{dogrula.baslik}</DialogTitle>
          <DialogDescription>{dogrula.aciklama}</DialogDescription>
        </DialogHeader>
        {result ? (
          <div className="flex flex-col gap-4">
            <Badge tone={result.gecerli ? 'success' : 'danger'}>
              {result.gecerli ? dogrula.gecerli : dogrula.gecersiz}
            </Badge>
            <GruplarOzetTablosu gruplar={result.gruplar} />
            <KilitDetayListesi hatalar={result.hatalar} uyarilar={result.uyarilar} />
          </div>
        ) : null}
        <DialogFooter>
          <Button type="button" variant="secondary" onClick={() => onOpenChange(false)}>
            {dogrula.kapat}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
