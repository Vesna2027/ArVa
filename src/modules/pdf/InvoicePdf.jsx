/**
 * Учебный образец счёт-фактуры ArVa (A4).
 * Не ЭСФ. Демо-реквизиты продавца — только из sellerProfile.js.
 */
import { Document, Page, View, StyleSheet } from "@react-pdf/renderer";
import { pdfTheme } from "./theme.js";
import { getArvaSellerProfile } from "./sellerProfile.js";
import {
  invoiceNumberFromOrder,
  formatInvoiceIssueDate,
  formatBuyerPhone,
  formatBuyerDisplayName,
  buildInvoiceLines,
  buildInvoiceTotals,
  invoiceAmountInWords
} from "./invoiceFormat.js";
import PdfText from "./components/PdfText.jsx";

const MARGIN = pdfTheme.page.margin;

const styles = StyleSheet.create({
  page: {
    backgroundColor: pdfTheme.colors.bg,
    color: pdfTheme.colors.ink,
    paddingTop: MARGIN + 4,
    paddingBottom: MARGIN + 8,
    paddingHorizontal: MARGIN,
    fontSize: 9
  },
  topRow: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "flex-start",
    marginBottom: 14
  },
  brand: {
    fontSize: 18,
    fontWeight: 500,
    color: pdfTheme.colors.accent,
    letterSpacing: 1.5
  },
  brandSub: {
    fontSize: 8,
    color: pdfTheme.colors.mute,
    marginTop: 2
  },
  docTitle: {
    fontSize: 14,
    fontWeight: 500,
    textAlign: "right",
    marginBottom: 4
  },
  metaLine: {
    fontSize: 9,
    textAlign: "right",
    marginBottom: 2,
    color: pdfTheme.colors.ink
  },
  metaMute: {
    fontSize: 8,
    textAlign: "right",
    color: pdfTheme.colors.mute
  },
  section: {
    marginTop: 10,
    marginBottom: 4
  },
  sectionTitle: {
    fontSize: 9,
    fontWeight: 600,
    color: pdfTheme.colors.accent,
    letterSpacing: 0.6,
    marginBottom: 5,
    textTransform: "uppercase"
  },
  parties: {
    flexDirection: "row",
    gap: 10
  },
  partyBox: {
    flexGrow: 1,
    width: "48%",
    borderWidth: 1,
    borderColor: pdfTheme.colors.line,
    borderRadius: 4,
    padding: 8,
    backgroundColor: pdfTheme.colors.white
  },
  partyLabel: {
    fontSize: 8,
    fontWeight: 600,
    color: pdfTheme.colors.mute,
    marginBottom: 4
  },
  partyName: {
    fontSize: 10,
    fontWeight: 600,
    marginBottom: 5
  },
  fieldRow: {
    flexDirection: "row",
    marginBottom: 3,
    alignItems: "flex-end"
  },
  fieldLabel: {
    fontSize: 8,
    color: pdfTheme.colors.mute,
    width: 72
  },
  fieldValue: {
    fontSize: 8.5,
    color: pdfTheme.colors.ink,
    flexGrow: 1
  },
  blankLine: {
    flexGrow: 1,
    borderBottomWidth: 1,
    borderBottomColor: pdfTheme.colors.line,
    marginLeft: 4,
    minHeight: 11
  },
  table: {
    marginTop: 12,
    borderWidth: 1,
    borderColor: pdfTheme.colors.line,
    borderRadius: 4,
    overflow: "hidden"
  },
  tableHead: {
    flexDirection: "row",
    backgroundColor: pdfTheme.colors.bgSoft,
    borderBottomWidth: 1,
    borderBottomColor: pdfTheme.colors.line,
    paddingVertical: 5,
    paddingHorizontal: 4
  },
  tableRow: {
    flexDirection: "row",
    borderBottomWidth: 1,
    borderBottomColor: pdfTheme.colors.line,
    paddingVertical: 5,
    paddingHorizontal: 4,
    alignItems: "flex-start"
  },
  tableRowLast: {
    borderBottomWidth: 0
  },
  colNum: { width: "6%" },
  colName: { width: "38%" },
  colSku: { width: "14%" },
  colQty: { width: "10%", textAlign: "right" },
  colPrice: { width: "16%", textAlign: "right" },
  colSum: { width: "16%", textAlign: "right" },
  th: {
    fontSize: 7.5,
    fontWeight: 600,
    color: pdfTheme.colors.mute
  },
  td: {
    fontSize: 8.5,
    color: pdfTheme.colors.ink
  },
  tdMute: {
    fontSize: 7.5,
    color: pdfTheme.colors.mute,
    marginTop: 1
  },
  totalsBlock: {
    marginTop: 10,
    alignItems: "flex-end"
  },
  totalLine: {
    flexDirection: "row",
    justifyContent: "flex-end",
    gap: 12,
    marginBottom: 3,
    minWidth: 220
  },
  totalLabel: {
    fontSize: 9,
    color: pdfTheme.colors.mute
  },
  totalValue: {
    fontSize: 10,
    fontWeight: 600,
    minWidth: 90,
    textAlign: "right"
  },
  vatBlank: {
    borderBottomWidth: 1,
    borderBottomColor: pdfTheme.colors.line,
    minWidth: 90,
    minHeight: 12
  },
  wordsBox: {
    marginTop: 10,
    padding: 8,
    backgroundColor: pdfTheme.colors.bgSoft,
    borderRadius: 4
  },
  wordsLabel: {
    fontSize: 8,
    color: pdfTheme.colors.mute,
    marginBottom: 3
  },
  wordsValue: {
    fontSize: 9.5,
    fontWeight: 500
  },
  signs: {
    marginTop: 28,
    flexDirection: "row",
    justifyContent: "space-between",
    gap: 24
  },
  signCol: {
    width: "45%"
  },
  signTitle: {
    fontSize: 9,
    fontWeight: 600,
    marginBottom: 18
  },
  signLine: {
    borderBottomWidth: 1,
    borderBottomColor: pdfTheme.colors.ink,
    marginBottom: 4,
    minHeight: 16
  },
  signHint: {
    fontSize: 7.5,
    color: pdfTheme.colors.mute
  },
  footerNote: {
    position: "absolute",
    left: MARGIN,
    right: MARGIN,
    bottom: 16,
    fontSize: 7,
    color: pdfTheme.colors.mute,
    textAlign: "center",
    opacity: 0.85
  },
  sampleStamp: {
    marginTop: 6,
    alignSelf: "flex-end",
    borderWidth: 1.5,
    borderColor: pdfTheme.colors.accent,
    borderRadius: 3,
    paddingVertical: 3,
    paddingHorizontal: 8
  },
  sampleStampText: {
    fontSize: 10,
    fontWeight: 700,
    color: pdfTheme.colors.accent,
    letterSpacing: 1.5
  },
  watermark: {
    position: "absolute",
    top: 290,
    left: 40,
    right: 40,
    textAlign: "center",
    fontSize: 72,
    fontWeight: 700,
    color: pdfTheme.colors.accent,
    opacity: 0.11,
    letterSpacing: 10,
    transform: "rotate(-34deg)"
  }
});

function Field({ label, value, blank }) {
  return (
    <View style={styles.fieldRow}>
      <PdfText style={styles.fieldLabel}>{label}</PdfText>
      {blank || !value ? (
        <View style={styles.blankLine} />
      ) : (
        <PdfText style={styles.fieldValue}>{value}</PdfText>
      )}
    </View>
  );
}

/**
 * @param {{
 *   order: object,
 *   issuedAt?: Date,
 *   seller?: object
 * }} props
 */
export default function InvoicePdf({ order, issuedAt = new Date(), seller }) {
  const profile = seller || getArvaSellerProfile();
  const lines = buildInvoiceLines(order);
  const totals = buildInvoiceTotals(lines, order);
  const invoiceNo = invoiceNumberFromOrder(order);
  const issueDate = formatInvoiceIssueDate(issuedAt);
  const buyerName = formatBuyerDisplayName(order && order.name);
  const buyerPhone = formatBuyerPhone(order && order.phone);
  const orderRef = String(order && order.number || "").trim();
  const words = invoiceAmountInWords(totals);

  return (
    <Document
      title={`${invoiceNo} — счёт-фактура`}
      author="ARVA"
      subject="Счёт-фактура"
      language="ru"
    >
      <Page size="A4" style={styles.page}>
        <PdfText
          variant="display"
          style={styles.watermark}
          fixed
        >
          ОБРАЗЕЦ
        </PdfText>
        <View style={styles.topRow}>
          <View>
            <PdfText variant="display" style={styles.brand}>{pdfTheme.brand.name}</PdfText>
            <PdfText style={styles.brandSub}>{pdfTheme.brand.tagline}</PdfText>
          </View>
          <View>
            <PdfText variant="display" style={styles.docTitle}>Счёт-фактура</PdfText>
            <PdfText style={styles.metaLine}>№ {invoiceNo}</PdfText>
            <PdfText style={styles.metaLine}>от {issueDate}</PdfText>
            {orderRef ? (
              <PdfText style={styles.metaMute}>Заказ {orderRef}</PdfText>
            ) : null}
            <View style={styles.sampleStamp}>
              <PdfText style={styles.sampleStampText}>ОБРАЗЕЦ</PdfText>
            </View>
          </View>
        </View>

        <View style={styles.section}>
          <View style={styles.parties}>
            <View style={styles.partyBox}>
              <PdfText style={styles.partyLabel}>Поставщик (продавец)</PdfText>
              <PdfText style={styles.partyName}>{profile.legalName}</PdfText>
              <Field label="ИИН / БИН" value={profile.iin} />
              <Field label="Адрес" value={profile.address} />
              <Field label="Банк" value={profile.bankName} />
              <Field label="ИИК" value={profile.iik} />
              <Field label="БИК" value={profile.bik} />
            </View>
            <View style={styles.partyBox}>
              <PdfText style={styles.partyLabel}>Покупатель</PdfText>
              {buyerName ? (
                <PdfText style={styles.partyName}>{buyerName}</PdfText>
              ) : (
                <Field label="ФИО" blank />
              )}
              <Field label="Телефон" value={buyerPhone} />
              <Field label="ИИН / БИН" blank />
              <Field label="Адрес" blank />
              <Field label="Банк" blank />
              <Field label="ИИК" blank />
            </View>
          </View>
        </View>

        <View style={styles.table}>
          <View style={styles.tableHead}>
            <PdfText style={[styles.th, styles.colNum]}>№</PdfText>
            <PdfText style={[styles.th, styles.colName]}>Наименование</PdfText>
            <PdfText style={[styles.th, styles.colSku]}>Артикул</PdfText>
            <PdfText style={[styles.th, styles.colQty]}>Кол-во</PdfText>
            <PdfText style={[styles.th, styles.colPrice]}>Цена</PdfText>
            <PdfText style={[styles.th, styles.colSum]}>Сумма</PdfText>
          </View>
          {lines.length ? lines.map((line, index) => (
            <View
              key={`line-${line.index}`}
              style={[styles.tableRow, index === lines.length - 1 ? styles.tableRowLast : null]}
              wrap={false}
            >
              <PdfText style={[styles.td, styles.colNum]}>{line.index}</PdfText>
              <View style={styles.colName}>
                <PdfText style={styles.td}>{line.name}</PdfText>
                {line.fit ? <PdfText style={styles.tdMute}>Размер: {line.fit}</PdfText> : null}
              </View>
              <PdfText style={[styles.td, styles.colSku]}>{line.sku || "—"}</PdfText>
              <PdfText style={[styles.td, styles.colQty]}>{line.qty}</PdfText>
              <PdfText style={[styles.td, styles.colPrice]}>{line.priceText}</PdfText>
              <PdfText style={[styles.td, styles.colSum]}>{line.sumText}</PdfText>
            </View>
          )) : (
            <View style={[styles.tableRow, styles.tableRowLast]}>
              <PdfText style={styles.td}>Нет позиций в заказе</PdfText>
            </View>
          )}
        </View>

        <View style={styles.totalsBlock}>
          <View style={styles.totalLine}>
            <PdfText style={styles.totalLabel}>Итого</PdfText>
            <PdfText style={styles.totalValue}>{totals.totalText}</PdfText>
          </View>
          <View style={styles.totalLine}>
            <PdfText style={styles.totalLabel}>НДС</PdfText>
            <View style={styles.vatBlank} />
          </View>
          <View style={styles.totalLine}>
            <PdfText style={styles.totalLabel}>Всего к оплате</PdfText>
            <PdfText style={styles.totalValue}>{totals.totalText}</PdfText>
          </View>
        </View>

        <View style={styles.wordsBox}>
          <PdfText style={styles.wordsLabel}>Сумма прописью</PdfText>
          <PdfText style={styles.wordsValue}>{words}</PdfText>
        </View>

        <View style={styles.signs}>
          <View style={styles.signCol}>
            <PdfText style={styles.signTitle}>Поставщик</PdfText>
            <View style={styles.signLine} />
            <PdfText style={styles.signHint}>подпись / расшифровка</PdfText>
          </View>
          <View style={styles.signCol}>
            <PdfText style={styles.signTitle}>Покупатель</PdfText>
            <View style={styles.signLine} />
            <PdfText style={styles.signHint}>подпись / расшифровка</PdfText>
          </View>
        </View>

        <PdfText style={styles.footerNote}>
          {profile.demoNotice}
        </PdfText>
      </Page>
    </Document>
  );
}
