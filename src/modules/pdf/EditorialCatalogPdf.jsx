/**
 * Журнальный PDF-каталог ArVa — макет по утверждённому образцу.
 * Классическая сетка (CatalogPdf) не затрагивается.
 *
 * Заголовки: Unbounded (локальный display). Cormorant/Fraunces в проекте
 * как TTF нет — без загрузки внешних файлов используем Unbounded.
 */
import { Document, Page, View, Image, StyleSheet } from "@react-pdf/renderer";
import { pdfTheme } from "./theme.js";
import {
  formatPdfPrice,
  formatPdfProductTitle,
  formatPdfStatusMark
} from "./format.js";
import {
  packEditorialProductPages,
  buildEditorialToc,
  productShortDescription,
  productMainPhoto
} from "./editorialLayout.js";
import PdfText from "./components/PdfText.jsx";

const PAGE_W = 595.28;
const PAGE_H = 841.89;
const MARGIN = pdfTheme.page.margin;
const CONTENT_W = PAGE_W - MARGIN * 2;
const SLOGAN = "Украшения с характером";
const BRAND_HEADLINE = "Потому что в украшениях — твоя история";
const BRAND_COPY =
  "ArVa — авторские украшения ручной работы из натурального жемчуга и природных камней. Каждое украшение создаётся с вниманием к деталям, чтобы подчеркнуть индивидуальность женщины.";
const CARE_TIPS = [
  "Избегайте контакта с водой, косметикой и парфюмом.",
  "Храните украшения в отдельной коробочке или мешочке.",
  "Снимайте перед сном и активным спортом.",
  "Протирайте мягкой сухой тканью после носки."
];

/** Высота фото в ряду (3 изделия) — крупно, но без переполнения A4. */
const ROW_PHOTO = 188;
const ROW_GAP = 16;

const styles = StyleSheet.create({
  page: {
    backgroundColor: pdfTheme.colors.bg,
    color: pdfTheme.colors.ink
  },
  cover: {
    paddingTop: 36,
    paddingBottom: MARGIN,
    paddingHorizontal: MARGIN,
    height: PAGE_H
  },
  coverBrand: {
    fontSize: 48,
    fontWeight: 500,
    color: pdfTheme.colors.ink,
    letterSpacing: 1,
    marginBottom: 6
  },
  coverTitle: {
    fontSize: 11,
    fontWeight: 500,
    color: pdfTheme.colors.mute,
    letterSpacing: 2.4,
    textTransform: "uppercase",
    marginBottom: 18
  },
  coverPhoto: {
    height: 560,
    backgroundColor: pdfTheme.colors.bgSoft,
    borderRadius: 6,
    overflow: "hidden",
    alignItems: "center",
    justifyContent: "center"
  },
  coverImage: {
    width: "100%",
    height: "100%",
    objectFit: "contain"
  },
  coverSloganBox: {
    marginTop: 16,
    alignSelf: "flex-start",
    paddingVertical: 10,
    paddingHorizontal: 14,
    backgroundColor: pdfTheme.colors.bgSoft,
    borderRadius: 4,
    borderLeftWidth: 2,
    borderLeftColor: pdfTheme.colors.accent
  },
  coverSlogan: {
    fontSize: 12,
    fontWeight: 500,
    color: pdfTheme.colors.ink
  },
  brandPage: {
    paddingTop: MARGIN,
    paddingBottom: MARGIN + 20,
    paddingHorizontal: MARGIN
  },
  brandHeader: {
    flexDirection: "row",
    alignItems: "center",
    marginBottom: 18,
    gap: 12
  },
  brandHeaderName: {
    fontSize: 16,
    fontWeight: 500,
    color: pdfTheme.colors.ink,
    letterSpacing: 1
  },
  brandHeaderLine: {
    flexGrow: 1,
    height: 1,
    backgroundColor: pdfTheme.colors.line
  },
  brandSplit: {
    flexDirection: "row",
    gap: 18
  },
  brandCopyCol: {
    width: CONTENT_W * 0.48,
    paddingRight: 4
  },
  brandPhotoCol: {
    width: CONTENT_W * 0.52 - 18
  },
  brandHeadline: {
    fontSize: 18,
    fontWeight: 500,
    lineHeight: 1.3,
    marginBottom: 12,
    color: pdfTheme.colors.ink
  },
  brandBody: {
    fontSize: 9.5,
    lineHeight: 1.45,
    color: pdfTheme.colors.ink,
    marginBottom: 18
  },
  tocLabel: {
    fontSize: 8,
    fontWeight: 600,
    color: pdfTheme.colors.accent,
    letterSpacing: 1.2,
    marginBottom: 8,
    textTransform: "uppercase"
  },
  tocRow: {
    flexDirection: "row",
    alignItems: "flex-end",
    marginBottom: 8
  },
  tocNum: {
    fontSize: 11,
    fontWeight: 500,
    color: pdfTheme.colors.ink,
    width: 28
  },
  tocTitle: {
    fontSize: 11,
    color: pdfTheme.colors.ink,
    flexGrow: 1
  },
  tocDots: {
    flexGrow: 1,
    borderBottomWidth: 1,
    borderBottomColor: pdfTheme.colors.line,
    marginHorizontal: 6,
    marginBottom: 3
  },
  brandPhoto: {
    height: 420,
    backgroundColor: pdfTheme.colors.bgSoft,
    borderRadius: 6,
    overflow: "hidden",
    alignItems: "center",
    justifyContent: "center"
  },
  brandFooterNote: {
    marginTop: 16,
    fontSize: 10,
    fontWeight: 500,
    color: pdfTheme.colors.accent
  },
  productPage: {
    paddingTop: MARGIN,
    paddingBottom: MARGIN + 24,
    paddingHorizontal: MARGIN
  },
  productHeader: {
    flexDirection: "row",
    alignItems: "center",
    marginBottom: 14,
    gap: 10
  },
  productHeaderBrand: {
    fontSize: 12,
    fontWeight: 500,
    letterSpacing: 1.2,
    color: pdfTheme.colors.ink
  },
  productHeaderLine: {
    flexGrow: 1,
    height: 1,
    backgroundColor: pdfTheme.colors.line
  },
  productHeaderSection: {
    fontSize: 12,
    fontWeight: 500,
    color: pdfTheme.colors.ink
  },
  productRow: {
    flexDirection: "row",
    gap: 14,
    marginBottom: ROW_GAP,
    alignItems: "flex-start"
  },
  productPhoto: {
    width: ROW_PHOTO,
    height: ROW_PHOTO,
    backgroundColor: pdfTheme.colors.bgSoft,
    borderRadius: 6,
    overflow: "hidden",
    alignItems: "center",
    justifyContent: "center"
  },
  productImage: {
    width: "100%",
    height: "100%",
    objectFit: "contain"
  },
  productInfo: {
    flexGrow: 1,
    width: CONTENT_W - ROW_PHOTO - 14,
    paddingTop: 4,
    paddingRight: 4
  },
  productName: {
    fontSize: 13,
    fontWeight: 500,
    marginBottom: 5,
    lineHeight: 1.25,
    color: pdfTheme.colors.ink
  },
  productCategory: {
    fontSize: 8,
    color: pdfTheme.colors.accent,
    letterSpacing: 0.8,
    marginBottom: 4,
    textTransform: "uppercase"
  },
  productDesc: {
    fontSize: 8.5,
    lineHeight: 1.35,
    color: pdfTheme.colors.mute,
    marginBottom: 6
  },
  productMeta: {
    fontSize: 8.5,
    color: pdfTheme.colors.ink,
    marginBottom: 2
  },
  productMetaLabel: {
    fontSize: 8,
    color: pdfTheme.colors.mute,
    marginBottom: 1
  },
  productPrice: {
    fontSize: 13,
    fontWeight: 600,
    color: pdfTheme.colors.ink,
    marginTop: 8
  },
  productStatus: {
    fontSize: 8,
    color: pdfTheme.colors.mute,
    marginTop: 3
  },
  pageNum: {
    position: "absolute",
    right: MARGIN,
    bottom: 16,
    fontSize: 10,
    color: pdfTheme.colors.mute
  },
  closing: {
    paddingTop: MARGIN + 8,
    paddingBottom: MARGIN,
    paddingHorizontal: MARGIN
  },
  closingHeader: {
    fontSize: 22,
    fontWeight: 500,
    marginBottom: 16,
    color: pdfTheme.colors.ink
  },
  closingSplit: {
    flexDirection: "row",
    gap: 16,
    marginBottom: 20
  },
  closingTips: {
    width: CONTENT_W * 0.52,
    gap: 10
  },
  tipRow: {
    flexDirection: "row",
    gap: 8,
    marginBottom: 8,
    alignItems: "flex-start"
  },
  tipMark: {
    width: 14,
    fontSize: 10,
    color: pdfTheme.colors.accent,
    fontWeight: 600
  },
  tipText: {
    flexGrow: 1,
    fontSize: 9.5,
    lineHeight: 1.4,
    color: pdfTheme.colors.ink
  },
  closingPhoto: {
    width: CONTENT_W * 0.48 - 16,
    height: 280,
    backgroundColor: pdfTheme.colors.bgSoft,
    borderRadius: 6,
    overflow: "hidden",
    alignItems: "center",
    justifyContent: "center"
  },
  closingThanks: {
    fontSize: 12,
    fontWeight: 500,
    color: pdfTheme.colors.ink,
    marginBottom: 6
  },
  closingSign: {
    fontSize: 10,
    color: pdfTheme.colors.mute,
    marginBottom: 18
  },
  closingBrandRow: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "flex-end",
    borderTopWidth: 1,
    borderTopColor: pdfTheme.colors.line,
    paddingTop: 14
  },
  closingBrand: {
    fontSize: 20,
    fontWeight: 500,
    color: pdfTheme.colors.ink,
    letterSpacing: 1
  },
  closingSlogan: {
    fontSize: 9,
    color: pdfTheme.colors.mute,
    marginTop: 4
  },
  closingIg: {
    fontSize: 11,
    fontWeight: 500,
    color: pdfTheme.colors.accent
  },
  closingExtra: {
    fontSize: 8.5,
    color: pdfTheme.colors.mute,
    marginTop: 4,
    textAlign: "right"
  },
  placeholder: {
    fontSize: 16,
    fontWeight: 500,
    color: pdfTheme.colors.accent,
    letterSpacing: 2
  }
});

function textOrEmpty(value) {
  return String(value || "").trim();
}

function clipText(value, max) {
  const text = textOrEmpty(value);
  if (!text) return "";
  if (text.length <= max) return text;
  return `${text.slice(0, Math.max(0, max - 1)).trim()}…`;
}

function formatPageNum(n) {
  const value = Number(n) || 0;
  return String(value).padStart(2, "0");
}

function formatWhatsApp(digits) {
  const value = String(digits || "").replace(/\D/g, "");
  if (value.length === 11 && value.startsWith("7")) {
    return `+7 ${value.slice(1, 4)} ${value.slice(4, 7)} ${value.slice(7, 9)} ${value.slice(9)}`;
  }
  if (value) return `+${value}`;
  return "";
}

function CoverPage({ title, coverSrc }) {
  return (
    <Page size={pdfTheme.page.size} style={styles.page}>
      <View style={styles.cover}>
        <PdfText variant="display" style={styles.coverBrand}>{pdfTheme.brand.name}</PdfText>
        <PdfText style={styles.coverTitle}>
          {textOrEmpty(title) || "Каталог украшений"}
        </PdfText>
        <View style={styles.coverPhoto}>
          {coverSrc ? (
            <Image src={coverSrc} style={styles.coverImage} />
          ) : (
            <PdfText variant="display" style={styles.placeholder}>{pdfTheme.brand.name}</PdfText>
          )}
        </View>
        <View style={styles.coverSloganBox}>
          <PdfText variant="display" style={styles.coverSlogan}>{SLOGAN}</PdfText>
        </View>
      </View>
    </Page>
  );
}

function BrandPage({ brandSrc, toc }) {
  return (
    <Page size={pdfTheme.page.size} style={styles.page}>
      <View style={styles.brandPage}>
        <View style={styles.brandHeader}>
          <PdfText variant="display" style={styles.brandHeaderName}>{pdfTheme.brand.name}</PdfText>
          <View style={styles.brandHeaderLine} />
        </View>
        <View style={styles.brandSplit}>
          <View style={styles.brandCopyCol}>
            <PdfText variant="display" style={styles.brandHeadline}>{BRAND_HEADLINE}</PdfText>
            <PdfText style={styles.brandBody}>{BRAND_COPY}</PdfText>
            <PdfText style={styles.tocLabel}>Содержание</PdfText>
            {(toc || []).map((item) => (
              <View key={`${item.title}-${item.pageNumber}`} style={styles.tocRow} wrap={false}>
                <PdfText style={styles.tocNum}>{formatPageNum(item.pageNumber)}</PdfText>
                <PdfText style={styles.tocTitle}>{item.title}</PdfText>
              </View>
            ))}
            <PdfText style={styles.brandFooterNote}>Носи то, что вдохновляет</PdfText>
          </View>
          <View style={styles.brandPhotoCol}>
            <View style={styles.brandPhoto}>
              {brandSrc ? (
                <Image src={brandSrc} style={styles.coverImage} />
              ) : (
                <PdfText variant="display" style={styles.placeholder}>{pdfTheme.brand.name}</PdfText>
              )}
            </View>
          </View>
        </View>
      </View>
    </Page>
  );
}

function ProductRow({ product, showPrices, showStatus, showCategory }) {
  const src = productMainPhoto(product);
  const materials = textOrEmpty(product.materials);
  const fit = textOrEmpty(product.fit);
  const blurb = clipText(productShortDescription(product), 160);
  const price = showPrices ? formatPdfPrice(product.price, product.currency || "KZT") : "";
  const status = showStatus ? formatPdfStatusMark(product.status) : "";
  const category = textOrEmpty(product.category);

  return (
    <View style={styles.productRow} wrap={false}>
      <View style={styles.productPhoto}>
        {src ? (
          <Image src={src} style={styles.productImage} />
        ) : (
          <PdfText variant="display" style={styles.placeholder}>{pdfTheme.brand.name}</PdfText>
        )}
      </View>
      <View style={styles.productInfo}>
        {showCategory && category ? (
          <PdfText style={styles.productCategory}>{category}</PdfText>
        ) : null}
        <PdfText variant="display" style={styles.productName}>
          {textOrEmpty(product.name) || formatPdfProductTitle(product)}
        </PdfText>
        {blurb ? <PdfText style={styles.productDesc}>{blurb}</PdfText> : null}
        {fit ? (
          <View>
            <PdfText style={styles.productMetaLabel}>Размер</PdfText>
            <PdfText style={styles.productMeta}>{fit}</PdfText>
          </View>
        ) : null}
        {materials ? (
          <View>
            <PdfText style={styles.productMetaLabel}>Материалы</PdfText>
            <PdfText style={styles.productMeta}>{clipText(materials, 90)}</PdfText>
          </View>
        ) : null}
        {price ? <PdfText style={styles.productPrice}>{price}</PdfText> : null}
        {status ? <PdfText style={styles.productStatus}>{status}</PdfText> : null}
      </View>
    </View>
  );
}

function CategoryProductPage({ title, items, showPrices, showStatus, pageNumber }) {
  const mixed = title === "Подборка";
  return (
    <Page size={pdfTheme.page.size} style={styles.page} wrap={false}>
      <View style={styles.productPage} wrap={false}>
        <View style={styles.productHeader}>
          <PdfText variant="display" style={styles.productHeaderBrand}>{pdfTheme.brand.name}</PdfText>
          <View style={styles.productHeaderLine} />
          <PdfText variant="display" style={styles.productHeaderSection}>{title}</PdfText>
        </View>
        {items.map((product, index) => (
          <ProductRow
            key={String(product && product.id || index)}
            product={product}
            showPrices={showPrices}
            showStatus={showStatus}
            showCategory={mixed}
          />
        ))}
      </View>
      <PdfText style={styles.pageNum}>{formatPageNum(pageNumber)}</PdfText>
    </Page>
  );
}

function ClosingPage({ contacts, closingSrc }) {
  const whatsapp = formatWhatsApp(contacts && contacts.whatsapp);
  const telegram = String(contacts && contacts.telegram || "").trim().replace(/^@/, "");

  return (
    <Page size={pdfTheme.page.size} style={styles.page}>
      <View style={styles.closing}>
        <PdfText variant="display" style={styles.closingHeader}>Уход за украшениями</PdfText>
        <View style={styles.closingSplit}>
          <View style={styles.closingTips}>
            {CARE_TIPS.map((tip, index) => (
              <View key={tip} style={styles.tipRow} wrap={false}>
                <PdfText style={styles.tipMark}>{String(index + 1).padStart(2, "0")}</PdfText>
                <PdfText style={styles.tipText}>{tip}</PdfText>
              </View>
            ))}
            <PdfText style={[styles.closingThanks, { marginTop: 18 }]}>
              Спасибо, что выбираете ArVa
            </PdfText>
            <PdfText style={styles.closingSign}>С любовью, ваш ArVa</PdfText>
          </View>
          <View style={styles.closingPhoto}>
            {closingSrc ? (
              <Image src={closingSrc} style={styles.coverImage} />
            ) : (
              <PdfText variant="display" style={styles.placeholder}>{pdfTheme.brand.name}</PdfText>
            )}
          </View>
        </View>
        <View style={styles.closingBrandRow}>
          <View>
            <PdfText variant="display" style={styles.closingBrand}>{pdfTheme.brand.name}</PdfText>
            <PdfText style={styles.closingSlogan}>{SLOGAN}</PdfText>
          </View>
          <View>
            <PdfText style={styles.closingIg}>{pdfTheme.brand.instagram}</PdfText>
            {whatsapp ? <PdfText style={styles.closingExtra}>WhatsApp {whatsapp}</PdfText> : null}
            {telegram ? <PdfText style={styles.closingExtra}>Telegram @{telegram}</PdfText> : null}
          </View>
        </View>
      </View>
    </Page>
  );
}

/**
 * @param {{
 *   title?: string,
 *   products?: object[],
 *   formedAt?: Date | string,
 *   showPrices?: boolean,
 *   showStatus?: boolean,
 *   coverImageSrc?: string,
 *   brandImageSrc?: string,
 *   closingImageSrc?: string,
 *   contacts?: { whatsapp?: string, telegram?: string }
 * }} props
 */
export default function EditorialCatalogPdf({
  title = "Каталог украшений",
  products = [],
  showPrices = true,
  showStatus = true,
  coverImageSrc = "",
  brandImageSrc = "",
  closingImageSrc = "",
  contacts = {}
}) {
  const list = Array.isArray(products) ? products.filter(Boolean) : [];
  const productPages = packEditorialProductPages(list);
  const toc = buildEditorialToc(productPages);
  const coverSrc = coverImageSrc || "";
  const brandSrc = brandImageSrc || closingImageSrc || productMainPhoto(list[0]) || "";
  const closingSrc =
    closingImageSrc || brandImageSrc || productMainPhoto(list[list.length - 1]) || "";

  return (
    <Document
      title={textOrEmpty(title) || "Каталог украшений"}
      author="ARVA"
      subject="Журнальный каталог украшений"
      language="ru"
    >
      <CoverPage title={title} coverSrc={coverSrc} />
      <BrandPage brandSrc={brandSrc} toc={toc} />
      {productPages.map((page, index) => (
        <CategoryProductPage
          key={`cat-${index}-${page.title}`}
          title={page.title}
          items={page.items}
          showPrices={showPrices}
          showStatus={showStatus}
          pageNumber={index + 3}
        />
      ))}
      <ClosingPage contacts={contacts} closingSrc={closingSrc} />
    </Document>
  );
}
