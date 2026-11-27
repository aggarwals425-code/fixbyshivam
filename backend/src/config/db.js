import mongoose from 'mongoose';

/**
 * Connects to MongoDB using separate databases for development and production.
 */
export const connectDB = async () => {
  const isProd = process.env.NODE_ENV === 'production';
  const uri = isProd
    ? process.env.SMART_BILLING_MONGO_URI_PROD ||
      process.env.MONGO_URI ||
      process.env.MONGODB_URI ||
      'mongodb://127.0.0.1:27017/shivam_billing_prod'
    : process.env.SMART_BILLING_MONGO_URI_DEV || 'mongodb://127.0.0.1:27017/shivam_billing_dev';

  mongoose.set('strictQuery', true);
  const conn = await mongoose.connect(uri);
  console.log(
    `MongoDB connected (${isProd ? 'PRODUCTION' : 'DEVELOPMENT'}): ${conn.connection.host}/${conn.connection.name}`
  );
  return conn;
};
