export default function Hero() {
  return (
    <section className="hero" aria-label="Главный экран">
      <div className="hero__content">
        <h1 className="hero__title reveal">Украшения&nbsp;с<br />характером.</h1>
        <p className="hero__lead reveal delay-1">
          Натуральный жемчуг и камни.<br />
          Созданы вручную, чтобы рассказать о вас без слов.
        </p>
        <div className="hero__actions reveal delay-2">
          <a className="btn btn--primary hero__btn" href="#shop">Смотреть украшения →</a>
        </div>
      </div>
      <figure className="hero__media">
        <img
          src="/images/hero.jpg"
          alt="Модель в украшениях ARVA из натурального жемчуга"
          className="hero__image"
          width="1600"
          height="1067"
        />
      </figure>
    </section>
  );
}
