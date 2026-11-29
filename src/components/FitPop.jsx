import { useEffect, useRef } from "react";
import { useUi } from "../context/UiContext.jsx";

const KINDS = [
  { id: "bracelet", label: "Браслет" },
  { id: "choker", label: "Чокер" },
  { id: "anklet", label: "Анклет" }
];

function Guide({ kind, kindLabel, selected, children }) {
  return (
    <article
      className="fit-pop__guide"
      id={"fit-guide-" + kind}
      role="tabpanel"
      aria-labelledby={"fit-tab-" + kind}
      hidden={selected !== kind}
      data-label={kindLabel}
    >
      {children}
    </article>
  );
}

export default function FitPop() {
  const { isOpen, fitKind, setFitKind, closeFit } = useUi();
  const open = isOpen("fit");
  const panelRef = useRef(null);
  const closeRef = useRef(null);

  // Фокус и прокрутка при смене режима.
  useEffect(() => {
    if (!open) return undefined;
    if (panelRef.current) panelRef.current.scrollTop = 0;
    const timer = window.setTimeout(() => {
      const panel = panelRef.current;
      if (!panel) return;
      const target = fitKind
        ? panel.querySelector(".fit-pop__back")
        : panel.querySelector(".fit-pop__kind");
      (target || closeRef.current)?.focus();
    }, 30);
    return () => window.clearTimeout(timer);
  }, [open, fitKind]);

  const reading = Boolean(fitKind);

  return (
    <div className={"fit-pop" + (reading ? " is-reading" : "")} hidden={!open}>
      <button className="fit-pop__backdrop" type="button" aria-label="Закрыть полезные советы" onClick={closeFit}></button>
      <div className="fit-pop__panel" role="dialog" aria-modal="true" aria-labelledby="fit-pop-title" ref={panelRef}>
        <button className="fit-pop__close" type="button" aria-label="Закрыть" ref={closeRef} onClick={closeFit}>×</button>
        <h2 id="fit-pop-title">Как определить размер</h2>
        <button className="fit-pop__back" type="button" hidden={!reading} onClick={() => setFitKind("")}>Назад</button>
        <div className="fit-pop__kinds" role="tablist" aria-label="Вид украшения" hidden={reading}>
          {KINDS.map((kind) => {
            const on = fitKind === kind.id;
            return (
              <button
                className={"fit-pop__kind" + (on ? " is-on" : "")}
                type="button"
                role="tab"
                id={"fit-tab-" + kind.id}
                key={kind.id}
                aria-controls={"fit-guide-" + kind.id}
                aria-selected={on ? "true" : "false"}
                tabIndex={on || !fitKind ? 0 : -1}
                onClick={() => setFitKind(kind.id)}
              >
                {kind.label}
              </button>
            );
          })}
        </div>
        <div className="fit-pop__guides">
          <Guide kind="bracelet" selected={fitKind}>
            <p className="fit-pop__step">1. Измерьте запястье</p>
            <p>Оберните запястье сантиметровой лентой в самом узком месте — чуть ниже выступающей косточки.</p>
            <p>Лента должна прилегать плотно, но без сильного натяжения.</p>
            <p className="fit-pop__step">2. Добавьте запас на свободу облегания</p>
            <p>К полученному числу прибавьте длину — в зависимости от того, как планируете носить браслет.</p>
            <p>Плотная посадка, впритык — добавьте 0,5–1 см.</p>
            <p>Свободная посадка, стандарт — добавьте 1,5 см.</p>
            <p>Для массивных браслетов — добавьте 1,5–2 см: они забирают много внутреннего объёма.</p>
            <p className="fit-pop__tip">Совет: если вы покупаете браслет в подарок и точный размер неизвестен, лучше выбрать модель с регулируемой застёжкой — удлинительной цепочкой.</p>
          </Guide>
          <Guide kind="choker" selected={fitKind}>
            <p className="fit-pop__step">1. Измерьте шею</p>
            <p>Оберните сантиметровую ленту вокруг основания шеи в том месте, где планируете носить украшение.</p>
            <p>Лента должна лежать ровно, без сильного натяжения, повторяя естественный контур.</p>
            <p className="fit-pop__step">2. Добавьте комфортный запас</p>
            <p>Чокеры плотно облегают шею, но в них должно быть удобно дышать и поворачивать голову.</p>
            <p>Для очень плотной посадки прибавьте к полученному обхвату 1–1,5 см.</p>
            <p>Стандартная классическая посадка, чуть выше ключиц — прибавьте 2 см.</p>
            <p className="fit-pop__step">3. Учитывайте особенности конструкции и застёжки</p>
            <p>Если у чокера есть цепочка-удлинитель — обычно около 5 см — длину легко подстроить под разную одежду.</p>
            <p className="fit-pop__tip">Совет: стандартная длина классических чокеров — 35–40 см, но идеальный вариант лучше подбирать индивидуально по мерке обхвата шеи.</p>
          </Guide>
          <Guide kind="anklet" selected={fitKind}>
            <p className="fit-pop__step">1. Измерьте лодыжку</p>
            <p>Оберните сантиметровую ленту вокруг самой узкой части лодыжки — чуть выше выступающей косточки.</p>
            <p>Лента должна прилегать ровно и комфортно, без сильного натяжения.</p>
            <p className="fit-pop__step">2. Добавьте запас на свободу облегания</p>
            <p>Анклет не должен врезаться в кожу или сидеть впритык, иначе при ходьбе он будет давить или порвётся.</p>
            <p>Для лёгкого облегания прибавьте к полученному обхвату 1–1,5 см.</p>
            <p>Для свободной посадки — чтобы браслет изящно спускался чуть ниже косточки — прибавьте 2 см.</p>
            <p className="fit-pop__tip">Совет: проверьте на практике. Возьмите обычную нитку нужной длины с учётом запаса и завяжите на ноге. Походите в ней дома пару минут, чтобы убедиться, что браслет не слетает и не мешает при ходьбе.</p>
          </Guide>
        </div>
      </div>
    </div>
  );
}
