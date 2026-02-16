import { describe, it, expect, jest, beforeEach } from '@jest/globals';

// Mock data
const mockTx = {
  hash: '0x123abc',
  wait: jest.fn<() => Promise<{ hash: string; logs: any[] }>>().mockResolvedValue({ hash: '0x123abc', logs: [] }),
};

const mockContractMethods: Record<string, jest.Mock<any>> = {
  registerLLM: jest.fn<any>().mockResolvedValue(mockTx),
  getActiveLLMs: jest.fn<any>().mockResolvedValue([1n, 2n, 3n]),
  updateReputation: jest.fn<any>().mockResolvedValue({ ...mockTx, hash: '0x456def' }),
  getReputation: jest.fn<any>().mockResolvedValue(85n),
  createTask: jest.fn<any>().mockResolvedValue(mockTx),
  getTask: jest.fn<any>().mockResolvedValue({ id: 1n, title: 'Test Task' }),
  getTaskPhase: jest.fn<any>().mockResolvedValue(1n),
  submitVote: jest.fn<any>().mockResolvedValue(mockTx),
  setFinalDecision: jest.fn<any>().mockResolvedValue(mockTx),
  updatePhase: jest.fn<any>().mockResolvedValue(mockTx),
  getBalance: jest.fn<any>().mockResolvedValue(1000000000000000000n),
  chargeForUsage: jest.fn<any>().mockResolvedValue(mockTx),
  taskCount: jest.fn<any>().mockResolvedValue(5n),
};

jest.unstable_mockModule('ethers', () => ({
  ethers: {
    JsonRpcProvider: jest.fn<any>().mockImplementation(() => ({
      getNetwork: jest.fn<any>().mockResolvedValue({ name: 'monad-testnet', chainId: 41455n }),
    })),
    Wallet: jest.fn<any>().mockImplementation(() => ({
      address: '0xTestWalletAddress',
    })),
    Contract: jest.fn<any>().mockImplementation(() => mockContractMethods),
    keccak256: jest.fn<any>().mockReturnValue('0xhashvalue'),
    toUtf8Bytes: jest.fn<any>().mockReturnValue(new Uint8Array([1, 2, 3])),
    parseEther: jest.fn<any>().mockReturnValue(10000000000000000n),
    getAddress: jest.fn<any>().mockImplementation((addr: string) => addr),
  },
}));

// Set env vars before importing the module
process.env.BACKEND_PRIVATE_KEY = '0x0000000000000000000000000000000000000000000000000000000000000001';
process.env.LLM_REGISTRY_ADDRESS = '0xMockRegistry';
process.env.REPUTATION_SYSTEM_ADDRESS = '0xMockReputation';
process.env.CONSENSUS_ENGINE_ADDRESS = '0xMockConsensus';
process.env.TASK_MANAGER_ADDRESS = '0xMockTaskManager';
process.env.PAYMENT_MANAGER_ADDRESS = '0xMockPayment';

const { ContractService } = await import('../../../src/services/contract/contracts.js');

describe('Contract Service', () => {
  let contractService: InstanceType<typeof ContractService>;

  beforeEach(() => {
    contractService = new ContractService();
    jest.clearAllMocks();
    jest.spyOn(console, 'log').mockImplementation(() => {});
    jest.spyOn(console, 'error').mockImplementation(() => {});
    jest.spyOn(console, 'warn').mockImplementation(() => {});
  });

  it('should connect to Monad testnet', async () => {
    const result = await contractService.connect();
    expect(result).toBe(true);
  });

  it('should register an LLM', async () => {
    await contractService.connect();
    const result = await contractService.registerLLM('openai/gpt-4', 'https://api.openai.com', 'GPT-4 model');
    expect(result).toBeDefined();
    expect(mockContractMethods.registerLLM).toHaveBeenCalled();
  });

  it('should get active LLMs', async () => {
    await contractService.connect();
    const llms = await contractService.getActiveLLMs(0, 10);
    expect(llms).toEqual([1n, 2n, 3n]);
    expect(mockContractMethods.getActiveLLMs).toHaveBeenCalledWith(0, 10);
  });

  it('should update reputation', async () => {
    await contractService.connect();
    await contractService.updateReputation(1, 5);
    expect(mockContractMethods.updateReputation).toHaveBeenCalledWith(1, 5);
  });

  it('should get reputation', async () => {
    await contractService.connect();
    const reputation = await contractService.getReputation(1);
    expect(reputation).toBe(85);
    expect(mockContractMethods.getReputation).toHaveBeenCalledWith(1);
  });

  it('should create a task with duration', async () => {
    await contractService.connect();
    const result = await contractService.createTask('Test Task', 'Description', '0xhash', [1, 2], 7200);
    expect(mockContractMethods.createTask).toHaveBeenCalledWith('Test Task', 'Description', '0xhash', [1, 2], 7200);
    expect(result.receipt).toBeDefined();
    expect(result.chainTaskId).toBeDefined();
  });

  it('should create a task with default duration', async () => {
    await contractService.connect();
    const result = await contractService.createTask('Test Task', 'Description', '0xhash', [1, 2]);
    expect(mockContractMethods.createTask).toHaveBeenCalledWith('Test Task', 'Description', '0xhash', [1, 2], 3600);
    expect(result.receipt).toBeDefined();
  });

  it('should get a task', async () => {
    await contractService.connect();
    const task = await contractService.getTask(1);
    expect(task).toEqual({ id: 1n, title: 'Test Task' });
  });

  it('should get task phase', async () => {
    await contractService.connect();
    const phase = await contractService.getTaskPhase(1);
    expect(phase).toBe(1);
  });

  it('should submit a vote with llmId', async () => {
    await contractService.connect();
    await contractService.submitVote(1, 2, '0xdecisionhash');
    expect(mockContractMethods.submitVote).toHaveBeenCalledWith(1, 2, '0xdecisionhash');
  });

  it('should set final decision', async () => {
    await contractService.connect();
    await contractService.setFinalDecision(1, '0xdecisionhash');
    expect(mockContractMethods.setFinalDecision).toHaveBeenCalledWith(1, '0xdecisionhash');
  });

  it('should update phase', async () => {
    await contractService.connect();
    await contractService.updatePhase(1, 2);
    expect(mockContractMethods.updatePhase).toHaveBeenCalledWith(1, 2);
  });

  it('should get balance from PaymentManager', async () => {
    await contractService.connect();
    const balance = await contractService.getBalance('0xUserAddress');
    expect(balance).toBe(1000000000000000000n);
    expect(mockContractMethods.getBalance).toHaveBeenCalledWith('0xUserAddress');
  });

  it('should charge for usage', async () => {
    await contractService.connect();
    await contractService.chargeForUsage('0xUserAddress', 'task_123', 0.01);
    expect(mockContractMethods.chargeForUsage).toHaveBeenCalled();
  });

  it('should return wallet address', () => {
    expect(contractService.getWalletAddress()).toBe('0xTestWalletAddress');
  });

  it('should return provider', () => {
    expect(contractService.getProvider()).toBeDefined();
  });
});
