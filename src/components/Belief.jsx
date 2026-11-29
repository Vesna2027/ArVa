export function Values() {
  return (
    <section className="section values" id="values">
      <div className="section__inner values__inner">
        <p className="eyebrow reveal">Что для меня важно</p>
        <h2 className="section__title reveal delay-1">Красота, творчество и свобода быть собой</h2>
        <p className="section__lead reveal delay-2">
          Мой стиль — сочетание лаконичности, женственности и характера.
        </p>
        <ul className="values__list">
          <li className="reveal">Красота</li>
          <li className="reveal delay-1">Творчество</li>
          <li className="reveal delay-2">Свобода самовыражения</li>
          <li className="reveal delay-3">Развитие</li>
          <li className="reveal delay-4">Новые эксперименты</li>
        </ul>
      </div>
    </section>
  );
}

export default function Belief() {
  return (
    <section className="section belief">
      <div className="section__inner belief__grid">
        <div className="belief__copy">
          <h2 className="section__title reveal">
            Ваша индивидуальность <span className="belief-title__dash">–</span> в деталях
          </h2>
          <p className="reveal delay-1">
            Иногда достаточно одной детали, чтобы привычный образ зазвучал иначе.
          </p>
          <p className="reveal delay-2">
            Украшения ARVA не диктуют, какой вам быть. Они лишь подчёркивают то, что уже есть в вас.
          </p>
        </div>
        <figure className="belief__visual reveal">
          <img src="/images/arva-story.jpg" alt="Чокер и браслет из белого и тёмного жемчуга" />
        </figure>
      </div>
    </section>
  );
}
