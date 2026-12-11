/* Batch 655 — the shared wait for the split build's data gate.
   The single build has its data inline, so these calls are no-ops there. No assertion is changed. */
export async function waitForData(page) {
  try {
    await page.evaluate(async () => {
      if (window.__dataReady) { try { await window.__dataReady; } catch (e) {} }
    });
  } catch (e) { /* the page may be mid-navigation */ }
}

/* Wrap page.goto so every navigation in an existing suite waits for __dataReady before the suite reads the DOM. */
export function autoWait(page) {
  if (page.__autoWaitInstalled) return page;
  page.__autoWaitInstalled = true;
  const goto = page.goto.bind(page);
  page.goto = async (...args) => { const r = await goto(...args); await waitForData(page); return r; };
  return page;
}
