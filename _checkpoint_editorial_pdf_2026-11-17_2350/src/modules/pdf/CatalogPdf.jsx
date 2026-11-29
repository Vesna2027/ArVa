/**
 * PDF-каталог: сетка 3 или 4 в ряд. Без обложки A/B.
 */
import { Document, Page, View, StyleSheet } from "@react-pdf/renderer";
import { pdfTheme } from "./theme.js";
import PdfFooter from "./components/PdfFooter.jsx";
import PdfText from "./components/PdfText.jsx";
import ProductTile from "./components/ProductTile.jsx";

const PAGE_W = 595.28;
const PAGE_H = 841.89;

function pageMetrics(columns) {
  const cols = columns === 4 ? 4 : 3;
  const margin = pdfTheme.page.margin;
  const gap = pdfTheme.grid.gap;
  const footerBand = pdfTheme.page.footerBand;
  const titleBlock = pdfTheme.grid.titleBlock;
  const usableW = PAGE_W - margin * 2;
  const tileW = (usableW - gap * (cols - 1)) / cols;
  const photoH = Math.round(tileW / pdfTheme.grid.photoAspect);
  const captionH = cols === 4 ? 32 : pdfTheme.grid.captionMin;
  const tileH = photoH + captionH;
  const rowsPerPage = pdfTheme.grid.rowsPerPage; // 2
  const contentTop = margin;
  const contentBottom = margin + footerBand;
  // На первой странице заголовок занимает место в потоке — проверяем, что 2 ряда всё ещё влезают.
  const usableFirst = PAGE_H - contentTop - contentBottom - titleBlock;
  const rowsFirst = Math.max(1, Math.floor((usableFirst + gap) / (tileH + gap)));
  return {
    cols,
    margin,
    gap,
    tileW,
    photoH,
    tileH,
    rowsPerPage,
    rowsFirst: Math.min(rowsPerPage, rowsFirst),
    perPage: cols * rowsPerPage,
    perPageFirst: cols * Math.min(rowsPerPage, rowsFirst),
    contentTop,
    contentBottom,
    compact: cols === 4
  };
}

function chunkPages(list, perPage) {
  const pages = [];
  for (let i = 0; i < list.length; i += perPage) {
    pages.push(list.slice(i, i + perPage));
  }
  if (!pages.length) pages.push([]);
  return pages;
}

function chunkRows(list, cols) {
  const rows = [];
  for (let i = 0; i < list.length; i += cols) {
    rows.push(list.slice(i, i + cols));
  }
  return rows;
}

const styles = StyleSheet.create({
  page: {
    backgroundColor: pdfTheme.colors.bg,
    color: pdfTheme.colors.ink
  },
  titleRow: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    marginBottom: 4,
    gap: 10
  },
  titleLine: {
    flexGrow: 1,
    height: 1,
    backgroundColor: pdfTheme.colors.accent,
    maxWidth: 72
  },
  titleText: {
    fontSize: 13,
    fontWeight: 500,
    color: pdfTheme.colors.ink,
    letterSpacing: 0.8,
    textAlign: "center"
  },
  tagline: {
    fontSize: 8,
    color: pdfTheme.colors.mute,
    textAlign: "center",
    marginBottom: 12
  },
  row: {
    flexDirection: "row",
    marginBottom: pdfTheme.grid.gap
  }
});

function CatalogTitle({ title }) {
  return (
    <View>
      <View style={styles.titleRow}>
        <View style={styles.titleLine} />
        <PdfText variant="display" style={styles.titleText}>{title}</PdfText>
        <View style={styles.titleLine} />
      </View>
      <PdfText style={styles.tagline}>{pdfTheme.brand.tagline}</PdfText>
    </View>
  );
}

/**
 * @param {{
 *   title?: string,
 *   products?: object[],
 *   formedAt?: Date | string,
 *   showPrices?: boolean,
 *   showStatus?: boolean,
 *   columns?: 3 | 4
 * }} props
 */
export default function CatalogPdf({
  title = "Каталог ARVA",
  products = [],
  formedAt = new Date(),
  showPrices = true,
  showStatus = true,
  columns = 3
}) {
  const m = pageMetrics(columns);
  const list = Array.isArray(products) ? products : [];
  // Первая страница может вместить меньше рядов из‑за заголовка
  const pages = [];
  if (!list.length) {
    pages.push([]);
  } else {
    const first = list.slice(0, m.perPageFirst);
    pages.push(first);
    for (let i = first.length; i < list.length; i += m.perPage) {
      pages.push(list.slice(i, i + m.perPage));
    }
  }

  return (
    <Document
      title={title}
      author="ARVA"
      subject="Каталог украшений"
      language="ru"
    >
      {pages.map((pageItems, pageIndex) => {
        const isFirst = pageIndex === 0;
        const rows = chunkRows(pageItems, m.cols);
        return (
          <Page
            key={`p-${pageIndex}`}
            size={pdfTheme.page.size}
            style={[
              styles.page,
              {
                paddingTop: m.contentTop,
                paddingBottom: m.contentBottom,
                paddingHorizontal: m.margin
              }
            ]}
          >
            {isFirst ? <CatalogTitle title={title} /> : null}
            {rows.map((row, rowIndex) => (
              <View key={`r-${pageIndex}-${rowIndex}`} style={styles.row} wrap={false}>
                {row.map((product, colIndex) => (
                  <View
                    key={String(product && product.id || colIndex)}
                    style={{
                      width: m.tileW,
                      marginRight: colIndex < row.length - 1 ? m.gap : 0
                    }}
                    wrap={false}
                  >
                    <ProductTile
                      product={product}
                      photoHeight={m.photoH}
                      showPrices={showPrices}
                      showStatus={showStatus}
                      compact={m.compact}
                    />
                  </View>
                ))}
                {row.length < m.cols
                  ? Array.from({ length: m.cols - row.length }).map((_, i) => (
                    <View
                      key={`pad-${i}`}
                      style={{ width: m.tileW, marginRight: i < m.cols - row.length - 1 ? m.gap : 0 }}
                    />
                  ))
                  : null}
              </View>
            ))}
            <PdfFooter formedAt={formedAt} />
          </Page>
        );
      })}
    </Document>
  );
}

/** Для тестов / отчёта: сколько товаров на странице при N колонках. */
export function catalogGridPerPage(columns = 3) {
  return pageMetrics(columns).perPage;
}
