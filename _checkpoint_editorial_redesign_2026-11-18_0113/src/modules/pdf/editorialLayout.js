/**
 * Раскладка журнального каталога: страницы по 1 / 2 / 3 товара.
 * Цель — ритм журнала без лишних страниц.
 */

function textLen(product) {
  const note = String(product && product.note || "").trim();
  const extra = String(product && product.extra || "").trim();
  const materials = String(product && product.materials || "").trim();
  return note.length + extra.length + materials.length;
}

function photoCount(product) {
  const photos = Array.isArray(product && product.pdfPhotos) ? product.pdfPhotos : [];
  return photos.filter(Boolean).length;
}

function hasUsablePhoto(product) {
  return photoCount(product) > 0;
}

/**
 * Соло уместно при длинном имени или длинном описании.
 * Доп. фото сами по себе не увеличивают число страниц — они показываются,
 * если товар уже попал на соло-страницу.
 */
export function prefersSoloPage(product) {
  if (!product) return false;
  if (!hasUsablePhoto(product)) return false;
  const name = String(product.name || "").trim();
  if (name.length >= 42) return true;
  if (textLen(product) >= 180) return true;
  return false;
}

/**
 * @param {object[]} products
 * @returns {{ kind: 1 | 2 | 3, items: object[] }[]}
 */
export function packEditorialProductPages(products) {
  const list = Array.isArray(products) ? products.filter(Boolean) : [];
  const pages = [];
  // Ритм: тройка → пара → соло → тройка… при нехватке — меньше.
  const rhythm = [3, 2, 1, 3, 2, 3, 1, 2];
  let i = 0;
  let step = 0;

  while (i < list.length) {
    const left = list.length - i;
    let want = rhythm[step % rhythm.length];
    step += 1;

    if (left === 1) want = 1;
    else if (left === 2) want = want === 1 && prefersSoloPage(list[i]) ? 1 : 2;

    const head = list[i];
    if (want >= 3 && left >= 3) {
      // Если первый явно «соло» — не прячем его в сетку из трёх.
      if (prefersSoloPage(head) && !prefersSoloPage(list[i + 1])) {
        pages.push({ kind: 1, items: [head] });
        i += 1;
        continue;
      }
      pages.push({ kind: 3, items: list.slice(i, i + 3) });
      i += 3;
      continue;
    }

    if (want === 1 || (prefersSoloPage(head) && left >= 1 && want !== 3)) {
      // Слабое фото → лучше компакт, если есть компания.
      if (!hasUsablePhoto(head) && left >= 3) {
        pages.push({ kind: 3, items: list.slice(i, i + 3) });
        i += 3;
        continue;
      }
      if (!hasUsablePhoto(head) && left >= 2) {
        pages.push({ kind: 2, items: list.slice(i, i + 2) });
        i += 2;
        continue;
      }
      pages.push({ kind: 1, items: [head] });
      i += 1;
      continue;
    }

    if (left >= 2) {
      pages.push({ kind: 2, items: list.slice(i, i + 2) });
      i += 2;
      continue;
    }

    pages.push({ kind: 1, items: [head] });
    i += 1;
  }

  return pages;
}

export function productShortDescription(product) {
  const note = String(product && product.note || "").trim();
  if (note) return note;
  const extra = String(product && product.extra || "").trim();
  return extra;
}

export function productMainPhoto(product) {
  const photos = Array.isArray(product && product.pdfPhotos) ? product.pdfPhotos : [];
  return photos.find(Boolean) || "";
}

export function productExtraPhotos(product) {
  const photos = Array.isArray(product && product.pdfPhotos) ? product.pdfPhotos : [];
  return photos.filter(Boolean).slice(1);
}
