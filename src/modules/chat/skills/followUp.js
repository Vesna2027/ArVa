import {
  answerTopic,
  arvaCanBuy,
  describe,
  namedProducts,
  plain,
  previousPiece,
  relatedProducts,
  topicOf
} from "../helpers.js";

/** Уточнение по ходу разговора. "" — нет локального ответа. */
export function followUpSkill({ text, history, all }) {
  const question = plain(text);
  if (question.length > 80) return "";
  const topic = topicOf(question);
  const list = all.filter(arvaCanBuy);
  const related = relatedProducts(question, list);
  if (topic && related.length) {
    return related.slice(0, 3).map((product) => answerTopic(product, topic, question)).join(" ");
  }
  const piece = previousPiece(history, all);
  if (topic && piece && !related.length) return answerTopic(piece, topic, question);
  if (!/детал|подробн|расскаж|еще|ещё|из чего|матер|размер|сколько|цена|фурнит|какой|какая|какие|натуральн|жемчуг/.test(question)) return "";
  if (/чокер|браслет|серьг|анклет|комплект|колье|уход|заказ|купить/.test(question)) return "";
  return piece ? describe(piece) : "";
}
