import { ethers } from 'ethers'
import { logger } from '../../utils/logger.js'

const TOKEN_ECONOMICS_ABI = [
  'function calculateTaskBurnAmount(address user) external view returns (uint256)',
  'function totalBurned() external view returns (uint256)',
  'function BURN_PER_TASK() external view returns (uint256)',
  'function getDiscount(address user) external view returns (uint256)',
  'event TokensBurnedForTask(address indexed user, uint256 amount, uint256 discountApplied, uint256 totalBurned)',
]

const RPC_URL = process.env.MONAD_RPC_URL || process.env.MONAD_TESTNET_RPC || 'https://testnet-rpc.monad.xyz'
const TOKEN_ECONOMICS_ADDRESS = process.env.TOKEN_ECONOMICS_ADDRESS || ''
const VERIFY_BURN = process.env.VERIFY_BURN === 'true'

class TokenEconomicsService {
  private provider: ethers.JsonRpcProvider
  private contract: ethers.Contract | null = null

  constructor() {
    this.provider = new ethers.JsonRpcProvider(RPC_URL)

    if (TOKEN_ECONOMICS_ADDRESS) {
      this.contract = new ethers.Contract(TOKEN_ECONOMICS_ADDRESS, TOKEN_ECONOMICS_ABI, this.provider)
      logger.info({ address: TOKEN_ECONOMICS_ADDRESS }, 'TokenEconomics contract initialized')
    } else {
      logger.warn('TOKEN_ECONOMICS_ADDRESS not set — burn verification disabled')
    }
  }

  /**
   * Get burn amount for a user (applies stake-based discount)
   */
  async calculateTaskBurnAmount(userAddress: string): Promise<{
    baseBurn: string
    discount: number
    actualBurn: string
  }> {
    if (!this.contract) {
      return { baseBurn: '100.0', discount: 0, actualBurn: '100.0' }
    }

    try {
      const [burnAmount, discount, baseBurn] = await Promise.all([
        this.contract.calculateTaskBurnAmount(userAddress) as Promise<bigint>,
        this.contract.getDiscount(userAddress) as Promise<bigint>,
        this.contract.BURN_PER_TASK() as Promise<bigint>,
      ])

      return {
        baseBurn: ethers.formatEther(baseBurn),
        discount: Number(discount),
        actualBurn: ethers.formatEther(burnAmount),
      }
    } catch (err) {
      logger.error({ err, userAddress }, 'Failed to calculate burn amount')
      return { baseBurn: '100.0', discount: 0, actualBurn: '100.0' }
    }
  }

  /**
   * Verify a burn transaction on-chain
   */
  async verifyBurnTransaction(txHash: string, userAddress: string): Promise<{
    verified: boolean
    burnedAmount?: string
    error?: string
  }> {
    if (!VERIFY_BURN) {
      logger.info({ txHash, userAddress }, 'Burn verification skipped (VERIFY_BURN=false)')
      return { verified: true }
    }

    if (!this.contract) {
      return { verified: false, error: 'TokenEconomics contract not configured' }
    }

    try {
      const receipt = await this.provider.getTransactionReceipt(txHash)
      if (!receipt) {
        return { verified: false, error: 'Transaction not found' }
      }

      if (receipt.status !== 1) {
        return { verified: false, error: 'Transaction failed' }
      }

      // Parse TokensBurnedForTask events from receipt
      const iface = new ethers.Interface(TOKEN_ECONOMICS_ABI)
      for (const log of receipt.logs) {
        try {
          const parsed = iface.parseLog({ topics: log.topics as string[], data: log.data })
          if (parsed && parsed.name === 'TokensBurnedForTask') {
            const eventUser = parsed.args[0].toLowerCase()
            if (eventUser === userAddress.toLowerCase()) {
              return {
                verified: true,
                burnedAmount: ethers.formatEther(parsed.args[1]),
              }
            }
          }
        } catch {
          // Not our event, skip
        }
      }

      return { verified: false, error: 'Burn event not found in transaction' }
    } catch (err) {
      logger.error({ err, txHash }, 'Failed to verify burn transaction')
      return { verified: false, error: 'Verification failed' }
    }
  }

  /**
   * Get total burned from on-chain
   */
  async getTotalBurned(): Promise<string> {
    if (!this.contract) {
      return '0'
    }

    try {
      const total = await this.contract.totalBurned() as bigint
      return ethers.formatEther(total)
    } catch (err) {
      logger.error({ err }, 'Failed to get total burned')
      return '0'
    }
  }

  get isConfigured(): boolean {
    return !!this.contract
  }

  get verifyEnabled(): boolean {
    return VERIFY_BURN
  }
}

export const tokenEconomicsService = new TokenEconomicsService()
