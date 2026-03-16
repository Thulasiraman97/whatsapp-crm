// ============================================
// WeLe EdTech - TeleCMI API Routes
// Frontend-facing endpoints for calls
// ============================================
import { Router } from 'express';
import callService from '../services/call.service.js';
import recordingService from '../services/recording.service.js';
import telecmiClient from '../services/telecmi.client.js';
import Agent from '../models/Agent.js';
import CallLog from '../models/CallLog.js';
import logger from '../utils/logger.js';

const router = Router();

// ═════════════════════════════════════════════════════
// CALL LOGS
// ═════════════════════════════════════════════════════

/** GET /api/telecmi/calls — all call logs with pagination */
router.get('/calls', async (req, res) => {
  try {
    const { page = 1, limit = 50, direction, status, search } = req.query;
    const result = await callService.getAllCallLogs(
      parseInt(page), parseInt(limit), { direction, status, search }
    );
    res.json({ success: true, data: result });
  } catch (err) {
    res.status(500).json({ success: false, error: err.message });
  }
});

/** GET /api/telecmi/calls/stats — call stats for dashboard */
router.get('/calls/stats', async (req, res) => {
  try {
    const stats = await callService.getCallStats();
    res.json({ success: true, data: stats });
  } catch (err) {
    res.status(500).json({ success: false, error: err.message });
  }
});

/** GET /api/telecmi/contacts/:phone/calls — call history for a contact */
router.get('/contacts/:phone/calls', async (req, res) => {
  try {
    const { page = 1, limit = 20 } = req.query;
    const result = await callService.getContactCallHistory(
      req.params.phone, parseInt(page), parseInt(limit)
    );
    res.json({ success: true, data: result });
  } catch (err) {
    res.status(500).json({ success: false, error: err.message });
  }
});

// ═════════════════════════════════════════════════════
// CLICK-TO-CALL + TRANSFER + CONFERENCE
// ═════════════════════════════════════════════════════

/** POST /api/telecmi/calls/start — initiate a click-to-call */
router.post('/calls/start', async (req, res) => {
  try {
    const { agentUserId, toNumber, contactId, customData, webrtcOnly } = req.body;
    if (!toNumber) {
      return res.status(400).json({ success: false, error: 'toNumber is required' });
    }
    
    // If frontend is handling WebRTC directly, skip backend phone bridge
    if (webrtcOnly) {
      logger.info('📞 WebRTC call initiated by frontend', { agentUserId, toNumber });
      return res.json({ success: true, message: 'WebRTC logged' });
    }

    const result = await telecmiClient.clickToCall(agentUserId, toNumber, customData || {});
    res.json({ success: true, data: result });
  } catch (err) {
    res.status(500).json({ success: false, error: err.response?.data?.msg || err.message });
  }
});

/** POST /api/telecmi/calls/:id/transfer — transfer a call */
router.post('/calls/:id/transfer', async (req, res) => {
  try {
    const { targetAgentId, targetNumber } = req.body;
    const callLog = await CallLog.findById(req.params.id).lean();
    if (!callLog) return res.status(404).json({ success: false, error: 'Call not found' });

    const result = await telecmiClient.transferCall(callLog.cmiuuid, targetAgentId, targetNumber);
    res.json({ success: true, data: result });
  } catch (err) {
    res.status(500).json({ success: false, error: err.response?.data?.msg || err.message });
  }
});

/** POST /api/telecmi/calls/:id/conference — add participant to call */
router.post('/calls/:id/conference', async (req, res) => {
  try {
    const { participantNumber } = req.body;
    const callLog = await CallLog.findById(req.params.id).lean();
    if (!callLog) return res.status(404).json({ success: false, error: 'Call not found' });

    const result = await telecmiClient.conferenceCall(callLog.cmiuuid, participantNumber);
    res.json({ success: true, data: result });
  } catch (err) {
    res.status(500).json({ success: false, error: err.response?.data?.msg || err.message });
  }
});

// ═════════════════════════════════════════════════════
// RECORDINGS
// ═════════════════════════════════════════════════════

/** GET /api/telecmi/calls/:id/recording-url — get streaming URL */
router.get('/calls/:id/recording-url', async (req, res) => {
  try {
    const data = await recordingService.getRecordingUrl(req.params.id);
    res.json({ success: true, data });
  } catch (err) {
    res.status(404).json({ success: false, error: err.message });
  }
});

/** GET /api/telecmi/calls/:id/recording-stream — proxy audio stream */
router.get('/calls/:id/recording-stream', async (req, res) => {
  try {
    await recordingService.proxyRecording(req.params.id, res);
  } catch (err) {
    res.status(500).json({ success: false, error: err.message });
  }
});

/** GET /api/telecmi/voicemails/:id/recording-url — voicemail URL */
router.get('/voicemails/:id/recording-url', async (req, res) => {
  try {
    const data = await recordingService.getVoicemailUrl(req.params.id);
    res.json({ success: true, data });
  } catch (err) {
    res.status(404).json({ success: false, error: err.message });
  }
});

// ═════════════════════════════════════════════════════
// LIVE DASHBOARD
// ═════════════════════════════════════════════════════

/** GET /api/telecmi/queue — current queue (waiting/ringing) */
router.get('/queue', async (req, res) => {
  try {
    const queue = await callService.getCurrentQueue();
    res.json({ success: true, data: queue });
  } catch (err) {
    res.status(500).json({ success: false, error: err.message });
  }
});

/** GET /api/telecmi/active — active/ongoing calls */
router.get('/active', async (req, res) => {
  try {
    const active = await callService.getActiveCalls();
    res.json({ success: true, data: active });
  } catch (err) {
    res.status(500).json({ success: false, error: err.message });
  }
});

/** GET /api/telecmi/sessions — all live sessions */
router.get('/sessions', async (req, res) => {
  try {
    const sessions = await callService.getAllSessions();
    res.json({ success: true, data: sessions });
  } catch (err) {
    res.status(500).json({ success: false, error: err.message });
  }
});

// ═════════════════════════════════════════════════════
// AGENTS
// ═════════════════════════════════════════════════════

/** GET /api/telecmi/agents — list all agents */
router.get('/agents', async (req, res) => {
  try {
    const agents = await Agent.find({ is_active: true }).sort({ name: 1 }).lean();
    res.json({ success: true, data: agents });
  } catch (err) {
    res.status(500).json({ success: false, error: err.message });
  }
});

/** POST /api/telecmi/agents — create agent */
router.post('/agents', async (req, res) => {
  try {
    const agent = await Agent.create(req.body);
    res.status(201).json({ success: true, data: agent });
  } catch (err) {
    res.status(500).json({ success: false, error: err.message });
  }
});

/** POST /api/telecmi/agents/:id/status — update agent status */
router.post('/agents/:id/status', async (req, res) => {
  try {
    const { status } = req.body;
    if (!['online', 'break', 'dialer', 'offline'].includes(status)) {
      return res.status(400).json({ success: false, error: 'Invalid status' });
    }
    const agent = await Agent.findByIdAndUpdate(req.params.id, { status }, { new: true });
    if (!agent) return res.status(404).json({ success: false, error: 'Agent not found' });

    // Emit status change to Socket.IO
    const io = req.app.get('io');
    if (io) {
      io.emit('telecmi:agent-status', { agentId: agent._id, name: agent.name, status });
    }

    res.json({ success: true, data: agent });
  } catch (err) {
    res.status(500).json({ success: false, error: err.message });
  }
});

/** GET /api/telecmi/agents/me/telecmi-token — get token for Browser SDK */
router.get('/agents/me/telecmi-token', (req, res) => {
  try {
    const token = telecmiClient.getAgentToken();
    res.json({ success: true, data: token });
  } catch (err) {
    res.status(500).json({ success: false, error: err.message });
  }
});

/** POST /api/telecmi/agents/login — Agent login to get browser SDK token */
router.post('/agents/login', async (req, res) => {
  try {
    const { agentId, password } = req.body;
    if (!agentId || !password) {
      return res.status(400).json({ success: false, error: 'agentId and password are required' });
    }
    const result = await telecmiClient.agentLogin(agentId, password);
    res.json({ success: true, data: result });
  } catch (err) {
    res.status(500).json({ success: false, error: err.response?.data?.msg || err.message });
  }
});

export default router;
