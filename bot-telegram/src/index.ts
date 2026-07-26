import 'dotenv/config';
import { createPublicClient, http, parseAbiItem, formatUnits, type Address, type Log } from 'viem';
import { polygonAmoy } from 'viem/chains';
import { findMatchingFAQs, generateFAQList, getFAQsByCategory, type FAQEntry } from './faq.js';
import {
  checkCommandSpam,
  checkMediaSpam,
  checkContentSpam,
  isAdmin,
  warnUser,
  unwarnUser,
  muteUser,
  unmuteUser,
  getUserWarnings,
  resetUserWarnings,
  isUserMuted,
  ANTISPAM_CONFIG,
} from './antispam.js';

// ============ Configuration ============

const TELEGRAM_BOT_TOKEN = process.env.TELEGRAM_BOT_TOKEN;
const TELEGRAM_CHAT_ID = process.env.TELEGRAM_CHAT_ID;
const TELEGRAM_GROUP_ID = process.env.TELEGRAM_GROUP_ID; // Optional: separate group for FAQ bot
const RPC_URL = process.env.RPC_URL || 'https://rpc-amoy.polygon.technology';
const CONTRACT_ADDRESS = (process.env.CONTRACT_ADDRESS || '0x2Eec6C230420Db93e0843Be603b5EbcB89F261d9') as Address;
const VERUM_BASE_URL = process.env.VERUM_BASE_URL || 'https://app.verum.cx';
const ENABLE_FAQ_BOT = process.env.ENABLE_FAQ_BOT !== 'false'; // Enabled by default
const ENABLE_EVENT_WATCHING = process.env.ENABLE_EVENT_WATCHING === 'true'; // Disabled by default (RPC issues)

// ============ Validation ============

if (!TELEGRAM_BOT_TOKEN) {
  console.error('ERROR: TELEGRAM_BOT_TOKEN environment variable is required');
  console.error('Get your bot token from @BotFather on Telegram');
  process.exit(1);
}

if (!TELEGRAM_CHAT_ID) {
  console.error('ERROR: TELEGRAM_CHAT_ID environment variable is required');
  console.error('Use @userinfobot to get your channel/group chat ID');
  process.exit(1);
}

// ============ ABI Events ============

const BOUNTY_CREATED_EVENT = parseAbiItem(
  'event BountyCreated(uint256 indexed bountyId, address indexed sponsor, address indexed adapter, uint256 bountyAmount, uint8 bountyType)'
);

const BOUNTY_ACCEPTED_EVENT = parseAbiItem(
  'event BountyAccepted(uint256 indexed bountyId, address indexed expressor, uint64 acceptedAt, uint256 priorBalance)'
);

const BOUNTY_COMPLETED_EVENT = parseAbiItem(
  'event BountyCompleted(uint256 indexed bountyId, address indexed expressor, uint256 payout, uint256 fee)'
);

const BOUNTY_EXPIRED_EVENT = parseAbiItem(
  'event BountyExpired(uint256 indexed bountyId)'
);

const BOUNTY_CANCELLED_EVENT = parseAbiItem(
  'event BountyCancelled(uint256 indexed bountyId)'
);

// ============ Types ============

interface TelegramUser {
  id: number;
  first_name: string;
  last_name?: string;
  username?: string;
}

interface TelegramChat {
  id: number;
  type: 'private' | 'group' | 'supergroup' | 'channel';
  title?: string;
  username?: string;
}

interface TelegramMessage {
  message_id: number;
  from?: TelegramUser;
  chat: TelegramChat;
  date: number;
  text?: string;
  entities?: Array<{
    type: string;
    offset: number;
    length: number;
  }>;
  reply_to_message?: TelegramMessage;
  // Media types for spam detection
  animation?: object; // GIF
  sticker?: object;
  video?: object;
  video_note?: object;
  photo?: object[];
}

interface TelegramUpdate {
  update_id: number;
  message?: TelegramMessage;
}

interface TelegramResponse<T = unknown> {
  ok: boolean;
  result?: T;
  description?: string;
}

// ============ Helpers ============

function formatAddress(address: string): string {
  return `${address.slice(0, 6)}...${address.slice(-4)}`;
}

function formatUSDC(amount: bigint): string {
  return `$${formatUnits(amount, 6)} USDC`;
}

function getBountyTypeName(bountyType: number): string {
  return bountyType === 0 ? 'New Position' : 'Holding';
}

function escapeHtml(text: string): string {
  return text
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;');
}

function getUserDisplayName(user?: TelegramUser): string {
  if (!user) return 'Unknown';
  if (user.username) return `@${user.username}`;
  return user.first_name + (user.last_name ? ` ${user.last_name}` : '');
}

// Emoji constants
const EMOJI = {
  NEW: '🆕',
  ACCEPTED: '🤝',
  COMPLETED: '✅',
  EXPIRED: '⏰',
  CANCELLED: '❌',
  MONEY: '💰',
  LINK: '🔗',
  USER: '👤',
  INFO: 'ℹ️',
  CLOCK: '🕐',
  ROBOT: '🤖',
  HELP: '❓',
  BOOK: '📚',
  WARN: '⚠️',
};

// ============ Telegram API ============

async function sendTelegramMessage(
  chatId: string | number,
  text: string,
  options: {
    replyToMessageId?: number;
    disablePreview?: boolean;
  } = {}
): Promise<boolean> {
  const url = `https://api.telegram.org/bot${TELEGRAM_BOT_TOKEN}/sendMessage`;

  const payload: Record<string, unknown> = {
    chat_id: chatId,
    text,
    parse_mode: 'HTML',
    disable_web_page_preview: options.disablePreview ?? true,
  };

  if (options.replyToMessageId) {
    payload.reply_to_message_id = options.replyToMessageId;
  }

  try {
    const response = await fetch(url, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload),
    });

    const data = (await response.json()) as TelegramResponse;

    if (!data.ok) {
      console.error(`Telegram API error: ${data.description}`);
      return false;
    }
    return true;
  } catch (error) {
    console.error('Failed to send Telegram message:', error);
    return false;
  }
}

async function restrictChatMember(
  chatId: number,
  userId: number,
  untilDate: number,
  permissions: { can_send_messages: boolean }
): Promise<boolean> {
  const url = `https://api.telegram.org/bot${TELEGRAM_BOT_TOKEN}/restrictChatMember`;

  try {
    const response = await fetch(url, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        chat_id: chatId,
        user_id: userId,
        until_date: untilDate,
        permissions,
      }),
    });

    const data = (await response.json()) as TelegramResponse;
    return data.ok;
  } catch (error) {
    console.error('Failed to restrict user:', error);
    return false;
  }
}

async function banChatMember(chatId: number, userId: number): Promise<boolean> {
  const url = `https://api.telegram.org/bot${TELEGRAM_BOT_TOKEN}/banChatMember`;

  try {
    const response = await fetch(url, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ chat_id: chatId, user_id: userId }),
    });

    const data = (await response.json()) as TelegramResponse;
    return data.ok;
  } catch (error) {
    console.error('Failed to ban user:', error);
    return false;
  }
}

async function unbanChatMember(chatId: number, userId: number): Promise<boolean> {
  const url = `https://api.telegram.org/bot${TELEGRAM_BOT_TOKEN}/unbanChatMember`;

  try {
    const response = await fetch(url, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ chat_id: chatId, user_id: userId, only_if_banned: true }),
    });

    const data = (await response.json()) as TelegramResponse;
    return data.ok;
  } catch (error) {
    console.error('Failed to unban user:', error);
    return false;
  }
}

async function deleteMessage(chatId: number, messageId: number): Promise<boolean> {
  const url = `https://api.telegram.org/bot${TELEGRAM_BOT_TOKEN}/deleteMessage`;

  try {
    const response = await fetch(url, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ chat_id: chatId, message_id: messageId }),
    });

    const data = (await response.json()) as TelegramResponse;
    return data.ok;
  } catch (error) {
    console.error('Failed to delete message:', error);
    return false;
  }
}

async function getUpdates(offset?: number): Promise<TelegramUpdate[]> {
  const url = `https://api.telegram.org/bot${TELEGRAM_BOT_TOKEN}/getUpdates`;

  const payload: Record<string, unknown> = {
    timeout: 30, // Long polling
    allowed_updates: ['message'],
  };

  if (offset !== undefined) {
    payload.offset = offset;
  }

  try {
    const response = await fetch(url, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload),
    });

    const data = (await response.json()) as TelegramResponse<TelegramUpdate[]>;

    if (!data.ok) {
      console.error(`Telegram getUpdates error: ${data.description}`);
      return [];
    }

    return data.result || [];
  } catch (error) {
    console.error('Failed to get updates:', error);
    return [];
  }
}

// ============ Command Handlers ============

async function handleStartCommand(message: TelegramMessage): Promise<void> {
  const response = `
${EMOJI.ROBOT} <b>Welcome to Verum Bot!</b>

I can help you learn about Verum, the conviction market for prediction markets.

<b>Commands:</b>
!help - Show this help message
!faq - List all frequently asked questions

<b>Ask me anything!</b>
Just type your question and I'll try to answer it. For example:
• "What is Verum?"
• "How do I claim a bounty?"
• "What are Verum Points?"

${EMOJI.LINK} <a href="${VERUM_BASE_URL}">Open Verum App</a>
`.trim();

  await sendTelegramMessage(message.chat.id, response, {
    replyToMessageId: message.message_id,
  });
}

async function handleHelpCommand(message: TelegramMessage): Promise<void> {
  const response = `
${EMOJI.HELP} <b>Verum Bot Help</b>

<b>Commands:</b>
!help - Show this help
!faq - List all FAQs
!faq general - General questions
!faq bounties - Bounty questions
!faq tokenomics - Points & fees
!faq technical - Technical details
!faq security - Security info

<b>Admin Commands:</b>
!warn - Warn a user (reply to message)
!unwarn - Remove warning (reply to message)
!mute [mins] - Mute user (default 5 min)
!unmute - Unmute user
!ban - Ban user
!unban - Unban user

<b>Ask Questions:</b>
Just type your question naturally!
• "What is Verum?"
• "How do fees work?"
• "Is Verum safe?"

<b>Quick Links:</b>
🌐 App: app.verum.cx
📖 Docs: docs.verum.cx
🐦 Twitter: @verumprotocol
`.trim();

  await sendTelegramMessage(message.chat.id, response, {
    replyToMessageId: message.message_id,
  });
}

async function handleFaqCommand(message: TelegramMessage, category?: string): Promise<void> {
  let response: string;

  if (category) {
    const validCategories = ['general', 'bounties', 'tokenomics', 'technical', 'security'];
    const normalizedCategory = category.toLowerCase() as FAQEntry['category'];

    if (!validCategories.includes(normalizedCategory)) {
      response = `${EMOJI.WARN} Invalid category. Use: ${validCategories.join(', ')}`;
    } else {
      const faqs = getFAQsByCategory(normalizedCategory);
      const categoryEmoji: Record<string, string> = {
        general: '📖',
        bounties: '🎯',
        tokenomics: '💰',
        technical: '🔧',
        security: '🔒',
      };

      response = `${categoryEmoji[normalizedCategory]} <b>${normalizedCategory.charAt(0).toUpperCase() + normalizedCategory.slice(1)} FAQs</b>\n\n`;

      for (const faq of faqs) {
        response += `<b>Q: ${faq.question}</b>\n${faq.answer}\n\n`;
      }

      response += `<i>Ask any question and I'll try to help!</i>`;
    }
  } else {
    response = generateFAQList();
  }

  await sendTelegramMessage(message.chat.id, response, {
    replyToMessageId: message.message_id,
  });
}

// ============ Admin Commands ============

async function handleWarnCommand(message: TelegramMessage): Promise<void> {
  if (!message.from) return;

  // Check if user is admin
  const userIsAdmin = await isAdmin(TELEGRAM_BOT_TOKEN!, message.chat.id, message.from.id);
  if (!userIsAdmin) {
    await sendTelegramMessage(message.chat.id, `${EMOJI.WARN} Only admins can use this command.`, {
      replyToMessageId: message.message_id,
    });
    return;
  }

  // Get target user from reply
  if (!message.reply_to_message?.from) {
    await sendTelegramMessage(message.chat.id, `${EMOJI.WARN} Reply to a message to warn that user.`, {
      replyToMessageId: message.message_id,
    });
    return;
  }

  const targetUser = message.reply_to_message.from;

  // Can't warn admins
  const targetIsAdmin = await isAdmin(TELEGRAM_BOT_TOKEN!, message.chat.id, targetUser.id);
  if (targetIsAdmin) {
    await sendTelegramMessage(message.chat.id, `${EMOJI.WARN} Cannot warn an admin.`, {
      replyToMessageId: message.message_id,
    });
    return;
  }

  const { warnings, shouldMute } = warnUser(targetUser.id);
  const targetName = getUserDisplayName(targetUser);

  if (shouldMute) {
    // Actually mute them in Telegram
    const muteDuration = ANTISPAM_CONFIG.floodMuteDuration;
    const untilDate = Math.floor(Date.now() / 1000) + muteDuration;
    await restrictChatMember(message.chat.id, targetUser.id, untilDate, { can_send_messages: false });

    await sendTelegramMessage(message.chat.id,
      `${EMOJI.WARN} <b>${escapeHtml(targetName)}</b> has been warned (${warnings}/${ANTISPAM_CONFIG.maxWarnings}) and muted for ${muteDuration / 60} minutes.`,
      { replyToMessageId: message.message_id }
    );
  } else {
    await sendTelegramMessage(message.chat.id,
      `${EMOJI.WARN} <b>${escapeHtml(targetName)}</b> has been warned. (${warnings}/${ANTISPAM_CONFIG.maxWarnings})`,
      { replyToMessageId: message.message_id }
    );
  }
}

async function handleUnwarnCommand(message: TelegramMessage): Promise<void> {
  if (!message.from) return;

  const userIsAdmin = await isAdmin(TELEGRAM_BOT_TOKEN!, message.chat.id, message.from.id);
  if (!userIsAdmin) {
    await sendTelegramMessage(message.chat.id, `${EMOJI.WARN} Only admins can use this command.`, {
      replyToMessageId: message.message_id,
    });
    return;
  }

  if (!message.reply_to_message?.from) {
    await sendTelegramMessage(message.chat.id, `${EMOJI.WARN} Reply to a message to unwarn that user.`, {
      replyToMessageId: message.message_id,
    });
    return;
  }

  const targetUser = message.reply_to_message.from;
  const warnings = unwarnUser(targetUser.id);
  const targetName = getUserDisplayName(targetUser);

  await sendTelegramMessage(message.chat.id,
    `${EMOJI.COMPLETED} Removed 1 warning from <b>${escapeHtml(targetName)}</b>. Current: ${warnings}/${ANTISPAM_CONFIG.maxWarnings}`,
    { replyToMessageId: message.message_id }
  );
}

async function handleMuteCommand(message: TelegramMessage, durationStr?: string): Promise<void> {
  if (!message.from) return;

  const userIsAdmin = await isAdmin(TELEGRAM_BOT_TOKEN!, message.chat.id, message.from.id);
  if (!userIsAdmin) {
    await sendTelegramMessage(message.chat.id, `${EMOJI.WARN} Only admins can use this command.`, {
      replyToMessageId: message.message_id,
    });
    return;
  }

  if (!message.reply_to_message?.from) {
    await sendTelegramMessage(message.chat.id, `${EMOJI.WARN} Reply to a message to mute that user.\nUsage: !mute [minutes]`, {
      replyToMessageId: message.message_id,
    });
    return;
  }

  const targetUser = message.reply_to_message.from;

  const targetIsAdmin = await isAdmin(TELEGRAM_BOT_TOKEN!, message.chat.id, targetUser.id);
  if (targetIsAdmin) {
    await sendTelegramMessage(message.chat.id, `${EMOJI.WARN} Cannot mute an admin.`, {
      replyToMessageId: message.message_id,
    });
    return;
  }

  // Parse duration (default 5 minutes)
  let durationMinutes = 5;
  if (durationStr) {
    const parsed = parseInt(durationStr, 10);
    if (!isNaN(parsed) && parsed > 0 && parsed <= 1440) { // Max 24 hours
      durationMinutes = parsed;
    }
  }

  const durationSeconds = durationMinutes * 60;
  const untilDate = Math.floor(Date.now() / 1000) + durationSeconds;

  muteUser(targetUser.id, durationSeconds);
  const success = await restrictChatMember(message.chat.id, targetUser.id, untilDate, { can_send_messages: false });

  const targetName = getUserDisplayName(targetUser);

  if (success) {
    await sendTelegramMessage(message.chat.id,
      `🔇 <b>${escapeHtml(targetName)}</b> has been muted for ${durationMinutes} minutes.`,
      { replyToMessageId: message.message_id }
    );
  } else {
    await sendTelegramMessage(message.chat.id,
      `${EMOJI.WARN} Failed to mute user. Make sure the bot has admin rights.`,
      { replyToMessageId: message.message_id }
    );
  }
}

async function handleUnmuteCommand(message: TelegramMessage): Promise<void> {
  if (!message.from) return;

  const userIsAdmin = await isAdmin(TELEGRAM_BOT_TOKEN!, message.chat.id, message.from.id);
  if (!userIsAdmin) {
    await sendTelegramMessage(message.chat.id, `${EMOJI.WARN} Only admins can use this command.`, {
      replyToMessageId: message.message_id,
    });
    return;
  }

  if (!message.reply_to_message?.from) {
    await sendTelegramMessage(message.chat.id, `${EMOJI.WARN} Reply to a message to unmute that user.`, {
      replyToMessageId: message.message_id,
    });
    return;
  }

  const targetUser = message.reply_to_message.from;
  unmuteUser(targetUser.id);

  // Restore permissions in Telegram
  const success = await restrictChatMember(message.chat.id, targetUser.id, 0, { can_send_messages: true });

  const targetName = getUserDisplayName(targetUser);

  if (success) {
    await sendTelegramMessage(message.chat.id,
      `🔊 <b>${escapeHtml(targetName)}</b> has been unmuted.`,
      { replyToMessageId: message.message_id }
    );
  } else {
    await sendTelegramMessage(message.chat.id,
      `${EMOJI.WARN} Failed to unmute user.`,
      { replyToMessageId: message.message_id }
    );
  }
}

async function handleBanCommand(message: TelegramMessage): Promise<void> {
  if (!message.from) return;

  const userIsAdmin = await isAdmin(TELEGRAM_BOT_TOKEN!, message.chat.id, message.from.id);
  if (!userIsAdmin) {
    await sendTelegramMessage(message.chat.id, `${EMOJI.WARN} Only admins can use this command.`, {
      replyToMessageId: message.message_id,
    });
    return;
  }

  if (!message.reply_to_message?.from) {
    await sendTelegramMessage(message.chat.id, `${EMOJI.WARN} Reply to a message to ban that user.`, {
      replyToMessageId: message.message_id,
    });
    return;
  }

  const targetUser = message.reply_to_message.from;

  const targetIsAdmin = await isAdmin(TELEGRAM_BOT_TOKEN!, message.chat.id, targetUser.id);
  if (targetIsAdmin) {
    await sendTelegramMessage(message.chat.id, `${EMOJI.WARN} Cannot ban an admin.`, {
      replyToMessageId: message.message_id,
    });
    return;
  }

  const success = await banChatMember(message.chat.id, targetUser.id);
  const targetName = getUserDisplayName(targetUser);

  if (success) {
    await sendTelegramMessage(message.chat.id,
      `🚫 <b>${escapeHtml(targetName)}</b> has been banned.`,
      { replyToMessageId: message.message_id }
    );
  } else {
    await sendTelegramMessage(message.chat.id,
      `${EMOJI.WARN} Failed to ban user. Make sure the bot has admin rights.`,
      { replyToMessageId: message.message_id }
    );
  }
}

async function handleUnbanCommand(message: TelegramMessage): Promise<void> {
  if (!message.from) return;

  const userIsAdmin = await isAdmin(TELEGRAM_BOT_TOKEN!, message.chat.id, message.from.id);
  if (!userIsAdmin) {
    await sendTelegramMessage(message.chat.id, `${EMOJI.WARN} Only admins can use this command.`, {
      replyToMessageId: message.message_id,
    });
    return;
  }

  if (!message.reply_to_message?.from) {
    await sendTelegramMessage(message.chat.id, `${EMOJI.WARN} Reply to a message to unban that user.`, {
      replyToMessageId: message.message_id,
    });
    return;
  }

  const targetUser = message.reply_to_message.from;
  const success = await unbanChatMember(message.chat.id, targetUser.id);
  const targetName = getUserDisplayName(targetUser);

  if (success) {
    await sendTelegramMessage(message.chat.id,
      `${EMOJI.COMPLETED} <b>${escapeHtml(targetName)}</b> has been unbanned.`,
      { replyToMessageId: message.message_id }
    );
  } else {
    await sendTelegramMessage(message.chat.id,
      `${EMOJI.WARN} Failed to unban user.`,
      { replyToMessageId: message.message_id }
    );
  }
}

// ============ FAQ Auto-Response ============

async function handleQuestion(message: TelegramMessage): Promise<boolean> {
  if (!message.text) return false;

  const text = message.text.trim();

  // Skip if it's a command
  if (text.startsWith('!') || text.startsWith('/')) return false;

  // Skip very short messages (likely not questions) - but allow short ones that end with ?
  if (text.length < 8 && !text.endsWith('?')) return false;

  // Check if it looks like a question (contains question words or ends with ?)
  const questionIndicators = [
    'what', 'how', 'why', 'when', 'where', 'who', 'which',
    'is', 'are', 'can', 'could', 'will', 'would', 'should',
    'does', 'do', '?', 'tell me', 'explain'
  ];

  const lowerText = text.toLowerCase();
  const looksLikeQuestion = questionIndicators.some(indicator =>
    lowerText.includes(indicator)
  );

  // Find matching FAQs first - if we get a strong match, respond even without question indicators
  const matches = findMatchingFAQs(text);

  // If no question indicators AND no FAQ matches, skip
  if (!looksLikeQuestion && matches.length === 0) return false;

  // If it doesn't look like a question but we have weak matches (score < 3), skip
  // This prevents responding to random messages that happen to contain a keyword
  if (!looksLikeQuestion && matches.length > 0) {
    // For non-question messages, only respond if there's a pattern match (score >= 3)
    // This is indicated by the match having been scored by patterns
    console.log(`Non-question message "${text.substring(0, 30)}..." matched ${matches.length} FAQs`);
  }

  if (matches.length === 0) return false;

  // Respond with the best match
  const bestMatch = matches[0];

  let response = `${EMOJI.BOOK} <b>${bestMatch.question}</b>\n\n${bestMatch.answer}`;

  // If there are other relevant matches, mention them
  if (matches.length > 1 && matches.length <= 3) {
    response += '\n\n<b>Related questions:</b>';
    for (let i = 1; i < Math.min(matches.length, 3); i++) {
      response += `\n• ${matches[i].question}`;
    }
  }

  console.log(`FAQ match for "${text.substring(0, 50)}...": ${bestMatch.id}`);

  await sendTelegramMessage(message.chat.id, response, {
    replyToMessageId: message.message_id,
  });

  return true;
}

// ============ Message Handler ============

async function handleMessage(message: TelegramMessage): Promise<void> {
  const userId = message.from?.id;
  const chatId = message.chat.id;
  const isGroupChat = message.chat.type === 'group' || message.chat.type === 'supergroup';

  // Check for media spam (GIFs, stickers, etc.) in group chats
  if (isGroupChat && userId && ANTISPAM_CONFIG.exemptAdmins) {
    const hasMedia = message.animation || message.sticker || message.video || message.video_note || message.photo;

    if (hasMedia) {
      // Check if user is admin (exempt from spam detection)
      const userIsAdmin = await isAdmin(TELEGRAM_BOT_TOKEN!, chatId, userId);

      if (!userIsAdmin) {
        const spamCheck = checkMediaSpam(userId);

        if (spamCheck.isSpam) {
          console.log(`Media spam detected from ${getUserDisplayName(message.from)}: ${spamCheck.reason}`);

          // Delete the message
          await deleteMessage(chatId, message.message_id);

          if (spamCheck.action === 'mute' && spamCheck.muteDuration) {
            const untilDate = Math.floor(Date.now() / 1000) + spamCheck.muteDuration;
            await restrictChatMember(chatId, userId, untilDate, { can_send_messages: false });

            await sendTelegramMessage(chatId,
              `${EMOJI.WARN} <b>${escapeHtml(getUserDisplayName(message.from))}</b> ${spamCheck.message}`
            );
          } else if (spamCheck.action === 'warn' && spamCheck.message) {
            await sendTelegramMessage(chatId,
              `${EMOJI.WARN} <b>${escapeHtml(getUserDisplayName(message.from))}</b>: ${spamCheck.message}`
            );
          }
          return;
        }
      }
    }
  }

  if (!message.text) return;

  const text = message.text.trim();

  console.log(`[${message.chat.type}] ${getUserDisplayName(message.from)}: ${text.substring(0, 50)}...`);

  // Check for content spam (developer ads, job spam) in group chats - auto-ban
  if (isGroupChat && userId) {
    const userIsAdmin = await isAdmin(TELEGRAM_BOT_TOKEN!, chatId, userId);

    if (!userIsAdmin) {
      const contentCheck = checkContentSpam(text);

      if (contentCheck.isSpam) {
        console.log(`🚫 SPAM DETECTED from ${getUserDisplayName(message.from)}: ${contentCheck.pattern}`);
        console.log(`   Message: "${text.substring(0, 100)}..."`);

        // Delete the message
        await deleteMessage(chatId, message.message_id);

        // Ban the user
        const banned = await banChatMember(chatId, userId);

        if (banned) {
          await sendTelegramMessage(chatId,
            `🚫 <b>Auto-banned:</b> ${escapeHtml(getUserDisplayName(message.from))}\n<i>Reason: Spam/advertising</i>`
          );
        }

        return;
      }
    }
  }

  // Handle commands (! prefix)
  if (text.startsWith('!')) {
    const parts = text.split(/\s+/);
    const command = parts[0].toLowerCase().replace(/@\w+$/, ''); // Remove @botname suffix
    const args = parts.slice(1);

    // Rate limit check for commands (skip for admins)
    if (userId && isGroupChat) {
      const userIsAdmin = await isAdmin(TELEGRAM_BOT_TOKEN!, chatId, userId);

      if (!userIsAdmin) {
        const spamCheck = checkCommandSpam(userId);

        if (spamCheck.isSpam) {
          console.log(`Command spam from ${getUserDisplayName(message.from)}: ${spamCheck.reason}`);

          if (spamCheck.action === 'mute' && spamCheck.muteDuration) {
            const untilDate = Math.floor(Date.now() / 1000) + spamCheck.muteDuration;
            await restrictChatMember(chatId, userId, untilDate, { can_send_messages: false });

            await sendTelegramMessage(chatId,
              `${EMOJI.WARN} <b>${escapeHtml(getUserDisplayName(message.from))}</b> ${spamCheck.message}`,
              { replyToMessageId: message.message_id }
            );
          } else if (spamCheck.action === 'warn' && spamCheck.message) {
            await sendTelegramMessage(chatId,
              `${EMOJI.WARN} <b>${escapeHtml(getUserDisplayName(message.from))}</b>: ${spamCheck.message}`,
              { replyToMessageId: message.message_id }
            );
          }
          // For 'ignore' action, just silently ignore
          return;
        }
      }
    }

    switch (command) {
      case '!start':
        await handleStartCommand(message);
        break;
      case '!help':
        await handleHelpCommand(message);
        break;
      case '!faq':
        await handleFaqCommand(message, args[0]);
        break;
      // Admin commands
      case '!warn':
        await handleWarnCommand(message);
        break;
      case '!unwarn':
        await handleUnwarnCommand(message);
        break;
      case '!mute':
        await handleMuteCommand(message, args[0]);
        break;
      case '!unmute':
        await handleUnmuteCommand(message);
        break;
      case '!ban':
        await handleBanCommand(message);
        break;
      case '!unban':
        await handleUnbanCommand(message);
        break;
      default:
        // Unknown command - ignore
        break;
    }
    return;
  }

  // Try FAQ auto-response
  await handleQuestion(message);
}

// ============ Message Polling ============

let lastUpdateId = 0;
let isPolling = false;

async function pollMessages(): Promise<void> {
  if (!ENABLE_FAQ_BOT) return;

  isPolling = true;
  console.log('Starting message polling for FAQ bot...');

  while (isPolling) {
    try {
      const updates = await getUpdates(lastUpdateId + 1);

      for (const update of updates) {
        lastUpdateId = update.update_id;

        if (update.message) {
          // Only respond in groups/supergroups or direct messages
          // Skip channel posts (announcements only)
          if (update.message.chat.type !== 'channel') {
            await handleMessage(update.message);
          }
        }
      }
    } catch (error) {
      console.error('Polling error:', error);
      // Wait before retrying
      await new Promise(resolve => setTimeout(resolve, 5000));
    }
  }
}

function stopPolling(): void {
  isPolling = false;
}

// ============ Blockchain Event Handlers ============

async function handleBountyCreated(log: Log): Promise<void> {
  const args = (log as any).args;
  const bountyId = args.bountyId;
  const sponsor = args.sponsor;
  const bountyAmount = args.bountyAmount;
  const bountyType = args.bountyType;

  console.log(`BountyCreated: #${bountyId} by ${sponsor} for ${formatUSDC(bountyAmount)}`);

  const message = `
${EMOJI.NEW} <b>New Bounty Created</b>

A new bounty has been created on Verum!

${EMOJI.INFO} <b>Bounty ID:</b> #${bountyId}
${EMOJI.MONEY} <b>Amount:</b> ${escapeHtml(formatUSDC(bountyAmount))}
📋 <b>Type:</b> ${getBountyTypeName(bountyType)}
${EMOJI.USER} <b>Sponsor:</b> <code>${sponsor}</code>

${EMOJI.LINK} <a href="${VERUM_BASE_URL}/bounty/${bountyId}">View on Verum</a>
`.trim();

  await sendTelegramMessage(TELEGRAM_CHAT_ID!, message);
}

async function handleBountyAccepted(log: Log): Promise<void> {
  const args = (log as any).args;
  const bountyId = args.bountyId;
  const expressor = args.expressor;
  const acceptedAt = args.acceptedAt;

  const claimableDate = new Date(Number(acceptedAt) * 1000 + 3600000);
  const claimableTime = claimableDate.toUTCString();

  console.log(`BountyAccepted: #${bountyId} by ${expressor}`);

  const message = `
${EMOJI.ACCEPTED} <b>Bounty Accepted</b>

A bounty has been accepted! The expressor must now take the position on Polymarket.

${EMOJI.INFO} <b>Bounty ID:</b> #${bountyId}
${EMOJI.USER} <b>Expressor:</b> <code>${expressor}</code>
${EMOJI.CLOCK} <b>Claimable After:</b> ${escapeHtml(claimableTime)}

${EMOJI.LINK} <a href="${VERUM_BASE_URL}/bounty/${bountyId}">View on Verum</a>
`.trim();

  await sendTelegramMessage(TELEGRAM_CHAT_ID!, message);
}

async function handleBountyCompleted(log: Log): Promise<void> {
  const args = (log as any).args;
  const bountyId = args.bountyId;
  const expressor = args.expressor;
  const payout = args.payout;
  const fee = args.fee;

  console.log(`BountyCompleted: #${bountyId} - ${formatUSDC(payout)} to ${expressor}`);

  const message = `
${EMOJI.COMPLETED} <b>Bounty Completed</b>

A bounty has been successfully completed and paid out!

${EMOJI.INFO} <b>Bounty ID:</b> #${bountyId}
${EMOJI.USER} <b>Expressor:</b> <code>${expressor}</code>
${EMOJI.MONEY} <b>Payout:</b> ${escapeHtml(formatUSDC(payout))}
💸 <b>Protocol Fee:</b> ${escapeHtml(formatUSDC(fee))}

${EMOJI.LINK} <a href="${VERUM_BASE_URL}/bounty/${bountyId}">View on Verum</a>
`.trim();

  await sendTelegramMessage(TELEGRAM_CHAT_ID!, message);
}

async function handleBountyExpired(log: Log): Promise<void> {
  const args = (log as any).args;
  const bountyId = args.bountyId;

  console.log(`BountyExpired: #${bountyId}`);

  const message = `
${EMOJI.EXPIRED} <b>Bounty Expired</b>

A bounty has expired. Funds have been returned to the sponsor.

${EMOJI.INFO} <b>Bounty ID:</b> #${bountyId}

${EMOJI.LINK} <a href="${VERUM_BASE_URL}/bounty/${bountyId}">View on Verum</a>
`.trim();

  await sendTelegramMessage(TELEGRAM_CHAT_ID!, message);
}

async function handleBountyCancelled(log: Log): Promise<void> {
  const args = (log as any).args;
  const bountyId = args.bountyId;

  console.log(`BountyCancelled: #${bountyId}`);

  const message = `
${EMOJI.CANCELLED} <b>Bounty Cancelled</b>

A bounty has been cancelled by the sponsor.

${EMOJI.INFO} <b>Bounty ID:</b> #${bountyId}

${EMOJI.LINK} <a href="${VERUM_BASE_URL}/bounty/${bountyId}">View on Verum</a>
`.trim();

  await sendTelegramMessage(TELEGRAM_CHAT_ID!, message);
}

// ============ Main ============

async function main(): Promise<void> {
  console.log('='.repeat(50));
  console.log('Verum Telegram Bot');
  console.log('='.repeat(50));
  console.log(`Contract: ${CONTRACT_ADDRESS}`);
  console.log(`RPC URL: ${RPC_URL}`);
  console.log(`Frontend URL: ${VERUM_BASE_URL}`);
  console.log(`Announcement Chat ID: ${TELEGRAM_CHAT_ID}`);
  console.log(`FAQ Bot Enabled: ${ENABLE_FAQ_BOT}`);
  console.log(`Event Watching: ${ENABLE_EVENT_WATCHING}`);
  console.log('='.repeat(50));

  let currentBlock: bigint = 0n;

  // Only set up blockchain watching if enabled
  if (ENABLE_EVENT_WATCHING) {
    // Create viem public client
    const client = createPublicClient({
      chain: polygonAmoy,
      transport: http(RPC_URL),
    });

    // Get current block number
    currentBlock = await client.getBlockNumber();
    console.log(`Current block: ${currentBlock}`);
    console.log('Starting event listeners...\n');

    // Watch for blockchain events
    client.watchEvent({
      address: CONTRACT_ADDRESS,
      event: BOUNTY_CREATED_EVENT,
      onLogs: async (logs) => {
        for (const log of logs) await handleBountyCreated(log);
      },
      onError: (error) => console.error('Error watching BountyCreated:', error),
    });

    client.watchEvent({
      address: CONTRACT_ADDRESS,
      event: BOUNTY_ACCEPTED_EVENT,
      onLogs: async (logs) => {
        for (const log of logs) await handleBountyAccepted(log);
      },
      onError: (error) => console.error('Error watching BountyAccepted:', error),
    });

    client.watchEvent({
      address: CONTRACT_ADDRESS,
      event: BOUNTY_COMPLETED_EVENT,
      onLogs: async (logs) => {
        for (const log of logs) await handleBountyCompleted(log);
      },
      onError: (error) => console.error('Error watching BountyCompleted:', error),
    });

    client.watchEvent({
      address: CONTRACT_ADDRESS,
      event: BOUNTY_EXPIRED_EVENT,
      onLogs: async (logs) => {
        for (const log of logs) await handleBountyExpired(log);
      },
      onError: (error) => console.error('Error watching BountyExpired:', error),
    });

    client.watchEvent({
      address: CONTRACT_ADDRESS,
      event: BOUNTY_CANCELLED_EVENT,
      onLogs: async (logs) => {
        for (const log of logs) await handleBountyCancelled(log);
      },
      onError: (error) => console.error('Error watching BountyCancelled:', error),
    });

    console.log('Listening for bounty events...');
  } else {
    console.log('Event watching disabled (set ENABLE_EVENT_WATCHING=true to enable)');
  }

  // Start message polling for FAQ bot
  if (ENABLE_FAQ_BOT) {
    pollMessages().catch(console.error);
    console.log('FAQ bot listening for questions...');
  }

  console.log('Press Ctrl+C to stop.\n');

  // Send startup notification
  const startupMessage = `
${EMOJI.ROBOT} <b>Bot Started</b>

Verum Telegram bot is now online!

<b>Features:</b>
${ENABLE_EVENT_WATCHING ? '• Bounty event notifications' : ''}
${ENABLE_FAQ_BOT ? '• FAQ auto-responses (!help, !faq)' : ''}
• Anti-spam protection (commands + media)
• Admin moderation (!warn, !mute, !ban)

📝 <b>Contract:</b> <code>${CONTRACT_ADDRESS}</code>
🌐 <b>Network:</b> Polygon Amoy
${ENABLE_EVENT_WATCHING ? `📦 <b>Block:</b> ${currentBlock}` : ''}

${EMOJI.LINK} <a href="${VERUM_BASE_URL}">Open Verum App</a>
`.trim();

  await sendTelegramMessage(TELEGRAM_CHAT_ID!, startupMessage);

  // Graceful shutdown
  const shutdown = () => {
    console.log('\nShutting down...');
    stopPolling();
    process.exit(0);
  };

  process.on('SIGINT', shutdown);
  process.on('SIGTERM', shutdown);
}

main().catch((error) => {
  console.error('Fatal error:', error);
  process.exit(1);
});
