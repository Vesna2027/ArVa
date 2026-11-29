const WORKS = [
  { name: "Чокеры", desc: "Акцент, который задаёт настроение", delay: "" },
  { name: "Браслеты", desc: "Камни и жемчуг в твоём ритме", delay: " delay-1" },
  { name: "Серьги", desc: "Финальный штрих образа", delay: " delay-2" },
  { name: "Анклеты", desc: "Лёгкий акцент для особенного настроения", delay: " delay-3" }
];

export function Works() {
  return (
    <section className="section works" id="works">
      <div className="section__inner">
        <p className="eyebrow reveal">Что я создаю</p>
        <h2 className="section__title reveal delay-1">Украшения, в которых есть характер</h2>
        <ul className="works__list">
          {WORKS.map((item) => (
            <li className={"works__item reveal" + item.delay} key={item.name}>
              <span className="works__name">{item.name}</span>
              <span className="works__desc">{item.desc}</span>
            </li>
          ))}
        </ul>
      </div>
    </section>
  );
}

export default function About() {
  return (
    <section className="section about" id="about">
      <div className="section__inner about__grid">
        <div className="about__copy">
          <p className="eyebrow reveal">О бренде</p>
          <h2 className="section__title reveal delay-1">Создаю красоту в деталях</h2>
          <p className="reveal delay-2">
            Меня зовут Валентина. Я создаю украшения из натурального жемчуга и камней, вкладывая в каждое изделие частичку своего вдохновения.
          </p>
          <p className="reveal delay-3">
            Мне нравится сочетать фактуры, оттенки и формы, находить красоту в простых вещах и превращать её в украшения с характером.
          </p>
          <p className="reveal delay-4">
            Для меня украшение — это не просто аксессуар. Это маленькая деталь, которая помогает женщине выразить свою индивидуальность без лишних слов.
          </p>
        </div>
        <figure className="about__visual reveal delay-2">
          <img src="/images/about.jpg" alt="Многорядное ожерелье из жемчуга ARVA" />
        </figure>
      </div>
    </section>
  );
}
