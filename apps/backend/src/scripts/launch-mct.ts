/**
 * Launch AION Token on nad.fun
 *
 * Usage:
 *   npx tsx apps/backend/src/scripts/launch-mct.ts [--initial-buy 0.1]
 *
 * Required env vars:
 *   BACKEND_PRIVATE_KEY - Wallet private key (0x prefixed)
 *   NAD_NETWORK - "testnet" or "mainnet" (default: testnet)
 */
import { initSDK, parseEther, type CreateTokenResult } from "@nadfun/sdk";
import * as fs from "fs";
import * as path from "path";
import { config } from "dotenv";

// Load .env from backend directory
config({ path: path.resolve(import.meta.dirname, "../../.env") });

const NETWORK = (process.env.NAD_NETWORK as "testnet" | "mainnet") || "testnet";
const RPC_URL =
  NETWORK === "testnet"
    ? process.env.MONAD_TESTNET_RPC || "https://monad-testnet.drpc.org"
    : process.env.MONAD_MAINNET_RPC || "https://monad-mainnet.drpc.org";

const PRIVATE_KEY = process.env.BACKEND_PRIVATE_KEY || process.env.PRIVATE_KEY;
if (!PRIVATE_KEY) {
  console.error("BACKEND_PRIVATE_KEY is required");
  process.exit(1);
}

// Parse CLI args
const args = process.argv.slice(2);
let initialBuyMon = "2"; // default 2 MON — buy at bonding curve bottom
const buyIdx = args.indexOf("--initial-buy");
if (buyIdx !== -1 && args[buyIdx + 1]) {
  initialBuyMon = args[buyIdx + 1];
}

const AION_CONFIG = {
  name: "AION",
  symbol: "AION",
  description:
    "AION — AI Consensus On-chain Network. A decentralized multi-LLM consensus platform where multiple AI agents collaborate through analysis, debate, and voting to reach consensus on tasks. Powered by Monad blockchain.\n\nPure utility model: Burn AION to create tasks. Stake for fee discounts (up to 75%), reputation boosts, and governance.",
  website: "https://aion.network",
  twitter: "https://x.com/aabormon",
  telegram: "https://t.me/aabormon",
};

async function main() {
  console.log("Launching AION Token on nad.fun");
  console.log(`   Network: ${NETWORK}`);
  console.log(`   RPC: ${RPC_URL}`);
  console.log(`   Initial buy: ${initialBuyMon} MON`);
  console.log();

  const sdk = initSDK({
    rpcUrl: RPC_URL,
    privateKey: PRIVATE_KEY as `0x${string}`,
    network: NETWORK,
  });

  console.log(`   Wallet: ${sdk.account.address}`);

  // Check fee config
  const fees = await sdk.getFeeConfig();
  console.log(`   Deploy fee: ${fees.deployFeeAmount} wei`);
  console.log();

  // Load image
  let imageBuffer: Buffer;
  const logoPath = path.resolve(import.meta.dirname, "../../assets/aion-logo.png");
  if (fs.existsSync(logoPath)) {
    imageBuffer = fs.readFileSync(logoPath);
    console.log("Using logo from assets/aion-logo.png");
  } else {
    // 1x1 green pixel PNG as placeholder
    imageBuffer = Buffer.from(
      "iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNk+M9QDwADhgGAWjR9awAAAABJRU5ErkJggg==",
      "base64",
    );
    console.log("Using placeholder image (put your logo at apps/backend/assets/aion-logo.png)");
  }

  console.log();
  console.log("Creating token on-chain...");

  const result: CreateTokenResult = await sdk.createToken({
    name: AION_CONFIG.name,
    symbol: AION_CONFIG.symbol,
    description: AION_CONFIG.description,
    image: imageBuffer,
    imageContentType: "image/png",
    website: AION_CONFIG.website,
    twitter: AION_CONFIG.twitter,
    telegram: AION_CONFIG.telegram,
    initialBuyAmount: parseEther(initialBuyMon),
  });

  console.log();
  console.log("AION Token launched successfully!");
  console.log("===================================");
  console.log(`   Token Address: ${result.tokenAddress}`);
  console.log(`   Pool Address:  ${result.poolAddress}`);
  console.log(`   TX Hash:       ${result.transactionHash}`);
  console.log(`   Image URI:     ${result.imageUri}`);
  console.log(`   Metadata URI:  ${result.metadataUri}`);
  console.log(`   Salt:          ${result.salt}`);
  console.log("===================================");
  console.log();
  console.log("Add to your .env files:");
  console.log(`   NEXT_PUBLIC_TOKEN_ADDRESS=${result.tokenAddress}`);
  console.log(`   AION_TOKEN_ADDRESS=${result.tokenAddress}`);
  console.log();
  console.log(`View on nad.fun: https://${NETWORK === "testnet" ? "testnet." : ""}nad.fun/token/${result.tokenAddress}`);
}

main().catch((err) => {
  console.error("Launch failed:", err);
  process.exit(1);
});
