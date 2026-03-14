// ============================================
// WeLe EdTech - Agent Model (TeleCMI)
// ============================================
import mongoose from 'mongoose';

const agentSchema = new mongoose.Schema({
  name: { type: String, required: true },
  telecmi_user_id: { type: String, required: true, unique: true },  // e.g. "101_1111112"
  phone_number: { type: String },
  email: { type: String },
  status: {
    type: String,
    enum: ['online', 'break', 'dialer', 'offline'],
    default: 'offline',
  },
  current_call_id: { type: mongoose.Schema.Types.ObjectId, ref: 'CallSession', default: null },
  teams: [{ type: String }],
  is_active: { type: Boolean, default: true },
}, {
  timestamps: true,
});

agentSchema.index({ telecmi_user_id: 1 });
agentSchema.index({ status: 1 });

export default mongoose.model('Agent', agentSchema);
