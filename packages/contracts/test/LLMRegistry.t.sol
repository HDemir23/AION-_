// SPDX-License-Identifier: MIT
pragma solidity ^0.8.28;

import "forge-std/Test.sol";
import "../src/LLMRegistry.sol";

contract LLMRegistryTest is Test {
    LLMRegistry public registry;
    address public owner = address(this);
    address public user1 = address(0x1);
    address public repSystem = address(0x2);
    address public attacker = address(0x3);

    receive() external payable {}

    function setUp() public {
        registry = new LLMRegistry();
        registry.setReputationSystem(repSystem);
        vm.deal(user1, 10 ether);
        vm.deal(attacker, 10 ether);
    }

    // -- Registration --

    function test_registerLLMSuccess() public {
        vm.prank(user1);
        uint256 id = registry.registerLLM{value: 0.01 ether}("model-1", "http://ep", keccak256("meta"));
        assertEq(id, 1);
        assertEq(registry.llmCount(), 1);
        assertEq(registry.modelIdToLLMId("model-1"), 1);
    }

    function test_registerInsufficientFee() public {
        vm.prank(user1);
        vm.expectRevert("Insufficient fee");
        registry.registerLLM{value: 0.001 ether}("model-1", "http://ep", keccak256("meta"));
    }

    function test_registerDuplicateModelId() public {
        vm.startPrank(user1);
        registry.registerLLM{value: 0.01 ether}("model-1", "http://ep", keccak256("meta"));
        vm.expectRevert("Model already registered");
        registry.registerLLM{value: 0.01 ether}("model-1", "http://ep2", keccak256("meta2"));
        vm.stopPrank();
    }

    function test_registerEmptyModelId() public {
        vm.prank(user1);
        vm.expectRevert("Model ID required");
        registry.registerLLM{value: 0.01 ether}("", "http://ep", keccak256("meta"));
    }

    function test_registerRefundsExcess() public {
        uint256 before = user1.balance;
        vm.prank(user1);
        registry.registerLLM{value: 1 ether}("model-1", "http://ep", keccak256("meta"));
        assertEq(user1.balance, before - 0.01 ether);
    }

    // -- Deactivation / Reactivation --

    function test_deactivateAndReregister() public {
        vm.prank(user1);
        uint256 id = registry.registerLLM{value: 0.01 ether}("model-1", "http://ep", keccak256("meta"));

        vm.prank(user1);
        registry.deactivateLLM(id);
        assertEq(registry.modelIdToLLMId("model-1"), 0); // cleared

        // Another user can register the same modelId now
        vm.deal(address(0x9), 1 ether);
        vm.prank(address(0x9));
        uint256 newId = registry.registerLLM{value: 0.01 ether}("model-1", "http://ep2", keccak256("meta2"));
        assertEq(newId, 2);
    }

    function test_reactivateLLM() public {
        vm.prank(user1);
        uint256 id = registry.registerLLM{value: 0.01 ether}("model-1", "http://ep", keccak256("meta"));
        vm.prank(user1);
        registry.deactivateLLM(id);

        vm.prank(user1);
        registry.reactivateLLM(id);
        assertEq(registry.modelIdToLLMId("model-1"), id);
    }

    function test_reactivateFailsIfModelIdTaken() public {
        vm.prank(user1);
        uint256 id1 = registry.registerLLM{value: 0.01 ether}("model-1", "http://ep", keccak256("meta"));
        vm.prank(user1);
        registry.deactivateLLM(id1);

        // Someone else registers same modelId
        vm.deal(address(0x9), 1 ether);
        vm.prank(address(0x9));
        registry.registerLLM{value: 0.01 ether}("model-1", "http://ep2", keccak256("meta2"));

        vm.prank(user1);
        vm.expectRevert("Model ID taken by another LLM");
        registry.reactivateLLM(id1);
    }

    function test_ownerCanDeactivateAnyLLM() public {
        vm.prank(user1);
        uint256 id = registry.registerLLM{value: 0.01 ether}("model-1", "http://ep", keccak256("meta"));

        // Owner (not llm owner) can deactivate
        registry.deactivateLLM(id);
    }

    function test_attackerCannotDeactivate() public {
        vm.prank(user1);
        uint256 id = registry.registerLLM{value: 0.01 ether}("model-1", "http://ep", keccak256("meta"));

        vm.prank(attacker);
        vm.expectRevert("Not authorized");
        registry.deactivateLLM(id);
    }

    // -- Reputation --

    function test_updateReputationOnlyRepSystem() public {
        vm.prank(user1);
        registry.registerLLM{value: 0.01 ether}("model-1", "http://ep", keccak256("meta"));

        vm.prank(attacker);
        vm.expectRevert("Only reputation system");
        registry.updateReputation(1, int256(10 * 1e18));
    }

    function test_updateReputationSuccess() public {
        vm.prank(user1);
        registry.registerLLM{value: 0.01 ether}("model-1", "http://ep", keccak256("meta"));

        vm.prank(repSystem);
        registry.updateReputation(1, int256(10 * 1e18));
        assertEq(registry.getReputation(1), 60 * 1e18);
    }

    function test_reputationBoundsMin() public {
        vm.prank(user1);
        registry.registerLLM{value: 0.01 ether}("model-1", "http://ep", keccak256("meta"));

        vm.prank(repSystem);
        registry.updateReputation(1, -int256(200 * 1e18));
        assertEq(registry.getReputation(1), 0);
    }

    function test_reputationBoundsMax() public {
        vm.prank(user1);
        registry.registerLLM{value: 0.01 ether}("model-1", "http://ep", keccak256("meta"));

        vm.prank(repSystem);
        registry.updateReputation(1, int256(200 * 1e18));
        assertEq(registry.getReputation(1), 100 * 1e18);
    }

    // -- Fee Withdrawal --

    function test_withdrawFeesSuccess() public {
        vm.prank(user1);
        registry.registerLLM{value: 0.01 ether}("model-1", "http://ep", keccak256("meta"));

        uint256 before = owner.balance;
        registry.withdrawFees();
        assertEq(owner.balance, before + 0.01 ether);
    }

    function test_withdrawFeesOnlyOwner() public {
        vm.prank(attacker);
        vm.expectRevert("Only owner");
        registry.withdrawFees();
    }

    // -- Active LLMs --

    function test_getActiveLLMs() public {
        vm.startPrank(user1);
        registry.registerLLM{value: 0.01 ether}("m1", "http://1", keccak256("1"));
        registry.registerLLM{value: 0.01 ether}("m2", "http://2", keccak256("2"));
        registry.registerLLM{value: 0.01 ether}("m3", "http://3", keccak256("3"));
        registry.deactivateLLM(2);
        vm.stopPrank();

        uint256[] memory active = registry.getActiveLLMs(0, 100);
        assertEq(active.length, 2);
        assertEq(active[0], 1);
        assertEq(active[1], 3);
    }

    // -- Pause --

    function test_pauseBlocksRegistration() public {
        registry.pause();
        vm.prank(user1);
        vm.expectRevert("Contract paused");
        registry.registerLLM{value: 0.01 ether}("model-1", "http://ep", keccak256("meta"));
    }
}
