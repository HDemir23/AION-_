// SPDX-License-Identifier: MIT
pragma solidity ^0.8.28;

import "forge-std/Test.sol";
import "../src/ReputationSystem.sol";

contract ReputationSystemTest is Test {
    ReputationSystem public rep;
    address public owner = address(this);
    address public authed = address(0x1);
    address public attacker = address(0x2);

    function setUp() public {
        rep = new ReputationSystem();
        rep.setAuthorized(authed, true);
    }

    // -- Access Control --

    function test_onlyAuthorizedCanUpdateReputation() public {
        vm.prank(attacker);
        vm.expectRevert("Unauthorized");
        rep.updateReputation(1, int256(10 * 1e18));
    }

    function test_onlyAuthorizedCanRecordVote() public {
        vm.prank(attacker);
        vm.expectRevert("Unauthorized");
        rep.recordVote(1, 1, 2, int256(5 * 1e18));
    }

    function test_onlyOwnerCanSetAuthorized() public {
        vm.prank(attacker);
        vm.expectRevert("Only owner");
        rep.setAuthorized(address(0x9), true);
    }

    function test_canRevokeAuthorization() public {
        rep.setAuthorized(authed, false);
        vm.prank(authed);
        vm.expectRevert("Unauthorized");
        rep.updateReputation(1, int256(10 * 1e18));
    }

    // -- Reputation Updates --

    function test_updateReputationSuccess() public {
        vm.prank(authed);
        rep.updateReputation(1, int256(10 * 1e18));
        assertEq(rep.getReputation(1), 10 * 1e18);
    }

    function test_reputationBoundsMin() public {
        vm.prank(authed);
        rep.updateReputation(1, -int256(999 * 1e18));
        assertEq(rep.getReputation(1), 0);
    }

    function test_reputationBoundsMax() public {
        vm.prank(authed);
        rep.updateReputation(1, int256(999 * 1e18));
        assertEq(rep.getReputation(1), 100 * 1e18);
    }

    // -- Vote Recording --

    function test_recordVoteSuccess() public {
        vm.prank(authed);
        rep.recordVote(100, 1, 2, int256(5 * 1e18));
        assertEq(rep.getVoteCount(2), 1);
        assertGt(rep.getLastActivity(2), 0);
    }

    // -- Decay --

    function test_noDecayBeforePeriod() public {
        vm.prank(authed);
        rep.updateReputation(1, int256(50 * 1e18));
        assertEq(rep.calculateDecay(1), 0);
    }

    function test_decayAfterOnePeriod() public {
        vm.prank(authed);
        rep.updateReputation(1, int256(50 * 1e18));

        vm.warp(block.timestamp + 31 days);
        assertEq(rep.calculateDecay(1), 5); // 1 period * 5%
    }

    function test_decayMaxCap() public {
        vm.prank(authed);
        rep.updateReputation(1, int256(50 * 1e18));

        vm.warp(block.timestamp + 365 days);
        // 12 periods * 5 = 60, but capped at 50
        assertEq(rep.calculateDecay(1), 50);
    }

    function test_applyDecay() public {
        vm.prank(authed);
        rep.updateReputation(1, int256(80 * 1e18));

        vm.warp(block.timestamp + 61 days); // 2 periods = 10% decay

        vm.prank(authed);
        rep.applyDecay(1);
        // 80e18 - (80e18 * 10 / 100) = 72e18
        assertEq(rep.getReputation(1), 72 * 1e18);
    }

    function test_applyDecayOnlyAuthorized() public {
        vm.prank(attacker);
        vm.expectRevert("Unauthorized");
        rep.applyDecay(1);
    }

    // -- Pause --

    function test_pauseBlocksUpdate() public {
        rep.pause();
        vm.prank(authed);
        vm.expectRevert("Contract paused");
        rep.updateReputation(1, int256(10 * 1e18));
    }

    function test_pauseBlocksRecordVote() public {
        rep.pause();
        vm.prank(authed);
        vm.expectRevert("Contract paused");
        rep.recordVote(1, 1, 2, int256(5 * 1e18));
    }

    function test_onlyOwnerCanPause() public {
        vm.prank(attacker);
        vm.expectRevert("Only owner");
        rep.pause();
    }
}
