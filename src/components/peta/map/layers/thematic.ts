import type { GeoJSONSource, Map as MapboxMap } from "mapbox-gl";
import { hatchPattern } from "../images";
import type { CssColor, StyleReady, Thematic } from "../types";

/**
 * Lapisan tematik (ADR-0053), digambar di bawah batas kota (atau label peta dasar) dan di bawah marker (elemen HTML).
 * Gaya baru (tema berganti) menghapus semua lapisan, jadi `draw` dipasang di "style.load" untuk menggambarnya ulang
 * dengan warna tema saat itu.
 */
export function thematicLayer(map: MapboxMap, styleReady: StyleReady, cssColor: CssColor) {
  let thematic: Thematic | null = null;
  const draw = () => {
    if (!styleReady(draw)) return;
    const container = map.getContainer();
    if (!thematic) {
      for (const id of ["tematik-garis", "tematik-arsir", "tematik-isi"]) if (map.getLayer(id)) map.removeLayer(id);
      if (map.getSource("tematik")) map.removeSource("tematik");
      delete container.dataset.tematik;
      return;
    }
    const { boundaries, colors } = thematic;
    const data = {
      type: "FeatureCollection" as const,
      features: boundaries.features.map((f) => {
        const fill = colors[f.properties.slug];
        return { ...f, properties: { ...f.properties, warna: fill ? cssColor(fill) : "rgba(0,0,0,0)" } };
      }),
    } as Parameters<GeoJSONSource["setData"]>[0];
    const source = map.getSource("tematik") as GeoJSONSource | undefined;
    if (source) source.setData(data);
    else {
      // Di bawah batas kota bila garisnya sudah ada, supaya batas kota tetap di atas.
      const below = map.getLayer("kota-luar") ? "kota-luar" : map.getStyle().layers?.find((layer) => layer.type === "symbol")?.id;
      const hatch = hatchPattern(cssColor("--color-text-secondary"));
      if (map.hasImage("arsir")) map.updateImage("arsir", hatch);
      else map.addImage("arsir", hatch, { pixelRatio: 2 });
      map.addSource("tematik", { type: "geojson", data });
      map.addLayer({ id: "tematik-isi", type: "fill", source: "tematik", paint: { "fill-color": ["to-color", ["get", "warna"]], "fill-opacity": 0.55 } }, below);
      map.addLayer({ id: "tematik-arsir", type: "fill", source: "tematik", paint: { "fill-pattern": "arsir", "fill-opacity": 0.6 } }, below);
      map.addLayer(
        { id: "tematik-garis", type: "line", source: "tematik", paint: { "line-color": cssColor("--color-text-primary"), "line-width": 1, "line-opacity": 0.7 } },
        below,
      );
    }
    map.setFilter("tematik-arsir", ["in", ["get", "slug"], ["literal", thematic.hatched ?? []]]);
    container.dataset.tematik = thematic.name;
  };
  return {
    set(value: Thematic | null) {
      thematic = value;
      draw();
    },
    draw,
  };
}
