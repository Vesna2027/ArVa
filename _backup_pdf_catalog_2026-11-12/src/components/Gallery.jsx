export default function Gallery() {
  return (
    <section className="section gallery" id="gallery" aria-label="Работы ARVA">
      <div className="section__inner">
        <p className="eyebrow reveal">Работы</p>
        <h2 className="section__title reveal delay-1">Украшения с характером</h2>
      </div>
      <div className="gallery__track">
        <figure className="gallery__frame gallery__frame--tall reveal">
          <img src="/images/gallery-1.jpg" alt="Модель в чокере и серьгах ARVA" />
        </figure>
        <figure className="gallery__frame reveal delay-1">
          <img src="/images/gallery-2.jpg" alt="Комплект с тигровым глазом" />
        </figure>
        <figure className="gallery__frame reveal delay-2">
          <img src="/images/gallery-3.jpg" alt="Серьги ARVA" />
        </figure>
        <figure className="gallery__frame gallery__frame--product reveal delay-1">
          <img src="/images/gallery-4.jpg" alt="Браслет ARVA из натурального камня" />
        </figure>
        <figure className="gallery__frame reveal delay-2">
          <img src="/images/gallery-5.jpg" alt="Жемчужный чокер с перламутром" />
        </figure>
      </div>
    </section>
  );
}
