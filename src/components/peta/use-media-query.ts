import { useCallback, useSyncExternalStore } from "react";

/**
 * Apakah media query cocok, diperbarui setiap kali hasilnya berubah. Di server, dan saat hidrasi, nilainya `serverValue`,
 * karena ukuran layar belum diketahui.
 */
export function useMediaQuery(query: string, serverValue: boolean): boolean {
  const subscribe = useCallback(
    (onChange: () => void) => {
      const list = matchMedia(query);
      list.addEventListener("change", onChange);
      return () => list.removeEventListener("change", onChange);
    },
    [query],
  );
  return useSyncExternalStore(subscribe, () => matchMedia(query).matches, () => serverValue);
}
