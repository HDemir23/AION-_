// SPDX-License-Identifier: MIT
pragma solidity ^0.8.28;

import "@openzeppelin/contracts/token/ERC20/IERC20.sol";
import "@openzeppelin/contracts/token/ERC20/utils/SafeERC20.sol";
import "@openzeppelin/contracts/utils/ReentrancyGuard.sol";
import "@openzeppelin/contracts/access/Ownable.sol";
import "@openzeppelin/contracts/utils/Pausable.sol";

/**
 * @title TokenEconomics
 * @notice Handles staking for fee discounts, reputation boost, governance, and token burn.
 *         No yield / APY / revenue sharing — pure utility staking.
 */
contract TokenEconomics is ReentrancyGuard, Ownable, Pausable {
    using SafeERC20 for IERC20;

    // ============ Constants ============

    uint256 public constant MIN_STAKE = 1000 * 10**18;       // 1,000 AION minimum
    uint256 public constant MAX_DISCOUNT = 75;               // 75% max discount
    uint256 public constant REPUTATION_MULTIPLIER_BASE = 100; // 100 = 1x
    uint256 public constant BURN_PER_TASK = 100 * 10**18;    // 100 AION per task
    uint256 public constant MAX_TIERS = 10;                  // Max discount tiers

    // ============ State Variables ============

    IERC20 public immutable aionToken;

    struct StakeInfo {
        uint256 amount;
        uint256 startTime;
    }

    mapping(address => StakeInfo) public stakes;
    uint256 public totalStaked;
    uint256 public totalBurned;

    // Fee discount tiers
    struct DiscountTier {
        uint256 stakeRequired;
        uint256 discountPercent;
    }

    DiscountTier[] public discountTiers;

    // ============ Events ============

    event Staked(address indexed user, uint256 amount);
    event Unstaked(address indexed user, uint256 amount);
    event TokensBurned(uint256 amount, uint256 totalBurned);
    event TokensBurnedForTask(address indexed user, uint256 amount, uint256 discountApplied, uint256 totalBurned);
    event DiscountApplied(address indexed user, uint256 discountPercent);

    // ============ Constructor ============

    constructor(address _aionToken) Ownable(msg.sender) {
        require(_aionToken != address(0), "Invalid token address");
        aionToken = IERC20(_aionToken);

        // Initialize discount tiers (10x — tokens are cheap on bonding curve)
        discountTiers.push(DiscountTier(10000 * 10**18, 25));    // 10,000 AION = 25%
        discountTiers.push(DiscountTier(100000 * 10**18, 50));   // 100,000 AION = 50%
        discountTiers.push(DiscountTier(1000000 * 10**18, 75));  // 1,000,000 AION = 75%
    }

    // ============ Staking Functions ============

    /**
     * @notice Stake AION tokens for fee discounts and reputation boost
     */
    function stake(uint256 amount) external nonReentrant whenNotPaused {
        require(amount >= MIN_STAKE, "Below minimum stake (1000 AION)");

        StakeInfo storage userStake = stakes[msg.sender];

        if (userStake.amount == 0) {
            userStake.startTime = block.timestamp;
        }

        userStake.amount += amount;
        totalStaked += amount;

        aionToken.safeTransferFrom(msg.sender, address(this), amount);

        emit Staked(msg.sender, amount);
    }

    /**
     * @notice Unstake AION tokens
     */
    function unstake(uint256 amount) external nonReentrant whenNotPaused {
        StakeInfo storage userStake = stakes[msg.sender];
        require(userStake.amount >= amount, "Insufficient staked amount");

        userStake.amount -= amount;
        totalStaked -= amount;

        if (userStake.amount == 0) {
            userStake.startTime = 0;
        }

        aionToken.safeTransfer(msg.sender, amount);

        emit Unstaked(msg.sender, amount);
    }

    // ============ Burn Function ============

    /**
     * @notice Burn AION tokens (generic burn, any amount)
     */
    function burnTokens(uint256 amount) external nonReentrant {
        aionToken.safeTransferFrom(msg.sender, address(0xdead), amount);
        totalBurned += amount;
        emit TokensBurned(amount, totalBurned);
    }

    /**
     * @notice Burn AION to create a task. Applies stake-based discount.
     *         Uses msg.sender to prevent unauthorized burns of other users' tokens.
     * @return burnedAmount The actual amount burned after discount
     */
    function burnForTask() external nonReentrant whenNotPaused returns (uint256 burnedAmount) {
        uint256 discountPercent = this.getDiscount(msg.sender);
        burnedAmount = BURN_PER_TASK * (100 - discountPercent) / 100;
        require(burnedAmount > 0, "Invalid burn amount");
        aionToken.safeTransferFrom(msg.sender, address(0xdead), burnedAmount);
        totalBurned += burnedAmount;
        emit TokensBurnedForTask(msg.sender, burnedAmount, discountPercent, totalBurned);
    }

    /**
     * @notice Calculate how much AION a user would burn for a task
     */
    function calculateTaskBurnAmount(address user) external view returns (uint256) {
        uint256 discountPercent = this.getDiscount(user);
        return BURN_PER_TASK * (100 - discountPercent) / 100;
    }

    // ============ Fee Discount Functions ============

    /**
     * @notice Get discount percentage for a user
     */
    function getDiscount(address user) external view returns (uint256) {
        uint256 stakedAmount = stakes[user].amount;

        for (uint256 i = discountTiers.length; i > 0; i--) {
            if (stakedAmount >= discountTiers[i - 1].stakeRequired) {
                return discountTiers[i - 1].discountPercent;
            }
        }

        return 0;
    }

    /**
     * @notice Calculate discounted fee
     */
    function calculateDiscountedFee(address user, uint256 baseFee) external view returns (uint256) {
        uint256 disc = this.getDiscount(user);
        return baseFee * (100 - disc) / 100;
    }

    // ============ Reputation Functions ============

    /**
     * @notice Get reputation boost for a user (100 = 1x, 200 = 2x)
     */
    function getReputationBoost(address user) external view returns (uint256) {
        uint256 stakedAmount = stakes[user].amount;
        if (stakedAmount >= 1000000 * 10**18) return 200;  // 1M AION = 2x
        if (stakedAmount >= 100000 * 10**18) return 150;   // 100k AION = 1.5x
        if (stakedAmount >= 10000 * 10**18) return 125;    // 10k AION = 1.25x
        return REPUTATION_MULTIPLIER_BASE;
    }

    // ============ Governance Functions ============

    /**
     * @notice Get voting power (stake * time multiplier)
     */
    function getVotingPower(address user) external view returns (uint256) {
        StakeInfo storage userStake = stakes[user];
        if (userStake.amount == 0) return 0;

        uint256 timeStaked = block.timestamp - userStake.startTime;
        uint256 timeMultiplier = 100;

        if (timeStaked >= 180 days) timeMultiplier = 300;
        else if (timeStaked >= 90 days) timeMultiplier = 200;
        else if (timeStaked >= 30 days) timeMultiplier = 150;

        return userStake.amount * timeMultiplier / 100;
    }

    // ============ View Functions ============

    /**
     * @notice Get user stake info
     */
    function getStakeInfo(address user) external view returns (
        uint256 amount,
        uint256 startTime,
        uint256 reputationBoost,
        uint256 discount,
        uint256 votingPower
    ) {
        return (
            stakes[user].amount,
            stakes[user].startTime,
            this.getReputationBoost(user),
            this.getDiscount(user),
            this.getVotingPower(user)
        );
    }

    function getDiscountTiers() external view returns (DiscountTier[] memory) {
        return discountTiers;
    }

    // ============ Admin Functions ============

    function pause() external onlyOwner { _pause(); }
    function unpause() external onlyOwner { _unpause(); }

    function addDiscountTier(uint256 stakeRequired, uint256 discountPercent) external onlyOwner {
        require(discountPercent <= MAX_DISCOUNT, "Discount too high");
        require(discountTiers.length < MAX_TIERS, "Max tiers reached");
        if (discountTiers.length > 0) {
            require(stakeRequired > discountTiers[discountTiers.length - 1].stakeRequired, "Must add in ascending order");
        }
        discountTiers.push(DiscountTier(stakeRequired, discountPercent));
    }
}
