import nodemailer from 'nodemailer'

const transporter = nodemailer.createTransport({
  host: process.env.SMTP_HOST,
  port: Number(process.env.SMTP_PORT),
  secure: true, // true for 465, false for other ports
  auth: {
    user: process.env.SMTP_USER,
    pass: process.env.SMTP_PASS,
  },
})

export async function sendOnboardingEmail(to: string, tempPassword: string) {
  const loginUrl = `${process.env.NEXTAUTH_URL}/login`
  
  const info = await transporter.sendMail({
    from: process.env.SMTP_FROM,
    to,
    subject: 'Welcome to LeadPro — Your Account Credentials',
    html: `
      <div style="font-family: sans-serif; max-width: 600px; margin: 0 auto; padding: 20px; border: 1px solid #eee; border-radius: 10px;">
        <h2 style="color: #3b82f6;">Welcome to LeadPro!</h2>
        <p>Hello,</p>
        <p>Your account has been created on the LeadPro Platform. Please use the temporary credentials below to log in and complete your profile setup.</p>
        
        <div style="background: #f4f4f4; padding: 15px; border-radius: 8px; margin: 20px 0;">
          <p style="margin: 0;"><strong>Login URL:</strong> <a href="${loginUrl}">${loginUrl}</a></p>
          <p style="margin: 10px 0 0 0;"><strong>Temp Password:</strong> <code style="background: #e5e7eb; padding: 2px 4px; border-radius: 4px;">${tempPassword}</code></p>
        </div>
        
        <p>Once you log in, you will be guided through a quick onboarding process to set your permanent name and password.</p>
        
        <p style="font-size: 0.9em; color: #666; margin-top: 30px;">
          If you did not expect this email, please ignore it or contact your administrator.
        </p>
        <hr style="border: 0; border-top: 1px solid #eee; margin-top: 20px;" />
        <p style="font-size: 0.8em; color: #999;">LeadPro™ Managed Services</p>
      </div>
    `,
  })

  return info
}
