/**
 * Текст PDF с запасным Noto Sans.
 *
 * В @react-pdf/renderer 4.x массив fontFamily даёт посимвольный fallback
 * (проверено: ₸ и казахские буквы копируются из PDF без квадратов).
 * PdfText всегда задаёт [основной, ARVA-NotoSans] — не жёсткий список букв.
 */
import { Text } from "@react-pdf/renderer";
import { pdfTheme } from "../theme.js";

export function pdfFontStack(variant = "body") {
  const primary = variant === "display" ? pdfTheme.fonts.display : pdfTheme.fonts.body;
  return [primary, pdfTheme.fonts.fallback];
}

/**
 * @param {{
 *   children?: import("react").ReactNode,
 *   style?: object | object[],
 *   variant?: "body" | "display",
 *   [key: string]: unknown
 * }} props
 */
export default function PdfText({ children, style, variant = "body", ...rest }) {
  const fontFamily = pdfFontStack(variant);
  return (
    <Text style={[{ fontFamily }, style]} {...rest}>
      {children}
    </Text>
  );
}
