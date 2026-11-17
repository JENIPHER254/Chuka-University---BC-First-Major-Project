import nodemailer from 'nodemailer';

export function createPasswordResetMailer({
  mail,
  portalUrl,
  logger,
  transportFactory = (options) => nodemailer.createTransport(options),
}) {
  const enabled = Boolean(mail?.user && mail?.appPassword && mail?.from && portalUrl);
  const transporter = enabled
    ? transportFactory({
        host: mail.host,
        port: mail.port,
        secure: mail.secure,
        auth: { user: mail.user, pass: mail.appPassword },
      })
    : null;

  return {
    enabled,
    async sendResetLink({ user, token }) {
      if (!enabled) return;

      await sendMessage({
        user,
        token,
        subject: 'Reset your Chuka University portal password',
        instructions: [
          'We received a request to reset your Chuka University portal password.',
          'Use the secure link below within 20 minutes. It can only be used once.',
        ],
        closing: 'If you did not request this change, you can ignore this message. Your password will remain unchanged.',
      });
    },
    async sendSetupLink({ user, token }) {
      if (!enabled) return;

      await sendMessage({
        user,
        token,
        subject: 'Set up your Chuka University Student Portal account',
        instructions: [
          'Your Student Portal account has been created with your application.',
          'Use the secure link below within 20 minutes to choose your password.',
          'You can sign in as soon as you have chosen a password, even while your application is still being reviewed.',
        ],
        closing: 'If you did not submit this application, contact the university admissions office.',
      });
    },
  };

  async function sendMessage({ user, token, subject, instructions, closing }) {
    const resetUrl = new URL('/reset-password', `${portalUrl.replace(/\/+$/, '')}/`);
    resetUrl.hash = new URLSearchParams({ token }).toString();
    await transporter.sendMail({
      from: mail.from,
      to: user.email,
      subject,
      text: [
        `Dear ${user.name || 'portal user'},`,
        '',
        ...instructions,
        '',
        resetUrl.toString(),
        '',
        closing,
      ].join('\n'),
    });
    logger?.info('password account email sent', { userId: user.id });
  }
}
