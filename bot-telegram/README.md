# Verum Telegram Notification Bot

A Telegram bot that sends notifications for Verum (Conviction Market) bounty events and answers FAQ questions.

## Features

### Event Notifications

Sends Telegram notifications when:
- **New bounty created** - BountyCreated event
- **Bounty accepted** - BountyAccepted event
- **Bounty completed** - BountyCompleted event
- **Bounty expired** - BountyExpired event
- **Bounty cancelled** - BountyCancelled event

### FAQ Bot (Interactive)

Responds to user questions automatically:
- **/start** - Welcome message with quick links
- **/help** - List of available commands
- **/faq** - Browse all FAQ categories
- **/faq [category]** - View FAQs in a specific category (general, bounties, technical, tokenomics, security)
- **Auto-response** - Detects questions in chat and responds with relevant FAQ answers

## Quick Start

### 1. Create a Telegram Bot

1. Open Telegram and search for **@BotFather**
2. Send `/newbot` command
3. Follow the prompts to name your bot
4. Copy the **bot token** (looks like `1234567890:ABCdefGHIjklMNOpqrsTUVwxyz`)

### 2. Get Your Chat ID

**For a Channel:**
1. Create a channel or use an existing one
2. Add your bot as an administrator to the channel
3. Add **@userinfobot** to the channel temporarily
4. It will display the chat ID (starts with `-100`)
5. Remove @userinfobot after getting the ID

**For a Group:**
1. Add your bot to the group
2. Add **@userinfobot** to the group
3. It will display the chat ID
4. Remove @userinfobot after getting the ID

**For Direct Messages:**
1. Start a chat with your bot
2. Send any message
3. Visit: `https://api.telegram.org/bot<YOUR_BOT_TOKEN>/getUpdates`
4. Find your chat ID in the JSON response

### 3. Configure Environment

```bash
cd bot-telegram
cp .env.example .env
```

Edit `.env` and set your credentials:

```env
TELEGRAM_BOT_TOKEN=1234567890:ABCdefGHIjklMNOpqrsTUVwxyz
TELEGRAM_CHAT_ID=-1001234567890
```

### 4. Install Dependencies

```bash
npm install
```

### 5. Run the Bot

**Development mode** (with hot reload):
```bash
npm run dev
```

**Production mode**:
```bash
npm run build
npm start
```

## Configuration

| Variable | Required | Default | Description |
|----------|----------|---------|-------------|
| `TELEGRAM_BOT_TOKEN` | Yes | - | Bot token from @BotFather |
| `TELEGRAM_CHAT_ID` | Yes | - | Channel, group, or user chat ID |
| `RPC_URL` | No | `https://rpc-amoy.polygon.technology` | Polygon Amoy RPC endpoint |
| `CONTRACT_ADDRESS` | No | `0x2Eec6C230420Db93e0843Be603b5EbcB89F261d9` | ConvictionMarket contract |
| `VERUM_BASE_URL` | No | `https://app.verum.cx` | Base URL for bounty links |
| `ENABLE_FAQ_BOT` | No | `true` | Enable FAQ auto-response (set to `false` to disable) |

## Running as a systemd Service

### 1. Create Service File

```bash
sudo nano /etc/systemd/system/verum-telegram-bot.service
```

Add the following content:

```ini
[Unit]
Description=Verum Telegram Notification Bot
After=network.target

[Service]
Type=simple
User=ubuntu
WorkingDirectory=/opt/verum/bot-telegram
ExecStart=/usr/bin/node /opt/verum/bot-telegram/dist/index.js
Restart=always
RestartSec=10
StandardOutput=journal
StandardError=journal
Environment=NODE_ENV=production

# Load environment variables from .env file
EnvironmentFile=/opt/verum/bot-telegram/.env

[Install]
WantedBy=multi-user.target
```

### 2. Build the Bot

```bash
cd /opt/verum/bot-telegram
npm run build
```

### 3. Enable and Start the Service

```bash
# Reload systemd to pick up the new service
sudo systemctl daemon-reload

# Enable the service to start on boot
sudo systemctl enable verum-telegram-bot

# Start the service
sudo systemctl start verum-telegram-bot

# Check status
sudo systemctl status verum-telegram-bot
```

### 4. View Logs

```bash
# View recent logs
sudo journalctl -u verum-telegram-bot -n 50

# Follow logs in real-time
sudo journalctl -u verum-telegram-bot -f
```

### 5. Restart/Stop the Service

```bash
# Restart after config changes
sudo systemctl restart verum-telegram-bot

# Stop the service
sudo systemctl stop verum-telegram-bot
```

## Message Format Examples

### New Bounty Created

```
🆕 New Bounty Created

A new bounty has been created on Verum!

ℹ️ Bounty ID: #123
💰 Amount: $50.00 USDC
📋 Type: New Position
👤 Sponsor: 0x1234...5678

🔗 View on Verum
```

### Bounty Accepted

```
🤝 Bounty Accepted

A bounty has been accepted! The expressor must now take the position on Polymarket.

ℹ️ Bounty ID: #123
👤 Expressor: 0xabcd...ef01
🕐 Claimable After: Wed, 15 Jan 2025 12:00:00 GMT

🔗 View on Verum
```

### Bounty Completed

```
✅ Bounty Completed

A bounty has been successfully completed and paid out!

ℹ️ Bounty ID: #123
👤 Expressor: 0xabcd...ef01
💰 Payout: $48.50 USDC
💸 Protocol Fee: $1.50 USDC

🔗 View on Verum
```

## Running Both Discord and Telegram Bots

You can run both notification bots simultaneously. They share the same contract events but send to different platforms.

### Option 1: Separate Services

Run each as its own systemd service (as documented above).

### Option 2: Combined Service

Create a simple bash script to run both:

```bash
#!/bin/bash
cd /opt/verum/bot
node dist/index.js &
DISCORD_PID=$!

cd /opt/verum/bot-telegram
node dist/index.js &
TELEGRAM_PID=$!

wait $DISCORD_PID $TELEGRAM_PID
```

## Troubleshooting

### Bot not sending messages

1. Verify the bot token is correct
2. Ensure the bot has been added to the channel/group
3. For channels, the bot must be an **administrator**
4. Check the chat ID format (channels start with `-100`)

### "Chat not found" error

1. Make sure you've started a conversation with the bot (for DMs)
2. For channels/groups, verify the bot is added as a member
3. Try getting the chat ID again using @userinfobot

### Bot not receiving events

1. Check RPC URL is valid and responsive
2. Verify contract address is correct
3. Check the contract has emitted events (use block explorer)

### Rate limiting

Telegram has rate limits (~30 messages/second). The bot handles normal bounty traffic easily, but if you're testing with many rapid events, you may see delays.

### FAQ bot not responding

1. Ensure `ENABLE_FAQ_BOT` is set to `true` (or not set at all)
2. The bot must have permission to read messages in the group
3. For groups, make sure "Group Privacy" is disabled for the bot in @BotFather (`/setprivacy` → Disabled)
4. The question must contain trigger keywords to get a response

## FAQ System

The bot includes a keyword-based FAQ system that automatically responds to common questions.

### How It Works

1. **Keyword Matching**: Each FAQ entry has associated keywords and optional regex patterns
2. **Question Detection**: The bot looks for question indicators (what, how, why, ?, etc.)
3. **Scoring**: Multiple keyword matches increase confidence score
4. **Response**: If a match is found, the bot replies to the message with the FAQ answer

### FAQ Categories

| Category | Topics Covered |
|----------|---------------|
| `general` | What is Verum, how it works, getting started |
| `bounties` | Types, ROI, accepting, claiming |
| `technical` | Wallets, networks, verification |
| `tokenomics` | VP points, fees, streaks |
| `security` | Scam warnings, safety tips |

### Adding New FAQs

Edit `src/faq.ts` to add new FAQ entries:

```typescript
{
  id: 'unique-id',
  keywords: ['keyword1', 'keyword2'],
  patterns: [/optional regex/i],
  question: 'The canonical question?',
  answer: 'The answer in HTML format.',
  category: 'general'
}
```

### Disabling FAQ Bot

To run only event notifications without FAQ responses:

```env
ENABLE_FAQ_BOT=false
```

## Development

```bash
# Type check
npm run typecheck

# Development with hot reload
npm run dev

# Build for production
npm run build
```

## License

MIT
