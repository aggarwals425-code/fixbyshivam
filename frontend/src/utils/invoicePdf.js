import jsPDF from 'jspdf';
import autoTable from 'jspdf-autotable';
import { formatDate } from './format';

async function loadLogoDataUrl(customDataUrl) {
  if (customDataUrl && customDataUrl.startsWith('data:image/')) {
    return customDataUrl;
  }
  try {
    const res = await fetch('/logo.jpg');
    if (!res.ok) return null;
    const blob = await res.blob();
    return await new Promise((resolve) => {
      const reader = new FileReader();
      reader.onloadend = () => resolve(reader.result);
      reader.onerror = () => resolve(null);
      reader.readAsDataURL(blob);
    });
  } catch {
    return null;
  }
}

export async function downloadInvoicePdf(invoice, settings, payments = []) {
  const doc = new jsPDF({ unit: 'pt', format: 'a4' });
  const currency = settings?.currencySymbol === '₹' ? 'Rs.' : settings?.currencySymbol || 'Rs.';
  const fmt = (n) => `${currency} ${Number(n || 0).toFixed(2)}`;
  const logoImg = await loadLogoDataUrl(settings?.logoDataUrl);

  // Monochrome Black Header Band matching FixByShivam brand
  doc.setFillColor(9, 9, 11);
  doc.rect(0, 0, 595, 102, 'F');

  const textStartX = logoImg ? 112 : 40;
  if (logoImg) {
    try {
      doc.addImage(logoImg, 'JPEG', 40, 18, 60, 60);
    } catch {
      // ignore invalid image format
    }
  }

  doc.setTextColor(255, 255, 255);
  doc.setFontSize(18);
  doc.setFont('helvetica', 'bold');
  doc.text(settings?.shopName || 'Shivam Mobile Solutions', textStartX, 38);

  doc.setFontSize(9.5);
  doc.setFont('helvetica', 'normal');
  doc.setTextColor(212, 212, 216);
  if (settings?.tagline) doc.text(settings.tagline, textStartX, 54);
  const contactLine = [settings?.phone, settings?.email, settings?.gstin ? `GSTIN: ${settings.gstin}` : '']
    .filter(Boolean)
    .join('  |  ');
  if (contactLine) doc.text(contactLine, textStartX, 70);
  if (settings?.address) doc.text(settings.address, textStartX, 85, { maxWidth: 270 });

  // Invoice badge on right
  doc.setTextColor(255, 255, 255);
  doc.setFontSize(15);
  doc.setFont('helvetica', 'bold');
  doc.text('TAX INVOICE', 555, 38, { align: 'right' });
  doc.setFontSize(10);
  doc.setFont('helvetica', 'normal');
  doc.text(invoice.invoiceNumber, 555, 56, { align: 'right' });
  doc.text(`Date: ${formatDate(invoice.invoiceDate)}`, 555, 72, { align: 'right' });

  // Customer & Meta
  doc.setTextColor(9, 9, 11);
  doc.setFontSize(10);
  doc.setFont('helvetica', 'bold');
  doc.text('BILLED TO:', 40, 128);
  doc.setFont('helvetica', 'normal');
  doc.text(`${invoice.customerName} (${invoice.customerCode || ''})`, 40, 144);
  doc.text(`Phone: ${invoice.customerPhone}`, 40, 159);
  if (invoice.customerEmail) doc.text(`Email: ${invoice.customerEmail}`, 40, 174);
  if (invoice.customerAddress) doc.text(`Address: ${invoice.customerAddress}`, 40, 189);

  doc.setFont('helvetica', 'bold');
  doc.text('INVOICE SUMMARY:', 370, 128);
  doc.setFont('helvetica', 'normal');
  doc.text(`Type: ${invoice.invoiceType}`, 370, 144);
  doc.text(`Ref ID: ${invoice.referenceCode}`, 370, 159);
  doc.text(`Payment Status: ${invoice.paymentStatus}`, 370, 174);
  if (invoice.notes) doc.text(`Notes: ${invoice.notes}`, 370, 189, { maxWidth: 185 });

  // Items table
  const rows = (invoice.items || []).map((item, idx) => [
    idx + 1,
    `${item.title}${item.description ? `\n${item.description}` : ''}`,
    item.warranty ? item.warrantyDuration || 'Covered' : 'No Warranty',
    item.quantity,
    fmt(item.unitPrice),
    fmt(item.totalPrice),
  ]);

  autoTable(doc, {
    startY: 214,
    head: [['#', 'Item / Service Description', 'Warranty', 'Qty', 'Unit Price', 'Total']],
    body: rows,
    theme: 'grid',
    headStyles: { fillColor: [17, 17, 19], textColor: 255, fontSize: 9.5 },
    styles: { fontSize: 9, cellPadding: 7 },
    columnStyles: {
      0: { cellWidth: 26, halign: 'center' },
      2: { cellWidth: 95 },
      3: { cellWidth: 38, halign: 'center' },
      4: { cellWidth: 78, halign: 'right' },
      5: { cellWidth: 82, halign: 'right' },
    },
  });

  let y = doc.lastAutoTable.finalY + 20;

  // Totals box on right
  const summaryRows = [
    ['Subtotal', fmt(invoice.subtotal)],
    ['Discount', `- ${fmt(invoice.discount || 0)}`],
    [`GST (${invoice.gstRate || 0}%)`, fmt(invoice.gstAmount || 0)],
    ['Grand Total', fmt(invoice.grandTotal)],
    ['Paid Amount', fmt(invoice.paidAmount)],
    ['Remaining Balance', fmt(invoice.remainingBalance)],
  ];

  autoTable(doc, {
    startY: y,
    margin: { left: 335 },
    body: summaryRows,
    theme: 'plain',
    styles: { fontSize: 9.5, cellPadding: 4 },
    columnStyles: {
      0: { fontStyle: 'bold', textColor: [82, 82, 91] },
      1: { halign: 'right', fontStyle: 'bold' },
    },
    didParseCell: (data) => {
      if (data.row.index === 3) {
        data.cell.styles.fillColor = [244, 244, 245];
        data.cell.styles.textColor = [9, 9, 11];
      }
      if (data.row.index === 5 && invoice.remainingBalance > 0) {
        data.cell.styles.textColor = [185, 28, 28];
      }
    },
  });

  y = Math.max(doc.lastAutoTable.finalY + 20, y + 135);

  if (payments.length > 0) {
    doc.setFontSize(10);
    doc.setFont('helvetica', 'bold');
    doc.setTextColor(9, 9, 11);
    doc.text('Payment History', 40, y);
    autoTable(doc, {
      startY: y + 8,
      head: [['Payment ID', 'Date', 'Method', 'Reference', 'Amount']],
      body: payments.map((p) => [
        p.paymentId,
        formatDate(p.paymentDate),
        p.paymentMethod,
        p.referenceNo || '—',
        fmt(p.amount),
      ]),
      theme: 'striped',
      headStyles: { fillColor: [39, 39, 42], fontSize: 8.5 },
      styles: { fontSize: 8.5, cellPadding: 5 },
    });
    y = doc.lastAutoTable.finalY + 20;
  }

  if (settings?.invoiceTerms) {
    doc.setFontSize(8.5);
    doc.setFont('helvetica', 'bold');
    doc.setTextColor(9, 9, 11);
    doc.text('Terms & Warranty Conditions:', 40, y);
    doc.setFont('helvetica', 'normal');
    doc.setTextColor(113, 113, 122);
    doc.text(settings.invoiceTerms, 40, y + 14, { maxWidth: 515 });
  }

  doc.save(`${invoice.invoiceNumber}.pdf`);
}
