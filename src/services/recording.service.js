// ============================================
// WeLe EdTech - Recording Service
// Builds TeleCMI play URLs and proxies audio
// ============================================
import axios from 'axios';
import config from '../config/index.js';
import CallLog from '../models/CallLog.js';
import logger from '../utils/logger.js';

const PIOPIY_PLAY_BASE = 'https://piopiy.telecmi.com/v1/piopiy/play';

class RecordingService {
  /**
   * Build a TeleCMI recording play URL from filename.
   * URL format: https://piopiy.telecmi.com/v1/piopiy/play?appid=X&token=X&file=X
   */
  buildPlayUrl(filename) {
    if (!filename) return null;
    const params = new URLSearchParams({
      appid: config.telecmi.appId,
      token: config.telecmi.secret,
      file: filename,
    });
    return `${PIOPIY_PLAY_BASE}?${params.toString()}`;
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
    try {
      const response = await axios.get(playUrl, { responseType: 'stream' });

      res.setHeader('Content-Type', response.headers['content-type'] || 'audio/mpeg');
      if (response.headers['content-length']) {
        res.setHeader('Content-Length', response.headers['content-length']);
      }
      res.setHeader('Accept-Ranges', 'bytes');

      response.data.pipe(res);
    } catch (err) {
      logger.error('Recording proxy error', { error: err.message, callLogId });
      res.status(502).json({ error: 'Failed to stream recording from TeleCMI' });
    }
  }
}

export default new RecordingService();
