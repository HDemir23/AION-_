import {
  initSDK,
  createTokenHelper,
  parseEther,
  type NadFunSDK,
  type TokenHelper,
  type CreateTokenResult as SDKCreateTokenResult,
} from "@nadfun/sdk";
import {
  createPublicClient,
  http,
  type Address,
  type Hex,
} from "viem";

const NETWORK = (process.env.NAD_NETWORK as "testnet" | "mainnet") || "testnet";

// Always use api.nadapp.net — testnet dev-api is unreliable
const CONFIG = {
  testnet: {
    chainId: 10143,
    rpcUrl: process.env.MONAD_TESTNET_RPC || "https://monad-testnet.drpc.org",
    apiUrl: "https://api.nadapp.net",
  },
  mainnet: {
    chainId: 143,
    rpcUrl: process.env.MONAD_MAINNET_RPC || "https://monad-mainnet.drpc.org",
    apiUrl: "https://api.nadapp.net",
  },
}[NETWORK];

export interface TokenMetadata {
  name: string;
  symbol: string;
  description: string;
  image_uri: string;
  website?: string;
  twitter?: string;
  telegram?: string;
}

export interface TokenInfo {
  address: string;
  name: string;
  symbol: string;
  decimals: number;
  description: string;
  imageUri: string | null;
  isGraduated: boolean;
  isNsfw: boolean;
  twitter: string | null;
  telegram: string | null;
  website: string | null;
  createdAt: number;
  creator: { accountId: string; nickname: string; bio: string; imageUri: string } | null;
  // On-chain data (from SDK fallback)
  progress: number;
  price: string;
  marketCap: string;
  totalSupply: string;
  holderCount: number;
  volume24h: string;
}

// Raw API response shape from api.nadapp.net/token/{address}
interface NadFunTokenResponse {
  token_info: {
    token_id: string;
    name: string;
    symbol: string;
    image_uri: string;
    description: string;
    is_graduated: boolean;
    is_nsfw: boolean;
    twitter: string | null;
    telegram: string | null;
    website: string | null;
    created_at: number;
    creator: { account_id: string; nickname: string; bio: string; image_uri: string } | null;
    is_cto: boolean;
    hackathon_info: any;
  };
}

export interface CreateTokenParams {
  name: string;
  symbol: string;
  description: string;
  imageBuffer: Buffer;
  website?: string;
  twitter?: string;
  telegram?: string;
  initialBuyAmount?: bigint;
}

export interface CreateTokenResult {
  tokenAddress: Address;
  poolAddress: Address;
  transactionHash: Hex;
  imageUri: string;
  metadataUri: string;
  salt: Hex;
}

export interface PriceHistory {
  timestamps: number[];
  open: number[];
  high: number[];
  low: number[];
  close: number[];
  volume: number[];
}

class NadFunService {
  private config: typeof CONFIG;
  private sdk: NadFunSDK | null = null;
  private tokenHelper: TokenHelper | null = null;
  private publicClient: ReturnType<typeof createPublicClient>;

  constructor() {
    this.config = CONFIG;

    this.publicClient = createPublicClient({
      transport: http(this.config.rpcUrl),
    });

    const privateKey = process.env.BACKEND_PRIVATE_KEY || process.env.PRIVATE_KEY;
    if (privateKey) {
      try {
        this.sdk = initSDK({
          rpcUrl: this.config.rpcUrl,
          privateKey: privateKey as `0x${string}`,
          network: NETWORK,
        });
        this.tokenHelper = createTokenHelper({
          rpcUrl: this.config.rpcUrl,
          privateKey: privateKey as `0x${string}`,
          network: NETWORK,
        });
        console.log("✅ NadFun SDK initialized");
      } catch (err) {
        console.error("⚠️ Failed to initialize NadFun SDK:", err);
      }
    }
  }

  async createToken(params: CreateTokenParams): Promise<CreateTokenResult> {
    if (!this.sdk) {
      throw new Error(
        "NadFun SDK not configured. Set BACKEND_PRIVATE_KEY environment variable.",
      );
    }

    console.log(`🚀 Creating token: ${params.name} (${params.symbol})`);

    const result: SDKCreateTokenResult = await this.sdk.createToken({
      name: params.name,
      symbol: params.symbol,
      description: params.description,
      image: params.imageBuffer,
      imageContentType: "image/png",
      website: params.website,
      twitter: params.twitter,
      telegram: params.telegram,
      initialBuyAmount: params.initialBuyAmount,
    });

    console.log(`✅ Token created: ${result.tokenAddress}`);
    console.log(`   Pool: ${result.poolAddress}`);
    console.log(`   TX: ${result.transactionHash}`);

    return {
      tokenAddress: result.tokenAddress,
      poolAddress: result.poolAddress,
      transactionHash: result.transactionHash,
      imageUri: result.imageUri,
      metadataUri: result.metadataUri,
      salt: result.salt,
    };
  }

  async getTokenInfo(tokenAddress: Address): Promise<TokenInfo> {
    const response = await fetch(
      `${this.config.apiUrl}/token/${tokenAddress}`,
    );

    if (!response.ok) {
      // Fallback to SDK on-chain data if API fails
      return this.getTokenInfoFromSDK(tokenAddress);
    }

    const data = (await response.json()) as NadFunTokenResponse;
    const t = data.token_info;

    // Try to enrich with on-chain data (price, progress) from SDK
    let progress = 0;
    let price = "0";
    let isGraduated = t.is_graduated;
    try {
      if (this.sdk) {
        const [curveState, sdkProgress, sdkGraduated] = await Promise.all([
          this.sdk.getCurveState(tokenAddress),
          this.sdk.getProgress(tokenAddress),
          this.sdk.isGraduated(tokenAddress),
        ]);
        // SDK returns basis points (0-10000) — normalize to percentage (0-100)
        const rawProgress = Number(sdkProgress ?? 0n);
        progress = rawProgress > 100 ? rawProgress / 100 : rawProgress;
        progress = Math.min(Math.max(progress, 0), 100);
        // Price in MON (18 decimals)
        if (curveState && curveState.virtualTokenReserve > 0n) {
          const rawPrice = (curveState.virtualMonReserve * 10n**18n) / curveState.virtualTokenReserve;
          price = (Number(rawPrice) / 1e18).toString();
        }
        isGraduated = sdkGraduated ?? t.is_graduated;
      }
    } catch {
      // SDK enrichment is optional, continue with API data
    }

    return {
      address: t.token_id,
      name: t.name,
      symbol: t.symbol,
      decimals: 18,
      description: t.description,
      imageUri: t.image_uri,
      isGraduated,
      isNsfw: t.is_nsfw,
      twitter: t.twitter,
      telegram: t.telegram,
      website: t.website,
      createdAt: t.created_at,
      creator: t.creator ? {
        accountId: t.creator.account_id,
        nickname: t.creator.nickname,
        bio: t.creator.bio,
        imageUri: t.creator.image_uri,
      } : null,
      progress,
      price,
      marketCap: "0",
      totalSupply: "0",
      holderCount: 0,
      volume24h: "0",
    };
  }

  private async getTokenInfoFromSDK(tokenAddress: Address): Promise<TokenInfo> {
    if (!this.sdk) {
      throw new Error("Token not found and NadFun SDK not configured for on-chain fallback");
    }

    try {
      const [curveState, progress, isGraduated, metadata] = await Promise.all([
        this.sdk.getCurveState(tokenAddress),
        this.sdk.getProgress(tokenAddress),
        this.sdk.isGraduated(tokenAddress),
        this.sdk.getMetadata(tokenAddress),
      ]);

      // Price in MON (18 decimals)
      let price = "0";
      if (curveState && curveState.virtualTokenReserve > 0n) {
        const rawPrice = (curveState.virtualMonReserve * 10n**18n) / curveState.virtualTokenReserve;
        price = (Number(rawPrice) / 1e18).toString();
      }

      // SDK returns basis points (0-10000) — normalize to percentage (0-100)
      const rawProgress = Number(progress ?? 0n);
      let normalizedProgress = rawProgress > 100 ? rawProgress / 100 : rawProgress;
      normalizedProgress = Math.min(Math.max(normalizedProgress, 0), 100);

      return {
        address: tokenAddress,
        name: metadata?.name ?? "Unknown",
        symbol: metadata?.symbol ?? "???",
        decimals: metadata?.decimals ?? 18,
        description: "",
        imageUri: null,
        isGraduated: isGraduated ?? false,
        isNsfw: false,
        twitter: null,
        telegram: null,
        website: null,
        createdAt: 0,
        creator: null,
        progress: normalizedProgress,
        price,
        marketCap: "0",
        totalSupply: String(metadata?.totalSupply ?? "0"),
        holderCount: 0,
        volume24h: "0",
      };
    } catch (err) {
      throw new Error(`Failed to get token info from API and SDK: ${err}`);
    }
  }

  async getMarketData(tokenAddress: Address): Promise<any> {
    // Try API first
    const response = await fetch(
      `${this.config.apiUrl}/token/market/${tokenAddress}`,
    );

    if (response.ok) {
      const data = (await response.json()) as any;
      return data.market_info ?? data;
    }

    // Fallback to SDK on-chain data
    if (this.sdk) {
      try {
        const [curveState, progress, isGraduated] = await Promise.all([
          this.sdk.getCurveState(tokenAddress),
          this.sdk.getProgress(tokenAddress),
          this.sdk.isGraduated(tokenAddress),
        ]);
        let price = "0";
        if (curveState && curveState.virtualTokenReserve > 0n) {
          const rawPrice = (curveState.virtualMonReserve * 10n**18n) / curveState.virtualTokenReserve;
          price = (Number(rawPrice) / 1e18).toString();
        }
        // SDK returns basis points (0-10000) — normalize to percentage (0-100)
        const rawProgress = Number(progress ?? 0n);
        let normalizedProgress = rawProgress > 100 ? rawProgress / 100 : rawProgress;
        normalizedProgress = Math.min(Math.max(normalizedProgress, 0), 100);
        return {
          price,
          progress: normalizedProgress,
          isGraduated: isGraduated ?? false,
          source: "on-chain",
        };
      } catch {
        // SDK fallback failed too
      }
    }

    return null;
  }

  async getPriceHistory(
    tokenAddress: Address,
    interval: string = "1h",
    from?: number,
    to?: number,
  ): Promise<PriceHistory> {
    const params = new URLSearchParams({
      interval,
      ...(from && { from: from.toString() }),
      ...(to && { to: to.toString() }),
    });

    const response = await fetch(
      `${this.config.apiUrl}/token/chart/${tokenAddress}?${params}`,
    );

    if (!response.ok) {
      // Return empty chart data instead of throwing
      return { timestamps: [], open: [], high: [], low: [], close: [], volume: [] };
    }

    return response.json() as Promise<PriceHistory>;
  }

  async getSwapHistory(
    tokenAddress: Address,
    limit: number = 20,
  ): Promise<any[]> {
    const response = await fetch(
      `${this.config.apiUrl}/token/swap/${tokenAddress}?page=1&limit=${limit}`,
    );

    if (!response.ok) {
      // Return empty array instead of throwing
      return [];
    }

    const data = (await response.json()) as any;
    return data.swaps ?? data.data ?? [];
  }

  async getFeeConfig() {
    if (!this.sdk) {
      throw new Error("NadFun SDK not configured");
    }
    return this.sdk.getFeeConfig();
  }

  isConfigured(): boolean {
    return this.sdk !== null;
  }

  getConfig() {
    return this.config;
  }
}

export const nadFunService = new NadFunService();
