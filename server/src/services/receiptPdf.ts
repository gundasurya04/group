import PDFDocument from "pdfkit";
import QRCode from "qrcode";
import type { AuthUser } from "../middleware/auth.js";
import { pool } from "../db/pool.js";
import { ConflictError, ForbiddenError, NotFoundError } from "../utils/errors.js";
import { formatAddressSummary, num, round2 } from "../utils/formatters.js";

function formatMethod(method: string | null): string {
  switch (method) {
    case "SIMULATED_UPI":
      return "UPI (Simulated)";
    case "SIMULATED_CARD":
      return "Card (Simulated)";
    case "SIMULATED_WALLET":
      return "Wallet (Simulated)";
    default:
      return "Simulated Payment";
  }
}

function fmtInr(amount: number): string {
  return `Rs. ${round2(amount).toFixed(2)}`;
}

export async function generatePaidReceiptPdf(
  requester: AuthUser,
  orderId: number
): Promise<{ filename: string; buffer: Buffer }> {
  const { rows: orderRows } = await pool.query(
    `SELECT o.*, u.full_name AS customer_name, u.id AS owner_id,
            s.name AS store_name, s.address_text AS store_address,
            g.group_code,
            pp.name AS pickup_point_name, pp.address_text AS pickup_point_address,
            a.community_type AS addr_comm_type, a.community_name_input AS addr_comm_input,
            a.apartment_or_house AS addr_apt, a.flat_number AS addr_flat,
            a.locality AS addr_locality, a.street_line1 AS addr_street, a.postal_code AS addr_postal
     FROM orders o
     JOIN users u ON o.user_id = u.id
     JOIN stores s ON o.store_id = s.id
     JOIN group_orders g ON o.group_order_id = g.id
     LEFT JOIN pickup_points pp ON o.pickup_point_id = pp.id
     LEFT JOIN addresses a ON o.address_id = a.id
     WHERE o.id = $1`,
    [orderId]
  );
  const order = orderRows[0];
  if (!order) throw new NotFoundError("Order not found.");

  if (Number(order.owner_id) !== requester.id && requester.role !== "ADMIN") {
    throw new ForbiddenError("You do not have access to this order receipt.");
  }
  if (order.status === "CANCELLED") {
    throw new ConflictError("Receipts are unavailable for cancelled orders.");
  }

  const { rows: payRows } = await pool.query(
    `SELECT * FROM payments WHERE order_id = $1`,
    [order.id]
  );
  const payment = payRows[0];
  if (!payment || payment.status !== "PAID") {
    throw new ConflictError(
      `A PAID receipt is only available after payment confirmation (current status: ${payment?.status ?? "NONE"}).`
    );
  }

  const { rows: itemRows } = await pool.query(
    `SELECT oi.*, p.mrp
     FROM order_items oi
     LEFT JOIN products p ON oi.product_id = p.id
     WHERE oi.order_id = $1
     ORDER BY oi.id ASC`,
    [order.id]
  );

  let mrpSavings = 0;
  for (const item of itemRows) {
    if (item.mrp !== null && item.mrp !== undefined) {
      const diff = num(item.mrp) - num(item.unit_price);
      if (diff > 0) mrpSavings += diff * Number(item.quantity);
    }
  }
  mrpSavings = round2(mrpSavings);

  const itemsSubtotal = round2(num(order.items_subtotal));
  const deliveryShare = round2(num(order.delivery_fee_share));
  const doorstepCharge = round2(num(order.doorstep_charge));
  const taxAmount = round2(num(order.tax_amount));
  const totalAmount = round2(num(order.total_amount));

  const qrPayload = `GROUPCART|ORDER:${order.order_number}|TXN:${payment.transaction_ref}|PAID:${totalAmount.toFixed(2)}`;
  const qrData = QRCode.create(qrPayload, { errorCorrectionLevel: "M" });

  // Estimate compact dynamic height (~80mm roll = 236pt wide)
  const itemLinesHeight = Math.max(24, itemRows.length * 24);
  let extraSummary = 0;
  if (mrpSavings > 0) extraSummary += 13;
  if (deliveryShare > 0) extraSummary += 13;
  if (doorstepCharge > 0) extraSummary += 13;
  if (taxAmount > 0) extraSummary += 13;
  const pageHeight = Math.max(460, 365 + itemLinesHeight + extraSummary);
  const pageWidth = 236;
  const marginX = 14;
  const contentW = pageWidth - marginX * 2;

  const buffer = await new Promise<Buffer>((resolve, reject) => {
    const doc = new PDFDocument({
      size: [pageWidth, pageHeight],
      margin: 0,
      info: {
        Title: `GroupCart Receipt ${order.order_number}`,
        Author: "GroupCart Neighbourhood Grocery Platform",
      },
    });
    const chunks: Buffer[] = [];
    doc.on("data", (chunk: Buffer) => chunks.push(chunk));
    doc.on("end", () => resolve(Buffer.concat(chunks)));
    doc.on("error", reject);

    // Thermal cream paper base (#F3F0E7-inspired crisp receipt roll #FDFCF8)
    doc.rect(0, 0, pageWidth, pageHeight - 10).fill("#FDFCF8");

    // Deep editorial forest badge (#064C3B) + GroupCart wordmark
    let y = 16;
    const emblemSize = 18;
    const emblemX = (pageWidth - 104) / 2;
    doc.roundedRect(emblemX, y, emblemSize, emblemSize, 3).fill("#064C3B");
    doc.lineWidth(1.1).strokeColor("#FFFFFF").rect(emblemX + 4, y + 6, 10, 6.5).stroke();
    doc
      .fillColor("#11110F")
      .font("Helvetica-Bold")
      .fontSize(13)
      .text("GroupCart", emblemX + emblemSize + 6, y + 2.5, { lineBreak: false });

    y += 24;
    doc
      .fillColor("#064C3B")
      .font("Helvetica")
      .fontSize(7.5)
      .text("Shop Together. Save Together.", marginX, y, { width: contentW, align: "center" });

    y += 12;
    doc
      .fillColor("#11110F")
      .font("Helvetica-Bold")
      .fontSize(9.5)
      .text(String(order.store_name), marginX, y, { width: contentW, align: "center" });

    y += 12;
    doc
      .fillColor("#5A584F")
      .font("Helvetica")
      .fontSize(7)
      .text(String(order.store_address || ""), marginX, y, { width: contentW, align: "center" });

    y += 18;
    drawDashedLine(doc, marginX, y, pageWidth - marginX);

    y += 8;
    doc.fillColor("#11110F").font("Courier-Bold").fontSize(9).text("TAX / ORDER RECEIPT", marginX, y);
    doc.roundedRect(pageWidth - marginX - 42, y - 2, 42, 13, 3).fillAndStroke("#E8E4D9", "#064C3B");
    doc
      .fillColor("#064C3B")
      .font("Helvetica-Bold")
      .fontSize(7.5)
      .text("PAID", pageWidth - marginX - 42, y + 1.5, { width: 42, align: "center" });

    y += 16;
    drawDashedLine(doc, marginX, y, pageWidth - marginX);
    y += 8;

    const paidDate = new Date(payment.paid_at || order.placed_at).toLocaleString("en-IN", {
      day: "2-digit",
      month: "short",
      year: "numeric",
      hour: "2-digit",
      minute: "2-digit",
    });
    const deliveryLoc =
      order.delivery_method === "COMMON_PICKUP"
        ? `${order.pickup_point_name || "Common Pickup"}${order.pickup_point_address ? ` - ${order.pickup_point_address}` : ""}`
        : formatAddressSummary({
            community_type: order.addr_comm_type,
            community_name_input: order.addr_comm_input,
            apartment_or_house: order.addr_apt,
            flat_number: order.addr_flat,
            locality: order.addr_locality,
            street_line1: order.addr_street,
            postal_code: order.addr_postal,
          }) || "Doorstep Delivery";

    y = drawKeyVal(doc, marginX, contentW, y, "Order ID", String(order.order_number), true);
    y = drawKeyVal(doc, marginX, contentW, y, "Date", paidDate, false);
    y = drawKeyVal(doc, marginX, contentW, y, "Customer", String(order.customer_name), true);
    y = drawKeyVal(doc, marginX, contentW, y, "Group", String(order.group_code), false);
    y = drawKeyVal(
      doc,
      marginX,
      contentW,
      y,
      "Delivery",
      order.delivery_method === "COMMON_PICKUP" ? "Common Pickup" : "Doorstep",
      false
    );

    doc.fillColor("#5A584F").font("Courier").fontSize(7.2).text(deliveryLoc, marginX, y, { width: contentW });
    y = doc.y + 6;
    drawDashedLine(doc, marginX, y, pageWidth - marginX);
    y += 7;

    doc.fillColor("#11110F").font("Courier-Bold").fontSize(7.8);
    doc.text("ITEM", marginX, y, { continued: false });
    doc.text("AMOUNT", marginX, y, { width: contentW, align: "right" });
    y += 11;
    drawDashedLine(doc, marginX, y, pageWidth - marginX);
    y += 7;

    for (const item of itemRows) {
      doc
        .fillColor("#11110F")
        .font("Courier-Bold")
        .fontSize(8)
        .text(`${item.product_name_snapshot} (${item.unit_label_snapshot})`, marginX, y, {
          width: contentW,
        });
      y = doc.y + 1;
      doc
        .fillColor("#5A584F")
        .font("Courier")
        .fontSize(7.6)
        .text(`  ${item.quantity} x ${fmtInr(num(item.unit_price))}`, marginX, y, {
          lineBreak: false,
        });
      doc
        .fillColor("#11110F")
        .font("Courier-Bold")
        .fontSize(8)
        .text(fmtInr(num(item.line_total)), marginX, y, { width: contentW, align: "right" });
      y += 13;
    }

    drawDashedLine(doc, marginX, y, pageWidth - marginX);
    y += 8;

    y = drawAmount(doc, marginX, contentW, y, "Items Subtotal", fmtInr(itemsSubtotal), "#11110F");
    if (mrpSavings > 0) {
      y = drawAmount(doc, marginX, contentW, y, "Discount (MRP Savings)", `-${fmtInr(mrpSavings)}`, "#064C3B");
    }
    if (deliveryShare > 0) {
      y = drawAmount(doc, marginX, contentW, y, "Shared Delivery", fmtInr(deliveryShare), "#11110F");
    }
    if (doorstepCharge > 0) {
      y = drawAmount(doc, marginX, contentW, y, "Doorstep Charge", fmtInr(doorstepCharge), "#11110F");
    }
    if (taxAmount > 0) {
      y = drawAmount(doc, marginX, contentW, y, "GST / Tax", fmtInr(taxAmount), "#11110F");
    }

    y += 2;
    doc.lineWidth(0.9).strokeColor("#11110F").moveTo(marginX, y).lineTo(pageWidth - marginX, y).stroke();
    y += 7;

    doc.fillColor("#11110F").font("Helvetica-Bold").fontSize(10).text("TOTAL PAID", marginX, y, {
      lineBreak: false,
    });
    doc.fillColor("#064C3B").font("Courier-Bold").fontSize(10.5).text(fmtInr(totalAmount), marginX, y, {
      width: contentW,
      align: "right",
    });

    y += 18;
    drawDashedLine(doc, marginX, y, pageWidth - marginX);
    y += 8;

    y = drawKeyVal(doc, marginX, contentW, y, "Method", formatMethod(payment.method), true);
    y = drawKeyVal(doc, marginX, contentW, y, "Status", "PAID (Verified)", true);
    y = drawKeyVal(doc, marginX, contentW, y, "Txn Ref", String(payment.transaction_ref), false);

    y += 2;
    drawDashedLine(doc, marginX, y, pageWidth - marginX);
    y += 10;

    // Draw crisp vector QR code matrix directly on PDF canvas
    const qrSize = 70;
    const qrX = (pageWidth - qrSize) / 2;
    const modules = qrData.modules;
    const count = modules.size;
    const cell = qrSize / count;
    doc.rect(qrX - 3, y - 3, qrSize + 6, qrSize + 6).fill("#FFFFFF");
    doc.fillColor("#11110F");
    for (let r = 0; r < count; r++) {
      for (let c = 0; c < count; c++) {
        if (modules.get(r, c)) {
          doc.rect(qrX + c * cell, y + r * cell, cell + 0.15, cell + 0.15).fill();
        }
      }
    }

    y += qrSize + 8;
    doc
      .fillColor("#5A584F")
      .font("Courier")
      .fontSize(6.6)
      .text(`${order.order_number} | ${payment.transaction_ref}`, marginX, y, {
        width: contentW,
        align: "center",
      });

    y += 12;
    doc
      .fillColor("#064C3B")
      .font("Helvetica-Bold")
      .fontSize(8.2)
      .text("Thank you for shopping together!", marginX, y, { width: contentW, align: "center" });

    // Serrated zigzag thermal paper bottom edge
    const zigTop = pageHeight - 10;
    const toothW = pageWidth / 22;
    doc.save();
    doc.moveTo(0, zigTop);
    for (let i = 0; i < 22; i++) {
      doc.lineTo((i + 0.5) * toothW, pageHeight - 1);
      doc.lineTo((i + 1) * toothW, zigTop);
    }
    doc.closePath().fillAndStroke("#FDFCF8", "#CFCBC0");
    doc.restore();

    doc.end();
  });

  const safeOrderNo = String(order.order_number).replace(/[^A-Za-z0-9._-]/g, "-");
  return { filename: `GroupCart-Receipt-${safeOrderNo}.pdf`, buffer };
}

function drawDashedLine(doc: PDFKit.PDFDocument, x1: number, y: number, x2: number) {
  doc.save().lineWidth(0.6).strokeColor("#B9B5A9").dash(3, { space: 2.5 }).moveTo(x1, y).lineTo(x2, y).stroke().undash().restore();
}

function drawKeyVal(
  doc: PDFKit.PDFDocument,
  marginX: number,
  contentW: number,
  y: number,
  key: string,
  val: string,
  boldVal: boolean
): number {
  doc.fillColor("#5A584F").font("Courier").fontSize(7.6).text(`${key}:`, marginX, y, { lineBreak: false });
  doc
    .fillColor("#11110F")
    .font(boldVal ? "Courier-Bold" : "Courier")
    .fontSize(7.6)
    .text(val, marginX + 54, y, { width: contentW - 54, align: "right" });
  return y + 11;
}

function drawAmount(
  doc: PDFKit.PDFDocument,
  marginX: number,
  contentW: number,
  y: number,
  label: string,
  val: string,
  valColor: string
): number {
  doc.fillColor("#11110F").font("Courier").fontSize(7.8).text(label, marginX, y, { lineBreak: false });
  doc.fillColor(valColor).font("Courier-Bold").fontSize(7.8).text(val, marginX, y, {
    width: contentW,
    align: "right",
  });
  return y + 12;
}
