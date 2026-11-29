/**
 * Локальные TTF для PDF (не Google Fonts онлайн).
 * Семьи с префиксом ARVA-, чтобы не пересекаться с CSS сайта.
 *
 * Manrope / Unbounded — основные. Noto Sans — запасной (₸, казахские буквы).
 * В @react-pdf/renderer 4.x работает fontFamily: [primary, 'ARVA-NotoSans'].
 */

let registered = false;
let registerPromise = null;

function fontBaseUrl() {
  if (typeof window !== "undefined" && window.location && window.location.origin) {
    return `${window.location.origin}/fonts/pdf`;
  }
  return "/fonts/pdf";
}

export function pdfFontPaths(base = fontBaseUrl()) {
  const root = String(base || "").replace(/\/$/, "");
  return {
    manropeRegular: `${root}/Manrope-Regular.ttf`,
    manropeMedium: `${root}/Manrope-Medium.ttf`,
    manropeSemiBold: `${root}/Manrope-SemiBold.ttf`,
    unboundedRegular: `${root}/Unbounded-Regular.ttf`,
    unboundedMedium: `${root}/Unbounded-Medium.ttf`,
    unboundedSemiBold: `${root}/Unbounded-SemiBold.ttf`,
    notoRegular: `${root}/NotoSans-Regular.ttf`,
    notoMedium: `${root}/NotoSans-Medium.ttf`,
    notoSemiBold: `${root}/NotoSans-SemiBold.ttf`
  };
}

/**
 * @param {typeof import("@react-pdf/renderer").Font} Font
 * @param {string} [baseUrl]
 */
export function registerPdfFonts(Font, baseUrl) {
  if (registered) return;
  const paths = pdfFontPaths(baseUrl || fontBaseUrl());
  Font.register({
    family: "ARVA-Manrope",
    fonts: [
      { src: paths.manropeRegular, fontWeight: 400 },
      { src: paths.manropeMedium, fontWeight: 500 },
      { src: paths.manropeSemiBold, fontWeight: 600 }
    ]
  });
  Font.register({
    family: "ARVA-Unbounded",
    fonts: [
      { src: paths.unboundedRegular, fontWeight: 400 },
      { src: paths.unboundedMedium, fontWeight: 500 },
      { src: paths.unboundedSemiBold, fontWeight: 600 }
    ]
  });
  Font.register({
    family: "ARVA-NotoSans",
    fonts: [
      { src: paths.notoRegular, fontWeight: 400 },
      { src: paths.notoMedium, fontWeight: 500 },
      { src: paths.notoSemiBold, fontWeight: 600 }
    ]
  });
  registered = true;
}

/** Ленивая регистрация: Font подгружается вместе с @react-pdf/renderer. */
export function ensurePdfFonts(baseUrl) {
  if (registered) return Promise.resolve();
  if (registerPromise) return registerPromise;
  registerPromise = import("@react-pdf/renderer")
    .then(({ Font }) => {
      registerPdfFonts(Font, baseUrl);
    })
    .catch((error) => {
      registerPromise = null;
      throw error;
    });
  return registerPromise;
}

export function resetPdfFontsForTests() {
  registered = false;
  registerPromise = null;
}
