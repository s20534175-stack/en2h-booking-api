import { config as loadEnv } from 'dotenv';
import { dataSourceOptions } from '../../config/typeorm.config';
import { DataSource } from 'typeorm';
import * as bcrypt from 'bcrypt';
import { User } from '../../modules/auth/entities/user.entity';
import { Service } from '../../modules/services/entities/service.entity';

loadEnv();

async function runSeed() {
  const dataSource = new DataSource(dataSourceOptions);
  await dataSource.initialize();

  const userRepo = dataSource.getRepository(User);
  const serviceRepo = dataSource.getRepository(Service);

  const existingAdmin = await userRepo.findOne({
    where: { email: 'admin@entwoh.com' },
  });

  if (!existingAdmin) {
    const passwordHash = await bcrypt.hash('Admin@123', 10);
    await userRepo.save(
      userRepo.create({
        name: 'Demo Admin',
        email: 'admin@entwoh.com',
        passwordHash,
      }),
    );
    console.log('✔ Seeded demo admin -> admin@entwoh.com / Admin@123');
  } else {
    console.log('↷ Demo admin already exists, skipping.');
  }

  const serviceCount = await serviceRepo.count();
  if (serviceCount === 0) {
    await serviceRepo.save([
      serviceRepo.create({
        title: 'Deep Tissue Massage',
        description:
          'A 60-minute therapeutic massage targeting deep muscle tension.',
        duration: 60,
        price: 49.99,
        isActive: true,
      }),
      serviceRepo.create({
        title: 'Classic Haircut',
        description: 'A 30-minute precision haircut and style.',
        duration: 30,
        price: 19.99,
        isActive: true,
      }),
      serviceRepo.create({
        title: 'Consultation Call',
        description: 'A 15-minute discovery call with our specialist.',
        duration: 15,
        price: 0,
        isActive: true,
      }),
    ]);
    console.log('✔ Seeded 3 demo services');
  } else {
    console.log('↷ Services already exist, skipping.');
  }

  await dataSource.destroy();
  console.log('Seeding complete.');
}

runSeed().catch((err) => {
  console.error('Seeding failed:', err);
  process.exit(1);
});
