import { Fragment, useCallback, useEffect, useRef, useState } from "react";
import { useUi } from "../context/UiContext.jsx";
import { arvaConsultantCatalog } from "../lib/catalog.js";
import {
  CHAT_GREETING,
  CHAT_INSTAGRAM,
  CHAT_MAX_BYTES,
  CHAT_MAX_FILES,
  ensureChatSession,
  readAttachment,
  runConsultant
} from "../modules/chat/index.js";

const STORAGE_KEY = "arva-consultant";
const WIDTH_KEY = "arva-chat-width";
const HEIGHT_KEY = "arva-chat-height";
const MIN_WIDTH = 280;
const MIN_HEIGHT = 360;

function loadMessages() {
  try {
    const saved = JSON.parse(sessionStorage.getItem(STORAGE_KEY) || "null");
    if (Array.isArray(saved) && saved.length) return saved;
  } catch {
    try {
      sessionStorage.removeItem(STORAGE_KEY);
    } catch {
      /* история останется в памяти вкладки */
    }
  }
  return [CHAT_GREETING];
}

function saveMessages(messages) {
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
    sessionStorage.setItem(STORAGE_KEY, JSON.stringify(slim));
  } catch {
    /* история останется в памяти вкладки */
  }
}

function LinkedText({ text }) {
  const source = String(text || "");
  const pattern = /https?:\/\/[^\s<]+|(?:instagram\.com|ig\.me)\/[^\s<]+|@[a-z0-9._]{2,30}/gi;
  const nodes = [];
  let last = 0;
  let key = 0;
  for (const match of source.matchAll(pattern)) {
    const start = match.index;
    const raw = match[0];
    const email = raw.startsWith("@") && start > 0 && /[a-z0-9._]/i.test(source[start - 1]);
    if (start > last) nodes.push(source.slice(last, start));
    if (email) {
      nodes.push(raw);
      last = start + raw.length;
      continue;
    }
    let trailing = "";
    const trimmed = raw.replace(/[),.!?:;»]+$/g, (end) => {
      trailing = end;
      return "";
    });
    let href;
    if (trimmed.startsWith("@")) {
      const handle = trimmed.slice(1);
      href = handle.toLowerCase() === "arva_jewelry" ? CHAT_INSTAGRAM : "https://instagram.com/" + handle;
    } else if (/^https?:\/\//i.test(trimmed)) {
      // Only Instagram / ig.me — model output must not become phishing links.
      if (!/^https?:\/\/(?:www\.)?(?:instagram\.com|ig\.me)\//i.test(trimmed)) {
        nodes.push(trimmed);
        if (trailing) nodes.push(trailing);
        last = start + raw.length;
        continue;
      }
      href = trimmed;
    } else if (/^(?:instagram\.com|ig\.me)\//i.test(trimmed)) {
      href = "https://" + trimmed;
    } else {
      nodes.push(trimmed);
      if (trailing) nodes.push(trailing);
      last = start + raw.length;
      continue;
    }
    nodes.push(
      <a className="chat__link" key={"l" + key++} href={href} target="_blank" rel="noopener noreferrer">
        {trimmed}
      </a>
    );
    if (trailing) nodes.push(trailing);
    last = start + raw.length;
  }
  if (last < source.length) nodes.push(source.slice(last));
  return <p>{nodes}</p>;
}

function InstagramLink({ lastUserText }) {
  const [label, setLabel] = useState("Написать в Instagram");
  return (
    <a
      className="chat__ig"
      href={CHAT_INSTAGRAM}
      target="_blank"
      rel="noopener noreferrer"
      onClick={async () => {
        if (!lastUserText || !navigator.clipboard) return;
        try {
          await navigator.clipboard.writeText(lastUserText);
          setLabel("Текст скопирован");
        } catch {
          setLabel("Написать в Instagram");
        }
      }}
    >
      {label}
    </a>
  );
}

export default function ChatWidget() {
  const { isOpen, openChat, closeChat } = useUi();
  const open = isOpen("chat");

  const [messages, setMessages] = useState(loadMessages);
  const [pending, setPending] = useState(false);
  const [readingFiles, setReadingFiles] = useState(false);
  const [draft, setDraft] = useState("");
  const [draftFiles, setDraftFiles] = useState([]);
  const [draftNote, setDraftNote] = useState("");
  const [attachOpen, setAttachOpen] = useState(false);

  const messagesRef = useRef(messages);
  const pendingRef = useRef(false);
  const readingFilesRef = useRef(false);
  const chatRef = useRef(null);
  const panelRef = useRef(null);
  const logRef = useRef(null);
  const inputRef = useRef(null);
  const toggleRef = useRef(null);
  const attachWrapRef = useRef(null);
  const photoRef = useRef(null);
  const fileRef = useRef(null);
  const axisRef = useRef("");
  const wasOpen = useRef(false);
  const abortRef = useRef(null);

  const commit = useCallback((next) => {
    messagesRef.current = next;
    setMessages(next);
    saveMessages(next);
  }, []);

  // Прокрутка к последнему сообщению и фокус при открытии.
  useEffect(() => {
    if (logRef.current) logRef.current.scrollTop = logRef.current.scrollHeight;
  }, [messages, pending, open]);

  useEffect(() => {
    if (open && !pendingRef.current && inputRef.current) inputRef.current.focus();
    if (open) {
      ensureChatSession(false).catch(() => {
        /* сессия подтянется ещё раз при отправке */
      });
    }
    if (!open && wasOpen.current && toggleRef.current) toggleRef.current.focus();
    if (!open) {
      setAttachOpen(false);
      if (abortRef.current) {
        abortRef.current.abort();
        abortRef.current = null;
      }
    }
    wasOpen.current = open;
  }, [open]);

  useEffect(() => {
    return () => {
      if (abortRef.current) abortRef.current.abort();
    };
  }, []);

  useEffect(() => {
    if (!attachOpen) return undefined;
    const onPointerDown = (event) => {
      const wrap = attachWrapRef.current;
      if (wrap && !wrap.contains(event.target)) setAttachOpen(false);
    };
    const onKey = (event) => {
      if (event.key === "Escape") setAttachOpen(false);
    };
    document.addEventListener("pointerdown", onPointerDown);
    document.addEventListener("keydown", onKey);
    return () => {
      document.removeEventListener("pointerdown", onPointerDown);
      document.removeEventListener("keydown", onKey);
    };
  }, [attachOpen]);

  /* ---------- размер панели ---------- */

  const applyWidth = useCallback((width) => {
    const panel = panelRef.current;
    if (!panel) return;
    const max = Math.max(MIN_WIDTH, window.innerWidth - 32);
    panel.style.width = Math.round(Math.min(max, Math.max(MIN_WIDTH, width))) + "px";
  }, []);

  const applyHeight = useCallback((height) => {
    const panel = panelRef.current;
    if (!panel) return;
    const max = Math.max(MIN_HEIGHT, window.innerHeight - 32);
    const next = Math.round(Math.min(max, Math.max(MIN_HEIGHT, height)));
    panel.style.height = next + "px";
    panel.style.maxHeight = next + "px";
  }, []);

  const rememberSize = useCallback(() => {
    const panel = panelRef.current;
    if (!panel) return;
    try {
      const box = panel.getBoundingClientRect();
      if (panel.style.width) localStorage.setItem(WIDTH_KEY, String(Math.round(box.width)));
      if (panel.style.height) localStorage.setItem(HEIGHT_KEY, String(Math.round(box.height)));
    } catch {
      /* размер просто не сохранится */
    }
  }, []);

  useEffect(() => {
    try {
      const savedWidth = Number(localStorage.getItem(WIDTH_KEY));
      if (savedWidth) applyWidth(savedWidth);
      const savedHeight = Number(localStorage.getItem(HEIGHT_KEY));
      if (savedHeight) applyHeight(savedHeight);
    } catch {
      /* размер останется как в стилях */
    }
    const onResize = () => {
      const panel = panelRef.current;
      if (!panel) return;
      if (panel.style.width) applyWidth(panel.getBoundingClientRect().width);
      if (panel.style.height) applyHeight(panel.getBoundingClientRect().height);
    };
    window.addEventListener("resize", onResize);
    return () => window.removeEventListener("resize", onResize);
  }, [applyWidth, applyHeight]);

  const moveResize = useCallback(
    (event) => {
      const panel = panelRef.current;
      if (!panel) return;
      if (axisRef.current === "x") applyWidth(panel.getBoundingClientRect().right - event.clientX);
      if (axisRef.current === "y") applyHeight(panel.getBoundingClientRect().bottom - event.clientY);
    },
    [applyWidth, applyHeight]
  );

  const stopResize = useCallback(() => {
    if (!axisRef.current) return;
    axisRef.current = "";
    if (chatRef.current) chatRef.current.classList.remove("is-resizing");
    window.removeEventListener("pointermove", moveResize);
    window.removeEventListener("pointerup", stopResize);
    window.removeEventListener("pointercancel", stopResize);
    rememberSize();
  }, [moveResize, rememberSize]);

  const startResize = (axis, event) => {
    if (event.button !== 0) return;
    axisRef.current = axis;
    if (chatRef.current) chatRef.current.classList.add("is-resizing");
    window.addEventListener("pointermove", moveResize);
    window.addEventListener("pointerup", stopResize);
    window.addEventListener("pointercancel", stopResize);
    try {
      event.currentTarget.setPointerCapture(event.pointerId);
    } catch {
      /* размер меняется и без захвата указателя */
    }
    event.preventDefault();
  };

  useEffect(
    () => () => {
      window.removeEventListener("pointermove", moveResize);
      window.removeEventListener("pointerup", stopResize);
      window.removeEventListener("pointercancel", stopResize);
    },
    [moveResize, stopResize]
  );

  const onWidthKey = (event) => {
    if (event.key !== "ArrowLeft" && event.key !== "ArrowRight") return;
    event.preventDefault();
    const delta = event.key === "ArrowLeft" ? 24 : -24;
    applyWidth(panelRef.current.getBoundingClientRect().width + delta);
    rememberSize();
  };

  const onHeightKey = (event) => {
    if (event.key !== "ArrowUp" && event.key !== "ArrowDown") return;
    event.preventDefault();
    const delta = event.key === "ArrowUp" ? 24 : -24;
    applyHeight(panelRef.current.getBoundingClientRect().height + delta);
    rememberSize();
  };

  /* ---------- отправка ---------- */

  const sendMessage = async (value) => {
    const text = String(value || "").trim();
    if (pendingRef.current || readingFilesRef.current) return;
    const files = draftFiles.slice();
    if (!text && !files.length) return;
    setDraftFiles([]);
    setDraftNote("");
    const cleared = messagesRef.current.map((message) => {
      const { instagram, ...rest } = message;
      return rest;
    });
    const withUser = cleared.concat({ role: "user", text, files });
    commit(withUser);
    setDraft("");
    if (inputRef.current) inputRef.current.style.height = "";
    pendingRef.current = true;
    setPending(true);

    let result = withUser;
    const abort = new AbortController();
    abortRef.current = abort;
    try {
      const all = await arvaConsultantCatalog();
      const history = withUser.filter((message) => message.role === "user" || message.role === "valentina").slice(-8);
      const answer = await runConsultant({
        text,
        history,
        all,
        files,
        signal: abort.signal,
        onDelta: (partial) => {
          if (abort.signal.aborted) return;
          const live = withUser.concat({ role: "valentina", text: partial, streaming: true });
          commit(live);
        }
      });
      if (answer && answer.aborted) {
        // Keep the user message; drop incomplete streamed reply.
        result = withUser;
      } else {
        result = withUser.concat({
          role: answer.role,
          text: answer.text,
          instagram: answer.instagram
        });
      }
    } catch {
      result = withUser.concat({
        role: "system",
        text: "Сейчас не могу ответить. Попробуйте ещё раз или напишите в Instagram @arva_jewelry."
      });
    } finally {
      if (abortRef.current === abort) abortRef.current = null;
      pendingRef.current = false;
      setPending(false);
      commit(result);
      if (!abort.signal.aborted && inputRef.current) inputRef.current.focus();
    }
  };

  const fitInput = () => {
    const input = inputRef.current;
    if (!input) return;
    input.style.height = "auto";
    input.style.height = Math.min(input.scrollHeight, 120) + "px";
  };

  const addFiles = async (list) => {
    if (pendingRef.current || readingFilesRef.current) return;
    setAttachOpen(false);
    readingFilesRef.current = true;
    setReadingFiles(true);
    let note = "";
    let current = draftFiles.slice();
    try {
      for (const file of list) {
        if (current.length >= CHAT_MAX_FILES) {
          note = "Можно приложить до четырёх файлов.";
          break;
        }
        if (file.size > CHAT_MAX_BYTES) {
          note = "«" + file.name + "» больше 6 МБ. Выберите файл поменьше.";
          continue;
        }
        const item = await readAttachment(file);
        if (!item) {
          note = "«" + file.name + "» не получилось открыть.";
          continue;
        }
        current = current.concat(item);
        setDraftFiles(current);
      }
      setDraftNote(note);
    } finally {
      readingFilesRef.current = false;
      setReadingFiles(false);
    }
  };

  const composeBusy = pending || readingFiles;

  const pickPhoto = () => {
    setAttachOpen(false);
    if (photoRef.current) photoRef.current.click();
  };

  const pickFile = () => {
    setAttachOpen(false);
    if (fileRef.current) fileRef.current.click();
  };

  const hasUserMessage = messages.some((message) => message.role === "user");
  const lastUser = [...messages].reverse().find((entry) => entry.role === "user");

  return (
    <div className={"chat" + (open ? " is-open" : "")} ref={chatRef}>
      <section className="chat__panel" id="chat-panel" hidden={!open} aria-label="Чат с Валентиной" ref={panelRef}>
        <button
          className="chat__resize"
          type="button"
          aria-label="Изменить ширину чата"
          onPointerDown={(event) => startResize("x", event)}
          onKeyDown={onWidthKey}
        ></button>
        <button
          className="chat__resize chat__resize--height"
          type="button"
          aria-label="Изменить высоту чата"
          onPointerDown={(event) => startResize("y", event)}
          onKeyDown={onHeightKey}
        ></button>
        <header className="chat__head">
          <div>
            <p className="chat__name">Валентина</p>
            <p className="chat__status">консультант ARVA</p>
          </div>
          <button className="chat__close" type="button" aria-label="Закрыть чат" onClick={closeChat}>×</button>
        </header>
        <div className="chat__log" ref={logRef} role="log" aria-live="polite">
          {messages.map((message, index) => {
            const kind = message.role === "user" ? "user" : message.role === "system" ? "system" : "valentina";
            return (
              <div className={"chat__msg chat__msg--" + kind} key={index}>
                {message.text ? <LinkedText text={message.text} /> : null}
                {(message.files || []).map((file, fileIndex) => (
                  <Fragment key={fileIndex}>
                    {file.preview || (file.kind === "image" && file.data) ? (
                      <img className="chat__shot" src={file.preview || file.data} alt={file.name || "Изображение"} />
                    ) : null}
                    {file.name && file.kind !== "image" ? (
                      <p className="chat__file-name">
                        {file.kind === "file" ? "Файл: " : ""}
                        {file.name}
                      </p>
                    ) : null}
                  </Fragment>
                ))}
                {message.instagram ? <InstagramLink lastUserText={lastUser && lastUser.text} /> : null}
              </div>
            );
          })}
          {pending && !(messages.length && messages[messages.length - 1].streaming && messages[messages.length - 1].text) ? (
            <div className="chat__typing" aria-label="Валентина печатает">
              <span></span>
              <span></span>
              <span></span>
            </div>
          ) : null}
        </div>
        <div className="chat__suggestions" hidden={composeBusy || hasUserMessage}>
          {["Что есть в наличии", "Помочь подобрать", "Хочу заказать"].map((prompt) => (
            <button type="button" key={prompt} onClick={() => sendMessage(prompt)}>{prompt}</button>
          ))}
        </div>
        <form
          className="chat__form"
          onSubmit={(event) => {
            event.preventDefault();
            sendMessage(draft);
          }}
        >
          <div className="chat__files" hidden={!draftFiles.length && !draftNote && !readingFiles}>
            {draftFiles.map((file, index) => (
              <div className={"chat__chip" + (file.kind === "file" ? " chat__chip--file" : "")} key={index}>
                {file.preview ? <img src={file.preview} alt="" /> : null}
                {!file.preview ? (
                  <span className="chat__chip-kind">
                    {file.parser === "pdf"
                      ? "PDF"
                      : file.parser === "docx"
                        ? "DOC"
                        : file.kind === "text"
                          ? "TXT"
                          : "FILE"}
                  </span>
                ) : null}
                <span>{file.name}</span>
                <button
                  className="chat__chip-remove"
                  type="button"
                  aria-label={"Убрать " + file.name}
                  disabled={composeBusy}
                  onClick={() => setDraftFiles((list) => list.filter((_, i) => i !== index))}
                >
                  ×
                </button>
              </div>
            ))}
            {readingFiles ? <p className="chat__file-note">Читаю вложение…</p> : null}
            {draftNote ? <p className="chat__file-note">{draftNote}</p> : null}
          </div>
          <div className="chat__compose">
            <div className="chat__attach" ref={attachWrapRef}>
              <button
                className={"chat__plus" + (attachOpen ? " is-open" : "")}
                type="button"
                aria-label="Прикрепить"
                aria-haspopup="menu"
                aria-expanded={attachOpen ? "true" : "false"}
                disabled={composeBusy}
                onClick={() => setAttachOpen((value) => !value)}
              >
                +
              </button>
              <div className="chat__attach-pop" role="menu" hidden={!attachOpen}>
                <button className="chat__attach-item" type="button" role="menuitem" onClick={pickPhoto}>
                  Фото
                </button>
                <button className="chat__attach-item" type="button" role="menuitem" onClick={pickFile}>
                  Файл
                </button>
              </div>
              <input
                className="chat__file-input"
                type="file"
                accept="image/*"
                multiple
                tabIndex={-1}
                ref={photoRef}
                disabled={composeBusy}
                onChange={(event) => {
                  const list = Array.from(event.target.files || []);
                  event.target.value = "";
                  if (list.length) addFiles(list);
                }}
              />
              <input
                className="chat__file-input"
                type="file"
                accept="*/*"
                multiple
                tabIndex={-1}
                ref={fileRef}
                disabled={composeBusy}
                onChange={(event) => {
                  const list = Array.from(event.target.files || []);
                  event.target.value = "";
                  if (list.length) addFiles(list);
                }}
              />
            </div>
            <div className="chat__field">
              <label className="chat__label" htmlFor="chat-message">Сообщение</label>
              <textarea
                id="chat-message"
                name="message"
                rows={1}
                maxLength={500}
                placeholder="Напишите сообщение"
                autoComplete="off"
                ref={inputRef}
                value={draft}
                disabled={composeBusy}
                onChange={(event) => {
                  setDraft(event.target.value);
                  fitInput();
                }}
                onKeyDown={(event) => {
                  if (event.key === "Enter" && !event.shiftKey) {
                    event.preventDefault();
                    sendMessage(draft);
                  }
                }}
              ></textarea>
            </div>
            <button className="chat__send" type="submit" aria-label="Отправить" disabled={composeBusy}>
              <svg width="18" height="18" viewBox="0 0 24 24" aria-hidden="true">
                <path d="M4.5 12h15M13.5 6l6 6-6 6" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" />
              </svg>
            </button>
          </div>
        </form>
      </section>
      <button
        className="chat__toggle"
        type="button"
        ref={toggleRef}
        aria-expanded={open ? "true" : "false"}
        aria-controls="chat-panel"
        aria-label={open ? "Закрыть чат" : undefined}
        onClick={() => (open ? closeChat() : openChat())}
      >
        <svg className="chat__icon" width="18" height="18" viewBox="0 0 24 24" aria-hidden="true">
          <path d="M6.2 16.8 4.4 19.6c-.3.45.22.98.66.67L8.4 18.2A8.2 8.2 0 1 0 6.2 16.8Z" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinejoin="round" />
        </svg>
        <span>Спросить</span>
      </button>
    </div>
  );
}
