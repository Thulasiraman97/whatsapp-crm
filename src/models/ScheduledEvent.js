// ============================================
// WeLe EdTech - Scheduled Event Model
// ============================================
import mongoose from 'mongoose';

const scheduledEventSchema = new mongoose.Schema({
    type: {
        type: String,
        enum: [
            'masterclass_reminder',
            'payment_reminder',
            'follow_up',
            'funnel_message',
            'post_event_feedback',
            'campaign_broadcast',
            'custom',
        ],
        required: true,
        index: true,
    },

    // Target
    phone_number: { type: String, index: true },
    lead_id: { type: mongoose.Schema.Types.ObjectId, ref: 'Lead' },

    // Template or message content
    template_name: { type: String },
    template_params: { type: mongoose.Schema.Types.Mixed, default: {} },
    message_text: { type: String, default: '' },

    // Timing
    scheduled_at: { type: Date, required: true, index: true },
    executed_at: { type: Date },

    // Status
    status: {
        type: String,
        enum: ['pending', 'sent', 'failed', 'cancelled'],
        default: 'pending',
        index: true,
    },
    error: { type: String, default: '' },
    retry_count: { type: Number, default: 0 },
    max_retries: { type: Number, default: 3 },

    // Context
    event_name: { type: String, default: '' },
    reminder_stage: { type: String, default: '' }, // T-48h, T-24h, etc.
    campaign_id: { type: mongoose.Schema.Types.ObjectId, ref: 'Campaign' },

    metadata: { type: mongoose.Schema.Types.Mixed, default: {} },
}, {
    timestamps: true,
});

scheduledEventSchema.index({ status: 1, scheduled_at: 1 });

const ScheduledEvent = mongoose.model('ScheduledEvent', scheduledEventSchema);
export default ScheduledEvent;
