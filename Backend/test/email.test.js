const { test } = require('node:test');
const assert = require('node:assert/strict');

const sentMessages = [];
process.env.GMAIL_USER = 'sender@example.test';
process.env.GMAIL_APP_PASSWORD = 'test-app-password';

const nodemailerPath = require.resolve('nodemailer');
require.cache[nodemailerPath] = {
    id: nodemailerPath,
    filename: nodemailerPath,
    loaded: true,
    exports: {
        createTransport: () => ({
            sendMail: async (message) => { sentMessages.push(message); }
        })
    }
};

const { sendAuthEmail } = require('../src/services/email');

test('password reset email contains OTP and no external reset link', async () => {
    await sendAuthEmail({
        to: 'recipient@example.test',
        type: 'password_reset_otp',
        otp: '004281'
    });

    const message = sentMessages.at(-1);
    assert.equal(message.to, 'recipient@example.test');
    assert.match(message.subject, /password reset code/i);
    assert.match(message.text, /004281/);
    assert.match(message.html, /004281/);
    assert.doesNotMatch(message.html, /href=/i);
});

test('approval notification remains personalized and has no sign-in link', async () => {
    await sendAuthEmail({
        to: 'approved@example.test',
        type: 'account_approved',
        name: 'Taylor User'
    });

    const message = sentMessages.at(-1);
    assert.equal(message.to, 'approved@example.test');
    assert.equal(message.subject, 'Your HOPE Community Account Has Been Approved');
    assert.match(message.text, /Dear Taylor User/);
    assert.doesNotMatch(message.html, /href=/i);
});
