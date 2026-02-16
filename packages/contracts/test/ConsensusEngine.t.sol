// SPDX-License-Identifier: MIT
pragma solidity ^0.8.28;

import "forge-std/Test.sol";
import "../src/ConsensusEngine.sol";

contract ConsensusEngineTest is Test {
    ConsensusEngine public engine;
    address public owner = address(this);
    address public taskMgr = address(0x1);
    address public oracle = address(0x2);
    address public attacker = address(0x3);

    function setUp() public {
        engine = new ConsensusEngine();
        engine.setTaskManager(taskMgr);
        engine.setOracleConnector(oracle);
    }

    function _createTask() internal returns (uint256) {
        uint256[] memory llms = new uint256[](3);
        llms[0] = 1; llms[1] = 2; llms[2] = 3;
        vm.prank(taskMgr);
        return engine.createTask("test", keccak256("data"), llms, 1 hours);
    }

    // -- Access Control --

    function test_onlyTaskManagerCanCreateTask() public {
        uint256[] memory llms = new uint256[](2);
        llms[0] = 1; llms[1] = 2;
        vm.prank(attacker);
        vm.expectRevert("Unauthorized");
        engine.createTask("test", keccak256("data"), llms, 1 hours);
    }

    function test_onlyOracleCanSubmitVote() public {
        uint256 taskId = _createTask();
        vm.prank(taskMgr);
        engine.updatePhase(taskId, ConsensusEngine.Phase.Analysis);
        vm.prank(taskMgr);
        engine.updatePhase(taskId, ConsensusEngine.Phase.Debate);
        vm.prank(taskMgr);
        engine.updatePhase(taskId, ConsensusEngine.Phase.Voting);

        vm.prank(attacker);
        vm.expectRevert("Only oracle");
        engine.submitVote(taskId, 1, keccak256("approve"));
    }

    function test_onlyOwnerCanPause() public {
        vm.prank(attacker);
        vm.expectRevert("Only owner");
        engine.pause();
    }

    function test_onlyOwnerCanSetTaskManager() public {
        vm.prank(attacker);
        vm.expectRevert("Only owner");
        engine.setTaskManager(address(0x9));
    }

    // -- Task Creation --

    function test_createTaskRequiresMinLLMs() public {
        uint256[] memory llms = new uint256[](1);
        llms[0] = 1;
        vm.prank(taskMgr);
        vm.expectRevert("Need at least 2 LLMs");
        engine.createTask("test", keccak256("data"), llms, 1 hours);
    }

    function test_createTaskSuccess() public {
        uint256 taskId = _createTask();
        assertEq(taskId, 1);
        assertEq(uint8(engine.getTaskPhase(taskId)), uint8(ConsensusEngine.Phase.Created));
    }

    // -- Phase Transitions --

    function test_phaseTransitionMustBeSequential() public {
        uint256 taskId = _createTask();
        vm.prank(taskMgr);
        vm.expectRevert("Invalid phase transition");
        engine.updatePhase(taskId, ConsensusEngine.Phase.Voting); // skip Analysis+Debate
    }

    function test_cannotUseUpdatePhaseForCompleted() public {
        uint256 taskId = _createTask();
        vm.startPrank(taskMgr);
        engine.updatePhase(taskId, ConsensusEngine.Phase.Analysis);
        engine.updatePhase(taskId, ConsensusEngine.Phase.Debate);
        engine.updatePhase(taskId, ConsensusEngine.Phase.Voting);
        vm.expectRevert("Use finalizeTask");
        engine.updatePhase(taskId, ConsensusEngine.Phase.Completed);
        vm.stopPrank();
    }

    // -- Voting --

    function test_submitVoteSuccess() public {
        uint256 taskId = _createTask();
        vm.startPrank(taskMgr);
        engine.updatePhase(taskId, ConsensusEngine.Phase.Analysis);
        engine.updatePhase(taskId, ConsensusEngine.Phase.Debate);
        engine.updatePhase(taskId, ConsensusEngine.Phase.Voting);
        vm.stopPrank();

        vm.prank(oracle);
        engine.submitVote(taskId, 1, keccak256("approve"));
        assertTrue(engine.hasVoted(taskId, 1));
        assertEq(engine.taskVotesCount(taskId), 1);
    }

    function test_cannotVoteTwice() public {
        uint256 taskId = _createTask();
        vm.startPrank(taskMgr);
        engine.updatePhase(taskId, ConsensusEngine.Phase.Analysis);
        engine.updatePhase(taskId, ConsensusEngine.Phase.Debate);
        engine.updatePhase(taskId, ConsensusEngine.Phase.Voting);
        vm.stopPrank();

        vm.startPrank(oracle);
        engine.submitVote(taskId, 1, keccak256("approve"));
        vm.expectRevert("Already voted");
        engine.submitVote(taskId, 1, keccak256("reject"));
        vm.stopPrank();
    }

    function test_cannotVoteUnassignedLLM() public {
        uint256 taskId = _createTask(); // LLMs: 1,2,3
        vm.startPrank(taskMgr);
        engine.updatePhase(taskId, ConsensusEngine.Phase.Analysis);
        engine.updatePhase(taskId, ConsensusEngine.Phase.Debate);
        engine.updatePhase(taskId, ConsensusEngine.Phase.Voting);
        vm.stopPrank();

        vm.prank(oracle);
        vm.expectRevert("LLM not assigned to task");
        engine.submitVote(taskId, 99, keccak256("approve"));
    }

    function test_cannotVoteOutsideVotingPhase() public {
        uint256 taskId = _createTask();
        vm.prank(oracle);
        vm.expectRevert("Not in voting phase");
        engine.submitVote(taskId, 1, keccak256("approve"));
    }

    function test_cannotVoteAfterDeadline() public {
        uint256 taskId = _createTask();
        vm.startPrank(taskMgr);
        engine.updatePhase(taskId, ConsensusEngine.Phase.Analysis);
        engine.updatePhase(taskId, ConsensusEngine.Phase.Debate);
        engine.updatePhase(taskId, ConsensusEngine.Phase.Voting);
        vm.stopPrank();

        vm.warp(block.timestamp + 2 hours);
        vm.prank(oracle);
        vm.expectRevert("Deadline passed");
        engine.submitVote(taskId, 1, keccak256("approve"));
    }

    // -- Consensus --

    function test_consensusReachedWhenAllAgree() public {
        uint256 taskId = _createTask(); // 3 LLMs
        vm.startPrank(taskMgr);
        engine.updatePhase(taskId, ConsensusEngine.Phase.Analysis);
        engine.updatePhase(taskId, ConsensusEngine.Phase.Debate);
        engine.updatePhase(taskId, ConsensusEngine.Phase.Voting);
        vm.stopPrank();

        bytes32 decision = keccak256("approve");
        vm.startPrank(oracle);
        engine.submitVote(taskId, 1, decision);
        engine.submitVote(taskId, 2, decision);
        engine.submitVote(taskId, 3, decision);
        vm.stopPrank();

        assertEq(uint8(engine.getTaskPhase(taskId)), uint8(ConsensusEngine.Phase.Completed));
        assertEq(engine.getConsensusResult(taskId), decision);
    }

    function test_consensusThreshold() public {
        engine.setConsensusThreshold(67); // 67%
        assertEq(engine.consensusThreshold(), 67);

        vm.expectRevert("Threshold 51-100");
        engine.setConsensusThreshold(50);
    }

    // -- Pause --

    function test_pauseBlocksCreateTask() public {
        engine.pause();
        uint256[] memory llms = new uint256[](2);
        llms[0] = 1; llms[1] = 2;
        vm.prank(taskMgr);
        vm.expectRevert("Contract paused");
        engine.createTask("test", keccak256("data"), llms, 1 hours);
    }

    function test_unpauseAllowsOperations() public {
        engine.pause();
        engine.unpause();
        _createTask(); // should succeed
    }
}
