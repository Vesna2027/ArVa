import { browseSkill } from "./browse.js";
import { emptyShopSkill } from "./emptyShop.js";
import { factsSkill } from "./facts.js";
import { followUpSkill } from "./followUp.js";
import { namedSkill } from "./named.js";

/**
 * Порядок важен: сначала follow-up, потом локальные факты.
 * Новый навык: файл в skills/ + строка в LOCAL_SKILLS (или FOLLOW_UP_SKILLS).
 */
export const FOLLOW_UP_SKILLS = [followUpSkill];

export const LOCAL_SKILLS = [emptyShopSkill, factsSkill, namedSkill, browseSkill];

function runSkillList(skills, ctx) {
  for (let index = 0; index < skills.length; index += 1) {
    const reply = skills[index](ctx);
    if (reply) return reply;
  }
  return "";
}

export function runFollowUpSkills(ctx) {
  return runSkillList(FOLLOW_UP_SKILLS, ctx);
}

export function runLocalSkills(ctx) {
  return runSkillList(LOCAL_SKILLS, ctx);
}
