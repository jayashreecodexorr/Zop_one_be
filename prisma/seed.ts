import { PrismaPg } from '@prisma/adapter-pg';
import { PrismaClient } from '@prisma/client';
import { loadSeedEnv } from '@config/env.config';
import { DEFAULT_ROLES } from './seed-data';

const prisma = new PrismaClient({
  adapter: new PrismaPg({ connectionString: loadSeedEnv().DATABASE_URL }),
});

/** Adds missing roles only, so changes made in the database are kept. */
async function seedRoles(): Promise<void> {
  const roleIds = new Map<string, string>();
  for (const { parentKey, ...role } of DEFAULT_ROLES) {
    const parentId = parentKey === null ? null : roleIds.get(parentKey);
    const { id } =
      (await prisma.role.findFirst({ where: { key: role.key, dealerId: null } })) ??
      (await prisma.role.create({ data: { ...role, parentId, isSystem: true } }));
    roleIds.set(role.key, id);
  }
}

async function main(): Promise<void> {
  await seedRoles();
  console.log('Seed completed');
}

main()
  .catch((error: unknown) => {
    console.error(error);
    process.exitCode = 1;
  })
  .finally(() => prisma.$disconnect());
