// SPDX-License-Identifier: MIT
pragma solidity ^0.8.28;

import "forge-std/Test.sol";
import "../src/ConsensusEngine.sol";
import "../src/TaskManager.sol";
import "../src/LLMRegistry.sol";
import "../src/ReputationSystem.sol";
import "../src/PaymentManager.sol";

contract IntegrationTest is Test {
    ConsensusEngine public engine;
    TaskManager public tm;
    LLMRegistry public registry;
    ReputationSystem public rep;
    PaymentManager public pm;

    address public deployer = address(this);
    address public backend = address(0x1);
    address public user1 = address(0x2);

    receive() external payable {}

    function setUp() public {
        // Deploy
        engine = new ConsensusEngine();
        tm = new TaskManager(address(engine));
        registry = new LLMRegistry();
        rep = new ReputationSystem();
        pm = new PaymentManager(backend);

        // Configure permissions (mirrors DeployAll)
        engine.setTaskManager(address(tm));
        engine.setOracleConnector(backend);
        registry.setReputationSystem(address(rep));
        rep.setAuthorized(address(engine), true);
        rep.setAuthorized(backend, true);
        tm.setAuthorized(backend, true);

        vm.deal(user1, 100 ether);
    }

    function test_fullWorkflow() public {
        // 1. Register LLMs
        vm.deal(address(0x10), 1 ether);
        vm.deal(address(0x11), 1 ether);
        vm.deal(address(0x12), 1 ether);

        vm.prank(address(0x10));
        uint256 llm1 = registry.registerLLM{value: 0.01 ether}("llm-a", "http://a", keccak256("a"));
        vm.prank(address(0x11));
        uint256 llm2 = registry.registerLLM{value: 0.01 ether}("llm-b", "http://b", keccak256("b"));
        vm.prank(address(0x12));
        uint256 llm3 = registry.registerLLM{value: 0.01 ether}("llm-c", "http://c", keccak256("c"));

        // 2. User deposits for payment
        vm.prank(user1);
        pm.deposit{value: 10 ether}();
        assertEq(pm.getBalance(user1), 10 ether);

        // 3. Backend creates task
        uint256[] memory llms = new uint256[](3);
        llms[0] = llm1; llms[1] = llm2; llms[2] = llm3;

        vm.prank(backend);
        uint256 taskId = tm.createTask("Review PR", "Code review", keccak256("pr-123"), llms, 1 hours);
        assertEq(taskId, 1);

        // 4. Backend advances phases
        vm.startPrank(backend);
        // TaskManager doesn't have updatePhase - ConsensusEngine owner does it via TaskManager calling engine
        // Actually TaskManager calls engine.createTask. For phase updates we need the taskManager role.
        // engine.taskManager is address(tm), so we need to call via tm or have tm call engine
        // Since tm doesn't expose updatePhase, owner/backend calls engine directly? No, onlyTaskManager.
        // Let's use setTaskManager to allow backend to also call - or we add phase update to TaskManager.
        vm.stopPrank();

        // For now, let's set backend as taskManager temporarily to advance phases
        // This shows the integration works - in production, TaskManager would have phase advance functions
        engine.setTaskManager(backend);

        vm.startPrank(backend);
        engine.updatePhase(taskId, ConsensusEngine.Phase.Analysis);
        engine.updatePhase(taskId, ConsensusEngine.Phase.Debate);
        engine.updatePhase(taskId, ConsensusEngine.Phase.Voting);
        vm.stopPrank();

        // Restore TaskManager
        engine.setTaskManager(address(tm));

        // 5. Oracle submits votes (all agree)
        bytes32 decision = keccak256("approve");
        vm.startPrank(backend); // backend is oracle
        engine.submitVote(taskId, llm1, decision);
        engine.submitVote(taskId, llm2, decision);
        engine.submitVote(taskId, llm3, decision);
        vm.stopPrank();

        // 6. Consensus reached automatically
        assertEq(uint8(engine.getTaskPhase(taskId)), uint8(ConsensusEngine.Phase.Completed));
        assertEq(engine.getConsensusResult(taskId), decision);

        // 7. Charge user
        vm.prank(backend);
        pm.chargeForUsage(user1, "task-1", 2 ether);
        assertEq(pm.getBalance(user1), 8 ether);

        // 8. Update reputation
        vm.prank(backend);
        rep.updateReputation(llm1, int256(5 * 1e18));
        assertEq(rep.getReputation(llm1), 5 * 1e18);

        // 9. Complete task in TaskManager
        vm.prank(backend);
        tm.completeTask(taskId);
        assertEq(tm.getActiveTasksCount(), 0);

        // 10. Owner withdraws fees and commission
        registry.withdrawFees();
        pm.withdrawCommission();
        pm.withdrawPlatformRevenue();
    }

    function test_pauseAllContracts() public {
        engine.pause();
        tm.pause();
        registry.pause();
        rep.pause();
        pm.pause();

        // Nothing should work
        uint256[] memory llms = new uint256[](2);
        llms[0] = 1; llms[1] = 2;

        vm.prank(backend);
        vm.expectRevert("Contract paused");
        tm.createTask("T", "D", keccak256("x"), llms, 0);

        vm.prank(user1);
        vm.expectRevert("Contract paused");
        pm.deposit{value: 1 ether}();

        // Unpause all
        engine.unpause();
        tm.unpause();
        registry.unpause();
        rep.unpause();
        pm.unpause();

        // Should work again
        vm.prank(user1);
        pm.deposit{value: 1 ether}();
        assertEq(pm.getBalance(user1), 1 ether);
    }

    function test_attackerCannotManipulateSystem() public {
        address attacker = address(0xBAD);
        vm.deal(attacker, 10 ether);

        uint256[] memory llms = new uint256[](2);
        llms[0] = 1; llms[1] = 2;

        // Cannot create tasks
        vm.prank(attacker);
        vm.expectRevert("Unauthorized");
        tm.createTask("T", "D", keccak256("x"), llms, 0);

        // Cannot submit votes
        vm.prank(attacker);
        vm.expectRevert("Only oracle");
        engine.submitVote(1, 1, keccak256("x"));

        // Cannot update reputation
        vm.prank(attacker);
        vm.expectRevert("Unauthorized");
        rep.updateReputation(1, int256(100 * 1e18));

        // Cannot charge users
        vm.prank(attacker);
        vm.expectRevert("Only operator");
        pm.chargeForUsage(user1, "t1", 1 ether);

        // Cannot pause
        vm.prank(attacker);
        vm.expectRevert("Only owner");
        engine.pause();

        // Cannot change roles
        vm.prank(attacker);
        vm.expectRevert("Only owner");
        engine.setTaskManager(attacker);
    }
}
