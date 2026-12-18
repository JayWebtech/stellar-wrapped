import { domToBlob } from "modern-screenshot";

export type ShareResult = "shared" | "downloaded" | "cancelled" | "failed";

/**
 * Render a node to PNG, then share it through the system sheet (falling back to a download) or just download it.
 * Nodes marked data-share-ignore are left out.
 */
export async function shareNode(
  node: HTMLElement,
  filename: string,
  backgroundColor: string,
  mode: "share" | "download" = "share",
): Promise<ShareResult> {
  let blob: Blob | null;
  try {
    blob = await domToBlob(node, {
      scale: 2,
      backgroundColor,
      type: "image/png",
      // The on-screen frame is a rounded card; the saved image should be a plain full-bleed rectangle.
      style: { borderRadius: "0", boxShadow: "none" },
      filter: (n) => !(n instanceof HTMLElement && n.dataset.shareIgnore !== undefined),
    });
  } catch {
    return "failed";
  }
  if (!blob) return "failed";

  const file = new File([blob], filename, { type: "image/png" });
  if (mode === "share" && navigator.canShare?.({ files: [file] })) {
    try {
      await navigator.share({ files: [file], title: "My Stellar Wrapped 2026" });
      return "shared";
    } catch (e) {
      if ((e as Error).name === "AbortError") return "cancelled";
      // Share needs a fresh tap on some browsers; fall back to a download.
    }
  }
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = filename;
  a.click();
  setTimeout(() => URL.revokeObjectURL(url), 2000);
  return "downloaded";
}
