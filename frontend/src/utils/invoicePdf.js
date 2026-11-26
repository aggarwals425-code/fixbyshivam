import jsPDF from 'jspdf';
import autoTable from 'jspdf-autotable';
import { formatDate } from './format';

export function downloadInvoicePdf(invoice, settings, payments = []) {
  const doc = new jsPDF({ unit: 'pt', format: 'a4' });
  const currency = settings?.currencySymbol === '₹' ? 'Rs.' : settings?.currencySymbol || 'Rs.';
  const fmt = (n) => `${currency} ${Number(n || 0).toFixed(2)}`;

  // Header band
  doc.setFillColor(15, 23, 42);
  doc.rect(0, 0, 595, 96, 'F');

  doc.setTextColor(255, 255, 255);
  doc.setFontSize(18);
  doc.setFont('helvetica', 'bold');
  doc.text(settings?.shopName || 'Shivam Mobile & Repair Hub', 40, 38);

  doc.setFontSize(9.5);
  doc.setFont('helvetica', 'normal');
  if (settings?.tagline) doc.text(settings.tagline, 40, 54);
  const contactLine = [settings?.phone, settings?.email, settings?.gstin ? `GSTIN: ${settings.gstin}` : '']
    .filter(Boolean)
    .join('  |  ');
  doc.text(contactLine, 40, 70);
  if (settings?.address) doc.text(settings.address, 40, 84);

  // Invoice badge on right
  doc.setFontSize(16);
  doc.setFont('helvetica', 'bold');
  doc.text('TAX INVOICE', 555, 40, { align: 'right' });
  doc.setFontSize(10);
  doc.setFont('helvetica', 'normal');
  doc.text(invoice.invoiceNumber, 555, 58, { align: 'right' });
  doc.text(`Date: ${formatDate(invoice.invoiceDate)}`, 555, 74, { align: 'right' });

  // Customer & Meta
  doc.setTextColor(15, 23, 42);
  doc.setFontSize(10);
  doc.setFont('helvetica', 'bold');
  doc.text('BILLED TO:', 40, 124);
  doc.setFont('helvetica', 'normal');
  doc.text(`${invoice.customerName} (${invoice.customerCode || ''})`, 40, 140);
  doc.text(`Phone: ${invoice.customerPhone}`, 40, 155);
  if (invoice.customerEmail) doc.text(`Email: ${invoice.customerEmail}`, 40, 170);
  if (invoice.customerAddress) doc.text(`Address: ${invoice.customerAddress}`, 40, 185);

  doc.setFont('helvetica', 'bold');
  doc.text('INVOICE SUMMARY:', 370, 124);
  doc.setFont('helvetica', 'normal');
  doc.text(`Type: ${invoice.invoiceType}`, 370, 140);
  doc.text(`Ref ID: ${invoice.referenceCode}`, 370, 155);
  doc.text(`Payment Status: ${invoice.paymentStatus}`, 370, 170);
  if (invoice.notes) doc.text(`Notes: ${invoice.notes}`, 370, 185, { maxWidth: 185 });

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
    startY: 210,
    head: [['#', 'Item / Service Description', 'Warranty', 'Qty', 'Unit Price', 'Total']],
    body: rows,
    theme: 'grid',
    headStyles: { fillColor: [79, 70, 229], textColor: 255, fontSize: 9.5 },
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
      0: { fontStyle: 'bold', textColor: [71, 85, 105] },
      1: { halign: 'right', fontStyle: 'bold' },
    },
    didParseCell: (data) => {
      if (data.row.index === 3) {
        data.cell.styles.fillColor = [238, 242, 255];
        data.cell.styles.textColor = [55, 48, 163];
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
      headStyles: { fillColor: [51, 65, 85], fontSize: 8.5 },
      styles: { fontSize: 8.5, cellPadding: 5 },
    });
    y = doc.lastAutoTable.finalY + 20;
  }

  if (settings?.invoiceTerms) {
    doc.setFontSize(8.5);
    doc.setFont('helvetica', 'bold');
    doc.text('Terms & Warranty Conditions:', 40, y);
    doc.setFont('helvetica', 'normal');
    doc.setTextColor(100, 116, 139);
    doc.text(settings.invoiceTerms, 40, y + 14, { maxWidth: 515 });
  }

  doc.save(`${invoice.invoiceNumber}.pdf`);
}
