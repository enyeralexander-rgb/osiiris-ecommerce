'use client'

/**
 * OSIIRIS — Generador de PDFs profesional
 * Usa jsPDF + jspdf-autotable para generar reportes en estilo brutalista.
 * El PDF se abre en el visor nativo del navegador (Google PDF Viewer en Chrome).
 */

import jsPDF from 'jspdf'
import autoTable from 'jspdf-autotable'

// ── Configuración visual brutalista ──────────────────────────────────────────

const BRAND = {
  name: 'OSIIRIS',
  slogan: 'FASHION & LIFESTYLE',
  address: 'Venezuela',
  color: '#000000',
  accentGray: '#555555',
  lightGray: '#999999',
  lineGray: '#dddddd',
}

function addBrandHeader(doc: jsPDF, title: string, subtitle: string) {
  const pageW = doc.internal.pageSize.getWidth()

  // Top bar negro
  doc.setFillColor(0, 0, 0)
  doc.rect(0, 0, pageW, 18, 'F')

  // Logo / Nombre de marca
  doc.setFont('helvetica', 'bold')
  doc.setFontSize(16)
  doc.setTextColor(255, 255, 255)
  doc.text(BRAND.name, 14, 12)

  // Slogan derecho
  doc.setFont('helvetica', 'normal')
  doc.setFontSize(7)
  doc.setTextColor(180, 180, 180)
  doc.text(BRAND.slogan, pageW - 14, 12, { align: 'right' })

  // Título del reporte
  doc.setFont('helvetica', 'bold')
  doc.setFontSize(13)
  doc.setTextColor(0, 0, 0)
  doc.text(title.toUpperCase(), 14, 30)

  // Subtítulo
  doc.setFont('helvetica', 'normal')
  doc.setFontSize(8)
  doc.setTextColor(100, 100, 100)
  doc.text(subtitle, 14, 37)

  // Línea separadora
  doc.setDrawColor(0, 0, 0)
  doc.setLineWidth(0.8)
  doc.line(14, 41, pageW - 14, 41)

  // Fecha de generación (derecha)
  const now = new Date().toLocaleString('es-VE', {
    day: '2-digit', month: '2-digit', year: 'numeric',
    hour: '2-digit', minute: '2-digit',
  })
  doc.setFont('helvetica', 'normal')
  doc.setFontSize(7)
  doc.setTextColor(150, 150, 150)
  doc.text(`Generado: ${now}`, pageW - 14, 30, { align: 'right' })
}

function addFooter(doc: jsPDF, pageNum: number, totalPages: number) {
  const pageW = doc.internal.pageSize.getWidth()
  const pageH = doc.internal.pageSize.getHeight()

  doc.setDrawColor(200, 200, 200)
  doc.setLineWidth(0.3)
  doc.line(14, pageH - 14, pageW - 14, pageH - 14)

  doc.setFont('helvetica', 'normal')
  doc.setFontSize(7)
  doc.setTextColor(150, 150, 150)
  doc.text(`${BRAND.name} — Documento confidencial`, 14, pageH - 8)
  doc.text(`Pág. ${pageNum} / ${totalPages}`, pageW - 14, pageH - 8, { align: 'right' })
}

// ── Abrir PDF en nueva pestaña (Google Chrome PDF Viewer) ───────────────────

function openPDF(doc: jsPDF, filename: string) {
  const blob = doc.output('blob')
  const url = URL.createObjectURL(blob)
  const win = window.open(url, '_blank')
  // Cleanup URL después de que el navegador lo cargue
  setTimeout(() => URL.revokeObjectURL(url), 10000)
  if (!win) {
    // Fallback: descarga directa si el navegador bloqueó popups
    doc.save(filename)
  }
}

// ─────────────────────────────────────────────────────────────────────────────
// 1. REPORTE FINANCIERO CRUZADO (Web + POS)
// ─────────────────────────────────────────────────────────────────────────────

export interface FinancialPDFData {
  period: string
  webSalesUSD: number
  posSalesUSD: number
  totalSalesUSD: number
  totalSalesVES: number
  exchangeRate: number
  webOrderCount: number
  posSaleCount: number
  topProducts?: { name: string; ventas: number; ingresos: number }[]
  orders?: {
    orderNumber: string
    createdAt: string
    status: string
    totalUSD: number
    totalVES: number
    paymentMethod?: string
  }[]
}

export function generateFinancialReportPDF(data: FinancialPDFData) {
  const doc = new jsPDF({ orientation: 'portrait', unit: 'mm', format: 'a4' })
  const pageW = doc.internal.pageSize.getWidth()

  const periodLabel: Record<string, string> = {
    day: 'Hoy',
    week: 'Últimos 7 días',
    month: 'Últimos 30 días',
    today: 'Hoy',
    '7d': 'Últimos 7 días',
    '30d': 'Últimos 30 días',
  }

  addBrandHeader(
    doc,
    'Reporte Financiero Cruzado',
    `Período: ${periodLabel[data.period] ?? data.period} | Web + POS consolidado`
  )

  // KPI Cards como tabla
  let y = 48
  doc.setFont('helvetica', 'bold')
  doc.setFontSize(8)
  doc.setTextColor(0, 0, 0)
  doc.text('RESUMEN EJECUTIVO', 14, y)
  y += 4

  autoTable(doc, {
    startY: y,
    head: [['Concepto', 'Pedidos / Turnos', 'Monto USD', 'Monto VES']],
    body: [
      [
        'Ventas Web (Online)',
        `${data.webOrderCount} pedido${data.webOrderCount !== 1 ? 's' : ''}`,
        `$${data.webSalesUSD.toFixed(2)}`,
        `${(data.webSalesUSD * data.exchangeRate).toLocaleString('es-VE', { minimumFractionDigits: 2 })} Bs.`,
      ],
      [
        'Ventas POS (Caja)',
        `${data.posSaleCount} venta${data.posSaleCount !== 1 ? 's' : ''}`,
        `$${data.posSalesUSD.toFixed(2)}`,
        `${(data.posSalesUSD * data.exchangeRate).toLocaleString('es-VE', { minimumFractionDigits: 2 })} Bs.`,
      ],
      [
        'TOTAL CONSOLIDADO',
        `${data.webOrderCount + data.posSaleCount}`,
        `$${data.totalSalesUSD.toFixed(2)}`,
        `${data.totalSalesVES.toLocaleString('es-VE', { minimumFractionDigits: 2 })} Bs.`,
      ],
    ],
    styles: { font: 'helvetica', fontSize: 8, cellPadding: 3 },
    headStyles: { fillColor: [0, 0, 0], textColor: [255, 255, 255], fontStyle: 'bold', fontSize: 7 },
    bodyStyles: { textColor: [0, 0, 0] },
    alternateRowStyles: { fillColor: [248, 248, 248] },
    columnStyles: { 0: { fontStyle: 'bold' }, 2: { halign: 'right' }, 3: { halign: 'right' } },
    // Última fila en negrita
    didParseCell: (data) => {
      if (data.row.index === 2 && data.section === 'body') {
        data.cell.styles.fontStyle = 'bold'
        data.cell.styles.fillColor = [230, 230, 230]
      }
    },
  })

  // Nota de tasa de cambio
  const afterTable = (doc as jsPDF & { lastAutoTable: { finalY: number } }).lastAutoTable.finalY + 4
  doc.setFont('helvetica', 'italic')
  doc.setFontSize(7)
  doc.setTextColor(120, 120, 120)
  doc.text(`Tasa de cambio aplicada: Bs. ${data.exchangeRate.toLocaleString('es-VE')} / USD`, 14, afterTable)

  // Top productos
  if (data.topProducts && data.topProducts.length > 0) {
    let yTop = afterTable + 10
    doc.setFont('helvetica', 'bold')
    doc.setFontSize(8)
    doc.setTextColor(0, 0, 0)
    doc.text('TOP PRODUCTOS (ÚLTIMOS 30 DÍAS)', 14, yTop)
    yTop += 3

    autoTable(doc, {
      startY: yTop,
      head: [['Producto', 'Unidades vendidas', 'Ingresos USD']],
      body: data.topProducts.map(p => [
        p.name,
        p.ventas.toString(),
        `$${p.ingresos.toFixed(2)}`,
      ]),
      styles: { font: 'helvetica', fontSize: 7.5, cellPadding: 2.5 },
      headStyles: { fillColor: [0, 0, 0], textColor: [255, 255, 255], fontSize: 7 },
      alternateRowStyles: { fillColor: [248, 248, 248] },
      columnStyles: { 1: { halign: 'center' }, 2: { halign: 'right' } },
    })
  }

  // Detalle de pedidos
  if (data.orders && data.orders.length > 0) {
    const currentY = (doc as jsPDF & { lastAutoTable: { finalY: number } }).lastAutoTable.finalY + 10
    doc.setFont('helvetica', 'bold')
    doc.setFontSize(8)
    doc.setTextColor(0, 0, 0)
    doc.text('DETALLE DE PEDIDOS', 14, currentY)

    autoTable(doc, {
      startY: currentY + 3,
      head: [['# Pedido', 'Fecha', 'Estado', 'Método', 'USD', 'VES']],
      body: data.orders.map(o => [
        o.orderNumber,
        o.createdAt,
        o.status,
        o.paymentMethod ?? '—',
        `$${o.totalUSD.toFixed(2)}`,
        `${o.totalVES.toLocaleString('es-VE', { minimumFractionDigits: 2 })} Bs.`,
      ]),
      styles: { font: 'helvetica', fontSize: 7, cellPadding: 2 },
      headStyles: { fillColor: [0, 0, 0], textColor: [255, 255, 255], fontSize: 6.5 },
      alternateRowStyles: { fillColor: [248, 248, 248] },
      columnStyles: {
        0: { cellWidth: 28 },
        1: { cellWidth: 30 },
        4: { halign: 'right', cellWidth: 22 },
        5: { halign: 'right' },
      },
    })
  }

  // Footer en todas las páginas
  const totalPages = doc.getNumberOfPages()
  for (let i = 1; i <= totalPages; i++) {
    doc.setPage(i)
    addFooter(doc, i, totalPages)
  }

  openPDF(doc, `osiiris-reporte-financiero-${data.period}-${Date.now()}.pdf`)
}

// ─────────────────────────────────────────────────────────────────────────────
// 2. REPORTE DE CIERRE Z (Turno de Caja)
// ─────────────────────────────────────────────────────────────────────────────

export interface CashShiftPDFData {
  id: string
  cashierName: string
  cashierEmail: string
  startTime: string
  endTime: string | null
  initialAmount: number
  finalAmount: number | null
  totalSales: number
  difference: number | null
  status: string
  notes: string | null
  exchangeRate?: number
}

export function generateCashClosurePDF(shift: CashShiftPDFData) {
  const doc = new jsPDF({ orientation: 'portrait', unit: 'mm', format: 'a4' })
  const pageW = doc.internal.pageSize.getWidth()

  addBrandHeader(doc, 'Reporte Cierre Z — Turno de Caja', `Turno ID: ${shift.id}`)

  let y = 50

  // Info del cajero
  autoTable(doc, {
    startY: y,
    body: [
      ['Cajero', shift.cashierName],
      ['Email', shift.cashierEmail],
      ['Estado del turno', shift.status === 'CLOSED' ? 'CERRADO' : 'ABIERTO'],
      ['Apertura', shift.startTime],
      ['Cierre', shift.endTime ?? 'En curso'],
    ],
    styles: { font: 'helvetica', fontSize: 8, cellPadding: 3 },
    columnStyles: {
      0: { fontStyle: 'bold', cellWidth: 45, textColor: [80, 80, 80] },
      1: { cellWidth: pageW - 14 - 14 - 45 },
    },
    theme: 'plain',
    tableLineColor: [220, 220, 220],
    tableLineWidth: 0.2,
  })

  y = (doc as jsPDF & { lastAutoTable: { finalY: number } }).lastAutoTable.finalY + 8

  // Resumen financiero
  doc.setFont('helvetica', 'bold')
  doc.setFontSize(8)
  doc.setTextColor(0, 0, 0)
  doc.text('RESUMEN FINANCIERO', 14, y)
  y += 3

  const fmtUSD = (n: number) => `$${n.toFixed(2)}`
  const expectedTotal = shift.initialAmount + shift.totalSales
  const diff = shift.difference

  autoTable(doc, {
    startY: y,
    head: [['Concepto', 'Monto USD']],
    body: [
      ['Monto Inicial en Caja', fmtUSD(shift.initialAmount)],
      ['Total Ventas POS', fmtUSD(shift.totalSales)],
      ['Total Esperado', fmtUSD(expectedTotal)],
      ['Monto Real al Cierre', shift.finalAmount !== null ? fmtUSD(shift.finalAmount) : '—'],
      ['Diferencia de Caja', diff !== null ? `${diff >= 0 ? '+' : ''}${fmtUSD(diff)}` : '—'],
    ],
    styles: { font: 'helvetica', fontSize: 8.5, cellPadding: 3.5 },
    headStyles: { fillColor: [0, 0, 0], textColor: [255, 255, 255], fontSize: 8 },
    alternateRowStyles: { fillColor: [248, 248, 248] },
    columnStyles: { 0: { fontStyle: 'bold' }, 1: { halign: 'right' } },
    didParseCell: (hookData) => {
      if (hookData.row.index === 4 && hookData.section === 'body') {
        hookData.cell.styles.fontStyle = 'bold'
        if (diff !== null && diff < 0) {
          hookData.cell.styles.textColor = [200, 30, 30]
        }
      }
    },
  })

  // Notas
  if (shift.notes) {
    const afterY = (doc as jsPDF & { lastAutoTable: { finalY: number } }).lastAutoTable.finalY + 8
    doc.setFont('helvetica', 'bold')
    doc.setFontSize(8)
    doc.setTextColor(0, 0, 0)
    doc.text('NOTAS DEL CAJERO', 14, afterY)
    doc.setFont('helvetica', 'normal')
    doc.setFontSize(8)
    doc.setTextColor(60, 60, 60)
    doc.text(shift.notes, 14, afterY + 6, { maxWidth: pageW - 28 })
  }

  // Footer
  const totalPages = doc.getNumberOfPages()
  for (let i = 1; i <= totalPages; i++) {
    doc.setPage(i)
    addFooter(doc, i, totalPages)
  }

  openPDF(doc, `osiiris-cierre-z-${shift.id}-${Date.now()}.pdf`)
}

// ─────────────────────────────────────────────────────────────────────────────
// 3. RECIBO / COMPROBANTE POS
// ─────────────────────────────────────────────────────────────────────────────

export interface POSReceiptPDFData {
  saleId: string
  cashierName: string
  items: { productName: string; variantInfo: string; quantity: number; priceUSD: number }[]
  totalUSD: number
  paymentMethod: string
  amountPaidVES?: number
  amountPaidUSD?: number
  exchangeRate?: number
  createdAt: string
}

export function generatePOSReceiptPDF(data: POSReceiptPDFData) {
  const doc = new jsPDF({ orientation: 'portrait', unit: 'mm', format: [80, 200] })
  const pageW = doc.internal.pageSize.getWidth()

  // Header compacto
  doc.setFillColor(0, 0, 0)
  doc.rect(0, 0, pageW, 14, 'F')
  doc.setFont('helvetica', 'bold')
  doc.setFontSize(12)
  doc.setTextColor(255, 255, 255)
  doc.text(BRAND.name, pageW / 2, 9, { align: 'center' })

  doc.setFont('helvetica', 'normal')
  doc.setFontSize(7)
  doc.setTextColor(0, 0, 0)
  doc.text('RECIBO DE VENTA POS', pageW / 2, 20, { align: 'center' })
  doc.text(data.createdAt, pageW / 2, 25, { align: 'center' })
  doc.text(`Cajero: ${data.cashierName}`, pageW / 2, 30, { align: 'center' })

  doc.setDrawColor(0, 0, 0)
  doc.setLineWidth(0.3)
  doc.line(5, 33, pageW - 5, 33)

  // Items
  autoTable(doc, {
    startY: 35,
    head: [['Producto', 'Cant.', 'P/U', 'Total']],
    body: data.items.map(item => [
      `${item.productName}\n${item.variantInfo}`,
      item.quantity.toString(),
      `$${item.priceUSD.toFixed(2)}`,
      `$${(item.quantity * item.priceUSD).toFixed(2)}`,
    ]),
    styles: { font: 'helvetica', fontSize: 6, cellPadding: 1.5 },
    headStyles: { fillColor: [0, 0, 0], textColor: [255, 255, 255], fontSize: 6 },
    columnStyles: {
      0: { cellWidth: 28 },
      1: { halign: 'center', cellWidth: 10 },
      2: { halign: 'right', cellWidth: 15 },
      3: { halign: 'right' },
    },
    margin: { left: 5, right: 5 },
  })

  const afterY = (doc as jsPDF & { lastAutoTable: { finalY: number } }).lastAutoTable.finalY + 4

  // Total
  doc.setFont('helvetica', 'bold')
  doc.setFontSize(9)
  doc.text(`TOTAL: $${data.totalUSD.toFixed(2)}`, pageW - 5, afterY, { align: 'right' })

  doc.setFont('helvetica', 'normal')
  doc.setFontSize(7)
  let yPos = afterY + 6
  doc.text(`Método: ${data.paymentMethod}`, 5, yPos)
  if (data.amountPaidVES) {
    yPos += 4
    doc.text(`Pagado Bs.: ${data.amountPaidVES.toLocaleString('es-VE', { minimumFractionDigits: 2 })}`, 5, yPos)
  }
  if (data.amountPaidUSD) {
    yPos += 4
    doc.text(`Pagado USD: $${data.amountPaidUSD.toFixed(2)}`, 5, yPos)
  }

  yPos += 8
  doc.setDrawColor(0, 0, 0)
  doc.line(5, yPos, pageW - 5, yPos)
  yPos += 5
  doc.setFontSize(6.5)
  doc.setTextColor(100, 100, 100)
  doc.text('¡Gracias por tu compra!', pageW / 2, yPos, { align: 'center' })
  yPos += 4
  doc.text(BRAND.address, pageW / 2, yPos, { align: 'center' })

  openPDF(doc, `osiiris-recibo-${data.saleId}.pdf`)
}

// ─────────────────────────────────────────────────────────────────────────────
// 4. REPORTE GENÉRICO (Tablas variadas: Campañas, Ventas Online puras, etc.)
// ─────────────────────────────────────────────────────────────────────────────

export interface GenericReportPDFData {
  title: string
  subtitle: string
  summary?: { label: string; value: string }[]
  table: {
    head: string[]
    body: string[][]
  }
}

export function generateGenericReportPDF(data: GenericReportPDFData) {
  const doc = new jsPDF({ orientation: 'landscape', unit: 'mm', format: 'a4' })
  const pageW = doc.internal.pageSize.getWidth()

  addBrandHeader(doc, data.title, data.subtitle)

  let y = 48

  if (data.summary && data.summary.length > 0) {
    doc.setFont('helvetica', 'bold')
    doc.setFontSize(8)
    doc.setTextColor(0, 0, 0)
    doc.text('RESUMEN', 14, y)
    y += 4

    const chunks = []
    for (let i = 0; i < data.summary.length; i += 4) {
      chunks.push(data.summary.slice(i, i + 4))
    }

    for (const chunk of chunks) {
      autoTable(doc, {
        startY: y,
        head: [chunk.map(c => c.label)],
        body: [chunk.map(c => c.value)],
        styles: { font: 'helvetica', fontSize: 9, cellPadding: 4, halign: 'center' },
        headStyles: { fillColor: [0, 0, 0], textColor: [255, 255, 255], fontStyle: 'bold', fontSize: 8 },
        bodyStyles: { fontStyle: 'bold' },
      })
      y = (doc as jsPDF & { lastAutoTable: { finalY: number } }).lastAutoTable.finalY + 4
    }
    y += 4
  }

  doc.setFont('helvetica', 'bold')
  doc.setFontSize(8)
  doc.setTextColor(0, 0, 0)
  doc.text('DETALLE', 14, y)

  autoTable(doc, {
    startY: y + 3,
    head: [data.table.head],
    body: data.table.body,
    styles: { font: 'helvetica', fontSize: 7.5, cellPadding: 2.5 },
    headStyles: { fillColor: [0, 0, 0], textColor: [255, 255, 255], fontSize: 7 },
    alternateRowStyles: { fillColor: [248, 248, 248] },
  })

  const totalPages = doc.getNumberOfPages()
  for (let i = 1; i <= totalPages; i++) {
    doc.setPage(i)
    addFooter(doc, i, totalPages)
  }

  openPDF(doc, `osiiris-reporte-${Date.now()}.pdf`)
}
