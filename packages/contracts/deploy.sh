#!/bin/bash
set -e

echo "=== MONAD SMART CONTRACT DEPLOYMENT ==="
echo ""

# Check if PRIVATE_KEY is set
if [ -z "$PRIVATE_KEY" ]; then
    echo "❌ ERROR: PRIVATE_KEY environment variable not set"
    echo ""
    echo "Please set it before running deployment:"
    echo "  export PRIVATE_KEY=0x<your_private_key>"
    echo ""
    echo "Or add it to apps/backend/.env"
    exit 1
fi

echo "✅ Private key detected"
echo ""

# Compile contracts
echo "📦 Compiling contracts..."
forge build

echo ""
echo "🚀 Deploying to Monad Testnet..."
echo "  RPC: https://testnet-rpc.monad.xyz"
echo "  Chain ID: 41454"
echo ""

# Run deployment script
forge script script/DeployAll.sol \
    --rpc-url https://testnet-rpc.monad.xyz \
    --private-key $PRIVATE_KEY \
    --broadcast \
    -vvv

echo ""
echo "=== DEPLOYMENT COMPLETE ==="
echo ""
echo "Check deployed contracts on: https://testnet.monad.xyz"
