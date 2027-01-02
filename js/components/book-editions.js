/**
 * Robayer WealthLab: Book Editions
 * --------------------------------------------------
 * Small shared helpers for the library and the reading room, so both
 * describe a book the same way. Plain script; exposes
 * window.RobayerEditions.
 */
(function () {
  /* One book can be owned as a phone PDF, a print PDF and an EPUB. Each name
     says what the edition is for, so two PDFs never look the same. */
  function describe(asset) {
    const type = (asset.fileType || '').toUpperCase();
    if (type === 'EPUB') return { name: 'Comfortable reading', file: 'EPUB', hint: 'Text you can resize. Best on a phone.' };
    if (/mobile|phone/i.test(asset.displayName || '')) return { name: 'Phone PDF', file: 'Phone PDF', hint: 'The designed pages, sized for a phone.' };
    if (type === 'PDF') return { name: 'Print PDF', file: 'Print PDF', hint: 'The designed pages. Best on a computer.' };
    return { name: asset.displayName || type || 'File', file: asset.displayName || type || 'File', hint: '' };
  }

  /* On a phone, text that can be resized is the comfortable default; on a
     computer, the designed PDF pages are. */
  function preferred(assets) {
    const type = (asset) => (asset.fileType || '').toUpperCase();
    if (window.matchMedia('(max-width: 760px)').matches) {
      return assets.find((a) => type(a) === 'EPUB') || assets.find((a) => /mobile|phone/i.test(a.displayName || '')) || assets[0];
    }
    return assets.find((a) => type(a) === 'PDF' && !/mobile|phone/i.test(a.displayName || '')) || assets.find((a) => type(a) === 'PDF') || assets[0];
  }

  function readUrl(reference, asset) {
    return `/dashboard/read/?ref=${encodeURIComponent(reference)}&assetId=${encodeURIComponent(asset.assetId)}`;
  }

  /**
   * Full covers are over a megabyte each. assets/images/covers/ holds a small
   * copy named after the cover's own file id, so a cover replaced in the admin
   * panel simply has no small copy and the full one is used.
   */
  function showCover(img, coverUrl, onMissing) {
    const id = (coverUrl || '').match(/([0-9a-f]{8}-[0-9a-f-]{27})\.\w+$/i);
    const missing = () => {
      img.hidden = true;
      if (onMissing) onMissing();
    };
    if (!coverUrl) {
      missing();
      return;
    }
    img.onerror = () => {
      img.onerror = missing;
      img.src = coverUrl;
    };
    if (id) img.src = `/assets/images/covers/${id[1].toLowerCase()}.webp`;
    else img.src = coverUrl;
  }

  window.RobayerEditions = { describe, preferred, readUrl, showCover };
})();
