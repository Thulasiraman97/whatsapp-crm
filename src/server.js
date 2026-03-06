// ============================================
// WeLe EdTech - Main Server
// WhatsApp Automation + CRM + Scheduler System
// ============================================
import express from 'express';
import helmet from 'helmet';
import cors from 'cors';
import fs from 'fs';
import { fileURLToPath } from 'url';
import { dirname, join } from 'path';
import config from './config/index.js';
import logger from './utils/logger.js';
import { connectDB } from './database/connection.js';
import ragService from './services/rag.service.js';
import schedulerEngine from './services/scheduler.engine.js';
import webhookRoutes from './routes/webhook.routes.js';
import apiRoutes from './routes/api.routes.js';

const __filename = fileURLToPath(import.meta.url);
const __dirname = dirname(__filename);

const app = express();

// ─── Middleware ──────────────────────────────────────
app.use(helmet({
    contentSecurityPolicy: false,
    crossOriginEmbedderPolicy: false
}));
app.use(cors());
app.use(express.json({ limit: '10mb' }));
app.use(express.urlencoded({ extended: true }));

// Request logging
app.use((req, res, next) => {
    if (req.path !== '/api/health') {
        logger.debug(`${req.method} ${req.path}`, {
            ip: req.ip,
            query: req.query,
        });
    }
    next();
});

// ─── Setup Uploads Directory ─────────────────────────
const uploadsDir = join(__dirname, '../public/uploads');
if (!fs.existsSync(uploadsDir)) {
    fs.mkdirSync(uploadsDir, { recursive: true });
}
app.use('/api/uploads', express.static(uploadsDir));

// ─── Routes ─────────────────────────────────────────

app.use('/', webhookRoutes);       // /webhook
app.use('/api', apiRoutes);        // /api/*

// Info endpoint
app.get('/api/info', (req, res) => {
    res.json({
        service: 'WeLe WhatsApp Automation System',
        version: '1.0.0',
        status: 'running',
        endpoints: {
            webhook: '/webhook',
            health: '/api/health',
            dashboard: '/api/dashboard',
            leads: '/api/leads',
            campaigns: '/api/campaigns',
            analytics: '/api/analytics/summary',
        },
    });
});

// Serve React frontend (Production Mode)
const clientBuildPath = join(__dirname, '../client/dist');
if (fs.existsSync(clientBuildPath)) {
    app.use(express.static(clientBuildPath));
    app.use((req, res) => {
        res.sendFile(join(clientBuildPath, 'index.html'));
    });
} else {
    // 404 handler fallback if no frontend built
    app.use((req, res) => {
        res.status(404).json({ error: 'Route not found' });
    });
}

// Error handler
app.use((err, req, res, next) => {
    logger.error('Unhandled error', { error: err.message, stack: err.stack });
    res.status(500).json({ error: 'Internal server error' });
});

// ─── Bootstrap ──────────────────────────────────────
async function bootstrap() {
    try {
        // Connect to MongoDB
        await connectDB();

        // Connect to Milvus (non-blocking)
        ragService.connect().catch(err => {
            logger.warn('Milvus connection deferred', { error: err.message });
        });

        // Start scheduler
        schedulerEngine.start();

        // Start server
        app.listen(config.port, () => {
            logger.info(`
╔══════════════════════════════════════════════════╗
║   🚀 WeLe WhatsApp Automation System            ║
║   ─────────────────────────────────────────────  ║
║   Port:      ${String(config.port).padEnd(36)}║
║   Env:       ${String(config.nodeEnv).padEnd(36)}║
║   MongoDB:   Connected                          ║
║   Scheduler: Running                            ║
║   Webhook:   /webhook                            ║
║   API:       /api                                ║
╚══════════════════════════════════════════════════╝
      `);
        });
    } catch (err) {
        logger.error('❌ Bootstrap failed', { error: err.message });
        process.exit(1);
    }
}

// Graceful shutdown
process.on('SIGTERM', () => {
    logger.info('SIGTERM received. Shutting down...');
    schedulerEngine.stop();
    process.exit(0);
});

process.on('SIGINT', () => {
    logger.info('SIGINT received. Shutting down...');
    schedulerEngine.stop();
    process.exit(0);
});

process.on('unhandledRejection', (reason) => {
    logger.error('Unhandled rejection', { reason: String(reason) });
});

bootstrap();
