import { useTranslations } from "next-intl";
import { useCallback, useEffect, useRef, useState } from "react";
import type { DisabilityCounts, DistrictAccessibility, DistrictBoundaries, DistrictPriority } from "@/lib/api";
import { LEVEL_COLOR } from "@/components/prioritas/levels";
import type { MapHandle } from "./map/types";
import { RAMP, classOf, classWidth, countsFor, type DisabilityFilter } from "./tematik/disabilitas";
import { scoreClass } from "./tematik/aksesibel";
import type { ThemeChoice } from "./thematic-chooser";

/**
 * Peta tematik (ADR-0053): satu lapisan sekaligus, dengan batas kecamatan dan data lapisannya yang dimuat saat lapisan
 * dipilih, kelas warna setiap kecamatan, dan pilihan yang tersedia. `priority` null berarti API belum membuka data
 * disabilitas. Lapisan digambar di peta oleh useThematicMap.
 */
export function useThematicLayers(priority: DistrictPriority | null) {
  const t = useTranslations("Peta");
  // "galat" berarti batas kecamatan gagal dimuat (tabel tetap ada), "tanpa-data" berarti data lapisan itu sendiri gagal
  // dimuat.
  const [theme, setTheme] = useState<ThemeChoice>("tidak");
  const [themeState, setThemeState] = useState<"memuat" | "siap" | "galat" | "tanpa-data">("siap");
  const [disability, setDisability] = useState<DisabilityCounts | null>(null);
  const disabilityRequest = useRef<Promise<DisabilityCounts> | null>(null);
  // Kecamatan paling aksesibel memuat salinan pihak ketiga, jadi diambil ulang setiap kali lapisannya dipilih.
  const [accessibility, setAccessibility] = useState<DistrictAccessibility | null>(null);
  // Jenis dan tahun lapisan Persebaran disabilitas; tanpa tahun berarti tahun terbaru.
  const [disabilityChoice, setDisabilityChoice] = useState<{ category: DisabilityFilter["category"]; year: number | null }>({ category: "semua", year: null });
  const [chooserOpen, setChooserOpen] = useState(false);
  // Pesan "disembunyikan" hanya setelah pengguna sendiri memilih Tidak ada.
  const [themeTouched, setThemeTouched] = useState(false);
  // Pilihan terakhir yang menunggu datanya, supaya jawaban lama tidak menimpa pilihan yang lebih baru.
  const themeRequest = useRef(0);
  const [boundaries, setBoundaries] = useState<DistrictBoundaries | null>(null);
  // Batas kecamatan dimuat sekali untuk batas kota dan lapisan prioritas; permintaan yang gagal boleh diulang.
  const boundariesRequest = useRef<Promise<DistrictBoundaries> | null>(null);

  // Persebaran disabilitas: jumlah untuk jenis dan tahun yang dipilih, dengan kelas warnanya.
  const disabilityFilter: DisabilityFilter | null = disability && { category: disabilityChoice.category, year: disabilityChoice.year ?? disability.years.at(-1)! };
  const disabilityCounts = disability && disabilityFilter ? countsFor(disability, disabilityFilter) : [];
  const disabilityMax = Math.max(0, ...disabilityCounts.map((d) => d.count));
  const disabilityWidth = classWidth(disabilityMax);

  const thematicColors =
    themeState !== "siap"
      ? null
      : theme === "prioritas" && priority
        ? Object.fromEntries(priority.districts.map((d) => [d.slug, LEVEL_COLOR[d.level]]))
        : theme === "disabilitas" && disability
          ? Object.fromEntries(disabilityCounts.map((d) => [d.slug, RAMP[classOf(d.count, disabilityWidth)]!]))
          : theme === "aksesibel" && accessibility
            ? Object.fromEntries(accessibility.districts.map((d) => [d.slug, d.score === null ? null : RAMP[scoreClass(d.score)]!]))
            : null;
  // Kecamatan yang datanya belum cukup diarsir, tanpa warna.
  const hatched = theme === "aksesibel" && accessibility ? accessibility.districts.filter((d) => d.score === null).map((d) => d.slug) : [];
  const thematicKey = JSON.stringify([thematicColors, hatched]);

  const loadBoundaries = useCallback(() => {
    boundariesRequest.current ??= (async () => {
      const response = await fetch("/peta/batas-kecamatan");
      if (!response.ok) throw new Error("batas kecamatan tidak tersedia");
      const value = (await response.json()) as DistrictBoundaries;
      setBoundaries(value);
      return value;
    })().catch((error: unknown) => {
      boundariesRequest.current = null;
      throw error;
    });
    return boundariesRequest.current;
  }, []);

  const loadDisability = useCallback(() => {
    disabilityRequest.current ??= (async () => {
      const response = await fetch("/peta/data-disabilitas");
      if (!response.ok) throw new Error("data disabilitas tidak tersedia");
      const value = (await response.json()) as DisabilityCounts;
      setDisability(value);
      return value;
    })().catch((error: unknown) => {
      disabilityRequest.current = null;
      throw error;
    });
    return disabilityRequest.current;
  }, []);

  const loadAccessibility = useCallback(async () => {
    const response = await fetch("/peta/kecamatan-aksesibel", { cache: "no-store" });
    if (!response.ok) throw new Error("data kecamatan paling aksesibel tidak tersedia");
    setAccessibility((await response.json()) as DistrictAccessibility);
  }, []);

  /** Memilih lapisan tematik, lalu memuat batas kecamatan dan data lapisannya bila belum ada. */
  async function chooseTheme(value: ThemeChoice) {
    const request = ++themeRequest.current;
    setTheme(value);
    if (value === "tidak") return setThemeState("siap");
    setThemeState("memuat");
    const ok = (promise: Promise<unknown>) => promise.then(
      () => true,
      () => false,
    );
    const data = value === "disabilitas" ? ok(loadDisability()) : value === "aksesibel" ? ok(loadAccessibility()) : true;
    const [bounds, loaded] = await Promise.all([ok(loadBoundaries()), data]);
    if (request === themeRequest.current) setThemeState(!loaded ? "tanpa-data" : bounds ? "siap" : "galat");
  }

  // Pilihan yang ada: Prioritas pemetaan hanya selama API membuka data disabilitas.
  // Kecamatan paling aksesibel tidak memakai data disabilitas, jadi selalu ada.
  const themeOptions: ThemeChoice[] = priority ? ["tidak", "prioritas", "disabilitas", "aksesibel"] : ["tidak", "aksesibel"];
  const themeName = theme === "tidak" ? "" : t(`tematik.pilihan.${theme}.label`);
  // Kunci dan tabel tampil setelah datanya dimuat, juga bila batas kecamatan gagal (lapisan tanpa warna, tabel tetap ada).
  const themeShown = themeState !== "memuat" ? theme : "tidak";

  return {
    theme,
    themeState,
    themeTouched,
    setThemeTouched,
    chooseTheme,
    themeOptions,
    themeName,
    themeShown,
    thematicKey,
    chooserOpen,
    setChooserOpen,
    boundaries,
    loadBoundaries,
    disability,
    disabilityFilter,
    disabilityMax,
    disabilityWidth,
    setDisabilityChoice,
    accessibility,
  };
}

/**
 * Lapisan tematik dan batas kota di peta: batas kecamatan dimuat setelah peta siap, lalu keduanya digambar setiap kali
 * peta, lapisan, atau datanya berganti. Terpisah dari useThematicLayers karena efeknya berjalan setelah efek panel dan
 * pilihan lokasi, sedangkan keadaan lapisan sudah dibutuhkan usePanelLayout.
 */
export function useThematicMap(
  map: MapHandle | null,
  ready: boolean,
  { theme, thematicKey, boundaries, loadBoundaries }: Pick<ReturnType<typeof useThematicLayers>, "theme" | "thematicKey" | "boundaries" | "loadBoundaries">,
) {
  // Lapisan tematik mengikuti peta: digambar ulang bila peta dibuat ulang (mis. setelah Coba lagi).
  useEffect(() => {
    if (!map) return;
    const [colors, hatched] = JSON.parse(thematicKey) as [Record<string, string | null> | null, string[]];
    map.setThematic(colors && boundaries ? { name: theme, boundaries, colors, hatched } : null);
  }, [map, theme, thematicKey, boundaries]);

  // Batas Kota Bogor selalu tampil setelah peta siap (ADR-0053). Bila batasnya gagal dimuat, peta tetap tanpa garis itu.
  useEffect(() => {
    if (ready) loadBoundaries().catch(() => {});
  }, [ready, loadBoundaries]);

  useEffect(() => {
    map?.setBorder(boundaries?.outline ?? null);
  }, [map, boundaries]);
}
