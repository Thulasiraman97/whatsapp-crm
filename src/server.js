// ============================================
// WeLe EdTech - Main Server
// WhatsApp Automation + CRM + Scheduler System
// + TeleCMI Calling Integration
// ============================================
import express from 'express';
import helmet from 'helmet';
import cors from 'cors';
import fs from 'fs';
import http from 'http';
import { Server as SocketIOServer } from 'socket.io';
import { fileURLToPath } from 'url';
import { dirname, join } from 'path';
import config from './config/index.js';
import logger from './utils/logger.js';
import { connectDB } from './database/connection.js';
import ragService from './services/rag.service.js';
import schedulerEngine from './services/scheduler.engine.js';
import webhookRoutes from './routes/webhook.routes.js';
import apiRoutes from './routes/api.routes.js';
import telecmiWebhookRoutes from './routes/telecmi.webhook.routes.js';
import telecmiApiRoutes from './routes/telecmi.api.routes.js';

const __filename = fileURLToPath(import.meta.url);
const __dirname = dirname(__filename);

const app = express();
const server = http.createServer(app);

// ─── Socket.IO ──────────────────────────────────────
const io = new SocketIOServer(server, {
  cors: { origin: '*', methods: ['GET', 'POST'] },
});
app.set('io', io);

io.on('connection', (socket) => {
  logger.info('🔌 Socket.IO client connected', { id: socket.id });

  socket.on('disconnect', () => {
    logger.debug('🔌 Socket.IO client disconnected', { id: socket.id });
  });
});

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
    if (req.path !== '/api/health' && req.path !== '/api/inbox') {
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

// ─── Serve Camp Assets (brochure, poster, refund) publicly ───────────────
const assetsDir = join(__dirname, '../client/src/assets');
app.use('/api/assets', express.static(assetsDir));

// ─── Routes ─────────────────────────────────────────

app.use('/', webhookRoutes);       // /webhook
app.use('/api', apiRoutes);        // /api/*

// TeleCMI Routes
app.use('/telecmi/webhook', telecmiWebhookRoutes);   // /telecmi/webhook/cdr, /telecmi/webhook/live
app.use('/api/telecmi', telecmiApiRoutes);             // /api/telecmi/*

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
            telecmi_webhook_cdr: '/telecmi/webhook/cdr',
            telecmi_webhook_live: '/telecmi/webhook/live',
            telecmi_api: '/api/telecmi/*',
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

        // Start server with Socket.IO
        server.listen(config.port, () => {
            logger.info(`
╔══════════════════════════════════════════════════╗
║   🚀 WeLe WhatsApp Automation System            ║
║   ─────────────────────────────────────────────  ║
║   Port:      ${String(config.port).padEnd(36)}║
║   Env:       ${String(config.nodeEnv).padEnd(36)}║
║   MongoDB:   Connected                          ║
║   Scheduler: Running                            ║
║   Socket.IO: Ready                              ║
║   Webhook:   /webhook                            ║
║   TeleCMI:   /telecmi/webhook/*                  ║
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
    server.close();
    process.exit(0);
});

process.on('SIGINT', () => {
    logger.info('SIGINT received. Shutting down...');
    schedulerEngine.stop();
    server.close();
    process.exit(0);
});

process.on('unhandledRejection', (reason) => {
    logger.error('Unhandled rejection', { reason: String(reason) });
});

bootstrap();
