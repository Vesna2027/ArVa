/**
 * Лёгкие хелперы. CatalogPdf / EditorialCatalogPdf и @react-pdf/renderer —
 * только через динамический import() (см. downloadCatalogPdf в catalogExport.js).
 */

export { pdfTheme, PDF_MM } from "./theme.js";
export {
  formatPdfPrice,
  formatPdfDate,
  formatPdfFileDate,
  catalogPdfFilename
} from "./format.js";
export { ensurePdfFonts, registerPdfFonts, pdfFontPaths } from "./fonts.js";
export { downloadPdfDocument } from "./download.js";
export { toPdfImageSrc, isPdfReadyImage } from "./images.js";
export {
  storefrontProductImages,
  collectProductPhotoSrcs,
  prepareProductPhotos,
  prepareCatalogProducts
} from "./photos.js";
export { catalogPdfNeedsHeavyWarning } from "./format.js";
export {
  packEditorialProductPages,
  groupProductsByCategory,
  buildEditorialToc,
  prefersSoloPage,
  productShortDescription
} from "./editorialLayout.js";
export { getArvaSellerProfile, ARVA_SELLER_PROFILE } from "./sellerProfile.js";
export {
  invoiceNumberFromOrder,
  invoiceFilename,
  amountInWordsKzt,
  buildInvoiceLines
} from "./invoiceFormat.js";
