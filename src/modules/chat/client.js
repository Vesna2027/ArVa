/** Клиент OpenAI через POST /api/chat. System prompt собирает только сервер. */

const SESSION_KEY = "arva-chat-session";
let sessionMemory = { token: "", expiresAt: 0 };

function readStoredSession() {
  try {
    const raw = JSON.parse(sessionStorage.getItem(SESSION_KEY) || "null");
    if (raw && raw.token && raw.expiresAt) return raw;
  } catch {
    /* ignore */
  }
  return null;
}

function writeStoredSession(token, expiresIn) {
  const expiresAt = Date.now() + Math.max(60, Number(expiresIn) || 900) * 1000;
  sessionMemory = { token, expiresAt };
  try {
    sessionStorage.setItem(SESSION_KEY, JSON.stringify(sessionMemory));
  } catch {
    /* private mode */
  }
  return sessionMemory;
}

export async function ensureChatSession(force) {
  const now = Date.now();
  if (!force) {
    const cached = sessionMemory.token ? sessionMemory : readStoredSession();
    if (cached && cached.token && cached.expiresAt > now + 30000) {
      sessionMemory = cached;
      return cached.token;
    }
  }
  const response = await fetch("/api/chat/session", {
    method: "GET",
    headers: { Accept: "application/json" },
    cache: "no-store"
  });
  const data = await response.json().catch(() => null);
  if (!response.ok || !data || !data.token) {
    throw new Error((data && (data.message || data.error)) || "session");
  }
  return writeStoredSession(data.token, data.expiresIn).token;
}

export function cleanAnswer(text) {
  const value = String(text || "").replace(/\*\*/g, "").replace(/`/g, "").trim();
  if (!value) return "";
  const cyr = (value.match(/[А-Яа-яЁё]/g) || []).length;
  const letters = (value.match(/[A-Za-zА-Яа-яЁё]/g) || []).length;
  // Short Russian replies are valid ("Да.", "45 см.", "Нет").
  if (cyr >= 1 && value.length <= 24) return value;
  if (cyr >= 3 && value.length <= 80 && cyr * 2 >= letters) return value;
  if (cyr >= 6) return value;
  if (letters >= 8 && cyr >= 2) return value;
  return "";
}

export function systemErrorText(error) {
  const raw = String(error || "").toLowerCase();
  if (/session|origin|сессия|отклон/.test(raw)) {
    return "Обновите страницу и напишите ещё раз. Если не поможет — Instagram @arva_jewelry.";
  }
  if (/day|дневн/.test(raw)) {
    return "Дневной лимит консультанта исчерпан. Напишите мне в Instagram @arva_jewelry.";
  }
  // Billing/quota before generic 429 "wait a minute".
  if (/402|quota|billing|оплат|квот|insufficient/.test(raw)) {
    return "Консультант временно недоступен. Напишите мне в Instagram @arva_jewelry.";
  }
  if (/429|лимит|rate|pause|пауз/.test(raw)) {
    return "Сейчас слишком много запросов. Подождите минуту и напишите ещё раз.";
  }
  if (/401|ключ|api key|auth|no_key|недоступен/.test(raw)) {
    return "Консультант временно недоступен. Напишите мне в Instagram @arva_jewelry.";
  }
  if (/aborted/.test(raw)) {
    return "Запрос отменён.";
  }
  if (/связ|сервер|abort|network|failed to fetch|timeout/.test(raw)) {
    return "Не получилось связаться с консультантом. Проверьте, что сайт открыт через сервер, и попробуйте ещё раз.";
  }
  if (/вложен|файл|фото|pdf|docx/.test(raw)) {
    return "Не получилось прочитать вложение. Пришлите фото или короткий текст.";
  }
  return "Сейчас не могу ответить. Попробуйте ещё раз или напишите в Instagram @arva_jewelry.";
}

export function wantsInstagram(text, reply) {
  return /заказ|купить|оформи|instagram|инстаграм|напишите в instagram/i.test(text + " " + reply);
}

/**
 * Собирает content для OpenAI из сообщения + распарсенных вложений ядра parse/.
 * Картинки → image_url; всё с text (pdf/docx/txt/…) → отдельные text-parts.
 */
export function modelContent(message, keepFiles) {
  const files = keepFiles
    ? (message.files || []).filter(
        (file) =>
          (file.kind === "image" && (file.data || file.preview)) || file.text
      )
    : [];
  if (!files.length) return message.text || "";
  const hasImage = files.some((file) => file.kind === "image" && (file.data || file.preview));
  const parts = [
    {
      type: "text",
      text:
        message.text ||
        (hasImage
          ? "Клиент приложил фото. Опиши, что видишь на изображении, и ответь по нему."
          : "Клиент приложил вложение. Ответь по его содержимому (извлечённому тексту).")
    }
  ];
  files.forEach((file) => {
    if (file.kind === "image") {
      const url = file.data || file.preview || "";
      if (url && /^data:image\//i.test(url)) {
        parts.push({ type: "image_url", image_url: { url } });
      }
    }
    if (file.text) {
      parts.push({ type: "text", text: String(file.text) });
    }
  });
  return parts;
}

/** Exported for smoke tests — production uses askModel. */
export async function readSseReply(response, onDelta) {
  if (!response.body || !response.body.getReader) {
    const data = await response.json().catch(() => null);
    if (data && data.reply) return { ok: true, text: data.reply };
    return { ok: false, error: (data && (data.message || data.error)) || "stream" };
  }
  const reader = response.body.getReader();
  const decoder = new TextDecoder("utf-8");
  let buffer = "";
  let full = "";
  let error = "";
  let gotDone = false;

  const applyEvent = (raw) => {
    if (!raw || raw === "[DONE]") return;
    let data = null;
    try {
      data = JSON.parse(raw);
    } catch {
      return;
    }
    if (data.error) {
      error = String(data.message || data.error);
      return;
    }
    if (data.delta) {
      full += String(data.delta);
      if (typeof onDelta === "function") onDelta(full);
    }
    if (data.done) {
      gotDone = true;
      if (data.reply) {
        full = String(data.reply);
        if (typeof onDelta === "function") onDelta(full);
      }
    }
  };

  const drainBuffer = (flushTail) => {
    const chunks = buffer.split("\n\n");
    if (!flushTail) {
      buffer = chunks.pop() || "";
    } else {
      buffer = "";
    }
    for (const chunk of chunks) {
      if (!chunk || !chunk.trim()) continue;
      const line = chunk
        .split("\n")
        .map((part) => part.trim())
        .find((part) => part.startsWith("data:"));
      if (!line) continue;
      applyEvent(line.slice(5).trim());
    }
  };

  while (true) {
    const { done, value } = await reader.read();
    if (done) break;
    buffer += decoder.decode(value, { stream: true });
    drainBuffer(false);
  }
  buffer += decoder.decode();
  drainBuffer(true);

  if (error) return { ok: false, error };
  // Truncated streams (no final done) must not look like a finished answer.
  if (!gotDone) {
    if (!full.trim()) return { ok: false, error: "empty_reply" };
    return { ok: false, error: "network" };
  }
  if (!full.trim()) return { ok: false, error: "empty_reply" };
  return { ok: true, text: full };
}

/** POST /api/chat. Возвращает { ok, text } или { ok: false, error }. */
export async function askModel(history, options) {
  const onDelta = options && options.onDelta;
  const outerSignal = options && options.signal;
  const useStream = !(options && options.stream === false);
  let lastUser = -1;
  history.forEach((message, index) => {
    if (message.role === "user") lastUser = index;
  });
  const payload = history.map((message, index) => ({
    role: message.role === "user" ? "user" : "assistant",
    content: modelContent(message, index === lastUser)
  }));
  const hasFile = lastUser >= 0 && (history[lastUser].files || []).some((file) => file.data || file.text);
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), hasFile ? 48000 : 45000);
  const onOuterAbort = () => controller.abort();
  if (outerSignal) {
    if (outerSignal.aborted) {
      clearTimeout(timer);
      return { ok: false, error: "aborted" };
    }
    outerSignal.addEventListener("abort", onOuterAbort, { once: true });
  }

  async function postOnce(token) {
    const response = await fetch("/api/chat", {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        "X-Arva-Chat": token
      },
      body: JSON.stringify({ messages: payload, stream: useStream }),
      signal: controller.signal
    });
    return response;
  }

  try {
    let token = await ensureChatSession(false);
    let response = await postOnce(token);
    if (response.status === 401) {
      token = await ensureChatSession(true);
      response = await postOnce(token);
    }

    if (useStream && response.ok && /event-stream/i.test(response.headers.get("content-type") || "")) {
      const streamed = await readSseReply(response, onDelta);
      if (streamed.ok) {
        const text = cleanAnswer(streamed.text);
        if (text) return { ok: true, text };
        return { ok: false, error: "empty_reply" };
      }
      return streamed;
    }

    const data = await response.json().catch(() => null);
    if (data && data.reply) {
      const text = cleanAnswer(data.reply);
      if (text) return { ok: true, text };
      return { ok: false, error: "empty_reply" };
    }
    if (response.status === 429) {
      return { ok: false, error: String((data && data.error) || "429") };
    }
    if (response.status === 403) return { ok: false, error: "origin" };
    if (response.status === 401) return { ok: false, error: "session" };
    if (data && (data.message || data.error)) {
      return { ok: false, error: String(data.message || data.error || response.status) };
    }
    return { ok: false, error: "http_" + response.status };
  } catch (error) {
    if (error && error.name === "AbortError") {
      return { ok: false, error: outerSignal && outerSignal.aborted ? "aborted" : "timeout" };
    }
    return { ok: false, error: "network" };
  } finally {
    clearTimeout(timer);
    if (outerSignal) outerSignal.removeEventListener("abort", onOuterAbort);
  }
}
