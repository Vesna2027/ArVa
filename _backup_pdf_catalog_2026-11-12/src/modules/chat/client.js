/** Клиент OpenAI через POST /api/chat. System prompt собирает только сервер. */

export function cleanAnswer(text) {
  const value = String(text || "").replace(/\*\*/g, "").replace(/`/g, "").trim();
  if (value.length < 3) return "";
  const cyr = (value.match(/[А-Яа-яЁё]/g) || []).length;
  const letters = (value.match(/[A-Za-zА-Яа-яЁё]/g) || []).length;
  if (cyr >= 6) return value;
  if (letters >= 8 && cyr >= 2) return value;
  if (cyr >= 3 && value.length <= 80) return value;
  return "";
}

export function systemErrorText(error) {
  const raw = String(error || "").toLowerCase();
  if (/429|лимит|rate|pause|пауз/.test(raw)) {
    return "Сейчас слишком много запросов. Подождите минуту и напишите ещё раз.";
  }
  if (/401|ключ|api key|auth/.test(raw)) {
    return "Консультант временно недоступен. Напишите мне в Instagram @arva_jewelry.";
  }
  if (/402|quota|billing|оплат|квот/.test(raw)) {
    return "Консультант временно недоступен. Напишите мне в Instagram @arva_jewelry.";
  }
  if (/связ|сервер|abort|network|failed to fetch|timeout/.test(raw)) {
    return "Не получилось связаться с консультантом. Проверьте, что сайт открыт через сервер, и попробуйте ещё раз.";
  }
  if (/вложен|файл|фото|pdf/.test(raw)) {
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

/** POST /api/chat. Возвращает { ok, text } или { ok: false, error }. */
export async function askModel(history) {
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
  try {
    const response = await fetch("/api/chat", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ messages: payload }),
      signal: controller.signal
    });
    const data = await response.json().catch(() => null);
    if (data && data.reply) {
      const text = cleanAnswer(data.reply);
      if (text) return { ok: true, text };
      return { ok: false, error: "empty_reply" };
    }
    if (response.status === 429) return { ok: false, error: "429" };
    if (data && (data.message || data.error)) {
      return { ok: false, error: String(data.message || data.error || response.status) };
    }
    return { ok: false, error: "http_" + response.status };
  } catch (error) {
    return { ok: false, error: error && error.name === "AbortError" ? "timeout" : "network" };
  } finally {
    clearTimeout(timer);
  }
}
