import { View, Image, StyleSheet } from "@react-pdf/renderer";
import { pdfTheme } from "../theme.js";
import { formatPdfPrice, formatPdfProductTitle, formatPdfStatusMark } from "../format.js";
import PdfText from "./PdfText.jsx";

const styles = StyleSheet.create({
  tile: {
    width: "100%"
  },
  photo: {
    width: "100%",
    backgroundColor: pdfTheme.colors.bgSoft,
    borderRadius: 4,
    overflow: "hidden",
    alignItems: "center",
    justifyContent: "center"
  },
  image: {
    width: "100%",
    height: "100%",
    objectFit: "contain"
  },
  placeholder: {
    fontSize: 11,
    fontWeight: 500,
    color: pdfTheme.colors.accent,
    letterSpacing: 1.2
  },
  caption: {
    marginTop: 5,
    alignItems: "center",
    paddingHorizontal: 2
  },
  name: {
    fontSize: 7.5,
    fontWeight: 500,
    color: pdfTheme.colors.ink,
    textAlign: "center",
    letterSpacing: 0.6,
    textTransform: "uppercase",
    maxHeight: 20,
    overflow: "hidden"
  },
  nameCompact: {
    fontSize: 6.5,
    letterSpacing: 0.4,
    maxHeight: 18
  },
  price: {
    marginTop: 2,
    fontSize: 8,
    fontWeight: 600,
    color: pdfTheme.colors.ink,
    textAlign: "center"
  },
  priceCompact: {
    fontSize: 7
  },
  status: {
    marginTop: 1,
    fontSize: 6.5,
    color: pdfTheme.colors.mute,
    textAlign: "center"
  }
});

/**
 * Плитка сетки: фото + подпись. wrap={false} — не рвать между страницами.
 */
export default function ProductTile({
  product,
  photoHeight,
  showPrices = true,
  showStatus = true,
  compact = false
}) {
  const item = product || {};
  const photos = Array.isArray(item.pdfPhotos) ? item.pdfPhotos : [];
  const src = photos[0] || "";
  const title = formatPdfProductTitle(item);
  const price = showPrices ? formatPdfPrice(item.price, item.currency) : "";
  const status = showStatus ? formatPdfStatusMark(item.status) : "";

  return (
    <View style={styles.tile} wrap={false}>
      <View style={[styles.photo, { height: photoHeight }]}>
        {src ? (
          <Image src={src} style={styles.image} />
        ) : (
          <PdfText variant="display" style={styles.placeholder}>{pdfTheme.brand.name}</PdfText>
        )}
      </View>
      <View style={styles.caption}>
        <PdfText variant="display" style={[styles.name, compact ? styles.nameCompact : null]}>
          {title}
        </PdfText>
        {price ? (
          <PdfText style={[styles.price, compact ? styles.priceCompact : null]}>{price}</PdfText>
        ) : null}
        {status ? <PdfText style={styles.status}>{status}</PdfText> : null}
      </View>
    </View>
  );
}
