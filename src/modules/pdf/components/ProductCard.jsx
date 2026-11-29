import { View, StyleSheet } from "@react-pdf/renderer";
import { pdfTheme } from "../theme.js";
import { formatPdfPrice, formatPdfStatus } from "../format.js";
import PdfText from "./PdfText.jsx";
import PdfImageFrame from "./PdfImageFrame.jsx";

const SPEC_FIELDS = [
  ["materials", "Материалы"],
  ["fittings", "Фурнитура"],
  ["kit", "Комплектация"],
  ["making", "Изготовление"]
];

const styles = StyleSheet.create({
  card: {
    borderWidth: 1,
    borderColor: pdfTheme.colors.line,
    borderRadius: 8,
    padding: 10,
    backgroundColor: pdfTheme.colors.bg,
    marginBottom: 10
  },
  cardCompact: {
    padding: 7,
    marginBottom: 8,
    borderRadius: 7
  },
  name: {
    fontSize: 12,
    fontWeight: 500,
    marginTop: 8,
    marginBottom: 3
  },
  nameCompact: {
    fontSize: 10,
    marginTop: 5,
    marginBottom: 2
  },
  meta: {
    fontSize: pdfTheme.type.small,
    color: pdfTheme.colors.mute,
    marginBottom: 2
  },
  metaCompact: {
    fontSize: 7.5,
    marginBottom: 1
  },
  fit: {
    fontSize: 9,
    color: pdfTheme.colors.ink,
    marginTop: 4,
    marginBottom: 4
  },
  fitCompact: {
    fontSize: 7.5,
    marginTop: 2,
    marginBottom: 2
  },
  specLabel: {
    fontSize: 8,
    fontWeight: 600,
    color: pdfTheme.colors.accent,
    marginTop: 4,
    marginBottom: 1
  },
  specLabelCompact: {
    fontSize: 7,
    marginTop: 2
  },
  specValue: {
    fontSize: 9,
    color: pdfTheme.colors.ink,
    marginBottom: 1
  },
  specValueCompact: {
    fontSize: 7.5
  },
  priceRow: {
    marginTop: 6,
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center"
  },
  priceRowCompact: {
    marginTop: 4
  },
  price: {
    fontSize: 11,
    fontWeight: 600,
    color: pdfTheme.colors.ink
  },
  priceCompact: {
    fontSize: 9
  },
  status: {
    fontSize: 8,
    color: pdfTheme.colors.mute
  },
  statusCompact: {
    fontSize: 7
  },
  gallery: {
    marginTop: 8,
    flexDirection: "row",
    flexWrap: "wrap",
    gap: 6
  },
  galleryCompact: {
    marginTop: 5,
    gap: 4
  },
  galleryItem: {
    width: "31%"
  }
});

function textOrEmpty(value) {
  const text = String(value || "").trim();
  return text || "";
}

/**
 * Карточка товара. wrap={false} — не рвать между страницами.
 * compact — для макета B (две на страницу).
 */
export default function ProductCard({
  product,
  showPrices = true,
  showStatus = true,
  photoHeight = 220,
  compact = false
}) {
  const item = product || {};
  const photos = Array.isArray(item.pdfPhotos) ? item.pdfPhotos : [];
  const main = photos[0] || "";
  const extras = photos.slice(1);
  const sku = textOrEmpty(item.sku);
  const fit = textOrEmpty(item.fit);
  const extra = textOrEmpty(item.extra);
  const note = textOrEmpty(item.note);
  const price = showPrices ? formatPdfPrice(item.price, item.currency) : "";
  const status = showStatus ? formatPdfStatus(item.status) : "";
  const mainHeight = compact ? Math.min(photoHeight, 92) : photoHeight;

  return (
    <View style={[styles.card, compact ? styles.cardCompact : null]} wrap={false}>
      <PdfImageFrame src={main} height={mainHeight} />
      <PdfText variant="display" style={[styles.name, compact ? styles.nameCompact : null]}>
        {textOrEmpty(item.name) || "Украшение"}
      </PdfText>
      {sku ? (
        <PdfText style={[styles.meta, compact ? styles.metaCompact : null]}>Артикул {sku}</PdfText>
      ) : null}
      {fit ? (
        <PdfText style={[styles.fit, compact ? styles.fitCompact : null]}>Размер: {fit}</PdfText>
      ) : null}

      {SPEC_FIELDS.map(([key, label]) => {
        const value = textOrEmpty(item[key]);
        if (!value) return null;
        return (
          <View key={key}>
            <PdfText style={[styles.specLabel, compact ? styles.specLabelCompact : null]}>{label}</PdfText>
            <PdfText style={[styles.specValue, compact ? styles.specValueCompact : null]}>{value}</PdfText>
          </View>
        );
      })}

      {extra ? (
        <PdfText style={[styles.specValue, compact ? styles.specValueCompact : null, { marginTop: compact ? 2 : 4 }]}>
          {extra}
        </PdfText>
      ) : null}
      {note ? (
        <PdfText
          style={[
            styles.specValue,
            compact ? styles.specValueCompact : null,
            { color: pdfTheme.colors.mute }
          ]}
        >
          {note}
        </PdfText>
      ) : null}

      {(price || status) ? (
        <View style={[styles.priceRow, compact ? styles.priceRowCompact : null]}>
          {price ? (
            <PdfText style={[styles.price, compact ? styles.priceCompact : null]}>{price}</PdfText>
          ) : <View />}
          {status ? (
            <PdfText style={[styles.status, compact ? styles.statusCompact : null]}>{status}</PdfText>
          ) : null}
        </View>
      ) : null}

      {extras.length ? (
        <View style={[styles.gallery, compact ? styles.galleryCompact : null]}>
          {extras.map((src, index) => (
            <View style={styles.galleryItem} key={`g-${index}`} wrap={false}>
              <PdfImageFrame src={src} height={compact ? 42 : 72} />
            </View>
          ))}
        </View>
      ) : null}
    </View>
  );
}
