import nodemailer from 'nodemailer'
import { execute } from './db'

// Transporter se crea de forma lazy para evitar crash en startup si faltan vars SMTP
let _transporter: ReturnType<typeof nodemailer.createTransport> | null = null

function getTransporter() {
  if (_transporter) return _transporter
  if (!process.env.SMTP_USER || !process.env.SMTP_PASSWORD) {
    console.warn('[OSIIRIS] ⚠️  SMTP no configurado (SMTP_USER / SMTP_PASSWORD ausentes). Correos deshabilitados.')
    return null
  }
  _transporter = nodemailer.createTransport({
    host: process.env.SMTP_HOST || 'smtp.gmail.com',
    port: parseInt(process.env.SMTP_PORT || '587'),
    secure: process.env.SMTP_PORT === '465',
    auth: {
      user: process.env.SMTP_USER,
      pass: process.env.SMTP_PASSWORD,
    },
  })
  return _transporter
}

interface EmailOptions {
  to: string
  subject: string
  html: string
  text?: string
  attachments?: Array<{
    filename: string
    content: Buffer
    contentType: string
  }>
}

// Enviar email y registrar en log.
// IMPORTANTE: Esta función NUNCA lanza excepciones — siempre retorna boolean.
// Un fallo SMTP NO debe detener la ejecución principal (orden creada, status transitado, etc.)
export async function sendEmail(options: EmailOptions): Promise<boolean> {
  // Verificar configuración — falla silenciosamente
  if (!process.env.SMTP_USER || !process.env.SMTP_PASSWORD) {
    console.warn('[Email] ⚠️  SMTP_USER o SMTP_PASSWORD no configurados. Correo omitido.')
    return false
  }

  const transport = getTransporter()
  if (!transport) return false

  const fromAddress = process.env.EMAIL_FROM || `"OSIIRIS" <${process.env.SMTP_USER}>`

  try {
    // Enviar email
    await transport.sendMail({
      from: fromAddress,
      to: options.to,
      subject: options.subject,
      html: options.html,
      text: options.text,
      attachments: options.attachments,
    })

    // Registrar éxito — el error del log NO debe bloquear el retorno
    try {
      await execute(
        `INSERT INTO "EmailLog" (id, "to", subject, status, "sentAt", "createdAt")
         VALUES (gen_random_uuid()::text, $1, $2, 'SENT', $3, $3)`,
        [options.to, options.subject, new Date()]
      )
    } catch (logErr) {
      console.warn('[Email] ⚠️  No se pudo registrar el log de envío:', logErr)
    }

    return true
  } catch (smtpError) {
    // El error 535-5.7.8 BadCredentials llegará aquí — se loguea y retorna false sin propagar
    console.error('[Email] ❌ Error SMTP al enviar correo:', smtpError instanceof Error ? smtpError.message : smtpError)

    // Registrar fallo — con guard adicional para no enmascarar el error SMTP original
    try {
      await execute(
        `INSERT INTO "EmailLog" (id, "to", subject, status, error, "createdAt")
         VALUES (gen_random_uuid()::text, $1, $2, 'FAILED', $3, $4)`,
        [options.to, options.subject, smtpError instanceof Error ? smtpError.message : 'Unknown SMTP error', new Date()]
      )
    } catch (logErr) {
      console.warn('[Email] ⚠️  No se pudo registrar el log de error:', logErr)
    }

    return false
  }
}

// ==========================================
// EDITORIAL GLASS - EMAIL TEMPLATE FACTORY
// ==========================================
function generateEmailTemplate(title: string, content: string): string {
  return `
    <!DOCTYPE html>
    <html lang="es">
      <head>
        <meta charset="utf-8">
        <meta name="viewport" content="width=device-width, initial-scale=1.0">
        <style>
          body { 
            margin: 0; 
            padding: 0; 
            background-color: #f9f9f9; 
            font-family: 'Inter', Helvetica, Arial, sans-serif; 
            color: #000000; 
            -webkit-text-size-adjust: 100%; 
            -ms-text-size-adjust: 100%; 
          }
          table { border-collapse: collapse; mso-table-lspace: 0pt; mso-table-rspace: 0pt; }
          a { color: #000000; text-decoration: underline; }
          p { margin: 0 0 15px 0; line-height: 1.6; font-size: 14px; }
          
          .wrapper { width: 100%; table-layout: fixed; background-color: #f9f9f9; padding: 40px 20px; box-sizing: border-box; }
          .container { max-width: 600px; margin: 0 auto; background-color: #ffffff; border: 1px solid #000000; }
          
          .header { text-align: center; padding: 40px 20px 30px; border-bottom: 1px solid #000000; }
          .logo { font-family: 'Times New Roman', Times, serif; font-size: 28px; font-weight: 400; letter-spacing: 6px; text-transform: uppercase; color: #000000; margin: 0; }
          
          .content { padding: 40px 30px; text-align: center; }
          .title { font-family: 'Times New Roman', Times, serif; font-size: 22px; font-weight: 400; margin: 0 0 20px 0; letter-spacing: 0.5px; }
          
          .footer { padding: 30px; text-align: center; border-top: 1px solid #000000; background-color: #ffffff; }
          .footer p { font-size: 10px; color: #555555; text-transform: uppercase; letter-spacing: 1px; margin: 5px 0; }
          
          .btn { display: inline-block; background-color: #000000; color: #ffffff !important; text-decoration: none; padding: 14px 32px; font-size: 11px; text-transform: uppercase; letter-spacing: 2px; font-weight: 600; border: 1px solid #000000; margin-top: 25px; margin-bottom: 15px; }
          .order-box { border: 1px solid #000000; padding: 25px; margin: 30px 0; text-align: left; }
          .order-item { border-bottom: 1px solid #eeeeee; padding: 12px 0; font-size: 13px; display: flex; justify-content: space-between; }
          .order-item:last-child { border-bottom: none; }
          .order-total { margin-top: 20px; padding-top: 15px; border-top: 1px solid #000000; font-weight: 600; font-size: 15px; text-align: right; }
          .info-box { background-color: #f9f9f9; padding: 15px; border-left: 4px solid #000000; margin: 20px 0; text-align: left; font-size: 13px; }
          
          @media only screen and (max-width: 600px) {
            .wrapper { padding: 20px 10px; }
            .content { padding: 30px 20px; }
            .logo { font-size: 22px; letter-spacing: 4px; }
          }
        </style>
      </head>
      <body>
        <div class="wrapper">
          <table class="container" width="100%" cellpadding="0" cellspacing="0" role="presentation">
            <tr>
              <td class="header">
                <h1 class="logo">OSIIRIS</h1>
              </td>
            </tr>
            <tr>
              <td class="content">
                <h2 class="title">${title}</h2>
                ${content}
              </td>
            </tr>
            <tr>
              <td class="footer">
                <p>Moda de Alto Nivel</p>
                <p>&copy; ${new Date().getFullYear()} OSIIRIS. Todos los derechos reservados.</p>
                <p style="color: #999999; margin-top: 15px;">Este es un mensaje automático, por favor no respondas.</p>
              </td>
            </tr>
          </table>
        </div>
      </body>
    </html>
  `
}

// ==========================================
// EMAIL TEMPLATES
// ==========================================
export const emailTemplates = {
  // Confirmación de pedido
  orderConfirmation: (data: {
    customerName: string
    orderNumber: string
    totalUSD: string
    totalVES: string
    items: Array<{ name: string; quantity: number; price: string }>
  }) => {
    const itemsHtml = data.items.map(item => `
      <div class="order-item">
        <span>${item.name} x${item.quantity}</span>
        <span>${item.price}</span>
      </div>
    `).join('')

    const content = `
      <p>Hola ${data.customerName}, tu pedido ha sido registrado exitosamente en nuestro sistema.</p>
      <p>Actualmente nos encontramos procesando tu solicitud y verificando cualquier pago pendiente.</p>
      
      <div class="order-box">
        <p style="text-transform: uppercase; font-size: 11px; letter-spacing: 1px; color: #555;">Resumen de Pedido</p>
        <p style="font-family: 'Times New Roman', Times, serif; font-size: 18px; margin-bottom: 20px;">#${data.orderNumber}</p>
        
        ${itemsHtml}
        
        <div class="order-total">
          <p style="margin: 0;">Total USD: ${data.totalUSD}</p>
          <p style="margin: 5px 0 0 0; font-size: 12px; font-weight: 400; color: #555;">Equivalente: ${data.totalVES}</p>
        </div>
      </div>
      
      <p>Te notificaremos en cuanto haya actualizaciones en el estado de tu orden.</p>
      
      <a href="${process.env.NEXTAUTH_URL}/pedidos" class="btn">Ver mi Pedido</a>
    `

    return {
      subject: `Confirmación de Pedido #${data.orderNumber} - OSIIRIS`,
      html: generateEmailTemplate('CONFIRMACIÓN DE PEDIDO', content),
    }
  },

  // Pago verificado
  paymentVerified: (data: { customerName: string; orderNumber: string; customMessage?: string }) => {
    const content = `
      <p>Hola ${data.customerName},</p>
      <p>Tu pago para el pedido <strong>#${data.orderNumber}</strong> ha sido <b>APROBADO</b> y verificado correctamente.</p>
      
      ${data.customMessage ? `<div class="info-box">${data.customMessage}</div>` : ''}
      
      <p>Estamos preparando tu pedido para el envío oficial. Te mantendremos informado sobre el progreso.</p>
      
      <a href="${process.env.NEXTAUTH_URL}/pedidos" class="btn">Rastrear Pedido</a>
    `

    return {
      subject: `Pago Verificado #${data.orderNumber} - OSIIRIS`,
      html: generateEmailTemplate('PAGO APROBADO', content),
    }
  },

  // Pedido Cancelado
  orderCancelled: (data: { customerName: string; orderNumber: string; customMessage?: string }) => {
    const content = `
      <p>Hola ${data.customerName},</p>
      <p>Te informamos que el pedido <strong>#${data.orderNumber}</strong> ha sido <b>CANCELADO</b>.</p>
      
      ${data.customMessage ? `<div class="info-box">${data.customMessage}</div>` : ''}
      
      <p>Si consideras que esto es un error o deseas asistencia adicional, no dudes en ponerte en contacto con nuestro equipo de soporte.</p>
      
      <a href="${process.env.NEXTAUTH_URL}/" class="btn">Volver a la Tienda</a>
    `
    return {
      subject: `Pedido Cancelado #${data.orderNumber} - OSIIRIS`,
      html: generateEmailTemplate('PEDIDO CANCELADO', content),
    }
  },

  // Pedido enviado
  orderShipped: (data: { customerName: string; orderNumber: string; trackingInfo?: string; customMessage?: string }) => {
    const content = `
      <p>Hola ${data.customerName},</p>
      <p>Excelentes noticias: tu pedido <strong>#${data.orderNumber}</strong> ha sido despachado y está en camino.</p>
      
      ${data.trackingInfo ? `<div class="info-box"><strong>Información de Seguimiento:</strong><br/>${data.trackingInfo}</div>` : ''}
      ${data.customMessage ? `<div class="info-box">${data.customMessage}</div>` : ''}
      
      <p>Pronto recibirás tu paquete.</p>
      
      <a href="${process.env.NEXTAUTH_URL}/pedidos" class="btn">Ver Seguimiento</a>
    `

    return {
      subject: `Pedido Enviado #${data.orderNumber} - OSIIRIS`,
      html: generateEmailTemplate('TU PEDIDO ESTÁ EN CAMINO', content),
    }
  },

  // Pedido entregado
  orderDelivered: (data: { customerName: string; orderNumber: string; customMessage?: string }) => {
    const content = `
      <p>Hola ${data.customerName},</p>
      <p>Tu pedido <strong>#${data.orderNumber}</strong> ha sido entregado exitosamente.</p>
      
      ${data.customMessage ? `<div class="info-box">${data.customMessage}</div>` : ''}
      
      <p>Esperamos que disfrutes de tu compra con OSIIRIS.</p>
      
      <a href="${process.env.NEXTAUTH_URL}/pedidos" class="btn">Ver en Mis Pedidos</a>
    `

    return {
      subject: `Pedido Entregado #${data.orderNumber} - OSIIRIS`,
      html: generateEmailTemplate('ENTREGA EXITOSA', content),
    }
  },
  
  // Recuperación de Contraseña
  passwordReset: (data: { userName: string; resetUrl: string }) => {
    const content = `
      <p>Hola ${data.userName},</p>
      <p>Hemos recibido una solicitud para cambiar la contraseña vinculada a tu cuenta de OSIIRIS. Si fuiste tú, por favor procede usando el siguiente enlace de confirmación:</p>
      
      <a href="${data.resetUrl}" class="btn">RESTABLECER MI CUENTA</a>
      
      <p style="margin-top: 30px; font-size: 14px; color: #666;">
        Si no has solicitado este cambio, por favor ignora este correo. Por motivos de seguridad, <strong>este enlace expirará en exactamente 1 hora</strong>.
      </p>
    `

    return {
      subject: 'Restablecer Contraseña - OSIIRIS',
      html: generateEmailTemplate('SOLICITUD DE ACCESO', content),
    }
  },

  // Solicitud de reseña post-entrega
  reviewRequest: (data: { customerName: string; orderNumber: string }) => {
    const content = `
      <p>Hola ${data.customerName},</p>
      <p>Tu pedido <strong>#${data.orderNumber}</strong> ha sido entregado. Esperamos que todo haya llegado en perfectas condiciones.</p>
      <p>Tu opinión es muy importante para nosotros. ¿Podrías tomarte un momento para compartir tu experiencia?</p>

      <a href="${process.env.NEXTAUTH_URL}/resenas" class="btn">Dejar mi Reseña</a>

      <p style="margin-top: 30px; font-size: 13px; color: #888;">Si tienes algún problema con tu pedido, puedes contactarnos respondiendo este correo o desde tu perfil.</p>
    `
    return {
      subject: `¿Cómo fue tu experiencia con el pedido #${data.orderNumber}? - OSIIRIS`,
      html: generateEmailTemplate('CUÉNTANOS TU EXPERIENCIA', content),
    }
  },

  // Instrucciones de pago para métodos manuales (Zelle, Transferencia, Efectivo)
  paymentInstructions: (data: {
    customerName: string
    orderNumber: string
    totalUSD: string
    totalVES: string
    method: string
    bankData: Array<{ label: string; value: string }>
  }) => {
    const methodLabels: Record<string, string> = {
      ZELLE: 'Zelle',
      TRANSFERENCIA: 'Transferencia Bancaria',
      EFECTIVO: 'Efectivo al Recibir',
    }
    const methodName = methodLabels[data.method] || data.method

    const bankRows = data.bankData.map(row => `
      <tr>
        <td style="padding: 10px 12px; font-size: 11px; text-transform: uppercase; letter-spacing: 1px; color: #888; font-weight: 600; white-space: nowrap; border-bottom: 1px solid #eee;">${row.label}</td>
        <td style="padding: 10px 12px; font-size: 13px; font-weight: 700; color: #000; border-bottom: 1px solid #eee;">${row.value}</td>
      </tr>
    `).join('')

    const content = `
      <p>Hola ${data.customerName},</p>
      <p>Tu pedido <strong>#${data.orderNumber}</strong> ha sido registrado correctamente. A continuación encontrarás los datos para realizar el pago:</p>

      <div class="order-box" style="padding: 0; overflow: hidden;">
        <div style="background: #000; padding: 12px 16px;">
          <span style="color: #fff; font-size: 10px; text-transform: uppercase; letter-spacing: 2px; font-weight: 700;">${methodName}</span>
        </div>
        <table width="100%" cellpadding="0" cellspacing="0" style="border-collapse: collapse;">
          ${bankRows}
        </table>
      </div>

      <div class="order-box" style="text-align: center;">
        <p style="margin: 0 0 6px 0; font-size: 11px; text-transform: uppercase; letter-spacing: 1px; color: #555;">Total a pagar</p>
        <p style="margin: 0; font-size: 22px; font-weight: 700; color: #000;">$${data.totalUSD}</p>
        <p style="margin: 4px 0 0 0; font-size: 12px; color: #888;">${data.totalVES} Bs.</p>
      </div>

      ${data.method === 'EFECTIVO' ? `
        <div class="info-box">
          <strong>Pago al recibir:</strong> Nuestro equipo de entregas se comunicará contigo para coordinar el pago en el momento de la entrega.
        </div>
      ` : `
        <div class="info-box">
          Una vez realizado el pago, nuestro equipo verificará la transacción y recibirás una confirmación con tu factura digital.
        </div>
      `}

      <a href="${process.env.NEXTAUTH_URL}/pedidos" class="btn">Ver Mi Pedido</a>
    `

    return {
      subject: `Instrucciones de Pago — Pedido #${data.orderNumber} | OSIIRIS`,
      html: generateEmailTemplate(`INSTRUCCIONES DE PAGO — ${methodName.toUpperCase()}`, content),
    }
  },

  // Bienvenida a Google Auth
  welcomeEmail: (data: { userName: string }) => {
    const content = `
      <p>Hola ${data.userName},</p>
      <p>Nos enorgullece darte la bienvenida oficial a <strong>OSIIRIS</strong>.</p>
      <p>Has vinculado tu cuenta exitosamente. Explora nuestras colecciones exclusivas, gestiona tu Wishlist y experimenta moda de alto nivel directamente desde el panel principal.</p>
      
      <div class="info-box" style="text-align: center;">
        <span style="font-size: 12px; letter-spacing: 2px; text-transform: uppercase;">Beneficio Exclusivo</span>
        <p style="font-family: 'Times New Roman', Times, serif; font-size: 18px; margin: 10px 0 0 0;">Cortesía de Bienvenida</p>
      </div>
      
      <p>Conecta con la elegancia.</p>
      
      <a href="${process.env.NEXTAUTH_URL}/" class="btn">DESCUBRIR LA TIENDA</a>
    `

    return {
      subject: 'Bienvenido a la Comunidad OSIIRIS',
      html: generateEmailTemplate('BIENVENIDA', content),
    }
  }
}

// Helper: enviar email de pago aprobado con factura PDF adjunta
export async function sendApprovedInvoiceEmail(
  email: string,
  data: { customerName: string; orderNumber: string; customMessage?: string },
  invoiceBuffer: Buffer
): Promise<boolean> {
  const template = emailTemplates.paymentVerified(data)
  return sendEmail({
    to: email,
    ...template,
    attachments: [
      {
        filename: `factura-osiiris-${data.orderNumber}.pdf`,
        content: invoiceBuffer,
        contentType: 'application/pdf',
      },
    ],
  })
}

// Helper: enviar instrucciones de pago para métodos manuales
export async function sendPaymentInstructionsEmail(
  email: string,
  data: {
    customerName: string
    orderNumber: string
    totalUSD: string
    totalVES: string
    method: string
    bankData: Array<{ label: string; value: string }>
  }
): Promise<boolean> {
  const template = emailTemplates.paymentInstructions(data)
  return sendEmail({ to: email, ...template })
}

// Función helper para solicitar reseña tras entrega del pedido
export async function sendReviewRequestEmail(
  email: string,
  data: { customerName: string; orderNumber: string }
): Promise<boolean> {
  const template = emailTemplates.reviewRequest(data)
  return sendEmail({ to: email, ...template })
}

// Función helper para enviar notificación de cambio de estado
export async function sendOrderStatusEmail(
  email: string,
  status: string,
  data: {
    customerName: string
    orderNumber: string
    trackingInfo?: string
    customMessage?: string
  }
) {
  let template

  switch (status) {
    case 'APPROVED':
    case 'PAID':
      template = emailTemplates.paymentVerified(data)
      break
    case 'SHIPPED':
      template = emailTemplates.orderShipped(data)
      break
    case 'CANCELLED':
      template = emailTemplates.orderCancelled(data)
      break
    case 'DELIVERED':
      template = emailTemplates.orderDelivered(data)
      break
    default:
      return false
  }

  return sendEmail({
    to: email,
    ...template,
  })
}
