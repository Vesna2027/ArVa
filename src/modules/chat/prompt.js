import { arvaCanBuy } from "../catalog/index.js";
import { productLine } from "./helpers.js";

/** Текст каталога для локального контекста (сервер собирает свой из БД). */
export function catalogText(list) {
  if (!list.length) return "Сейчас в магазине на сайте нет украшений.";
  const buyable = list.filter(arvaCanBuy);
  const rest = list.filter((product) => !buyable.includes(product));
  const parts = [];
  if (buyable.length) {
    parts.push("Можно купить сейчас:");
    parts.push(buyable.slice(0, 40).map(productLine).join("\n"));
  } else {
    parts.push("Свободных украшений сейчас нет.");
  }
  if (rest.length) {
    parts.push("Уже продано или в брони (не предлагай купить):");
    parts.push(rest.slice(0, 20).map(productLine).join("\n"));
  }
  return parts.join("\n");
}
