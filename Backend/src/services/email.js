const nodemailer = require('nodemailer');

let transporter;

function getTransporter() {
    const user = process.env.GMAIL_USER?.trim();
    const password = process.env.GMAIL_APP_PASSWORD?.replace(/\s/g, '');
    if (!user || !password) {
        throw new Error('GMAIL_USER and GMAIL_APP_PASSWORD must be configured to send email.');
    }

    if (!transporter) {
        transporter = nodemailer.createTransport({
            host: 'smtp.gmail.com',
            port: 587,
            secure: false,
            auth: { user, pass: password }
        });
    }
    return { transporter, user };
}

async function sendAuthEmail({ to, type, name, otp }) {
    const { transporter: mailTransporter, user } = getTransporter();
    const approval = type === 'account_approved';
    const subject = approval
        ? 'Your HOPE Community Account Has Been Approved'
        : 'Your HOPE Community Password Reset Code';
    const displayName = typeof name === 'string' && name.trim() ? name.trim() : 'there';
    const safeName = displayName.replace(/&/g, '&amp;').replace(/"/g, '&quot;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
    const text = approval
        ? `Dear ${displayName},\n\nWe are pleased to inform you that your registration for the HOPE Community has been approved.\n\nYou now have full access to your account and all available features on our platform. You may sign in anytime using the credentials you provided during registration.\n\nIf you have any questions or require assistance getting started, please feel free to reach out to our support team by replying to this email.\n\nWelcome to the community.\n\nBest regards,\n\nThe HOPE Community Team`
        : `Your HOPE Community password reset code is: ${otp}\n\nEnter this 6-digit code in the password reset form. It expires in 10 minutes. If you did not request this code, you can ignore this email.`;
    const html = approval
        ? `<p>Dear ${safeName},</p><p>We are pleased to inform you that your registration for the HOPE Community has been approved.</p><p>You now have full access to your account and all available features on our platform. You may sign in anytime using the credentials you provided during registration.</p><p>If you have any questions or require assistance getting started, please feel free to reach out to our support team by replying to this email.</p><p>Welcome to the community.</p><p>Best regards,</p><p>The HOPE Community Team</p>`
        : `<p>Your HOPE Community password reset code is:</p><p style="font-size:24px;font-weight:bold;letter-spacing:4px">${otp}</p><p>Enter this 6-digit code in the password reset form. It expires in 10 minutes. If you did not request this code, you can ignore this email.</p>`;

    await mailTransporter.sendMail({
        from: `"HOPE Community" <${user}>`,
        to,
        subject,
        text,
        html
    });
}

module.exports = { sendAuthEmail };