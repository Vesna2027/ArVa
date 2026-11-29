import { View, StyleSheet } from "@react-pdf/renderer";
import { pdfTheme } from "../theme.js";
import PdfText from "./PdfText.jsx";

const styles = StyleSheet.create({
  wrap: {
    position: "absolute",
    top: 16,
    left: pdfTheme.page.margin,
    right: pdfTheme.page.margin,
    flexDirection: "row",
    alignItems: "flex-end",
    justifyContent: "space-between",
    paddingBottom: 8,
    borderBottomWidth: 1,
    borderBottomColor: pdfTheme.colors.line
  },
  brand: {
    fontSize: 14,
    fontWeight: 500,
    color: pdfTheme.colors.accent,
    letterSpacing: 1.2
  },
  side: {
    fontSize: pdfTheme.type.small,
    color: pdfTheme.colors.mute,
    textAlign: "right"
  }
});

/**
 * Шапка на внутренних страницах: absolute + fixed.
 * У Page должен быть paddingTop ≥ margin + headerBand.
 */
export default function PdfHeader({ rightText = "" }) {
  return (
    <View style={styles.wrap} fixed>
      <PdfText variant="display" style={styles.brand}>{pdfTheme.brand.name}</PdfText>
      {rightText ? <PdfText style={styles.side}>{rightText}</PdfText> : null}
    </View>
  );
}
