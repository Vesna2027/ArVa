// _homework_reports/generate-audit-report.jsx
import React from "react";
import fs from "fs";
import path from "path";
import { fileURLToPath } from "url";
import { Document, Page, View, Text, StyleSheet, Font, pdf } from "@react-pdf/renderer";
import { jsx, jsxs } from "react/jsx-runtime";
var __dirname = path.dirname(fileURLToPath(import.meta.url));
var root = path.resolve(__dirname, "..");
var fontDir = path.join(root, "public", "fonts", "pdf");
Font.register({
  family: "ARVA-Manrope",
  fonts: [
    { src: path.join(fontDir, "Manrope-Regular.ttf"), fontWeight: 400 },
    { src: path.join(fontDir, "Manrope-Medium.ttf"), fontWeight: 500 },
    { src: path.join(fontDir, "Manrope-SemiBold.ttf"), fontWeight: 600 }
  ]
});
Font.register({
  family: "ARVA-Unbounded",
  fonts: [
    { src: path.join(fontDir, "Unbounded-Regular.ttf"), fontWeight: 400 },
    { src: path.join(fontDir, "Unbounded-Medium.ttf"), fontWeight: 500 },
    { src: path.join(fontDir, "Unbounded-SemiBold.ttf"), fontWeight: 600 }
  ]
});
Font.register({
  family: "ARVA-NotoSans",
  fonts: [
    { src: path.join(fontDir, "NotoSans-Regular.ttf"), fontWeight: 400 },
    { src: path.join(fontDir, "NotoSans-Medium.ttf"), fontWeight: 500 },
    { src: path.join(fontDir, "NotoSans-SemiBold.ttf"), fontWeight: 600 }
  ]
});
var C = {
  bg: "#F5F1EB",
  soft: "#EAE3DA",
  ink: "#292725",
  mute: "#77716B",
  accent: "#9A5B55",
  line: "rgba(41,39,37,0.12)",
  white: "#FFFFFF"
};
var bodyStack = ["ARVA-Manrope", "ARVA-NotoSans"];
var displayStack = ["ARVA-Unbounded", "ARVA-NotoSans"];
var styles = StyleSheet.create({
  page: {
    backgroundColor: C.bg,
    color: C.ink,
    paddingTop: 42,
    paddingBottom: 48,
    paddingHorizontal: 42,
    fontFamily: bodyStack,
    fontSize: 9.5,
    lineHeight: 1.45
  },
  header: {
    marginBottom: 14,
    paddingBottom: 10,
    borderBottomWidth: 1,
    borderBottomColor: C.line
  },
  brand: {
    fontFamily: displayStack,
    fontSize: 11,
    fontWeight: 500,
    color: C.accent,
    letterSpacing: 1.5,
    marginBottom: 6
  },
  title: {
    fontFamily: displayStack,
    fontSize: 16,
    fontWeight: 500,
    marginBottom: 4
  },
  meta: {
    fontSize: 8.5,
    color: C.mute
  },
  h2: {
    fontFamily: displayStack,
    fontSize: 11,
    fontWeight: 500,
    color: C.ink,
    marginTop: 12,
    marginBottom: 6
  },
  h3: {
    fontSize: 9.5,
    fontWeight: 600,
    color: C.accent,
    marginTop: 8,
    marginBottom: 4
  },
  p: {
    marginBottom: 5,
    color: C.ink
  },
  mute: {
    color: C.mute,
    marginBottom: 5
  },
  box: {
    backgroundColor: C.soft,
    borderRadius: 5,
    padding: 8,
    marginBottom: 8,
    marginTop: 4
  },
  statusBox: {
    backgroundColor: C.soft,
    borderLeftWidth: 3,
    borderLeftColor: C.accent,
    borderRadius: 4,
    paddingVertical: 8,
    paddingHorizontal: 10,
    marginVertical: 8
  },
  statusNum: {
    fontFamily: displayStack,
    fontSize: 14,
    fontWeight: 500,
    color: C.accent,
    marginBottom: 3
  },
  bullet: {
    marginBottom: 3.5,
    paddingLeft: 2
  },
  table: {
    marginTop: 4,
    marginBottom: 8,
    borderWidth: 1,
    borderColor: C.line,
    borderRadius: 4,
    overflow: "hidden"
  },
  trHead: {
    flexDirection: "row",
    backgroundColor: C.soft,
    borderBottomWidth: 1,
    borderBottomColor: C.line,
    paddingVertical: 5,
    paddingHorizontal: 6
  },
  tr: {
    flexDirection: "row",
    borderBottomWidth: 1,
    borderBottomColor: C.line,
    paddingVertical: 4,
    paddingHorizontal: 6
  },
  trLast: {
    borderBottomWidth: 0
  },
  th: {
    fontSize: 8,
    fontWeight: 600,
    color: C.mute
  },
  td: {
    fontSize: 8.5,
    color: C.ink
  },
  c1: { width: "22%" },
  c2: { width: "48%" },
  c3: { width: "30%" },
  step: {
    marginBottom: 5
  },
  stepNum: {
    fontWeight: 600,
    color: C.accent
  },
  footer: {
    position: "absolute",
    left: 42,
    right: 42,
    bottom: 22,
    flexDirection: "row",
    justifyContent: "space-between",
    borderTopWidth: 1,
    borderTopColor: C.line,
    paddingTop: 6
  },
  footerText: {
    fontSize: 7.5,
    color: C.mute
  }
});
function P({ children, style }) {
  return /* @__PURE__ */ jsx(Text, { style: [styles.p, style], children });
}
function Bullet({ children }) {
  return /* @__PURE__ */ jsx(View, { style: styles.bullet, wrap: false, children: /* @__PURE__ */ jsxs(Text, { children: [
    "\u2022 ",
    children
  ] }) });
}
function Footer() {
  return /* @__PURE__ */ jsxs(View, { style: styles.footer, fixed: true, children: [
    /* @__PURE__ */ jsx(Text, { style: styles.footerText, children: "ArVa \xB7 \u0442\u0435\u0445\u043D\u0438\u0447\u0435\u0441\u043A\u0438\u0439 \u0430\u0443\u0434\u0438\u0442 \xB7 \u0443\u0447\u0435\u0431\u043D\u044B\u0439 \u043E\u0442\u0447\u0451\u0442" }),
    /* @__PURE__ */ jsx(
      Text,
      {
        style: styles.footerText,
        render: ({ pageNumber, totalPages }) => `\u0441\u0442\u0440. ${pageNumber} \u0438\u0437 ${totalPages}`
      }
    )
  ] });
}
function Header() {
  return /* @__PURE__ */ jsxs(View, { style: styles.header, children: [
    /* @__PURE__ */ jsx(Text, { style: styles.brand, children: "ARVA" }),
    /* @__PURE__ */ jsx(Text, { style: styles.title, children: "\u0422\u0435\u0445\u043D\u0438\u0447\u0435\u0441\u043A\u0438\u0439 \u0430\u0443\u0434\u0438\u0442 \u0438\u043D\u0442\u0435\u0440\u043D\u0435\u0442-\u043C\u0430\u0433\u0430\u0437\u0438\u043D\u0430 ArVa" }),
    /* @__PURE__ */ jsx(Text, { style: styles.meta, children: "\u0414\u0430\u0442\u0430 \u0430\u0443\u0434\u0438\u0442\u0430: 18 \u043D\u043E\u044F\u0431\u0440\u044F 2026 \u0433\u043E\u0434\u0430 \xB7 \u0420\u0435\u0436\u0438\u043C: Read-Only \xB7 \u041F\u043E\u0432\u0442\u043E\u0440\u043D\u044B\u0439 \u0430\u0443\u0434\u0438\u0442 \u043D\u0435 \u043F\u0440\u043E\u0432\u043E\u0434\u0438\u043B\u0441\u044F" })
  ] });
}
function AuditDocument() {
  return /* @__PURE__ */ jsxs(
    Document,
    {
      title: "\u0422\u0435\u0445\u043D\u0438\u0447\u0435\u0441\u043A\u0438\u0439 \u0430\u0443\u0434\u0438\u0442 \u0438\u043D\u0442\u0435\u0440\u043D\u0435\u0442-\u043C\u0430\u0433\u0430\u0437\u0438\u043D\u0430 ArVa",
      author: "ARVA",
      subject: "\u0423\u0447\u0435\u0431\u043D\u044B\u0439 \u043E\u0442\u0447\u0451\u0442 \u043F\u043E \u0442\u0435\u0445\u043D\u0438\u0447\u0435\u0441\u043A\u043E\u043C\u0443 \u0430\u0443\u0434\u0438\u0442\u0443",
      language: "ru",
      children: [
        /* @__PURE__ */ jsxs(Page, { size: "A4", style: styles.page, children: [
          /* @__PURE__ */ jsx(Header, {}),
          /* @__PURE__ */ jsx(Text, { style: styles.h2, children: "1. \u041A\u0440\u0430\u0442\u043A\u0438\u0439 \u043E\u0431\u0437\u043E\u0440 \u0441\u043E\u0441\u0442\u043E\u044F\u043D\u0438\u044F \u043F\u0440\u043E\u0435\u043A\u0442\u0430" }),
          /* @__PURE__ */ jsx(P, { children: "ArVa \u2014 \u0438\u043D\u0442\u0435\u0440\u043D\u0435\u0442-\u0432\u0438\u0442\u0440\u0438\u043D\u0430 \u0430\u0432\u0442\u043E\u0440\u0441\u043A\u0438\u0445 \u0443\u043A\u0440\u0430\u0448\u0435\u043D\u0438\u0439 \u0441 \u0430\u0434\u043C\u0438\u043D-\u043F\u0430\u043D\u0435\u043B\u044C\u044E, \u043A\u043E\u0440\u0437\u0438\u043D\u043E\u0439, \u043E\u0444\u043E\u0440\u043C\u043B\u0435\u043D\u0438\u0435\u043C \u0437\u0430\u043A\u0430\u0437\u0430 \u0447\u0435\u0440\u0435\u0437 WhatsApp, \u0418\u0418-\u043A\u043E\u043D\u0441\u0443\u043B\u044C\u0442\u0430\u043D\u0442\u043E\u043C \u0438 PDF-\u043C\u043E\u0434\u0443\u043B\u044F\u043C\u0438 (\u043A\u0430\u0442\u0430\u043B\u043E\u0433, \u0443\u0447\u0435\u0431\u043D\u0430\u044F \u0441\u0447\u0451\u0442-\u0444\u0430\u043A\u0442\u0443\u0440\u0430)." }),
          /* @__PURE__ */ jsxs(View, { style: styles.box, children: [
            /* @__PURE__ */ jsx(Text, { style: { fontWeight: 600, marginBottom: 4 }, children: "\u0410\u0440\u0445\u0438\u0442\u0435\u043A\u0442\u0443\u0440\u0430 (\u043F\u043E\u0434\u0442\u0432\u0435\u0440\u0436\u0434\u0435\u043D\u043E)" }),
            /* @__PURE__ */ jsx(Bullet, { children: "Frontend: React 19, Vite 6, React Router" }),
            /* @__PURE__ */ jsx(Bullet, { children: "Backend: PowerShell HttpListener (server.ps1), \u043F\u043E\u0440\u0442\u044B 127.0.0.1:8765 / 8780" }),
            /* @__PURE__ */ jsx(Bullet, { children: "\u0411\u0414: SQLite (data/arva.db \u0447\u0435\u0440\u0435\u0437 arva-db.cs), \u043D\u0435 PostgreSQL" }),
            /* @__PURE__ */ jsx(Bullet, { children: "\u0425\u0440\u0430\u043D\u0435\u043D\u0438\u0435: \u0442\u043E\u0432\u0430\u0440\u044B/\u0437\u0430\u043A\u0430\u0437\u044B/\u043A\u043B\u0438\u0435\u043D\u0442\u044B \u043A\u0430\u043A JSON-\u0434\u043E\u043A\u0443\u043C\u0435\u043D\u0442\u044B; \u043C\u0435\u0434\u0438\u0430 \u0447\u0430\u0441\u0442\u043E \u043A\u0430\u043A data URL" }),
            /* @__PURE__ */ jsx(Bullet, { children: "\u0421\u0435\u043A\u0440\u0435\u0442\u044B: ADMIN_PASSWORD, OPENAI_* \u0432 .env (\u0444\u0430\u0439\u043B \u0432 .gitignore)" })
          ] }),
          /* @__PURE__ */ jsx(P, { children: "\u041E\u0441\u043D\u043E\u0432\u043D\u044B\u0435 \u0444\u0443\u043D\u043A\u0446\u0438\u0438 \u0440\u0430\u0431\u043E\u0442\u0430\u044E\u0442: \u043A\u0430\u0442\u0430\u043B\u043E\u0433, \u043A\u043E\u0440\u0437\u0438\u043D\u0430 \u0441 \u043F\u0435\u0440\u0435\u0441\u0447\u0451\u0442\u043E\u043C \u0441\u0443\u043C\u043C, \u0430\u0442\u043E\u043C\u0430\u0440\u043D\u043E\u0435 \u0441\u043E\u0445\u0440\u0430\u043D\u0435\u043D\u0438\u0435 \u0437\u0430\u043A\u0430\u0437\u0430 \u0441 \u043F\u0440\u043E\u0432\u0435\u0440\u043A\u043E\u0439 \u0446\u0435\u043D\u044B/\u043E\u0441\u0442\u0430\u0442\u043A\u0430 \u0438 \u0438\u0434\u0435\u043C\u043F\u043E\u0442\u0435\u043D\u0442\u043D\u043E\u0441\u0442\u044C\u044E, \u0430\u0434\u043C\u0438\u043D\u043A\u0430 (\u0442\u043E\u0432\u0430\u0440\u044B, \u0437\u0430\u043A\u0430\u0437\u044B, \u043A\u043B\u0438\u0435\u043D\u0442\u044B), PDF. \u0415\u0441\u0442\u044C rate-limit, \u0430\u0434\u043C\u0438\u043D-\u0442\u043E\u043A\u0435\u043D\u044B, ErrorBoundary, \u043F\u0430\u0440\u0430\u043C\u0435\u0442\u0440\u0438\u0437\u043E\u0432\u0430\u043D\u043D\u044B\u0439 SQL." }),
          /* @__PURE__ */ jsx(P, { style: styles.mute, children: "\u041E\u0433\u0440\u0430\u043D\u0438\u0447\u0435\u043D\u0438\u0435 \u043A\u043E\u043D\u0442\u0435\u043A\u0441\u0442\u0430: \u044D\u0442\u043E \u043B\u043E\u043A\u0430\u043B\u044C\u043D\u044B\u0439 Windows-\u043C\u0430\u0433\u0430\u0437\u0438\u043D, \u0430 \u043D\u0435 \u043E\u0431\u043B\u0430\u0447\u043D\u044B\u0439 production-\u0441\u0442\u0435\u043A \xAB\u043A\u0430\u043A \u0443 \u043A\u0440\u0443\u043F\u043D\u043E\u0433\u043E \u0438\u043D\u0442\u0435\u0440\u043D\u0435\u0442-\u043C\u0430\u0433\u0430\u0437\u0438\u043D\u0430\xBB \u0431\u0435\u0437 \u0434\u043E\u0440\u0430\u0431\u043E\u0442\u043A\u0438 \u0438\u043D\u0444\u0440\u0430\u0441\u0442\u0440\u0443\u043A\u0442\u0443\u0440\u044B." }),
          /* @__PURE__ */ jsx(Text, { style: styles.h2, children: "2. \u0418\u0442\u043E\u0433\u043E\u0432\u044B\u0439 \u0441\u0442\u0430\u0442\u0443\u0441 \u0433\u043E\u0442\u043E\u0432\u043D\u043E\u0441\u0442\u0438" }),
          /* @__PURE__ */ jsxs(View, { style: styles.statusBox, children: [
            /* @__PURE__ */ jsx(Text, { style: styles.statusNum, children: "\u0421\u0442\u0430\u0442\u0443\u0441: 2 \u2014 \u0421\u0440\u0435\u0434\u043D\u0435\u0435" }),
            /* @__PURE__ */ jsx(Text, { children: "\u0411\u0430\u0437\u043E\u0432\u044B\u0439 \u0431\u0438\u0437\u043D\u0435\u0441-\u0444\u043B\u043E\u0443 \u043E\u0442 \u0432\u0438\u0442\u0440\u0438\u043D\u044B \u0434\u043E \u0441\u043E\u0445\u0440\u0430\u043D\u0451\u043D\u043D\u043E\u0433\u043E \u0437\u0430\u043A\u0430\u0437\u0430 \u0438 \u0430\u0434\u043C\u0438\u043D\u043A\u0438 \u0444\u0443\u043D\u043A\u0446\u0438\u043E\u043D\u0438\u0440\u0443\u0435\u0442. \u0415\u0441\u0442\u044C \u0432\u0430\u043B\u0438\u0434\u0430\u0446\u0438\u044F, \u0437\u0430\u0449\u0438\u0442\u0430 \u043E\u0442 \u0434\u0443\u0431\u043B\u0435\u0439 \u0438 \u0442\u0438\u043F\u043E\u0432\u044B\u0445 \u043E\u0448\u0438\u0431\u043E\u043A. \u0414\u043E \u0441\u0442\u0430\u0442\u0443\u0441\u0430 3 \u043D\u0435 \u0445\u0432\u0430\u0442\u0430\u0435\u0442 \u043F\u0443\u0431\u043B\u0438\u0447\u043D\u043E\u0433\u043E \u0434\u0435\u043F\u043B\u043E\u044F (HTTPS, \u043D\u0435 \u0442\u043E\u043B\u044C\u043A\u043E localhost), \u0432\u044B\u043D\u043E\u0441\u0430 \u043C\u0435\u0434\u0438\u0430 \u0438\u0437 SQLite, \u0443\u0441\u0438\u043B\u0435\u043D\u0438\u044F \u0431\u0435\u0437\u043E\u043F\u0430\u0441\u043D\u043E\u0441\u0442\u0438 \u0430\u0434\u043C\u0438\u043D\u043A\u0438 \u0438 \u043E\u043F\u0435\u0440\u0430\u0446\u0438\u043E\u043D\u043D\u044B\u0445 \u043F\u0440\u043E\u0446\u0435\u0434\u0443\u0440 (\u0431\u044D\u043A\u0430\u043F\u044B, \u043C\u043E\u043D\u0438\u0442\u043E\u0440\u0438\u043D\u0433). \u0421\u0442\u0430\u0442\u0443\u0441 1 \u043D\u0435 \u0441\u0442\u0430\u0432\u0438\u0442\u0441\u044F: \u0437\u0430\u043A\u0430\u0437\u044B \u0441\u043E\u0445\u0440\u0430\u043D\u044F\u044E\u0442\u0441\u044F, \u043A\u0440\u0438\u0442\u0438\u0447\u0435\u0441\u043A\u0438\u0439 \u043A\u043E\u043D\u0442\u0443\u0440 \u043D\u0435 \u0441\u043B\u043E\u043C\u0430\u043D." })
          ] }),
          /* @__PURE__ */ jsx(Text, { style: styles.h2, children: "3. \u041D\u0430\u0439\u0434\u0435\u043D\u043D\u044B\u0435 \u043F\u0440\u043E\u0431\u043B\u0435\u043C\u044B" }),
          /* @__PURE__ */ jsx(Text, { style: styles.h3, children: "3.1. \u041A\u0440\u0438\u0442\u0438\u0447\u0435\u0441\u043A\u0438\u0435 (\u0434\u043B\u044F \u043F\u0443\u0431\u043B\u0438\u0447\u043D\u043E\u0433\u043E \u0438\u043D\u0442\u0435\u0440\u043D\u0435\u0442-\u043F\u0440\u043E\u0434\u0430\u043A\u0448\u0435\u043D\u0430)" }),
          /* @__PURE__ */ jsx(P, { style: styles.mute, children: "\u041D\u0438\u0436\u0435 \u2014 \u043F\u043E\u0434\u0442\u0432\u0435\u0440\u0436\u0434\u0451\u043D\u043D\u044B\u0435 \u0444\u0430\u043A\u0442\u044B \u0430\u0440\u0445\u0438\u0442\u0435\u043A\u0442\u0443\u0440\u044B, \u0431\u043B\u043E\u043A\u0438\u0440\u0443\u044E\u0449\u0438\u0435 \xAB\u043E\u0442\u043A\u0440\u044B\u0442\u044B\u0439\xBB \u043F\u0440\u043E\u0434 \u0431\u0435\u0437 \u0434\u043E\u0440\u0430\u0431\u043E\u0442\u043E\u043A." }),
          /* @__PURE__ */ jsxs(View, { style: styles.table, children: [
            /* @__PURE__ */ jsxs(View, { style: styles.trHead, children: [
              /* @__PURE__ */ jsx(Text, { style: [styles.th, styles.c1], children: "\u0422\u0438\u043F" }),
              /* @__PURE__ */ jsx(Text, { style: [styles.th, styles.c2], children: "\u041F\u0440\u043E\u0431\u043B\u0435\u043C\u0430" }),
              /* @__PURE__ */ jsx(Text, { style: [styles.th, styles.c3], children: "\u0413\u0434\u0435" })
            ] }),
            /* @__PURE__ */ jsxs(View, { style: styles.tr, children: [
              /* @__PURE__ */ jsx(Text, { style: [styles.td, styles.c1], children: "\u0424\u0430\u043A\u0442" }),
              /* @__PURE__ */ jsx(Text, { style: [styles.td, styles.c2], children: "API \u0441\u043B\u0443\u0448\u0430\u0435\u0442 \u0442\u043E\u043B\u044C\u043A\u043E 127.0.0.1 \u2014 \u043D\u0435\u0442 \u043F\u0440\u044F\u043C\u043E\u0433\u043E \u0434\u043E\u0441\u0442\u0443\u043F\u0430 \u0438\u0437\u0432\u043D\u0435" }),
              /* @__PURE__ */ jsx(Text, { style: [styles.td, styles.c3], children: "server.ps1" })
            ] }),
            /* @__PURE__ */ jsxs(View, { style: styles.tr, children: [
              /* @__PURE__ */ jsx(Text, { style: [styles.td, styles.c1], children: "\u0424\u0430\u043A\u0442" }),
              /* @__PURE__ */ jsx(Text, { style: [styles.td, styles.c2], children: "\u0421\u0442\u0435\u043A Windows-only (PowerShell, winsqlite3)" }),
              /* @__PURE__ */ jsx(Text, { style: [styles.td, styles.c3], children: "server/, arva-db.cs" })
            ] }),
            /* @__PURE__ */ jsxs(View, { style: styles.tr, children: [
              /* @__PURE__ */ jsx(Text, { style: [styles.td, styles.c1], children: "\u0424\u0430\u043A\u0442" }),
              /* @__PURE__ */ jsx(Text, { style: [styles.td, styles.c2], children: "\u0424\u043E\u0442\u043E/\u0432\u0438\u0434\u0435\u043E \u0432 base64 \u0432\u043D\u0443\u0442\u0440\u0438 JSON SQLite \u2014 \u0440\u0438\u0441\u043A \u043C\u0430\u0441\u0448\u0442\u0430\u0431\u0430" }),
              /* @__PURE__ */ jsx(Text, { style: [styles.td, styles.c3], children: "products JSON / AdminShop" })
            ] }),
            /* @__PURE__ */ jsxs(View, { style: [styles.tr, styles.trLast], children: [
              /* @__PURE__ */ jsx(Text, { style: [styles.td, styles.c1], children: "\u0424\u0430\u043A\u0442" }),
              /* @__PURE__ */ jsx(Text, { style: [styles.td, styles.c2], children: "data/arva.db \u043D\u0435 \u0432 .gitignore (\u0435\u0441\u0442\u044C \u0442\u043E\u043B\u044C\u043A\u043E -wal/-shm)" }),
              /* @__PURE__ */ jsx(Text, { style: [styles.td, styles.c3], children: ".gitignore" })
            ] })
          ] }),
          /* @__PURE__ */ jsx(Footer, {})
        ] }),
        /* @__PURE__ */ jsxs(Page, { size: "A4", style: styles.page, children: [
          /* @__PURE__ */ jsx(Header, {}),
          /* @__PURE__ */ jsx(Text, { style: styles.h3, children: "3.2. \u0421\u0440\u0435\u0434\u043D\u0438\u0435 (\u043F\u043E\u0434\u0442\u0432\u0435\u0440\u0436\u0434\u0451\u043D\u043D\u044B\u0435 \u043D\u0435\u0434\u043E\u0447\u0451\u0442\u044B \u0438 \u0440\u0438\u0441\u043A\u0438)" }),
          /* @__PURE__ */ jsx(Bullet, { children: "CORS Access-Control-Allow-Origin: * \u043D\u0430 API \u2014 \u0440\u0438\u0441\u043A \u043F\u0440\u0438 \u043F\u0443\u0431\u043B\u0438\u0447\u043D\u043E\u043C \u0445\u043E\u0441\u0442\u0435 (\u0444\u0430\u043A\u0442)." }),
          /* @__PURE__ */ jsx(Bullet, { children: "\u0410\u0434\u043C\u0438\u043D-\u0442\u043E\u043A\u0435\u043D\u044B \u0442\u043E\u043B\u044C\u043A\u043E \u0432 \u043F\u0430\u043C\u044F\u0442\u0438 \u043F\u0440\u043E\u0446\u0435\u0441\u0441\u0430; \u0442\u043E\u043A\u0435\u043D \u0432 sessionStorage (\u0444\u0430\u043A\u0442)." }),
          /* @__PURE__ */ jsx(Bullet, { children: "UI checkout \u0444\u0430\u043A\u0442\u0438\u0447\u0435\u0441\u043A\u0438 \u0442\u043E\u043B\u044C\u043A\u043E WhatsApp, \u0441\u0435\u0440\u0432\u0435\u0440 \u0443\u043C\u0435\u0435\u0442 \u0438 Telegram (\u0444\u0430\u043A\u0442 \u0440\u0430\u0441\u0441\u0438\u043D\u0445\u0440\u043E\u043D\u0430)." }),
          /* @__PURE__ */ jsx(Bullet, { children: "\u0421\u0435\u0440\u0432\u0435\u0440\u043D\u044B\u0439 PUT \u043F\u043E\u043B\u043D\u043E\u0439 \u0437\u0430\u043C\u0435\u043D\u044B \u043A\u0430\u0442\u0430\u043B\u043E\u0433\u0430 \u0434\u043E\u0441\u0442\u0443\u043F\u0435\u043D \u0441 \u0430\u0434\u043C\u0438\u043D-\u0442\u043E\u043A\u0435\u043D\u043E\u043C; \u043A\u043B\u0438\u0435\u043D\u0442 \u0431\u043B\u043E\u043A\u0438\u0440\u0443\u0435\u0442 (\u0444\u0430\u043A\u0442 \u043F\u043E\u0432\u0435\u0440\u0445\u043D\u043E\u0441\u0442\u0438 API)." }),
          /* @__PURE__ */ jsx(Bullet, { children: "PDF \xAB\u0441\u0447\u0451\u0442-\u0444\u0430\u043A\u0442\u0443\u0440\u0430\xBB \u0441 \u0434\u0435\u043C\u043E-\u0440\u0435\u043A\u0432\u0438\u0437\u0438\u0442\u0430\u043C\u0438 \u2014 \u0443\u0447\u0435\u0431\u043D\u044B\u0439 \u0431\u043B\u0430\u043D\u043A, \u043D\u0435 \u042D\u0421\u0424 (\u0444\u0430\u043A\u0442 \u043D\u0430\u0437\u043D\u0430\u0447\u0435\u043D\u0438\u044F)." }),
          /* @__PURE__ */ jsx(Bullet, { children: "\u041D\u0435\u0442 HTTPS/healthcheck/\u043C\u043E\u043D\u0438\u0442\u043E\u0440\u0438\u043D\u0433\u0430 \u0432 \u0440\u0435\u043F\u043E\u0437\u0438\u0442\u043E\u0440\u0438\u0438 (\u0444\u0430\u043A\u0442 \u043E\u0442\u0441\u0443\u0442\u0441\u0442\u0432\u0438\u044F)." }),
          /* @__PURE__ */ jsx(Bullet, { children: "\u0418\u0418-\u0447\u0430\u0442 \u0437\u0430\u0432\u0438\u0441\u0438\u0442 \u043E\u0442 OPENAI_API_KEY \u0438 \u0432\u043D\u0435\u0448\u043D\u0435\u0439 \u043A\u0432\u043E\u0442\u044B (\u0444\u0430\u043A\u0442 \u0437\u0430\u0432\u0438\u0441\u0438\u043C\u043E\u0441\u0442\u0438)." }),
          /* @__PURE__ */ jsx(Text, { style: styles.h3, children: "3.3. \u041C\u0435\u043B\u043A\u0438\u0435" }),
          /* @__PURE__ */ jsx(Bullet, { children: "Telegram \u0432 UI \u043E\u0444\u043E\u0440\u043C\u043B\u0435\u043D\u0438\u044F \u043E\u0442\u043A\u043B\u044E\u0447\u0451\u043D." }),
          /* @__PURE__ */ jsx(Bullet, { children: "\u041A\u0440\u0443\u043F\u043D\u044B\u0435 JS-\u0447\u0430\u043D\u043A\u0438 PDF \u043F\u0440\u0438 \u0441\u0431\u043E\u0440\u043A\u0435 (\u043F\u0440\u0435\u0434\u0443\u043F\u0440\u0435\u0436\u0434\u0435\u043D\u0438\u0435 Vite)." }),
          /* @__PURE__ */ jsx(Bullet, { children: "Login rate-limit \u043F\u0440\u0438 \u0432\u043D\u0443\u0442\u0440\u0435\u043D\u043D\u0435\u0439 \u043E\u0448\u0438\u0431\u043A\u0435 \u043F\u0440\u043E\u043F\u0443\u0441\u043A\u0430\u0435\u0442 \u0437\u0430\u043F\u0440\u043E\u0441 (edge case \u0432 \u043A\u043E\u0434\u0435)." }),
          /* @__PURE__ */ jsx(Bullet, { children: "\u041D\u0435\u0442 e2e-\u0442\u0435\u0441\u0442\u043E\u0432 checkout \u0432 CI." }),
          /* @__PURE__ */ jsx(Text, { style: styles.h3, children: "3.4. \u0420\u0430\u0437\u0434\u0435\u043B\u0435\u043D\u0438\u0435: \u0444\u0430\u043A\u0442 / \u0440\u0438\u0441\u043A / \u0440\u0435\u043A\u043E\u043C\u0435\u043D\u0434\u0430\u0446\u0438\u044F" }),
          /* @__PURE__ */ jsxs(View, { style: styles.table, children: [
            /* @__PURE__ */ jsxs(View, { style: styles.trHead, children: [
              /* @__PURE__ */ jsx(Text, { style: [styles.th, { width: "18%" }], children: "\u041A\u0430\u0442\u0435\u0433\u043E\u0440\u0438\u044F" }),
              /* @__PURE__ */ jsx(Text, { style: [styles.th, { width: "82%" }], children: "\u041F\u0440\u0438\u043C\u0435\u0440" })
            ] }),
            /* @__PURE__ */ jsxs(View, { style: styles.tr, children: [
              /* @__PURE__ */ jsx(Text, { style: [styles.td, { width: "18%" }], children: "\u0424\u0430\u043A\u0442" }),
              /* @__PURE__ */ jsx(Text, { style: [styles.td, { width: "82%" }], children: "\u0417\u0430\u043A\u0430\u0437 \u043F\u0438\u0448\u0435\u0442\u0441\u044F \u0430\u0442\u043E\u043C\u0430\u0440\u043D\u043E \u0441 \u043E\u0441\u0442\u0430\u0442\u043A\u043E\u043C; \u0435\u0441\u0442\u044C \u0438\u0434\u0435\u043C\u043F\u043E\u0442\u0435\u043D\u0442\u043D\u043E\u0441\u0442\u044C \u0438 \u0441\u0432\u0435\u0440\u043A\u0430 \u0446\u0435\u043D\u044B" })
            ] }),
            /* @__PURE__ */ jsxs(View, { style: styles.tr, children: [
              /* @__PURE__ */ jsx(Text, { style: [styles.td, { width: "18%" }], children: "\u0420\u0438\u0441\u043A" }),
              /* @__PURE__ */ jsx(Text, { style: [styles.td, { width: "82%" }], children: "\u0420\u043E\u0441\u0442 \u043A\u0430\u0442\u0430\u043B\u043E\u0433\u0430 \u0441 base64 \u043F\u0440\u0438\u0432\u0435\u0434\u0451\u0442 \u043A \u043C\u0435\u0434\u043B\u0435\u043D\u043D\u043E\u043C\u0443 API \u0438 \u0442\u044F\u0436\u0451\u043B\u043E\u0439 \u0430\u0434\u043C\u0438\u043D\u043A\u0435" })
            ] }),
            /* @__PURE__ */ jsxs(View, { style: [styles.tr, styles.trLast], children: [
              /* @__PURE__ */ jsx(Text, { style: [styles.td, { width: "18%" }], children: "\u0420\u0435\u043A\u043E\u043C\u0435\u043D\u0434\u0430\u0446\u0438\u044F" }),
              /* @__PURE__ */ jsx(Text, { style: [styles.td, { width: "82%" }], children: "HTTPS, \u0443\u0437\u043A\u0438\u0439 CORS, \u0432\u044B\u043D\u043E\u0441 \u043C\u0435\u0434\u0438\u0430, \u0431\u044D\u043A\u0430\u043F\u044B \u0411\u0414, \u0447\u0435\u0441\u0442\u043D\u044B\u0435 \u043D\u0430\u0437\u0432\u0430\u043D\u0438\u044F \u0434\u043E\u043A\u0443\u043C\u0435\u043D\u0442\u043E\u0432" })
            ] })
          ] }),
          /* @__PURE__ */ jsx(Text, { style: styles.h2, children: "4. \u0427\u0442\u043E \u0443\u0436\u0435 \u0440\u0430\u0431\u043E\u0442\u0430\u0435\u0442 (\u043A\u0440\u0430\u0442\u043A\u043E)" }),
          /* @__PURE__ */ jsx(Bullet, { children: "\u0412\u0438\u0442\u0440\u0438\u043D\u0430 \u0438 \u043A\u043E\u0440\u0437\u0438\u043D\u0430: \u0441\u0443\u043C\u043C\u044B \u0441 \u0430\u043A\u0442\u0443\u0430\u043B\u044C\u043D\u044B\u0445 \u0446\u0435\u043D, \u0443\u0447\u0451\u0442 \u043E\u0441\u0442\u0430\u0442\u043A\u0430." }),
          /* @__PURE__ */ jsx(Bullet, { children: "Checkout \u2192 POST /api/orders \u2192 WhatsApp (\u0441\u043E\u043E\u0431\u0449\u0435\u043D\u0438\u0435 \u0441 \u0441\u0435\u0440\u0432\u0435\u0440\u0430)." }),
          /* @__PURE__ */ jsx(Bullet, { children: "\u0410\u0434\u043C\u0438\u043D\u043A\u0430: \u043F\u0430\u0440\u043E\u043B\u044C, \u0442\u043E\u043A\u0435\u043D 12 \u0447, \u0437\u0430\u043A\u0430\u0437\u044B/\u0442\u043E\u0432\u0430\u0440\u044B/\u043A\u043B\u0438\u0435\u043D\u0442\u044B, PDF." }),
          /* @__PURE__ */ jsx(Bullet, { children: "SQL \u0447\u0435\u0440\u0435\u0437 bind-\u043F\u0430\u0440\u0430\u043C\u0435\u0442\u0440\u044B (?1, ?2) \u2014 \u043A\u043B\u0430\u0441\u0441\u0438\u0447\u0435\u0441\u043A\u0438\u0445 SQL-\u0438\u043D\u044A\u0435\u043A\u0446\u0438\u0439 \u0432 \u0437\u0430\u043F\u0440\u043E\u0441\u0430\u0445 \u043D\u0435 \u0432\u0438\u0434\u043D\u043E." }),
          /* @__PURE__ */ jsx(Text, { style: styles.h2, children: "5. \u041F\u043B\u0430\u043D \u0438\u0441\u043F\u0440\u0430\u0432\u043B\u0435\u043D\u0438\u0439 (\u043A \u0443\u0440\u043E\u0432\u043D\u044E 3)" }),
          /* @__PURE__ */ jsx(P, { style: styles.mute, children: "\u041F\u043E\u0441\u043B\u0435\u0434\u043E\u0432\u0430\u0442\u0435\u043B\u044C\u043D\u043E\u0441\u0442\u044C \u0434\u043B\u044F \u043F\u0443\u0431\u043B\u0438\u0447\u043D\u043E\u0433\u043E \u043F\u0440\u043E\u0434\u0430\u043A\u0448\u0435\u043D\u0430. \u041F\u0443\u043D\u043A\u0442\u044B 1\u20133 \u043A\u0440\u0438\u0442\u0438\u0447\u043D\u044B \u0434\u043B\u044F \xAB\u043E\u0442\u043A\u0440\u044B\u0442\u0438\u044F \u0432 \u0438\u043D\u0442\u0435\u0440\u043D\u0435\u0442\xBB; 4\u20137 \u2014 \u0434\u043B\u044F \u043C\u0430\u0441\u0448\u0442\u0430\u0431\u0430 \u0438 \u0441\u043E\u043F\u0440\u043E\u0432\u043E\u0436\u0434\u0435\u043D\u0438\u044F." }),
          /* @__PURE__ */ jsx(View, { style: styles.step, wrap: false, children: /* @__PURE__ */ jsxs(Text, { children: [
            /* @__PURE__ */ jsx(Text, { style: styles.stepNum, children: "\u0428\u0430\u0433 1. \u0414\u0435\u043F\u043B\u043E\u0439 \u0438 \u0434\u043E\u0441\u0442\u0443\u043F. " }),
            "Reverse proxy (nginx/Caddy) + HTTPS; \u043D\u0435 \u0442\u043E\u043B\u044C\u043A\u043E 127.0.0.1. \u0424\u0430\u0439\u043B\u044B: server.ps1 (bind/\u043F\u0440\u0435\u0444\u0438\u043A\u0441\u044B), \u043A\u043E\u043D\u0444\u0438\u0433 \u043F\u0440\u043E\u043A\u0441\u0438 \u0432\u043D\u0435 \u0440\u0435\u043F\u043E\u0437\u0438\u0442\u043E\u0440\u0438\u044F \u0438\u043B\u0438 \u0440\u044F\u0434\u043E\u043C. \u0410\u0432\u0442\u043E\u0437\u0430\u043F\u0443\u0441\u043A \u0441\u043B\u0443\u0436\u0431\u044B, healthcheck."
          ] }) }),
          /* @__PURE__ */ jsx(View, { style: styles.step, wrap: false, children: /* @__PURE__ */ jsxs(Text, { children: [
            /* @__PURE__ */ jsx(Text, { style: styles.stepNum, children: "\u0428\u0430\u0433 2. \u0417\u0430\u0449\u0438\u0442\u0430 \u0434\u0430\u043D\u043D\u044B\u0445. " }),
            "\u0414\u043E\u0431\u0430\u0432\u0438\u0442\u044C data/*.db \u0432 .gitignore; \u0440\u0435\u0433\u043B\u0430\u043C\u0435\u043D\u0442 \u0431\u044D\u043A\u0430\u043F\u0430 SQLite (\u043A\u043E\u043F\u0438\u044F arva.db + WAL). \u041F\u0440\u043E\u0432\u0435\u0440\u0438\u0442\u044C, \u0447\u0442\u043E .env \u043D\u0435 \u043F\u043E\u043F\u0430\u0434\u0430\u0435\u0442 \u0432 VCS."
          ] }) }),
          /* @__PURE__ */ jsx(View, { style: styles.step, wrap: false, children: /* @__PURE__ */ jsxs(Text, { children: [
            /* @__PURE__ */ jsx(Text, { style: styles.stepNum, children: "\u0428\u0430\u0433 3. \u0423\u0441\u0438\u043B\u0435\u043D\u0438\u0435 \u0437\u0430\u0449\u0438\u0442\u044B API. " }),
            "\u0421\u0443\u0437\u0438\u0442\u044C CORS (server/lib/http.ps1, products.ps1, chat); \u043E\u0433\u0440\u0430\u043D\u0438\u0447\u0438\u0442\u044C \u0438\u043B\u0438 \u043E\u0442\u043A\u043B\u044E\u0447\u0438\u0442\u044C PUT \u043F\u043E\u043B\u043D\u043E\u0439 \u0437\u0430\u043C\u0435\u043D\u044B \u043A\u0430\u0442\u0430\u043B\u043E\u0433\u0430 (products.ps1); \u0443\u0441\u0438\u043B\u0438\u0442\u044C \u0430\u0434\u043C\u0438\u043D-\u0441\u0435\u0441\u0441\u0438\u044E (auth.ps1 / useAdminAuth.js)."
          ] }) }),
          /* @__PURE__ */ jsx(Footer, {})
        ] }),
        /* @__PURE__ */ jsxs(Page, { size: "A4", style: styles.page, children: [
          /* @__PURE__ */ jsx(Header, {}),
          /* @__PURE__ */ jsx(View, { style: styles.step, wrap: false, children: /* @__PURE__ */ jsxs(Text, { children: [
            /* @__PURE__ */ jsx(Text, { style: styles.stepNum, children: "\u0428\u0430\u0433 4. \u041C\u0435\u0434\u0438\u0430. " }),
            "\u0412\u044B\u043D\u0435\u0441\u0442\u0438 \u0444\u043E\u0442\u043E/\u0432\u0438\u0434\u0435\u043E \u0438\u0437 JSON \u0442\u043E\u0432\u0430\u0440\u0430 \u0432 \u0444\u0430\u0439\u043B\u043E\u0432\u043E\u0435/object storage; \u0432 \u0411\u0414 \u0445\u0440\u0430\u043D\u0438\u0442\u044C URL. \u0417\u0430\u0442\u0440\u043E\u043D\u0443\u0442\u044B: AdminShop.jsx (\u0437\u0430\u0433\u0440\u0443\u0437\u043A\u0430), modules/catalog, \u0447\u0442\u0435\u043D\u0438\u0435 \u0432\u0438\u0442\u0440\u0438\u043D\u044B, PDF photos.js."
          ] }) }),
          /* @__PURE__ */ jsx(View, { style: styles.step, wrap: false, children: /* @__PURE__ */ jsxs(Text, { children: [
            /* @__PURE__ */ jsx(Text, { style: styles.stepNum, children: "\u0428\u0430\u0433 5. \u0411\u0438\u0437\u043D\u0435\u0441-\u043A\u043E\u043D\u0442\u0443\u0440 (\u043F\u043E \u043D\u0435\u043E\u0431\u0445\u043E\u0434\u0438\u043C\u043E\u0441\u0442\u0438). " }),
            "\u041E\u043D\u043B\u0430\u0439\u043D-\u043E\u043F\u043B\u0430\u0442\u0430, \u0430\u0434\u0440\u0435\u0441 \u0434\u043E\u0441\u0442\u0430\u0432\u043A\u0438, \u0441\u0442\u0430\u0442\u0443\u0441\u044B \u043E\u043F\u043B\u0430\u0442\u044B \u2014 \u0440\u0430\u0441\u0448\u0438\u0440\u0435\u043D\u0438\u0435 \u043C\u043E\u0434\u0435\u043B\u0438 \u0437\u0430\u043A\u0430\u0437\u0430 (orders.ps1, CheckoutModal, AdminOrders). \u0421\u0435\u0439\u0447\u0430\u0441 \u044D\u0442\u043E\u0433\u043E \u043D\u0435\u0442 \u2014 \u044D\u0442\u043E \u043F\u0440\u043E\u0431\u0435\u043B \u0434\u043B\u044F \xAB\u043A\u0440\u0443\u043F\u043D\u043E\u0433\u043E\xBB \u043C\u0430\u0433\u0430\u0437\u0438\u043D\u0430, \u043D\u0435 \u043F\u043E\u043B\u043E\u043C\u043A\u0430 \u0442\u0435\u043A\u0443\u0449\u0435\u0433\u043E WhatsApp-\u0444\u043B\u043E\u0443."
          ] }) }),
          /* @__PURE__ */ jsx(View, { style: styles.step, wrap: false, children: /* @__PURE__ */ jsxs(Text, { children: [
            /* @__PURE__ */ jsx(Text, { style: styles.stepNum, children: "\u0428\u0430\u0433 6. \u0414\u043E\u043A\u0443\u043C\u0435\u043D\u0442\u044B. " }),
            "\u0420\u0435\u0430\u043B\u044C\u043D\u044B\u0435 \u0440\u0435\u043A\u0432\u0438\u0437\u0438\u0442\u044B \u0418\u041F \u2014 \u0435\u0434\u0438\u043D\u044B\u0439 \u0438\u0441\u0442\u043E\u0447\u043D\u0438\u043A sellerProfile.js; \u0432 UI \u0447\u0435\u0441\u0442\u043D\u043E \u043D\u0430\u0437\u0432\u0430\u0442\u044C \u0442\u0438\u043F \u0434\u043E\u043A\u0443\u043C\u0435\u043D\u0442\u0430 (\xAB\u0441\u0447\u0451\u0442 \u043D\u0430 \u043E\u043F\u043B\u0430\u0442\u0443\xBB \u2260 \u042D\u0421\u0424). \u0418\u043D\u0442\u0435\u0433\u0440\u0430\u0446\u0438\u044F \u042D\u0421\u0424 \u2014 \u043E\u0442\u0434\u0435\u043B\u044C\u043D\u044B\u0439 \u043F\u0440\u043E\u0435\u043A\u0442, \u043D\u0435 \u043A\u043D\u043E\u043F\u043A\u0430 PDF."
          ] }) }),
          /* @__PURE__ */ jsx(View, { style: styles.step, wrap: false, children: /* @__PURE__ */ jsxs(Text, { children: [
            /* @__PURE__ */ jsx(Text, { style: styles.stepNum, children: "\u0428\u0430\u0433 7. \u041D\u0430\u0434\u0451\u0436\u043D\u043E\u0441\u0442\u044C. " }),
            "\u0421\u043C\u043E\u0443\u043A e2e: \u043A\u0430\u0442\u0430\u043B\u043E\u0433 \u2192 \u043A\u043E\u0440\u0437\u0438\u043D\u0430 \u2192 \u0437\u0430\u043A\u0430\u0437 \u2192 \u0430\u0434\u043C\u0438\u043D\u043A\u0430; \u043C\u043E\u043D\u0438\u0442\u043E\u0440\u0438\u043D\u0433 \u043E\u0448\u0438\u0431\u043E\u043A; \u0438\u043D\u0441\u0442\u0440\u0443\u043A\u0446\u0438\u044F \u043E\u0431\u043D\u043E\u0432\u043B\u0435\u043D\u0438\u044F dist \u0431\u0435\u0437 \u043F\u043E\u0442\u0435\u0440\u0438 data/."
          ] }) }),
          /* @__PURE__ */ jsx(Text, { style: styles.h2, children: "6. \u041E\u0440\u0438\u0435\u043D\u0442\u0438\u0440\u044B \u043F\u043E \u0444\u0430\u0439\u043B\u0430\u043C" }),
          /* @__PURE__ */ jsxs(View, { style: styles.table, children: [
            /* @__PURE__ */ jsxs(View, { style: styles.trHead, children: [
              /* @__PURE__ */ jsx(Text, { style: [styles.th, { width: "40%" }], children: "\u041A\u043E\u043C\u043F\u043E\u043D\u0435\u043D\u0442" }),
              /* @__PURE__ */ jsx(Text, { style: [styles.th, { width: "60%" }], children: "\u041F\u0443\u0442\u044C" })
            ] }),
            /* @__PURE__ */ jsxs(View, { style: styles.tr, children: [
              /* @__PURE__ */ jsx(Text, { style: [styles.td, { width: "40%" }], children: "\u0417\u0430\u043F\u0443\u0441\u043A API" }),
              /* @__PURE__ */ jsx(Text, { style: [styles.td, { width: "60%" }], children: "server.ps1, server/lib/*" })
            ] }),
            /* @__PURE__ */ jsxs(View, { style: styles.tr, children: [
              /* @__PURE__ */ jsx(Text, { style: [styles.td, { width: "40%" }], children: "\u0411\u0414" }),
              /* @__PURE__ */ jsx(Text, { style: [styles.td, { width: "60%" }], children: "arva-db.cs, data/arva.db" })
            ] }),
            /* @__PURE__ */ jsxs(View, { style: styles.tr, children: [
              /* @__PURE__ */ jsx(Text, { style: [styles.td, { width: "40%" }], children: "\u0417\u0430\u043A\u0430\u0437\u044B / checkout" }),
              /* @__PURE__ */ jsx(Text, { style: [styles.td, { width: "60%" }], children: "orders.ps1, CheckoutModal.jsx, CartContext.jsx" })
            ] }),
            /* @__PURE__ */ jsxs(View, { style: styles.tr, children: [
              /* @__PURE__ */ jsx(Text, { style: [styles.td, { width: "40%" }], children: "\u0410\u0434\u043C\u0438\u043D\u043A\u0430" }),
              /* @__PURE__ */ jsx(Text, { style: [styles.td, { width: "60%" }], children: "AdminPage.jsx, auth.ps1, useAdminAuth.js" })
            ] }),
            /* @__PURE__ */ jsxs(View, { style: [styles.tr, styles.trLast], children: [
              /* @__PURE__ */ jsx(Text, { style: [styles.td, { width: "40%" }], children: "\u0420\u0435\u043A\u0432\u0438\u0437\u0438\u0442\u044B PDF" }),
              /* @__PURE__ */ jsx(Text, { style: [styles.td, { width: "60%" }], children: "src/modules/pdf/sellerProfile.js" })
            ] })
          ] }),
          /* @__PURE__ */ jsx(Text, { style: styles.h2, children: "7. \u0417\u0430\u043A\u043B\u044E\u0447\u0435\u043D\u0438\u0435" }),
          /* @__PURE__ */ jsxs(View, { style: styles.box, children: [
            /* @__PURE__ */ jsxs(P, { children: [
              "\u0418\u0442\u043E\u0433\u043E\u0432\u044B\u0439 \u0441\u0442\u0430\u0442\u0443\u0441 \u043F\u0440\u043E\u0435\u043A\u0442\u0430: ",
              /* @__PURE__ */ jsx(Text, { style: { fontWeight: 600 }, children: "2 \u2014 \u0441\u0440\u0435\u0434\u043D\u0438\u0439 \u0443\u0440\u043E\u0432\u0435\u043D\u044C \u0433\u043E\u0442\u043E\u0432\u043D\u043E\u0441\u0442\u0438" }),
              ": \u043E\u0441\u043D\u043E\u0432\u043D\u043E\u0439 \u043F\u0443\u0442\u044C \u043F\u043E\u043A\u0443\u043F\u043A\u0438 \u0438 \u0430\u0434\u043C\u0438\u043D\u0438\u0441\u0442\u0440\u0438\u0440\u043E\u0432\u0430\u043D\u0438\u044F \u0440\u0430\u0431\u043E\u0442\u043E\u0441\u043F\u043E\u0441\u043E\u0431\u0435\u043D \u0438 \u043F\u0440\u043E\u0434\u0443\u043C\u0430\u043D \u0434\u043B\u044F \u043B\u043E\u043A\u0430\u043B\u044C\u043D\u043E\u0433\u043E \u0431\u0443\u0442\u0438\u043A-\u0441\u0446\u0435\u043D\u0430\u0440\u0438\u044F. \u0414\u043B\u044F \u043F\u0443\u0431\u043B\u0438\u0447\u043D\u043E\u0433\u043E \u043F\u0440\u043E\u0434\u0430\u043A\u0448\u0435\u043D\u0430 \xAB\u043A\u0430\u043A \u0443 \u043A\u0440\u0443\u043F\u043D\u043E\u0433\u043E \u0438\u043D\u0442\u0435\u0440\u043D\u0435\u0442-\u043C\u0430\u0433\u0430\u0437\u0438\u043D\u0430\xBB \u0442\u0440\u0435\u0431\u0443\u0435\u0442\u0441\u044F \u043E\u0442\u0434\u0435\u043B\u044C\u043D\u044B\u0439 \u044D\u0442\u0430\u043F \u0438\u043D\u0444\u0440\u0430\u0441\u0442\u0440\u0443\u043A\u0442\u0443\u0440\u044B, \u043C\u0435\u0434\u0438\u0430-\u0445\u0440\u0430\u043D\u0435\u043D\u0438\u044F \u0438 \u0443\u0441\u0438\u043B\u0435\u043D\u0438\u0435 \u0437\u0430\u0449\u0438\u0442\u044B \u2014 \u044D\u0442\u043E \u0440\u0430\u0437\u0432\u0438\u0442\u0438\u0435 \u043F\u043B\u0430\u0442\u0444\u043E\u0440\u043C\u044B, \u0430 \u043D\u0435 \u043F\u0440\u0438\u0437\u043D\u0430\u043A \xAB\u0441\u043B\u043E\u043C\u0430\u043D\u043D\u043E\u0433\u043E\xBB \u0442\u0435\u043A\u0443\u0449\u0435\u0433\u043E \u043C\u0430\u0433\u0430\u0437\u0438\u043D\u0430."
            ] }),
            /* @__PURE__ */ jsx(P, { style: { marginBottom: 0 }, children: "\u0410\u0443\u0434\u0438\u0442 \u0432\u044B\u043F\u043E\u043B\u043D\u0435\u043D 18.11.2026 \u0432 \u0440\u0435\u0436\u0438\u043C\u0435 Read-Only; \u0434\u0430\u043D\u043D\u044B\u0439 PDF \u2014 \u0443\u0447\u0435\u0431\u043D\u044B\u0439 \u043E\u0442\u0447\u0451\u0442 \u043F\u043E \u0443\u0436\u0435 \u043F\u043E\u043B\u0443\u0447\u0435\u043D\u043D\u044B\u043C \u0440\u0435\u0437\u0443\u043B\u044C\u0442\u0430\u0442\u0430\u043C, \u0431\u0435\u0437 \u043F\u043E\u0432\u0442\u043E\u0440\u043D\u043E\u0433\u043E \u0438\u0441\u0441\u043B\u0435\u0434\u043E\u0432\u0430\u043D\u0438\u044F \u0438 \u0431\u0435\u0437 \u0438\u0437\u043C\u0435\u043D\u0435\u043D\u0438\u0439 \u0440\u0430\u0431\u043E\u0447\u0435\u0433\u043E \u043A\u043E\u0434\u0430 \u0441\u0430\u0439\u0442\u0430." })
          ] }),
          /* @__PURE__ */ jsx(Footer, {})
        ] })
      ]
    }
  );
}
async function streamToBuffer(stream2) {
  return new Promise((resolve, reject) => {
    const chunks = [];
    stream2.on("data", (chunk) => chunks.push(Buffer.from(chunk)));
    stream2.on("end", () => resolve(Buffer.concat(chunks)));
    stream2.on("error", reject);
    if (typeof stream2.resume === "function") stream2.resume();
  });
}
var outFile = path.join(__dirname, "ARVA_Technical_Audit.pdf");
var element = /* @__PURE__ */ jsx(AuditDocument, {});
var stream = await pdf(element).toBuffer();
var buffer = await streamToBuffer(stream);
fs.mkdirSync(__dirname, { recursive: true });
fs.writeFileSync(outFile, buffer);
console.log(JSON.stringify({ outFile, bytes: buffer.length, pagesHint: 3 }, null, 2));
