import { useTranslations } from "next-intl";
import { useCallback, useEffect, useRef, useState, type RefObject } from "react";
import { hasWebGL, readTheme, watchPreferences } from "@/lib/preferences";
import { useLocate } from "./locate";
import { fetchToken } from "./map/token";
import type { MapHandle } from "./map/types";
import { measure } from "./measure";

export type MapState = "awal" | "memuat" | "siap" | "tanpa-webgl" | "galat";

/**
 * Peta Mapbox di `container`: dibuat sekali bila WebGL ada (dan dibuat ulang lewat `retry`), mengikuti tema malam dari
 * header, dan memindahkan peta ke lokasi yang dipilih setelah panel selesai berganti tinggi (`queueMove`, `flushMove`).
 * Lokasi saya ikut di sini karena memakai peta yang sama, dan efeknya terpasang sebelum peta dibuat.
 *
 * `onSelect` dipanggil saat marker atau kandidat di peta dipilih, `onFallback` saat peta tidak bisa tampil (tanpa WebGL
 * atau gagal dimuat). Keduanya disimpan di ref, jadi fungsi baru di setiap render tidak membuat ulang peta.
 */
export function useMapHandle(container: RefObject<HTMLDivElement | null>, { onSelect, onFallback }: { onSelect: (id: string) => void; onFallback: () => void }) {
  const t = useTranslations("Peta");
  const tk = useTranslations("Kategori");
  const ts = useTranslations("Status");
  // Perpindahan peta ke lokasi yang dipilih menunggu panel selesai berganti tinggi, supaya lokasinya tidak jatuh di balik
  // panel: "show" memperbesar (dari daftar), "reveal" hanya menggeser bila perlu (dari marker).
  const pendingMove = useRef<{ id: string; mode: "show" | "reveal" } | null>(null);
  const moveTimer = useRef<number | undefined>(undefined);
  const mapRef = useRef<MapHandle | null>(null);
  const [map, setMap] = useState<MapHandle | null>(null);
  // Salinan marker dari peta, diperbarui setiap kali lokasinya berganti, supaya portal isi marker ikut digambar ulang.
  const [markers, setMarkers] = useState<ReadonlyMap<string, HTMLButtonElement>>(new Map());
  const [state, setState] = useState<MapState>("awal");
  const [attempt, setAttempt] = useState(0);
  const [inView, setInView] = useState<Set<string> | null>(null);
  const locate = useLocate(map);
  // Callback terbaru dipakai peta yang sudah ada, tanpa membuat peta baru saat identitasnya berganti.
  const onSelectRef = useRef(onSelect);
  const onFallbackRef = useRef(onFallback);
  useEffect(() => {
    onSelectRef.current = onSelect;
    onFallbackRef.current = onFallback;
  });

  const flushMove = useCallback(() => {
    const move = pendingMove.current;
    pendingMove.current = null;
    window.clearTimeout(moveTimer.current);
    if (move) mapRef.current?.[move.mode](move.id);
  }, []);

  // Bila tinggi panel tidak berubah, pengukuran tidak terjadi; perpindahan tetap dijalankan setelah jeda singkat.
  const queueMove = useCallback(
    (id: string, mode: "show" | "reveal") => {
      pendingMove.current = { id, mode };
      window.clearTimeout(moveTimer.current);
      moveTimer.current = window.setTimeout(flushMove, 500);
    },
    [flushMove],
  );

  useEffect(() => {
    let cancelled = false;
    let mounted: MapHandle | undefined;
    (async () => {
      // Tanpa peta, daftar dibuka supaya langsung terlihat.
      if (!hasWebGL()) {
        onFallbackRef.current();
        return setState("tanpa-webgl");
      }
      setState("memuat");
      try {
        const [{ mountMap }, token] = await Promise.all([import("./map/mount"), fetchToken()]);
        const main = container.current?.closest("main");
        if (cancelled || !container.current || !main) return;
        const area = measure(main);
        mounted = mountMap({
          container: container.current,
          // Tampilan awal Kota Bogor di bagian peta yang tidak tertutup panel.
          insets: area.insets,
          camera: area.camera,
          token,
          renewToken: fetchToken,
          // Lokasi dikirim lewat setPlaces, juga setiap kali filter berubah, tanpa membuat peta baru.
          places: [],
          night: readTheme().night,
          // Peta memenuhi layar dan halaman tidak digulir, jadi satu jari dan roda tetikus langsung menggerakkan peta.
          cooperative: false,
          locale: {
            "Map.Title": t("map.title"),
            "AttributionControl.ToggleAttribution": t("map.attribution"),
            "LogoControl.Title": t("map.logo"),
            "ScrollZoomBlocker.CtrlMessage": t("map.ctrlScroll"),
            "ScrollZoomBlocker.CmdMessage": t("map.cmdScroll"),
            "TouchPanBlocker.Message": t("map.twoFingers"),
          },
          describedBy: "petunjuk-peta",
          markerLabel: (p) => t("marker", { name: p.name, category: tk(p.category), status: ts(p.status) }),
          onReady: () => setState("siap"),
          onFail: () => {
            setState("galat");
            onFallbackRef.current();
          },
          onView: (ids) => setInView(ids && new Set(ids)),
          onSelect: (id) => {
            onSelectRef.current(id);
            queueMove(id, "reveal");
          },
          onMarkers: setMarkers,
        });
        mapRef.current = mounted;
        setMap(mounted);
      } catch {
        if (!cancelled) {
          setState("galat");
          onFallbackRef.current();
        }
      }
    })();
    const unwatch = watchPreferences(() => mounted?.setNight(readTheme().night));
    return () => {
      cancelled = true;
      unwatch();
      mounted?.destroy();
      mapRef.current = null;
      setMap(null);
    };
  }, [container, attempt, t, tk, ts, queueMove]);

  return { map, markers, state, inView, locate, queueMove, flushMove, retry: () => setAttempt(attempt + 1) };
}
