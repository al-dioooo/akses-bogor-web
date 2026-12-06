import type { GeoJSONSource, Map as MapboxMap } from "mapbox-gl";
import type { CityOutline } from "@/lib/api";
import { outsideCity } from "../city";
import type { CssColor, StyleReady } from "../types";

/** Lapisan batas kota, dari atas ke bawah. */
const BORDER_LAYERS = ["kota-garis", "kota-halo", "kota-luar"];

/**
 * Batas Kota Bogor (ADR-0053), digambar di bawah label peta dasar, tetapi di atas lapisan tematik: lapisan tematik
 * disisipkan di bawah "kota-luar" bila sudah ada. Seperti lapisan lain, `draw` dipasang di "style.load" supaya semuanya
 * digambar ulang setiap kali gaya (tema) berganti. `night` adalah tema gaya yang sedang dimuat.
 */
export function borderLayer(map: MapboxMap, styleReady: StyleReady, cssColor: CssColor, night: () => boolean) {
  let border: CityOutline | null = null;
  const draw = () => {
    if (!styleReady(draw)) return;
    const container = map.getContainer();
    if (!border) {
      for (const id of BORDER_LAYERS) if (map.getLayer(id)) map.removeLayer(id);
      if (map.getSource("kota")) map.removeSource("kota");
      delete container.dataset.batasKota;
      return;
    }
    const data = {
      type: "FeatureCollection" as const,
      features: [
        { type: "Feature" as const, properties: { bagian: "luar" }, geometry: outsideCity(border) },
        { type: "Feature" as const, properties: { bagian: "batas" }, geometry: border },
      ],
    } as Parameters<GeoJSONSource["setData"]>[0];
    const source = map.getSource("kota") as GeoJSONSource | undefined;
    if (source) source.setData(data);
    else {
      const label = map.getStyle().layers?.find((layer) => layer.type === "symbol")?.id;
      const width = (from: number, to: number) => ["interpolate", ["linear"], ["zoom"], 10, from, 15, to] as never;
      map.addSource("kota", { type: "geojson", data });
      map.addLayer({ id: "kota-luar", type: "fill", source: "kota", filter: ["==", ["get", "bagian"], "luar"], paint: { "fill-color": cssColor("--color-bg-canvas"), "fill-opacity": 0.45 } }, label);
      map.addLayer(
        {
          id: "kota-halo",
          type: "line",
          source: "kota",
          filter: ["==", ["get", "bagian"], "batas"],
          layout: { "line-join": "round" },
          paint: { "line-color": cssColor("--color-bg-canvas"), "line-width": width(5, 8), "line-opacity": 0.85 },
        },
        label,
      );
      map.addLayer(
        {
          id: "kota-garis",
          type: "line",
          source: "kota",
          filter: ["==", ["get", "bagian"], "batas"],
          paint: { "line-color": cssColor("--color-text-primary"), "line-width": width(2.5, 4), "line-dasharray": [2, 1.5] },
        },
        label,
      );
    }
    // Nilainya tema gaya yang memuat garis ini, jadi terlihat bahwa garisnya digambar ulang setelah tema berganti.
    container.dataset.batasKota = night() ? "gelap" : "terang";
  };
  return {
    set(value: CityOutline | null) {
      border = value;
      draw();
    },
    draw,
  };
}
