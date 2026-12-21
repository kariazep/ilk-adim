// apps/web/tests/shared/audit-actions.test.ts
// §7.2c katalog testi — Aşama 12 Görev 2. Emsal: firebase-guard.test.ts'in
// (Y7-8'de silindi) `import.meta.glob('...', { query: '?raw' })` desenini (node:fs
// YASAK — Vite build-time glob kullanılır). Tüm
// `supabase/migrations/*.sql` dosyalarındaki `insert into audit_log(...)
// values(...)` ifadelerinin `action` alanına karşılık gelen değeri (literal
// VEYA bir değişkene atanmış literal(ler)) çıkarır ve AUDIT_ACTIONS
// kataloğunda olduğunu doğrular. Kör-tarama sigortası: glob boş dönerse test
// FAIL olur (yol kayması/isim değişikliği sessizce "her şey temiz" YALANINI
// söylemez).
import { describe, it, expect } from 'vitest';
import { AUDIT_ACTIONS } from '@shared/audit-actions';

const MIGRATIONS = import.meta.glob('../../../../supabase/migrations/*.sql', {
  query: '?raw',
  import: 'default',
  eager: true,
}) as Record<string, string>;

// Y2-4 tarihçe istisnası — bu anahtarların üreticileri düştü
// (request_subscription_upgrade G36'da, 20260828140000_g36_upgrade_emeklilik.sql;
// kalan abonelik/plan/deneme işlevleri Y2-3'te,
// 20261112110000_y2_platform_abonelik_ve_deneme_hatti.sql); eski migration
// metni tarihçedir ve değişmez. Anahtarlar katalogdan Y2-4'te çıktı; tarama
// onları atlar, aşağıdaki iddialar kataloğa geri sızmadıklarını ve istisnanın
// bayatlamadığını doğrular. Y2-5 kalıntı bekçisi bu dosyayı izin listesine alır.
const Y2_DUSURULEN_URETICI_ANAHTARLARI = [
  'subscription.extended',
  'subscription.plan_changed',
  'subscription.upgrade_requested',
  'feature.override_changed',
  'subscription_request.created',
  'subscription_request.resolved',
  'plan.catalog_updated',
  'plan.created',
  'plan.activated',
  'plan.deactivated',
  'plan.deleted',
  'trial_email.retried',
] as const;

// Y3-1 tarihçe istisnası — bu anahtarların üreticileri (ürün sahibi panelinin
// okul açma / askı / dışa aktarma / okuma izi / davet yenileme / şifre sıfırlama
// işlevleri) 20261112140000_y3_platform_paneli.sql ile düştü; eski migration
// metni tarihçedir ve değişmez, literaller şu migration'larda kalır:
// 20260804130000_platform_admin_rpc.sql, 20260828210000_g38_oturum_rpc.sql,
// 20260901130000_g43_aal2_kapisi.sql, 20260901160000_g43_davet_aksiyonlari.sql,
// 20260914100000_g60b_platform_duyuru.sql,
// 20260920100000_g70_platform_sertlestirme_crud.sql,
// 20260924120000_g87_analytics_b.sql, 20260924170000_g91_platform_mfa_zorlamasi.sql,
// 20260924180000_g92_g91_devirleri.sql, 20260928100000_g96_hukuki_metin_v4.sql,
// 20261005110000_g103_abonelik_rpc.sql,
// 20261112110000_y2_platform_abonelik_ve_deneme_hatti.sql. Anahtarlar katalogdan
// Y3-1'de çıktı; tarama onları atlar, aşağıdaki iddialar kataloğa geri
// sızmadıklarını ve istisnanın bayatlamadığını doğrular (Y2-4 ile AYNI kalıp).
//
// Y3-2a tarihçe istisnası — son 12 anahtarın üreticileri (destek talebi, destek
// oturumu ve platform duyurusu işlevleri) 20261112150000_y3_destek_platform_duyurusu.sql
// ile düştü; eski migration metni tarihçedir ve değişmez, literaller şu
// migration'larda kalır: 20260828160000_g37_destek_okul_rpc.sql,
// 20260828170000_g37_destek_admin_rpc.sql, 20260828210000_g38_oturum_rpc.sql,
// 20260901120000_g43_bayrak_oturum.sql, 20260901130000_g43_aal2_kapisi.sql,
// 20260901150000_g43_oturum_kasasi.sql, 20260914100000_g60b_platform_duyuru.sql,
// 20260924170000_g91_platform_mfa_zorlamasi.sql,
// 20260924180000_g92_g91_devirleri.sql,
// 20261015100000_g110_eposta_dogrulama_kapisi.sql. Anahtarlar katalogdan Y3-2a'da
// çıktı (125 → 113); aynı kalıp.
//
// Y3-3 tarihçe istisnası — son 4 anahtarın üreticileri (ön kayıt başvurusu alma /
// kabul / ret ve ön kayıt ayarı kaydetme işlevleri) 20261112160000_y3_halka_acik_on_kayit.sql
// ile düştü; eski migration metni tarihçedir ve değişmez, literaller şu
// migration'larda kalır: 20260825150000_g30_on_kayit_sema.sql,
// 20260825180000_g30_on_kayit_ayar_rpc.sql, 20260829140000_g41_tanim_rpc.sql,
// 20261112100000_y2_abonelik_kapilari_sokumu.sql. Anahtarlar katalogdan Y3-3'te
// çıktı (113 → 109); aynı kalıp.
//
// Y3-4a tarihçe istisnası — tek anahtarın üreticisi (kurtarma kodu tüketme işlevi)
// 20261112170000_y3_kimlik_mfa_eposta.sql ile düştü; eski migration metni tarihçedir
// ve değişmez, literal 20260817120000_g25_mfa_rpc.sql'de kalır. Anahtar katalogdan
// Y3-4a'da çıktı (109 → 107); aynı kalıp. Katalogdan çıkan ikinci anahtarın
// (`member.2fa_reset`) üreticisi bir Edge Function'dı: migration taramasında insert
// olarak hiç görülmez, bu yüzden bu diziye EKLENMEZ (eklenirse "bayat istisna yok"
// testi kırılır).
const Y3_DUSURULEN_URETICI_ANAHTARLARI = [
  'org.suspended',
  'org.reactivated',
  'org.created',
  'platform.export',
  'platform.org_viewed',
  'platform.staff_viewed',
  'platform.invitations_viewed',
  'invitation.platform_resent',
  'security.password_reset_requested',
  'support.session_started',
  'support.session_ended',
  'support.write_approved',
  'support.write_rejected',
  'support_ticket.opened',
  'support_ticket.replied',
  'support_ticket.closed',
  'support_ticket.priority_changed',
  'support_ticket.attachment_uploaded',
  'platform.announcement_published',
  'platform.announcement_unpublished',
  'platform.ticket_viewed',
  'prereg.submitted',
  'prereg.promoted',
  'prereg.rejected',
  'prereg.settings_saved',
  'member.2fa_recovery_used',
] as const;

// Y5-1 tarihçe istisnası — bu anahtarların üreticileri (sekiz davet işlevi ile
// `set_member_status` / `change_member_role`) 20261207100000_y5_davet_uyelik_mfa.sql
// ile düşer; eski migration metni tarihçedir ve değişmez, literaller şu
// migration'larda kalır: 20260729200000_staff_classes.sql,
// 20260730150000_staff_invitation_abonelik.sql, 20260805110000_veli_portali_rpc.sql,
// 20260808130000_merkez_rpc_uyelik.sql, 20260808180000_muhasebe_davet.sql,
// 20260923190000_g83_veli_davet_yenile.sql,
// 20260924130000_g88_ice_aktarma_servis_aidat.sql ve sonraki yeniden tanımlar.
// Anahtarlar katalogdan Y5-1'de çıktı; Y2-4 ile AYNI kalıp.
const Y5_DUSURULEN_URETICI_ANAHTARLARI = [
  'member.invited',
  'member.role_changed',
  'member.suspended',
  'member.reactivated',
  'invitation.cancelled',
  'invitation.resent',
  'guardian.invited',
  'parent.invited_bulk',
] as const;

// ── SQL metin ayrıştırma yardımcıları (tam parser DEĞİL — bu repodaki
//    `insert into audit_log (...) values (...)` kalıbına özel, parantez/tırnak
//    derinliği takip eden minimal bir tarayıcı) ─────────────────────────────

// text[openIndex] === '(' olmalı; eşleşen kapanış parantezinin indeksini döner
// (tek-tırnaklı SQL string'lerini '' kaçışıyla birlikte atlar — parantez
// SAYIMINI string içeriği ETKİLEMEZ).
function matchParen(text: string, openIndex: number): number {
  let depth = 0;
  let inString = false;
  for (let i = openIndex; i < text.length; i++) {
    const ch = text[i];
    if (inString) {
      if (ch === "'") {
        if (text[i + 1] === "'") {
          i++;
          continue;
        }
        inString = false;
      }
      continue;
    }
    if (ch === "'") {
      inString = true;
      continue;
    }
    if (ch === '(') depth++;
    else if (ch === ')') {
      depth--;
      if (depth === 0) return i;
    }
  }
  return -1;
}

// Üst-seviye virgüllerde böler (parantez derinliği > 0 veya tırnak içindeyken
// virgül YOK SAYILIR) — `jsonb_build_object(...)` gibi iç içe argümanlar
// yanlışlıkla bölünmez.
function splitTopLevel(text: string): string[] {
  const parts: string[] = [];
  let depth = 0;
  let inString = false;
  let current = '';
  for (let i = 0; i < text.length; i++) {
    const ch = text[i];
    if (inString) {
      current += ch;
      if (ch === "'") {
        if (text[i + 1] === "'") {
          current += text[++i];
        } else {
          inString = false;
        }
      }
      continue;
    }
    if (ch === "'") {
      inString = true;
      current += ch;
      continue;
    }
    if (ch === '(') depth++;
    if (ch === ')') depth--;
    if (ch === ',' && depth === 0) {
      parts.push(current.trim());
      current = '';
      continue;
    }
    current += ch;
  }
  if (current.trim()) parts.push(current.trim());
  return parts;
}

// Bir ifadenin (values() tuple'ındaki tek bir alan) doğrudan tek/çift tırnaklı
// literal mi olduğunu kontrol eder; DEĞİLSE (ör. `v_action` gibi bir
// tanımlayıcıysa — "format-string" yoksa literal BEKLENİR) o tanımlayıcıya
// yapılan `IDENT := ...;` atamalarını dosya genelinde arayıp RHS'teki
// `entity.verb` biçimli (nokta içeren) tırnaklı literalleri döner — CASE/WHEN
// gibi çok-değerli atamalarda (member.suspended/member.reactivated) TÜM
// dallar yakalanır.
function literalsFromExpr(expr: string, source: string): string[] {
  const direct = expr.match(/^'([^']*)'$/) ?? expr.match(/^"([^"]*)"$/);
  if (direct) return [direct[1]];

  const ident = expr.match(/^[A-Za-z_][A-Za-z0-9_]*$/);
  if (ident) {
    const assignRe = new RegExp(`\\b${expr}\\s*:=([\\s\\S]*?);`, 'g');
    const found: string[] = [];
    let m: RegExpExecArray | null;
    while ((m = assignRe.exec(source))) {
      // Yalnız "entity.verb" biçimli (nokta içeren) literaller action adayı
      // sayılır — CASE/WHEN karşılaştırma değerleri (ör. 'suspended') dot
      // İÇERMEDİĞİNDEN elenir.
      const quoted = m[1].match(/'([a-z_]+\.[a-z_]+)'/g) ?? [];
      for (const q of quoted) found.push(q.slice(1, -1));
    }
    return found;
  }

  // Ne literal ne tanımlayıcı (beklenmeyen bir ifade biçimi) — kasıtlı olarak
  // katalogda OLAMAYACAK bir işaretçi döndürülür, bu da testi görünür şekilde
  // kırar (sessizce atlanmaz).
  return [`__UNRESOLVED_EXPR__:${expr}`];
}

// Bir migration dosyasının kaynağındaki TÜM `insert into audit_log(...)
// values(...)` ifadelerinin `action` alanı karşılıklarını döner.
function extractAuditActions(source: string): string[] {
  const actions: string[] = [];
  const startRe = /insert into audit_log/g;
  let m: RegExpExecArray | null;
  while ((m = startRe.exec(source))) {
    const afterKeyword = m.index + m[0].length;
    const colOpen = source.indexOf('(', afterKeyword);
    if (colOpen === -1) continue;
    const colClose = matchParen(source, colOpen);
    if (colClose === -1) continue;
    const columns = source
      .slice(colOpen + 1, colClose)
      .split(',')
      .map((s) => s.trim());
    const actionIdx = columns.indexOf('action');
    if (actionIdx === -1) continue;

    const valuesKwIdx = source.indexOf('values', colClose);
    const valOpen = source.indexOf('(', valuesKwIdx);
    const valClose = matchParen(source, valOpen);
    if (valOpen === -1 || valClose === -1) continue;

    const values = splitTopLevel(source.slice(valOpen + 1, valClose));
    const rawExpr = values[actionIdx];
    if (rawExpr === undefined) continue;

    actions.push(...literalsFromExpr(rawExpr, source));
  }
  return actions;
}

describe('audit-actions katalog senkron denetimi (§7.2c)', () => {
  it('kapsam özdenetimi — glob gerçekten migration dosyası buluyor (kör-tarama sigortası)', () => {
    expect(Object.keys(MIGRATIONS).length).toBeGreaterThan(10);
  });

  it('AUDIT_ACTIONS boş değil ve tekrarsız', () => {
    expect(AUDIT_ACTIONS.length).toBeGreaterThan(0);
    expect(new Set(AUDIT_ACTIONS).size).toBe(AUDIT_ACTIONS.length);
  });

  it('migration dosyalarındaki TÜM insert-audit_log action değerleri katalogda var', () => {
    const catalog = new Set<string>(AUDIT_ACTIONS);
    const istisna = new Set<string>([
      ...Y2_DUSURULEN_URETICI_ANAHTARLARI,
      ...Y3_DUSURULEN_URETICI_ANAHTARLARI,
      ...Y5_DUSURULEN_URETICI_ANAHTARLARI,
    ]);
    const missing: string[] = [];

    for (const [file, source] of Object.entries(MIGRATIONS)) {
      const actions = extractAuditActions(source);
      for (const action of actions) {
        if (!catalog.has(action) && !istisna.has(action)) {
          missing.push(`${file}: '${action}'`);
        }
      }
    }

    expect(missing).toEqual([]);
  });

  it('tarama mekanizması gerçekten yakalar (öz-test) — literal + değişken (CASE/WHEN) biçimleri', () => {
    const literalSample = `
      insert into audit_log (organization_id, actor_id, action, entity_type, entity_id, diff)
      values (v_org, auth.uid(), 'child.created', 'child', v_id, '{}'::jsonb);
    `;
    expect(extractAuditActions(literalSample)).toEqual(['child.created']);

    const variableSample = `
      v_action := case when p_status = 'suspended' then 'member.suspended' else 'member.reactivated' end;
      insert into audit_log (organization_id, actor_id, action, entity_type, entity_id, diff)
      values (v_mem.organization_id, auth.uid(), v_action, 'member', p_member_id,
              jsonb_build_object('status', p_status));
    `;
    expect(extractAuditActions(variableSample).sort()).toEqual(['member.reactivated', 'member.suspended']);

    const unresolvedSample = `
      insert into audit_log (organization_id, actor_id, action, entity_type, entity_id, diff)
      values (v_org, auth.uid(), some_unquoted_expr(), 'x', v_id, '{}'::jsonb);
    `;
    expect(extractAuditActions(unresolvedSample)[0]).toMatch(/^__UNRESOLVED_EXPR__:/);
  });
});

// G89-A — save_fee_adjustment/delete_fee_adjustment/update_invoice_items
// RPC'lerinin ürettiği üç yeni eylem (20260924150000_g89_aidat_kalemler.sql,
// spec K1/K4) AUDIT_ACTIONS'ta BİR KEZ var olmalı.
describe('G89-A — üç yeni eylem kataloğda, tekrarsız', () => {
  const YENI_EYLEMLER = ['fee_adjustment.saved', 'fee_adjustment.deleted', 'invoice.items_updated'] as const;

  it.each(YENI_EYLEMLER)('%s AUDIT_ACTIONS içinde tam bir kez var', (eylem) => {
    expect(AUDIT_ACTIONS.filter((a) => a === eylem)).toHaveLength(1);
  });
});

// G89-C — `document-pdf` Edge Function'ının ürettiği `document.generated`
// eylemi (20260924160000_g89_uretilen_belgeler.sql, spec K6/K9/K12/K13)
// AUDIT_ACTIONS'ta BİR KEZ var olmalı.
describe("G89-C — 'document.generated' kataloğda, tekrarsız", () => {
  it('AUDIT_ACTIONS içinde tam bir kez var', () => {
    expect(AUDIT_ACTIONS.filter((a) => a === 'document.generated')).toHaveLength(1);
  });
});

// Y2-4 — abonelik/plan/deneme üreticilerinin düşmesiyle katalogdan çıkan 12
// anahtar (`Y2_DUSURULEN_URETICI_ANAHTARLARI`): tarihçe istisnası iki yönden
// kilitlenir — anahtarlar katalogda OLMAMALI (geri sızmadılar) ve eski migration
// taramasında GÖRÜLMELİ (istisna bayat değil: bir anahtarın eski metni silinirse
// ya da tarayıcı onu çözemez olursa istisna gereksizleşir).
describe('Y2-4 — düşürülen üretici anahtarları katalogdan çıktı, istisna bayat değil', () => {
  it('12 anahtarın hiçbiri AUDIT_ACTIONS içinde değil', () => {
    expect(Y2_DUSURULEN_URETICI_ANAHTARLARI).toHaveLength(12);
    const katalog = new Set<string>(AUDIT_ACTIONS);
    const sizanlar = Y2_DUSURULEN_URETICI_ANAHTARLARI.filter((a) => katalog.has(a));
    expect(sizanlar).toEqual([]);
  });

  it('istisnadaki her anahtar migration taramasında en az bir kez görülür (bayat istisna yok)', () => {
    const gorulen = new Set<string>();
    for (const source of Object.values(MIGRATIONS)) {
      for (const action of extractAuditActions(source)) gorulen.add(action);
    }
    const gorulmeyen = Y2_DUSURULEN_URETICI_ANAHTARLARI.filter((a) => !gorulen.has(a));
    expect(gorulmeyen).toEqual([]);
  });
});

// Y3-1 + Y3-2a + Y3-3 + Y3-4a — ürün sahibi panelinin (9), destek / platform duyurusu
// işlevlerinin (12), ön kayıt işlevlerinin (4) ve kurtarma kodu tüketme işlevinin (1)
// düşmesiyle katalogdan çıkan 26 anahtar (`Y3_DUSURULEN_URETICI_ANAHTARLARI`): tarihçe
// istisnası Y2-4 ile AYNI kalıpta iki yönden kilitlenir — anahtarlar katalogda OLMAMALI
// (geri sızmadılar) ve eski migration taramasında GÖRÜLMELİ (istisna bayat değil).
describe('Y3-1 + Y3-2a + Y3-3 + Y3-4a — düşürülen üretici anahtarları katalogdan çıktı, istisna bayat değil', () => {
  it('26 anahtarın hiçbiri AUDIT_ACTIONS içinde değil', () => {
    expect(Y3_DUSURULEN_URETICI_ANAHTARLARI).toHaveLength(26);
    const katalog = new Set<string>(AUDIT_ACTIONS);
    const sizanlar = Y3_DUSURULEN_URETICI_ANAHTARLARI.filter((a) => katalog.has(a));
    expect(sizanlar).toEqual([]);
  });

  it('istisnadaki her anahtar migration taramasında en az bir kez görülür (bayat istisna yok)', () => {
    const gorulen = new Set<string>();
    for (const source of Object.values(MIGRATIONS)) {
      for (const action of extractAuditActions(source)) gorulen.add(action);
    }
    const gorulmeyen = Y3_DUSURULEN_URETICI_ANAHTARLARI.filter((a) => !gorulen.has(a));
    expect(gorulmeyen).toEqual([]);
  });
});

// Y5-1 — davet ve üyelik yönetimi işlevlerinin düşmesiyle katalogdan çıkan 8
// anahtar (`Y5_DUSURULEN_URETICI_ANAHTARLARI`): tarihçe istisnası Y2-4 ile AYNI
// kalıpta iki yönden kilitlenir — anahtarlar katalogda OLMAMALI (geri sızmadılar)
// ve eski migration taramasında GÖRÜLMELİ (istisna bayat değil).
describe('Y5-1 — düşürülen üretici anahtarları katalogdan çıktı, istisna bayat değil', () => {
  it('8 anahtarın hiçbiri AUDIT_ACTIONS içinde değil', () => {
    expect(Y5_DUSURULEN_URETICI_ANAHTARLARI).toHaveLength(8);
    const katalog = new Set<string>(AUDIT_ACTIONS);
    const sizanlar = Y5_DUSURULEN_URETICI_ANAHTARLARI.filter((a) => katalog.has(a));
    expect(sizanlar).toEqual([]);
  });

  it('istisnadaki her anahtar migration taramasında en az bir kez görülür (bayat istisna yok)', () => {
    const gorulen = new Set<string>();
    for (const source of Object.values(MIGRATIONS)) {
      for (const action of extractAuditActions(source)) gorulen.add(action);
    }
    const gorulmeyen = Y5_DUSURULEN_URETICI_ANAHTARLARI.filter((a) => !gorulen.has(a));
    expect(gorulmeyen).toEqual([]);
  });
});

// Y4-2 — Görüşme Notları RPC'lerinin (save_guardian_meeting_note /
// delete_guardian_meeting_note) ürettiği iki eylem AUDIT_ACTIONS'ta BİR KEZ var olmalı.
describe('Y4-2 — görüşme notu eylemleri kataloğda, tekrarsız', () => {
  const YENI_EYLEMLER = ['meeting_note.saved', 'meeting_note.deleted'] as const;

  it.each(YENI_EYLEMLER)('%s AUDIT_ACTIONS içinde tam bir kez var', (eylem) => {
    expect(AUDIT_ACTIONS.filter((a) => a === eylem)).toHaveLength(1);
  });
});

// Y8-3 (G18) — masaüstü yedek yöneticisinin (apps/desktop/src/cekirdek/yedek/yonetici.ts) yazdığı dört eylem
// (`backup.restored`: Y8-4 G12).
describe('Y8-3 — yedek eylemleri kataloğda, tekrarsız', () => {
  const YEDEK_EYLEMLERI = [
    'backup.created',
    'backup.folder_changed',
    'backup.recovery_key_renewed',
    'backup.restored',
  ] as const;

  it.each(YEDEK_EYLEMLERI)('YG-11 — %s AUDIT_ACTIONS içinde tam bir kez var', (eylem) => {
    expect(AUDIT_ACTIONS.filter((a) => a === eylem)).toHaveLength(1);
  });
});
