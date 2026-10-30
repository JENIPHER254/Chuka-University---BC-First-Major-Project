import nodemailer from 'nodemailer';

/**
 * Sends the post-signature student notification. SMTP is deliberately optional:
 * when it is not configured, the admission workflow still completes and the API
 * reports a warning rather than pretending an email was sent.
 */
export function createAdmissionMailer({ mail, portalUrl, logger }) {
  const enabled = Boolean(mail?.user && mail?.appPassword && mail?.from);
  const transporter = enabled
    ? nodemailer.createTransport({
        host: mail.host,
        port: mail.port,
        secure: mail.secure,
        auth: { user: mail.user, pass: mail.appPassword },
      })
    : null;

  return {
    enabled,
    async sendSignedAdmission({ application }) {
      const recipient = application?.email?.trim();
      if (!enabled || !recipient) return { sent: false, skipped: true };

      const name = [application.firstName, application.middleName, application.lastName]
        .filter(Boolean)
        .join(' ');
      const loginUrl = portalUrl ?? 'http://localhost:3000/login';
      await transporter.sendMail({
        from: mail.from,
        to: recipient,
        subject: 'Chuka University admission letter',
        text: [
          `Dear ${name || 'student'},`,
          '',
          'Your admission letter has been signed by the Vice-Chancellor.',
          `Application number: ${application.applicationNo}`,
          `Programme: ${application.programmeCode ?? '—'}`,
          `Academic year: ${application.academicYearCode ?? '—'}`,
          '',
          `Sign in here: ${loginUrl}`,
          'Use the password you chose during registration. For security, passwords are never stored or emailed in plain text.',
          '',
          'Please contact the admissions office if you no longer have access to your password.',
        ].join('\n'),
      });
      logger?.info('signed admission notification sent', { applicationNo: application.applicationNo });
      return { sent: true, skipped: false };
    },
  };
}
