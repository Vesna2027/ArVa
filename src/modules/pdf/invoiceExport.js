/**
 * Скачивание учебной счёт-фактуры по заказу.
 * Заказ не изменяется. @react-pdf — через downloadPdfDocument.
 */
import React from "react";
import { downloadPdfDocument } from "./download.js";
import { getArvaSellerProfile } from "./sellerProfile.js";
import { assertInvoiceLinePrices, invoiceFilename } from "./invoiceFormat.js";

/**
 * @param {object} order
 * @param {{ issuedAt?: Date, filename?: string, fontBaseUrl?: string }} [options]
 */
export async function downloadOrderInvoicePdf(order, options = {}) {
  if (!order || typeof order !== "object") {
    throw new Error("Нет данных заказа для счёт-фактуры.");
  }
  const items = Array.isArray(order.items) ? order.items : [];
  if (!items.length) {
    throw new Error("В заказе нет позиций для счёт-фактуры.");
  }
  assertInvoiceLinePrices(order);

  const issuedAt = options.issuedAt || new Date();
  const seller = getArvaSellerProfile();
  const [{ default: InvoicePdf }] = await Promise.all([
    import("./InvoicePdf.jsx")
  ]);

  const element = React.createElement(InvoicePdf, {
    order,
    issuedAt,
    seller
  });

  return downloadPdfDocument(
    element,
    options.filename || invoiceFilename(order, issuedAt),
    { fontBaseUrl: options.fontBaseUrl }
  );
}
