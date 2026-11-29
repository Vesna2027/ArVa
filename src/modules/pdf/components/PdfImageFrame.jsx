import { Image, View, StyleSheet } from "@react-pdf/renderer";
import { pdfTheme } from "../theme.js";
import PdfText from "./PdfText.jsx";

const styles = StyleSheet.create({
  frame: {
    width: "100%",
    backgroundColor: pdfTheme.colors.bgSoft,
    borderRadius: 6,
    alignItems: "center",
    justifyContent: "center",
    overflow: "hidden"
  },
  image: {
    width: "100%",
    height: "100%",
    objectFit: "contain"
  },
  placeholder: {
    fontSize: 18,
    fontWeight: 500,
    color: pdfTheme.colors.accent,
    letterSpacing: 1.5
  }
});

/** Фото без обрезки (contain) или заглушка ARVA. */
export default function PdfImageFrame({ src, height = 280, style }) {
  return (
    <View style={[styles.frame, { height }, style]}>
      {src ? (
        <Image src={src} style={styles.image} />
      ) : (
        <PdfText variant="display" style={styles.placeholder}>{pdfTheme.brand.name}</PdfText>
      )}
    </View>
  );
}
