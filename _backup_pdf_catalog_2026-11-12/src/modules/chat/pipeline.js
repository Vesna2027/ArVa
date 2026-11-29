import { askModel, systemErrorText, wantsInstagram } from "./client.js";
import { runFollowUpSkills, runLocalSkills } from "./skills/registry.js";

/**
 * Единый вход консультанта: skills → локальный ответ → OpenAI.
 * @returns {{ role: string, text: string, instagram: boolean }}
 */
export async function runConsultant({ text, history, all, files }) {
  const ctx = { text, history, all, files: files || [] };
  const hasFiles = Boolean(files && files.length);

  let reply = "";
  if (!hasFiles) {
    reply = runFollowUpSkills(ctx);
    if (!reply) reply = runLocalSkills(ctx);
  }

  let role = "valentina";
  if (!reply) {
    try {
      const answer = await askModel(history);
      if (answer && answer.ok && answer.text) {
        reply = answer.text;
      } else {
        role = "system";
        reply = systemErrorText(hasFiles ? "вложение" : (answer && answer.error) || "openai");
      }
    } catch {
      role = "system";
      reply = systemErrorText(hasFiles ? "вложение" : "network");
    }
  }

  return {
    role,
    text: reply,
    instagram: role === "valentina" && wantsInstagram(text, reply)
  };
}
