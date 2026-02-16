// SPDX-License-Identifier: MIT
pragma solidity ^0.8.28;

import "forge-std/Test.sol";
import "../src/TokenEconomics.sol";
import "@openzeppelin/contracts/token/ERC20/ERC20.sol";

/// @dev Simple ERC20 for testing
contract MockAION is ERC20 {
    constructor() ERC20("AION", "AION") {}

    function mint(address to, uint256 amount) external {
        _mint(to, amount);
    }
}

contract TokenEconomicsTest is Test {
    TokenEconomics public te;
    MockAION public aion;

    address public alice = address(0xA11CE);
    address public bob = address(0xB0B);

    uint256 constant BURN_AMT = 100 * 10**18; // 100 AION per task

    function setUp() public {
        aion = new MockAION();
        te = new TokenEconomics(address(aion));

        // Fund test users
        aion.mint(alice, 2_000_000 * 10**18);
        aion.mint(bob, 2_000_000 * 10**18);

        // Approve staking + burn contract
        vm.prank(alice);
        aion.approve(address(te), type(uint256).max);
        vm.prank(bob);
        aion.approve(address(te), type(uint256).max);
    }

    // ===== burnForTask tests =====

    function testBurnForTaskNoDiscount() public {
        // No staking → full 100 AION burn
        uint256 balBefore = aion.balanceOf(alice);

        vm.prank(alice);
        uint256 burned = te.burnForTask();

        assertEq(burned, BURN_AMT, "Should burn 100 AION");
        assertEq(aion.balanceOf(alice), balBefore - BURN_AMT, "Balance should decrease by 100 AION");
        assertEq(te.totalBurned(), BURN_AMT, "totalBurned should be 100 AION");
    }

    function testBurnForTaskWith25Discount() public {
        // Stake 10,000 AION → 25% discount → burn 75 AION
        vm.prank(alice);
        te.stake(10_000 * 10**18);

        vm.prank(alice);
        uint256 burned = te.burnForTask();

        assertEq(burned, 75 * 10**18, "Should burn 75 AION (25% discount)");
    }

    function testBurnForTaskWith50Discount() public {
        // Stake 100,000 AION → 50% discount → burn 50 AION
        vm.prank(alice);
        te.stake(100_000 * 10**18);

        vm.prank(alice);
        uint256 burned = te.burnForTask();

        assertEq(burned, 50 * 10**18, "Should burn 50 AION (50% discount)");
    }

    function testBurnForTaskWith75Discount() public {
        // Stake 1,000,000 AION → 75% discount → burn 25 AION
        vm.prank(alice);
        te.stake(1_000_000 * 10**18);

        vm.prank(alice);
        uint256 burned = te.burnForTask();

        assertEq(burned, 25 * 10**18, "Should burn 25 AION (75% discount)");
    }

    function testBurnEmitsEvent() public {
        vm.expectEmit(true, false, false, true);
        emit TokenEconomics.TokensBurnedForTask(alice, BURN_AMT, 0, BURN_AMT);

        vm.prank(alice);
        te.burnForTask();
    }

    function testMultipleBurnsCumulative() public {
        // 3 burns → totalBurned = 300 AION
        vm.prank(alice);
        te.burnForTask();
        vm.prank(bob);
        te.burnForTask();
        vm.prank(alice);
        te.burnForTask();

        assertEq(te.totalBurned(), 300 * 10**18, "totalBurned should be 300 AION");
    }

    function testCalculateTaskBurnAmount() public {
        // No stake
        assertEq(te.calculateTaskBurnAmount(alice), BURN_AMT);

        // 25% discount
        vm.prank(alice);
        te.stake(10_000 * 10**18);
        assertEq(te.calculateTaskBurnAmount(alice), 75 * 10**18);

        // 75% discount
        vm.prank(alice);
        te.stake(990_000 * 10**18); // total = 1M
        assertEq(te.calculateTaskBurnAmount(alice), 25 * 10**18);
    }

    // ===== Stake tier tests (10x amounts) =====

    function testDiscountTiers10x() public {
        // No stake → 0%
        assertEq(te.getDiscount(alice), 0);

        // 9,999 AION → still 0%
        vm.prank(alice);
        te.stake(9_999 * 10**18);
        assertEq(te.getDiscount(alice), 0);

        // Add 1 more → 10,000 → 25%
        vm.prank(alice);
        te.stake(1_000 * 10**18); // total 10,999
        assertEq(te.getDiscount(alice), 25);

        // 100,000 → 50%
        vm.prank(alice);
        te.stake(89_001 * 10**18); // total 100,000
        assertEq(te.getDiscount(alice), 50);

        // 1,000,000 → 75%
        vm.prank(alice);
        te.stake(900_000 * 10**18); // total 1,000,000
        assertEq(te.getDiscount(alice), 75);
    }

    function testReputationBoost10x() public {
        // No stake → 100 (1x)
        assertEq(te.getReputationBoost(alice), 100);

        // 10,000 → 125 (1.25x)
        vm.prank(alice);
        te.stake(10_000 * 10**18);
        assertEq(te.getReputationBoost(alice), 125);

        // 100,000 → 150 (1.5x)
        vm.prank(alice);
        te.stake(90_000 * 10**18);
        assertEq(te.getReputationBoost(alice), 150);

        // 1,000,000 → 200 (2x)
        vm.prank(alice);
        te.stake(900_000 * 10**18);
        assertEq(te.getReputationBoost(alice), 200);
    }

    function testMinStake1000() public {
        // Below 1,000 should revert
        vm.prank(alice);
        vm.expectRevert("Below minimum stake (1000 AION)");
        te.stake(999 * 10**18);

        // Exactly 1,000 should succeed
        vm.prank(alice);
        te.stake(1_000 * 10**18);
        assertEq(te.totalStaked(), 1_000 * 10**18);
    }

    function testBurnPerTask100() public {
        assertEq(te.BURN_PER_TASK(), 100 * 10**18);
    }

    // ===== Security: burnForTask uses msg.sender =====

    function testBurnForTaskUseMsgSender() public {
        // Bob cannot burn Alice's tokens by calling burnForTask
        // burnForTask() now uses msg.sender, so Bob burns his own tokens
        uint256 aliceBefore = aion.balanceOf(alice);
        uint256 bobBefore = aion.balanceOf(bob);

        vm.prank(bob);
        te.burnForTask();

        assertEq(aion.balanceOf(alice), aliceBefore, "Alice balance should not change");
        assertEq(aion.balanceOf(bob), bobBefore - BURN_AMT, "Bob should burn his own tokens");
    }

    // ===== Discount tier ordering =====

    function testAddDiscountTierOrdering() public {
        // Constructor adds tiers at 10k, 100k, 1M
        // Adding a tier below last (1M) should revert
        vm.expectRevert("Must add in ascending order");
        te.addDiscountTier(500_000 * 10**18, 60);

        // Adding above last (1M) should succeed
        te.addDiscountTier(5_000_000 * 10**18, 75);
    }

    function testMaxTiersLimit() public {
        // Constructor adds 3 tiers. MAX_TIERS = 10, so we can add 7 more.
        uint256 base = 2_000_000 * 10**18;
        for (uint256 i = 0; i < 7; i++) {
            te.addDiscountTier(base + i * 1_000_000 * 10**18, 75);
        }
        // 11th tier should revert
        vm.expectRevert("Max tiers reached");
        te.addDiscountTier(100_000_000 * 10**18, 75);
    }
}
