/**
 * Журнальный PDF-каталог ArVa.
 * Классическая сетка (CatalogPdf) не меняется — это отдельный режим.
 */
import { Document, Page, View, Image, StyleSheet } from "@react-pdf/renderer";
import { pdfTheme } from "./theme.js";
import {
  formatPdfPrice,
  formatPdfDate,
  formatPdfProductTitle,
  formatPdfStatus,
  formatPdfStatusMark
} from "./format.js";
import {
  packEditorialProductPages,
  productShortDescription,
  productMainPhoto,
  productExtraPhotos
} from "./editorialLayout.js";
import PdfText from "./components/PdfText.jsx";
import PdfFooter from "./components/PdfFooter.jsx";
import PdfImageFrame from "./components/PdfImageFrame.jsx";

const PAGE_W = 595.28;
const MARGIN = pdfTheme.page.margin;
const CONTENT_W = PAGE_W - MARGIN * 2;
const SLOGAN = "Украшения с характером";
const BRAND_COPY =
  "ArVa — авторские украшения ручной работы из натурального жемчуга и природных камней. Каждое украшение создаётся с вниманием к деталям, чтобы подчеркнуть индивидуальность женщины.";

const CARE_TIPS = [
  "Снимайте украшения перед водой, спортом и сном.",
  "Храните каждое изделие отдельно, чтобы камни и жемчуг не царапались.",
  "Протирайте мягкой сухой тканью после носки."
];

const styles = StyleSheet.create({
  page: {
    backgroundColor: pdfTheme.colors.bg,
    color: pdfTheme.colors.ink
  },
  cover: {
    paddingTop: 56,
    paddingBottom: MARGIN,
    paddingHorizontal: MARGIN,
    flex: 1
  },
  coverBrand: {
    fontSize: 42,
    fontWeight: 500,
    color: pdfTheme.colors.accent,
    letterSpacing: 6,
    textAlign: "center",
    marginBottom: 10
  },
  coverTitle: {
    fontSize: 16,
    fontWeight: 500,
    textAlign: "center",
    letterSpacing: 0.6,
    marginBottom: 6
  },
  coverSlogan: {
    fontSize: 11,
    color: pdfTheme.colors.mute,
    textAlign: "center",
    marginBottom: 22
  },
  coverPhoto: {
    height: 480,
    backgroundColor: pdfTheme.colors.bgSoft,
    borderRadius: 8,
    alignItems: "center",
    justifyContent: "center",
    overflow: "hidden"
  },
  coverImage: {
    width: "100%",
    height: "100%",
    objectFit: "contain"
  },
  coverMeta: {
    marginTop: 14,
    fontSize: 8,
    color: pdfTheme.colors.mute,
    textAlign: "center"
  },
  brandPage: {
    paddingTop: MARGIN + 8,
    paddingBottom: MARGIN + 28,
    paddingHorizontal: MARGIN
  },
  brandEyebrow: {
    fontSize: 8,
    color: pdfTheme.colors.accent,
    letterSpacing: 1.2,
    marginBottom: 8,
    fontWeight: 600
  },
  brandTitle: {
    fontSize: 20,
    fontWeight: 500,
    marginBottom: 14
  },
  brandBody: {
    fontSize: 11,
    lineHeight: 1.45,
    color: pdfTheme.colors.ink,
    marginBottom: 18
  },
  brandPhoto: {
    height: 300,
    backgroundColor: pdfTheme.colors.bgSoft,
    borderRadius: 8,
    overflow: "hidden",
    alignItems: "center",
    justifyContent: "center"
  },
  productPage: {
    paddingTop: MARGIN,
    paddingBottom: MARGIN + 28,
    paddingHorizontal: MARGIN
  },
  soloRow: {
    flexDirection: "row",
    gap: 14
  },
  soloPhotoCol: {
    width: CONTENT_W * 0.52
  },
  soloInfoCol: {
    width: CONTENT_W * 0.48 - 14,
    justifyContent: "flex-start"
  },
  soloExtras: {
    marginTop: 8,
    flexDirection: "row",
    gap: 6
  },
  soloExtraItem: {
    width: "48%"
  },
  category: {
    fontSize: 8,
    color: pdfTheme.colors.accent,
    fontWeight: 600,
    letterSpacing: 0.8,
    marginBottom: 4,
    textTransform: "uppercase"
  },
  productName: {
    fontSize: 14,
    fontWeight: 500,
    marginBottom: 6,
    lineHeight: 1.25
  },
  productNameCompact: {
    fontSize: 11,
    fontWeight: 500,
    marginBottom: 3,
    textAlign: "center"
  },
  metaLine: {
    fontSize: 9,
    color: pdfTheme.colors.ink,
    marginBottom: 3
  },
  muteLine: {
    fontSize: 8.5,
    color: pdfTheme.colors.mute,
    marginBottom: 3,
    lineHeight: 1.35
  },
  price: {
    fontSize: 12,
    fontWeight: 600,
    marginTop: 8,
    marginBottom: 4
  },
  status: {
    fontSize: 8,
    color: pdfTheme.colors.mute,
    marginBottom: 4
  },
  duoRow: {
    flexDirection: "row",
    gap: 14
  },
  duoCol: {
    width: (CONTENT_W - 14) / 2
  },
  duoPhoto: {
    height: 300,
    marginBottom: 8
  },
  trioGrid: {
    flexDirection: "row",
    gap: 10
  },
  trioCol: {
    width: (CONTENT_W - 20) / 3
  },
  trioPhoto: {
    height: 240,
    marginBottom: 8
  },
  trioPrice: {
    fontSize: 9,
    fontWeight: 600,
    textAlign: "center",
    marginTop: 2
  },
  trioStatus: {
    fontSize: 7,
    color: pdfTheme.colors.mute,
    textAlign: "center",
    marginTop: 2
  },
  closing: {
    paddingTop: 72,
    paddingBottom: MARGIN,
    paddingHorizontal: MARGIN,
    alignItems: "center"
  },
  closingBrand: {
    fontSize: 36,
    fontWeight: 500,
    color: pdfTheme.colors.accent,
    letterSpacing: 5,
    marginBottom: 10
  },
  closingSlogan: {
    fontSize: 12,
    color: pdfTheme.colors.mute,
    marginBottom: 28
  },
  closingBlock: {
    width: "100%",
    maxWidth: 360,
    marginBottom: 18,
    padding: 14,
    backgroundColor: pdfTheme.colors.bgSoft,
    borderRadius: 8
  },
  closingLabel: {
    fontSize: 9,
    fontWeight: 600,
    color: pdfTheme.colors.accent,
    marginBottom: 8,
    letterSpacing: 0.6
  },
  closingLine: {
    fontSize: 9.5,
    color: pdfTheme.colors.ink,
    marginBottom: 5,
    lineHeight: 1.35
  },
  placeholder: {
    fontSize: 18,
    fontWeight: 500,
    color: pdfTheme.colors.accent,
    letterSpacing: 2
  }
});

function textOrEmpty(value) {
  return String(value || "").trim();
}

function CoverPage({ title, coverSrc, formedAt, count }) {
  return (
    <Page size={pdfTheme.page.size} style={styles.page}>
      <View style={styles.cover}>
        <PdfText variant="display" style={styles.coverBrand}>{pdfTheme.brand.name}</PdfText>
        <PdfText variant="display" style={styles.coverTitle}>
          {textOrEmpty(title) || "Каталог украшений"}
        </PdfText>
        <PdfText style={styles.coverSlogan}>{SLOGAN}</PdfText>
        <View style={styles.coverPhoto}>
          {coverSrc ? (
            <Image src={coverSrc} style={styles.coverImage} />
          ) : (
            <PdfText variant="display" style={styles.placeholder}>{pdfTheme.brand.name}</PdfText>
          )}
        </View>
        <PdfText style={styles.coverMeta}>
          {formatPdfDate(formedAt)} · изделий: {count}
        </PdfText>
      </View>
    </Page>
  );
}

function BrandPage({ brandSrc, formedAt }) {
  return (
    <Page size={pdfTheme.page.size} style={styles.page}>
      <View style={styles.brandPage}>
        <PdfText style={styles.brandEyebrow}>О бренде</PdfText>
        <PdfText variant="display" style={styles.brandTitle}>{SLOGAN}</PdfText>
        <PdfText style={styles.brandBody}>{BRAND_COPY}</PdfText>
        <View style={styles.brandPhoto}>
          {brandSrc ? (
            <Image src={brandSrc} style={styles.coverImage} />
          ) : (
            <PdfText variant="display" style={styles.placeholder}>{pdfTheme.brand.name}</PdfText>
          )}
        </View>
      </View>
      <PdfFooter formedAt={formedAt} />
    </Page>
  );
}

function ProductFacts({ product, showPrices, showStatus, compact }) {
  const category = textOrEmpty(product.category);
  const materials = textOrEmpty(product.materials);
  const fit = textOrEmpty(product.fit);
  const blurb = productShortDescription(product);
  const price = showPrices ? formatPdfPrice(product.price, product.currency || "KZT") : "";
  const status = showStatus
    ? (compact ? formatPdfStatusMark(product.status) : formatPdfStatus(product.status))
    : "";

  return (
    <View>
      {category ? <PdfText style={styles.category}>{category}</PdfText> : null}
      <PdfText variant="display" style={compact ? styles.productNameCompact : styles.productName}>
        {formatPdfProductTitle(product)}
      </PdfText>
      {materials ? (
        <PdfText style={compact ? styles.muteLine : styles.metaLine}>
          {compact ? materials : `Материалы: ${materials}`}
        </PdfText>
      ) : null}
      {fit ? (
        <PdfText style={compact ? styles.muteLine : styles.metaLine}>
          {compact ? `Размер ${fit}` : `Размер: ${fit}`}
        </PdfText>
      ) : null}
      {blurb && !compact ? <PdfText style={styles.muteLine}>{blurb}</PdfText> : null}
      {blurb && compact ? (
        <PdfText style={styles.muteLine}>
          {blurb.length > 110 ? `${blurb.slice(0, 108)}…` : blurb}
        </PdfText>
      ) : null}
      {price ? <PdfText style={compact ? styles.trioPrice : styles.price}>{price}</PdfText> : null}
      {status ? <PdfText style={compact ? styles.trioStatus : styles.status}>{status}</PdfText> : null}
    </View>
  );
}

function SoloProductPage({ product, showPrices, showStatus, formedAt }) {
  const main = productMainPhoto(product);
  const extras = productExtraPhotos(product).slice(0, 2);
  return (
    <Page size={pdfTheme.page.size} style={styles.page} wrap={false}>
      <View style={styles.productPage} wrap={false}>
        <View style={styles.soloRow} wrap={false}>
          <View style={styles.soloPhotoCol} wrap={false}>
            <PdfImageFrame src={main} height={extras.length ? 360 : 440} />
            {extras.length ? (
              <View style={styles.soloExtras}>
                {extras.map((src, index) => (
                  <View key={`ex-${index}`} style={styles.soloExtraItem} wrap={false}>
                    <PdfImageFrame src={src} height={78} />
                  </View>
                ))}
              </View>
            ) : null}
          </View>
          <View style={styles.soloInfoCol} wrap={false}>
            <ProductFacts product={product} showPrices={showPrices} showStatus={showStatus} />
          </View>
        </View>
      </View>
      <PdfFooter formedAt={formedAt} />
    </Page>
  );
}

function DuoProductPage({ items, showPrices, showStatus, formedAt }) {
  return (
    <Page size={pdfTheme.page.size} style={styles.page} wrap={false}>
      <View style={styles.productPage} wrap={false}>
        <View style={styles.duoRow} wrap={false}>
          {items.map((product, index) => (
            <View key={String(product && product.id || index)} style={styles.duoCol} wrap={false}>
              <View style={styles.duoPhoto}>
                <PdfImageFrame src={productMainPhoto(product)} height={300} />
              </View>
              <ProductFacts product={product} showPrices={showPrices} showStatus={showStatus} compact />
            </View>
          ))}
        </View>
      </View>
      <PdfFooter formedAt={formedAt} />
    </Page>
  );
}

function TrioProductPage({ items, showPrices, showStatus, formedAt }) {
  return (
    <Page size={pdfTheme.page.size} style={styles.page} wrap={false}>
      <View style={styles.productPage} wrap={false}>
        <View style={styles.trioGrid} wrap={false}>
          {items.map((product, index) => (
            <View key={String(product && product.id || index)} style={styles.trioCol} wrap={false}>
              <View style={styles.trioPhoto}>
                <PdfImageFrame src={productMainPhoto(product)} height={240} />
              </View>
              <ProductFacts product={product} showPrices={showPrices} showStatus={showStatus} compact />
            </View>
          ))}
        </View>
      </View>
      <PdfFooter formedAt={formedAt} />
    </Page>
  );
}

function formatWhatsApp(digits) {
  const value = String(digits || "").replace(/\D/g, "");
  if (value.length === 11 && value.startsWith("7")) {
    return `+7 ${value.slice(1, 4)} ${value.slice(4, 7)} ${value.slice(7, 9)} ${value.slice(9)}`;
  }
  if (value) return `+${value}`;
  return "";
}

function ClosingPage({ contacts }) {
  const whatsapp = formatWhatsApp(contacts && contacts.whatsapp);
  const telegram = String(contacts && contacts.telegram || "").trim().replace(/^@/, "");
  const lines = [];
  lines.push(pdfTheme.brand.instagram);
  if (whatsapp) lines.push(`WhatsApp: ${whatsapp}`);
  if (telegram) lines.push(`Telegram: @${telegram}`);

  return (
    <Page size={pdfTheme.page.size} style={styles.page}>
      <View style={styles.closing}>
        <PdfText variant="display" style={styles.closingBrand}>{pdfTheme.brand.name}</PdfText>
        <PdfText style={styles.closingSlogan}>{SLOGAN}</PdfText>

        <View style={styles.closingBlock}>
          <PdfText style={styles.closingLabel}>Уход</PdfText>
          {CARE_TIPS.map((tip) => (
            <PdfText key={tip} style={styles.closingLine}>• {tip}</PdfText>
          ))}
        </View>

        <View style={styles.closingBlock}>
          <PdfText style={styles.closingLabel}>Контакты</PdfText>
          {lines.map((line) => (
            <PdfText key={line} style={styles.closingLine}>{line}</PdfText>
          ))}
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
 *   brandImageSrc?: string,
 *   contacts?: { whatsapp?: string, telegram?: string }
 * }} props
 */
export default function EditorialCatalogPdf({
  title = "Каталог украшений",
  products = [],
  formedAt = new Date(),
  showPrices = true,
  showStatus = true,
  brandImageSrc = "",
  contacts = {}
}) {
  const list = Array.isArray(products) ? products.filter(Boolean) : [];
  const pages = packEditorialProductPages(list);
  const coverSrc =
    productMainPhoto(list.find((item) => productMainPhoto(item))) || "";
  const brandSrc = brandImageSrc || coverSrc;

  return (
    <Document
      title={textOrEmpty(title) || "Каталог украшений"}
      author="ARVA"
      subject="Журнальный каталог украшений"
      language="ru"
    >
      <CoverPage
        title={title}
        coverSrc={coverSrc}
        formedAt={formedAt}
        count={list.length}
      />
      <BrandPage brandSrc={brandSrc} formedAt={formedAt} />
      {pages.map((page, index) => {
        const key = `ed-${index}-${page.kind}`;
        if (page.kind === 1) {
          return (
            <SoloProductPage
              key={key}
              product={page.items[0]}
              showPrices={showPrices}
              showStatus={showStatus}
              formedAt={formedAt}
            />
          );
        }
        if (page.kind === 2) {
          return (
            <DuoProductPage
              key={key}
              items={page.items}
              showPrices={showPrices}
              showStatus={showStatus}
              formedAt={formedAt}
            />
          );
        }
        return (
          <TrioProductPage
            key={key}
            items={page.items}
            showPrices={showPrices}
            showStatus={showStatus}
            formedAt={formedAt}
          />
        );
      })}
      <ClosingPage contacts={contacts} />
    </Document>
  );
}
