"use client";

import "mapbox-gl/dist/mapbox-gl.css";
import Link from "next/link";
import { useTranslations } from "next-intl";
import { useCallback, useEffect, useRef, useState, type MouseEvent, type Ref } from "react";
import { createPortal } from "react-dom";
import type { CandidateSource, DistrictPriority } from "@/lib/api";
import { buttonClass } from "@/ui/button-styles";
import { Icon } from "@/ui/icon";
import { IconCurrentLocation, IconFocusCentered, IconList, IconMap2, IconMinus, IconPlus, type Glyph } from "@/ui/icons";
import { PlacePin } from "@/ui/place-pin";
import { CandidateList } from "./candidate-list";
import { CandidateSummary } from "./candidate-summary";
import { CategoryLegend, MapLegend } from "./legend";
import { LocatePanel } from "./locate";
import { PlaceList } from "./place-list";
import { PlaceSheet, type SheetHeight } from "./place-sheet";
import { PlaceSummary } from "./place-summary";
import { PriorityKey } from "./priority-key";
import { PriorityLegend } from "./priority-legend";
import { ThematicChooser } from "./thematic-chooser";
import { DisabilityKey } from "./tematik/disability-key";
import { DisabilityTable } from "./tematik/disability-table";
import { AccessibilityKey } from "./tematik/accessibility-key";
import { AccessibilityList } from "./tematik/accessibility-list";
import type { MapCandidate, MapPlace } from "./places";
import { useMapHandle } from "./use-map-handle";
import { useMediaQuery } from "./use-media-query";
import { usePanelLayout } from "./use-panel-layout";
import { useSelection, type Chosen } from "./use-selection";
import { useThematicLayers } from "./use-thematic-layers";

const NARROW = "(width < 48rem)";

// Ponsel landscape: panel yang dibuka langsung setinggi layar (globals.css), karena setengah layar hanya menyisakan
// beberapa piksel isi.
const SHORT = "(height < 32rem)";
/** Teks untuk atribusi peta (HTML Mapbox). */
const escapeHtml = (text: string) => text.replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" })[c]!);

/**
 * Peta Kota Bogor layar penuh (FR-05, ADR-0016) dengan marker per status, kontrol zoom, dan panel daftar yang berisi
 * ringkasan lokasi yang dipilih, legenda, dan daftar lokasi di bagian peta yang terlihat sebagai alternatif untuk
 * pembaca layar. Semua bagiannya item grid `main.peta-app`. Mapbox GL JS dimuat sekali, hanya bila WebGL ada; tanpa
 * JavaScript, WebGL, atau token, daftar tetap berisi semua lokasi.
 */
export function PlaceMap({
  places,
  listHref,
  filtered,
  priority = null,
  candidates = [],
  candidateSource = null,
}: {
  places: MapPlace[];
  listHref: string;
  /** Ada pencarian atau filter, untuk pesan saat tidak ada lokasi. */
  filtered: boolean;
  /** Prioritas kecamatan; null selama API belum membukanya, dan tombol lapisannya tidak tampil. */
  priority?: DistrictPriority | null;
  /** Kandidat "Belum ada data" dari OpenStreetMap (ADR-0049); kosong selama filter status atau fasilitas aktif. */
  candidates?: MapCandidate[];
  candidateSource?: CandidateSource | null;
}) {
  const t = useTranslations("Peta");
  const tj = useTranslations("Jelajahi");
  const frame = useRef<HTMLDivElement>(null);
  const container = useRef<HTMLDivElement>(null);
  const listHeading = useRef<HTMLHeadingElement>(null);
  const toggle = useRef<HTMLButtonElement>(null);
  // Pilihan ada di sini, bukan di useSelection, karena peta (useMapHandle, yang efeknya berjalan lebih dulu) juga memilih.
  const [chosen, setSelected] = useState<Chosen | null>(null);
  // Tinggi panel yang dipilih pengguna. Sebelum itu ("awal") lembar ponsel kecil dan panel samping terbuka, langsung dari
  // CSS, jadi tidak ada lompatan saat halaman selesai dimuat.
  const [chosenHeight, setHeight] = useState<SheetHeight | null>(null);
  const narrow = useMediaQuery(NARROW, true);
  const short = useMediaQuery(SHORT, false);
  const height: SheetHeight = chosenHeight ?? (narrow ? "kecil" : "setengah");
  const {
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
  } = useThematicLayers(priority);
  const locateButton = useRef<HTMLButtonElement>(null);
  // Lapisan kandidat menyala selama ada kandidat; tombolnya di legenda.
  const [candidatesOn, setCandidatesOn] = useState(true);
  const layerCandidates = candidatesOn && candidates.length > 0 ? candidates : null;
  const osmCredit = candidateSource?.attribution ?? t("kandidat.attribution");
  const osmCopyright = candidateSource?.url ?? "https://www.openstreetmap.org/copyright";

  // Marker atau kandidat yang dipilih di peta membuka panel setengah. Tanpa peta, daftar dibuka supaya langsung terlihat.
  const selectOnMap = useCallback((id: string) => {
    setSelected({ id, from: "peta" });
    setHeight("setengah");
  }, []);
  const openList = useCallback(() => setHeight("setengah"), []);
  const { map, markers, state, inView, locate, queueMove, flushMove, retry } = useMapHandle(container, { onSelect: selectOnMap, onFallback: openList });

  useEffect(() => {
    map?.setPlaces(places);
  }, [map, places]);

  // Atribusi ODbL ikut di kontrol atribusi peta selama lapisan kandidat tampil. Mapbox membuang `target` dari tautan
  // atribusi, jadi tautannya terbuka di tab yang sama, seperti tautan atribusi Mapbox lainnya.
  useEffect(() => {
    const attribution = `<a href="${escapeHtml(osmCopyright)}">${escapeHtml(osmCredit)}</a>`;
    map?.setCandidates(layerCandidates && { items: layerCandidates, attribution });
  }, [map, layerCandidates, osmCredit, osmCopyright]);

  usePanelLayout(frame, {
    map,
    chosenHeight,
    height,
    narrow,
    short,
    flushMove,
    triggers: { state, priority, theme, themeState, chooserOpen, locate: locate.phase },
  });

  const { place, candidate, selected, summaryHeading, closeSummary, showOnMap } = useSelection({
    frame,
    listHeading,
    map,
    places,
    candidates: layerCandidates,
    chosen,
    setSelected,
    setHeight,
    queueMove,
  });

  useEffect(() => {
    if (!map) return;
    const [colors, hatched] = JSON.parse(thematicKey) as [Record<string, string | null> | null, string[]];
    map.setThematic(colors && boundaries ? { name: theme, boundaries, colors, hatched } : null);
  }, [map, theme, thematicKey, boundaries]);

  const ready = state === "siap";
  // Batas Kota Bogor selalu tampil setelah peta siap (ADR-0053). Bila batasnya gagal dimuat, peta tetap tanpa garis itu.
  useEffect(() => {
    if (ready) loadBoundaries().catch(() => {});
  }, [ready, loadBoundaries]);

  useEffect(() => {
    map?.setBorder(boundaries?.outline ?? null);
  }, [map, boundaries]);

  // Daftar mengikuti bagian peta yang terlihat. Sebelum peta siap, tanpa peta, atau saat panel menutup seluruh peta (lembar
  // penuh), daftar berisi semua lokasi.
  const followsView = ready && inView !== null;
  const shown = followsView ? places.filter((p) => inView.has(p.id)) : places;
  const shownCandidates = layerCandidates && (followsView ? layerCandidates.filter((c) => inView.has(c.id)) : layerCandidates);
  // Tanpa lokasi sama sekali, kepala panel (yang selalu terlihat) membawa pesannya: belum ada data, atau filter terlalu
  // sempit.
  const empty = tj(filtered ? "results.emptyTitle" : "results.noDataTitle");
  const status = places.length === 0 ? empty : followsView ? t("list.count", { shown: shown.length, total: places.length }) : t("count", { total: places.length });

  /** Membuka panel daftar di tabel atau daftar lapisan tematik, lalu memindahkan fokus ke sana. */
  function showTable(id: string) {
    setSelected(null);
    setHeight(narrow ? "penuh" : "setengah");
    requestAnimationFrame(() => requestAnimationFrame(() => document.getElementById(id)?.focus()));
  }

  function skipToList(event: MouseEvent<HTMLAnchorElement>) {
    event.preventDefault();
    if (height === "kecil") setHeight("setengah");
    listHeading.current?.focus();
  }

  return (
    <>
      {themeOptions.length > 1 && (
        <div className="peta-lapisan">
          <ThematicChooser
            options={themeOptions}
            value={theme}
            onChange={(value) => {
              setThemeTouched(true);
              void chooseTheme(value);
            }}
            open={chooserOpen}
            onOpen={setChooserOpen}
          />
          <p role="status" className="sr-only">
            {themeState === "memuat"
              ? t("tematik.loading", { name: themeName })
              : theme !== "tidak"
                ? // Galat diumumkan lewat role="alert" di kuncinya.
                  themeState === "siap"
                  ? t("tematik.on", { name: themeName })
                  : ""
                : themeTouched
                  ? t("tematik.off")
                  : ""}
          </p>
          {themeShown === "disabilitas" && themeState === "tanpa-data" && (
            <p role="alert" className="peta-kunci panel-raised rounded-2xl p-4 text-sm">
              {t("disabilitas.failed")}
            </p>
          )}
          {themeShown === "disabilitas" && disability && disabilityFilter && themeState !== "tanpa-data" && (
            <DisabilityKey
              data={disability}
              filter={disabilityFilter}
              onFilter={(next) => setDisabilityChoice(next)}
              width={disabilityWidth}
              max={disabilityMax}
              boundariesFailed={themeState === "galat"}
              attribution={boundaries?.attribution ?? null}
              compact={narrow}
              onShowTable={() => showTable("tabel-disabilitas")}
            />
          )}
          {themeShown === "aksesibel" && themeState === "tanpa-data" && (
            <p role="alert" className="peta-kunci panel-raised rounded-2xl p-4 text-sm">
              {t("aksesibel.failed")}
            </p>
          )}
          {themeShown === "aksesibel" && accessibility && themeState !== "tanpa-data" && (
            <AccessibilityKey
              data={accessibility}
              boundariesFailed={themeState === "galat"}
              attribution={boundaries?.attribution ?? null}
              compact={narrow}
              onShowTable={() => showTable("daftar-aksesibel")}
            />
          )}
          {themeShown === "prioritas" && priority && (
            <PriorityKey
              priority={priority}
              failed={themeState === "galat"}
              attribution={boundaries?.attribution ?? null}
              compact={narrow}
              onShowTable={() => showTable("tabel-prioritas")}
            />
          )}
        </div>
      )}
      <a
        href="#judul-daftar-peta"
        onClick={skipToList}
        className="sr-only z-30 focus:not-sr-only focus:absolute focus:top-3 focus:left-1/2 focus:inline-flex focus:min-h-11 focus:-translate-x-1/2 focus:items-center focus:rounded-full focus:bg-surface-inverse focus:px-4 focus:text-text-on-inverse"
      >
        {t("map.skip")}
      </a>
      {ready && (
        <div className="peta-kontrol">
          <div role="group" aria-label={t("controls.label")} className="panel-raised flex overflow-hidden rounded-2xl md:flex-col">
            <ControlButton label={t("controls.zoomIn")} icon={IconPlus} onClick={() => map?.zoomIn()} />
            <ControlButton label={t("controls.zoomOut")} icon={IconMinus} onClick={() => map?.zoomOut()} />
            <ControlButton label={t("controls.reset")} icon={IconFocusCentered} onClick={() => map?.reset()} />
            <ControlButton ref={locateButton} label={t("lokasiSaya.button")} icon={IconCurrentLocation} onClick={locate.start} />
          </div>
          <LocatePanel locate={locate} buttonRef={locateButton} />
        </div>
      )}
      <div ref={frame} className="peta-peta">
        {/* Mapbox memberi kontainer peta position: relative, jadi ukurannya diambil dari bingkai lewat size-full. */}
        <div ref={container} className="size-full" />
        {ready && (
          <p id="petunjuk-peta" className="peta-petunjuk">
            {t("map.hint")}
          </p>
        )}
        <div className="peta-pesan">
          {state === "memuat" && (
            <p role="status" className="panel-raised rounded-full px-5 py-3 font-semibold">
              {t("map.loading")}
            </p>
          )}
        </div>
        <noscript>
          {/* Tanpa JavaScript panel daftar tidak bisa dibuka, jadi dibuka penuh dari awal. */}
          <style>{".peta-app{--peta-bawah:100%!important}.peta-lembar{align-self:stretch!important}.peta-lembar-isi{visibility:visible!important;display:block!important}"}</style>
        </noscript>
      </div>
      <PlaceSheet
        height={height}
        onHeight={setHeight}
        onEscape={() => {
          if (chosen) return closeSummary();
          if (height === "kecil") return;
          setHeight("kecil");
          toggle.current?.focus();
        }}
        title={t(followsView && places.length > 0 ? "list.inView" : "list.title")}
        status={status}
        headingRef={listHeading}
        toggleRef={toggle}
      >
        {place ? (
          <PlaceSummary place={place} headingRef={summaryHeading} onClose={closeSummary} />
        ) : candidate ? (
          <CandidateSummary candidate={candidate} headingRef={summaryHeading} onClose={closeSummary} />
        ) : (
          <div className="flex flex-col gap-5 px-5 pb-5">
            {/* Pesan peta yang gagal ada di panel, bukan di atas peta, supaya tidak pernah tertutup panel di layar pendek. */}
            {(state === "tanpa-webgl" || state === "galat") && (
              <div role="alert" className="flex flex-col items-start gap-3 rounded-2xl bg-surface-brand-subtle p-4">
                <p className="inline-flex items-center gap-2 font-heading text-lg font-bold">
                  <Icon icon={IconMap2} className="size-5 text-icon-brand" />
                  {t(state === "galat" ? "map.failedTitle" : "map.noWebglTitle")}
                </p>
                <p>{t("map.fallbackBody")}</p>
                <div className="flex flex-wrap gap-3">
                  {state === "galat" && (
                    <button type="button" onClick={retry} className={buttonClass("outline", "sm")}>
                      {t("map.retry")}
                    </button>
                  )}
                  <Link href={listHref} className={buttonClass("outline", "sm")}>
                    <Icon icon={IconList} />
                    {t("asList")}
                  </Link>
                </div>
              </div>
            )}
            {/* Tanpa lokasi, penjelasannya di bagian paling atas panel. */}
            {places.length === 0 && (
              <div className="flex flex-col items-start gap-2 rounded-2xl bg-bg-sunken p-4">
                <p className="font-bold">{empty}</p>
                <p className="text-text-secondary">{filtered ? tj("results.emptyBody") : layerCandidates ? t("kandidat.emptyBody") : tj("results.noDataBody")}</p>
                {filtered && (
                  <Link href="/peta" className={buttonClass("outline", "sm", "mt-1")}>
                    {tj("filters.reset")}
                  </Link>
                )}
              </div>
            )}
            <noscript>
              <p className="rounded-2xl bg-surface-brand-subtle p-4 font-semibold">{t("map.noscript")}</p>
            </noscript>
            <Link href={listHref} className={buttonClass("outline", "sm", "self-start")}>
              <Icon icon={IconList} />
              {t("asList")}
            </Link>
            <MapLegend
              candidates={candidates.length > 0 ? { on: candidatesOn, onToggle: () => setCandidatesOn(!candidatesOn) } : undefined}
              border={ready && !!boundaries?.outline}
            />
            <CategoryLegend />
            {places.length > 0 &&
              (shown.length > 0 ? (
                <PlaceList places={shown} labelledBy="judul-daftar-peta" onShow={ready ? showOnMap : undefined} />
              ) : (
                <p className="rounded-2xl bg-bg-sunken p-4 text-text-secondary">{t("list.none")}</p>
              ))}
            {shownCandidates && <CandidateList candidates={shownCandidates} onShow={ready ? showOnMap : undefined} />}
            {themeShown === "prioritas" && priority && <PriorityLegend priority={priority} attribution={boundaries?.attribution ?? null} />}
            {themeShown === "disabilitas" && disability && disabilityFilter && themeState !== "tanpa-data" && (
              <DisabilityTable data={disability} filter={disabilityFilter} width={disabilityWidth} max={disabilityMax} attribution={boundaries?.attribution ?? null} />
            )}
            {themeShown === "aksesibel" && accessibility && themeState !== "tanpa-data" && (
              <AccessibilityList data={accessibility} attribution={boundaries?.attribution ?? null} />
            )}
          </div>
        )}
      </PlaceSheet>
      {map &&
        places.map((p) => {
          const element = markers.get(p.id);
          return element ? createPortal(<MarkerFace place={p} selected={p.id === selected} />, element, p.id) : null;
        })}
    </>
  );
}

function ControlButton({ label, icon, onClick, ref }: { label: string; icon: Glyph; onClick: () => void; ref?: Ref<HTMLButtonElement> }) {
  return (
    <button
      ref={ref}
      type="button"
      aria-label={label}
      onClick={onClick}
      className="grid size-11 place-items-center text-text-primary not-last:border-r not-last:border-border-subtle hover:bg-surface-hover md:not-last:border-r-0 md:not-last:border-b"
    >
      <Icon icon={icon} />
    </button>
  );
}

/** Isi tombol marker: bentuk dari legenda, dan nama tempat di bawahnya saat dipilih. Nama aksesibel ada di tombolnya. */
function MarkerFace({ place, selected }: { place: MapPlace; selected: boolean }) {
  return (
    <>
      <PlacePin place={place} className={selected ? "size-10" : "size-8"} />
      {selected && (
        <span
          aria-hidden="true"
          className="panel-raised absolute top-full left-1/2 -translate-x-1/2 rounded-full px-2.5 py-0.5 text-sm font-semibold whitespace-nowrap"
        >
          {place.name}
        </span>
      )}
    </>
  );
}
