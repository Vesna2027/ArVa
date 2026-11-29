import { arvaCanBuy, describe, namedProducts, plain } from "../helpers.js";

/** Ответ по названию украшения. */
export function namedSkill({ text, all }) {
  const list = all.filter(arvaCanBuy);
  if (!list.length) return "";
  const question = plain(text);
  const named = namedProducts(question, list);
  if (named.length === 1) return describe(named[0]);
  if (named.length > 1) return named.slice(0, 2).map(describe).join(" ");
  return "";
}
