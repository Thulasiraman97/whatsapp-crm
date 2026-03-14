// ============================================
// WeLe EdTech - Call Session Model (Live Calls)
// ============================================
import mongoose from 'mongoose';

const callSessionSchema = new mongoose.Schema({
  // TeleCMI identifiers
  cmiuuid: { type: String, unique: true, required: true },
  conversation_uuid: { type: String },

  // Call details
  direction: { type: String, enum: ['inbound', 'outbound'] },
  from: { type: String },
  to: { type: String },
  status: {
    type: String,
    enum: ['waiting', 'ringing', 'started', 'answered', 'hangup', 'ended'],
    default: 'waiting',
  },

  // Routing
  queue: { type: String },
  ivr_name: { type: String },
  team: { type: String },

  // Relations
  contact_phone: { type: String },
  agent_telecmi_id: { type: String },
  app_id: { type: String },

  // Timing
  started_at: { type: Date, default: Date.now },
  answered_at: { type: Date },
  ended_at: { type: Date },
}, {
  timestamps: true,
});

callSessionSchema.index({ status: 1 });
callSessionSchema.index({ agent_telecmi_id: 1 });

export default mongoose.model('CallSession', callSessionSchema);
