export default function Process() {
  return (
    <section className="section process">
      <div className="section__inner process__grid">
        <div className="process__copy">
          <p className="eyebrow reveal">Процесс</p>
          <h2 className="section__title reveal delay-1">Искусство создавать особенное</h2>
          <p className="reveal delay-2">
            Каждое украшение начинается с подбора камней. Я рассматриваю их оттенки, форму и фактуру, пробую разные сочетания, пока не нахожу то самое.
          </p>
          <p className="reveal delay-3">
            Затем собираю украшение вручную, уделяя внимание каждой детали — от расположения бусин до завершающего штриха.
          </p>
          <p className="reveal delay-4">
            Так рождаются украшения ARVA, каждое со своим характером.
          </p>
        </div>
        <figure className="process__visual reveal">
          <img src="/images/process.jpg" alt="Материалы: коралл, жемчуг и подвески" />
        </figure>
      </div>
    </section>
  );
}
