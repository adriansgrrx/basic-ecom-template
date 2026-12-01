import bcrypt from 'bcryptjs';
import mongoose from 'mongoose';
import fallbackCatalog from '../../../tenant/fallback.catalog.json';
import { storeConfig } from '../../../tenant/store.config';
import { env } from '../config/env';
import { AdminUserModel } from '../models/AdminUser';
import { ProductModel } from '../models/Product';
import { StoreContentModel } from '../models/StoreContent';

async function seed(): Promise<void> {
  if (!env.mongodbUri) {
    throw new Error('MONGODB_URI is required in .env to run seed');
  }
  if (!env.adminEmail || !env.adminPassword) {
    throw new Error('ADMIN_EMAIL and ADMIN_PASSWORD are required in .env to run seed');
  }

  await mongoose.connect(env.mongodbUri);

  // 1. Seed Products from tenant/fallback.catalog.json
  for (const raw of fallbackCatalog) {
    const { id: _ignoredId, ...productData } = raw;
    await ProductModel.findOneAndUpdate(
      { slug: productData.slug },
      { $set: productData },
      { upsert: true, new: true }
    );
  }
  console.log(`Seeded ${fallbackCatalog.length} products.`);

  // 2. Seed StoreContent from tenant/store.config.ts
  await StoreContentModel.findOneAndUpdate(
    { key: 'default' },
    {
      $set: {
        key: 'default',
        ...storeConfig.sections,
        collections: storeConfig.collections,
        navigation: storeConfig.navigation,
      },
    },
    { upsert: true, new: true }
  );
  console.log('Seeded StoreContent CMS document.');

  // 3. Seed AdminUser from env
  const passwordHash = await bcrypt.hash(env.adminPassword, 10);
  await AdminUserModel.findOneAndUpdate(
    { email: env.adminEmail.toLowerCase() },
    { $set: { email: env.adminEmail.toLowerCase(), passwordHash, role: 'admin' } },
    { upsert: true, new: true }
  );
  console.log(`Seeded admin account: ${env.adminEmail}`);

  await mongoose.disconnect();
}

seed()
  .then(() => {
    console.log('Seed completed.');
    process.exit(0);
  })
  .catch((err) => {
    console.error('Seed failed:', err);
    process.exit(1);
  });
