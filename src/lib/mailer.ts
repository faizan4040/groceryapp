import nodemailer from 'nodemailer'

/**
 * Email via SMTP. Configure in .env.local / Vercel:
 *   SMTP_HOST=smtp.gmail.com   SMTP_PORT=465   SMTP_USER=you@gmail.com   SMTP_PASS=<16-char app password>
 *   MAIL_FROM="LazzatBits <you@gmail.com>"     (optional)
 */
export const mailConfigured = () => !!(process.env.SMTP_HOST && process.env.SMTP_USER && process.env.SMTP_PASS)

let transporter: nodemailer.Transporter | null = null
function getTransport() {
  if (!transporter) {
    const port = Number(process.env.SMTP_PORT || 465)
    transporter = nodemailer.createTransport({
      host: process.env.SMTP_HOST,
      port,
      secure: port === 465,
      auth: { user: process.env.SMTP_USER, pass: process.env.SMTP_PASS },
    })
  }
  return transporter
}

export async function sendMail(to: string, subject: string, html: string, text: string) {
  return getTransport().sendMail({
    from: process.env.MAIL_FROM || `LazzatBits <${process.env.SMTP_USER}>`,
    to,
    subject,
    html,
    text,
  })
}

const esc = (s: string) => s.replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]!)

/** Branded password-reset email with the 6-digit code. */
export function resetCodeEmail(name: string, code: string) {
  const first = esc((name || 'there').split(' ')[0])
  const html = `<!doctype html><html><body style="margin:0;background:#FBF3E6;font-family:Arial,Helvetica,sans-serif;color:#1a1a1a">
  <table width="100%" cellpadding="0" cellspacing="0" style="padding:32px 12px"><tr><td align="center">
    <table width="100%" cellpadding="0" cellspacing="0" style="max-width:480px;background:#ffffff;border-radius:18px;overflow:hidden">
      <tr><td style="background:#2E1609;padding:22px 28px;color:#F7DDA0;font-size:22px;font-weight:bold">Lazzat<span style="color:#E4553A">Bits</span></td></tr>
      <tr><td style="padding:28px">
        <p style="margin:0 0 12px;font-size:16px">Hi ${first},</p>
        <p style="margin:0 0 20px;font-size:15px;line-height:1.5;color:#444">Use this code to reset your LazzatBits password. It expires in <b>10 minutes</b>.</p>
        <p style="margin:0 0 20px;text-align:center"><span style="display:inline-block;background:#FFF3EE;border:2px dashed #E4553A;border-radius:12px;padding:14px 24px;font-size:32px;letter-spacing:8px;font-weight:bold;color:#E4553A">${code}</span></p>
        <p style="margin:0;font-size:13px;line-height:1.5;color:#777">If you didn't ask to reset your password, you can ignore this email — your password won't change. Never share this code with anyone.</p>
      </td></tr>
    </table>
  </td></tr></table></body></html>`
  const text = `Hi ${name || 'there'},\n\nYour LazzatBits password reset code is ${code}. It expires in 10 minutes.\n\nIf you didn't ask for this, ignore this email.`
  return { html, text }
}
