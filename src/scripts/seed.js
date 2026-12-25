import dotenv from 'dotenv';
import Developer from '../models/Developer.js';
import Task from '../models/Task.js';
import { connectDB, disconnectDB } from '../config/db.js';
import { developers, tasks } from './seedData.js';

dotenv.config();

const seedDatabase = async () => {
  try {
    await connectDB({ exitOnFailure: true });

    const developerByEmail = new Map();
    for (const developerData of developers) {
      const developer = await Developer.findOneAndUpdate(
        { email: developerData.email },
        { $set: developerData },
        { new: true, upsert: true, runValidators: true, setDefaultsOnInsert: true }
      );
      developerByEmail.set(developer.email, developer._id);
    }

    for (const taskData of tasks) {
      const { assignedToEmail, ...fields } = taskData;
      await Task.findOneAndUpdate(
        { title: fields.title },
        {
          $set: {
            ...fields,
            assignedTo: assignedToEmail ? developerByEmail.get(assignedToEmail) : null,
          },
        },
        { new: true, upsert: true, runValidators: true, setDefaultsOnInsert: true }
      );
    }

    const [developerCount, taskCount] = await Promise.all([
      Developer.countDocuments({ role: 'developer' }),
      Task.countDocuments(),
    ]);
    console.log(`[Seed] Local database now has ${developerCount} developers and ${taskCount} tasks.`);
  } finally {
    await disconnectDB();
  }
};

seedDatabase().catch((error) => {
  console.error(`[Seed] Failed: ${error.message}`);
  process.exitCode = 1;
});
