import {
  arvaCanBuy,
  arvaCategoryOf,
  arvaFormatPrice,
  arvaProductTitle,
  arvaStockLabel
} from "../catalog/index.js";

export function plain(value) {
  return String(value || "").toLowerCase().replace(/ё/g, "е").replace(/[«»"'`]/g, "");
}

/** Грубый стем для русских названий украшений (симфонии → симфон). */
export function stemRu(word) {
  const value = plain(word);
  if (value.length < 4) return value;
  const endings = [
    "иями", "ями", "ами", "ией", "иею", "ью", "иям", "иях",
    "ия", "ии", "ие", "ию", "ий",
    "ого", "ему", "ыми", "ими",
    "ой", "ей", "ом", "ем", "ам", "ям", "ах", "ях", "ов", "ев",
    "ые", "ие", "ых", "их", "ую", "юю",
    "ая", "яя", "ое", "ее",
    "ы", "и", "а", "я", "у", "ю", "е", "о"
  ];
  for (let index = 0; index < endings.length; index += 1) {
    const end = endings[index];
    if (value.length - end.length >= 4 && value.endsWith(end)) {
      return value.slice(0, -end.length);
    }
  }
  return value;
}

export function wordsMatch(a, b) {
  const left = plain(a);
  const right = plain(b);
  if (!left || !right) return false;
  if (left === right) return true;
  if (left.length >= 4 && right.length >= 4 && (left.includes(right) || right.includes(left))) return true;
  const stemA = stemRu(left);
  const stemB = stemRu(right);
  if (stemA === stemB) return true;
  if (stemA.length >= 4 && stemB.length >= 4 && (stemA.startsWith(stemB) || stemB.startsWith(stemA))) return true;
  return false;
}

export function priceOf(product) {
  return arvaFormatPrice(product.price, product.currency);
}

export function sizeOf(product) {
  return String((product && (product.fit || product.size)) || "").trim();
}

export function sizeLabel(product) {
  const size = sizeOf(product);
  if (!size) return "";
  return /см|cm/i.test(size) ? size : size + " см";
}

export function pieceLine(product) {
  const price = priceOf(product);
  return price ? product.name + " — " + price : product.name;
}

export function productTitle(product) {
  return arvaProductTitle(product) || product.name || "";
}

export function topicOf(question) {
  const q = plain(question);
  // Care / storage questions are not "materials" catalog facts.
  if (/беречь|ухаж|хран|чистить|мыть|как ухаж/.test(q)) return "";
  if (/размер|длин[аыуе]|обхват|\bсм\b/.test(q)) return "size";
  if (/цен[аыуе]|стоит|стоим|сколько стоит/.test(q)) return "price";
  if (/натуральн|жемчуг|перламутр|майорк|камен|матер|из чего/.test(q)) return "materials";
  if (/фурнит/.test(q)) return "fittings";
  if (/комплектац|что входит|в комплект/.test(q)) return "kit";
  return "";
}

export function productLine(product) {
  const category = arvaCategoryOf(product);
  const avail = arvaStockLabel(product);
  const size = sizeLabel(product);
  const meta = [category, product.sku, priceOf(product), size ? "размер " + size : "", avail].filter(Boolean).join(", ");
  const details = ["materials", "fittings", "kit", "making", "extra", "note"]
    .map((key) => String(product[key] || "").trim())
    .filter((value) => value && value.length < 300);
  return "- " + product.name + (meta ? " (" + meta + ")" : "") + (details.length ? ". " + details.join(". ") : "");
}

export function answerPearl(product, question) {
  const title = productTitle(product);
  const materials = String(product.materials || "").trim();
  const hay = plain([materials, product.note, product.fittings, product.extra].join(" "));
  const asksNatural = /натуральн/.test(question);
  if (asksNatural) {
    if (/натуральн/.test(hay) && /жемчуг/.test(hay)) {
      return "Да, в «" + title + "» — натуральный жемчуг.";
    }
    if (/майорк/.test(hay)) {
      return "В «" + title + "» жемчуг Майорка — это не натуральный жемчуг. В карточке: " + materials + ".";
    }
    if (/перламутр/.test(hay) && !/жемчуг/.test(hay)) {
      return "В «" + title + "» перламутр, не жемчуг. Материалы: " + materials + ".";
    }
    if (/жемчуг/.test(hay)) {
      return "В «" + title + "» указан жемчуг: " + materials + ". В карточке не написано, что он натуральный.";
    }
    if (materials) return "В «" + title + "» материалы: " + materials + ". Натурального жемчуга в описании нет.";
    return "Для «" + title + "» материалы пока не указаны — не могу подтвердить натуральный жемчуг.";
  }
  if (materials) return title + " — материалы: " + materials + ".";
  return "Для «" + title + "» материалы пока не указаны.";
}

export function answerTopic(product, topic, question) {
  const title = productTitle(product);
  const q = plain(question || "");
  if (topic === "size") {
    const size = sizeLabel(product);
    if (size) return title + " — " + size + ".";
    return "Для «" + title + "» размер пока не указан. Напишите мне — уточню.";
  }
  if (topic === "price") return pieceLine(product) + ".";
  if (topic === "materials") {
    if (/натуральн|жемчуг|перламутр|майорк/.test(q)) return answerPearl(product, q);
    const value = String(product.materials || "").trim();
    return value ? title + " — материалы: " + value + "." : "Для «" + title + "» материалы пока не указаны.";
  }
  if (topic === "fittings") {
    const value = String(product.fittings || "").trim();
    return value ? title + " — фурнитура: " + value + "." : "Для «" + title + "» фурнитура пока не указана.";
  }
  if (topic === "kit") {
    const value = String(product.kit || "").trim();
    return value ? title + " — в комплекте: " + value + "." : "Для «" + title + "» комплектация пока не указана.";
  }
  return "";
}

export function namedProducts(question, list) {
  const skip = ["чокер", "чокеры", "браслет", "браслеты", "серьги", "серьга", "комплект", "комплекты", "колье", "анклет", "анклеты"];
  const qWords = plain(question).split(/[^a-zа-я0-9]+/i).filter(Boolean);
  return list.filter((product) => {
    const name = plain(product.name);
    if (!name) return false;
    if (question.includes(name)) return true;
    const words = name.split(/[^a-zа-я0-9]+/i).filter((word) => word.length > 3 && !skip.includes(word));
    if (!words.length) return false;
    const hits = words.filter((word) =>
      question.includes(word) || qWords.some((token) => wordsMatch(word, token))
    );
    return words.length === 1 ? hits.length === 1 : hits.length >= 2;
  });
}

export function categoryProducts(question, list) {
  const hints = [
    { keys: ["чокер", "чокеры"], match: ["чокер"] },
    { keys: ["браслет", "браслеты"], match: ["браслет"] },
    { keys: ["серьг"], match: ["серьг"] },
    { keys: ["комплект"], match: ["комплект"] },
    { keys: ["колье"], match: ["колье"] },
    { keys: ["анклет"], match: ["анклет"] }
  ];
  const wanted = hints.filter((item) => item.keys.some((key) => question.includes(key)));
  if (!wanted.length) return [];
  const matched = list.filter((product) => {
    const hay = plain([product.name, product.category, product.kit].join(" "));
    return wanted.some((item) => item.match.some((key) => hay.includes(key)));
  });
  if (/серьг/.test(question)) {
    const onlyEarrings = matched.filter((product) => plain(product.category).includes("серьг"));
    if (onlyEarrings.length) return onlyEarrings;
  }
  return matched;
}

export function relatedProducts(question, list) {
  const named = namedProducts(question, list);
  if (named.length) return named;
  return categoryProducts(question, list);
}

export function describe(product) {
  const parts = [pieceLine(product) + "."];
  const category = arvaCategoryOf(product);
  if (category) parts.push("Это " + String(category).toLowerCase() + ".");
  if (product.materials) parts.push("Материалы: " + product.materials + ".");
  if (product.fittings) parts.push("Фурнитура: " + product.fittings + ".");
  if (product.kit) parts.push("В комплекте: " + product.kit + ".");
  if (product.note) parts.push(product.note);
  const size = sizeLabel(product);
  if (size) parts.push("Размер: " + size + ".");
  parts.push(arvaStockLabel(product) + ".");
  return parts.join(" ");
}

export function previousPiece(history, list) {
  const earlier = history.slice(0, -1).slice().reverse();
  for (let index = 0; index < earlier.length; index += 1) {
    const text = plain(earlier[index].text);
    const named = namedProducts(text, list);
    if (named.length === 1) return named[0];
    const mentioned = list.filter((product) => text.includes(plain(product.name)));
    if (mentioned.length === 1) return mentioned[0];
  }
  return null;
}

export { arvaCanBuy };
