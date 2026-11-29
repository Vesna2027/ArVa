/**
 * Offline smoke checks for chat client/skills (no OpenAI, no live server).
 * Run: node scripts/chat-smoke.mjs
 */
import assert from "node:assert/strict";

// catalog hydrate touches window/fetch at import time — stub for Node.
globalThis.window = globalThis;
globalThis.localStorage = {
  _d: Object.create(null),
  getItem(k) {
    return Object.prototype.hasOwnProperty.call(this._d, k) ? this._d[k] : null;
  },
  setItem(k, v) {
    this._d[k] = String(v);
  },
  removeItem(k) {
    delete this._d[k];
  }
};
globalThis.sessionStorage = globalThis.localStorage;
globalThis.fetch = async () => ({
  ok: false,
  status: 503,
  json: async () => ({})
});

const {
  cleanAnswer,
  modelContent,
  readSseReply,
  systemErrorText,
  wantsInstagram
} = await import("../src/modules/chat/client.js");

function mockSseResponse(chunks) {
  const encoder = new TextEncoder();
  let index = 0;
  return {
    body: {
      getReader() {
        return {
          async read() {
            if (index >= chunks.length) return { done: true, value: undefined };
            const value = encoder.encode(chunks[index]);
            index += 1;
            return { done: false, value };
          }
        };
      }
    }
  };
}
const { runLocalSkills, runFollowUpSkills } = await import("../src/modules/chat/skills/registry.js");
const { CHAT_TEXT_LIMIT } = await import("../src/modules/chat/parse/util.js");

let failed = 0;
async function check(name, fn) {
  try {
    await fn();
    console.log("OK  " + name);
  } catch (error) {
    failed += 1;
    console.error("FAIL " + name + ": " + (error && error.message ? error.message : error));
  }
}

await check("cleanAnswer keeps Russian", () => {
  assert.equal(cleanAnswer("Привет, это чокер из жемчуга."), "Привет, это чокер из жемчуга.");
});

await check("cleanAnswer keeps short Russian", () => {
  assert.equal(cleanAnswer("Да."), "Да.");
  assert.equal(cleanAnswer("45 см."), "45 см.");
  assert.equal(cleanAnswer("Нет"), "Нет");
});

await check("cleanAnswer drops latin-only spam", () => {
  assert.equal(cleanAnswer("Hello world test"), "");
});

await check("cleanAnswer drops latin spam with one cyrillic", () => {
  assert.equal(cleanAnswer("Hello world spam test а more text here"), "");
});

await check("systemErrorText day", () => {
  assert.match(systemErrorText("day"), /Дневной лимит/);
});

await check("systemErrorText session", () => {
  assert.match(systemErrorText("session"), /Обновите страницу/);
});

await check("wantsInstagram on order intent", () => {
  assert.equal(wantsInstagram("хочу заказать", "ок"), true);
});

await check("modelContent data image only", () => {
  const content = modelContent(
    {
      text: "что это?",
      files: [
        { kind: "image", data: "data:image/jpeg;base64,xx" },
        { kind: "image", data: "https://evil.example/x.png" }
      ]
    },
    true
  );
  assert.ok(Array.isArray(content));
  const urls = content.filter((part) => part.type === "image_url").map((part) => part.image_url.url);
  assert.deepEqual(urls, ["data:image/jpeg;base64,xx"]);
});

await check("CHAT_TEXT_LIMIT aligned with server", () => {
  assert.equal(CHAT_TEXT_LIMIT, 4000);
});

await check("local skills empty shop", () => {
  const reply = runLocalSkills({ text: "что есть в наличии", history: [], all: [] });
  assert.ok(typeof reply === "string");
});

await check("browse skill ignores care / track-order phrasing", () => {
  const all = [
    {
      id: "1",
      name: "Чокер Вуаль Соблазна",
      price: 15000,
      currency: "KZT",
      category: "чокеры",
      materials: "жемчуг",
      status: "available",
      stock: 1
    }
  ];
  const care = runLocalSkills({ text: "как беречь украшение", history: [], all });
  assert.ok(!/отлож|корзина|оформите заказ|материалы:/i.test(care || ""), "care must not trigger buy/materials: " + care);
  const pearlCare = runLocalSkills({ text: "как ухаживать за жемчугом", history: [], all });
  assert.ok(!/материалы:/i.test(pearlCare || ""), "pearl care must not become materials fact: " + pearlCare);
  const track = runLocalSkills({ text: "как отследить мой заказ", history: [], all });
  assert.ok(!/отлож|корзина|оформите заказ/i.test(track || ""), "track must not trigger buy skill: " + track);
});

await check("browse skill answers buy intent", () => {
  const all = [
    {
      id: "1",
      name: "Чокер Вуаль Соблазна",
      price: 15000,
      currency: "KZT",
      category: "чокеры",
      materials: "жемчуг",
      status: "available",
      stock: 1
    }
  ];
  const buy = runLocalSkills({ text: "хочу купить чокер", history: [], all });
  assert.match(buy || "", /корзина|Instagram/i);
});

await check("follow-up skills return string", () => {
  const reply = runFollowUpSkills({
    text: "а размер?",
    history: [{ role: "valentina", text: "Чокер Симфония Нежности — 45 см." }],
    all: []
  });
  assert.ok(typeof reply === "string");
});

await check("SSE requires done event", async () => {
  const truncated = await readSseReply(
    mockSseResponse(['data: {"delta":"Привет"}\n\n']),
    null
  );
  assert.equal(truncated.ok, false);
  assert.equal(truncated.error, "network");

  const complete = await readSseReply(
    mockSseResponse([
      'data: {"delta":"Привет"}\n\n',
      'data: {"done":true,"reply":"Привет"}\n\n'
    ]),
    null
  );
  assert.equal(complete.ok, true);
  assert.equal(complete.text, "Привет");

  // Final done without trailing blank line must still count.
  const tailed = await readSseReply(
    mockSseResponse(['data: {"delta":"Ок"}\n\ndata: {"done":true,"reply":"Ок"}']),
    null
  );
  assert.equal(tailed.ok, true);
  assert.equal(tailed.text, "Ок");
});

if (failed) {
  console.error("\nchat-smoke: " + failed + " failed");
  process.exit(1);
}
console.log("\nchat-smoke: all passed");
process.exit(0);
