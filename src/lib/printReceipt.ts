/**
 * Prints one element on its own.
 *
 * window.print() prints the whole page, and the fixed-position overlays repeat on every
 * printed page. Instead, this copies the element and the page's stylesheets into a hidden
 * frame and prints only that frame.
 */
export function printReceipt(area: HTMLElement | null): void {
  if (!area || typeof document === 'undefined') return;

  const clone = area.cloneNode(true) as HTMLElement;
  clone.querySelectorAll('.no-print').forEach((node) => node.remove());

  const frame = document.createElement('iframe');
  frame.setAttribute('aria-hidden', 'true');
  Object.assign(frame.style, {
    position: 'fixed',
    right: '0',
    bottom: '0',
    width: '0',
    height: '0',
    border: '0',
  });
  document.body.appendChild(frame);

  const doc = frame.contentDocument;
  const win = frame.contentWindow;
  if (!doc || !win) {
    frame.remove();
    return;
  }

  const styles = Array.from(
    document.querySelectorAll('link[rel="stylesheet"], style')
  )
    .map((node) => node.outerHTML)
    .join('');

  doc.open();
  doc.write(`<!doctype html><html><head><meta charset="utf-8"><title>Receipt</title>${styles}
<style>
  @page { margin: 12mm; }
  html, body { background: #ffffff; margin: 0; padding: 0; }
  body { padding: 8px; }
</style></head><body>${clone.outerHTML}</body></html>`);
  doc.close();

  const cleanup = () => frame.remove();
  win.onafterprint = cleanup;
  // Give the copied fonts and styles a moment to apply before the print dialog opens.
  window.setTimeout(() => {
    win.focus();
    win.print();
    window.setTimeout(cleanup, 60000);
  }, 400);
}
