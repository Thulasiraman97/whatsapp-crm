// ============================================
// WeLe EdTech - TeleCMI Webhook Routes
// Receives CDR and Live Event payloads
// ============================================
import { Router } from 'express';
import callService from '../services/call.service.js';
import logger from '../utils/logger.js';

const router = Router();

/**
 * POST /telecmi/webhook/cdr
 * Receives incoming/outgoing CDR JSON when calls complete.
 * TeleCMI sends this when a call finishes (answered, missed, etc.)
 */
router.post('/cdr', async (req, res) => {
  try {
    const payload = req.body;
    logger.info('📞 TeleCMI CDR webhook received', {
      type: payload.type,
      direction: payload.direction,
      cmiuuid: payload.cmiuuid,
      status: payload.status,
      from: payload.from,
      to: payload.to,
    });

    // Validate required fields
    if (!payload.cmiuuid || !payload.direction) {
      logger.warn('📞 Invalid CDR payload — missing required fields', { payload });
      return res.status(400).json({ error: 'Invalid CDR payload' });
    }

    // Process CDR
    const callLog = await callService.processCDR(payload);

    // Emit to Socket.IO if available
    const io = req.app.get('io');
    if (io) {
      io.emit('telecmi:cdr', {
        id: callLog._id,
        cmiuuid: callLog.cmiuuid,
        direction: callLog.direction,
        status: callLog.status,
        from: callLog.from,
        to: callLog.to,
        duration: callLog.duration,
        recorded: callLog.recorded,
        recording_file: callLog.recording_file,
        contact_phone: callLog.contact_phone,
        createdAt: callLog.createdAt,
      });
    }

    res.status(200).json({ status: 'ok' });
  } catch (err) {
    logger.error('📞 CDR webhook error', { error: err.message });
    res.status(500).json({ error: 'Internal server error' });
  }
});

/**
 * POST /telecmi/webhook/live
 * Receives live events for ongoing calls (waiting, ringing, started, hangup).
 */
router.post('/live', async (req, res) => {
  try {
    const payload = req.body;
    logger.info('📞 TeleCMI Live Event received', {
      type: payload.type,
      status: payload.status,
      cmiuuid: payload.cmiuuid,
      from: payload.from,
      to: payload.to,
    });

    // Validate
    if (!payload.cmiuuid) {
      logger.warn('📞 Invalid live event payload', { payload });
      return res.status(400).json({ error: 'Invalid live event payload' });
    }

    // Process live event
    const session = await callService.processLiveEvent(payload);

    // Emit to Socket.IO
    const io = req.app.get('io');
    if (io) {
      io.emit('telecmi:live', {
        cmiuuid: payload.cmiuuid,
        status: session.status || payload.status,
        direction: session.direction || payload.direction,
        from: String(payload.from),
        to: String(payload.to),
        conversation_uuid: payload.conversation_uuid,
        contact_phone: session.contact_phone,
        started_at: session.started_at,
      });
    }

    res.status(200).json({ status: 'ok' });
  } catch (err) {
    logger.error('📞 Live event webhook error', { error: err.message });
    res.status(500).json({ error: 'Internal server error' });
  }
});

export default router;
