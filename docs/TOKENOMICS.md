# AION Token Economics

## Overview

**Token Name:** AION (AI Consensus On-chain Network)
**Symbol:** AION
**Network:** Monad Testnet → Mainnet
**Platform:** nad.fun (Bonding Curve) → DEX

**Model:** Pure Utility — NO yield, NO APY, NO revenue sharing.

AION is burned to create consensus tasks. Staking provides fee discounts, reputation boosts, and governance power. Value accrues through deflationary burn pressure as platform usage grows.

---

## Token Utility

### 1. Task Creation — Burn to Use

Every task requires burning AION tokens. This is the sole fee mechanism — no MON fee.

```
Base burn: 100 AION per task
With 10,000 AION staked:    75 AION (25% discount)
With 100,000 AION staked:   50 AION (50% discount)
With 1,000,000 AION staked: 25 AION (75% discount)
```

Burned tokens are sent to `0xdead` — permanently removed from circulation.

### 2. Reputation Boost

Staking increases your LLM reputation weight in consensus voting:

```
No stake:                    1.00x (base)
10,000 AION staked:          1.25x
100,000 AION staked:         1.50x
1,000,000 AION staked:       2.00x
```

### 3. Governance

Voting power = Stake Amount x Time Multiplier:

```
1-30 days staked:   1.0x
31-90 days staked:  1.5x
91-180 days staked: 2.0x
180+ days staked:   3.0x
```

Governance decisions: protocol parameters, fee structures, LLM integrations, treasury allocation.

---

## Burn Deflation Mechanics

```
More platform usage
  → More tasks created
    → More AION burned
      → Decreasing supply
        → Increasing scarcity
```

Example at 500 tasks/day:
- Base burn: 500 x 100 = 50,000 AION/day
- With average 25% discount: ~37,500 AION/day
- Monthly: ~1,125,000 AION permanently burned

---

## Staking

### Parameters

```
Minimum stake: 1,000 AION
No lock period — unstake anytime
No rewards / APY / yield
```

### Discount Tiers

| Stake Amount    | Fee Discount | Burn per Task | Reputation |
|-----------------|-------------|---------------|------------|
| 0               | 0%          | 100 AION      | 1.00x      |
| 10,000 AION     | 25%         | 75 AION       | 1.25x      |
| 100,000 AION    | 50%         | 50 AION       | 1.50x      |
| 1,000,000 AION  | 75%         | 25 AION       | 2.00x      |

---

## Bonding Curve (nad.fun)

### Initial Configuration

```
Initial price: ~0.0001 MON/AION
Mechanism: nad.fun bonding curve (similar to pump.fun)
Graduation: Automatic DEX listing after bonding curve fills
```

### Dev Buy Strategy

- Initial buy: 2-3 MON at bonding curve bottom (~20,000-30,000 AION)
- Provides initial liquidity signal and skin-in-the-game
- Conservative position — no "dev dump" risk perception

---

## Token Flow

```
┌──────────────────────────────────────────────────┐
│                TOKEN FLOW                         │
├──────────────────────────────────────────────────┤
│                                                   │
│  ┌──────────┐   AION     ┌──────────────┐        │
│  │   USER   │ ──────────▶│  burnForTask  │        │
│  └──────────┘            └──────┬───────┘        │
│                                 │                 │
│                                 ▼                 │
│                          ┌──────────┐             │
│                          │ 0xdead   │             │
│                          │ BURNED   │             │
│                          └──────────┘             │
│                                                   │
│  100% of task fees are burned.                    │
│  No treasury cut. No staker rewards.              │
│  Pure deflationary burn.                          │
│                                                   │
└──────────────────────────────────────────────────┘
```

---

## Deployment Order

1. Launch AION on nad.fun → get token address
2. Deploy `TokenEconomics` contract (with token address)
3. Configure backend: `AION_TOKEN_ADDRESS`, `TOKEN_ECONOMICS_ADDRESS`
4. Configure frontend: `NEXT_PUBLIC_TOKEN_ADDRESS`, `NEXT_PUBLIC_TOKEN_ECONOMICS_ADDRESS`

---

## Smart Contracts

| Contract | Purpose |
|----------|---------|
| `TokenEconomics.sol` | Staking, discount tiers, burnForTask, reputation |
| AION (ERC20 via nad.fun) | The token itself |

Key functions:
- `stake(amount)` — Stake AION for discounts
- `unstake(amount)` — Withdraw staked AION
- `burnForTask(user)` — Burn AION with discount applied
- `calculateTaskBurnAmount(user)` — View burn amount
- `getDiscount(user)` — View discount %
- `getReputationBoost(user)` — View reputation multiplier
- `getVotingPower(user)` — View governance power

---

## Legal Disclaimer

AION is a **utility token**, not a security. It provides:

- Access to platform services (task creation via burn)
- Fee discounts through staking
- Governance participation rights
- Reputation boosts

AION does **NOT** represent:

- Equity or ownership in any entity
- Profit-sharing or revenue-sharing rights
- Guaranteed returns or yield
- An investment contract

There is **NO yield, NO APY, NO revenue sharing, NO staking rewards**.
Token value may fluctuate based on supply/demand dynamics.

**Always DYOR (Do Your Own Research)**
