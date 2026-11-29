/** Тема PDF по канону ARVA (arva-design). Размеры в pt (1 mm ≈ 2.83465 pt). */

export const PDF_MM = 2.83465;

export const pdfTheme = {
  colors: {
    bg: "#F5F1EB",
    bgSoft: "#EAE3DA",
    ink: "#292725",
    mute: "#77716B",
    accent: "#9A5B55",
    white: "#FFFFFF",
    line: "rgba(41, 39, 37, 0.12)"
  },
  fonts: {
    /** Display / журнальные заголовки. Cormorant в репозитории как TTF нет. */
    display: "ARVA-Unbounded",
    body: "ARVA-Manrope",
    /** Запасной: ₸ и казахские буквы (проверено fontkit). */
    fallback: "ARVA-NotoSans"
  },
  page: {
    size: "A4",
    orientation: "portrait",
    /** ~15 mm */
    margin: Math.round(15 * PDF_MM),
    footerBand: 26
  },
  /** Самое частое соотношение главных фото живых товаров (w/h ≈ 0.563). */
  grid: {
    photoAspect: 0.563,
    gap: 8,
    rowsPerPage: 2,
    titleBlock: 52,
    captionMin: 34
  },
  type: {
    brand: 22,
    h1: 16,
    h2: 12,
    body: 9.5,
    small: 8,
    footer: 7.5
  },
  brand: {
    name: "ARVA",
    tagline: "авторские украшения ручной работы",
    instagram: "@arva_jewelry"
  }
};
