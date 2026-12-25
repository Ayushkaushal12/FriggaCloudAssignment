import mongoose from 'mongoose';

let listenersRegistered = false;
const DEFAULT_MONGO_URI = 'mongodb://127.0.0.1:27017/teamsync';

const isLocalMongoUri = (uri) => {
  try {
    const parsedUri = new URL(uri);
    return (
      parsedUri.protocol === 'mongodb:' &&
      (parsedUri.hostname === '127.0.0.1' || parsedUri.hostname === 'localhost') &&
      parsedUri.pathname === '/teamsync'
    );
  } catch {
    return false;
  }
};

const registerConnectionListeners = () => {
  if (listenersRegistered) return;
  listenersRegistered = true;

  mongoose.connection.on('connected', () => {
    console.log(
      `[DB] Connected to MongoDB (${mongoose.connection.host}/${mongoose.connection.name})`
    );
  });

  mongoose.connection.on('error', (error) => {
    console.error(`[DB] Runtime connection error: ${error.message}`);
  });

  mongoose.connection.on('disconnected', () => {
    console.warn('[DB] Disconnected from MongoDB.');
  });
};

const logHelpfulDbError = (error) => {
  const msg = error?.message || '';

  if (msg.includes('ECONNREFUSED') || error?.name === 'MongooseServerSelectionError') {
    console.error(
      '[DB] Hint: Start the local MongoDB Community Server and make sure it listens on 127.0.0.1:27017.'
    );
  }
};

export const connectDB = async ({ exitOnFailure = false } = {}) => {
  const uri = process.env.MONGO_URI?.trim() || DEFAULT_MONGO_URI;

  if (!isLocalMongoUri(uri)) {
    const error = new Error(
      `[DB] Only the local teamsync database is allowed. Use ${DEFAULT_MONGO_URI}.`
    );
    if (exitOnFailure) throw error;
    console.error(error.message);
    return false;
  }

  registerConnectionListeners();

  try {
    await mongoose.connect(uri, {
      serverSelectionTimeoutMS: 10000,
    });
    return true;
  } catch (error) {
    console.error(`[DB] Failed to connect to local MongoDB: ${error.message}`);
    logHelpfulDbError(error);

    if (exitOnFailure) {
      throw error;
    }
    return false;
  }
};

export const disconnectDB = async () => {
  if (mongoose.connection.readyState !== 0) {
    await mongoose.connection.close();
  }
};
