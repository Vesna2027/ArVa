const chat = document.querySelector("[data-chat]");

if (chat) {
  const panel = chat.querySelector("[data-chat-panel]");
  const toggle = chat.querySelector("[data-chat-toggle]");
  const closeButton = chat.querySelector("[data-chat-close]");
  const log = chat.querySelector("[data-chat-log]");
  const form = chat.querySelector("[data-chat-form]");
  const input = form.querySelector("textarea");
  const sendButton = form.querySelector(".chat__send");
  const plusButton = form.querySelector("[data-chat-plus]");
  const fileInput = form.querySelector("[data-chat-file]");
  const drafts = form.querySelector("[data-chat-files]");
  const suggestions = chat.querySelector("[data-chat-suggestions]");
  const resizeHandle = chat.querySelector("[data-chat-resize]");
  const heightHandle = chat.querySelector("[data-chat-resize-height]");
  const storageKey = "arva-consultant";
  const widthKey = "arva-chat-width";
  const heightKey = "arva-chat-height";
  const instagram = "https://ig.me/m/arva_jewelry";

  const greeting = {
    role: "valentina",
    text: "Привет. Я Валентина. Напишите, что ищете — посмотрю, что сейчас есть, и помогу выбрать."
  };

  let messages = loadMessages();
  let pending = false;
  let modelReadyAt = 0;
  let draftFiles = [];
  let draftNote = "";

  function loadMessages() {
    try {
      const saved = JSON.parse(sessionStorage.getItem(storageKey) || "null");
      if (Array.isArray(saved) && saved.length) return saved;
    } catch (error) {
      sessionStorage.removeItem(storageKey);
    }
    return [greeting];
  }

  function saveMessages() {
    try {
      const slim = messages.map((message) => ({
        role: message.role,
        text: message.text,
        instagram: message.instagram,
        files: (message.files || []).map((file) => ({
          name: file.name,
          kind: file.kind,
          preview: file.preview && file.preview.length < 80000 ? file.preview : ""
        }))
      }));
      sessionStorage.setItem(storageKey, JSON.stringify(slim));
    } catch {
      /* история останется в памяти вкладки */
    }
  }

  function products() {
    return typeof arvaReadProducts === "function" ? arvaReadProducts() : [];
  }

  function priceOf(product) {
    if (typeof arvaFormatPrice === "function") return arvaFormatPrice(product.price, product.currency);
    return String(product.price || "");
  }

  function catalogText() {
    const list = products();
    if (!list.length) return "Сейчас в магазине на сайте нет украшений.";
    return list.slice(0, 40).map((product) => {
      const category = typeof arvaCategoryOf === "function" ? arvaCategoryOf(product) : product.category;
      const avail = typeof arvaStockLabel === "function" ? arvaStockLabel(product) : "";
      const meta = [category, product.sku, priceOf(product), avail].filter(Boolean).join(", ");
      const details = ["materials", "fittings", "kit", "making", "extra", "note", "fit"]
        .map((key) => String(product[key] || "").trim())
        .filter((value) => value && value.length < 300);
      return "- " + product.name + (meta ? " (" + meta + ")" : "") + (details.length ? ". " + details.join(". ") : "");
    }).join("\n");
  }

  function systemPrompt() {
    return [
      "Ты Валентина, автор украшений ARVA из натурального жемчуга и камней. Это чат на твоём сайте.",
      "Пиши только по-русски, от первого лица, коротко и тепло: обычно 2–4 предложения.",
      "Не говори, что ты бот, модель или программа.",
      "Не используй слова: роскошь, безупречный, изысканность, элегантность, ювелирная работа.",
      "Для тебя украшение — деталь образа и настроения.",
      "Предлагай только изделия из списка ниже. Не выдумывай названия, цены, камни и наличие.",
      "Отвечай именно на последний вопрос. Не повторяй прошлый ответ, если спросили другое.",
      "Про пустую витрину говори только если спрашивают, что есть в наличии. На остальные вопросы отвечай по сути.",
      "Если человек хочет купить — назови изделие, если оно есть, и предложи оформить заказ на сайте: корзина, имя и телефон. Можно также написать в Instagram @arva_jewelry.",
      "Если к сообщению приложено фото или файл, отвечай по этому вложению. Не выдумывай того, чего на фото или в файле нет.",
      "Не обещай доставку и сроки.",
      "",
      "В наличии:",
      catalogText()
    ].join("\n");
  }

  function pieceLine(product) {
    const price = priceOf(product);
    return price ? product.name + " — " + price : product.name;
  }

  function plain(value) {
    return String(value || "").toLowerCase().replace(/ё/g, "е").replace(/[«»"'`]/g, "");
  }

  function describe(product) {
    const parts = [pieceLine(product) + "."];
    const category = typeof arvaCategoryOf === "function" ? arvaCategoryOf(product) : product.category;
    if (category) parts.push("Это " + String(category).toLowerCase() + ".");
    if (product.materials) parts.push("Материалы: " + product.materials + ".");
    if (product.fittings) parts.push("Фурнитура: " + product.fittings + ".");
    if (product.kit) parts.push("В комплекте: " + product.kit + ".");
    if (product.note) parts.push(product.note);
    if (product.fit) parts.push("Размер: " + product.fit + ".");
    if (typeof arvaStockLabel === "function") parts.push(arvaStockLabel(product) + ".");
    return parts.join(" ");
  }

  function namedProducts(question, list) {
    const skip = ["чокер", "чокеры", "браслет", "браслеты", "серьги", "серьга", "комплект", "комплекты", "колье", "анклет", "анклеты"];
    return list.filter((product) => {
      const name = plain(product.name);
      if (!name) return false;
      if (question.includes(name)) return true;
      const words = name.split(/[^a-zа-я0-9]+/i).filter((word) => word.length > 3 && !skip.includes(word));
      const hits = words.filter((word) => question.includes(word));
      return words.length === 1 ? hits.length === 1 : hits.length >= 2;
    });
  }

  function sleep(ms) {
    return new Promise((resolve) => setTimeout(resolve, ms));
  }

  function previousPiece(history) {
    const list = products();
    const earlier = history.slice(0, -1).slice().reverse();
    for (let index = 0; index < earlier.length; index += 1) {
      const named = namedProducts(plain(earlier[index].text), list);
      if (named.length === 1) return named[0];
    }
    return null;
  }

  function followUp(text, history) {
    const question = plain(text);
    if (question.length > 40) return "";
    if (!/детал|подробн|расскаж|еще|ещё|из чего|матер|размер|сколько|цена|фурнит|какой|какая|какие/.test(question)) return "";
    if (/чокер|браслет|серьг|анклет|комплект|колье|уход|заказ|купить/.test(question)) return "";
    const piece = previousPiece(history);
    return piece ? describe(piece) : "";
  }

  function localReply(text) {
    const all = products();
    const list = typeof arvaCanBuy === "function" ? all.filter(arvaCanBuy) : all;
    const question = plain(text);
    if (!list.length) {
      if (all.length && /налич|что есть|покаж|ассортимент|заказ|купить|бер[уе]/.test(question)) {
        return "Сейчас свободных украшений нет — последние уже уехали или в брони. Напишите в Instagram @arva_jewelry, если хотите повтор.";
      }
      if (/налич|что есть|покаж|ассортимент/.test(question)) {
        return "Сейчас на сайте витрина пустая — новые украшения появятся совсем скоро.";
      }
      if (/заказ|купить|бер[уе]/.test(question)) {
        return "На сайте пока нечего отложить. Напишите в Instagram @arva_jewelry — там скажу, когда появится новое.";
      }
      if (/уход|носить|размер|жемчуг/.test(question)) {
        return "Жемчуг лучше не мочить и не брызгать духами. Снимайте украшение перед душем. Если скажете, чокер это или браслет, подскажу точнее.";
      }
      return "Я собираю чокеры, браслеты, серьги и анклеты из жемчуга и камней. Спросите про уход, размер или заказ — отвечу именно на это.";
    }

    const named = namedProducts(question, list);
    if (named.length === 1) return describe(named[0]);
    if (named.length > 1) return named.slice(0, 2).map(describe).join(" ");

    const hints = ["чокер", "браслет", "серьг", "анклет", "комплект", "колье", "жемчуг", "камн"];
    const wanted = hints.filter((hint) => question.includes(hint));
    const pool = wanted.length
      ? list.filter((product) => {
          const hay = plain([product.name, product.category, product.materials, product.note, product.fittings].join(" "));
          return wanted.some((hint) => hay.includes(hint));
        })
      : [];
    const picks = (pool.length ? pool : list).slice(0, 3).map(pieceLine);

    if (/заказ|купить|оформи|бер[уе]/.test(question)) {
      const chosen = pool[0] || named[0] || list[0];
      return "Могу отложить " + pieceLine(chosen) + ". Оформите заказ на сайте: корзина, имя и телефон. Или напишите в Instagram @arva_jewelry.";
    }
    if (/налич|что есть|покаж|ассортимент/.test(question)) {
      const more = list.length > 3 ? " Ещё есть в магазине на сайте." : "";
      return "Сейчас на руках: " + list.slice(0, 3).map(pieceLine).join(", ") + "." + more;
    }
    if (pool.length) return "Из этого смотрю " + picks.join(", ") + ".";
    if (/почему|одно и то|повторя/.test(question)) {
      return "Напишите название украшения — расскажу именно про него: из чего оно и сколько стоит.";
    }
    return "Не нашла такого названия. Сейчас есть " + list.slice(0, 3).map((product) => product.name).join(", ") + ". Про какое рассказать?";
  }

  function cleanAnswer(text) {
    const value = String(text || "").replace(/\*\*/g, "").replace(/`/g, "").trim();
    const letters = (value.match(/[А-Яа-яЁё]/g) || []).length;
    if (letters < 12) return "";
    return value;
  }

  function wantsInstagram(text, reply) {
    return /заказ|купить|оформи|instagram|инстаграм|напишите в instagram/i.test(text + " " + reply);
  }

  function plainMessages(list) {
    return list.map((message) => ({
      role: message.role,
      content: Array.isArray(message.content)
        ? message.content.map((part) => {
            if (!part || part.type === "text") return (part && part.text) || "";
            if (part.type === "image_url") return "К сообщению приложено изображение.";
            if (part.type === "file") return "К сообщению приложен файл " + ((part.file && part.file.filename) || "") + ".";
            return "";
          }).filter(Boolean).join("\n")
        : message.content
    }));
  }

  async function askPollinations(messages) {
    let payload = messages;
    let flattened = false;
    for (let attempt = 0; attempt < 2; attempt += 1) {
      const wait = modelReadyAt - Date.now();
      if (wait > 0) await sleep(Math.min(wait, 8000));
      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), 12000);
      let response;
      try {
        response = await fetch("https://text.pollinations.ai/openai", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ model: "openai", messages: payload }),
          signal: controller.signal
        });
      } catch {
        return "";
      } finally {
        clearTimeout(timer);
      }
      if (response.status === 402) {
        const retryAfter = Number(response.headers.get("retry-after"));
        const pause = Number.isFinite(retryAfter) && retryAfter > 0 ? retryAfter * 1000 : 8000;
        modelReadyAt = Date.now() + pause;
        continue;
      }
      if (!response.ok && !flattened && payload.some((message) => Array.isArray(message.content))) {
        payload = plainMessages(messages);
        flattened = true;
        continue;
      }
      if (!response.ok) return "";
      const data = await response.json().catch(() => null);
      const text = data && data.choices && data.choices[0] && data.choices[0].message && data.choices[0].message.content;
      return cleanAnswer(text);
    }
    return "";
  }

  function modelContent(message) {
    const files = (message.files || []).filter((file) => file.data || file.text);
    if (!files.length) return message.text || "";
    const parts = [{ type: "text", text: message.text || "Посмотри вложение и ответь по нему." }];
    files.forEach((file) => {
      if (file.kind === "image" && file.data) {
        parts.push({ type: "image_url", image_url: { url: file.data } });
      } else if (file.text) {
        parts.push({ type: "text", text: "Файл «" + file.name + "»:\n" + file.text });
      } else if (file.data) {
        parts.push({ type: "file", file: { filename: file.name, file_data: file.data } });
      }
    });
    return parts;
  }

  async function askModel(history) {
    const messages = [
      { role: "system", content: systemPrompt() },
      ...history.map((message) => ({
        role: message.role === "user" ? "user" : "assistant",
        content: modelContent(message)
      }))
    ];
    const hasFile = history.some((message) => (message.files || []).some((file) => file.data || file.text));
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), hasFile ? 70000 : 40000);
    const api = location.origin && location.origin !== "null" ? "/api/chat" : "http://127.0.0.1:8780/api/chat";
    try {
      const response = await fetch(api, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ messages }),
        signal: controller.signal
      });
      const data = await response.json().catch(() => null);
      if (data && data.reply) {
        const text = cleanAnswer(data.reply);
        if (text) return text;
      }
    } catch (error) {
      /* ключа нет, сеть не ответила или страница открыта как файл */
    } finally {
      clearTimeout(timer);
    }
    try {
      return await askPollinations(messages);
    } catch (error) {
      return "";
    }
  }

  function appendLinkedText(paragraph, value) {
    const source = String(value || "");
    const pattern = /https?:\/\/[^\s<]+|(?:instagram\.com|ig\.me)\/[^\s<]+|@[a-z0-9._]{2,30}/gi;
    let last = 0;
    for (const match of source.matchAll(pattern)) {
      const start = match.index;
      const raw = match[0];
      const email = raw.startsWith("@") && start > 0 && /[a-z0-9._]/i.test(source[start - 1]);
      if (start > last) paragraph.appendChild(document.createTextNode(source.slice(last, start)));
      if (email) {
        paragraph.appendChild(document.createTextNode(raw));
        last = start + raw.length;
        continue;
      }
      let trailing = "";
      const trimmed = raw.replace(/[),.!?:;»]+$/g, (end) => {
        trailing = end;
        return "";
      });
      const link = document.createElement("a");
      link.className = "chat__link";
      link.target = "_blank";
      link.rel = "noopener noreferrer";
      if (trimmed.startsWith("@")) {
        const handle = trimmed.slice(1);
        link.href = handle.toLowerCase() === "arva_jewelry" ? instagram : "https://instagram.com/" + handle;
      } else if (/^https?:\/\//i.test(trimmed)) {
        link.href = trimmed;
      } else {
        link.href = "https://" + trimmed;
      }
      link.textContent = trimmed;
      paragraph.appendChild(link);
      if (trailing) paragraph.appendChild(document.createTextNode(trailing));
      last = start + raw.length;
    }
    if (last < source.length) paragraph.appendChild(document.createTextNode(source.slice(last)));
  }

  function render() {
    log.replaceChildren();
    messages.forEach((message) => {
      const item = document.createElement("div");
      item.className = "chat__msg chat__msg--" + (message.role === "user" ? "user" : "valentina");

      const text = document.createElement("p");
      appendLinkedText(text, message.text);
      if (message.text) item.appendChild(text);

      (message.files || []).forEach((file) => {
        if (file.preview || (file.kind === "image" && file.data)) {
          const shot = document.createElement("img");
          shot.className = "chat__shot";
          shot.src = file.preview || file.data;
          shot.alt = file.name || "Изображение";
          item.appendChild(shot);
        }
        if (file.name && file.kind !== "image") {
          const name = document.createElement("p");
          name.className = "chat__file-name";
          name.textContent = file.name;
          item.appendChild(name);
        }
      });

      if (message.instagram) {
        const link = document.createElement("a");
        link.className = "chat__ig";
        link.href = instagram;
        link.target = "_blank";
        link.rel = "noopener noreferrer";
        link.textContent = "Написать в Instagram";
        link.addEventListener("click", async () => {
          const last = [...messages].reverse().find((entry) => entry.role === "user");
          if (!last || !navigator.clipboard) return;
          try {
            await navigator.clipboard.writeText(last.text);
            link.textContent = "Текст скопирован";
          } catch (error) {
            link.textContent = "Написать в Instagram";
          }
        });
        item.appendChild(link);
      }

      log.appendChild(item);
    });

    if (pending) {
      const typing = document.createElement("div");
      typing.className = "chat__typing";
      typing.setAttribute("aria-label", "Валентина печатает");
      typing.append(document.createElement("span"), document.createElement("span"), document.createElement("span"));
      log.appendChild(typing);
    }

    log.scrollTop = log.scrollHeight;
    suggestions.hidden = pending || messages.some((message) => message.role === "user");
    input.disabled = pending;
    sendButton.disabled = pending;
    plusButton.disabled = pending;
    fileInput.disabled = pending;
  }

  function openChat() {
    panel.hidden = false;
    toggle.setAttribute("aria-expanded", "true");
    toggle.setAttribute("aria-label", "Закрыть чат");
    chat.classList.add("is-open");
    render();
    if (!pending) input.focus();
  }

  function closeChat() {
    panel.hidden = true;
    toggle.setAttribute("aria-expanded", "false");
    toggle.removeAttribute("aria-label");
    chat.classList.remove("is-open");
    toggle.focus();
  }

  async function sendMessage(value) {
    const text = value.trim();
    if (pending) return;
    const files = draftFiles.slice();
    if (!text && !files.length) return;
    draftFiles = [];
    draftNote = "";
    renderDrafts();
    messages.forEach((message) => {
      delete message.instagram;
    });
    messages.push({ role: "user", text, files });
    input.value = "";
    input.style.height = "";
    pending = true;
    saveMessages();
    render();

    try {
      if (typeof arvaWhenReady === "function") {
        try { await arvaWhenReady(); } catch { /* каталог останется тем, что уже успело загрузиться */ }
      }
      const history = messages.filter((message) => message.role === "user" || message.role === "valentina").slice(-8);
      let reply = files.length ? "" : followUp(text, history);
      if (!reply) {
        try {
          reply = await askModel(history);
        } catch (error) {
          reply = "";
        }
      }
      if (!reply) {
        reply = files.length
          ? "Не получилось прочитать вложение. Пришлите его ещё раз — фото или файл."
          : localReply(text);
      }
      messages.push({
        role: "valentina",
        text: reply,
        instagram: wantsInstagram(text, reply)
      });
    } finally {
      pending = false;
      saveMessages();
      render();
      if (!panel.hidden) input.focus();
    }
  }

  toggle.addEventListener("click", () => {
    if (panel.hidden) openChat();
    else closeChat();
  });

  closeButton.addEventListener("click", closeChat);

  const minPanelWidth = 280;
  const minPanelHeight = 360;

  function maxPanelWidth() {
    return Math.max(minPanelWidth, window.innerWidth - 32);
  }

  function maxPanelHeight() {
    return Math.max(minPanelHeight, window.innerHeight - 32);
  }

  function applyPanelWidth(width) {
    const next = Math.round(Math.min(maxPanelWidth(), Math.max(minPanelWidth, width)));
    panel.style.width = next + "px";
    return next;
  }

  function applyPanelHeight(height) {
    const next = Math.round(Math.min(maxPanelHeight(), Math.max(minPanelHeight, height)));
    panel.style.height = next + "px";
    panel.style.maxHeight = next + "px";
    return next;
  }

  try {
    const savedWidth = Number(localStorage.getItem(widthKey));
    if (savedWidth) applyPanelWidth(savedWidth);
    const savedHeight = Number(localStorage.getItem(heightKey));
    if (savedHeight) applyPanelHeight(savedHeight);
  } catch (error) {
    /* размер останется как в стилях */
  }

  let resizeAxis = "";

  function rememberPanelSize() {
    try {
      const box = panel.getBoundingClientRect();
      if (panel.style.width) localStorage.setItem(widthKey, String(Math.round(box.width)));
      if (panel.style.height) localStorage.setItem(heightKey, String(Math.round(box.height)));
    } catch (error) {
      /* размер просто не сохранится */
    }
  }

  function moveResize(event) {
    if (resizeAxis === "x") applyPanelWidth(panel.getBoundingClientRect().right - event.clientX);
    if (resizeAxis === "y") applyPanelHeight(panel.getBoundingClientRect().bottom - event.clientY);
  }

  function stopResize() {
    if (!resizeAxis) return;
    resizeAxis = "";
    chat.classList.remove("is-resizing");
    window.removeEventListener("pointermove", moveResize);
    window.removeEventListener("pointerup", stopResize);
    window.removeEventListener("pointercancel", stopResize);
    rememberPanelSize();
  }

  function startResize(axis, event) {
    if (event.button !== 0) return;
    resizeAxis = axis;
    chat.classList.add("is-resizing");
    window.addEventListener("pointermove", moveResize);
    window.addEventListener("pointerup", stopResize);
    window.addEventListener("pointercancel", stopResize);
    try {
      event.currentTarget.setPointerCapture(event.pointerId);
    } catch (error) {
      /* размер меняется и без захвата указателя */
    }
    event.preventDefault();
  }

  resizeHandle.addEventListener("pointerdown", (event) => startResize("x", event));
  heightHandle.addEventListener("pointerdown", (event) => startResize("y", event));

  resizeHandle.addEventListener("keydown", (event) => {
    if (event.key !== "ArrowLeft" && event.key !== "ArrowRight") return;
    event.preventDefault();
    const delta = event.key === "ArrowLeft" ? 24 : -24;
    applyPanelWidth(panel.getBoundingClientRect().width + delta);
    rememberPanelSize();
  });

  heightHandle.addEventListener("keydown", (event) => {
    if (event.key !== "ArrowUp" && event.key !== "ArrowDown") return;
    event.preventDefault();
    const delta = event.key === "ArrowUp" ? 24 : -24;
    applyPanelHeight(panel.getBoundingClientRect().height + delta);
    rememberPanelSize();
  });

  window.addEventListener("resize", () => {
    if (panel.style.width) applyPanelWidth(panel.getBoundingClientRect().width);
    if (panel.style.height) applyPanelHeight(panel.getBoundingClientRect().height);
  });

  document.addEventListener("keydown", (event) => {
    if (event.key !== "Escape" || panel.hidden) return;
    const contact = document.querySelector("[data-contact]");
    if (contact && !contact.hidden) return;
    const fit = document.querySelector("[data-fit]");
    if (fit && !fit.hidden) return;
    const checkout = document.querySelector("[data-checkout]");
    if (checkout && !checkout.hidden) return;
    closeChat();
  });

  function fitInput() {
    input.style.height = "auto";
    input.style.height = Math.min(input.scrollHeight, 120) + "px";
  }

  input.addEventListener("input", fitInput);

  input.addEventListener("keydown", (event) => {
    if (event.key === "Enter" && !event.shiftKey) {
      event.preventDefault();
      form.requestSubmit();
    }
  });

  form.addEventListener("submit", (event) => {
    event.preventDefault();
    sendMessage(input.value);
  });

  const maxFiles = 4;
  const maxBytes = 6 * 1024 * 1024;

  function renderDrafts() {
    drafts.replaceChildren();
    draftFiles.forEach((file, index) => {
      const chip = document.createElement("div");
      chip.className = "chat__chip";
      if (file.preview) {
        const thumb = document.createElement("img");
        thumb.src = file.preview;
        thumb.alt = "";
        chip.appendChild(thumb);
      }
      const name = document.createElement("span");
      name.textContent = file.name;
      chip.appendChild(name);
      const remove = document.createElement("button");
      remove.type = "button";
      remove.className = "chat__chip-remove";
      remove.setAttribute("aria-label", "Убрать " + file.name);
      remove.textContent = "×";
      remove.addEventListener("click", () => {
        draftFiles.splice(index, 1);
        renderDrafts();
      });
      chip.appendChild(remove);
      drafts.appendChild(chip);
    });
    if (draftNote) {
      const note = document.createElement("p");
      note.className = "chat__file-note";
      note.textContent = draftNote;
      drafts.appendChild(note);
    }
    drafts.hidden = !draftFiles.length && !draftNote;
  }

  function isTextFile(file) {
    if (file.type.startsWith("text/")) return true;
    return /\.(txt|csv|json|md|log|xml|html|css|js|svg)$/i.test(file.name);
  }

  function readAsDataUrl(file) {
    return new Promise((resolve) => {
      const reader = new FileReader();
      reader.onload = () => resolve(typeof reader.result === "string" ? reader.result : "");
      reader.onerror = () => resolve("");
      reader.readAsDataURL(file);
    });
  }

  function readAsText(file) {
    return new Promise((resolve) => {
      const reader = new FileReader();
      reader.onload = () => resolve(typeof reader.result === "string" ? reader.result : "");
      reader.onerror = () => resolve("");
      reader.readAsText(file);
    });
  }

  function shrinkImage(file) {
    return new Promise((resolve) => {
      const url = URL.createObjectURL(file);
      const image = new Image();
      image.onload = () => {
        const maxEdge = 1600;
        const scale = Math.min(1, maxEdge / Math.max(image.width, image.height));
        const canvas = document.createElement("canvas");
        canvas.width = Math.max(1, Math.round(image.width * scale));
        canvas.height = Math.max(1, Math.round(image.height * scale));
        canvas.getContext("2d").drawImage(image, 0, 0, canvas.width, canvas.height);
        URL.revokeObjectURL(url);
        resolve(canvas.toDataURL("image/jpeg", 0.86));
      };
      image.onerror = () => {
        URL.revokeObjectURL(url);
        resolve("");
      };
      image.src = url;
    });
  }

  async function readAttachment(file) {
    if (file.type.startsWith("image/") && file.type !== "image/svg+xml") {
      const data = await shrinkImage(file) || await readAsDataUrl(file);
      if (!data) return null;
      return { name: file.name || "изображение", kind: "image", data, preview: data };
    }
    if (isTextFile(file)) {
      const text = (await readAsText(file)).slice(0, 20000);
      if (!text.trim()) return null;
      return { name: file.name || "файл", kind: "text", text };
    }
    const data = await readAsDataUrl(file);
    if (!data) return null;
    return { name: file.name || "файл", kind: "file", data };
  }

  async function addFiles(list) {
    draftNote = "";
    for (const file of list) {
      if (draftFiles.length >= maxFiles) {
        draftNote = "Можно приложить до четырёх файлов.";
        break;
      }
      if (file.size > maxBytes) {
        draftNote = "«" + file.name + "» больше 6 МБ. Выберите файл поменьше.";
        continue;
      }
      const item = await readAttachment(file);
      if (!item) {
        draftNote = "«" + file.name + "» не получилось открыть.";
        continue;
      }
      draftFiles.push(item);
    }
    renderDrafts();
  }

  plusButton.addEventListener("click", () => fileInput.click());

  fileInput.addEventListener("change", () => {
    const list = [...fileInput.files];
    fileInput.value = "";
    if (list.length) addFiles(list);
  });

  chat.querySelectorAll("[data-chat-prompt]").forEach((button) => {
    button.addEventListener("click", () => sendMessage(button.textContent));
  });
}
