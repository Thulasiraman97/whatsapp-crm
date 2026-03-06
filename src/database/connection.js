// ============================================
// WeLe EdTech - MongoDB Connection
// ============================================
import mongoose from 'mongoose';
import config from '../config/index.js';
import logger from '../utils/logger.js';

export async function connectDB() {
    try {
        await mongoose.connect(config.mongoUri);
        logger.info('✅ MongoDB connected successfully');
    } catch (err) {
        logger.error('❌ MongoDB connection failed', { error: err.message });
        process.exit(1);
    }
}

mongoose.connection.on('disconnected', () => {
    logger.warn('MongoDB disconnected. Attempting reconnect...');
});

mongoose.connection.on('error', (err) => {
    logger.error('MongoDB error', { error: err.message });
});

export default mongoose;
