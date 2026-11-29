import { useEffect, useId, useState } from "react";
import { catalogPdfNeedsHeavyWarning } from "../../modules/pdf/format.js";

const DEFAULTS = {
  title: "Каталог ARVA",
  showPrices: true,
  showStatus: true,
  columns: 3,
  design: "editorial"
};

export default function AdminCatalogPdfModal({
  open,
  selectedCount,
  busy,
  onClose,
  onConfirm
}) {
  const titleId = useId();
  const [title, setTitle] = useState(DEFAULTS.title);
  const [showPrices, setShowPrices] = useState(DEFAULTS.showPrices);
  const [showStatus, setShowStatus] = useState(DEFAULTS.showStatus);
  const [columns, setColumns] = useState(DEFAULTS.columns);
  const [design, setDesign] = useState(DEFAULTS.design);

  useEffect(() => {
    if (!open) return undefined;
    setTitle(DEFAULTS.title);
    setShowPrices(DEFAULTS.showPrices);
    setShowStatus(DEFAULTS.showStatus);
    setColumns(DEFAULTS.columns);
    setDesign(DEFAULTS.design);
    const onKey = (event) => {
      if (event.key === "Escape" && !busy) onClose?.();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [open, busy, onClose]);

  if (!open) return null;

  const heavy = catalogPdfNeedsHeavyWarning(selectedCount);
  const isClassic = design === "classic";

  function submit(event) {
    event.preventDefault();
    if (busy) return;
    onConfirm?.({
      title: String(title || "").trim() || DEFAULTS.title,
      showPrices,
      showStatus,
      columns,
      design
    });
  }

  return (
    <div className="admin-pdf-modal" role="presentation">
      <button type="button" className="admin-pdf-modal__backdrop" aria-label="Закрыть" disabled={busy} onClick={onClose} />
      <div className="admin-pdf-modal__panel" role="dialog" aria-modal="true" aria-labelledby={titleId}>
        <p className="admin-pdf-modal__eyebrow">Каталог PDF</p>
        <h2 id={titleId}>Параметры файла</h2>
        <p className="admin-pdf-modal__lead">Выбрано изделий: {selectedCount}</p>
        <form className="admin-pdf-modal__form" onSubmit={submit}>
          <fieldset disabled={busy}>
            <legend>Дизайн каталога</legend>
            <label className="admin-pdf-modal__check">
              <input
                type="radio"
                name="pdf-design"
                checked={design === "editorial"}
                onChange={() => setDesign("editorial")}
              />
              Журнальный ArVa
            </label>
            <label className="admin-pdf-modal__check">
              <input
                type="radio"
                name="pdf-design"
                checked={design === "classic"}
                onChange={() => setDesign("classic")}
              />
              Классический
            </label>
          </fieldset>

          <label>
            Заголовок каталога
            <input
              type="text"
              maxLength={80}
              value={title}
              disabled={busy}
              onChange={(event) => setTitle(event.target.value)}
            />
          </label>

          <fieldset disabled={busy}>
            <legend>Показывать цены</legend>
            <label className="admin-pdf-modal__check">
              <input type="radio" name="pdf-prices" checked={showPrices} onChange={() => setShowPrices(true)} />
              Да
            </label>
            <label className="admin-pdf-modal__check">
              <input type="radio" name="pdf-prices" checked={!showPrices} onChange={() => setShowPrices(false)} />
              Нет
            </label>
          </fieldset>

          <fieldset disabled={busy}>
            <legend>Показывать статус</legend>
            <label className="admin-pdf-modal__check">
              <input type="radio" name="pdf-status" checked={showStatus} onChange={() => setShowStatus(true)} />
              Да
            </label>
            <label className="admin-pdf-modal__check">
              <input type="radio" name="pdf-status" checked={!showStatus} onChange={() => setShowStatus(false)} />
              Нет
            </label>
          </fieldset>

          {isClassic ? (
            <fieldset disabled={busy}>
              <legend>Сетка</legend>
              <label className="admin-pdf-modal__check">
                <input type="radio" name="pdf-cols" checked={columns === 3} onChange={() => setColumns(3)} />
                3 в ряд
              </label>
              <label className="admin-pdf-modal__check">
                <input type="radio" name="pdf-cols" checked={columns === 4} onChange={() => setColumns(4)} />
                4 в ряд
              </label>
            </fieldset>
          ) : null}

          {heavy ? (
            <p className="admin-pdf-modal__warn">
              Формирование может занять время (больше 30 изделий). Не закрывайте вкладку.
            </p>
          ) : null}

          <div className="admin-pdf-modal__actions">
            <button type="button" className="btn btn--ghost" disabled={busy} onClick={onClose}>Отмена</button>
            <button type="submit" className="btn btn--primary" disabled={busy || selectedCount < 1}>
              {busy ? "Формирую PDF…" : "Скачать PDF"}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
