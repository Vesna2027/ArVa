import {
  answerTopic,
  arvaCanBuy,
  plain,
  relatedProducts,
  topicOf
} from "../helpers.js";

/** Цена, размер, материалы и другие факты по каталогу. */
export function factsSkill({ text, all }) {
  const list = all.filter(arvaCanBuy);
  if (!list.length) return "";
  const question = plain(text);
  const topic = topicOf(question);
  if (!topic) return "";
  const picks = relatedProducts(question, list);
  if (picks.length === 1) return answerTopic(picks[0], topic, question);
  if (picks.length > 1) return picks.slice(0, 3).map((product) => answerTopic(product, topic, question)).join(" ");
  if (list.length === 1) return answerTopic(list[0], topic, question);
  if (topic === "size") return "Напишите, про какой чокер, браслет или комплект — скажу размер.";
  if (topic === "materials") return "Напишите название украшения — скажу, из чего оно и натуральный ли там жемчуг.";
  return "";
}
