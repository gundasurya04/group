package com.groupcart.service;

import com.google.zxing.BarcodeFormat;
import com.google.zxing.EncodeHintType;
import com.google.zxing.WriterException;
import com.google.zxing.common.BitMatrix;
import com.google.zxing.qrcode.QRCodeWriter;
import com.groupcart.entity.Delivery;
import com.groupcart.entity.Order;
import com.groupcart.entity.OrderItem;
import com.groupcart.entity.Payment;
import com.groupcart.entity.User;
import com.groupcart.entity.enums.DeliveryMethod;
import com.groupcart.entity.enums.OrderStatus;
import com.groupcart.entity.enums.PaymentMethod;
import com.groupcart.entity.enums.PaymentStatus;
import com.groupcart.entity.enums.Role;
import com.groupcart.exception.ConflictException;
import com.groupcart.exception.ForbiddenException;
import com.groupcart.exception.ResourceNotFoundException;
import com.groupcart.repository.DeliveryRepository;
import com.groupcart.repository.OrderRepository;
import com.groupcart.repository.PaymentRepository;
import java.awt.Color;
import java.io.ByteArrayOutputStream;
import java.io.IOException;
import java.math.BigDecimal;
import java.math.RoundingMode;
import java.time.LocalDateTime;
import java.time.format.DateTimeFormatter;
import java.util.ArrayList;
import java.util.EnumMap;
import java.util.List;
import java.util.Map;
import org.apache.pdfbox.pdmodel.PDDocument;
import org.apache.pdfbox.pdmodel.PDPage;
import org.apache.pdfbox.pdmodel.PDPageContentStream;
import org.apache.pdfbox.pdmodel.common.PDRectangle;
import org.apache.pdfbox.pdmodel.font.PDFont;
import org.apache.pdfbox.pdmodel.font.PDType1Font;
import org.apache.pdfbox.pdmodel.font.Standard14Fonts;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

@Service
public class ReceiptPdfService {

    // 80mm POS thermal roll width (~226.77pt -> 236pt for generous inner margins)
    private static final float PAGE_WIDTH = 236f;
    private static final float MARGIN_X = 14f;
    private static final float CONTENT_WIDTH = PAGE_WIDTH - (MARGIN_X * 2);
    private static final DateTimeFormatter RECEIPT_DT_FMT = DateTimeFormatter.ofPattern("dd MMM yyyy, hh:mm a");

    private static final Color PAPER_WHITE = new Color(252, 252, 249);
    private static final Color INK_DARK = new Color(23, 43, 36);
    private static final Color INK_MUTED = new Color(90, 108, 101);
    private static final Color BRAND_GREEN = new Color(22, 163, 74);
    private static final Color BRAND_GREEN_DARK = new Color(21, 128, 61);
    private static final Color PAID_BG = new Color(232, 245, 233);
    private static final Color LINE_DASH = new Color(185, 198, 191);

    private final OrderRepository orderRepository;
    private final PaymentRepository paymentRepository;
    private final DeliveryRepository deliveryRepository;

    public ReceiptPdfService(
        OrderRepository orderRepository,
        PaymentRepository paymentRepository,
        DeliveryRepository deliveryRepository
    ) {
        this.orderRepository = orderRepository;
        this.paymentRepository = paymentRepository;
        this.deliveryRepository = deliveryRepository;
    }

    @Transactional(readOnly = true)
    public GeneratedReceipt generatePaidReceiptPdf(User requester, Long orderId) {
        Order order = orderRepository.findByIdWithDetails(orderId)
            .orElseThrow(() -> new ResourceNotFoundException("Order not found."));

        if (!order.getUser().getId().equals(requester.getId()) && requester.getRole() != Role.ADMIN) {
            throw new ForbiddenException("You do not have access to this order receipt.");
        }

        if (order.getStatus() == OrderStatus.CANCELLED) {
            throw new ConflictException("Receipts are unavailable for cancelled orders.");
        }

        Payment payment = paymentRepository.findByOrderId(order.getId())
            .orElseThrow(() -> new ConflictException("Payment record not found for this order."));

        if (payment.getStatus() != PaymentStatus.PAID) {
            throw new ConflictException(
                "A PAID receipt is only available after payment confirmation (current status: " + payment.getStatus() + ")."
            );
        }

        Delivery delivery = deliveryRepository.findByOrderIdWithDetails(order.getId()).orElse(null);
        byte[] pdfBytes = renderThermalReceiptPdf(order, payment, delivery);
        String safeOrderNumber = sanitizeFilenameToken(order.getOrderNumber());
        return new GeneratedReceipt("GroupCart-Receipt-" + safeOrderNumber + ".pdf", pdfBytes);
    }

    private byte[] renderThermalReceiptPdf(Order order, Payment payment, Delivery delivery) {
        PDFont fontMono = new PDType1Font(Standard14Fonts.FontName.COURIER);
        PDFont fontMonoBold = new PDType1Font(Standard14Fonts.FontName.COURIER_BOLD);
        PDFont fontSans = new PDType1Font(Standard14Fonts.FontName.HELVETICA);
        PDFont fontSansBold = new PDType1Font(Standard14Fonts.FontName.HELVETICA_BOLD);

        BigDecimal mrpSavings = calculateMrpSavings(order.getItems());
        boolean hasDiscount = mrpSavings.compareTo(BigDecimal.ZERO) > 0;
        boolean hasTax = order.getTaxAmount() != null && order.getTaxAmount().compareTo(BigDecimal.ZERO) > 0;
        boolean hasBaseDelivery = order.getDeliveryFeeShare() != null
            && order.getDeliveryFeeShare().compareTo(BigDecimal.ZERO) > 0;
        boolean hasDoorstep = order.getDoorstepCharge() != null
            && order.getDoorstepCharge().compareTo(BigDecimal.ZERO) > 0;

        String storeName = safeText(order.getStore().getName());
        String storeAddress = safeText(order.getStore().getAddressText());
        String deliveryLocation = resolveDeliveryLocation(order, delivery);

        try (PDDocument doc = new PDDocument(); ByteArrayOutputStream out = new ByteArrayOutputStream()) {
            List<String> storeAddrLines = wrapLines(storeAddress, fontSans, 7.2f, CONTENT_WIDTH);
            List<String> deliveryLocLines = wrapLines(deliveryLocation, fontMono, 7.5f, CONTENT_WIDTH);

            // Precompute wrapped item blocks so dynamic page height fits exact receipt length
            List<List<String>> wrappedItemNames = new ArrayList<>();
            float itemsHeight = 0f;
            for (OrderItem item : order.getItems()) {
                String title = safeText(item.getProductNameSnapshot() + " (" + item.getUnitLabelSnapshot() + ")");
                List<String> nameLines = wrapLines(title, fontMonoBold, 8f, CONTENT_WIDTH);
                wrappedItemNames.add(nameLines);
                itemsHeight += (nameLines.size() * 9.5f) + 12f;
            }

            int summaryRows = 2; // Subtotal + Total
            if (hasDiscount) summaryRows++;
            if (hasBaseDelivery) summaryRows++;
            if (hasDoorstep) summaryRows++;
            if (hasTax) summaryRows++;

            float estimatedHeight = 28f // top padding + serrated/brand header
                + 52f // logo + GroupCart title + tagline
                + (storeAddrLines.size() * 9.5f) + 18f
                + 78f // meta block (order id, date, customer, group, delivery)
                + (deliveryLocLines.size() * 9.5f)
                + 24f // item table header
                + Math.max(itemsHeight, 24f)
                + (summaryRows * 12.5f) + 28f
                + 52f // payment method + PAID pill + tx ref
                + 108f // QR code + reference caption
                + 50f // thank you note + zigzag bottom trim
                + 20f;

            float pageHeight = Math.max(460f, estimatedHeight);
            PDPage page = new PDPage(new PDRectangle(PAGE_WIDTH, pageHeight));
            doc.addPage(page);

            try (PDPageContentStream cs = new PDPageContentStream(doc, page)) {
                // Warm white thermal paper base (leaving 6pt cut tail below zigzag)
                float zigTopY = 12f;
                cs.setNonStrokingColor(PAPER_WHITE);
                cs.addRect(0f, zigTopY, PAGE_WIDTH, pageHeight - zigTopY);
                cs.fill();

                float y = pageHeight - 16f;

                // GroupCart top brand mark + centered store header
                y = drawBrandHeader(cs, fontSansBold, fontSans, y);
                y = drawCenteredText(cs, fontSansBold, 9.5f, storeName, y, INK_DARK);
                y -= 11f;
                for (String addrLine : storeAddrLines) {
                    y = drawCenteredText(cs, fontSans, 7.2f, addrLine, y, INK_MUTED);
                    y -= 9.5f;
                }
                y -= 2f;
                y = drawDashedRule(cs, y);

                // Receipt title + PAID stamp badge
                y -= 13f;
                drawLeftText(cs, fontMonoBold, 9.5f, "TAX / ORDER RECEIPT", MARGIN_X, y, INK_DARK);
                drawPaidPill(cs, fontSansBold, PAGE_WIDTH - MARGIN_X - 42f, y - 2.5f, 42f, 13f);
                y -= 12f;
                y = drawDashedRule(cs, y);

                // Metadata rows
                LocalDateTime txTime = payment.getPaidAt() != null ? payment.getPaidAt() : order.getPlacedAt();
                String formattedDate = txTime != null ? txTime.format(RECEIPT_DT_FMT) : "-";
                y -= 11f;
                y = drawKeyValue(cs, fontMono, fontMonoBold, "Order ID", safeText(order.getOrderNumber()), y);
                y = drawKeyValue(cs, fontMono, fontMono, "Date & Time", formattedDate, y);
                y = drawKeyValue(cs, fontMono, fontMonoBold, "Customer", safeText(order.getUser().getFullName()), y);
                y = drawKeyValue(cs, fontMono, fontMono, "Group", safeText(order.getGroupOrder().getGroupCode()), y);
                y = drawKeyValue(
                    cs,
                    fontMono,
                    fontMono,
                    "Delivery",
                    order.getDeliveryMethod() == DeliveryMethod.COMMON_PICKUP ? "Common Pickup" : "Doorstep",
                    y
                );
                for (String locLine : deliveryLocLines) {
                    drawLeftText(cs, fontMono, 7.5f, locLine, MARGIN_X, y, INK_MUTED);
                    y -= 9.5f;
                }

                y -= 2f;
                y = drawDashedRule(cs, y);

                // Item header
                y -= 11f;
                drawLeftText(cs, fontMonoBold, 7.8f, "ITEM", MARGIN_X, y, INK_DARK);
                drawRightText(cs, fontMonoBold, 7.8f, "AMOUNT", PAGE_WIDTH - MARGIN_X, y, INK_DARK);
                y -= 5f;
                y = drawDashedRule(cs, y);
                y -= 10f;

                // Purchased items
                List<OrderItem> items = order.getItems();
                for (int i = 0; i < items.size(); i++) {
                    OrderItem item = items.get(i);
                    List<String> nameLines = wrappedItemNames.get(i);
                    for (String line : nameLines) {
                        drawLeftText(cs, fontMonoBold, 8f, line, MARGIN_X, y, INK_DARK);
                        y -= 9.5f;
                    }
                    String qtyUnitText = "  " + item.getQuantity() + " x " + formatInrAscii(item.getUnitPrice());
                    drawLeftText(cs, fontMono, 7.8f, qtyUnitText, MARGIN_X, y, INK_MUTED);
                    drawRightText(cs, fontMonoBold, 8.2f, formatInrAscii(item.getLineTotal()), PAGE_WIDTH - MARGIN_X, y, INK_DARK);
                    y -= 12f;
                }

                y = drawDashedRule(cs, y);
                y -= 11f;

                // Breakdown
                y = drawAmountRow(cs, fontMono, fontMono, "Items Subtotal", formatInrAscii(order.getItemsSubtotal()), y, INK_DARK);
                if (hasDiscount) {
                    y = drawAmountRow(
                        cs,
                        fontMono,
                        fontMonoBold,
                        "MRP Savings (Incl.)",
                        "-" + formatInrAscii(mrpSavings),
                        y,
                        BRAND_GREEN_DARK
                    );
                }
                if (hasBaseDelivery) {
                    y = drawAmountRow(
                        cs,
                        fontMono,
                        fontMono,
                        "Shared Delivery",
                        formatInrAscii(order.getDeliveryFeeShare()),
                        y,
                        INK_DARK
                    );
                }
                if (hasDoorstep) {
                    y = drawAmountRow(
                        cs,
                        fontMono,
                        fontMono,
                        "Doorstep Charge",
                        formatInrAscii(order.getDoorstepCharge()),
                        y,
                        INK_DARK
                    );
                }
                if (hasTax) {
                    y = drawAmountRow(cs, fontMono, fontMono, "GST / Tax", formatInrAscii(order.getTaxAmount()), y, INK_DARK);
                }

                y -= 2f;
                y = drawSolidRule(cs, y, INK_DARK, 0.8f);
                y -= 13f;

                drawLeftText(cs, fontSansBold, 10.5f, "TOTAL PAID", MARGIN_X, y, INK_DARK);
                drawRightText(cs, fontMonoBold, 11f, formatInrAscii(order.getTotalAmount()), PAGE_WIDTH - MARGIN_X, y, BRAND_GREEN_DARK);
                y -= 9f;
                y = drawDashedRule(cs, y);

                // Payment confirmation block
                y -= 12f;
                y = drawKeyValue(cs, fontMono, fontMonoBold, "Method", formatPaymentMethod(payment.getMethod()), y);
                y = drawKeyValue(cs, fontMono, fontMonoBold, "Pay Status", "PAID (Verified)", y);
                y = drawKeyValue(cs, fontMono, fontMono, "Txn Ref", safeText(payment.getTransactionRef()), y);

                y -= 2f;
                y = drawDashedRule(cs, y);

                // Scannable vector QR code with order reference
                String qrPayload = "GROUPCART|ORDER:" + safeText(order.getOrderNumber())
                    + "|TXN:" + safeText(payment.getTransactionRef())
                    + "|PAID:" + formatPlainDecimal(order.getTotalAmount());
                float qrSize = 72f;
                float qrX = (PAGE_WIDTH - qrSize) / 2f;
                float qrY = y - 8f - qrSize;
                drawQrCode(cs, qrPayload, qrX, qrY, qrSize);
                y = qrY - 10f;

                y = drawCenteredText(cs, fontMono, 6.8f, safeText(order.getOrderNumber() + " | " + payment.getTransactionRef()), y, INK_MUTED);
                y -= 13f;

                y = drawCenteredText(cs, fontSansBold, 8.3f, "Thank you for shopping together!", y, BRAND_GREEN_DARK);
                y -= 10f;
                drawCenteredText(cs, fontSans, 7f, "GroupCart Neighbourhood Grocery Platform", y, INK_MUTED);

                // Authentic bottom serrated zigzag thermal paper edge
                drawZigzagEdge(cs, zigTopY);
            }

            doc.save(out);
            return out.toByteArray();
        } catch (IOException | WriterException ex) {
            throw new IllegalStateException("Failed to generate thermal PDF receipt.", ex);
        }
    }

    private float drawBrandHeader(PDPageContentStream cs, PDFont fontBold, PDFont fontRegular, float topY) throws IOException {
        float boxSize = 18f;
        float boxX = (PAGE_WIDTH - 102f) / 2f;
        float boxY = topY - boxSize;

        cs.setNonStrokingColor(BRAND_GREEN);
        cs.addRect(boxX, boxY, boxSize, boxSize);
        cs.fill();

        // Simple white shopping basket silhouette inside emblem
        cs.setStrokingColor(Color.WHITE);
        cs.setLineWidth(1.2f);
        cs.addRect(boxX + 4f, boxY + 4.5f, 10f, 6.5f);
        cs.stroke();
        cs.moveTo(boxX + 6f, boxY + 11f);
        cs.lineTo(boxX + 9f, boxY + 14.2f);
        cs.lineTo(boxX + 12f, boxY + 11f);
        cs.stroke();

        drawLeftText(cs, fontBold, 13f, "GroupCart", boxX + boxSize + 6f, boxY + 4.5f, INK_DARK);
        float nextY = boxY - 11f;
        nextY = drawCenteredText(cs, fontRegular, 7.2f, "Shop Together. Save Together.", nextY, BRAND_GREEN_DARK);
        return nextY - 12f;
    }

    private void drawPaidPill(PDPageContentStream cs, PDFont fontBold, float x, float y, float w, float h) throws IOException {
        cs.setNonStrokingColor(PAID_BG);
        cs.addRect(x, y, w, h);
        cs.fill();
        cs.setStrokingColor(BRAND_GREEN);
        cs.setLineWidth(0.75f);
        cs.addRect(x, y, w, h);
        cs.stroke();

        String label = "PAID";
        float tw = (fontBold.getStringWidth(label) / 1000f) * 7.8f;
        drawLeftText(cs, fontBold, 7.8f, label, x + (w - tw) / 2f, y + 3.6f, BRAND_GREEN_DARK);
    }

    private float drawKeyValue(PDPageContentStream cs, PDFont keyFont, PDFont valFont, String key, String value, float y)
        throws IOException {
        drawLeftText(cs, keyFont, 7.8f, key + ":", MARGIN_X, y, INK_MUTED);
        drawRightText(cs, valFont, 7.8f, truncateToWidth(value, valFont, 7.8f, CONTENT_WIDTH - 64f), PAGE_WIDTH - MARGIN_X, y, INK_DARK);
        return y - 10.5f;
    }

    private float drawAmountRow(
        PDPageContentStream cs,
        PDFont keyFont,
        PDFont valFont,
        String label,
        String amountText,
        float y,
        Color valueColor
    ) throws IOException {
        drawLeftText(cs, keyFont, 8f, label, MARGIN_X, y, INK_DARK);
        drawRightText(cs, valFont, 8f, amountText, PAGE_WIDTH - MARGIN_X, y, valueColor);
        return y - 11.5f;
    }

    private float drawDashedRule(PDPageContentStream cs, float y) throws IOException {
        cs.setStrokingColor(LINE_DASH);
        cs.setLineWidth(0.7f);
        cs.setLineDashPattern(new float[]{3f, 2.5f}, 0f);
        cs.moveTo(MARGIN_X, y);
        cs.lineTo(PAGE_WIDTH - MARGIN_X, y);
        cs.stroke();
        cs.setLineDashPattern(new float[]{}, 0f);
        return y - 4f;
    }

    private float drawSolidRule(PDPageContentStream cs, float y, Color color, float width) throws IOException {
        cs.setStrokingColor(color);
        cs.setLineWidth(width);
        cs.moveTo(MARGIN_X, y);
        cs.lineTo(PAGE_WIDTH - MARGIN_X, y);
        cs.stroke();
        return y - 2f;
    }

    private void drawQrCode(PDPageContentStream cs, String payload, float x, float y, float size)
        throws IOException, WriterException {
        Map<EncodeHintType, Object> hints = new EnumMap<>(EncodeHintType.class);
        hints.put(EncodeHintType.MARGIN, 1);
        BitMatrix matrix = new QRCodeWriter().encode(payload, BarcodeFormat.QR_CODE, 29, 29, hints);

        int cols = matrix.getWidth();
        int rows = matrix.getHeight();
        float cellW = size / cols;
        float cellH = size / rows;

        cs.setNonStrokingColor(Color.WHITE);
        cs.addRect(x - 3f, y - 3f, size + 6f, size + 6f);
        cs.fill();

        cs.setNonStrokingColor(INK_DARK);
        for (int row = 0; row < rows; row++) {
            for (int col = 0; col < cols; col++) {
                if (matrix.get(col, row)) {
                    float rx = x + (col * cellW);
                    float ry = y + ((rows - 1 - row) * cellH);
                    cs.addRect(rx, ry, cellW + 0.1f, cellH + 0.1f);
                    cs.fill();
                }
            }
        }
    }

    private void drawZigzagEdge(PDPageContentStream cs, float topY) throws IOException {
        float toothWidth = PAGE_WIDTH / 22f;
        float bottomY = 2f;

        cs.setNonStrokingColor(PAPER_WHITE);
        cs.moveTo(0f, topY);
        for (int i = 0; i < 22; i++) {
            float midX = (i + 0.5f) * toothWidth;
            float endX = (i + 1) * toothWidth;
            cs.lineTo(midX, bottomY);
            cs.lineTo(endX, topY);
        }
        cs.closePath();
        cs.fill();

        cs.setStrokingColor(new Color(205, 214, 209));
        cs.setLineWidth(0.6f);
        cs.moveTo(0f, topY);
        for (int i = 0; i < 22; i++) {
            float midX = (i + 0.5f) * toothWidth;
            float endX = (i + 1) * toothWidth;
            cs.lineTo(midX, bottomY);
            cs.lineTo(endX, topY);
        }
        cs.stroke();
    }

    private float drawCenteredText(PDPageContentStream cs, PDFont font, float fontSize, String text, float y, Color color)
        throws IOException {
        String safe = safeText(text);
        float textWidth = (font.getStringWidth(safe) / 1000f) * fontSize;
        float x = Math.max(MARGIN_X, (PAGE_WIDTH - textWidth) / 2f);
        drawLeftText(cs, font, fontSize, safe, x, y, color);
        return y;
    }

    private void drawLeftText(PDPageContentStream cs, PDFont font, float fontSize, String text, float x, float y, Color color)
        throws IOException {
        cs.setNonStrokingColor(color);
        cs.beginText();
        cs.setFont(font, fontSize);
        cs.newLineAtOffset(x, y);
        cs.showText(safeText(text));
        cs.endText();
    }

    private void drawRightText(PDPageContentStream cs, PDFont font, float fontSize, String text, float rightX, float y, Color color)
        throws IOException {
        String safe = safeText(text);
        float textWidth = (font.getStringWidth(safe) / 1000f) * fontSize;
        drawLeftText(cs, font, fontSize, safe, rightX - textWidth, y, color);
    }

    private List<String> wrapLines(String input, PDFont font, float fontSize, float maxWidth) throws IOException {
        String text = safeText(input);
        List<String> lines = new ArrayList<>();
        if (text.isEmpty()) {
            lines.add("-");
            return lines;
        }
        String[] words = text.split("\\s+");
        StringBuilder current = new StringBuilder();
        for (String word : words) {
            String candidate = current.isEmpty() ? word : current + " " + word;
            float width = (font.getStringWidth(candidate) / 1000f) * fontSize;
            if (width <= maxWidth) {
                current = new StringBuilder(candidate);
            } else {
                if (!current.isEmpty()) {
                    lines.add(current.toString());
                    current = new StringBuilder(word);
                } else {
                    lines.add(truncateToWidth(word, font, fontSize, maxWidth));
                }
            }
        }
        if (!current.isEmpty()) {
            lines.add(current.toString());
        }
        return lines;
    }

    private String truncateToWidth(String text, PDFont font, float fontSize, float maxWidth) throws IOException {
        String safe = safeText(text);
        if ((font.getStringWidth(safe) / 1000f) * fontSize <= maxWidth) {
            return safe;
        }
        String ellipsis = "...";
        StringBuilder sb = new StringBuilder(safe);
        while (sb.length() > 3) {
            sb.setLength(sb.length() - 1);
            String candidate = sb + ellipsis;
            if ((font.getStringWidth(candidate) / 1000f) * fontSize <= maxWidth) {
                return candidate;
            }
        }
        return ellipsis;
    }

    private BigDecimal calculateMrpSavings(List<OrderItem> items) {
        BigDecimal savings = BigDecimal.ZERO;
        for (OrderItem item : items) {
            if (item.getProduct() != null && item.getProduct().getMrp() != null) {
                BigDecimal diff = item.getProduct().getMrp().subtract(item.getUnitPrice());
                if (diff.compareTo(BigDecimal.ZERO) > 0) {
                    savings = savings.add(diff.multiply(BigDecimal.valueOf(item.getQuantity())));
                }
            }
        }
        return savings.setScale(2, RoundingMode.HALF_UP);
    }

    private String resolveDeliveryLocation(Order order, Delivery delivery) {
        if (order.getDeliveryMethod() == DeliveryMethod.COMMON_PICKUP) {
            if (order.getPickupPoint() != null) {
                return safeText(order.getPickupPoint().getName() + " - " + order.getPickupPoint().getAddressText());
            }
            if (delivery != null && delivery.getPickupPoint() != null) {
                return safeText(delivery.getPickupPoint().getName());
            }
            return "Common Pickup Point";
        }
        if (order.getAddress() != null) {
            StringBuilder sb = new StringBuilder();
            if (order.getAddress().getApartmentOrHouse() != null && !order.getAddress().getApartmentOrHouse().isBlank()) {
                sb.append(order.getAddress().getApartmentOrHouse()).append(", ");
            }
            if (order.getAddress().getFlatNumber() != null && !order.getAddress().getFlatNumber().isBlank()) {
                sb.append("Flat ").append(order.getAddress().getFlatNumber()).append(", ");
            }
            if (order.getAddress().getStreetLine1() != null && !order.getAddress().getStreetLine1().isBlank()) {
                sb.append(order.getAddress().getStreetLine1()).append(", ");
            }
            if (order.getAddress().getLocality() != null && !order.getAddress().getLocality().isBlank()) {
                sb.append(order.getAddress().getLocality());
            }
            if (!sb.isEmpty()) {
                return safeText(sb.toString());
            }
        }
        return "Individual Doorstep Address";
    }

    private String formatPaymentMethod(PaymentMethod method) {
        if (method == null) return "Simulated Payment";
        return switch (method) {
            case SIMULATED_UPI -> "UPI (Simulated)";
            case SIMULATED_CARD -> "Card (Simulated)";
            case SIMULATED_WALLET -> "Wallet (Simulated)";
        };
    }

    private String formatInrAscii(BigDecimal amount) {
        return "Rs. " + formatPlainDecimal(amount);
    }

    private String formatPlainDecimal(BigDecimal amount) {
        BigDecimal normalized = amount == null ? BigDecimal.ZERO : amount;
        return normalized.setScale(2, RoundingMode.HALF_UP).toPlainString();
    }

    private String sanitizeFilenameToken(String raw) {
        if (raw == null || raw.isBlank()) return "ORDER";
        return raw.replaceAll("[^A-Za-z0-9._-]", "-");
    }

    // Standard Type1 WinAnsi fonts support basic Latin-1 (0x20-0x7E, 0xA0-0xFF) cleanly; normalize anything else.
    private String safeText(String input) {
        if (input == null) return "";
        String normalized = input
            .replace("\u20B9", "Rs. ")
            .replace("\u2014", "-")
            .replace("\u2013", "-")
            .replace("\u2022", "*")
            .replace("\n", " ")
            .replace("\r", " ")
            .trim();
        StringBuilder out = new StringBuilder(normalized.length());
        for (int i = 0; i < normalized.length(); i++) {
            char c = normalized.charAt(i);
            if ((c >= 0x20 && c <= 0x7E) || (c >= 0xA0 && c <= 0xFF)) {
                out.append(c);
            } else {
                out.append(' ');
            }
        }
        return out.toString().replaceAll("\\s{2,}", " ");
    }

    public record GeneratedReceipt(String filename, byte[] pdfBytes) {}
}
