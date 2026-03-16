// ============================================
// WeLe EdTech - Recording Service
// Builds TeleCMI play URLs and proxies audio
// ============================================
import axios from 'axios';
import config from '../config/index.js';
import CallLog from '../models/CallLog.js';
import logger from '../utils/logger.js';

// Correct TeleCMI recording download endpoint
// Docs: https://rest.telecmi.com/v2/play?appid=X&secret=X&file=X
const TELECMI_PLAY_BASE = 'https://rest.telecmi.com/v2/play';

class RecordingService {
  /**
   * Build a TeleCMI recording play URL from filename.
   * URL format: https://piopiy.telecmi.com/v1/piopiy/play?appid=X&token=X&file=X
   */
  buildPlayUrl(filename) {
    if (!filename) return null;
    const params = new URLSearchParams({
      appid: config.telecmi.appId,
      secret: config.telecmi.secret,   // TeleCMI docs use 'secret', NOT 'token'
      file: filename,
    });
    return `${TELECMI_PLAY_BASE}?${params.toString()}`;
  }

  /**
   * Get recording URL for a specific call log by ID.
   */
  async getRecordingUrl(callLogId) {
    const callLog = await CallLog.findById(callLogId).lean();
    if (!callLog) throw new Error('Call log not found');
    if (!callLog.recorded || !callLog.recording_file) {
      throw new Error('No recording available for this call');
    }
    return {
      url: this.buildPlayUrl(callLog.recording_file),
      filename: callLog.recording_file,
      duration: callLog.duration,
    };
  }

  /**
   * Get voicemail recording URL (same mechanism, filtered by is_voicemail).
   */
  async getVoicemailUrl(callLogId) {
    const callLog = await CallLog.findById(callLogId).lean();
    if (!callLog) throw new Error('Call log not found');
    if (!callLog.is_voicemail || !callLog.recording_file) {
      throw new Error('No voicemail recording available');
    }
    return {
      url: this.buildPlayUrl(callLog.recording_file),
      filename: callLog.recording_file,
    };
  }

  /**
   * Proxy the recording audio — streams from TeleCMI through our server.
   * This avoids exposing TeleCMI credentials to the frontend.
   */
  async proxyRecording(callLogId, res) {
    const callLog = await CallLog.findById(callLogId).lean();
    if (!callLog || !callLog.recording_file) {
      res.status(404).json({ error: 'Recording not found' });
      return;
    }

    const playUrl = this.buildPlayUrl(callLog.recording_file);
    logger.info('🎬 Proxying recording request', { callLogId, playUrl });

    try {
      const response = await axios.get(playUrl, { 
        responseType: 'stream',
        timeout: 10000,
        headers: { 'Accept': '*/*' }
      });

      logger.info('🎬 TeleCMI recording response', { 
        status: response.status, 
        headers: response.headers 
      });

      res.setHeader('Content-Type', response.headers['content-type'] || 'audio/mpeg');
      if (response.headers['content-length']) {
        res.setHeader('Content-Length', response.headers['content-length']);
      }
      res.setHeader('Accept-Ranges', 'bytes');

      response.data.pipe(res);
      
      response.data.on('error', (err) => {
        logger.error('🎬 Stream pipe error', { error: err.message });
      });
    } catch (err) {
      logger.error('🎬 Recording proxy error', { 
        error: err.message, 
        status: err.response?.status,
        data: err.response?.data,
        callLogId 
      });
      res.status(err.response?.status || 502).json({ 
        error: 'Failed to stream recording from TeleCMI',
        detail: err.message 
      });
    }
  }
}

export default new RecordingService();
