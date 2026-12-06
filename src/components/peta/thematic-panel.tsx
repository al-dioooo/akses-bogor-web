"use client";

import { useTranslations } from "next-intl";
import type { DistrictPriority } from "@/lib/api";
import { PriorityKey } from "./priority-key";
import { PriorityLegend } from "./priority-legend";
import { ThematicChooser } from "./thematic-chooser";
import { DisabilityKey } from "./tematik/disability-key";
import { DisabilityTable } from "./tematik/disability-table";
import { AccessibilityKey } from "./tematik/accessibility-key";
import { AccessibilityList } from "./tematik/accessibility-list";
import type { useThematicLayers } from "./use-thematic-layers";

/**
 * Tombol lapisan tematik dan kunci warna lapisan yang dipilih, mengambang di atas peta (ADR-0053), dengan status yang
 * diumumkan pembaca layar. Tidak tampil bila hanya ada pilihan Tidak ada. `onShowTable` membuka tabel lapisan di panel
 * daftar lewat id-nya.
 */
export function ThematicPanel({
  themes,
  priority,
  compact,
  onShowTable,
}: {
  themes: ReturnType<typeof useThematicLayers>;
  priority: DistrictPriority | null;
  compact: boolean;
  onShowTable: (id: string) => void;
}) {
  const t = useTranslations("Peta");
  const { theme, themeState, themeTouched, setThemeTouched, chooseTheme, themeOptions, themeName, themeShown, chooserOpen, setChooserOpen, boundaries } = themes;
  const { disability, disabilityFilter, disabilityMax, disabilityWidth, setDisabilityChoice, accessibility } = themes;

  if (themeOptions.length <= 1) return null;
  return (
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
          compact={compact}
          onShowTable={() => onShowTable("tabel-disabilitas")}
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
          compact={compact}
          onShowTable={() => onShowTable("daftar-aksesibel")}
        />
      )}
      {themeShown === "prioritas" && priority && (
        <PriorityKey
          priority={priority}
          failed={themeState === "galat"}
          attribution={boundaries?.attribution ?? null}
          compact={compact}
          onShowTable={() => onShowTable("tabel-prioritas")}
        />
      )}
    </div>
  );
}

/**
 * Tabel atau daftar lapisan tematik yang dipilih, di panel daftar: data yang sama dengan lapisan peta sebagai teks, untuk
 * yang tidak bisa melihat atau memakai peta. Kuncinya ada di ThematicPanel.
 */
export function ThematicTables({ themes, priority }: { themes: ReturnType<typeof useThematicLayers>; priority: DistrictPriority | null }) {
  const { themeShown, themeState, boundaries, disability, disabilityFilter, disabilityWidth, disabilityMax, accessibility } = themes;
  const attribution = boundaries?.attribution ?? null;

  return (
    <>
      {themeShown === "prioritas" && priority && <PriorityLegend priority={priority} attribution={attribution} />}
      {themeShown === "disabilitas" && disability && disabilityFilter && themeState !== "tanpa-data" && (
        <DisabilityTable data={disability} filter={disabilityFilter} width={disabilityWidth} max={disabilityMax} attribution={attribution} />
      )}
      {themeShown === "aksesibel" && accessibility && themeState !== "tanpa-data" && <AccessibilityList data={accessibility} attribution={attribution} />}
    </>
  );
}
