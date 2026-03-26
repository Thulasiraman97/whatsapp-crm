import mongoose from 'mongoose';

const whatsAppLeadSchema = new mongoose.Schema({
    name: { type: String, default: 'Learner' },
    phone_number: { type: String, required: true },
    course: { type: String, required: true },
    status: { 
        type: String, 
        enum: ['Yet to Join', 'Joined', 'Not Interested', 'Unable to Reach'], 
        default: 'Yet to Join' 
    },
    remarks: { type: String, default: '' },
    number_status: { type: String, enum: ['New', 'Duplicate'], default: 'New' },
    date: { type: Date, default: Date.now }
}, {
    timestamps: true
});

export default mongoose.model('WhatsAppLead', whatsAppLeadSchema);
