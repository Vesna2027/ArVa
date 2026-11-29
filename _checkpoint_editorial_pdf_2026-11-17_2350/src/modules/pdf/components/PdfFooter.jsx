import { View, StyleSheet } from "@react-pdf/renderer";
import { pdfTheme } from "../theme.js";
import { formatPdfDate } from "../format.js";
import PdfText from "./PdfText.jsx";

const styles = StyleSheet.create({
  wrap: {
    position: "absolute",
    left: pdfTheme.page.margin,
    right: pdfTheme.page.margin,
    bottom: 18,
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    paddingTop: 6,
    borderTopWidth: 1,
    borderTopColor: pdfTheme.colors.line
  },
  text: {
    fontSize: pdfTheme.type.footer,
    color: pdfTheme.colors.mute
  }
});

/**
 * Подвал: дата, Instagram, «стр. X из Y».
 * На обложке не ставить (fixed только на внутренних страницах).
 */
export default function PdfFooter({ formedAt }) {
  const dateLabel = formatPdfDate(formedAt || new Date());
  return (
    <View style={styles.wrap} fixed>
      <PdfText style={styles.text}>{dateLabel}</PdfText>
      <PdfText style={styles.text}>{pdfTheme.brand.instagram}</PdfText>
      <PdfText
        style={styles.text}
        render={({ pageNumber, totalPages }) => `стр. ${pageNumber} из ${totalPages}`}
      />
    </View>
  );
}
