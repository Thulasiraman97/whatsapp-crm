import mongoose from 'mongoose';

const instaAdLeadSchema = new mongoose.Schema({
    // Unique identifier from Google Sheet row
    sheet_row_id: { type: String, unique: true, required: true, index: true },

    // Raw fields from Google Sheet
    created_time:    { type: String, default: '' },
    ad_id:           { type: String, default: '' },
    ad_name:         { type: String, default: '' },
    adset_id:        { type: String, default: '' },
    adset_name:      { type: String, default: '' },
    campaign_id:     { type: String, default: '' },
    campaign_name:   { type: String, default: '' },
    form_id:         { type: String, default: '' },
    form_name:       { type: String, default: '' },
    is_organic:      { type: String, default: '' },
    platform:        { type: String, default: '' },
    current_status:  { type: String, default: '' },
    want_to_start:   { type: String, default: '' },
    full_name:       { type: String, default: '' },
    phone_number:    { type: String, default: '' },
    email:           { type: String, default: '' },
    lead_status:     { type: String, default: '' },

    // Normalized phone for WhatsApp (digits only, with country code)
    normalized_phone: { type: String, default: '' },

    // Automation tracking
    template_sent:    { type: Boolean, default: false },
    template_sent_at: { type: Date },
    cliq_notified:    { type: Boolean, default: false },
    is_test_lead:     { type: Boolean, default: false },
    error_message:    { type: String, default: '' },
}, { timestamps: true });

export default mongoose.model('InstaAdLead', instaAdLeadSchema);
