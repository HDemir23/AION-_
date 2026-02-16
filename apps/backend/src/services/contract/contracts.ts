// Smart Contract Interaction Service
import { ethers } from "ethers";
import { log } from "../../utils/logger.js";

const RPC_URL = process.env.MONAD_RPC_URL || "https://testnet-rpc.monad.xyz";
const PRIVATE_KEY = process.env.BACKEND_PRIVATE_KEY || "";

// Contract Addresses
export const CONTRACT_ADDRESSES = {
  llmRegistry: process.env.LLM_REGISTRY_ADDRESS || "",
  reputationSystem: process.env.REPUTATION_SYSTEM_ADDRESS || "",
  consensusEngine: process.env.CONSENSUS_ENGINE_ADDRESS || "",
  taskManager: process.env.TASK_MANAGER_ADDRESS || "",
  paymentManager: process.env.PAYMENT_MANAGER_ADDRESS || "",
} as const;

// Contract ABIs — fixed to match deployed contracts
export const CONTRACT_ABIS = {
  llmRegistry: [
    "function registerLLM(string modelId, string endpoint, bytes32 metadataHash) external payable returns (uint256)",
    "function deactivateLLM(uint256 llmId) external",
    "function getActiveLLMs(uint256 offset, uint256 limit) external view returns (uint256[] memory)",
  ],
  reputationSystem: [
    "function updateReputation(uint256 llmId, int256 delta) external",
    "function getReputation(uint256 llmId) external view returns (uint256)",
  ],
  taskManager: [
    "function createTask(string title, string description, bytes32 dataHash, uint256[] calldata assignedLLMs, uint256 duration) external returns (uint256)",
    "function getTask(uint256 taskId) external view returns (tuple(uint256 id, string title, string description, bytes32 dataHash, uint256[] assignedLLMs, uint256 createdAt, uint256 deadline, bool isActive))",
    "function taskCount() external view returns (uint256)",
  ],
  consensusEngine: [
    "function getTaskPhase(uint256 taskId) external view returns (uint8)",
    "function submitVote(uint256 taskId, uint256 llmId, bytes32 decision) external",
    "function setFinalDecision(uint256 taskId, bytes32 decision) external",
    "function updatePhase(uint256 taskId, uint8 newPhase) external",
  ],
  paymentManager: [
    "function deposit() external payable",
    "function withdraw(uint256 amount) external",
    "function chargeForUsage(address user, string taskId, uint256 amount) external",
    "function getBalance(address user) external view returns (uint256)",
    "function balances(address) external view returns (uint256)",
    "function totalCommission() external view returns (uint256)",
  ],
} as const;

export class ContractService {
  private provider: ethers.JsonRpcProvider;
  private wallet: ethers.Wallet | null = null;
  private contracts: Record<string, ethers.Contract>;

  constructor() {
    if (!PRIVATE_KEY) {
      console.warn(
        "⚠️  BACKEND_PRIVATE_KEY not set. Contract interactions will fail.",
      );
    }

    // Create provider and disable ENS (Monad doesn't support it)
    this.provider = new ethers.JsonRpcProvider(RPC_URL);
    // @ts-ignore - Override ENS methods to prevent lookup on non-ENS networks
    this.provider.getResolver = async () => null;
    // @ts-ignore
    this.provider.resolveName = async (name: string) => ethers.getAddress(name);

    this.contracts = {};

    if (PRIVATE_KEY) {
      try {
        this.wallet = new ethers.Wallet(PRIVATE_KEY, this.provider);
      } catch (err) {
        console.error("⚠️  Failed to create wallet:", err);
      }
    }
  }

  async connect() {
    try {
      console.log("🔗 Connecting to Monad testnet...");
      const network = await this.provider.getNetwork();
      console.log(
        `✅ Connected to network: ${network.name} (${network.chainId})`,
      );

      if (!this.wallet) {
        const error = new Error("No wallet available. Check BACKEND_PRIVATE_KEY env var.") as any;
        error.statusCode = 500;
        throw error;
      }

      // Initialize contracts - log missing ones
      const requiredContracts = ['taskManager', 'consensusEngine'];
      const optionalContracts = ['llmRegistry', 'reputationSystem', 'paymentManager'];

      for (const name of [...requiredContracts, ...optionalContracts]) {
        const address = CONTRACT_ADDRESSES[name as keyof typeof CONTRACT_ADDRESSES];
        if (!address) {
          if (requiredContracts.includes(name)) {
            const error = new Error(`Required contract ${name} not configured. Set ${name.toUpperCase()}_ADDRESS env var.`) as any;
            error.statusCode = 500;
            throw error;
          } else {
            console.warn(`⚠️  Optional contract ${name} not configured (no ${name.toUpperCase()}_ADDRESS)`);
            continue;
          }
        }

        this.contracts[name] = new ethers.Contract(
          address,
          CONTRACT_ABIS[name as keyof typeof CONTRACT_ABIS],
          this.wallet,
        );
        console.log(`✅ ${name.charAt(0).toUpperCase() + name.slice(1)} contract initialized`);
      }

      return true;
    } catch (error) {
      console.error("❌ Failed to connect to contracts:", error);
      throw error;
    }
  }

  private requireContract(name: string): ethers.Contract {
    const contract = this.contracts[name];
    if (!contract) {
      // Log detailed error internally but return generic message to user
      console.error(`Contract "${name}" not initialized. Check ${name.toUpperCase()}_ADDRESS env var.`);
      throw new Error(
        `Service temporarily unavailable. Please contact support.`,
      );
    }
    return contract;
  }

  // LLM Registry Methods
  async registerLLM(modelId: string, endpoint: string, description: string) {
    try {
      const contract = this.requireContract("llmRegistry");
      const metadataHash = ethers.keccak256(ethers.toUtf8Bytes(description));
      const tx = await contract.registerLLM(
        modelId,
        endpoint,
        metadataHash,
        {
          value: ethers.parseEther("0.01"),
        },
      );
      console.log("✅ LLM registration submitted:", tx.hash);
      const receipt = await tx.wait();
      console.log("✅ LLM registered successfully:", receipt.hash);
      return receipt;
    } catch (error) {
      console.error("❌ Failed to register LLM:", error);
      throw error;
    }
  }

  async getActiveLLMs(offset = 0, limit = 10) {
    try {
      const llmIds = await this.requireContract("llmRegistry").getActiveLLMs(
        offset,
        limit,
      );
      return llmIds;
    } catch (error) {
      console.error("❌ Failed to get active LLMs:", error);
      throw error;
    }
  }

  // Reputation System Methods
  async updateReputation(llmId: number, delta: number) {
    try {
      const tx = await this.requireContract(
        "reputationSystem",
      ).updateReputation(llmId, delta);
      console.log("✅ Reputation update submitted:", tx.hash);
      await tx.wait();
      console.log("✅ Reputation updated successfully");
      return tx;
    } catch (error) {
      console.error("❌ Failed to update reputation:", error);
      throw error;
    }
  }

  async getReputation(llmId: number) {
    try {
      const score =
        await this.requireContract("reputationSystem").getReputation(llmId);
      return Number(score);
    } catch (error) {
      console.error("❌ Failed to get reputation:", error);
      throw error;
    }
  }

  // Task Manager Methods — fixed: added duration parameter
  async createTask(
    title: string,
    description: string,
    dataHash: string,
    assignedLLMs: number[],
    duration?: number,
  ): Promise<{ receipt: any; chainTaskId: bigint }> {
    try {
      const taskManager = this.requireContract("taskManager");
      const tx = await taskManager.createTask(
        title,
        description,
        dataHash,
        assignedLLMs,
        duration || 3600,
      );
      console.log("✅ Task creation submitted:", tx.hash);
      const receipt = await tx.wait();
      console.log("✅ Task created successfully:", receipt.hash);

      // Parse TaskCreated event from receipt logs to get the actual chain task ID
      // This avoids race conditions from getChainTaskCount()
      let chainTaskId = 0n;
      for (const log of receipt.logs) {
        try {
          const parsed = taskManager.interface.parseLog({ topics: log.topics as string[], data: log.data });
          if (parsed && parsed.name === 'TaskCreated') {
            chainTaskId = parsed.args.taskId;
            console.log(`✅ Extracted chain task ID from event: ${chainTaskId}`);
            break;
          }
        } catch {
          // Not a TaskCreated event, continue
        }
      }

      if (chainTaskId === 0n) {
        console.warn("⚠️ Could not extract task ID from event, falling back to count");
        chainTaskId = BigInt(await this.getChainTaskCount());
      }

      return { receipt, chainTaskId };
    } catch (error) {
      console.error("❌ Failed to create task:", error);
      throw error;
    }
  }

  async getTask(taskId: number) {
    try {
      const task = await this.requireContract("taskManager").getTask(taskId);
      return task;
    } catch (error) {
      console.error("❌ Failed to get task:", error);
      throw error;
    }
  }

  async getChainTaskCount(): Promise<number> {
    try {
      const count = await this.requireContract("taskManager").taskCount();
      return Number(count);
    } catch (error) {
      console.error("❌ Failed to get chain task count:", error);
      return 0;
    }
  }

  // Consensus Engine Methods — fixed: submitVote now takes llmId
  async getTaskPhase(taskId: number) {
    try {
      const phase =
        await this.requireContract("consensusEngine").getTaskPhase(taskId);
      return Number(phase);
    } catch (error) {
      console.error("❌ Failed to get task phase:", error);
      throw error;
    }
  }

  async submitVote(taskId: number, llmId: number, decisionHash: string) {
    try {
      const tx = await this.requireContract("consensusEngine").submitVote(
        taskId,
        llmId,
        decisionHash,
      );
      console.log("✅ Vote submitted:", tx.hash);
      await tx.wait();
      console.log("✅ Vote recorded successfully");
      return tx;
    } catch (error) {
      console.error("❌ Failed to submit vote:", error);
      throw error;
    }
  }

  async setFinalDecision(taskId: number, decisionHash: string) {
    try {
      const tx = await this.requireContract("consensusEngine").setFinalDecision(
        taskId,
        decisionHash,
      );
      console.log("✅ Final decision submitted:", tx.hash);
      await tx.wait();
      console.log("✅ Final decision recorded successfully");
      return tx;
    } catch (error) {
      console.error("❌ Failed to set final decision:", error);
      throw error;
    }
  }

  async updatePhase(taskId: number, phase: number) {
    try {
      const tx = await this.requireContract("consensusEngine").updatePhase(
        taskId,
        phase,
      );
      console.log("✅ Phase update submitted:", tx.hash);
      await tx.wait();
      console.log("✅ Phase updated successfully");
      return tx;
    } catch (error) {
      console.error("❌ Failed to update phase:", error);
      throw error;
    }
  }

  // Payment Manager Methods
  async getBalance(userAddress: string): Promise<bigint> {
    try {
      const balance =
        await this.requireContract("paymentManager").getBalance(userAddress);
      return balance;
    } catch (error) {
      console.error("❌ Failed to get balance:", error);
      throw error;
    }
  }

  async chargeForUsage(userAddress: string, taskId: string, amountMon: number) {
    try {
      // Convert MON amount to wei (1 MON = 10^18 wei)
      const amountWei = ethers.parseEther(amountMon.toString());
      const tx = await this.requireContract("paymentManager").chargeForUsage(
        userAddress,
        taskId,
        amountWei,
      );
      console.log("✅ Usage charge submitted:", tx.hash);
      await tx.wait();
      console.log("✅ Usage charged successfully");
      return tx;
    } catch (error) {
      console.error("❌ Failed to charge for usage:", error);
      throw error;
    }
  }

  getWalletAddress() {
    return this.wallet?.address || null;
  }

  getProvider() {
    return this.provider;
  }
}

// In-memory balance store for development fallback when contracts are not deployed
const balanceStore = new Map<string, bigint>();

export function getUserBalanceFallback(address: string): bigint {
  return balanceStore.get(address.toLowerCase()) || 0n;
}

export function addUserDepositFallback(address: string, amount: bigint): void {
  const current = getUserBalanceFallback(address);
  balanceStore.set(address.toLowerCase(), current + amount);
}

export function chargeUserFallback(address: string, amountMon: number): boolean {
  const amountWei = BigInt(Math.floor(amountMon * 1e18));
  const current = getUserBalanceFallback(address);
  if (current < amountWei) return false;
  balanceStore.set(address.toLowerCase(), current - amountWei);
  return true;
}

// Singleton instance
export const contractService = new ContractService();
