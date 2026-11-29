import { askModel, systemErrorText, wantsInstagram } from "./client.js";
import { runFollowUpSkills, runLocalSkills } from "./skills/registry.js";

/**
 * Единый вход консультанта: skills → локальный ответ → OpenAI.
 * @returns {{ role: string, text: string, instagram: boolean }}
 */
export async function runConsultant({ text, history, all, files, onDelta, signal }) {
  const ctx = { text, history, all, files: files || [] };
  const hasFiles = Boolean(files && files.length);

  let reply = "";
  // Attachments skip local skills — model must see the file content.
  if (!hasFiles) {
    reply = runFollowUpSkills(ctx);
    if (!reply) reply = runLocalSkills(ctx);
  }

  let role = "valentina";
  if (!reply) {
    try {
      const answer = await askModel(history, { onDelta, signal });
      if (answer && answer.ok && answer.text) {
        reply = answer.text;
      } else if (answer && answer.error === "aborted") {
        return { role: "system", text: "", instagram: false, aborted: true };
      } else {
        role = "system";
        // Pass through the real error (do not mask rate/key/timeout as "attachment").
        reply = systemErrorText((answer && answer.error) || "openai");
      }
    } catch (error) {
      role = "system";
      reply = systemErrorText((error && (error.message || error.name)) || "network");
    }
  }

  return {
    role,
    text: reply,
    instagram: role === "valentina" && wantsInstagram(text, reply)
  };
}
