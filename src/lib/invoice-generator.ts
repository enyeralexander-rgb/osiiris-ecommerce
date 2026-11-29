import jsPDF from 'jspdf'
import autoTable from 'jspdf-autotable'
import path from 'path'
import fs from 'fs'

export interface InvoiceData {
  orderNumber: string
  createdAt: Date | string
  customer: {
    name: string
    email: string
  }
  shippingAddress: {
    fullName: string
    address: string
    city: string
    state: string
    phone: string
  }
  items: Array<{
    productName: string
    variantInfo: string
    quantity: number
    priceUSD: number
  }>
  subtotalUSD: number
  shippingUSD: number
  totalUSD: number
  totalVES: number
  exchangeRateUsed: number
  paymentMethod: string
}

const PAYMENT_LABELS: Record<string, string> = {
  PAGO_MOVIL: 'Pago Móvil',
  ZELLE: 'Zelle',
  TRANSFERENCIA: 'Transferencia Bancaria',
  EFECTIVO: 'Efectivo',
  PAYPAL: 'PayPal',
  ZINLI: 'Zinli',
}

export async function generateInvoicePDF(data: InvoiceData): Promise<Buffer> {
  const doc = new jsPDF({ orientation: 'portrait', unit: 'mm', format: 'a4' })
  const pageW = doc.internal.pageSize.getWidth()
  const pageH = doc.internal.pageSize.getHeight()
  const m = 14 // margin

  // ─── HEADER: barra negra + logo blanco ─────────────────────────────────
  doc.setFillColor(0, 0, 0)
  doc.rect(0, 0, pageW, 22, 'F')

  try {
    const logoPath = path.join(process.cwd(), 'public', 'images', 'logo-osiiris-blanco.png')
    const logoB64 = fs.readFileSync(logoPath).toString('base64')
    doc.addImage(`data:image/png;base64,${logoB64}`, 'PNG', m, 3, 32, 16)
  } catch {
    doc.setFont('helvetica', 'bold')
    doc.setFontSize(14)
    doc.setTextColor(255, 255, 255)
    doc.text('OSIIRIS', m, 14)
  }

  doc.setFont('helvetica', 'normal')
  doc.setFontSize(7)
  doc.setTextColor(160, 160, 160)
  doc.text('FASHION & LIFESTYLE', pageW - m, 14, { align: 'right' })

  // ─── TÍTULO FACTURA + NÚMERO ────────────────────────────────────────────
  let y = 32

  doc.setFont('helvetica', 'bold')
  doc.setFontSize(20)
  doc.setTextColor(0, 0, 0)
  doc.text('FACTURA', m, y)

  // Número y fecha alineados a la derecha
  const dateStr = new Date(data.createdAt).toLocaleDateString('es-VE', {
    day: '2-digit', month: 'long', year: 'numeric',
  })
  doc.setFont('helvetica', 'bold')
  doc.setFontSize(9)
  doc.setTextColor(0, 0, 0)
  doc.text(`N° ${data.orderNumber}`, pageW - m, y - 4, { align: 'right' })
  doc.setFont('helvetica', 'normal')
  doc.setFontSize(8)
  doc.setTextColor(100, 100, 100)
  doc.text(dateStr, pageW - m, y + 2, { align: 'right' })

  y += 6
  doc.setDrawColor(0, 0, 0)
  doc.setLineWidth(0.6)
  doc.line(m, y, pageW - m, y)
  y += 7

  // ─── DATOS CLIENTE + DIRECCIÓN (2 columnas) ─────────────────────────────
  const colW = (pageW - m * 2 - 6) / 2
  const col2X = m + colW + 6

  const drawBox = (x: number, w: number, startY: number, h: number) => {
    doc.setFillColor(248, 248, 248)
    doc.setDrawColor(220, 220, 220)
    doc.setLineWidth(0.2)
    doc.rect(x, startY, w, h, 'FD')
  }

  const boxH = 30
  drawBox(m, colW, y, boxH)
  drawBox(col2X, colW, y, boxH)

  // Columna: cliente
  doc.setFont('helvetica', 'bold')
  doc.setFontSize(6.5)
  doc.setTextColor(140, 140, 140)
  doc.text('FACTURADO A', m + 4, y + 6)

  doc.setFont('helvetica', 'bold')
  doc.setFontSize(9)
  doc.setTextColor(0, 0, 0)
  doc.text(data.customer.name, m + 4, y + 13)

  doc.setFont('helvetica', 'normal')
  doc.setFontSize(7.5)
  doc.setTextColor(70, 70, 70)
  doc.text(data.customer.email, m + 4, y + 20)

  // Columna: dirección de envío
  doc.setFont('helvetica', 'bold')
  doc.setFontSize(6.5)
  doc.setTextColor(140, 140, 140)
  doc.text('ENVIAR A', col2X + 4, y + 6)

  doc.setFont('helvetica', 'bold')
  doc.setFontSize(9)
  doc.setTextColor(0, 0, 0)
  doc.text(data.shippingAddress.fullName, col2X + 4, y + 13)

  doc.setFont('helvetica', 'normal')
  doc.setFontSize(7.5)
  doc.setTextColor(70, 70, 70)
  const addrText = `${data.shippingAddress.address}, ${data.shippingAddress.city}, ${data.shippingAddress.state}`
  const addrLines = doc.splitTextToSize(addrText, colW - 8)
  doc.text(addrLines, col2X + 4, y + 20)

  y += boxH + 8

  // ─── TABLA DE PRODUCTOS ─────────────────────────────────────────────────
  doc.setFont('helvetica', 'bold')
  doc.setFontSize(7.5)
  doc.setTextColor(0, 0, 0)
  doc.text('DETALLE DEL PEDIDO', m, y)
  y += 3

  autoTable(doc, {
    startY: y,
    head: [['PRODUCTO', 'VARIANTE', 'CANT.', 'P/UNIT (USD)', 'TOTAL (USD)']],
    body: data.items.map(item => [
      item.productName,
      item.variantInfo || '—',
      item.quantity.toString(),
      `$${item.priceUSD.toFixed(2)}`,
      `$${(item.priceUSD * item.quantity).toFixed(2)}`,
    ]),
    styles: { font: 'helvetica', fontSize: 8, cellPadding: 3.5, textColor: [20, 20, 20] },
    headStyles: {
      fillColor: [0, 0, 0],
      textColor: [255, 255, 255],
      fontStyle: 'bold',
      fontSize: 7.5,
    },
    alternateRowStyles: { fillColor: [250, 250, 250] },
    columnStyles: {
      0: { cellWidth: 65 },
      1: { cellWidth: 38 },
      2: { halign: 'center', cellWidth: 14 },
      3: { halign: 'right', cellWidth: 28 },
      4: { halign: 'right' },
    },
    margin: { left: m, right: m },
  })

  const tableEndY = (doc as jsPDF & { lastAutoTable: { finalY: number } }).lastAutoTable.finalY

  // ─── TOTALES (alineados a la derecha) ───────────────────────────────────
  const totX = pageW - m - 72
  let ty = tableEndY + 8

  doc.setDrawColor(220, 220, 220)
  doc.setLineWidth(0.3)
  doc.line(totX, ty, pageW - m, ty)
  ty += 5

  const row = (label: string, val: string, bold = false) => {
    doc.setFont('helvetica', bold ? 'bold' : 'normal')
    doc.setFontSize(bold ? 9.5 : 8.5)
    doc.setTextColor(bold ? 0 : 90, bold ? 0 : 90, bold ? 0 : 90)
    doc.text(label, totX, ty)
    doc.text(val, pageW - m, ty, { align: 'right' })
    ty += 6.5
  }

  row('Subtotal', `$${data.subtotalUSD.toFixed(2)} USD`)
  row('Envío', data.shippingUSD === 0 ? 'GRATIS' : `$${data.shippingUSD.toFixed(2)} USD`)

  ty += 1
  doc.setDrawColor(0, 0, 0)
  doc.setLineWidth(0.5)
  doc.line(totX, ty, pageW - m, ty)
  ty += 5

  row('TOTAL USD', `$${data.totalUSD.toFixed(2)}`, true)

  // Total VES en caja negra
  const vesBoxY = ty + 1
  const vesLabel = `${data.totalVES.toLocaleString('es-VE', { minimumFractionDigits: 2 })} Bs.`
  doc.setFillColor(0, 0, 0)
  doc.rect(totX, vesBoxY, pageW - m - totX, 10, 'F')
  doc.setFont('helvetica', 'bold')
  doc.setFontSize(9)
  doc.setTextColor(255, 255, 255)
  doc.text('TOTAL VES', totX + 3, vesBoxY + 6.5)
  doc.text(vesLabel, pageW - m - 3, vesBoxY + 6.5, { align: 'right' })
  ty = vesBoxY + 14

  doc.setFont('helvetica', 'italic')
  doc.setFontSize(6.5)
  doc.setTextColor(160, 160, 160)
  doc.text(`Tasa de cambio: Bs. ${data.exchangeRateUsed.toLocaleString('es-VE')} / USD`, totX, ty)

  // ─── MÉTODO DE PAGO ─────────────────────────────────────────────────────
  const methodLabel = PAYMENT_LABELS[data.paymentMethod] || data.paymentMethod
  const pmY = Math.max(tableEndY + 8, ty) + 8

  doc.setFillColor(0, 0, 0)
  doc.rect(m, pmY, 60, 12, 'F')
  doc.setFont('helvetica', 'bold')
  doc.setFontSize(6.5)
  doc.setTextColor(160, 160, 160)
  doc.text('MÉTODO DE PAGO', m + 3, pmY + 5)
  doc.setFont('helvetica', 'bold')
  doc.setFontSize(9)
  doc.setTextColor(255, 255, 255)
  doc.text(methodLabel.toUpperCase(), m + 3, pmY + 10)

  // ─── FOOTER ─────────────────────────────────────────────────────────────
  const footY = pageH - 14
  doc.setDrawColor(200, 200, 200)
  doc.setLineWidth(0.3)
  doc.line(m, footY, pageW - m, footY)

  doc.setFont('helvetica', 'normal')
  doc.setFontSize(6.5)
  doc.setTextColor(160, 160, 160)
  doc.text('OSIIRIS — Factura Digital', m, footY + 5)
  doc.text('Este documento es confirmación de compra electrónica. No constituye factura fiscal.', m, footY + 10)
  doc.text(`N° ${data.orderNumber}`, pageW - m, footY + 5, { align: 'right' })
  doc.text(`Pág. 1 / ${doc.getNumberOfPages()}`, pageW - m, footY + 10, { align: 'right' })

  return Buffer.from(doc.output('arraybuffer'))
}
