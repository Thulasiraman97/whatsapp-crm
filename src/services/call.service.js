// ============================================
// WeLe EdTech - Call Service (Business Logic)
// Handles CDR processing, live events, and
// call history queries
// ============================================
import CallLog from '../models/CallLog.js';
import CallSession from '../models/CallSession.js';
import Agent from '../models/Agent.js';
import Lead from '../models/Lead.js';
import logger from '../utils/logger.js';

class CallService {
  /**
   * Process a CDR webhook payload from TeleCMI.
   * Creates a CallLog entry and upserts the contact.
   */
  async processCDR(payload) {
    try {
      const direction = payload.direction === 'outbound' ? 'outbound' : 'inbound';
      const contactPhone = direction === 'inbound' ? String(payload.from) : String(payload.to);

      // Determine voicemail & recording according to TeleCMI Webhook specs
      const isVoicemail = payload.voicemail === true || (payload.ivr_name && payload.ivr_name.toLowerCase().includes('voicemail'));
      const recordingFilename = payload.filename || payload.voicename || '';
      const isRecorded = payload.record === true || !!recordingFilename;
      const duration = payload.answeredsec || payload.waitedsec || 0;

      const callLog = await CallLog.create({
        cmiuuid: payload.cmiuuid,
        conversation_uuid: payload.conversation_uuid,
        call_id: payload.call_id,
        request_id: payload.request_id,
        direction,
        status: payload.status || 'answered',
        from: String(payload.from),
        to: String(payload.to),
        virtual_number: String(payload.virtual_number || ''),
        ivr_name: payload.ivr_name || '',
        team: payload.team || '',
        user: payload.user || '',
        leg: payload.leg || '',
        duration: duration,
        hangup_reason: payload.hangup_reason || '',
        recorded: isRecorded,
        recording_file: recordingFilename,
        is_voicemail: isVoicemail,
        contact_phone: contactPhone,
        agent_telecmi_id: payload.user || '',
        custom: payload.custom ? tryParse(payload.custom) : null,
        extra_params: payload.extra_params ? tryParse(payload.extra_params) : null,
        raw_payload: payload,
        telecmi_time: payload.time ? new Date(payload.time) : new Date(),
      });

      // Upsert contact as Lead
      await Lead.findOneAndUpdate(
        { phone_number: contactPhone },
        {
          $setOnInsert: {
            phone_number: contactPhone,
            name: contactPhone,
            source: 'telecmi_call',
          },
          $set: { last_interaction_at: new Date() },
        },
        { upsert: true }
      );

      // Clean up any matching live session
      await CallSession.deleteMany({ cmiuuid: payload.cmiuuid });

      logger.info('📞 CDR processed', { cmiuuid: payload.cmiuuid, direction, contactPhone, duration: payload.answeredsec });
      return callLog;
    } catch (err) {
      logger.error('📞 CDR processing error', { error: err.message, payload });
      throw err;
    }
  }

  /**
   * Process a live event webhook payload from TeleCMI.
   * Creates/updates a CallSession entry.
   */
  async processLiveEvent(payload) {
    try {
      const direction = payload.direction === 'outbound' ? 'outbound' : 'inbound';
      const contactPhone = direction === 'inbound' ? String(payload.from) : String(payload.to);
      const status = payload.status; // waiting, ringing, started, hangup

      if (status === 'hangup' || status === 'ended') {
        // Remove session when call ends
        await CallSession.deleteMany({ cmiuuid: payload.cmiuuid });
        logger.info('📞 Live event: call ended', { cmiuuid: payload.cmiuuid });
        return { cmiuuid: payload.cmiuuid, status: 'ended' };
      }

      const session = await CallSession.findOneAndUpdate(
        { cmiuuid: payload.cmiuuid },
        {
          $set: {
            conversation_uuid: payload.conversation_uuid || payload.cmiuuid,
            direction,
            from: String(payload.from),
            to: String(payload.to),
            status,
            contact_phone: contactPhone,
            app_id: String(payload.app_id || ''),
            ...(status === 'started' || status === 'answered' ? { answered_at: new Date() } : {}),
          },
          $setOnInsert: {
            cmiuuid: payload.cmiuuid,
            started_at: payload.time ? new Date(payload.time) : new Date(),
          },
        },
        { upsert: true, new: true }
      );

      logger.info('📞 Live event processed', { cmiuuid: payload.cmiuuid, status, contactPhone });
      return session;
    } catch (err) {
      logger.error('📞 Live event processing error', { error: err.message, payload });
      throw err;
    }
  }

  /**
   * Get call history for a contact phone number.
   */
  async getContactCallHistory(contactPhone, page = 1, limit = 20) {
    const skip = (page - 1) * limit;
    const [logs, total] = await Promise.all([
      CallLog.find({ contact_phone: contactPhone })
        .sort({ createdAt: -1 })
        .skip(skip)
        .limit(limit)
        .lean(),
      CallLog.countDocuments({ contact_phone: contactPhone }),
    ]);
    return { logs, total, page, pages: Math.ceil(total / limit) };
  }

  /**
   * Get all call logs with pagination.
   */
  async getAllCallLogs(page = 1, limit = 50, filters = {}) {
    const query = {};
    if (filters.direction) query.direction = filters.direction;
    if (filters.status) query.status = filters.status;
    if (filters.search) {
      query.$or = [
        { from: { $regex: filters.search, $options: 'i' } },
        { to: { $regex: filters.search, $options: 'i' } },
        { contact_phone: { $regex: filters.search, $options: 'i' } },
      ];
    }

    const skip = (page - 1) * limit;
    const [logs, total] = await Promise.all([
      CallLog.find(query).sort({ createdAt: -1 }).skip(skip).limit(limit).lean(),
      CallLog.countDocuments(query),
    ]);
    return { logs, total, page, pages: Math.ceil(total / limit) };
  }

  /**
   * Get current queue — callers in waiting/ringing state.
   */
  async getCurrentQueue() {
    return CallSession.find({ status: { $in: ['waiting', 'ringing'] } })
      .sort({ started_at: 1 })
      .lean();
  }

  /**
   * Get active (ongoing) calls.
   */
  async getActiveCalls() {
    return CallSession.find({ status: { $in: ['started', 'answered'] } })
      .sort({ answered_at: -1 })
      .lean();
  }

  /**
   * Get all live sessions.
   */
  async getAllSessions() {
    return CallSession.find({}).sort({ started_at: -1 }).lean();
  }

  /**
   * Get call stats for dashboard.
   */
  async getCallStats() {
    const today = new Date();
    today.setHours(0, 0, 0, 0);

    const [totalToday, inboundToday, outboundToday, missedToday, totalAll, activeCalls, queuedCalls] = await Promise.all([
      CallLog.countDocuments({ createdAt: { $gte: today } }),
      CallLog.countDocuments({ direction: 'inbound', createdAt: { $gte: today } }),
      CallLog.countDocuments({ direction: 'outbound', createdAt: { $gte: today } }),
      CallLog.countDocuments({ status: { $in: ['missed', 'no-answer'] }, createdAt: { $gte: today } }),
      CallLog.countDocuments({}),
      CallSession.countDocuments({ status: { $in: ['started', 'answered'] } }),
      CallSession.countDocuments({ status: { $in: ['waiting', 'ringing'] } }),
    ]);

    // Average duration today
    const avgResult = await CallLog.aggregate([
      { $match: { createdAt: { $gte: today }, duration: { $gt: 0 } } },
      { $group: { _id: null, avg: { $avg: '$duration' } } },
    ]);

    return {
      today: { total: totalToday, inbound: inboundToday, outbound: outboundToday, missed: missedToday },
      overall: { total: totalAll },
      live: { active: activeCalls, queued: queuedCalls },
      avgDuration: avgResult[0]?.avg || 0,
    };
  }
}

function tryParse(val) {
  if (typeof val === 'string') {
    try { return JSON.parse(val); } catch { return val; }
  }
  return val;
}

export default new CallService();
