import {
  arvaCanBuy,
  categoryProducts,
  describe,
  namedProducts,
  pieceLine,
  plain
} from "../helpers.js";

/** Наличие, заказ, просмотр категории и уточнения. */
export function browseSkill({ text, all }) {
  const list = all.filter(arvaCanBuy);
  if (!list.length) return "";
  const question = plain(text);
  const named = namedProducts(question, list);
  const byCategory = categoryProducts(question, list);
  const browsing = /что есть|покаж|ассортимент|какие есть|что посовету|подбер|ищу|хочу/.test(question);
  const pool = byCategory.length
    ? byCategory
    : browsing
      ? list.filter((product) => {
          const hints = ["чокер", "браслет", "серьг", "анклет", "комплект", "колье", "жемчуг", "камн"];
          const wanted = hints.filter((hint) => question.includes(hint));
          if (!wanted.length) return false;
          const hay = plain([product.name, product.category, product.materials, product.note, product.fittings].join(" "));
          return wanted.some((hint) => hay.includes(hint));
        })
      : [];
  const picks = (pool.length ? pool : list).slice(0, 3).map(pieceLine);

  // Purchase intent only — avoid "беречь", "отследить заказ", "доставка заказа".
  const wantsBuy =
    /купить|оформи|оформл|хочу заказ|сделать заказ|оформить заказ|взять|я беру|беру это|заказать/.test(question) &&
    !/беречь|ухаж|хран|отслед|доставк|когда (прид|приед)|статус заказ/.test(question);
  if (wantsBuy) {
    const chosen = pool[0] || named[0] || list[0];
    return (
      "Могу подсказать по " +
      pieceLine(chosen) +
      ". Оформите заказ на сайте: корзина, имя и телефон. Или напишите в Instagram @arva_jewelry."
    );
  }
  if (/налич|что есть|покаж|ассортимент/.test(question)) {
    const more = list.length > 3 ? " Ещё есть в магазине на сайте." : "";
    return "Сейчас на руках: " + list.slice(0, 3).map(pieceLine).join(", ") + "." + more;
  }
  if (browsing && pool.length) return "Из этого смотрю " + picks.join(", ") + ".";
  if (/почему|одно и то|повторя/.test(question)) {
    return "Напишите название украшения — расскажу именно про него: из чего оно и сколько стоит.";
  }
  if (byCategory.length === 1) return describe(byCategory[0]);
  if (byCategory.length > 1) {
    return "Есть несколько вариантов: " + byCategory.slice(0, 3).map((product) => product.name).join(", ") + ". Про какое рассказать подробнее?";
  }
  return "";
}
