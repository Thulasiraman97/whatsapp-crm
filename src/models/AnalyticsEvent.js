// ============================================
// WeLe EdTech - Analytics Event Model
// ============================================
import mongoose from 'mongoose';

const analyticsEventSchema = new mongoose.Schema({
    event_type: {
        type: String,
        enum: [
            'message_received',
            'message_sent',
            'lead_created',
            'lead_scored',
            'lead_converted',
            'campaign_sent',
            'campaign_delivered',
            'campaign_read',
            'campaign_clicked',
            'reminder_sent',
            'reminder_attended',
            'human_escalation',
            'masterclass_registered',
            'masterclass_attended',
            'enrollment',
            'objection_raised',
            'objection_resolved',
        ],
        required: true,
        index: true,
    },
    phone_number: { type: String, index: true },
    lead_id: { type: mongoose.Schema.Types.ObjectId, ref: 'Lead' },
    campaign_id: { type: mongoose.Schema.Types.ObjectId, ref: 'Campaign' },
    data: { type: mongoose.Schema.Types.Mixed, default: {} },
    timestamp: { type: Date, default: Date.now, index: true },
}, {
    timestamps: true,
});

analyticsEventSchema.index({ event_type: 1, timestamp: -1 });

const AnalyticsEvent = mongoose.model('AnalyticsEvent', analyticsEventSchema);
export default AnalyticsEvent;
