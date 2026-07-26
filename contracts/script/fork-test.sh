#!/bin/bash
# fork-test.sh - Start Anvil with Polygon mainnet fork for testing
#
# Usage:
#   ./script/fork-test.sh           # Start fork in foreground
#   ./script/fork-test.sh --bg      # Start fork in background
#   ./script/fork-test.sh --stop    # Stop background fork
#   ./script/fork-test.sh --status  # Check if fork is running

set -e

# Configuration
FORK_RPC_URL="${POLYGON_RPC_URL:-https://polygon-rpc.com}"
FORK_BLOCK="${FORK_BLOCK_NUMBER:-65000000}"  # Reproducible block for testing
FORK_PORT="${FORK_PORT:-8545}"
PID_FILE="/tmp/anvil-fork.pid"
LOG_FILE="/tmp/anvil-fork.log"

# Colors for output
RED='\033[0;31m'
GREEN='\033[0;32m'
YELLOW='\033[1;33m'
NC='\033[0m' # No Color

print_status() {
    echo -e "${GREEN}[INFO]${NC} $1"
}

print_warning() {
    echo -e "${YELLOW}[WARN]${NC} $1"
}

print_error() {
    echo -e "${RED}[ERROR]${NC} $1"
}

# Check if anvil is installed
check_anvil() {
    if ! command -v anvil &> /dev/null; then
        print_error "Anvil not found. Install Foundry: https://getfoundry.sh"
        exit 1
    fi
}

# Stop the fork
stop_fork() {
    if [ -f "$PID_FILE" ]; then
        PID=$(cat "$PID_FILE")
        if kill -0 "$PID" 2>/dev/null; then
            print_status "Stopping Anvil fork (PID: $PID)..."
            kill "$PID"
            rm -f "$PID_FILE"
            print_status "Fork stopped."
        else
            print_warning "Process not running. Cleaning up PID file."
            rm -f "$PID_FILE"
        fi
    else
        print_warning "No PID file found. Fork may not be running."
    fi
}

# Check fork status
check_status() {
    if [ -f "$PID_FILE" ]; then
        PID=$(cat "$PID_FILE")
        if kill -0 "$PID" 2>/dev/null; then
            print_status "Fork is running (PID: $PID)"
            print_status "RPC endpoint: http://localhost:$FORK_PORT"
            # Try to get block number
            if command -v curl &> /dev/null; then
                BLOCK=$(curl -s -X POST http://localhost:$FORK_PORT \
                    -H "Content-Type: application/json" \
                    -d '{"jsonrpc":"2.0","method":"eth_blockNumber","params":[],"id":1}' | \
                    grep -o '"result":"[^"]*"' | cut -d'"' -f4)
                if [ -n "$BLOCK" ]; then
                    print_status "Current block: $BLOCK"
                fi
            fi
            return 0
        else
            print_warning "PID file exists but process not running."
            return 1
        fi
    else
        print_warning "Fork is not running."
        return 1
    fi
}

# Start the fork
start_fork() {
    local BACKGROUND=$1

    check_anvil

    # Check if already running
    if [ -f "$PID_FILE" ]; then
        PID=$(cat "$PID_FILE")
        if kill -0 "$PID" 2>/dev/null; then
            print_warning "Fork already running (PID: $PID). Use --stop first."
            exit 1
        fi
    fi

    # Check if port is in use
    if lsof -i:$FORK_PORT >/dev/null 2>&1; then
        print_error "Port $FORK_PORT is already in use."
        exit 1
    fi

    print_status "Starting Polygon mainnet fork..."
    print_status "  RPC URL: $FORK_RPC_URL"
    print_status "  Block:   $FORK_BLOCK"
    print_status "  Port:    $FORK_PORT"
    echo ""

    # Anvil fork command with useful options
    ANVIL_CMD="anvil \
        --fork-url $FORK_RPC_URL \
        --fork-block-number $FORK_BLOCK \
        --port $FORK_PORT \
        --chain-id 137 \
        --gas-limit 30000000 \
        --code-size-limit 100000 \
        --accounts 10 \
        --balance 10000 \
        --block-time 2"

    if [ "$BACKGROUND" = "true" ]; then
        print_status "Starting in background mode..."
        nohup $ANVIL_CMD > "$LOG_FILE" 2>&1 &
        PID=$!
        echo $PID > "$PID_FILE"

        # Wait a moment for startup
        sleep 3

        if kill -0 "$PID" 2>/dev/null; then
            print_status "Fork started successfully!"
            print_status "  PID: $PID"
            print_status "  Log: $LOG_FILE"
            echo ""
            print_status "RPC endpoint: http://localhost:$FORK_PORT"
            echo ""
            print_status "Test accounts (each with 10,000 ETH):"
            echo "  Account 0: 0xf39Fd6e51aad88F6F4ce6aB8827279cffFb92266"
            echo "  Account 1: 0x70997970C51812dc3A010C7d01b50e0d17dc79C8"
            echo "  Account 2: 0x3C44CdDdB6a900fa2b585dd299e03d12FA4293BC"
            echo ""
            print_status "Private key (Account 0): 0xac0974bec39a17e36ba4a6b4d238ff944bacb478cbed5efcae784d7bf4f2ff80"
            echo ""
            print_status "To stop: ./script/fork-test.sh --stop"
        else
            print_error "Fork failed to start. Check logs: $LOG_FILE"
            rm -f "$PID_FILE"
            exit 1
        fi
    else
        print_status "Starting in foreground (Ctrl+C to stop)..."
        echo ""
        $ANVIL_CMD
    fi
}

# Print usage
usage() {
    echo "Usage: $0 [OPTIONS]"
    echo ""
    echo "Start Anvil with Polygon mainnet fork for testing Conviction Market."
    echo ""
    echo "Options:"
    echo "  --bg, --background    Start fork in background"
    echo "  --stop                Stop background fork"
    echo "  --status              Check if fork is running"
    echo "  --help, -h            Show this help message"
    echo ""
    echo "Environment variables:"
    echo "  POLYGON_RPC_URL       RPC URL for Polygon (default: https://polygon-rpc.com)"
    echo "  FORK_BLOCK_NUMBER     Block to fork from (default: 65000000)"
    echo "  FORK_PORT             Local RPC port (default: 8545)"
    echo ""
    echo "Examples:"
    echo "  # Start fork in foreground"
    echo "  ./script/fork-test.sh"
    echo ""
    echo "  # Start fork in background"
    echo "  ./script/fork-test.sh --bg"
    echo ""
    echo "  # Use custom RPC and block"
    echo "  POLYGON_RPC_URL=https://polygon-mainnet.g.alchemy.com/v2/KEY \\"
    echo "  FORK_BLOCK_NUMBER=65500000 \\"
    echo "  ./script/fork-test.sh --bg"
    echo ""
    echo "Key Addresses on Fork:"
    echo "  CTF (Polymarket):  0x4D97DCd97eC945f40cF65F87097ACe5EA0476045"
    echo "  USDC.e:            0x2791Bca1f2de4661ED88A30C99A7a9449Aa84174"
    echo "  CTF Exchange:      0x4bFb41d5B3570DeFd03C39a9A4D8dE6Bd8B8982E"
}

# Main
case "${1:-}" in
    --bg|--background)
        start_fork true
        ;;
    --stop)
        stop_fork
        ;;
    --status)
        check_status
        ;;
    --help|-h)
        usage
        ;;
    "")
        start_fork false
        ;;
    *)
        print_error "Unknown option: $1"
        usage
        exit 1
        ;;
esac
