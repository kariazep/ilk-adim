import { Link } from 'react-router';
import { ChevronRight } from 'lucide-react';
import { Card } from '../../../components/ui/card';
import type { AyarGrubu } from '../ayar-gruplari';

// G55 Dalga 2 — /settings ana sayfası (spec §5.1). Dört grup kartı, her kart iki
// sütun: sol grup adı (display font — sayfanın imzası, "içindekiler" ritmi) +
// tek cümle; sağ sayfa satırları (ad + açıklama + chevron), her satır TEK TIKLA
// hedef sayfaya gider (grup adı bağlantı DEĞİL — ikinci tık yok). Kartlar
// gorunurGruplar'dan gelir: görünür sayfası olmayan grup HİÇ render edilmez.
// Grup adı kategori etiketidir: Badge semantic tone KULLANILMAZ (§9.4 md.7).
// Sütun oranı md:grid-cols-4 (1+3) — rastgele ölçü yok (design-guard).
export function AyarHub({ gruplar }: { gruplar: AyarGrubu[] }) {
  return (
    <ul className="flex flex-col gap-4">
      {gruplar.map((grup) => {
        const baslikId = `ayar-grup-${grup.slug}`;
        return (
          <li key={grup.slug}>
            <Card className="grid overflow-hidden md:grid-cols-4" aria-labelledby={baslikId} role="region">
              <div className="border-b border-natural-border-subtle p-5 md:border-b-0 md:border-r">
                <h2 id={baslikId} className="font-display text-subtitle font-bold text-natural-text">
                  {grup.ad}
                </h2>
                <p className="mt-1 text-caption text-natural-text-secondary">{grup.aciklama}</p>
              </div>
              <ul className="divide-y divide-natural-border-subtle md:col-span-3">
                {grup.sayfalar.map((sayfa) => (
                  <li key={sayfa.kimlik}>
                    <Link
                      to={sayfa.rota}
                      className="flex min-h-touch items-center justify-between gap-4 px-5 py-3 transition-colors hover:bg-natural-hover focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-natural-accent"
                    >
                      <span className="flex min-w-0 flex-col gap-0.5">
                        <span className="text-body font-semibold text-natural-text">{sayfa.ad}</span>
                        <span className="text-caption text-natural-text-secondary">{sayfa.aciklama}</span>
                      </span>
                      <ChevronRight aria-hidden className="size-4 shrink-0 text-natural-text-muted" />
                    </Link>
                  </li>
                ))}
              </ul>
            </Card>
          </li>
        );
      })}
    </ul>
  );
}
