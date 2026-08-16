import nodemailer, { type Transporter } from 'nodemailer';

let transporter: Transporter | null = null;

function smtpConfigurado(): boolean {
  return Boolean(process.env.SMTP_HOST && process.env.SMTP_USER && process.env.SMTP_PASS);
}

function getTransporter(): Transporter {
  if (!transporter) {
    transporter = nodemailer.createTransport({
      host: process.env.SMTP_HOST,
      port: Number(process.env.SMTP_PORT ?? 587),
      secure: process.env.SMTP_SECURE === 'true',
      auth: { user: process.env.SMTP_USER!, pass: process.env.SMTP_PASS! },
    });
  }
  return transporter;
}

/**
 * Envía un correo. En desarrollo, si no hay SMTP configurado, lo simula por consola/log.
 */
export async function sendMail(opts: { to: string; subject: string; html: string }): Promise<void> {
  if (!smtpConfigurado()) {
    console.log('\n[MAIL SIMULADO - sin SMTP configurado]');
    console.log(`Para: ${opts.to}`);
    console.log(`Asunto: ${opts.subject}`);
    console.log(`Cuerpo:\n${opts.html}\n`);
    return;
  }
  await getTransporter().sendMail({
    from: process.env.SMTP_USER,
    to: opts.to,
    subject: opts.subject,
    html: opts.html,
  });
}
