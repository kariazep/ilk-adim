#!/usr/bin/env node
// .claude/araclar/yorum-kalinti-tara.js — Y4-11a lider aracı (salt okunur).
//
// Y4'te silinen dosya, bileşen, rota ve veritabanı nesnelerinin adını YORUM satırında anan yerleri sayar.
// Tarihçe anlatımı serbesttir: eşleşen satırın kendisinde ya da aynı yorum bloğunda ±PENCERE satır içinde bir
// tarihçe işareti (kalktı, kaldırıldı, silindi, söküldü, düştü, yok, o tarihte, tarihçe, eski, Y4-N …) varsa satır
// "isaretli" sayılır. İşaret taşımayan eşleşme "isaretsiz"dir: yorum, artık var olmayan bir şeyi varmış gibi anlatıyor
// olabilir — düzeltilir ya da tarihçe işareti alır.
//
// Kod satırlarını bu araç ÖLÇMEZ (onlar kalıntı bekçisinin işidir); kaba yorum ayrımı yapar:
// satır `//`, `*`, `/*`, `{/*`, `--`, `#` ile başlıyorsa ya da eşleşme satır içi `//` / `--` işaretinden sonraysa yorumdur.
//
// Kullanım (depo kökünde):
//   node .claude/araclar/yorum-kalinti-tara.js --ozet                 → tek satır JSON
//   node .claude/araclar/yorum-kalinti-tara.js --kapsam <önek> --liste → o önekle başlayan dosyalardaki işaretsiz satırlar
//   node .claude/araclar/yorum-kalinti-tara.js --dosyalar             → işaretsiz eşleşme taşıyan dosyalar (sayı + yol)
// Çıkış kodu: işaretsiz eşleşme varsa 1, yoksa 0.
const fs = require('node:fs');
const path = require('node:path');

const KOK = process.cwd();
const KAPSAM = [
  'apps/web/src', 'apps/web/tests',
  'packages/shared/src', 'supabase/functions', 'supabase/tests', 'supabase/seed.sql',
];
const UZANTI = new Set(['.ts', '.tsx', '.mjs', '.js', '.sql', '.css']);
const PENCERE = process.argv.includes('--siki') ? 1 : 3;

// Silinen adlar (Y4-1 … Y4-10). Yaşayan adlar buraya YAZILMAZ.
const ADLAR = [
  ['rota-kapisi', /RequireStaff|RequireNotAccounting/],
  ['rol-rozeti', /RoleBadge|role-badge/],
  ['portal-yolu', /portal\/(parent|teacher)/],
  ['veli-portali', /parent-portal|ParentPortal/],
  ['ogretmen-odasi', /teacher-portal|teacher\.tsx|TeacherPortal/],
  ['mesaj-ekrani', /features\/messages|routes\/messages/],
  ['giris-rol', /giris-rolleri|use-giris-rol-kontrolu|useGirisRolKontrolu/],
  ['davet-ekrani', /invite\.tsx|InvitePage|invitations-step|veli-davet-baglantilari|canInvite/],
  ['hesaplar', /okul\/hesaplar|hesaplar\.tsx|settings\/members/],
  ['sunucu-programi', /accept-invite|manage-staff/],
  ['silinen-spec', /(muhasebe|veli-portal|iletisim|davet-giris|duyuru-analitik)\.spec/],
  ['dekont-onay', /resolve_payment_receipt/],
  ['mesaj-islev', /\b(send_message|mark_thread_read|unread_summary|bulletin_unread_summary|mark_bulletin_read|mark_announcements_read)\b/],
  ['gelisim', /\b(save_development_report|publish_development_report|get_development_stats|development_reports)\b/],
  ['veli-islev', /\b(request_child_contact|get_guardian_documents|set_own_consent)\b/],
  ['dusen-tablo', /\b(message_threads|announcement_reads|bulletin_reads)\b/],
  ['analitik', /analytics_(communication|announcements)/],
  ['paylas', /share_distribution|get_shared_distributions|import_teachers_to_staff/],
  ['rozet-kancasi', /use-okunmamis-rozet|useOkunmamisRozet/],
  ['pano-rol', /muhasebeci-bloklari/],
  ['silinen-pgtap', /27_messages|33_development_reports/],
  ['ortak-sema', /@shared\/staff'|shared\/src\/staff\.ts|STAFF_ROLES|staffInviteSchema|inviteAcceptSchema|@shared\/development|@shared\/messages/],
];

// `--siki` (Y4-11a dalga 1 dersi): gevşek işaret sözcükleri ("yok", "yerine", "taşındı", "yönlendirir" …) alakasız
// cümlelerde de geçtiği için bayat yorumu "işaretli" gösteriyordu. Sıkı kipte yalnız açık söküm sözcükleri ve koşu
// etiketi işaret sayılır, pencere ±1 satırdır ve silinen test dosyalarının adları da aranır.
const SIKI = process.argv.includes('--siki');
const ISARET = SIKI
  ? /kalkt[ıi]|kalkan|kald[ıi]r[ıi]ld[ıi]|silin(di|en|mi[şs])|s[öo]k[üu]l(d[üu]|en)|d[üu][şs]t[üu]|d[üu][şs]en|art[ıi]k yok|o tarihte|tarih[çc]e|eski uygulama|emekli|\bY[2-9]-\d/i
  : /kalkt[ıi]|kald[ıi]r[ıi]ld[ıi]|silindi|s[öo]k[üu]ld[üu]|d[üu][şs]t[üu]|d[üu][şs]en|art[ıi]k yok|yoktur|\byok\b|o tarihte|tarih[çc]e|eski uygulama|emekli|Y4-\d|Y[2-9]-\d|web d[öo]nemi|yerine|ta[şs][ıi]nd[ıi]|y[öo]nlen/i;
if (SIKI) {
  ADLAR.push(
    ['silinen-test', /(?<![\w-])(teacher-portal|parent-portal|settings-members|development|invite|hesaplar)\.test\.tsx?/],
    ['mesaj-api', /messages\/api\.ts|features\/development/],
  );
}

// `--y5` (Y5-7 kartı, 2026-12-08): Y5-1 … Y5-6'da silinen adlar da aranır. Bayraksız çağrının sonucu değişmez.
if (process.argv.includes('--y5')) {
  ADLAR.push(
    ['davet-islev', /\b(accept_invitation|cancel_staff_invitation|create_parent_invitations?(_bulk)?|create_staff_invitation|get_invitation_preview|resend_parent_invitation|resend_staff_invitation)\b/],
    ['davet-tablo', /\binvitations\b|invited_by|invitationsStepSchema/],
    ['uyelik-yonetimi', /\b(set_member_status|change_member_role)\b|member\.invite\b/],
    ['mfa', /mfa_dogrulanmis_faktor_var|hesap_dogrulanmis_faktor_var|mfa_gerekli/],
    ['veli-yardimci', /\b(current_guardian_child_ids|guardian_sees_class_on|create_kvkk_request|get_child_route_info|current_org_yonetim_ids)\b/],
    ['ogretmen-yardimci', /\b(current_teacher_class_ids|current_teacher_child_ids|accounting_children_list)\b/],
    ['hesap-bagi', /_kendi_select|class_teachers\.user_id|staff_members\.user_id|guardians?\.user_id/],
    ['kampus-esleme', /\b(user_locations|assign_default_location|user_can_access_location|org_member_default_location)\b|manager_id|kampus-personel-atama|KampusPersonelAtama/],
    ['silinen-dosya', /features\/staff\/api|use-permission|44_muhasebe_rol|144_g114_profil_uyelik_rls|06_invite_accept|kapali-hesap|permissions\.test/],
    ['izin-katmani', /usePermission|RequireYonetim|KapaliHesap|erisebilirMi|ilkErisilebilirRota|IzinKontrol|\broleCan\b/],
    ['hazirlayan', /fetchProfileNames|resolveMudurAdi|fetchUretenAdlari|uretenAd|resolvedByName|kararVeren|yazdiran/],
  );
}

function yuru(yol, cikti) {
  const s = fs.statSync(yol);
  if (s.isFile()) {
    if (UZANTI.has(path.extname(yol))) cikti.push(yol);
    return;
  }
  for (const ad of fs.readdirSync(yol)) {
    if (ad === 'node_modules' || ad === 'dist') continue;
    yuru(path.join(yol, ad), cikti);
  }
}

function yorumMu(satir, konum) {
  const bas = satir.trimStart();
  if (/^(\*|\/\*|\{\/\*|\/\/|--|#)/.test(bas)) return true;
  const once = satir.slice(0, konum);
  return /(^|[^:'"`])\/\/|--\s|\/\*/.test(once);
}

function yorumSatiriMi(satir) {
  return /^(\*|\/\*|\{\/\*|\/\/|--|#)/.test(satir.trimStart());
}

const argv = process.argv.slice(2);
const kapsamOneki = argv.includes('--kapsam') ? argv[argv.indexOf('--kapsam') + 1] : '';

const dosyalar = [];
for (const k of KAPSAM) {
  const tam = path.join(KOK, k);
  if (fs.existsSync(tam)) yuru(tam, dosyalar);
}

let toplam = 0;
let isaretli = 0;
const isaretsiz = [];
const adSayim = {};
for (const d of dosyalar) {
  const goreli = path.relative(KOK, d).split(path.sep).join('/');
  if (kapsamOneki && !goreli.startsWith(kapsamOneki)) continue;
  // Rol kalıntı bekçisinin kendi dosyası silinen adları desen ve öz-test fikstürü olarak taşır; ölçülmez.
  if (goreli === 'apps/web/tests/rol-kalinti-bekcisi.test.ts') continue;
  const satirlar = fs.readFileSync(d, 'utf8').split(/\r?\n/);
  satirlar.forEach((satir, i) => {
    for (const [ad, desen] of ADLAR) {
      const m = desen.exec(satir);
      if (!m || !yorumMu(satir, m.index)) continue;
      toplam++;
      // Aynı yorum bloğunda, ±PENCERE satır içinde tarihçe işareti var mı?
      let isaretVar = ISARET.test(satir);
      for (let k = 1; k <= PENCERE && !isaretVar; k++) {
        for (const j of [i - k, i + k]) {
          if (j < 0 || j >= satirlar.length) continue;
          if (yorumSatiriMi(satirlar[j]) && ISARET.test(satirlar[j])) isaretVar = true;
        }
      }
      if (isaretVar) {
        isaretli++;
      } else {
        isaretsiz.push({ ad, dosya: goreli, satir: i + 1, metin: satir.trim().slice(0, 130) });
        adSayim[ad] = (adSayim[ad] || 0) + 1;
      }
      break; // satır başına tek sayım
    }
  });
}

const dosyaSayim = new Map();
for (const x of isaretsiz) dosyaSayim.set(x.dosya, (dosyaSayim.get(x.dosya) || 0) + 1);

if (argv.includes('--ozet')) {
  console.log(JSON.stringify({ toplam, isaretli, isaretsiz: isaretsiz.length, dosya: dosyaSayim.size, adlar: adSayim }));
} else if (argv.includes('--dosyalar')) {
  for (const [d, n] of [...dosyaSayim].sort()) console.log(`${n}\t${d}`);
} else if (argv.includes('--liste')) {
  for (const x of isaretsiz) console.log(`${x.dosya}:${x.satir}: [${x.ad}] ${x.metin}`);
} else {
  console.log(`toplam ${toplam} · isaretli ${isaretli} · isaretsiz ${isaretsiz.length} · dosya ${dosyaSayim.size}`);
}
process.exit(isaretsiz.length > 0 ? 1 : 0);
