import { ARVA_INSTAGRAM } from "../../core/brand.js";
import { askModel, cleanAnswer, ensureChatSession, systemErrorText, wantsInstagram } from "./client.js";
import { CHAT_MAX_BYTES, CHAT_MAX_FILES, readAttachment } from "./attachments.js";
import { parseAttachment } from "./parse/index.js";
import { catalogText } from "./prompt.js";
import { runConsultant } from "./pipeline.js";
import { runFollowUpSkills, runLocalSkills } from "./skills/registry.js";

export const CHAT_INSTAGRAM = ARVA_INSTAGRAM;

export const CHAT_GREETING = {
  role: "valentina",
  text: "Привет. Я Валентина. Напишите, что ищете — посмотрю, что сейчас есть, и помогу выбрать."
};

export {
  askModel,
  catalogText,
  cleanAnswer,
  ensureChatSession,
  CHAT_MAX_BYTES,
  CHAT_MAX_FILES,
  parseAttachment,
  readAttachment,
  runConsultant,
  systemErrorText,
  wantsInstagram
};

/** Совместимость со старым API ChatWidget / тестов. */
export function followUp(text, history, all) {
  return runFollowUpSkills({ text, history, all });
}

export function localReply(text, all) {
  return runLocalSkills({ text, history: [], all });
}
