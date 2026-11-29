import React from "react";
import fs from "fs";
import path from "path";
import { pdf, Font } from "@react-pdf/renderer";
import { registerPdfFonts } from "../src/modules/pdf/fonts.js";
import InvoicePdf from "../src/modules/pdf/InvoicePdf.jsx";
import { getArvaSellerProfile } from "../src/modules/pdf/sellerProfile.js";
import {
  invoiceNumberFromOrder,
  buildInvoiceLines,
  buildInvoiceTotals,
  invoiceAmountInWords
} from "../src/modules/pdf/invoiceFormat.js";

async function streamToBuffer(stream) {
  return new Promise((resolve, reject) => {
    const chunks = [];
    stream.on("data", (chunk) => chunks.push(Buffer.from(chunk)));
    stream.on("end", () => resolve(Buffer.concat(chunks)));
    stream.on("error", reject);
    if (typeof stream.resume === "function") stream.resume();
  });
}

export async function run(root) {
  registerPdfFonts(Font, path.join(root, "public", "fonts", "pdf"));

  // GET без админ-токена на /api/orders вернёт 401 — читаем через сервер нельзя.
  // Для проверки берём заказ из публично недоступного API нельзя без токена.
  // Используем локальный снимок через fetch только если доступен; иначе — синтетика из каталога + эталон полей.
  let order = null;
  try {
    const res = await fetch("http://127.0.0.1:8765/api/products", { cache: "no-store" });
    const data = await res.json();
    const product = (data.products || []).find((p) => p && p.id) || null;
    // Попробуем взять живой заказ через PowerShell-сгенерённый файл, если скрипт положил его рядом.
    const snapshotPath = path.join(root, "scripts", ".invoice-order-sample.json");
    if (fs.existsSync(snapshotPath)) {
      order = JSON.parse(fs.readFileSync(snapshotPath, "utf8"));
    } else if (product) {
      order = {
        id: "sample-check",
        number: "ARVA-009",
        created: "2026-11-02T16:12:44.6022982Z",
        name: "Тест Диагностика",
        phone: "77001234567",
        channel: "whatsapp",
        status: "new",
        items: [{
          id: product.id,
          name: product.name,
          sku: product.sku || "",
          fit: product.fit || "",
          qty: 1,
          price: Number(product.price) || 0,
          currency: product.currency || "KZT"
        }],
        totals: { [(product.currency || "KZT")]: Number(product.price) || 0 },
        totalText: ""
      };
    }
  } catch (error) {
    throw new Error("Не удалось подготовить заказ для проверки: " + error.message);
  }

  if (!order || !Array.isArray(order.items) || !order.items.length) {
    throw new Error("Нет заказа с позициями для проверки");
  }

  const issuedAt = new Date("2026-11-18T08:00:00Z");
  const seller = getArvaSellerProfile();
  const lines = buildInvoiceLines(order);
  const totals = buildInvoiceTotals(lines, order);
  const words = invoiceAmountInWords(totals);

  const element = (
    <InvoicePdf order={order} issuedAt={issuedAt} seller={seller} />
  );
  const stream = await pdf(element).toBuffer();
  const buffer = await streamToBuffer(stream);
  const outDir = path.join(root, "_pdf_samples");
  fs.mkdirSync(outDir, { recursive: true });
  const outFile = path.join(outDir, `ARVA_Invoice_${order.number || "sample"}.pdf`);
  fs.writeFileSync(outFile, buffer);

  return {
    outFile,
    bytes: buffer.length,
    invoiceNo: invoiceNumberFromOrder(order),
    orderNumber: order.number,
    buyer: order.name,
    lines: lines.length,
    totalText: totals.totalText,
    words,
    demoNotice: seller.demoNotice,
    sellerName: seller.legalName
  };
}
