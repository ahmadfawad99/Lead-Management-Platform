const { PrismaClient } = require('@prisma/client')
const bcrypt = require('bcryptjs')
const prisma = new PrismaClient()

async function main() {
  const adminPw = await bcrypt.hash('admin123', 10)
  
  await prisma.user.update({
    where: { email: 'ahmadfawad@clustox.com' },
    data: { 
      passwordHash: adminPw,
      isOnboarded: true
    }
  })
  
  console.log('✅ Ahmad Fawad password reset to admin123 and onboarded status set to true.')
}

main()
  .catch(console.error)
  .finally(() => prisma.$disconnect())
