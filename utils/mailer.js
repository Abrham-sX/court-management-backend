const nodemailer = require('nodemailer');

const transporter = nodemailer.createTransport({
  service: 'gmail',
  auth: {
    user: process.env.EMAIL_USER,
    pass: process.env.EMAIL_PASS,  // Use an App Password if 2FA is enabled
  },
});

exports.sendVerificationEmail = async (to, link) => {
  const mailOptions = {
    from: `"Central Gondar Court" <${process.env.EMAIL_USER}>`,
    to,
    subject: 'Verify your email address',
    html: `
      <div style="font-family: Arial, sans-serif; max-width: 600px; margin: auto;">
        <h2 style="color: #5D4037;">Central Gondar Court</h2>
        <p>Thank you for registering. Please click the button below to verify your email address.</p>
        <a href="${link}" style="display: inline-block; padding: 10px 20px; background-color: #5D4037; color: white; text-decoration: none; border-radius: 5px;">Verify Email</a>
        <p>If you didn't request this, ignore this email.</p>
      </div>
    `,
  };

  await transporter.sendMail(mailOptions);
};
exports.sendPasswordResetEmail = async (to, link) => {
  const mailOptions = {
    from: `"Central Gondar Court" <${process.env.EMAIL_USER}>`,
    to,
    subject: 'Reset your password',
    html: `<p>Click <a href="${link}">here</a> to reset your password. This link expires in 1 hour.</p>`,
  };
  await transporter.sendMail(mailOptions);
};