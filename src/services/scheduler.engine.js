// ============================================
// WeLe EdTech - Scheduler Engine
// Automated reminders, follow-ups, and nurture
// ============================================
import cron from 'node-cron';
import ScheduledEvent from '../models/ScheduledEvent.js';
import Lead from '../models/Lead.js';
import whatsappService from './whatsapp.service.js';
import facebookService from './facebook.service.js';
import enrollmentSyncService from './enrollment.sync.service.js';
import googleSheetsService from './google.sheets.service.js';
import logger from '../utils/logger.js';

class SchedulerEngine {
    constructor() {
        this.jobs = [];
    }

    // ─── Start the scheduler ──────────────────────────
    start() {
        // Process pending events every minute
        this.jobs.push(
            cron.schedule('* * * * *', () => this.processScheduledEvents())
        );

        // [Disabled] Process follow-ups every 15 minutes
        // this.jobs.push(
        //     cron.schedule('*/15 * * * *', () => this.processFollowUps())
        // );

        // Process sales funnel nurturing every hour
        this.jobs.push(
            cron.schedule('0 * * * *', () => this.processFunnelNurturing())
        );

        // Daily analytics summary at 9 AM IST (3:30 AM UTC)
        this.jobs.push(
            cron.schedule('30 3 * * *', () => this.sendDailySummary())
        );
        
        // AUTO-SYNC Meta Comments every 15 minutes
        this.jobs.push(
            cron.schedule('*/15 * * * *', () => {
                facebookService.syncComments('all').catch(err => {
                    logger.error('❌ Auto-Sync failed', { error: err.message });
                });
            })
        );

        // AUTO-SYNC Enrollments every 15 minutes
        this.jobs.push(
            cron.schedule('*/15 * * * *', () => {
                enrollmentSyncService.syncEnrollments();
            })
        );

        // AUTO-SYNC Google Sheet (Insta Ad Leads) every 2 minutes
        this.jobs.push(
            cron.schedule('*/2 * * * *', () => {
                googleSheetsService.syncLeads().catch(err => {
                    logger.error('❌ Google Sheets sync failed', { error: err.message });
                });
            })
        );

        logger.info('⏰ Scheduler engine started');
    }

    // ─── Process all pending scheduled events ─────────
    async processScheduledEvents() {
        try {
            const now = new Date();
            const events = await ScheduledEvent.find({
                status: 'pending',
                scheduled_at: { $lte: now },
            }).limit(50).sort({ scheduled_at: 1 });

            for (const event of events) {
                try {
                    await this.executeEvent(event);
                } catch (err) {
                    logger.error('❌ Event execution failed', { eventId: event._id, error: err.message });
                    event.retry_count += 1;
                    if (event.retry_count >= event.max_retries) {
                        event.status = 'failed';
                        event.error = err.message;
                    }
                    await event.save();
                }
            }
        } catch (err) {
            logger.error('❌ processScheduledEvents failed', { error: err.message });
        }
    }

    // ─── Execute a single event ───────────────────────
    async executeEvent(event) {
        logger.info('📤 Executing scheduled event', { type: event.type, phone: event.phone_number });

        if (event.template_name) {
            await whatsappService.sendTemplate(
                event.phone_number,
                event.template_name,
                'en_US',
                event.template_params ? [event.template_params] : []
            );
        } else if (event.message_text) {
            await whatsappService.sendText(event.phone_number, event.message_text);
        }

        event.status = 'sent';
        event.executed_at = new Date();
        await event.save();
        logger.info('✅ Scheduled event executed', { type: event.type, phone: event.phone_number });
    }

    // ─── Schedule masterclass reminders ───────────────
    async scheduleMasterclassReminders(phoneNumber, masterclassName, masterclassTime) {
        const reminders = [
            { hours: 48, stage: 'T-48h', message: `⏰ Reminder: "${masterclassName}" is in 2 days!\n\nDon't miss this free masterclass. Mark your calendar! 📅\n\n🕐 ${masterclassTime.toLocaleString('en-IN')}` },
            { hours: 24, stage: 'T-24h', message: `🔔 Tomorrow Alert: "${masterclassName}" is tomorrow!\n\nGet ready for an amazing learning session. Make sure you have a stable internet connection. 💻` },
            { hours: 5, stage: 'T-5h', message: `⚡ "${masterclassName}" starts in 5 hours!\n\nPrepare your questions - our expert instructor loves interactive sessions! 🎯` },
            { hours: 1, stage: 'T-1h', message: `🚀 "${masterclassName}" starts in 1 HOUR!\n\nJoin link will be shared shortly. Get ready! 🎓` },
            { hours: 0, stage: 'LIVE', message: `🔴 LIVE NOW: "${masterclassName}" has started!\n\nJoin now 👉 [Link]\n\nDon't miss this opportunity! 🌟` },
        ];

        const events = [];
        for (const reminder of reminders) {
            const scheduledAt = new Date(masterclassTime.getTime() - (reminder.hours * 60 * 60 * 1000));

            if (scheduledAt > new Date()) {
                const event = await ScheduledEvent.create({
                    type: 'masterclass_reminder',
                    phone_number: phoneNumber,
                    message_text: reminder.message,
                    scheduled_at: scheduledAt,
                    event_name: masterclassName,
                    reminder_stage: reminder.stage,
                });
                events.push(event);
            }
        }

        logger.info('📅 Masterclass reminders scheduled', { phone: phoneNumber, count: events.length });
        return events;
    }

    // ─── Schedule payment reminder ────────────────────
    async schedulePaymentReminder(phoneNumber, courseName, dueDate) {
        const reminders = [
            { hours: 48, message: `💳 Payment Reminder\n\nYour enrollment for "${courseName}" is pending.\n\nComplete your payment before ${dueDate.toLocaleDateString('en-IN')} to secure your seat!\n\n💡 EMI options available starting ₹2,999/month.` },
            { hours: 24, message: `⏰ Last Day Reminder!\n\nYour seat for "${courseName}" expires tomorrow.\n\nDon't miss out — complete your payment now to lock in your batch! 🎯` },
        ];

        for (const reminder of reminders) {
            const scheduledAt = new Date(dueDate.getTime() - (reminder.hours * 60 * 60 * 1000));
            if (scheduledAt > new Date()) {
                await ScheduledEvent.create({
                    type: 'payment_reminder',
                    phone_number: phoneNumber,
                    message_text: reminder.message,
                    scheduled_at: scheduledAt,
                    event_name: courseName,
                });
            }
        }
    }

    // ─── Schedule follow-up ───────────────────────────
    async scheduleFollowUp(phoneNumber, reason, delayHours = 24) {
        const scheduledAt = new Date(Date.now() + (delayHours * 60 * 60 * 1000));

        await ScheduledEvent.create({
            type: 'follow_up',
            phone_number: phoneNumber,
            message_text: this._getFollowUpMessage(reason),
            scheduled_at: scheduledAt,
        });

        await Lead.updateOne(
            { phone_number: phoneNumber },
            { follow_up_date: scheduledAt, follow_up_reason: reason }
        );

        logger.info('📋 Follow-up scheduled', { phone: phoneNumber, reason, scheduledAt });
    }

    // ─── Process follow-ups from CRM ──────────────────
    async processFollowUps() {
        try {
            const leads = await Lead.find({
                follow_up_date: { $lte: new Date() },
                enrolled: false,
                lead_tag: { $ne: 'lost' },
            }).limit(20);

            for (const lead of leads) {
                try {
                    const message = this._getFollowUpMessage(lead.follow_up_reason, lead);
                    await whatsappService.sendText(lead.phone_number, message);

                    lead.follow_up_date = null;
                    lead.follow_up_reason = '';
                    lead.last_interaction = new Date();
                    await lead.save();

                    logger.info('📤 Follow-up sent', { phone: lead.phone_number });
                } catch (err) {
                    logger.error('❌ Follow-up failed', { phone: lead.phone_number, error: err.message });
                }
            }
        } catch (err) {
            logger.error('❌ processFollowUps failed', { error: err.message });
        }
    }

    // ─── Sales funnel nurturing ───────────────────────
    async processFunnelNurturing() {
        try {
            const leads = await Lead.find({
                enrolled: false,
                lead_tag: { $ne: 'lost' },
                funnel_stage: { $in: ['awareness', 'interest', 'consideration'] },
            });

            for (const lead of leads) {
                const daysSinceCreation = Math.floor(
                    (Date.now() - lead.first_interaction.getTime()) / (1000 * 60 * 60 * 24)
                );

                // Check if we need to send a funnel message
                if (daysSinceCreation !== lead.funnel_day) {
                    const message = this._getFunnelMessage(daysSinceCreation, lead);
                    if (message) {
                        try {
                            await whatsappService.sendText(lead.phone_number, message);
                            lead.funnel_day = daysSinceCreation;
                            await lead.save();
                            logger.info('🔄 Funnel message sent', { phone: lead.phone_number, day: daysSinceCreation });
                        } catch (err) {
                            logger.debug('Funnel message skipped', { phone: lead.phone_number, error: err.message });
                        }
                    }
                }
            }
        } catch (err) {
            logger.error('❌ processFunnelNurturing failed', { error: err.message });
        }
    }

    // ─── Funnel messages ──────────────────────────────
    _getFunnelMessage(day, lead) {
        const name = lead.name || 'there';
        const funnelMessages = {
            0: `👋 Welcome to WeLe, ${name}!\n\nWe're thrilled to have you here. At WeLe, we help professionals and students accelerate their careers with industry-relevant courses.\n\n🎯 What career goal are you working toward?\n\nReply and I'll create a personalized learning path for you! 🚀`,

            2: `🗺️ Hey ${name}! Here's your personalized Career Roadmap:\n\n📍 Step 1: Identify your target role\n📍 Step 2: Build foundational skills\n📍 Step 3: Work on real projects\n📍 Step 4: Get certified\n📍 Step 5: Crack interviews with our placement support\n\n💡 Want me to suggest the best course for your goals?\n\nReply with your dream job role! 🎯`,

            4: `🎓 Free Masterclass Alert, ${name}!\n\nWe're hosting an exclusive masterclass this week:\n\n📌 Topic: "How to Land Your Dream Tech Job in 2025"\n🕐 Duration: 90 minutes\n💰 Price: FREE!\n\n🎁 Bonus: Free career assessment for attendees\n\nWant to register? Reply YES! 🙋`,

            6: `🔥 Special Offer for You, ${name}!\n\n🎉 Exclusive enrollment discount:\n✅ Save up to 30% on enrollment\n✅ Free mentorship sessions\n✅ Extended placement support\n\n⏰ Offer valid for the next 48 hours only!\n\nReply ENROLL to grab this opportunity! 💪`,

            8: `⏰ Final Reminder, ${name}!\n\nThe special enrollment offer expires TODAY.\n\n🎯 1000+ students have already enrolled\n📈 Average salary hike: 45%\n🏢 Top recruiters: TCS, Infosys, Wipro, and more\n\nDon't miss out on transforming your career!\n\nReply NOW to enroll or CALL to speak with our counselor 📞`,
        };

        return funnelMessages[day] || null;
    }

    _getFollowUpMessage(reason, lead = {}) {
        const name = lead.name || 'there';
        const messages = {
            hot_lead: `Hi ${name}! 👋\n\nJust checking in — you showed great interest in our courses. Have you had a chance to think about enrolling?\n\nI'm here to answer any questions. The next batch starts soon! 🚀`,
            objection_cost: `Hi ${name}! 💡\n\nI wanted to share that we've launched flexible EMI options starting at just ₹2,999/month.\n\nPlus, with our 100% placement support, the ROI is incredible — our students see an average 45% salary hike! 📈\n\nWant me to walk you through the payment plan?`,
            objection_time: `Hi ${name}! ⏰\n\nI understand timing is important. Our weekend batches are perfect for working professionals — just 6-8 hours per week!\n\nShall I share the upcoming batch schedule?`,
            general: `Hi ${name}! 👋\n\nIt's been a while since we chatted. At WeLe, we have some exciting new courses and masterclasses coming up.\n\nWould you like to know what's new? 🌟`,
        };
        return messages[reason] || messages.general;
    }

    // ─── Send daily summary to admin ──────────────────
    async sendDailySummary() {
        try {
            const today = new Date();
            today.setHours(0, 0, 0, 0);

            const [newLeads, hotLeads, totalMessages] = await Promise.all([
                Lead.countDocuments({ createdAt: { $gte: today } }),
                Lead.countDocuments({ lead_tag: 'hot', enrolled: false }),
                Lead.countDocuments({ last_interaction: { $gte: today } }),
            ]);

            const summary = `📊 WeLe Daily Summary\n\n📅 ${new Date().toLocaleDateString('en-IN')}\n\n🆕 New Leads: ${newLeads}\n🔥 Hot Leads: ${hotLeads}\n💬 Active Conversations: ${totalMessages}\n\nReply DASHBOARD for detailed analytics.`;

            await whatsappService.sendText(process.env.ADMIN_PHONE, summary);
            logger.info('📊 Daily summary sent to admin');
        } catch (err) {
            logger.error('❌ Daily summary failed', { error: err.message });
        }
    }

    // ─── Stop all jobs ────────────────────────────────
    stop() {
        this.jobs.forEach(job => job.stop());
        logger.info('⏰ Scheduler engine stopped');
    }
}

export default new SchedulerEngine();
