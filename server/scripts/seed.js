import { readEnvironment } from '../src/config/env.js';
import { Place } from '../src/models/Place.js';
import {
  connectDatabase,
  disconnectDatabase,
} from '../src/services/database.js';
import { demoPlaces } from '../../shared/demoPlaces.js';

try {
  const { NODE_ENV, MONGODB_URI } = readEnvironment();

  if (NODE_ENV !== 'development' || !MONGODB_URI) {
    throw new Error(
      'Set NODE_ENV=development and MONGODB_URI to seed AccessAble demo data.',
    );
  }

  const places = demoPlaces.map(
    ({ demoKey, name, category, area, longitude, latitude, accessibility }) =>
      new Place({
        demoKey,
        name: `[Demo] ${name}`,
        category,
        address: `Fictional location near ${area}, Bengaluru`,
        description:
          'Demonstration data. The place and its accessibility details are fictional.',
        location: { type: 'Point', coordinates: [longitude, latitude] },
        accessibility,
        status: 'verified',
        isDemoData: true,
      }),
  );
  await Promise.all(places.map((place) => place.validate()));

  await connectDatabase(MONGODB_URI);
  await Place.init();
  const now = new Date();
  const result = await Place.bulkWrite(
    places.map((place) => ({
      updateOne: {
        filter: { isDemoData: true, demoKey: place.demoKey },
        update: {
          $setOnInsert: { ...place.toObject(), createdAt: now, updatedAt: now },
        },
        upsert: true,
        timestamps: false,
      },
    })),
    { ordered: false },
  );

  console.info(
    `Demo places inserted: ${result.upsertedCount}. Already present: ${result.matchedCount}.`,
  );

  const backfill = await Place.updateMany(
    {
      isDemoData: true,
      demoKey: { $in: places.map((place) => place.demoKey) },
      status: { $exists: false },
    },
    { $set: { status: 'verified' } },
    { runValidators: true },
  );
  if (backfill.modifiedCount > 0) {
    console.info(
      `Existing demo places marked verified: ${backfill.modifiedCount}.`,
    );
  }
} catch (error) {
  console.error('AccessAble demo seed failed.', error.message);
  process.exitCode = 1;
} finally {
  await disconnectDatabase();
}
