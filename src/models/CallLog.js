// ============================================
// WeLe EdTech - Call Log Model (TeleCMI CDR)
// ============================================
import mongoose from 'mongoose';

const callLogSchema = new mongoose.Schema({
  // TeleCMI identifiers
  cmiuuid: { type: String, index: true },
  conversation_uuid: { type: String, index: true },
  call_id: { type: String },
  request_id: { type: String },

  // Call details
  direction: { type: String, enum: ['inbound', 'outbound'], required: true },
  status: { type: String, enum: ['answered', 'missed', 'busy', 'failed', 'voicemail', 'no-answer'], default: 'answered' },
  from: { type: String, required: true },
  to: { type: String, required: true },
  virtual_number: { type: String },

  // Routing info
  ivr_name: { type: String },
  team: { type: String },
  user: { type: String },             // TeleCMI user id e.g. "204_2222223"
  leg: { type: String },               // 'a' or 'b' for click2call

  // Duration
  duration: { type: Number, default: 0 },       // answeredsec from CDR
  hangup_reason: { type: String },               // recv_bye, sent_bye, etc.

  // Recording
  recorded: { type: Boolean, default: false },
  recording_file: { type: String },              // filename from CDR

  // Voicemail detection
  is_voicemail: { type: Boolean, default: false },

  // Relations
  contact_phone: { type: String, index: true },  // normalized phone
  agent_telecmi_id: { type: String },

  // Custom data
  custom: { type: mongoose.Schema.Types.Mixed },
  extra_params: { type: mongoose.Schema.Types.Mixed },

  // Raw payload for debugging
  raw_payload: { type: mongoose.Schema.Types.Mixed },

  // Timestamps from TeleCMI
  telecmi_time: { type: Date },
}, {
  timestamps: true,
});

callLogSchema.index({ contact_phone: 1, createdAt: -1 });
callLogSchema.index({ agent_telecmi_id: 1, createdAt: -1 });
callLogSchema.index({ createdAt: -1 });

export default mongoose.model('CallLog', callLogSchema);
