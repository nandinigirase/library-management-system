const nodemailer = require('nodemailer');

const escapeHtml = (value) => value.replace(/[&<>"']/g, (character) => ({
    '&': '&amp;',
    '<': '&lt;',
    '>': '&gt;',
    '"': '&quot;',
    "'": '&#39;'
}[character]));

const sendPasswordResetEmail = async (email, fullName, resetUrl) => {
    const { SMTP_HOST, SMTP_PORT, SMTP_SECURE, SMTP_ENCRYPTION } = process.env;
    const smtpUser = process.env.SMTP_USER || process.env.SMTP_USERNAME;
    const smtpPassword = process.env.SMTP_PASS || process.env.SMTP_PASSWORD;

    if (!SMTP_HOST || !SMTP_PORT || !smtpUser || !smtpPassword) {
        throw new Error('SMTP configuration is incomplete.');
    }

    const secure = SMTP_SECURE !== undefined
        ? ['true', 'ssl'].includes(SMTP_SECURE.toLowerCase())
        : SMTP_ENCRYPTION
            ? SMTP_ENCRYPTION.toLowerCase() === 'ssl'
            : Number(SMTP_PORT) === 465;

    const fromAddress = process.env.SMTP_FROM || process.env.MAIL_FROM_ADDRESS || smtpUser;
    const from = process.env.MAIL_FROM_NAME
        ? { name: process.env.MAIL_FROM_NAME, address: fromAddress }
        : fromAddress;

    const transporter = nodemailer.createTransport({
        host: SMTP_HOST,
        port: Number(SMTP_PORT),
        secure,
        auth: {
            user: smtpUser,
            pass: smtpPassword
        }
    });

    await transporter.sendMail({
        from,
        to: email,
        subject: 'Reset your IMRD Library password',
        text: `Hello ${fullName},\n\nUse the link below to reset your password. This link expires in 15 minutes and can only be used once:\n\n${resetUrl}\n\nIf you did not request a password reset, you can ignore this email.`,
        html: `<p>Hello ${escapeHtml(fullName)},</p><p>Use the link below to reset your password. This link expires in 15 minutes and can only be used once:</p><p><a href="${escapeHtml(resetUrl)}">Reset your password</a></p><p>If you did not request a password reset, you can ignore this email.</p>`
    });
};

module.exports = { sendPasswordResetEmail };
