import Campaign from '../models/Campaign.js';
import Lead from '../models/Lead.js';
import ScheduledEvent from '../models/ScheduledEvent.js';
import AnalyticsEvent from '../models/AnalyticsEvent.js';
import whatsappService from './whatsapp.service.js';
import logger from '../utils/logger.js';

class CampaignEngine {
    async createCampaign(data) {
        const campaign = await Campaign.create(data);
        logger.info('Campaign created', { id: campaign._id, name: campaign.name });
        return campaign;
    }

    async getTargetLeads(segment, customFilter = {}) {
        let filter = { enrolled: false };
        switch (segment) {
            case 'students': filter.segment = 'student'; break;
            case 'working_professionals': filter.segment = 'working_professional'; break;
            case 'inactive':
                const cutoff = new Date(); cutoff.setDate(cutoff.getDate() - 7);
                filter.last_interaction = { $lte: cutoff }; break;
            case 'past_masterclass': filter.masterclasses_attended = { $exists: true, $ne: [] }; break;
            case 'hot_leads': filter.lead_tag = 'hot'; break;
            case 'warm_leads': filter.lead_tag = 'warm'; break;
            case 'cold_leads': filter.lead_tag = 'cold'; break;
            case 'custom': filter = { ...filter, ...customFilter }; break;
            default: break;
        }
        return Lead.find(filter).select('phone_number name segment lead_tag');
    }

    async executeCampaign(campaignId) {
        const campaign = await Campaign.findById(campaignId);
        if (!campaign) throw new Error('Campaign not found');
        campaign.status = 'sending'; await campaign.save();

        let leads;
        if (campaign.target_phones?.length > 0) {
            leads = await Lead.find({ phone_number: { $in: campaign.target_phones } });
        } else {
            leads = await this.getTargetLeads(campaign.segment, campaign.custom_filter);
        }
        campaign.total_recipients = leads.length; await campaign.save();

        let delivered = 0, failed = 0;
        for (const lead of leads) {
            try {
                if (campaign.template_name) {
                    await whatsappService.sendTemplate(lead.phone_number, campaign.template_name, campaign.template_language);
                }
                delivered++;
                await AnalyticsEvent.create({ event_type: 'campaign_sent', phone_number: lead.phone_number, lead_id: lead._id, campaign_id: campaign._id });
                await Lead.updateOne({ _id: lead._id }, { $addToSet: { campaigns_received: campaign.name } });
                await new Promise(resolve => setTimeout(resolve, 1000));
            } catch (err) { failed++; }
        }

        campaign.delivered = delivered; campaign.failed = failed; campaign.status = 'sent';
        await campaign.save();
        return campaign;
    }

    async scheduleCampaign(campaignId, scheduledAt) {
        const campaign = await Campaign.findByIdAndUpdate(campaignId, { scheduled_at: scheduledAt, status: 'scheduled' }, { new: true });
        await ScheduledEvent.create({ type: 'campaign_broadcast', scheduled_at: scheduledAt, campaign_id: campaign._id });
        return campaign;
    }

    async getCampaignAnalytics(campaignId) {
        const campaign = await Campaign.findById(campaignId);
        if (!campaign) throw new Error('Campaign not found');
        const events = await AnalyticsEvent.aggregate([{ $match: { campaign_id: campaign._id } }, { $group: { _id: '$event_type', count: { $sum: 1 } } }]);
        return { ...campaign.toObject(), analytics: events.reduce((acc, e) => ({ ...acc, [e._id]: e.count }), {}) };
    }

    async listCampaigns(status = null) {
        return Campaign.find(status ? { status } : {}).sort({ createdAt: -1 });
    }
}

export default new CampaignEngine();
