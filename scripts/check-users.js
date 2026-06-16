const { PrismaClient } = require('@prisma/client')
const prisma = new PrismaClient()

async function main() {
  const users = await prisma.user.findMany({
    include: {
      tenants: {
        select: {
          role: true,
          tenant: {
            select: {
              name: true
            }
          }
        }
      }
    }
  })
  
  const formattedUsers = users.map(u => ({
    email: u.email,
    name: u.name,
    isOnboarded: u.isOnboarded,
    roles: u.tenants.map(t => `${t.role} (${t.tenant.name})`)
  }))
  
  console.log(JSON.stringify(formattedUsers, null, 2))
}

main()
  .catch(console.error)
  .finally(() => prisma.$disconnect())
