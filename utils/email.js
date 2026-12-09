async function sendPasswordResetEmail({ to, name, resetUrl }) {
  if (!process.env.RESEND_API_KEY || !process.env.EMAIL_FROM) return false
  const response = await fetch('https://api.resend.com/emails', {
    method: 'POST',
    headers: {
      Authorization: `Bearer ${process.env.RESEND_API_KEY}`,
      'Content-Type': 'application/json',
    },
    body: JSON.stringify({
      from: process.env.EMAIL_FROM,
      to,
      subject: 'Reset your PortTrack password',
      text: `Hello ${name},\n\nUse this link within 1 hour to reset your PortTrack password:\n${resetUrl}\n\nIf you did not request this, ignore this email.`,
    }),
  })
  if (!response.ok) throw new Error('Password reset email could not be sent')
  return true
}

module.exports = { sendPasswordResetEmail }
