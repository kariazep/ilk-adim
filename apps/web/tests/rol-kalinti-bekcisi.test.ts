// apps/web/tests/rol-kalinti-bekcisi.test.ts — Y4-11a rol kalıntı bekçisi; Y5-7'de Y5 sökümleriyle genişledi.
//
// Yerel Windows geçişinin Y4 aşamasında (Y4-1 … Y4-10) yönetici dışındaki rollere ait yüzeyler söküldü:
// veli portalı, öğretmen ve muhasebe kabuğu, mesaj ekranı, gelişim raporu, dekont onay kuyruğu, okundu
// göstergeleri, davetler, Hesaplar sayfası, giriş rol kartları, rol rozeti, iki sunucu programı, beş tablo
// ve on sekiz işlev. Y5 aşamasında (Y5-1 … Y5-6) öğretmen, veli ve muhasebe hesaplarının kalan izleri
// söküldü: davet tablosu ile davet ve üyelik yönetimi işlevleri, MFA kalıntısı, veli ve öğretmen erişim
// yardımcıları, kampüs–hesap eşlemesi, arayüz izin katmanı ve hesap adından okunan "hazırlayan"
// gösterimleri; Y5-7 ölü `mfa_gerekli` eşlemesini ve sunucudaki hukuki sürüm kopyasını sildi. Bu bekçi
// sökümün geri sızmasını kalıcı denetler: KAPSAMLAR'daki kaynaklarda, YORUM DIŞI satırlarda DESENLER'den
// birine uyan satır kalmaz. Yorumlar muaftır (tarihçe anlatımı serbest); dize, test başlığı, iddia
// açıklaması, fikstür değeri ve değişken adı yorum DEĞİLDİR ve taranır.
//
// Yalnız SİLİNENLER ölçülür (F8). Rol dışı üç rol sabiti ('teacher', 'parent', 'accounting') de desendir:
// rol listeleri (`ROLES` / `ROLLER`) veritabanındaki rol CHECK kısıtının aynasıdır ve izin listesindedir.
// Düşen beş tablodan `messages` desen değildir: adı yaşayan `messages.ts` sözlük dosyalarıyla aynıdır;
// onu yazan ve okuyan işlevlerin adları ölçülür. Desenlerin yaşayan komşuları (kampüs çözücüleri,
// `'owner'` / `'admin'`, Y5-6'nın ad kolonları, denetim kayıt anahtarları) öz-testteki "yaşayan adlar"
// listesindedir.
//
// İstisna deseni YOKTUR. Tek muafiyet IZIN_LISTESI'dir: dosya yolu + gerekçe; her girdi en az bir
// gerçek eşleşme taşımak zorundadır (bayat izin kırmızıdır) ve izin dosya YOLUNA bağlıdır — izinli bir
// dosyanın adını içeriğinde anan başka dosya muaf olmaz. Yeni bir ihlali listeye eklemek yerine
// kalıntıyı kaynaktan silmek beklenen yoldur; liste yalnız eski adres yönlendirmeleri ve testleri,
// rol CHECK kısıtının aynası olan rol listeleri, sökümün yokluğunu iddia eden olumsuz testler ve
// tarihçe sabitleri içindir.
//
// Tarama kalıbı platform-kimlik-kalinti-bekcisi.test.ts (Y3-7) ile aynıdır: kapsam, satır-içi seçenekli
// glob çağrılarıyla ham metin olarak okunur; yorum ayıklama ve ihlal bulma ortak yardımcıdadır
// (`kalinti-tarama.ts`, Node dosya modülü kullanılmaz). Tarama betikleri kapsamı (`apps/web/scripts`)
// Y7-8'de klasörle birlikte kalktı. `supabase/migrations` BİLEREK taranmaz: eski migration dosyaları değişmez, sökülen
// nesneleri yaratan ve düşüren tarihçe orada kalır.
import { describe, it, expect } from 'vitest';
import {
  yolNormalle,
  eslesenSatirlar as ortakEslesenSatirlar,
  ihlalBul as ortakIhlalBul,
  ihlalMesaji,
  type Ihlal,
} from './kalinti-tarama';

// ---- Kapsam -----------------------------------------------------------------------------------
// Desen kökleri: '/...' = apps/web kökü; '../../../...' = bu dosyadan repo kökü. vite:import-glob
// seçenekleri satır-içi obje literal İSTER (sabite alınamaz); bu yüzden her kapsam ayrı glob çağrısıdır.
const WEB_SRC = import.meta.glob('/src/**/*.{ts,tsx}', {
  query: '?raw', import: 'default', eager: true,
}) as Record<string, string>;
const WEB_TESTS = import.meta.glob('/tests/**/*.{ts,tsx}', {
  query: '?raw', import: 'default', eager: true,
}) as Record<string, string>;
const SHARED_SRC = import.meta.glob('../../../packages/shared/src/**/*.ts', {
  query: '?raw', import: 'default', eager: true,
}) as Record<string, string>;
const FONKSIYONLAR = import.meta.glob('../../../supabase/functions/**/*.ts', {
  query: '?raw', import: 'default', eager: true,
}) as Record<string, string>;
const PGTAP = import.meta.glob('../../../supabase/tests/**/*.sql', {
  query: '?raw', import: 'default', eager: true,
}) as Record<string, string>;
const TOHUM = import.meta.glob('../../../supabase/seed.sql', {
  query: '?raw', import: 'default', eager: true,
}) as Record<string, string>;
const OLCUM = import.meta.glob('../../../supabase/perf/*.sql', {
  query: '?raw', import: 'default', eager: true,
}) as Record<string, string>;
const IS_AKISLARI = import.meta.glob('../../../.github/workflows/*.yml', {
  query: '?raw', import: 'default', eager: true,
}) as Record<string, string>;
// Y8-7 (2026-12-21): `supabase/config.toml` silindi (Supabase komut satırı aracı projeden çıktı); glob'u kalktı.

interface Kapsam {
  ad: string;
  kaynaklar: Record<string, string>;
  /**
   * Boş / daralmış glob "temiz" değil "kör" demektir: dosya sayısı bu tabanın altına inemez. Taban
   * bilerek geniş paylıdır — sonraki aşamaların silmelerinde her koşuda oynamasın.
   */
  taban: number;
}

const KAPSAMLAR: readonly Kapsam[] = [
  { ad: 'apps/web/src', kaynaklar: WEB_SRC, taban: 400 },
  { ad: 'apps/web/tests', kaynaklar: WEB_TESTS, taban: 250 },
  // Y7-7 (2026-12-15): tarayıcı e2e ağacı (`apps/web/e2e`) silindi, kapsam satırı kalktı; dört tarama betiği
  // silindi, `apps/web/scripts` 6 → 2 dosya, taban 4 → 2 (ölçülen değer).
  // Y7-8 (2026-12-16): son iki betikle `apps/web/scripts` klasörü silindi (0 dosya); kapsam satırı kalktı.
  { ad: 'packages/shared/src', kaynaklar: SHARED_SRC, taban: 30 },
  { ad: 'supabase/functions', kaynaklar: FONKSIYONLAR, taban: 25 },
  { ad: 'supabase/tests', kaynaklar: PGTAP, taban: 60 },
  { ad: 'supabase/seed.sql', kaynaklar: TOHUM, taban: 1 },
  { ad: 'supabase/perf', kaynaklar: OLCUM, taban: 1 },
  { ad: '.github/workflows', kaynaklar: IS_AKISLARI, taban: 1 },
  // Y8-7 (2026-12-21): `supabase/config.toml` kapsamı kalktı (dosya silindi).
];

// ---- Desenler ---------------------------------------------------------------------------------
// Her girdi bir düzenli ifade parçası ve onun yakalaması gereken gerçekçi bir kod örneğidir (örnekler
// söküm öncesi kaynaktan alınmıştır). Parçalar `|` ile tek ifadede birleşir, büyük / küçük harf
// duyarsız; `g` bayrağı YOK (ortak yardımcının sözleşmesi). Bazı dar parçalar daha geniş bir parçanın
// alt kümesidir — onaylı karttaki adlarla bire bir izlenebilirlik için ayrı yazılır.
const DESENLER: readonly { kaynak: string; ornek: string }[] = [
  // Rota kapıları (Y4-9b)
  { kaynak: 'RequireStaff', ornek: 'element: <RequireStaff />,' },
  { kaynak: 'RequireNotAccounting', ornek: 'element: <RequireNotAccounting />,' },
  // Rol rozeti (Y4-9c)
  { kaynak: 'RoleBadge', ornek: '{rol ? <RoleBadge role={rol} className="mt-1" /> : null}' },
  { kaynak: 'role-badge', ornek: "import { Rozet } from '../ui/role-badge';" },
  // Portal adresleri ve klasörleri (Y4-6, Y4-9a, Y4-11a)
  { kaynak: 'portal/parent', ornek: "navigate('/portal/parent');" },
  { kaynak: 'portal/teacher', ornek: "to: '/portal/teacher?sekme=galeri'," },
  { kaynak: 'parent-portal', ornek: "import { veliAltRotaYolu } from '../../features/parent-portal/rotalar';" },
  { kaynak: 'teacher-portal', ornek: "import { SohbetAkisi } from '../../teacher-portal/components/sohbet-akisi';" },
  // Mesaj ekranı (Y4-9a)
  { kaynak: 'features/messages', ornek: "import { useMessagesRealtime } from '../../features/messages/use-messages-realtime';" },
  { kaynak: 'routes/messages', ornek: "import MessagesPage from '../../src/routes/messages';" },
  // Giriş rol kartları (Y4-9c)
  { kaynak: 'giris-rolleri', ornek: "import { rolKartiBul } from './giris-rolleri';" },
  { kaynak: 'useGirisRolKontrolu', ornek: 'useGirisRolKontrolu();' },
  { kaynak: 'use-giris-rol-kontrolu', ornek: "export * from '../features/auth/use-giris-rol-kontrolu';" },
  // Davet (Y4-9c, Y4-10)
  { kaynak: 'accept-invite', ornek: "supabase.functions.invoke('accept-invite', { body });" },
  { kaynak: 'inviteAcceptSchema', ornek: 'resolver: zodResolver(inviteAcceptSchema),' },
  { kaynak: 'staffInviteSchema', ornek: 'resolver: zodResolver(staffInviteSchema),' },
  { kaynak: 'STAFF_ROLES', ornek: '{STAFF_ROLES.map((role) => <Secenek key={role} deger={role} />)}' },
  { kaynak: 'InvitePage', ornek: "const InvitePage = lazy(() => import('./auth/invite'));" },
  { kaynak: 'invitations-step', ornek: "import { Adim } from '../features/onboarding/components/invitations-step';" },
  { kaynak: 'canInvite', ornek: "const canInvite = can('member.invite');" },
  // Hesaplar ve Davetler sayfası (Y4-9c)
  { kaynak: 'okul/hesaplar', ornek: "{ etiket: 'Hesaplar ve Davetler', yol: '/settings/okul/hesaplar' }," },
  { kaynak: 'settings/members', ornek: "eskiRota: '/settings/members'," },
  // Sunucu programı (Y4-10)
  { kaynak: 'manage-staff', ornek: "supabase.functions.invoke('manage-staff', { body });" },
  // Öğretmen, muhasebe ve veli menü / pano ağaçları (Y4-9a, Y4-9b)
  { kaynak: 'OGRETMEN_KATEGORILER', ornek: 'kategoriler: kategorileriCoz(OGRETMEN_KATEGORILER, rol, can),' },
  { kaynak: 'MUHASEBE_KATEGORILER', ornek: 'kategoriler: kategorileriCoz(MUHASEBE_KATEGORILER, rol, can),' },
  { kaynak: 'VELI_OGELERI', ornek: 'const duraklar = VELI_OGELERI.filter(Boolean);' },
  { kaynak: 'isAccounting', ornek: 'if (ozel.isAccounting) {' },
  { kaynak: 'muhasebeci-bloklari', ornek: "import { HizliBaglantilar } from '../features/dashboard/components/muhasebeci-bloklari';" },
  // Düşen tablolar (Y4-10)
  { kaynak: 'message_threads', ornek: "supabase.from('message_threads').select('*');" },
  { kaynak: 'development_reports', ornek: "supabase.from('development_reports').select('*');" },
  { kaynak: 'announcement_reads', ornek: 'select count(*) from public.announcement_reads;' },
  { kaynak: 'bulletin_reads', ornek: "supabase.from('bulletin_reads').select('bulletin_id,read_at');" },
  // Düşen işlevler: mesaj, okundu, gelişim raporu, veliye özgü (Y4-10)
  { kaynak: 'send_message', ornek: "supabase.rpc('send_message', { p_thread: id });" },
  { kaynak: 'mark_thread_read', ornek: "supabase.rpc('mark_thread_read', { p_thread: id });" },
  { kaynak: 'unread_summary', ornek: "supabase.rpc('unread_summary', { p_organization_id: orgId });" },
  { kaynak: 'bulletin_unread_summary', ornek: "supabase.rpc('bulletin_unread_summary', { p_organization_id: orgId });" },
  { kaynak: 'mark_bulletin_read', ornek: "supabase.rpc('mark_bulletin_read', { p_bulletin: id });" },
  { kaynak: 'mark_announcements_read', ornek: "supabase.rpc('mark_announcements_read', { p_ids: ids });" },
  { kaynak: 'save_development_report', ornek: "supabase.rpc('save_development_report', { p_rapor: rapor });" },
  { kaynak: 'publish_development_report', ornek: "supabase.rpc('publish_development_report', { p_id: id });" },
  { kaynak: 'get_development_stats', ornek: "supabase.rpc('get_development_stats', { p_org: orgId });" },
  { kaynak: 'request_child_contact', ornek: "supabase.rpc('request_child_contact', { p_child: id });" },
  { kaynak: 'get_guardian_documents', ornek: "supabase.rpc('get_guardian_documents', { p_child: id });" },
  { kaynak: 'set_own_consent', ornek: "supabase.rpc('set_own_consent', { p_child: id });" },
  // Düşen işlevler: dekont onayı (Y4-4), okundu analitiği (Y4-5a), taslak paylaşımı ve öğretmen
  // aktarımı (Y4-7)
  { kaynak: 'resolve_payment_receipt', ornek: "supabase.rpc('resolve_payment_receipt', { p_id: id });" },
  { kaynak: 'analytics_communication', ornek: "supabase.rpc('analytics_communication', parametreler);" },
  { kaynak: 'analytics_announcements', ornek: "supabase.rpc('analytics_announcements', parametreler);" },
  { kaynak: 'share_distribution', ornek: "supabase.rpc('share_distribution', { p_id: id, p_paylas: true });" },
  { kaynak: 'get_shared_distributions', ornek: "supabase.rpc('get_shared_distributions', { p_org: orgId });" },
  { kaynak: 'import_teachers_to_staff', ornek: "supabase.rpc('import_teachers_to_staff', { p_org: orgId });" },
  // İzin anahtarı (Y4-10) ve bildirim sayaç anahtarları (Y4-9a, Y4-10)
  { kaynak: 'messages\\.center', ornek: "const yetkili = can('messages.center');" },
  { kaynak: 'okunmamis_mesaj', ornek: 'okunmamis_mesaj?: number;' },
  { kaynak: 'okunmamis_bulten', ornek: 'okunmamis_bulten?: number;' },
  { kaynak: 'bekleyen_onay', ornek: "{ anahtar: 'bekleyen_onay', tur: 'eylem' }," },
  // Arayüz izin katmanı: kanca, kapı, kapalı hesap ekranı, katalog izin süzgeci, izin aynası (Y5-5b)
  { kaynak: 'usePermission', ornek: 'const { can } = usePermission();' },
  { kaynak: 'use-permission', ornek: "vi.mock('../../src/hooks/use-permission', () => ({ fn: vi.fn() }));" },
  { kaynak: 'RequireYonetim', ornek: 'element: <RequireYonetim />,' },
  { kaynak: 'KapaliHesap', ornek: 'return <KapaliHesap />;' },
  { kaynak: 'kapaliHesap', ornek: 'title={ROTA_METIN.kapaliHesap.baslik}' },
  { kaynak: 'erisebilirMi', ornek: 'return erisebilirMi(r, can) && (!r.cokKampus || kampusSayisi > 1);' },
  { kaynak: 'ilkErisilebilirRota', ornek: 'return <Navigate to={ilkErisilebilirRota(can)} replace />;' },
  { kaynak: 'IzinKontrol', ornek: 'export function gorunurGruplar(can: IzinKontrol, kampusSayisi: number) {' },
  { kaynak: "\\bcan\\(\\s*['\"]", ornek: "if (!can('fees.manage')) return null;" },
  {
    kaynak: '<UnauthorizedState(?![^>]*tur="kilitli")',
    ornek: 'return <UnauthorizedState title={T.yetkisiz.baslik} description={T.yetkisiz.aciklama} />;',
  },
  { kaynak: 'roleCan', ornek: 'return rol ? roleCan(rol, permission) : false;' },
  // Davet tablosu, davet ve üyelik yönetimi işlevleri, MFA kalıntısı (Y5-1; `mfa_gerekli` istemci eşlemesi Y5-7)
  { kaynak: 'accept_invitation', ornek: "$$select public.accept_invitation('tok-f-gecerli')$$," },
  {
    kaynak: '_staff_invitation',
    ornek: "select has_function('public','cancel_staff_invitation', array['uuid'], 'cancel_staff_invitation fonksiyonu var');",
  },
  {
    kaynak: '_parent_invitation',
    ornek: "$$select public.resend_parent_invitation('11600000-0000-0000-0000-000000000001','11600000-0000-0000-0000-000000000602')$$,",
  },
  {
    kaynak: 'get_invitation_preview',
    ornek: "$$select * from public.get_invitation_preview('tok-yok')$$, 'anon: bilinmeyen token boş sonuç');",
  },
  { kaynak: '\\binvitations\\b', ornek: 'invitations: invitations.map((i) => ({ email: i.email })),' },
  { kaynak: 'invitationsStepSchema', ornek: 'const r = invitationsStepSchema.safeParse({ invitations: [] });' },
  {
    kaynak: 'invited_by',
    ornek: 'insert into invitations (organization_id, email, role, token, invited_by, expires_at) values',
  },
  {
    kaynak: 'set_member_status',
    ornek: "select has_function('public','set_member_status', array['uuid','text'], 'set_member_status fonksiyonu var');",
  },
  {
    kaynak: 'change_member_role',
    ornek: "select has_function('public','change_member_role', array['uuid','text'], 'change_member_role fonksiyonu var');",
  },
  { kaynak: 'mfa_dogrulanmis_faktor_var', ornek: 'public.mfa_dogrulanmis_faktor_var(), false,' },
  {
    kaynak: 'mfa_?gerekli',
    ornek: "if (hata.message === 'mfa_gerekli') return GUARDIANS_METIN.disaAktar.hatalar.mfaGerekli;",
  },
  { kaynak: 'member\\.invite\\b', ornek: "'member.invite': ['owner', 'admin']," },
  // Veli erişim yardımcıları ve veliye özgü işlevler (Y5-2)
  {
    kaynak: 'current_guardian_child_ids',
    ornek: 'not exists (select 1 from public.current_guardian_child_ids() x where x is null),',
  },
  {
    kaynak: 'guardian_sees_class_on',
    ornek: "select is(has_function_privilege('anon','public.guardian_sees_class_on(uuid,date)','execute'), false,",
  },
  {
    kaynak: 'create_kvkk_request',
    ornek: "$$select public.create_kvkk_request('73101010-1010-1010-1010-101010101011',null,'silme','Ikinci deneme')$$,",
  },
  {
    kaynak: 'get_child_route_info',
    ornek: "$$select public.get_child_route_info('39101010-1010-1010-1010-101010101011','39401000-0000-0000-0000-000000000002')$$,",
  },
  {
    kaynak: 'current_org_yonetim_ids',
    ornek: "(select count(*)::int from public.current_org_yonetim_ids('14400000-0000-0000-0000-000000000001'::uuid)),",
  },
  // Öğretmen ve muhasebe erişimi, hesap bağı politikaları (Y5-3, Y5-3b); muhasebe adlı rol kümesi (Y5-7)
  {
    kaynak: 'current_teacher_(class|child)_ids',
    ornek: 'not exists (select 1 from public.current_teacher_class_ids() x where x is null),',
  },
  {
    kaynak: 'accounting_children_list',
    ornek: "const { data, error } = await supabase.rpc('accounting_children_list', { p_org: orgId });",
  },
  { kaynak: '_kendi_select', ornek: 'create policy "staff_members_kendi_select" on staff_members' },
  { kaynak: 'adminlerVeMuhasebe', ornek: 'const izinliRoller: readonly string[] = ROL_KUMELERI.adminlerVeMuhasebe;' },
  // Kampüs–hesap eşlemesi (Y5-4)
  { kaynak: 'user_locations', ornek: ".from('user_locations')" },
  { kaynak: 'assign_default_location', ornek: 'for each row execute function public.assign_default_location();' },
  {
    kaynak: 'user_can_access_location',
    ornek: "$$select public.user_can_access_location('bbbbbb50-0000-0000-0000-000000000001'::uuid, '50101010-1010-1010-1010-101010101011'::uuid, '50201010-0000-0000-0000-000000000001'::uuid)$$,",
  },
  {
    kaynak: 'org_member_default_location',
    ornek: 'create trigger org_member_default_location after insert on public.organization_members',
  },
  { kaynak: '\\bmanager_id\\b', ornek: 'manager_id: string | null;' },
  {
    kaynak: 'kampus-personel-atama',
    ornek: "import { KampusPersonelAtama } from '../../../features/locations/components/kampus-personel-atama';",
  },
  {
    kaynak: 'KampusPersonelAtama',
    ornek: '<KampusPersonelAtama orgId={orgId} locations={locations} onDirtyChange={setPersonelKirli} />',
  },
  // Hesap adından okunan "hazırlayan" gösterimleri (Y5-6)
  { kaynak: 'yazd[ıi]ran', ornek: 'yazdiran?: string;' },
  { kaynak: 'resolvedByName', ornek: 'resolvedByName: string | null;' },
  { kaynak: 'kararVeren', ornek: "kararVeren: 'Karar Veren'," },
  { kaynak: 'fetchUretenAdlari', ornek: 'const adlar = await fetchUretenAdlari(rows.map((r) => r.created_by));' },
  { kaynak: 'uretenAd', ornek: 'uretenAd: r.created_by ? adlar.get(r.created_by) : undefined,' },
  { kaynak: 'resolveMudurAdi', ornek: 'resolveMudurAdi(userClient, alert.organization_id),' },
  {
    kaynak: 'fetchProfileNames',
    ornek: 'const nameByUserId = await fetchProfileNames(rows.map((row) => row.given_by));',
  },
  // Rol dışı rol sabitleri (Y5-2, Y5-3); rol listeleri izin listesindedir
  { kaynak: "['\"`]teacher['\"`]", ornek: "'attendance.take': ['owner', 'admin', 'teacher']," },
  {
    kaynak: "['\"`]parent['\"`]",
    ornek: "const allowedRoles: readonly string[] = scope === 'child-document' ? ROL_KUMELERI.personel : ['parent'];",
  },
  { kaynak: "['\"`]accounting['\"`]", ornek: "'fees.manage': ['owner', 'admin', 'accounting']," },
  // Sunucudaki hukuki sürüm kopyası (Y5-7)
  {
    kaynak: 'hukukiSurumGecerliMi',
    ornek: 'export function hukukiSurumGecerliMi(deger: unknown): deger is string {',
  },
  {
    kaynak: '_shared/hukuki-surum',
    ornek: "import { HUKUKI_SURUM_DESENI } from '../../../supabase/functions/_shared/hukuki-surum';",
  },
];

const SOZCUK_KUMESI = new RegExp(DESENLER.map((d) => d.kaynak).join('|'), 'i');

// ---- İzin listesi -----------------------------------------------------------------------------
interface Izin {
  yol: string;
  gerekce: string;
}

const IZIN_LISTESI: readonly Izin[] = [
  // Eski adres yönlendirmeleri ve testleri
  {
    yol: 'apps/web/src/routes/router.tsx',
    gerekce: 'yönlendirme tablosu: kalkan portal ve Hesaplar adresleri yaşayan sayfalara yönlenir (Y4-6, Y4-9a, Y4-9c)',
  },
  {
    yol: 'apps/web/tests/routes/eski-yol-yonlendirme.test.tsx',
    gerekce: 'yönlendirme testi: eski portal ve Hesaplar adreslerinin varışı ölçülür',
  },
  // Sökümün yokluğunu iddia eden olumsuz testler
  {
    yol: 'apps/web/tests/nav-items-ozet.test.ts',
    gerekce: 'olumsuz iddia: menü ağacında Öğretmen Odası adresi yok (Y4-6)',
  },
  {
    yol: 'apps/web/tests/ui/sidebar.test.tsx',
    gerekce: 'olumsuz iddia: kenar çubuğu okunmamış mesaj ve bülten işlevlerini çağırmaz (Y4-9a)',
  },
  {
    yol: 'supabase/tests/database/83_g30_dekont.sql',
    gerekce: 'yokluk iddiası: dekont onay işlevi düştü (Y4-4)',
  },
  {
    yol: 'supabase/tests/database/86_g34_roller.sql',
    gerekce: 'olumsuz iddia: kaldırılan mesaj izin anahtarı reddedilir (Y4-10)',
  },
  {
    yol: 'supabase/tests/database/128_g87_analytics_b.sql',
    gerekce: 'yokluk iddiaları: iletişim ve duyuru analitiği işlevleri düştü (Y4-5a)',
  },
  {
    yol: 'supabase/tests/database/146_y4_sinif_ogretmen_personel.sql',
    gerekce: 'yokluk iddiaları: taslak paylaşım ve öğretmen aktarma işlevleri düştü, hiçbir gövde onları anmaz (Y4-7)',
  },
  // Tarihçe sabiti
  {
    yol: 'apps/web/tests/features/data-export-paketler.test.ts',
    gerekce: 'tarihçe sabiti: eski bir migration\'ın döngüyle kolon eklediği tabloların listesi (G20)',
  },
  // Başka bekçinin fikstürü
  {
    yol: 'apps/web/tests/platform-kimlik-kalinti-bekcisi.test.ts',
    gerekce: 'desen örneği: platform kimlik bekçisinin asistan izni deseninin örnek satırı silinen rol sorgu işlevini anar (Y5-5b)',
  },
  // Rol listesi: veritabanındaki rol CHECK kısıtının (beş değer, daraltılmaz) aynası ve testleri (Y5-7)
  {
    yol: 'packages/shared/src/roles.ts',
    gerekce: 'rol listesi: ROLES beş rolü taşır, organization_members rol CHECK kısıtının istemci aynasıdır (kısıt daraltılmaz)',
  },
  {
    yol: 'supabase/functions/_shared/rol-mantik.ts',
    gerekce: 'rol listesi: ROLLER beş rolü taşır, rol CHECK kısıtının sunucu programı aynasıdır (kısıt daraltılmaz)',
  },
  {
    yol: 'apps/web/tests/shared-alias.test.ts',
    gerekce: 'rol listesi testi: ROLES dizisinin beş rolü sırasıyla taşıdığını ölçer (CHECK aynası)',
  },
  {
    yol: 'apps/web/tests/functions/rol-mantik.test.ts',
    gerekce: 'rol listesi testi: ROLLER dizisinin beş rolü sırasıyla taşıdığını ölçer (CHECK aynası)',
  },
  // Sökümün yokluğunu iddia eden olumsuz testler, vitest (Y5-1)
  {
    yol: 'apps/web/tests/features/guardians-api.test.ts',
    gerekce: 'olumsuz iddia: veli listesi sorgusunun select dizesi davet tablosunu içermez (Y5-1)',
  },
  {
    yol: 'apps/web/tests/features/summaries-api.test.ts',
    gerekce: 'olumsuz iddia: özet sorgusu davet tablosunu sorgulamaz, sonuçta davet alanı yoktur (Y5-1)',
  },
  {
    yol: 'apps/web/tests/routes/children-detail.test.tsx',
    gerekce: 'olumsuz iddia: çocuk dosyası davet tablosuna sorgu atmaz (Y5-1)',
  },
  // Yokluk ve ret iddiaları, pgTAP (Y5-1 … Y5-4)
  {
    yol: 'supabase/tests/database/07_onboarding.sql',
    gerekce: 'ret iddiası: kurulum işlevi girdideki davet anahtarını yok sayar, dönüş yalnız okul kimliği ve kısa adıdır (Y5-1)',
  },
  {
    yol: 'supabase/tests/database/43_role_can.sql',
    gerekce: 'ret iddiaları: role_can öğretmen, veli ve muhasebe rolüne hiçbir anahtarı açmaz; kaldırılan davet anahtarı fail-closed (Y5-3)',
  },
  {
    yol: 'supabase/tests/database/45_locations.sql',
    gerekce: 'yokluk iddiaları: kampüs–hesap eşleme tablosu, otomatik atama tetikleyicisi ve işlevi yok (Y5-4)',
  },
  {
    yol: 'supabase/tests/database/46_lokasyon_izolasyon.sql',
    gerekce: 'yokluk iddiası: kampüs–hesap eşleme tablosu ve DELETE politikası yok (Y5-4)',
  },
  {
    yol: 'supabase/tests/database/48_lokasyon_okuma.sql',
    gerekce: 'iddia açıklaması: muhasebe çocuk listesi işlevinin yerini çocuk tablosu okumasının aldığını anlatır (Y5-3)',
  },
  {
    yol: 'supabase/tests/database/50_nakil_rpc.sql',
    gerekce: 'yokluk iddiası: kampüs erişim yoklama işlevi yok (Y5-4)',
  },
  {
    yol: 'supabase/tests/database/61_bulletins_rpc.sql',
    gerekce: 'ret iddiaları: role_can öğretmen, veli ve muhasebe rolüne bülten ve rapor yazma anahtarlarını açmaz (Y5-3)',
  },
  {
    yol: 'supabase/tests/database/62_uyari_sema.sql',
    gerekce: 'ret iddiaları: role_can öğretmen, veli ve muhasebe rolüne devamsızlık uyarısı anahtarını açmaz (Y5-3)',
  },
  {
    yol: 'supabase/tests/database/68_g26_erisim_grant.sql',
    gerekce: 'yokluk iddiası: kampüs–hesap eşleme tablosu yok (Y5-4)',
  },
  {
    yol: 'supabase/tests/database/95_g40_grant_paritesi.sql',
    gerekce: 'iddia açıklamaları: grant sayımlarının düşen tabloyu, davet ön izleme ve MFA yardımcı işlevini anan tarihçesi (Y5-1, Y5-4)',
  },
  {
    yol: 'supabase/tests/database/123_g79_yardimci_null.sql',
    gerekce: 'yokluk iddiaları: öğretmen sınıf ve çocuk yardımcı işlevleri düştü (Y5-3)',
  },
  {
    yol: 'supabase/tests/database/147_y5_yonetici_duman.sql',
    gerekce: 'Y5 duman dosyası: düşen işlev, tablo, kolon, politika ve tetikleyicilerin yokluk iddiaları ile rol dışı üyeliklerin reddedildiği fikstürler (Y5-1 … Y5-4)',
  },
];

const IZINLI_YOLLAR: ReadonlySet<string> = new Set(IZIN_LISTESI.map((i) => i.yol));
const KENDI_YOLU = 'apps/web/tests/rol-kalinti-bekcisi.test.ts';
const KENDI_HARIC: ReadonlySet<string> = new Set([KENDI_YOLU]);

// ---- Ortak yardımcıya bağlama -----------------------------------------------------------------
const eslesenSatirlar = (yol: string, icerik: string): Ihlal[] => ortakEslesenSatirlar(yol, icerik, SOZCUK_KUMESI);
const ihlalBul = (k: Record<string, string>, izinli: ReadonlySet<string>, haric: ReadonlySet<string>): Ihlal[] =>
  ortakIhlalBul(k, SOZCUK_KUMESI, izinli, haric);

/** Tüm kapsamlar, anahtarları depo-göreli yola çevrilmiş tek harita. */
const TUM_ICERIK: Record<string, string> = {};
for (const kapsam of KAPSAMLAR) {
  for (const [anahtar, icerik] of Object.entries(kapsam.kaynaklar)) {
    TUM_ICERIK[yolNormalle(anahtar)] = icerik;
  }
}

describe('rol kalıntı bekçisi (Y4-11a; Y5 sökümleri Y5-7)', () => {
  it('kapsam özdenetimi: her glob gerçekten dosya buluyor', () => {
    // Boş glob sonucu "temiz" değil "kör" demektir (yol kayması bu iddiayla yakalanır).
    for (const kapsam of KAPSAMLAR) {
      const sayi = Object.keys(kapsam.kaynaklar).length;
      expect(sayi, `${kapsam.ad}: ${sayi} dosya, taban ${kapsam.taban}`).toBeGreaterThanOrEqual(kapsam.taban);
    }
  });

  it('öz-test: her desen kendi örneğini yakalar', () => {
    expect(DESENLER).toHaveLength(105);
    for (const { kaynak, ornek } of DESENLER) {
      expect(new RegExp(kaynak, 'i').test(ornek), `${kaynak} ← ${ornek}`).toBe(true);
      expect(eslesenSatirlar('apps/web/src/ornek.tsx', `${ornek}\n`), ornek).toHaveLength(1);
    }
  });

  it('öz-test: kod satırındaki ad yakalanır; // /* */ -- # yorumlarındaki yakalanmaz', () => {
    const sahte: Record<string, string> = {
      '/src/kod.ts': "export const a = '/portal/parent';\nexport const b = 1;\n",
      '/src/satir-yorumu.ts': '// RequireStaff\nexport const b = 1; // canInvite\n',
      '/src/blok-yorumu.tsx':
        '/* teacher-portal\n   manage-staff */\nexport const b = 1;\nexport const x = <p>{/* send_message */}</p>;\nexport const y = <RoleBadge />;\n',
      '/src/blok-sonrasi.ts': "/* gecmis */ export const c = 'isAccounting';\n",
      '../../../supabase/tests/database/a.sql':
        "-- message_threads\nselect 1; /* bulletin_reads */\nselect 'development_reports';\n",
      '../../../supabase/tests/database/b.sql': "select '--set_own_consent';\n/* a /* iç */ send_message */\nselect 2;\n",
      '../../../.github/workflows/a.yml': '# manage-staff\nrun: echo ok # accept-invite\nrun: deploy manage-staff\n',
      // Y8-7 (2026-12-21): `supabase/config.toml` örneği ve beklenen ihlali kalktı (dosya ve kapsamı silindi).
    };
    const bulunan = ihlalBul(sahte, new Set(), new Set()).map((x) => ({ dosya: x.dosya, satir: x.satir }));
    expect(bulunan).toEqual([
      { dosya: '.github/workflows/a.yml', satir: 3 },
      { dosya: 'apps/web/src/blok-sonrasi.ts', satir: 1 },
      { dosya: 'apps/web/src/blok-yorumu.tsx', satir: 5 },
      { dosya: 'apps/web/src/kod.ts', satir: 1 },
      { dosya: 'supabase/tests/database/a.sql', satir: 3 },
      { dosya: 'supabase/tests/database/b.sql', satir: 1 },
    ]);
  });

  it('öz-test: yaşayan adlar yakalanmaz', () => {
    // Desenlerin bugün yaşayan koddaki komşuları: biri yakalanırsa desen daraltılır (liste kısaltılmaz).
    // Y5-4 (2026-12-07): üyelik sorgusu modülü silindi, listesi 28 → 27. Y5-5b (2026-12-08): kapı, `can()`
    // çağrısı ve kanca söküldü, desen oldu; listesi 27 → 24. Y5-7 (2026-12-08): Y5'te silinen dört komşu
    // (`role === 'teacher'`, `role === 'accounting'`, `from('invitations')`, `accounting_children_list`)
    // çıktı, Y5 desenlerinin on iki yaşayan komşusu eklendi; listesi 24 → 32.
    const yasayanAdlar = [
      'features/bulletins/messages.ts',
      "import { NAV_METIN } from '../../src/components/layout/messages';",
      'staff-members',
      'guardian_meeting_notes',
      "'/meeting-notes'",
      'get_pending_counts',
      'submit_payment_receipt',
      'set_consent',
      'apply_distribution',
      'analytics_cards',
      'bekleyen_atanmis',
      "'message.sent'",
      "'receipt.resolved'",
      'anaokulu.giris-rol-kontrol',
      "'/daily-flow'",
      "'/gallery'",
      './portal/ogretmen-odasi-yonlendirmesi',
      '<UnauthorizedState tur="kilitli" />',
      'YONETICI_KATEGORILER',
      'manage-child-documents',
      'current_location_ids',
      'g41_actor_location_ids',
      'current_org_ids',
      "'owner'",
      "'admin'",
      'given_by_name',
      'received_by_name',
      'principal_name',
      "'platform.invitations_viewed'",
      "'member.invited'",
      'ROL_KUMELERI.aidatYonetimi',
      'class_teachers',
    ];
    expect(yasayanAdlar).toHaveLength(32);
    for (const ad of yasayanAdlar) {
      expect(eslesenSatirlar('apps/web/src/yasayan.ts', `${ad}\n`), ad).toEqual([]);
      expect(eslesenSatirlar('supabase/tests/database/yasayan.sql', `${ad}\n`), ad).toEqual([]);
    }
  });

  it('öz-test: Türkçe büyük İ ve ASCII büyük I yazımı yakalanır', () => {
    const sahte: Record<string, string> = {
      '/src/buyuk-i.ts': "export const a = 'BULLETİN_READS';\nexport const b = 'ACCEPT-İNVİTE';\n// BULLETİN_READS ACCEPT-İNVİTE\n",
      '/src/ascii-i.ts': "export const c = 'BULLETIN_READS';\nexport const d = 'ACCEPT-INVITE';\n// BULLETIN_READS ACCEPT-INVITE\n",
    };
    const bulunan = ihlalBul(sahte, new Set(), new Set()).map((x) => ({ dosya: x.dosya, satir: x.satir }));
    expect(bulunan).toEqual([
      { dosya: 'apps/web/src/ascii-i.ts', satir: 1 },
      { dosya: 'apps/web/src/ascii-i.ts', satir: 2 },
      { dosya: 'apps/web/src/buyuk-i.ts', satir: 1 },
      { dosya: 'apps/web/src/buyuk-i.ts', satir: 2 },
    ]);
  });

  it('öz-test: izin dosya YOLUNA bağlıdır; izinli dosyanın adını anan başka dosya yakalanır', () => {
    const izinliYol = 'apps/web/src/routes/router.tsx';
    const sahte: Record<string, string> = {
      '/src/routes/router.tsx': "export const m = '/portal/parent';\n",
      '/src/baska.ts': `export const dosya = '${izinliYol}';\nexport const a = 'canInvite';\n`,
      '/src/ucuncu.ts': `// ${izinliYol} izinlidir\nexport const a = 'isAccounting';\n`,
    };
    const izinli = new Set([izinliYol]);
    const bulunan = ihlalBul(sahte, izinli, new Set()).map((x) => x.dosya);
    expect(bulunan).toEqual(['apps/web/src/baska.ts', 'apps/web/src/ucuncu.ts']);
    // İzin kaldırılınca izinli dosyanın kendisi de yakalanır; hariç tutulan dosya hiç yakalanmaz.
    expect(ihlalBul(sahte, new Set(), new Set()).map((x) => x.dosya)).toContain(izinliYol);
    expect(ihlalBul(sahte, new Set(), new Set([izinliYol])).map((x) => x.dosya)).not.toContain(izinliYol);
  });

  it('öz-test: bekçi kendi dosyasını açıkça dışlar, aynı içerik başka adla yakalanır', () => {
    // Vite, glob sonucundan çağıran modülü zaten çıkarır; açık dışlama o davranışa yaslanmadan aynı
    // sonucu garanti eder (bu dosyanın kendi desen listesi kalıntı sayılmaz).
    const icerik = "export const a = 'RoleBadge';\n";
    const kendi = { '/tests/rol-kalinti-bekcisi.test.ts': icerik };
    expect(ihlalBul(kendi, new Set(), KENDI_HARIC)).toEqual([]);
    expect(ihlalBul(kendi, new Set(), new Set())).toHaveLength(1);
    expect(ihlalBul({ '/tests/baska-bekci.test.ts': icerik }, new Set(), KENDI_HARIC)).toHaveLength(1);
  });

  it('izin listesi: tam 29 girdi, benzersiz yol, gerekçeli', () => {
    // Y5-5b (2026-12-08): platform kimlik bekçisinin fikstürü eklendi, 11 → 12. Y5-7 (2026-12-08): Y5
    // desenleri için rol listeleri, olumsuz vitest iddiaları ve pgTAP yokluk / ret iddiaları eklendi, 12 → 32.
    // Y7-7 (2026-12-15): tarayıcı e2e ağacı silindi, iki yönlendirme spec'inin girdisi kalktı, 32 → 30; kurulum
    // sayfasının istek testi (`onboarding-api`) silindi, girdisi kalktı, 30 → 29.
    expect(IZIN_LISTESI).toHaveLength(29);
    expect(IZINLI_YOLLAR.size).toBe(29);
    for (const izin of IZIN_LISTESI) expect(izin.gerekce.trim().length, izin.yol).toBeGreaterThan(10);
  });

  it.each(IZIN_LISTESI.map((i) => i.yol))(
    'izin girdisi %s: dosya var ve en az 1 yorum-dışı eşleşme taşıyor (bayat izin kırmızıdır)',
    (yol) => {
      const icerik = TUM_ICERIK[yol];
      expect(icerik, `${yol}: dosya kapsamda bulunamadı`).toBeDefined();
      expect(eslesenSatirlar(yol, icerik).length, `${yol}: izinli ama eşleşme yok`).toBeGreaterThanOrEqual(1);
    },
  );

  it('kalıntı: izin dışı yorum-dışı eşleşme yok', () => {
    const ihlaller = ihlalBul(TUM_ICERIK, IZINLI_YOLLAR, KENDI_HARIC);
    expect(ihlaller.length, ihlalMesaji('Rol kalıntısı', ihlaller)).toBe(0);
  });
});
