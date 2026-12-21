import { supabase } from '../../lib/supabase';
import type { ChildStatus } from '@shared/children';
import type { StaffMemberRow } from '../staff-members/api';
import type { GuzergahInput } from '@shared/transport';

// features/transport/api.ts — Dalga 4 (operasyon) Görev 7: /transport (Servis
// & Taşıma, ServiceSection klonu 4ff0a4c). G6'nın `service_routes` tablosu
// (yalnız SELECT RLS, owner/admin+teacher org-geneli / veli DAR) + G6'nın
// `save_service_route`/`delete_service_route`/`assign_child_route` SECURITY
// DEFINER RPC'leri (servis_sema.sql) TÜKETİLİR — bu dosya YENİ bir yazma yolu
// AÇMAZ. Şoför Select'i G3'ün `features/staff-members/api.ts:fetchStaffMembers`
// ından (route seviyesinde) tüketilir — BURADA TEKRAR TANIMLANMAZ (orkestratör
// devir notu AYNEN).
//
// İKİ SORGU ANAHTARI (brief'in "transportKeys{list(orgId)}" tekil listesinin
// GENİŞLETİLMİŞİ — kaynak sayımı spec'i yener, fark burada raporlanır): rota
// listesi (transportKeys.list) VE org çocuk havuzu (transportKeys.children)
// AYRI anahtarlar taşır — personel/izin ikilisinin (staffKeys.list+leaveKeys.list,
// routes/leave/index.tsx) AYNI "iki sorgu, tek ekran" kalıbı. Çocuk havuzu
// "atanmış öğrenci İSİM listesi" HEM "atanacak öğrenci arama" (min-2-karakter)
// için TEK kaynaktan türetilir — kaynağın (ServiceSection.tsx) tek bir
// `students` prop'undan HER İKİ işi de yapmasıyla AYNI fikir; PostgREST iç-içe
// embed (`children(id,...)` route başına) YERİNE staff-members/api.ts:
// filterStaffRows kalıbındaki "bir kez çek, istemcide süz" yaklaşımı seçildi
// (arama + liste AYNI dizi üzerinde saf fonksiyonlarla, test edilmesi kolay).
//
// GÜNCELLEME (v1.1 sertleştirme paketi Görev 1 — D4-G7 asimetri kapanışı):
// "rotaya atanmış öğrenci SAYISI" ARTIK bu havuzdan (dolayısıyla teacher'ı
// kendi sınıfına daraltan `children_select` RLS'inden) TÜREMEZ — üçüncü bir
// anahtar (`transportKeys.counts`) + `fetchRouteChildCounts` (org-tüm
// SECURITY DEFINER RPC) sayımı taşır, bkz. aşağıdaki fonksiyon yorumu. Çocuk
// havuzu YALNIZ isim listesi + arama için kalır.
// list/children: kampus opsiyonel SON parça — G20 Faz 5A koşullu atlama
// kalıbı (guzergah-listesi.tsx/guzergah-formu.tsx invalidateQueries çağrıları
// bare orgId ile çağırıyor, bkz. dosya başı yorumu).
export const transportKeys = {
  list: (orgId: string, kampus?: string) =>
    kampus === undefined
      ? (['org', orgId, 'transport', 'list'] as const)
      : (['org', orgId, 'transport', 'list', kampus] as const),
  children: (orgId: string, kampus?: string) =>
    kampus === undefined
      ? (['org', orgId, 'transport', 'children'] as const)
      : (['org', orgId, 'transport', 'children', kampus] as const),
  // v1.1 Görev 1 — rota-başına öğrenci SAYIMI (isim listesi DEĞİL, bkz. yukarı).
  // G21 Devir kapanışı A — `list`/`children` İLE AYNI koşullu-son-parça kalıbı
  // (yukarıdaki transportKeys.list / children): kampüs verilmezse anahtara HİÇ girmez (bare invalidate
  // önek eşleşmesi bozulmasın diye).
  counts: (orgId: string, kampus?: string) =>
    kampus === undefined
      ? (['org', orgId, 'transport', 'counts'] as const)
      : (['org', orgId, 'transport', 'counts', kampus] as const),
  // Görev 8 (Dalga 4 operasyon) — veli "Servis Bilgisi" kartı. childId
  // anahtarda — ilac-karti.tsx/mazeret-karti.tsx'teki AYNI "seçili çocuk
  // değişince yeniden yüklenir" kalıbı.
  veliRota: (orgId: string, childId: string) => ['org', orgId, 'transport', 'veli-rota', childId] as const,
};

export interface ServiceRouteRow {
  id: string;
  name: string;
  plate: string | null;
  // G21 Faz 5-B eki — `drivers` köprüsü (service_routes.driver_id,
  // 20260813130000_g21_sofor_rota_entegrasyon.sql). G34 Görev D3 (F16)
  // sökümünden SONRA bu TEK köprü (eski `driverStaffId` alanı ve
  // service_routes.driver_staff_id kolonu SİLİNDİ — 20260827160000_g34_
  // sofor_eski_kopru_sokum.sql). OPSİYONEL (`?`) — tests/routes/
  // transport.test.tsx (KAPSAM DIŞI, DOKUNULMAZ) fixture'ı bu alanı hiç SET
  // ETMEZ; alan zorunlu olsaydı o dosyanın `routeRow()` fabrikası tip hatası
  // verirdi. toServiceRouteRow HER ZAMAN gerçek bir değer (uuid|null) döner
  // — `?` yalnız ELLE kurulan test fixture'larının geriye dönük UYUMLU
  // kalması içindir, gerçek okuma yolunda `undefined` HİÇ üretilmez.
  driverId?: string | null;
  // G6 TASARIM KARARI 1 — `service_routes` tablosunda `driver_name` kolonu
  // YOK, şoförün GÜNCEL adı JOIN'le okunur. G21 Faz 5-B eki: `drivers`
  // köprüsünden (`drivers(name)`) — G34 Görev D3 sökümünden SONRA TEK kaynak
  // (eski `staff_members` yedek dalı KALDIRILDI, get_child_route_info'nun
  // 20260827160000_g34_sofor_eski_kopru_sokum.sql'deki AYNI sadeleşmesi,
  // istemci tarafında BİREBİR ayna). Şoför kaydı silinmişse/atanmamışsa null
  // — ekran "Şoför atanmadı" gösterir, ham null SIZDIRILMAZ.
  driverName: string | null;
  phone: string | null;
  capacity: number | null;
  active: boolean;
}

interface ServiceRouteQueryRow {
  id: string;
  name: string;
  plate: string | null;
  driver_id: string | null;
  phone: string | null;
  capacity: number | null;
  active: boolean;
  drivers: { name: string } | null;
}

const SERVICE_ROUTE_SELECT = 'id,name,plate,driver_id,phone,capacity,active,drivers(name)';

function toServiceRouteRow(row: ServiceRouteQueryRow): ServiceRouteRow {
  return {
    id: row.id,
    name: row.name,
    plate: row.plate,
    driverId: row.driver_id,
    driverName: row.drivers?.name ?? null,
    phone: row.phone,
    capacity: row.capacity,
    active: row.active,
  };
}

// RLS zaten owner/admin+teacher'ı org-geneli görünürlüğe daraltıyor (G6 §2
// TASARIM KARARI 3 — veli policy'si DAR, G8'in KENDİ sorgusu kullanır, BU
// FONKSİYON DEĞİL). Ad-soyada göre sıralanır (staff-members/classes emsali).
export async function fetchServiceRoutes(orgId: string, locationId?: string): Promise<ServiceRouteRow[]> {
  let query = supabase
    .from('service_routes')
    .select(SERVICE_ROUTE_SELECT)
    .eq('organization_id', orgId);
  if (locationId) {
    query = query.eq('location_id', locationId);
  }
  const { data, error } = await query.order('name', { ascending: true });
  if (error) throw new Error(error.message);
  return (data as unknown as ServiceRouteQueryRow[]).map(toServiceRouteRow);
}

export interface TransportChildRow {
  id: string;
  firstName: string;
  lastName: string;
  status: ChildStatus;
  routeId: string | null;
}

interface TransportChildQueryRow {
  id: string;
  first_name: string;
  last_name: string;
  status: ChildStatus;
  service_route_id: string | null;
}

const TRANSPORT_CHILD_SELECT = 'id,first_name,last_name,status,service_route_id';

function toTransportChildRow(row: TransportChildQueryRow): TransportChildRow {
  return {
    id: row.id,
    firstName: row.first_name,
    lastName: row.last_name,
    status: row.status,
    routeId: row.service_route_id,
  };
}

// children_select RLS zaten owner/admin'i org-tümüne, teacher'ı kendi sınıfına
// daraltıyor (domain_core.sql) — sorgu bunun ÜZERİNE bir daraltma EKLEMEZ
// (children/api.ts "RLS ikinci kapı, sorgu birinci kapı" ilkesi). Silinmiş
// çocuklar hariç (`deleted_at is null`, assign_child_route'un KENDİ guard'ıyla
// AYNI varsayım).
export async function fetchTransportChildren(orgId: string, locationId?: string): Promise<TransportChildRow[]> {
  let query = supabase
    .from('children')
    .select(TRANSPORT_CHILD_SELECT)
    .eq('organization_id', orgId)
    .is('deleted_at', null);
  if (locationId) {
    query = query.eq('location_id', locationId);
  }
  const { data, error } = await query.order('first_name', { ascending: true });
  if (error) throw new Error(error.message);
  return (data as TransportChildQueryRow[]).map(toTransportChildRow);
}

// v1.1 G1 — rota öğrenci sayımları: rotayaAtanmisCocuklar(children,...).length
// İSTEMCİ hesabı teacher'da EKSİK kümeydi (children_select kendi-sınıf RLS'i);
// sayım artık org-tüm DEFINER RPC'sinden gelir (PII yok, yalnız sayı).
//
// G21 Devir kapanışı A — `locationId` opsiyonel 2. parametre. `p_location`
// RPC'de `p_location uuid default null` bir SKALER parametredir (get_drivers'ın
// `p_location`si İLE AYNI gerekçe, features/drivers/api.ts `fetchDrivers` yorumu — jsonb `->'x'`+
// `jsonb_typeof` ile OKUNAN bir p_data ALANI DEĞİL, RPC gövdesi `p_location
// is not null` ile DOĞRUDAN karşılaştırır) — bu yüzden `locationId ?? null`
// GÜVENLİDİR, transport/api.ts'in KENDİ CAPACITY LANDMINE'ı (aşağıda,
// saveServiceRoute) burada GEÇERLİ DEĞİL.
export async function fetchRouteChildCounts(orgId: string, locationId?: string): Promise<Map<string, number>> {
  const { data, error } = await supabase.rpc('get_org_route_child_counts', {
    p_org: orgId,
    p_location: locationId ?? null,
  });
  if (error) throw new Error(error.message);
  return new Map(
    (data as { route_id: string; cocuk_sayisi: number }[]).map((row) => [row.route_id, row.cocuk_sayisi]),
  );
}

// save_service_route RPC — p_route null→create, doluysa→update (org-
// korelasyonlu, FULL-REPLACE: p_data'nın guzergahSchema anahtarlarıyla BİREBİR
// olması ZORUNLU, G6 migration TASARIM KARARI). Dönüş: rotanın id'si.
//
// CAPACITY LANDMINE (orkestratör devir notu — "capacity kuirku" burada İKİNCİ
// katmanı): `capacity` alanı RPC'de `p_data->'capacity'` TEK OK ile okunuyor
// (metin değil jsonb) — jsonb'de JSON `null` SQL `NULL` DEĞİLDİR (`'{"a":null}'
// ::jsonb->'a' IS NULL` → false). `input.capacity ?? null` yazılırsa "opsiyonel
// alan gönderilmedi" yerine "gönderildi ama tipi 'null'" okunur ve RPC
// `gecersiz_girdi` fırlatır. Bu yüzden capacity ASLA `?? null` İLE
// DÖNÜŞTÜRÜLMEZ — `undefined` olduğu gibi bırakılır, `JSON.stringify`
// (supabase-js'in rpc() gövdesi) undefined değerli anahtarları OMIT eder,
// `p_data->'capacity'` o zaman GERÇEK SQL NULL döner (anahtar hiç yok). name/
// plate/phone RPC'de ÇİFT OK (`->>'...'`) ile okunuyor — o operatör JSON
// null'ı SQL NULL'a çevirir, o alanlarda bu tuzak YOK.
//
// `driverId` (G21 Faz 5-B eki, YENİ 4. parametre, OPSİYONEL) — save_
// service_route'un KENDİ `v_has_driver_key` koşullu-anahtar kapısını
// (20260813130000_g21_sofor_rota_entegrasyon.sql:260, 406, 414) istemci
// tarafında AYNALAR: `driverId === undefined` İKEN (parametre HİÇ
// verilmediyse) `driverId` anahtarı p_data'dan TAMAMEN OMIT edilir — RPC
// mevcut `service_routes.driver_id`'yi KORUR. Bu, guzergah-listesi.tsx'in
// (KAPSAM DIŞI, DOKUNULMADI) toggle-active çağrısı gibi driverId'den
// HABERSİZ ÇAĞIRANLARIN geriye dönük UYUMLU kalması İÇİN gereklidir — o
// dosya `saveServiceRoute(orgId, route.id, toGuzergahInput(route, {...}))`
// çağırır (4. parametre HİÇ VERİLMEZ), bu TypeScript'te GEÇERLİDİR
// (opsiyonel parametre) ve RPC'de driver_id'yi DOKUNULMADAN bırakır.
// guzergah-formu.tsx (YENİ şoför Select'i) HER ZAMAN bu parametreyi geçirir
// (gerçek uuid veya null — "şoför yok" seçimi AÇIK bir temizlemedir).
//
// `locationId` (G21 Devir kapanışı B ADIM 1) — `save_service_route` DEĞİŞMEDİ,
// lokasyon damgası bloğu zaten vardı
// (20260813130000_g21_sofor_rota_entegrasyon.sql:255,354-368) ve `p_data->>'locationId'`yi ÇİFT OK ile okur
// (phone İLE AYNI — CAPACITY LANDMINE'ın jsonb tek-ok tuzağı BURADA YOK).
// `input.locationId || null` bu yüzden güvenli: metin alanı boş
// '' iken SQL NULL'a düşer, bu da create dalında `set_location_default`
// tetiğine, update dalında `coalesce(v_location_id, location_id)` ile mevcut
// değeri KORUMAYA düşer — sentinel/"Otomatik" YOK (5-A MİNÖR-1 dersi).
export async function saveServiceRoute(
  orgId: string,
  routeId: string | null,
  input: GuzergahInput,
  driverId?: string | null,
): Promise<string> {
  const { data, error } = await supabase.rpc('save_service_route', {
    p_org: orgId,
    p_route: routeId,
    p_data: {
      name: input.name,
      plate: input.plate || null,
      locationId: input.locationId || null,
      phone: input.phone || null,
      // BİLEREK `?? null` YOK — bkz. yukarıdaki CAPACITY LANDMINE yorumu.
      capacity: input.capacity,
      active: input.active,
      ...(driverId === undefined ? {} : { driverId }),
    },
  });
  if (error) throw new Error(error.message);
  return data as string;
}

// delete_service_route RPC — owner/admin; atomik: öğrenci bağları AYNI
// transaction'da NULL'lanır (G6 migration, İlkadım'ın çağırana bıraktığı
// sorumluluğun atomik iyileştirmesi).
export async function deleteServiceRoute(orgId: string, routeId: string): Promise<void> {
  const { error } = await supabase.rpc('delete_service_route', { p_org: orgId, p_route: routeId });
  if (error) throw new Error(error.message);
}

// assign_child_route RPC — owner/admin; routeId null = çıkar. Kapasite
// kontrolü BİLEREK YOK (İlkadım birebir, G6 migration) — UI amber banner
// gösterir (kapasiteDoluMu), engel değildir.
export async function assignChildRoute(orgId: string, childId: string, routeId: string | null): Promise<void> {
  const { error } = await supabase.rpc('assign_child_route', { p_org: orgId, p_child: childId, p_route: routeId });
  if (error) throw new Error(error.message);
}

// ── Türetilmiş SAF yardımcılar (ServiceSection.tsx İLE AYNI iş) ──

// Şoför Select'i — YALNIZ aktif 'servis' rolü (ServiceSection.tsx driverStaff
// useMemo'su AYNEN); RPC AYRICA rolü/aktifliği doğrular (G6 TASARIM KARARI).
export function servisSoforleri(rows: StaffMemberRow[]): StaffMemberRow[] {
  return rows.filter((row) => row.role === 'servis' && row.active);
}

export function rotayaAtanmisCocuklar(children: TransportChildRow[], routeId: string): TransportChildRow[] {
  return children.filter((child) => child.routeId === routeId);
}

// INACTIVE_STUDENT_STATUSES (kaynak) — 'Ayrıldı'/'Mezun' karşılığı 'left'/
// 'graduated' (@shared/children CHILD_STATUSES). Arama YALNIZ tamamen
// atanmamış (routeId===null) + aktif-statülü çocukları döndürür (kaynağın
// `!s.serviceRouteId` filtresinin GERÇEK davranışı — kaynakta bu filtreden
// SONRA erişilemez bir `currentRoute` gösterim dalı vardı, ölü kod, BURAYA
// TAŞINMADI: kaynak sayımı spec'i yener, fark raporda belgeli).
const INACTIVE_CHILD_STATUSES = new Set<ChildStatus>(['left', 'graduated']);

export function atanmamisCocukAra(children: TransportChildRow[], search: string): TransportChildRow[] {
  const q = search.trim().toLocaleLowerCase('tr');
  if (q.length < 2) return [];
  return children.filter(
    (child) =>
      child.routeId === null &&
      !INACTIVE_CHILD_STATUSES.has(child.status) &&
      `${child.firstName} ${child.lastName}`.toLocaleLowerCase('tr').includes(q),
  );
}

// service.capacityFullWarning (kaynak) — dolu VEYA aşılmış olsa da atama
// ENGELLENMEZ, yalnız amber bir bilgi notu (RPC'de kapasite kontrolü YOK).
export function kapasiteDoluMu(route: ServiceRouteRow, assignedCount: number): boolean {
  return typeof route.capacity === 'number' && assignedCount >= route.capacity;
}

// Var olan bir rotayı FULL-REPLACE payload'ına dönüştürür — toggle-active
// (yalnız `active` değişir, diğer TÜM alanlar KORUNUR) İÇİN, staff-members/
// api.ts:toPersonelInput İLE AYNI kalıp (save_service_route PARÇALI güncelleme
// KABUL ETMEZ).
export function toGuzergahInput(route: ServiceRouteRow, overrides: Partial<GuzergahInput> = {}): GuzergahInput {
  return {
    name: route.name,
    plate: route.plate ?? '',
    phone: route.phone ?? '',
    capacity: route.capacity ?? undefined,
    active: route.active,
    ...overrides,
  };
}

export function bosGuzergahDegerleri(): GuzergahInput {
  return {
    name: '',
    plate: '',
    phone: '',
    capacity: undefined,
    active: true,
  };
}
