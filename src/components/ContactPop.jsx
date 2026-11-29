import { useEffect, useRef, useState } from "react";
import { useUi } from "../context/UiContext.jsx";
import { arvaNormalizePhone, arvaReadSettings } from "../lib/catalog.js";

const CONTACT_TITLE = "Напишите — помогу подобрать";
const CONTACT_LEAD = "Расскажу, что есть в наличии, и помогу выбрать украшение под ваше настроение.";

export default function ContactPop() {
  const { isOpen, contactNote, closeContact } = useUi();
  const open = isOpen("contact");
  const [links, setLinks] = useState({ whatsapp: "", telegram: "" });
  const [messengerError, setMessengerError] = useState("");
  const panelRef = useRef(null);

  useEffect(() => {
    if (!open) return undefined;
    let cancelled = false;
    setMessengerError("");
    arvaReadSettings()
      .then((settings) => {
        if (cancelled) return;
        const phone = arvaNormalizePhone((settings && settings.whatsapp) || "");
        const handle = String((settings && settings.telegram) || "").trim().replace(/^@/, "");
        setLinks({
          whatsapp: phone ? "https://wa.me/" + phone : "",
          telegram: handle ? "https://t.me/" + handle : ""
        });
        setMessengerError("");
      })
      .catch((error) => {
        console.error("[ARVA] Не удалось загрузить контакты мессенджеров", error);
        if (cancelled) return;
        setLinks({ whatsapp: "", telegram: "" });
        setMessengerError("Контакты мессенджеров не загрузились, напишите нам в Instagram");
      });
    const timer = window.setTimeout(() => {
      const target = panelRef.current && panelRef.current.querySelector("a, .contact-pop__close");
      if (target) target.focus();
    }, 30);
    return () => {
      cancelled = true;
      window.clearTimeout(timer);
    };
  }, [open]);

  const title = (contactNote && contactNote.title) || CONTACT_TITLE;
  const lead = (contactNote && contactNote.lead) || CONTACT_LEAD;

  return (
    <div className="contact-pop" hidden={!open}>
      <button className="contact-pop__backdrop" type="button" aria-label="Закрыть контакты" onClick={closeContact}></button>
      <div className="contact-pop__panel" role="dialog" aria-modal="true" aria-labelledby="contact-pop-title" ref={panelRef}>
        <button className="contact-pop__close" type="button" aria-label="Закрыть" onClick={closeContact}>×</button>
        <p className="eyebrow">Связаться</p>
        <h2 id="contact-pop-title">{title}</h2>
        <p className="contact-pop__lead">{lead}</p>
        {messengerError ? <p className="contact-pop__lead" role="status">{messengerError}</p> : null}
        <div className="contact-pop__actions">
          <a className="btn btn--primary" href="https://ig.me/m/arva_jewelry" target="_blank" rel="noopener noreferrer">Instagram</a>
          <a
            className="btn btn--ghost"
            href={links.whatsapp || undefined}
            hidden={!links.whatsapp}
            target="_blank"
            rel="noopener noreferrer"
          >
            WhatsApp
          </a>
          <a
            className="btn btn--ghost"
            href={links.telegram || undefined}
            hidden={!links.telegram}
            target="_blank"
            rel="noopener noreferrer"
          >
            Telegram
          </a>
        </div>
      </div>
    </div>
  );
}
