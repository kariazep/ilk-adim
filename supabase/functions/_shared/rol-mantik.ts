// G38 Task 5 (docs/plans/38-destek-oturumu.md) — EF rol bağlamının SAF tip ve
// normalleştirme mantığı. Spec: docs/superpowers/specs/
// 2026-08-26-platform-admin-panel-ap4-design.md §5. Y3-2a'dan beri bağlam
// YALNIZ gerçek `organization_members` üyeliğinden gelir (sanal üyelik dalı
// ve salt-okuma kesmesi söküldü).
//
// BU DOSYADA İMPORT SATIRI YOKTUR ve olmamalıdır: `_shared/roller.ts` ile
// AYNI gerekçe (apps/web/tests/shared/roller-bekci.test.ts, "EF aynası" yorumu) —
// Deno'ya özgü sözdizimi (npm: URL import'u, Deno.env, Deno.serve)
// taşımayan saf TS modülü vitest'ten DOĞRUDAN import edilebilir. Supabase
// istemcisi taşıyan yarısı kardeş modül `rol.ts`'tedir; o vitest'ten
// import EDİLMEZ (`?raw` metin taramasına da gerek kalmaz).

// Rol birleşimi (spec §5 `Role`). EF tarafında BAŞKA bir tanım YOKTUR —
// `_shared/roller.ts` yalnız rol KÜMELERİNİ (`ROL_KUMELERI`) taşır — bu yüzden
// tip burada, `organization_members.role` CHECK'iyle aynı beş değer üzerinde
// tanımlanır. Diziden türetilir ki çalışma zamanı doğrulaması (`rolNormalize`)
// ile derleme zamanı tipi TEK kaynaktan gelsin. `platform_admin` BU LİSTEDE
// DEĞİLDİR (rol değildi, profiles bayrağıydı; Y3-2a'da kolonuyla birlikte
// söküldü).
export const ROLLER = ['owner', 'admin', 'teacher', 'accounting', 'parent'] as const;
export type Role = (typeof ROLLER)[number];

export type RolKaynak = 'uyelik' | null;

// role: org'daki etkin rol (`Role`); yoksa null (EF'lerin mevcut `yetkisiz`
//   dalı korunur).
// kaynak: 'uyelik' = gerçek organization_members satırı · null = hiçbiri.
export interface RolBaglami {
  role: Role | null;
  kaynak: RolKaynak;
}

// `ef_rol_baglami`'nin döndürdüğü jsonb alanı `Role`'e daraltır. Tanınmayan
// değer (ör. şema ileride genişlerse) null'a düşer — fail-closed: EF'ler
// mevcut `yetkisiz` dalını kullanır. `rol.ts`'te `as Role` cast'i BU YÜZDEN
// gerekmez.
export function rolNormalize(deger: unknown): Role | null {
  const roller: readonly string[] = ROLLER;
  return typeof deger === 'string' && roller.includes(deger) ? (deger as Role) : null;
}
