/**
 * Одностраничный образец для этапа 1 (не UI, не в бандле витрины).
 * Кириллица, казахские буквы, ₸ / $ / ₽, шрифты, одно фото.
 */
import { Document, Page, View, StyleSheet } from "@react-pdf/renderer";
import { pdfTheme } from "./theme.js";
import { formatPdfPrice, formatPdfDate } from "./format.js";
import PdfHeader from "./components/PdfHeader.jsx";
import PdfFooter from "./components/PdfFooter.jsx";
import PdfImageFrame from "./components/PdfImageFrame.jsx";
import PdfText from "./components/PdfText.jsx";

const KZ_LINE = "Әсем білезік, қолдан жасалған, ұзындығы 40 см, өңірі — Қарағанды";

const styles = StyleSheet.create({
  page: {
    backgroundColor: pdfTheme.colors.bg,
    color: pdfTheme.colors.ink,
    fontSize: pdfTheme.type.body,
    paddingTop: pdfTheme.page.margin,
    paddingBottom: pdfTheme.page.margin + 18,
    paddingHorizontal: pdfTheme.page.margin
  },
  title: {
    fontSize: 18,
    fontWeight: 500,
    color: pdfTheme.colors.ink,
    marginBottom: 4
  },
  lead: {
    fontSize: pdfTheme.type.body,
    color: pdfTheme.colors.mute,
    marginBottom: 14
  },
  block: {
    marginBottom: 12,
    padding: 10,
    backgroundColor: pdfTheme.colors.bgSoft,
    borderRadius: 6
  },
  label: {
    fontSize: pdfTheme.type.small,
    color: pdfTheme.colors.accent,
    marginBottom: 4,
    fontWeight: 600
  },
  displayLine: {
    fontSize: 11,
    fontWeight: 500,
    marginBottom: 4
  },
  bodyLine: {
    fontSize: 10,
    marginBottom: 3
  },
  prices: {
    flexDirection: "row",
    gap: 12,
    marginTop: 4
  },
  price: {
    fontSize: 11,
    fontWeight: 600,
    color: pdfTheme.colors.ink
  },
  productName: {
    fontSize: 13,
    fontWeight: 500,
    marginTop: 10,
    marginBottom: 4
  },
  meta: {
    fontSize: pdfTheme.type.small,
    color: pdfTheme.colors.mute,
    marginBottom: 2
  },
  note: {
    marginTop: 10,
    fontSize: 7.5,
    color: pdfTheme.colors.mute
  }
});

export default function Stage1SamplePdf({ imageSrc = "", formedAt = new Date() }) {
  return (
    <Document
      title="ARVA PDF Stage 1 Sample"
      author="ARVA"
      subject="Проверка шрифтов и темы"
      language="ru"
    >
      <Page size={pdfTheme.page.size} style={styles.page}>
        <PdfHeader rightText="этап 1 · образец" />
        <PdfText variant="display" style={styles.title}>Образец PDF-модуля</PdfText>
        <PdfText style={styles.lead}>
          {pdfTheme.brand.tagline} · {formatPdfDate(formedAt)}
        </PdfText>

        <View style={styles.block}>
          <PdfText style={styles.label}>Unbounded (заголовки) + Noto fallback</PdfText>
          <PdfText variant="display" style={styles.displayLine}>
            Симфония Нежности — чокер с жемчугом
          </PdfText>
          <PdfText variant="display" style={styles.displayLine}>{KZ_LINE}</PdfText>
        </View>

        <View style={styles.block}>
          <PdfText style={styles.label}>Manrope (текст) + Noto fallback</PdfText>
          <PdfText style={styles.bodyLine}>
            Натуральный жемчуг, гранат и японский бисер. Украшение как деталь образа.
          </PdfText>
          <PdfText style={styles.bodyLine}>{KZ_LINE}</PdfText>
          <View style={styles.prices}>
            <PdfText style={styles.price}>{formatPdfPrice(12500, "KZT")}</PdfText>
            <PdfText style={styles.price}>{formatPdfPrice(29.5, "USD")}</PdfText>
            <PdfText style={styles.price}>{formatPdfPrice(8900, "RUB")}</PdfText>
          </View>
        </View>

        <PdfImageFrame src={imageSrc} height={200} />
        <PdfText variant="display" style={styles.productName}>Чокер «Вуаль Соблазна»</PdfText>
        <PdfText style={styles.meta}>Артикул ЧК-002 · размер 36 см</PdfText>
        <PdfText style={styles.meta}>Материалы: пресноводный жемчуг, ювелирный сплав</PdfText>

        <PdfText style={styles.note}>
          Fallback: fontFamily [основной, ARVA-NotoSans] в PdfText. Символ ₸ и казахские буквы
          берутся из Noto Sans, кириллица — из Manrope / Unbounded.
        </PdfText>

        <PdfFooter formedAt={formedAt} />
      </Page>
    </Document>
  );
}
