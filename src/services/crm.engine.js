// ============================================
// WeLe EdTech - CRM Engine
// Lead management, scoring, and segmentation
// ============================================
import Lead from '../models/Lead.js';
import AnalyticsEvent from '../models/AnalyticsEvent.js';
import config from '../config/index.js';
import logger from '../utils/logger.js';

class CRMEngine {
    // ─── Get or create lead ────────────────────────────
    async getOrCreateLead(phoneNumber, waId = '', profileName = '') {
        try {
            let lead = await Lead.findOne({ phone_number: phoneNumber });

            if (!lead) {
                lead = await Lead.create({
                    phone_number: phoneNumber,
                    wa_id: waId || phoneNumber,
                    name: profileName || '',
                    first_interaction: new Date(),
                    last_interaction: new Date(),
                });
                logger.info('🆕 New lead created', { phone: phoneNumber });

                await AnalyticsEvent.create({
                    event_type: 'lead_created',
                    phone_number: phoneNumber,
                    lead_id: lead._id,
                });
            } else if ((!lead.name || lead.name === 'Unknown') && profileName && profileName !== 'Unknown') {
                lead.name = profileName;
                await lead.save();
            }

            return lead;
        } catch (err) {
            logger.error('❌ CRM getOrCreateLead failed', { error: err.message });
            throw err;
        }
    }

    // ─── Update lead from detected info ────────────────
    async updateLeadFromAI(phoneNumber, detectedInfo, aiResult) {
        try {
            const updates = {
                last_interaction: new Date(),
                $inc: { total_messages: 1 },
            };

            // Update detected fields (only if non-empty)
            if (detectedInfo.name) updates.name = detectedInfo.name;
            if (detectedInfo.qualification) updates.qualification = detectedInfo.qualification;
            if (detectedInfo.experience) updates.experience_years = parseInt(detectedInfo.experience) || 0;
            if (detectedInfo.career_goal) updates.career_goal = detectedInfo.career_goal;
            if (detectedInfo.interested_course) {
                updates.interested_course = detectedInfo.interested_course;
                updates.$addToSet = { interested_courses: detectedInfo.interested_course };
            }
            if (detectedInfo.preferred_batch) updates.preferred_batch_time = detectedInfo.preferred_batch;
            if (detectedInfo.callback_preference) updates.callback_preference = detectedInfo.callback_preference;

            // Update intent level
            if (aiResult.intent) updates.intent_level = aiResult.intent;

            // Handle objection
            if (detectedInfo.objection) {
                if (!updates.$push) updates.$push = {};
                updates.$push.objections = {
                    type: detectedInfo.objection,
                    response: aiResult.reply?.substring(0, 200),
                    date: new Date(),
                };
            }

            const lead = await Lead.findOneAndUpdate(
                { phone_number: phoneNumber },
                updates,
                { new: true }
            );

            // Update lead score
            if (lead && aiResult.lead_score_delta) {
                await this.updateLeadScore(phoneNumber, aiResult.lead_score_delta);
            }

            return lead;
        } catch (err) {
            logger.error('❌ CRM updateLeadFromAI failed', { error: err.message });
        }
    }

    // ─── Update lead score ─────────────────────────────
    async updateLeadScore(phoneNumber, delta) {
        try {
            const lead = await Lead.findOne({ phone_number: phoneNumber });
            if (!lead) return;

            let newScore = Math.max(0, Math.min(100, lead.lead_score + delta));
            let newTag = 'cold';

            if (newScore >= config.leadScoring.hotThreshold) newTag = 'hot';
            else if (newScore >= config.leadScoring.warmThreshold) newTag = 'warm';

            // Determine segment based on available info
            let segment = lead.segment;
            if (segment === 'unknown') {
                if (lead.experience_years > 0 || lead.current_role) segment = 'working_professional';
                else if (lead.qualification === 'ug' || lead.qualification === '12th') segment = 'student';
                else if (lead.qualification === 'pg' || lead.qualification === 'phd') segment = 'career_switcher';
            }

            // Determine funnel stage
            let funnelStage = lead.funnel_stage;
            if (newTag === 'hot' && funnelStage !== 'enrolled') funnelStage = 'decision';
            else if (newTag === 'warm' && funnelStage === 'awareness') funnelStage = 'interest';

            await Lead.updateOne(
                { phone_number: phoneNumber },
                {
                    lead_score: newScore,
                    lead_tag: newTag,
                    segment,
                    funnel_stage: funnelStage,
                }
            );

            await AnalyticsEvent.create({
                event_type: 'lead_scored',
                phone_number: phoneNumber,
                lead_id: lead._id,
                data: { oldScore: lead.lead_score, newScore, delta, tag: newTag },
            });

            logger.info('📊 Lead score updated', { phone: phoneNumber, score: newScore, tag: newTag });

            // Trigger follow-up if hot
            if (newTag === 'hot' && lead.lead_tag !== 'hot') {
                logger.info('🔥 Lead turned HOT!', { phone: phoneNumber });
                // Will be handled by scheduler
            }

            return { score: newScore, tag: newTag };
        } catch (err) {
            logger.error('❌ CRM updateLeadScore failed', { error: err.message });
        }
    }

    // ─── Score actions ─────────────────────────────────
    getScoreDelta(intent) {
        const scoreMap = {
            course_inquiry: 5,
            fee_inquiry: 15,
            batch_inquiry: 20,
            placement_inquiry: 10,
            enrollment_intent: 25,
            career_guidance: 5,
            technical_question: 3,
            greeting: 2,
            objection: -5,
            complaint: -10,
            feedback: 3,
            general: 1,
            agent_request: 5,
        };
        return scoreMap[intent] || 1;
    }

    // ─── Get leads by segment ─────────────────────────
    async getLeadsBySegment(segment, limit = 100) {
        return Lead.find({ segment }).sort({ lead_score: -1 }).limit(limit);
    }

    // ─── Get hot leads ────────────────────────────────
    async getHotLeads() {
        return Lead.find({ lead_tag: 'hot', enrolled: false }).sort({ lead_score: -1 });
    }

    // ─── Get leads needing follow-up ──────────────────
    async getLeadsForFollowUp() {
        return Lead.find({
            follow_up_date: { $lte: new Date() },
            enrolled: false,
            lead_tag: { $ne: 'lost' },
        }).sort({ lead_score: -1 });
    }

    // ─── Get inactive leads ───────────────────────────
    async getInactiveLeads(daysSinceLastInteraction = 7) {
        const cutoff = new Date();
        cutoff.setDate(cutoff.getDate() - daysSinceLastInteraction);
        return Lead.find({
            last_interaction: { $lte: cutoff },
            enrolled: false,
            lead_tag: { $ne: 'lost' },
        });
    }

    // ─── Mark lead as enrolled ────────────────────────
    async markEnrolled(phoneNumber, courseName = '') {
        const lead = await Lead.findOneAndUpdate(
            { phone_number: phoneNumber },
            {
                enrolled: true,
                enrollment_date: new Date(),
                lead_tag: 'converted',
                funnel_stage: 'enrolled',
                ...(courseName && { interested_course: courseName }),
            },
            { new: true }
        );

        if (lead) {
            await AnalyticsEvent.create({
                event_type: 'enrollment',
                phone_number: phoneNumber,
                lead_id: lead._id,
                data: { course: courseName },
            });
        }

        return lead;
    }

    // ─── Get dashboard stats ──────────────────────────
    async getDashboardStats() {
        const [totalLeads, hotLeads, warmLeads, coldLeads, enrolled, segments] = await Promise.all([
            Lead.countDocuments(),
            Lead.countDocuments({ lead_tag: 'hot' }),
            Lead.countDocuments({ lead_tag: 'warm' }),
            Lead.countDocuments({ lead_tag: 'cold' }),
            Lead.countDocuments({ enrolled: true }),
            Lead.aggregate([
                { $group: { _id: '$segment', count: { $sum: 1 } } },
            ]),
        ]);

        return {
            totalLeads,
            hotLeads,
            warmLeads,
            coldLeads,
            enrolled,
            conversionRate: totalLeads > 0 ? ((enrolled / totalLeads) * 100).toFixed(2) : 0,
            segments: segments.reduce((acc, s) => ({ ...acc, [s._id]: s.count }), {}),
        };
    }
}

export default new CRMEngine();
