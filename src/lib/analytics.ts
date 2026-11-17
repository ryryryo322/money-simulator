declare global {
  interface Window {
    gtag?: (...args: unknown[]) => void;
  }
}

function isProductionAnalyticsEnabled() {
  return typeof window !== "undefined" && window.location.hostname === "r-tool-lab.jp" && typeof window.gtag === "function";
}

export function trackCrossLinkClick(sourcePath: string, destinationPath: string) {
  if (!isProductionAnalyticsEnabled()) return;

  window.gtag!("event", "cross_link_click", {
    source_page: sourcePath,
    destination_page: destinationPath,
  });
}
