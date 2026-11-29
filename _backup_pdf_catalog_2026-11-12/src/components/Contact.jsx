export default function Contact() {
  return (
    <section className="section contact" id="contact">
      <div className="section__inner contact__inner">
        <p className="eyebrow reveal">Связаться</p>
        <h2 className="section__title reveal delay-1">Напишите — помогу подобрать</h2>
        <p className="section__lead reveal delay-2">
          Расскажу, что есть в наличии, и помогу выбрать украшение под ваше настроение.
        </p>
        <div className="contact__actions reveal delay-3">
          <a
            className="btn btn--primary"
            href="https://instagram.com/arva_jewelry"
            target="_blank"
            rel="noopener noreferrer"
          >
            @arva_jewelry
          </a>
        </div>
      </div>
    </section>
  );
}
