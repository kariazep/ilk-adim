import { useState } from 'react';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { Bus, ChevronDown, ChevronUp, Trash2, UserPlus, UserMinus, AlertTriangle, Search, Phone } from 'lucide-react';
import { Card, CardHeader, CardTitle, CardContent } from '../../../components/ui/card';
import { Badge } from '../../../components/ui/badge';
import { Button } from '../../../components/ui/button';
import { Input } from '../../../components/ui/input';
import { Label } from '../../../components/ui/label';
import { EmptyState } from '../../../components/ui/empty-state';
import { ConfirmDialog } from '../../../components/ui/confirm-dialog';
import { toast } from '../../../components/ui/toast';
import {
  transportKeys,
  saveServiceRoute,
  deleteServiceRoute,
  assignChildRoute,
  rotayaAtanmisCocuklar,
  atanmamisCocukAra,
  kapasiteDoluMu,
  toGuzergahInput,
  type ServiceRouteRow,
  type TransportChildRow,
} from '../api';
import { TRANSPORT_METIN, TRANSPORT_ROUTE_STATUS_TONE, mapTransportError } from '../messages';

// features/transport/components/guzergah-listesi.tsx — Dalga 4 (operasyon)
// Görev 7 Adım 1: "Güzergahlar" listesi (eski uygulama, silindi — ServiceSection.tsx :262-471 klonu:
// aktif/pasif rozet + toggle + sil (ConfirmDialog) + genişlet → atanmış
// öğrenci listesi + çıkar + kapasite-dolu amber banner + min-2-karakter
// öğrenci arama ile ata). `cocuklar` prop adı BİLİNÇLİ (React'in ayrılmış
// `children` JSX prop'uyla ÇAKIŞMASIN diye — `react/no-children-prop` lint
// kuralı tetiklenmesin, kod tabanının Türkçe alan adı kalıbıyla da UYUMLU).
//
// `counts` (v1.1 sertleştirme paketi Görev 1 — D4-G7 asimetri kapanışı):
// `fetchRouteChildCounts` (org-tüm SECURITY DEFINER RPC) sonucu — rota-başına
// SAYIM buradan gelir (`counts.get(route.id) ?? 0`), TÜM sayısal göstergeler
// (özet etiketi/kapasite kontrolü/dolu-banner) bu kaynağı kullanır. Atanmış-
// öğrenci İSİM listesi ise `cocuklar` + `rotayaAtanmisCocuklar`'dan gelir.
export interface GuzergahListesiProps {
  orgId: string;
  routes: ServiceRouteRow[];
  cocuklar: TransportChildRow[];
  counts: Map<string, number>;
}

export function GuzergahListesi({ orgId, routes, cocuklar, counts }: GuzergahListesiProps) {
  const queryClient = useQueryClient();
  const [expandedId, setExpandedId] = useState<string | null>(null);
  const [searchByRoute, setSearchByRoute] = useState<Record<string, string>>({});
  const [deleteTarget, setDeleteTarget] = useState<ServiceRouteRow | null>(null);

  function invalidateListe() {
    void queryClient.invalidateQueries({ queryKey: transportKeys.list(orgId) });
  }
  function invalidateCocuklar() {
    void queryClient.invalidateQueries({ queryKey: transportKeys.children(orgId) });
  }

  // gecersiz_durum = rota başka bir pencerede zaten pasifleştirilmiş (yarış,
  // assign_child_route'un PASİF rota guard'ı) — D3 final-fix kalıbı AYNEN:
  // metin "liste güncellendi" DİYORSA rota VE çocuk sorguları GERÇEKTEN
  // invalidate edilmeli (pozitif/negatif test çifti brief Adım 2).
  function handleError(error: unknown) {
    toast.error(mapTransportError(error));
    if (error instanceof Error && error.message.includes('gecersiz_durum')) {
      invalidateListe();
      invalidateCocuklar();
    }
  }

  const toggleActiveMutation = useMutation({
    mutationFn: (route: ServiceRouteRow) =>
      saveServiceRoute(orgId, route.id, toGuzergahInput(route, { active: !route.active })),
    onSuccess: (_data, route) => {
      toast.success(
        route.active ? TRANSPORT_METIN.liste.durumBasarili.pasif : TRANSPORT_METIN.liste.durumBasarili.aktif,
      );
      invalidateListe();
    },
    onError: handleError,
  });

  const deleteMutation = useMutation({
    mutationFn: (route: ServiceRouteRow) => deleteServiceRoute(orgId, route.id),
    onSuccess: () => {
      toast.success(TRANSPORT_METIN.liste.silOnay.basarili);
      setDeleteTarget(null);
      invalidateListe();
      invalidateCocuklar();
    },
    onError: handleError,
  });

  const assignMutation = useMutation({
    mutationFn: (input: { childId: string; routeId: string | null }) =>
      assignChildRoute(orgId, input.childId, input.routeId),
    onSuccess: (_data, variables) => {
      toast.success(
        variables.routeId ? TRANSPORT_METIN.liste.atama.ataBasarili : TRANSPORT_METIN.liste.atama.cikarBasarili,
      );
      invalidateCocuklar();
    },
    onError: handleError,
  });

  const { liste } = TRANSPORT_METIN;

  return (
    <Card data-testid="guzergah-listesi-karti">
      <CardHeader className="flex-row flex-wrap items-center justify-between gap-3">
        {/* G30 Faz 4c (§0.B) — kart başlığı v2 diline geçti. */}
        <CardTitle className="flex items-center gap-2 font-display font-bold">
          <Bus size={16} aria-hidden className="text-natural-sage" />
          {liste.baslik}
        </CardTitle>
        <span className="text-caption font-semibold text-natural-text-secondary">
          {liste.sayacEtiket(routes.length)}
        </span>
      </CardHeader>
      <CardContent className="flex flex-col gap-4">
        {routes.length === 0 ? (
          <EmptyState icon={<Bus size={28} aria-hidden />} title={liste.bos.baslik} />
        ) : (
          <ul className="flex flex-col gap-2">
            {routes.map((route) => {
              // İSİM listesi — SAYIM için KULLANILMAZ.
              const assigned = rotayaAtanmisCocuklar(cocuklar, route.id);
              // SAYIM — org-tüm DEFINER RPC'sinden (v1.1 Görev 1), fallback 0.
              const assignedCount = counts.get(route.id) ?? 0;
              const isExpanded = expandedId === route.id;
              const isFull = kapasiteDoluMu(route, assignedCount);
              const search = searchByRoute[route.id] ?? '';
              const searchResults = atanmamisCocukAra(cocuklar, search);
              const fullName = (child: TransportChildRow) => `${child.firstName} ${child.lastName}`;

              return (
                <li
                  key={route.id}
                  data-testid="guzergah-satiri"
                  data-route-id={route.id}
                  data-active={route.active}
                  className="overflow-hidden rounded-2xl border border-natural-border-subtle"
                >
                  <div className="flex flex-wrap items-center justify-between gap-3 p-3">
                    <div className="flex min-w-0 items-center gap-2.5">
                      <Button
                        type="button"
                        variant="ghost"
                        size="md"
                        className="size-8 shrink-0 p-0"
                        onClick={() => setExpandedId(isExpanded ? null : route.id)}
                        aria-expanded={isExpanded}
                        aria-label={isExpanded ? liste.genisletKapat(route.name) : liste.genisletAc(route.name)}
                      >
                        {isExpanded ? <ChevronUp size={15} aria-hidden /> : <ChevronDown size={15} aria-hidden />}
                      </Button>
                      <div className="min-w-0">
                        <p className="flex flex-wrap items-center gap-1.5 text-body font-semibold text-natural-text">
                          <span className="truncate">
                            {route.name}
                            {route.plate ? ` · ${route.plate}` : ''}
                          </span>
                          <Badge tone={TRANSPORT_ROUTE_STATUS_TONE[route.active ? 'active' : 'inactive']}>
                            {route.active ? liste.durum.active : liste.durum.inactive}
                          </Badge>
                        </p>
                        <p className="flex flex-wrap items-center gap-2 text-caption text-natural-text-secondary">
                          <span>{route.driverName ?? liste.soforYok}</span>
                          {route.phone ? (
                            <span className="inline-flex items-center gap-1">
                              <Phone size={10} aria-hidden /> {route.phone}
                            </span>
                          ) : null}
                          <span>
                            {typeof route.capacity === 'number'
                              ? liste.ogrenciSayisiKapasiteEtiket(assignedCount, route.capacity)
                              : liste.ogrenciSayisiEtiket(assignedCount)}
                          </span>
                        </p>
                      </div>
                    </div>

                    <div className="flex shrink-0 items-center gap-2">
                      <Button
                        type="button"
                        variant="secondary"
                        size="md"
                        loading={toggleActiveMutation.isPending && toggleActiveMutation.variables?.id === route.id}
                        onClick={() => toggleActiveMutation.mutate(route)}
                      >
                        {route.active ? liste.deaktifEt : liste.aktifEt}
                      </Button>
                      <Button type="button" variant="dangerSecondary" size="md" onClick={() => setDeleteTarget(route)}>
                        <Trash2 size={12} aria-hidden /> {liste.sil}
                      </Button>
                    </div>
                  </div>

                  {isExpanded ? (
                    <div data-testid="guzergah-atama-paneli" className="flex flex-col gap-3 border-t border-natural-border-subtle p-3">
                      <div className="flex flex-col gap-1.5">
                        <p className="flex items-center justify-between text-caption font-semibold text-natural-sage">
                          <span>{liste.atama.ogrencilerBaslik}</span>
                          <span className="normal-case text-natural-text-muted">
                            {liste.ogrenciSayisiEtiket(assignedCount)}
                          </span>
                        </p>
                        {assigned.length === 0 ? (
                          <p className="text-caption text-natural-text-secondary">{liste.atama.ogrenciYok}</p>
                        ) : (
                          <ul className="flex flex-col gap-1">
                            {assigned.map((child) => (
                              <li
                                key={child.id}
                                className="flex items-center justify-between gap-2 text-body font-medium text-natural-text"
                              >
                                <span className="truncate">{fullName(child)}</span>
                                <Button
                                  type="button"
                                  variant="secondary"
                                  size="md"
                                  aria-label={liste.atama.cikarAria(fullName(child))}
                                  loading={assignMutation.isPending && assignMutation.variables?.childId === child.id}
                                  onClick={() => assignMutation.mutate({ childId: child.id, routeId: null })}
                                >
                                  <UserMinus size={11} aria-hidden /> {liste.atama.cikarButon}
                                </Button>
                              </li>
                            ))}
                          </ul>
                        )}
                      </div>

                      {isFull && typeof route.capacity === 'number' ? (
                        <p
                          data-testid="guzergah-kapasite-uyarisi"
                          className="flex items-center gap-1.5 rounded-xl border border-semantic-warning/30 bg-semantic-warning-bg px-3 py-2 text-caption font-semibold text-semantic-warning"
                        >
                          <AlertTriangle size={13} aria-hidden /> {liste.atama.kapasiteDoluUyarisi(assignedCount, route.capacity)}
                        </p>
                      ) : null}

                      <div className="flex flex-col gap-1.5">
                        <Label htmlFor={`guzergah-arama-${route.id}`}>{liste.atama.baslik}</Label>
                        <div className="relative">
                          <Search aria-hidden className="absolute left-3.5 top-1/2 size-4 -translate-y-1/2 text-natural-text-muted" />
                          <Input
                            id={`guzergah-arama-${route.id}`}
                            placeholder={liste.atama.aramaYerTutucu}
                            value={search}
                            onChange={(e) =>
                              setSearchByRoute((prev) => ({ ...prev, [route.id]: e.target.value }))
                            }
                            className="pl-10"
                          />
                        </div>
                        {search.trim().length >= 2 ? (
                          searchResults.length === 0 ? (
                            <p className="text-caption text-natural-text-secondary">{liste.atama.aramaSonucuYok}</p>
                          ) : (
                            <ul className="flex flex-col gap-1">
                              {searchResults.map((child) => (
                                <li
                                  key={child.id}
                                  className="flex items-center justify-between gap-2 text-body font-medium text-natural-text"
                                >
                                  <span className="truncate">{fullName(child)}</span>
                                  <Button
                                    type="button"
                                    size="md"
                                    aria-label={liste.atama.ataAria(fullName(child))}
                                    loading={assignMutation.isPending && assignMutation.variables?.childId === child.id}
                                    onClick={() => assignMutation.mutate({ childId: child.id, routeId: route.id })}
                                  >
                                    <UserPlus size={11} aria-hidden /> {liste.atama.ataButon}
                                  </Button>
                                </li>
                              ))}
                            </ul>
                          )
                        ) : null}
                      </div>
                    </div>
                  ) : null}
                </li>
              );
            })}
          </ul>
        )}
      </CardContent>

      <ConfirmDialog
        open={deleteTarget !== null}
        onOpenChange={(open) => {
          if (!open) setDeleteTarget(null);
        }}
        title={liste.silOnay.baslik}
        description={deleteTarget ? liste.silOnay.aciklama(deleteTarget.name) : ''}
        confirmLabel={liste.silOnay.onayla}
        tone="danger"
        loading={deleteMutation.isPending}
        onConfirm={() => {
          if (deleteTarget) deleteMutation.mutate(deleteTarget);
        }}
      />
    </Card>
  );
}
