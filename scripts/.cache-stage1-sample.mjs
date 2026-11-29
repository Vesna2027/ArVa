// scripts/pdf-stage1-entry.jsx
import React from "react";
import fs from "fs";
import path from "path";
import { fileURLToPath } from "url";
import { pdf, Font } from "@react-pdf/renderer";

// src/modules/pdf/fonts.js
var registered = false;
function fontBaseUrl() {
  if (typeof window !== "undefined" && window.location && window.location.origin) {
    return `${window.location.origin}/fonts/pdf`;
  }
  return "/fonts/pdf";
}
function pdfFontPaths(base = fontBaseUrl()) {
  const root2 = String(base || "").replace(/\/$/, "");
  return {
    manropeRegular: `${root2}/Manrope-Regular.ttf`,
    manropeMedium: `${root2}/Manrope-Medium.ttf`,
    manropeSemiBold: `${root2}/Manrope-SemiBold.ttf`,
    unboundedRegular: `${root2}/Unbounded-Regular.ttf`,
    unboundedMedium: `${root2}/Unbounded-Medium.ttf`,
    unboundedSemiBold: `${root2}/Unbounded-SemiBold.ttf`,
    notoRegular: `${root2}/NotoSans-Regular.ttf`,
    notoMedium: `${root2}/NotoSans-Medium.ttf`,
    notoSemiBold: `${root2}/NotoSans-SemiBold.ttf`
  };
}
function registerPdfFonts(Font2, baseUrl) {
  if (registered) return;
  const paths = pdfFontPaths(baseUrl || fontBaseUrl());
  Font2.register({
    family: "ARVA-Manrope",
    fonts: [
      { src: paths.manropeRegular, fontWeight: 400 },
      { src: paths.manropeMedium, fontWeight: 500 },
      { src: paths.manropeSemiBold, fontWeight: 600 }
    ]
  });
  Font2.register({
    family: "ARVA-Unbounded",
    fonts: [
      { src: paths.unboundedRegular, fontWeight: 400 },
      { src: paths.unboundedMedium, fontWeight: 500 },
      { src: paths.unboundedSemiBold, fontWeight: 600 }
    ]
  });
  Font2.register({
    family: "ARVA-NotoSans",
    fonts: [
      { src: paths.notoRegular, fontWeight: 400 },
      { src: paths.notoMedium, fontWeight: 500 },
      { src: paths.notoSemiBold, fontWeight: 600 }
    ]
  });
  registered = true;
}

// src/modules/pdf/Stage1SamplePdf.jsx
import { Document, Page, View as View4, StyleSheet as StyleSheet4 } from "@react-pdf/renderer";

// src/modules/pdf/theme.js
var PDF_MM = 2.83465;
var pdfTheme = {
  colors: {
    bg: "#F5F1EB",
    bgSoft: "#EAE3DA",
    ink: "#292725",
    mute: "#77716B",
    accent: "#9A5B55",
    white: "#FFFFFF",
    line: "rgba(41, 39, 37, 0.12)"
  },
  fonts: {
    display: "ARVA-Unbounded",
    body: "ARVA-Manrope",
    /** Запасной: ₸ и казахские буквы (проверено fontkit). */
    fallback: "ARVA-NotoSans"
  },
  page: {
    size: "A4",
    orientation: "portrait",
    /** ~15 mm */
    margin: Math.round(15 * PDF_MM)
  },
  type: {
    brand: 22,
    h1: 16,
    h2: 12,
    body: 9.5,
    small: 8,
    footer: 7.5
  },
  brand: {
    name: "ARVA",
    tagline: "\u0430\u0432\u0442\u043E\u0440\u0441\u043A\u0438\u0435 \u0443\u043A\u0440\u0430\u0448\u0435\u043D\u0438\u044F \u0440\u0443\u0447\u043D\u043E\u0439 \u0440\u0430\u0431\u043E\u0442\u044B",
    instagram: "@arva_jewelry"
  }
};

// src/modules/pdf/format.js
function formatPdfPrice(value, currency) {
  const amount = Number(value) || 0;
  const formatted = new Intl.NumberFormat("ru-RU", {
    minimumFractionDigits: Number.isInteger(amount) ? 0 : 2,
    maximumFractionDigits: 2
  }).format(amount);
  if (currency === "USD") return formatted + " $";
  if (currency === "KZT") return formatted + " \u20B8";
  return formatted + " \u20BD";
}
function formatPdfDate(date = /* @__PURE__ */ new Date()) {
  const value = date instanceof Date ? date : new Date(date);
  if (Number.isNaN(value.getTime())) return "";
  return value.toLocaleDateString("ru-RU", {
    day: "numeric",
    month: "long",
    year: "numeric"
  });
}

// src/modules/pdf/components/PdfHeader.jsx
import { View, StyleSheet } from "@react-pdf/renderer";

// src/modules/pdf/components/PdfText.jsx
import { Text } from "@react-pdf/renderer";
import { jsx } from "react/jsx-runtime";
function pdfFontStack(variant = "body") {
  const primary = variant === "display" ? pdfTheme.fonts.display : pdfTheme.fonts.body;
  return [primary, pdfTheme.fonts.fallback];
}
function PdfText({ children, style, variant = "body", ...rest }) {
  const fontFamily = pdfFontStack(variant);
  return /* @__PURE__ */ jsx(Text, { style: [{ fontFamily }, style], ...rest, children });
}

// src/modules/pdf/components/PdfHeader.jsx
import { jsx as jsx2, jsxs } from "react/jsx-runtime";
var styles = StyleSheet.create({
  wrap: {
    flexDirection: "row",
    alignItems: "flex-end",
    justifyContent: "space-between",
    marginBottom: 14,
    paddingBottom: 8,
    borderBottomWidth: 1,
    borderBottomColor: pdfTheme.colors.line
  },
  brand: {
    fontSize: pdfTheme.type.brand,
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
function PdfHeader({ rightText = "" }) {
  return /* @__PURE__ */ jsxs(View, { style: styles.wrap, fixed: true, children: [
    /* @__PURE__ */ jsx2(PdfText, { variant: "display", style: styles.brand, children: pdfTheme.brand.name }),
    rightText ? /* @__PURE__ */ jsx2(PdfText, { style: styles.side, children: rightText }) : null
  ] });
}

// src/modules/pdf/components/PdfFooter.jsx
import { View as View2, StyleSheet as StyleSheet2 } from "@react-pdf/renderer";
import { jsx as jsx3, jsxs as jsxs2 } from "react/jsx-runtime";
var styles2 = StyleSheet2.create({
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
function PdfFooter({ formedAt }) {
  const dateLabel = formatPdfDate(formedAt || /* @__PURE__ */ new Date());
  return /* @__PURE__ */ jsxs2(View2, { style: styles2.wrap, fixed: true, children: [
    /* @__PURE__ */ jsx3(PdfText, { style: styles2.text, children: dateLabel }),
    /* @__PURE__ */ jsx3(PdfText, { style: styles2.text, children: pdfTheme.brand.instagram }),
    /* @__PURE__ */ jsx3(
      PdfText,
      {
        style: styles2.text,
        render: ({ pageNumber, totalPages }) => `\u0441\u0442\u0440. ${pageNumber} \u0438\u0437 ${totalPages}`
      }
    )
  ] });
}

// src/modules/pdf/components/PdfImageFrame.jsx
import { Image, View as View3, StyleSheet as StyleSheet3 } from "@react-pdf/renderer";
import { jsx as jsx4 } from "react/jsx-runtime";
var styles3 = StyleSheet3.create({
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
function PdfImageFrame({ src, height = 280, style }) {
  return /* @__PURE__ */ jsx4(View3, { style: [styles3.frame, { height }, style], children: src ? /* @__PURE__ */ jsx4(Image, { src, style: styles3.image }) : /* @__PURE__ */ jsx4(PdfText, { variant: "display", style: styles3.placeholder, children: pdfTheme.brand.name }) });
}

// src/modules/pdf/Stage1SamplePdf.jsx
import { jsx as jsx5, jsxs as jsxs3 } from "react/jsx-runtime";
var KZ_LINE = "\u04D8\u0441\u0435\u043C \u0431\u0456\u043B\u0435\u0437\u0456\u043A, \u049B\u043E\u043B\u0434\u0430\u043D \u0436\u0430\u0441\u0430\u043B\u0493\u0430\u043D, \u04B1\u0437\u044B\u043D\u0434\u044B\u0493\u044B 40 \u0441\u043C, \u04E9\u04A3\u0456\u0440\u0456 \u2014 \u049A\u0430\u0440\u0430\u0493\u0430\u043D\u0434\u044B";
var styles4 = StyleSheet4.create({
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
function Stage1SamplePdf({ imageSrc = "", formedAt = /* @__PURE__ */ new Date() }) {
  return /* @__PURE__ */ jsx5(
    Document,
    {
      title: "ARVA PDF Stage 1 Sample",
      author: "ARVA",
      subject: "\u041F\u0440\u043E\u0432\u0435\u0440\u043A\u0430 \u0448\u0440\u0438\u0444\u0442\u043E\u0432 \u0438 \u0442\u0435\u043C\u044B",
      language: "ru",
      children: /* @__PURE__ */ jsxs3(Page, { size: pdfTheme.page.size, style: styles4.page, children: [
        /* @__PURE__ */ jsx5(PdfHeader, { rightText: "\u044D\u0442\u0430\u043F 1 \xB7 \u043E\u0431\u0440\u0430\u0437\u0435\u0446" }),
        /* @__PURE__ */ jsx5(PdfText, { variant: "display", style: styles4.title, children: "\u041E\u0431\u0440\u0430\u0437\u0435\u0446 PDF-\u043C\u043E\u0434\u0443\u043B\u044F" }),
        /* @__PURE__ */ jsxs3(PdfText, { style: styles4.lead, children: [
          pdfTheme.brand.tagline,
          " \xB7 ",
          formatPdfDate(formedAt)
        ] }),
        /* @__PURE__ */ jsxs3(View4, { style: styles4.block, children: [
          /* @__PURE__ */ jsx5(PdfText, { style: styles4.label, children: "Unbounded (\u0437\u0430\u0433\u043E\u043B\u043E\u0432\u043A\u0438) + Noto fallback" }),
          /* @__PURE__ */ jsx5(PdfText, { variant: "display", style: styles4.displayLine, children: "\u0421\u0438\u043C\u0444\u043E\u043D\u0438\u044F \u041D\u0435\u0436\u043D\u043E\u0441\u0442\u0438 \u2014 \u0447\u043E\u043A\u0435\u0440 \u0441 \u0436\u0435\u043C\u0447\u0443\u0433\u043E\u043C" }),
          /* @__PURE__ */ jsx5(PdfText, { variant: "display", style: styles4.displayLine, children: KZ_LINE })
        ] }),
        /* @__PURE__ */ jsxs3(View4, { style: styles4.block, children: [
          /* @__PURE__ */ jsx5(PdfText, { style: styles4.label, children: "Manrope (\u0442\u0435\u043A\u0441\u0442) + Noto fallback" }),
          /* @__PURE__ */ jsx5(PdfText, { style: styles4.bodyLine, children: "\u041D\u0430\u0442\u0443\u0440\u0430\u043B\u044C\u043D\u044B\u0439 \u0436\u0435\u043C\u0447\u0443\u0433, \u0433\u0440\u0430\u043D\u0430\u0442 \u0438 \u044F\u043F\u043E\u043D\u0441\u043A\u0438\u0439 \u0431\u0438\u0441\u0435\u0440. \u0423\u043A\u0440\u0430\u0448\u0435\u043D\u0438\u0435 \u043A\u0430\u043A \u0434\u0435\u0442\u0430\u043B\u044C \u043E\u0431\u0440\u0430\u0437\u0430." }),
          /* @__PURE__ */ jsx5(PdfText, { style: styles4.bodyLine, children: KZ_LINE }),
          /* @__PURE__ */ jsxs3(View4, { style: styles4.prices, children: [
            /* @__PURE__ */ jsx5(PdfText, { style: styles4.price, children: formatPdfPrice(12500, "KZT") }),
            /* @__PURE__ */ jsx5(PdfText, { style: styles4.price, children: formatPdfPrice(29.5, "USD") }),
            /* @__PURE__ */ jsx5(PdfText, { style: styles4.price, children: formatPdfPrice(8900, "RUB") })
          ] })
        ] }),
        /* @__PURE__ */ jsx5(PdfImageFrame, { src: imageSrc, height: 200 }),
        /* @__PURE__ */ jsx5(PdfText, { variant: "display", style: styles4.productName, children: "\u0427\u043E\u043A\u0435\u0440 \xAB\u0412\u0443\u0430\u043B\u044C \u0421\u043E\u0431\u043B\u0430\u0437\u043D\u0430\xBB" }),
        /* @__PURE__ */ jsx5(PdfText, { style: styles4.meta, children: "\u0410\u0440\u0442\u0438\u043A\u0443\u043B \u0427\u041A-002 \xB7 \u0440\u0430\u0437\u043C\u0435\u0440 36 \u0441\u043C" }),
        /* @__PURE__ */ jsx5(PdfText, { style: styles4.meta, children: "\u041C\u0430\u0442\u0435\u0440\u0438\u0430\u043B\u044B: \u043F\u0440\u0435\u0441\u043D\u043E\u0432\u043E\u0434\u043D\u044B\u0439 \u0436\u0435\u043C\u0447\u0443\u0433, \u044E\u0432\u0435\u043B\u0438\u0440\u043D\u044B\u0439 \u0441\u043F\u043B\u0430\u0432" }),
        /* @__PURE__ */ jsx5(PdfText, { style: styles4.note, children: "Fallback: fontFamily [\u043E\u0441\u043D\u043E\u0432\u043D\u043E\u0439, ARVA-NotoSans] \u0432 PdfText. \u0421\u0438\u043C\u0432\u043E\u043B \u20B8 \u0438 \u043A\u0430\u0437\u0430\u0445\u0441\u043A\u0438\u0435 \u0431\u0443\u043A\u0432\u044B \u0431\u0435\u0440\u0443\u0442\u0441\u044F \u0438\u0437 Noto Sans, \u043A\u0438\u0440\u0438\u043B\u043B\u0438\u0446\u0430 \u2014 \u0438\u0437 Manrope / Unbounded." }),
        /* @__PURE__ */ jsx5(PdfFooter, { formedAt })
      ] })
    }
  );
}

// scripts/pdf-stage1-entry.jsx
import { jsx as jsx6 } from "react/jsx-runtime";
var __dirname = path.dirname(fileURLToPath(import.meta.url));
var root = path.resolve(__dirname, "..");
function readJpegDataUrl(filePath) {
  const buf = fs.readFileSync(filePath);
  return `data:image/jpeg;base64,${buf.toString("base64")}`;
}
function pickSampleImage() {
  const candidates = [
    path.join(root, "images", "about.jpg"),
    path.join(root, "images", "gallery-1.jpg"),
    path.join(root, "public", "images", "about.jpg"),
    path.join(root, "images", "hero.jpg")
  ];
  for (const file of candidates) {
    if (fs.existsSync(file)) return readJpegDataUrl(file);
  }
  return "";
}
async function run() {
  const fontDir = path.join(root, "public", "fonts", "pdf");
  registerPdfFonts(Font, fontDir);
  const imageSrc = pickSampleImage();
  const outDir = path.join(root, "_pdf_samples");
  fs.mkdirSync(outDir, { recursive: true });
  const outFile = path.join(outDir, "ARVA_PDF_Stage1_Sample.pdf");
  const element = /* @__PURE__ */ jsx6(Stage1SamplePdf, { imageSrc, formedAt: /* @__PURE__ */ new Date() });
  const stream = await pdf(element).toBuffer();
  const buffer = await new Promise((resolve, reject) => {
    const chunks = [];
    stream.on("data", (chunk) => chunks.push(Buffer.from(chunk)));
    stream.on("end", () => resolve(Buffer.concat(chunks)));
    stream.on("error", reject);
    if (typeof stream.resume === "function") stream.resume();
  });
  fs.writeFileSync(outFile, buffer);
  return { outFile, bytes: buffer.length, hasImage: Boolean(imageSrc) };
}
export {
  run
};
