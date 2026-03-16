// ============================================
// WeLe EdTech - TeleCMI REST API Client
// Wraps TeleCMI Click-to-Call, Transfer, 
// Conference, and Agent Login APIs
// ============================================
import axios from 'axios';
import config from '../config/index.js';
import logger from '../utils/logger.js';

const TELECMI_REST_BASE = 'https://rest.telecmi.com/v2';

class TeleCMIClient {
  constructor() {
    this.appId = config.telecmi.appId;
    this.secret = config.telecmi.secret;
    this.userId = config.telecmi.userId;
    this.callerId = config.telecmi.callerId;
  }

  /**
   * Click-to-Call: connects agent to customer.
   * TeleCMI calls the agent first, then connects to the customer.
   */
  async clickToCall(agentUserId, toNumber, extraParams = {}) {
    try {
      // Normalize: strip +, spaces, and prepend 91 if missing
      let normalized = String(toNumber).replace(/[\s+\-()]/g, '');
      if (!normalized.startsWith('91') && normalized.length === 10) {
        normalized = '91' + normalized;
      }

      const payload = {
        app_id: Number(this.appId),
        user_id: agentUserId || this.userId,
        secret: this.secret,
        to: Number(normalized),
        // Dial the agent's mobile first, then bridge to customer
        from: Number(process.env.TELECMI_AGENT_MOBILE || 919897777667),
        callerid: Number(this.callerId),
      };

      logger.info('📞 TeleCMI Click-to-Call request', { payload });

      const res = await axios.post(`${TELECMI_REST_BASE}/webrtc/click2call`, payload, {
        headers: { 'Content-Type': 'application/json' },
      });

      logger.info('📞 TeleCMI Click-to-Call response', { data: res.data });
      return res.data;
    } catch (err) {
      logger.error('📞 TeleCMI Click-to-Call failed', {
        error: err.response?.data || err.message,
      });
      throw err;
    }
  }

  /**
   * Transfer call to another agent or number.
   * NOTE: Placeholder — plug exact TeleCMI transfer endpoint when confirmed.
   */
  async transferCall(callId, targetAgentId, targetNumber) {
    try {
      const payload = {
        secret: this.secret,
        call_id: callId,
        ...(targetAgentId ? { transfer_to_user: targetAgentId } : {}),
        ...(targetNumber ? { transfer_to_number: Number(targetNumber) } : {}),
      };

      logger.info('📞 TeleCMI Transfer request', { callId, targetAgentId, targetNumber });

      // Placeholder URL — update once exact endpoint is confirmed
      const res = await axios.post(`${TELECMI_REST_BASE}/call/transfer`, payload, {
        headers: { 'Content-Type': 'application/json' },
      });

      return res.data;
    } catch (err) {
      logger.error('📞 TeleCMI Transfer failed', {
        error: err.response?.data || err.message,
      });
      throw err;
    }
  }

  /**
   * Conference call — add a participant.
   * NOTE: Placeholder — plug exact TeleCMI conference endpoint when confirmed.
   */
  async conferenceCall(callId, participantNumber) {
    try {
      const payload = {
        secret: this.secret,
        call_id: callId,
        participant: Number(participantNumber),
      };

      logger.info('📞 TeleCMI Conference request', { callId, participantNumber });

      // Placeholder URL — update once exact endpoint is confirmed
      const res = await axios.post(`${TELECMI_REST_BASE}/call/conference`, payload, {
        headers: { 'Content-Type': 'application/json' },
      });

      return res.data;
    } catch (err) {
      logger.error('📞 TeleCMI Conference failed', {
        error: err.response?.data || err.message,
      });
      throw err;
    }
  }

  /**
   * Agent Login — get token from TeleCMI for Browser SDK.
   * Required for agent to go online and receive calls.
   */
  async agentLogin(agentId, password) {
    try {
      const res = await axios.post('https://piopiy.telecmi.com/v1/agentLogin', {
        id: agentId,
        password: password,
      }, {
        headers: { 'Content-Type': 'application/json' },
      });

      logger.info('📞 TeleCMI Agent Login success', { agentId, code: res.data.code });
      return res.data;
    } catch (err) {
      logger.error('📞 TeleCMI Agent Login failed', {
        error: err.response?.data || err.message,
      });
      throw err;
    }
  }

  /**
   * Get agent credentials for Browser SDK initialization.
   */
  getAgentToken() {
    return {
      appId: this.appId,
      secret: this.secret,
      userId: this.userId,
    };
  }
}

export default new TeleCMIClient();
