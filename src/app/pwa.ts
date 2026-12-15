/** vite-plugin-pwa の registerSW と同じ形（テストでは差し替える） */
export type RegisterSW = (options: {
  onNeedRefresh?: () => void;
  onOfflineReady?: () => void;
}) => (reloadPage?: boolean) => Promise<void>;

/**
 * P-02/P-05: Service Worker を登録し、新しいバージョンが待機したら onNeedRefresh に「更新する処理」を渡す
 */
export function setupPwa(
  register: RegisterSW,
  onNeedRefresh: (apply: () => Promise<void>) => void,
) {
  const update = register({
    onNeedRefresh: () => onNeedRefresh(() => update(true)),
  });
}
