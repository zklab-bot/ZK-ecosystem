import { PrismaClient } from '@prisma/client';
import crypto from 'crypto';

const prisma = new PrismaClient();

async function main() {
  console.log('Seeding database...');

  // Create demo user
  const passwordHash = '$2a$10$dummyHashForSeedingPurposesOnly1234567890abc';

  const user = await prisma.user.upsert({
    where: { email: 'demo@zkecosystem.com' },
    update: {},
    create: {
      email: 'demo@zkecosystem.com',
      passwordHash,
      name: 'Demo User',
    },
  });

  console.log(`User created: ${user.email} (${user.id})`);

  // Create demo worker
  const worker = await prisma.worker.create({
    data: {
      userId: user.id,
      name: 'Discovery Worker - SP',
      type: 'DISCOVERY',
      description: 'Google Maps lead discovery for São Paulo',
      config: {
        query: 'restaurante',
        location: 'São Paulo, SP',
        radius: 5000,
        maxResults: 50,
      },
    },
  });

  console.log(`Worker created: ${worker.name} (${worker.id})`);

  // Create demo leads
  const leads = await prisma.lead.createMany({
    data: [
      {
        userId: user.id,
        name: 'Restaurante Exemplo',
        businessName: 'Restaurante Exemplo LTDA',
        email: 'contato@exemplo.com',
        phone: '(11) 99999-0001',
        address: 'Rua Augusta, 100',
        city: 'São Paulo',
        category: 'Restaurante',
        rating: 4.5,
        reviewCount: 120,
        status: 'NEW',
      },
      {
        userId: user.id,
        name: 'Pizzaria Bella',
        businessName: 'Pizzaria Bella ME',
        email: 'contato@bella.com',
        phone: '(11) 99999-0002',
        address: 'Av. Paulista, 200',
        city: 'São Paulo',
        category: 'Pizzaria',
        rating: 4.8,
        reviewCount: 350,
        status: 'DISCOVERED',
      },
      {
        userId: user.id,
        name: 'Café Premium',
        businessName: 'Café Premium SA',
        phone: '(11) 99999-0003',
        address: 'Rua Oscar Freire, 50',
        city: 'São Paulo',
        category: 'Cafeteria',
        rating: 4.2,
        reviewCount: 80,
        status: 'DOSSIER_GENERATED',
      },
    ],
  });

  console.log(`Leads created: ${leads.count}`);
  console.log('Seed completed!');
}

main()
  .catch((e) => {
    console.error('Seed failed:', e);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
