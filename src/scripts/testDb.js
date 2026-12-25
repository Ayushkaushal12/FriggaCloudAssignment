import dotenv from 'dotenv';
import mongoose from 'mongoose';
import { connectDB, disconnectDB } from '../config/db.js';
import { Developer, Team, Task, Activity } from '../models/index.js';

dotenv.config();

const run = async () => {
  const models = [Developer, Team, Task, Activity];

  try {
    await connectDB({ exitOnFailure: true });

    // Ensure local collections and indexes are ready without dropping existing indexes
    for (const Model of models) {
      await Model.createIndexes();
      const indexes = await Model.collection.indexes();
      console.log(
        `[Check] Collection "${Model.collection.name}" ready (${indexes.length} indexes).`
      );
    }

    const dbCollections = await mongoose.connection.db.listCollections().toArray();
    console.log(
      '[Check] Collections visible in database:',
      dbCollections.map((c) => c.name).sort().join(', ')
    );
    console.log('[Check] Local MongoDB integration verified successfully!');
  } catch (error) {
    console.error(`[Check] Verification failed: ${error.message}`);
    process.exitCode = 1;
  } finally {
    await disconnectDB();
  }
};

run();
