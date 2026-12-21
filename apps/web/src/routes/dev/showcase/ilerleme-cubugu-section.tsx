// apps/web/src/routes/dev/showcase/ilerleme-cubugu-section.tsx
// G45 Faz 2 Görev 3 (spec §7) — IlerlemeCubugu vitrini: dört tone × iki size,
// deger 0/42/100 örnekleriyle (mevcut ControlGroup/ExampleCard kalıbı).
import { IlerlemeCubugu, type IlerlemeCubuguProps } from '../../../components/ui/ilerleme-cubugu';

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
      <div className="mt-3">{children}</div>
    </div>
  );
}

const TONES: NonNullable<IlerlemeCubuguProps['tone']>[] = ['default', 'success', 'warning', 'danger'];
const DEGERLER = [0, 42, 100];

function ToneSizeMatrisi() {
  return (
    <ControlGroup title="Tone × size — deger 0 / 42 / 100">
      <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
        {TONES.map((tone) => (
          <ExampleCard key={tone} title={`tone="${tone}"`}>
            <div className="flex flex-col gap-4">
              {(['md', 'sm'] as const).map((size) => (
                <div key={size} className="flex flex-col gap-2">
                  <p className="text-caption text-natural-text-muted">size="{size}"</p>
                  {DEGERLER.map((deger) => (
                    <IlerlemeCubugu
                      key={deger}
                      deger={deger}
                      tone={tone}
                      size={size}
                      etiket={`${tone} örneği, %${deger}`}
                    />
                  ))}
                </div>
              ))}
            </div>
          </ExampleCard>
        ))}
      </div>
    </ControlGroup>
  );
}

function EnBuyukOrnegi() {
  return (
    <ControlGroup title="enBuyuk — belge sayacı (3/9)">
      <ExampleCard title='deger={3} enBuyuk={9} etiket="Belgeler"'>
        <IlerlemeCubugu deger={3} enBuyuk={9} tone="success" etiket="Belgeler" />
      </ExampleCard>
    </ControlGroup>
  );
}

export default function IlerlemeCubuguSection() {
  return (
    <div>
      <p className="text-body text-natural-text-secondary">
        IlerlemeCubugu — dört tone (default/success/warning/danger) × iki size (md/sm), erişilebilir
        `progressbar` rolü ile (spec §7).
      </p>
      <div className="mt-6">
        <ToneSizeMatrisi />
        <EnBuyukOrnegi />
      </div>
    </div>
  );
}
