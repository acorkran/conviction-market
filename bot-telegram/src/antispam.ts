/**
 * Anti-spam and flood protection module for Verum Telegram Bot
 */

// ============ Spam Content Patterns ============

// Spam signals with weights - need multiple signals to trigger ban
interface SpamSignal {
  pattern: RegExp;
  weight: number;
  name: string;
}

const SPAM_SIGNALS: SpamSignal[] = [
  // High-confidence signals (weight 3) - almost always spam
  { pattern: /i'?m a[n]? (?:ai|web3|blockchain|mobile|fullstack|full.?stack|backend|frontend|software|smart contract).*developer/i, weight: 3, name: 'dev_intro' },
  { pattern: /\d+ years of (?:hands.?on |professional )?experience/i, weight: 3, name: 'years_exp' },
  { pattern: /(?:my expertise|i specialize in|my skills include)/i, weight: 3, name: 'expertise' },
  { pattern: /(?:hire me|dm me for work|contact me for)/i, weight: 3, name: 'hire_me' },
  { pattern: /(?:check|see|view).*(?:portfolio|github|resume|cv)/i, weight: 3, name: 'portfolio' },
  { pattern: /(?:airdrop|giveaway|free.*token|whitelist spot)/i, weight: 3, name: 'airdrop' },
  { pattern: /(?:100x|1000x|guaranteed.*return|double your)/i, weight: 3, name: 'scam' },
  { pattern: /(?:i dm'?ed you|check your? dm|sent you a dm)/i, weight: 3, name: 'dm_spam' },

  // Medium signals (weight 2) - suspicious but need confirmation
  { pattern: /(?:let'?s talk|let'?s connect|reach out)$/i, weight: 2, name: 'cta_end' },
  { pattern: /(?:shipped|shipping) (?:real )?products/i, weight: 2, name: 'shipped' },
  { pattern: /production.?ready/i, weight: 2, name: 'production' },
  { pattern: /(?:measurable|proven) roi/i, weight: 2, name: 'roi' },
  { pattern: /(?:autonomous|multi.?agent).*(?:system|workflow)/i, weight: 2, name: 'agents' },
  { pattern: /(?:if you(?:'re| are) building|have a project idea)/i, weight: 2, name: 'soliciting' },
  { pattern: /(?:need a developer|looking for.*developer)/i, weight: 2, name: 'need_dev' },
  { pattern: /(?:we are|we're) (?:hiring|looking for)/i, weight: 2, name: 'hiring' },
  { pattern: /(?:job|role|position) (?:available|open)/i, weight: 2, name: 'job_post' },
  { pattern: /(?:apply now|join our team)/i, weight: 2, name: 'apply' },

  // Low signals (weight 1) - common in spam but also legitimate
  { pattern: /(?:langchain|crewai|autogen|gpt.?4)/i, weight: 1, name: 'ai_tools' },
  { pattern: /(?:next\.?js|fastapi|docker|aws)/i, weight: 1, name: 'tech_stack' },
  { pattern: /end.?to.?end/i, weight: 1, name: 'e2e' },
  { pattern: /(?:finance|healthcare|recruitment)/i, weight: 1, name: 'industries' },
];

// Instant ban patterns - single match = ban (obvious spam)
const INSTANT_BAN_PATTERNS: RegExp[] = [
  /(?:check|sent|sending).*(?:your? dm|private message|inbox)/i,
  /(?:invest.*now|limited.*offer|act.*fast|don'?t miss)/i,
  /(?:web3|blockchain|solidity).*(?:developer|dev).*(?:available|for hire|seeking)/i,
  /(?:developer|dev|engineer).*(?:available|for hire).*(?:work|project|opportunity)/i,
];

// Whitelist - if matched, never ban (legitimate questions about the project)
const WHITELIST_PATTERNS: RegExp[] = [
  /how do i/i,
  /what is/i,
  /what does/i,
  /what are/i,
  /can i/i,
  /can someone/i,
  /does anyone know/i,
  /is there/i,
  /where can/i,
  /when will/i,
  /why does/i,
  /having (?:trouble|issues?|problems?)/i,
  /not working/i,
  /help me/i,
  /verum/i,  // Talking about the project
  /bounty/i,  // Talking about bounties
  /polymarket/i,  // Talking about polymarket
];

// Minimum message length to check for spam (short messages are usually not spam ads)
const MIN_SPAM_LENGTH = 150;

// Threshold score to trigger ban
const SPAM_THRESHOLD = 4;

export interface SpamContentResult {
  isSpam: boolean;
  reason?: string;
  pattern?: string;
  score?: number;
}

/**
 * Check if message content is spam (developer ads, job spam, etc.)
 * Uses a scoring system - needs multiple spam signals to trigger
 */
export function checkContentSpam(text: string): SpamContentResult {
  // Short messages are almost never promotional spam
  if (text.length < MIN_SPAM_LENGTH) {
    return { isSpam: false };
  }

  // Check whitelist first - legitimate discussion about the project
  for (const pattern of WHITELIST_PATTERNS) {
    if (pattern.test(text)) {
      return { isSpam: false };
    }
  }

  // Check instant-ban patterns (obvious spam)
  for (const pattern of INSTANT_BAN_PATTERNS) {
    if (pattern.test(text)) {
      return {
        isSpam: true,
        reason: 'instant_ban',
        pattern: pattern.source.substring(0, 50),
      };
    }
  }

  // Calculate spam score from signals
  let score = 0;
  const matchedSignals: string[] = [];

  for (const signal of SPAM_SIGNALS) {
    if (signal.pattern.test(text)) {
      score += signal.weight;
      matchedSignals.push(signal.name);
    }
  }

  // Need to exceed threshold to be considered spam
  if (score >= SPAM_THRESHOLD) {
    return {
      isSpam: true,
      reason: 'content_spam',
      pattern: matchedSignals.join(', '),
      score,
    };
  }

  return { isSpam: false, score };
}

// ============ Configuration ============

export const ANTISPAM_CONFIG = {
  // Rate limiting for bot commands
  commandCooldown: 3000, // 3 seconds between commands per user
  commandBurstLimit: 5, // Max commands in burst window
  commandBurstWindow: 30000, // 30 second window for burst detection

  // Anti-flood settings
  floodMessageLimit: 5, // Messages within flood window triggers warning
  floodWindow: 5000, // 5 seconds
  floodMuteDuration: 300, // 5 minutes mute on flood (in seconds)

  // Media spam settings
  mediaLimit: 3, // Max media in window
  mediaWindow: 10000, // 10 seconds
  mediaTypes: ['animation', 'sticker', 'video', 'video_note', 'photo'],

  // Warning system
  maxWarnings: 3, // Warnings before auto-mute
  warningExpiry: 86400000, // 24 hours in ms

  // Exempt admins from anti-spam
  exemptAdmins: true,
};

// ============ Types ============

interface UserActivity {
  commands: number[]; // Timestamps of commands
  messages: number[]; // Timestamps of messages
  media: number[]; // Timestamps of media messages
  warnings: number; // Warning count
  lastWarning: number; // Timestamp of last warning
  muted: boolean;
  mutedUntil: number;
}

interface SpamCheckResult {
  isSpam: boolean;
  reason?: 'command_cooldown' | 'command_burst' | 'flood' | 'media_spam' | 'muted';
  action?: 'ignore' | 'warn' | 'mute' | 'delete';
  message?: string;
  muteDuration?: number;
}

// ============ State ============

const userActivity: Map<number, UserActivity> = new Map();
const adminCache: Map<number, Set<number>> = new Map(); // chatId -> Set of admin user IDs

// ============ Helpers ============

function getOrCreateActivity(userId: number): UserActivity {
  let activity = userActivity.get(userId);
  if (!activity) {
    activity = {
      commands: [],
      messages: [],
      media: [],
      warnings: 0,
      lastWarning: 0,
      muted: false,
      mutedUntil: 0,
    };
    userActivity.set(userId, activity);
  }
  return activity;
}

function cleanOldTimestamps(timestamps: number[], window: number): number[] {
  const cutoff = Date.now() - window;
  return timestamps.filter(t => t > cutoff);
}

// ============ Admin Check ============

export async function isAdmin(
  botToken: string,
  chatId: number,
  userId: number
): Promise<boolean> {
  // Check cache first
  const cachedAdmins = adminCache.get(chatId);
  if (cachedAdmins) {
    return cachedAdmins.has(userId);
  }

  try {
    const response = await fetch(
      `https://api.telegram.org/bot${botToken}/getChatAdministrators`,
      {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ chat_id: chatId }),
      }
    );

    const data = await response.json() as { ok: boolean; result?: Array<{ user: { id: number } }> };

    if (data.ok && data.result) {
      const adminIds = new Set(data.result.map(admin => admin.user.id));
      adminCache.set(chatId, adminIds);

      // Cache expires after 5 minutes
      setTimeout(() => adminCache.delete(chatId), 300000);

      return adminIds.has(userId);
    }
  } catch (error) {
    console.error('Error checking admin status:', error);
  }

  return false;
}

// ============ Spam Checks ============

export function checkCommandSpam(userId: number): SpamCheckResult {
  const activity = getOrCreateActivity(userId);
  const now = Date.now();

  // Check if user is muted
  if (activity.muted && activity.mutedUntil > now) {
    return {
      isSpam: true,
      reason: 'muted',
      action: 'ignore',
      message: `You are muted for ${Math.ceil((activity.mutedUntil - now) / 60000)} more minutes.`,
    };
  } else if (activity.muted) {
    // Mute expired
    activity.muted = false;
  }

  // Clean old timestamps
  activity.commands = cleanOldTimestamps(activity.commands, ANTISPAM_CONFIG.commandBurstWindow);

  // Check cooldown (last command too recent)
  if (activity.commands.length > 0) {
    const lastCommand = activity.commands[activity.commands.length - 1];
    if (now - lastCommand < ANTISPAM_CONFIG.commandCooldown) {
      return {
        isSpam: true,
        reason: 'command_cooldown',
        action: 'ignore',
      };
    }
  }

  // Check burst limit
  if (activity.commands.length >= ANTISPAM_CONFIG.commandBurstLimit) {
    activity.warnings++;
    activity.lastWarning = now;

    if (activity.warnings >= ANTISPAM_CONFIG.maxWarnings) {
      activity.muted = true;
      activity.mutedUntil = now + ANTISPAM_CONFIG.floodMuteDuration * 1000;
      return {
        isSpam: true,
        reason: 'command_burst',
        action: 'mute',
        message: `You have been muted for ${ANTISPAM_CONFIG.floodMuteDuration / 60} minutes for command spam.`,
        muteDuration: ANTISPAM_CONFIG.floodMuteDuration,
      };
    }

    return {
      isSpam: true,
      reason: 'command_burst',
      action: 'warn',
      message: `Slow down! Warning ${activity.warnings}/${ANTISPAM_CONFIG.maxWarnings}`,
    };
  }

  // Record this command
  activity.commands.push(now);
  return { isSpam: false };
}

export function checkMessageFlood(userId: number): SpamCheckResult {
  const activity = getOrCreateActivity(userId);
  const now = Date.now();

  // Check if user is muted
  if (activity.muted && activity.mutedUntil > now) {
    return {
      isSpam: true,
      reason: 'muted',
      action: 'ignore',
    };
  }

  // Clean old timestamps
  activity.messages = cleanOldTimestamps(activity.messages, ANTISPAM_CONFIG.floodWindow);

  // Check flood
  if (activity.messages.length >= ANTISPAM_CONFIG.floodMessageLimit) {
    activity.warnings++;
    activity.lastWarning = now;

    if (activity.warnings >= ANTISPAM_CONFIG.maxWarnings) {
      activity.muted = true;
      activity.mutedUntil = now + ANTISPAM_CONFIG.floodMuteDuration * 1000;
      return {
        isSpam: true,
        reason: 'flood',
        action: 'mute',
        message: `You have been muted for ${ANTISPAM_CONFIG.floodMuteDuration / 60} minutes for flooding.`,
        muteDuration: ANTISPAM_CONFIG.floodMuteDuration,
      };
    }

    return {
      isSpam: true,
      reason: 'flood',
      action: 'warn',
      message: `Slow down! You're sending messages too fast. Warning ${activity.warnings}/${ANTISPAM_CONFIG.maxWarnings}`,
    };
  }

  // Record this message
  activity.messages.push(now);
  return { isSpam: false };
}

export function checkMediaSpam(userId: number): SpamCheckResult {
  const activity = getOrCreateActivity(userId);
  const now = Date.now();

  // Check if user is muted
  if (activity.muted && activity.mutedUntil > now) {
    return {
      isSpam: true,
      reason: 'muted',
      action: 'delete',
    };
  }

  // Clean old timestamps
  activity.media = cleanOldTimestamps(activity.media, ANTISPAM_CONFIG.mediaWindow);

  // Check media spam
  if (activity.media.length >= ANTISPAM_CONFIG.mediaLimit) {
    activity.warnings++;
    activity.lastWarning = now;

    if (activity.warnings >= ANTISPAM_CONFIG.maxWarnings) {
      activity.muted = true;
      activity.mutedUntil = now + ANTISPAM_CONFIG.floodMuteDuration * 1000;
      return {
        isSpam: true,
        reason: 'media_spam',
        action: 'mute',
        message: `You have been muted for ${ANTISPAM_CONFIG.floodMuteDuration / 60} minutes for media spam.`,
        muteDuration: ANTISPAM_CONFIG.floodMuteDuration,
      };
    }

    return {
      isSpam: true,
      reason: 'media_spam',
      action: 'warn',
      message: `Stop spamming media! Warning ${activity.warnings}/${ANTISPAM_CONFIG.maxWarnings}`,
    };
  }

  // Record this media
  activity.media.push(now);
  return { isSpam: false };
}

// ============ Admin Actions ============

export function warnUser(userId: number): { warnings: number; shouldMute: boolean } {
  const activity = getOrCreateActivity(userId);
  activity.warnings++;
  activity.lastWarning = Date.now();

  const shouldMute = activity.warnings >= ANTISPAM_CONFIG.maxWarnings;

  if (shouldMute) {
    activity.muted = true;
    activity.mutedUntil = Date.now() + ANTISPAM_CONFIG.floodMuteDuration * 1000;
  }

  return { warnings: activity.warnings, shouldMute };
}

export function unwarnUser(userId: number): number {
  const activity = getOrCreateActivity(userId);
  if (activity.warnings > 0) {
    activity.warnings--;
  }
  return activity.warnings;
}

export function muteUser(userId: number, durationSeconds: number): void {
  const activity = getOrCreateActivity(userId);
  activity.muted = true;
  activity.mutedUntil = Date.now() + durationSeconds * 1000;
}

export function unmuteUser(userId: number): void {
  const activity = getOrCreateActivity(userId);
  activity.muted = false;
  activity.mutedUntil = 0;
}

export function getUserWarnings(userId: number): number {
  const activity = userActivity.get(userId);
  return activity?.warnings ?? 0;
}

export function resetUserWarnings(userId: number): void {
  const activity = userActivity.get(userId);
  if (activity) {
    activity.warnings = 0;
  }
}

export function isUserMuted(userId: number): boolean {
  const activity = userActivity.get(userId);
  if (!activity) return false;
  if (activity.muted && activity.mutedUntil > Date.now()) {
    return true;
  }
  return false;
}

// ============ Cleanup ============

// Periodically clean up old user data
setInterval(() => {
  const now = Date.now();
  const expiryTime = 3600000; // 1 hour of inactivity

  for (const [userId, activity] of userActivity.entries()) {
    const lastActivity = Math.max(
      activity.commands[activity.commands.length - 1] || 0,
      activity.messages[activity.messages.length - 1] || 0,
      activity.media[activity.media.length - 1] || 0
    );

    // Clean up inactive users with no warnings
    if (now - lastActivity > expiryTime && activity.warnings === 0 && !activity.muted) {
      userActivity.delete(userId);
    }

    // Reset warnings after expiry
    if (activity.warnings > 0 && now - activity.lastWarning > ANTISPAM_CONFIG.warningExpiry) {
      activity.warnings = 0;
    }
  }
}, 600000); // Run every 10 minutes
