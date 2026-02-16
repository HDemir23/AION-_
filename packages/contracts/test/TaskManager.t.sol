// SPDX-License-Identifier: MIT
pragma solidity ^0.8.28;

import "forge-std/Test.sol";
import "../src/TaskManager.sol";
import "../src/ConsensusEngine.sol";

contract TaskManagerTest is Test {
    ConsensusEngine public engine;
    TaskManager public tm;
    address public owner = address(this);
    address public backend = address(0x1);
    address public attacker = address(0x2);

    function setUp() public {
        engine = new ConsensusEngine();
        tm = new TaskManager(address(engine));
        engine.setTaskManager(address(tm));
        tm.setAuthorized(backend, true);
    }

    function _defaultLLMs() internal pure returns (uint256[] memory) {
        uint256[] memory llms = new uint256[](3);
        llms[0] = 1; llms[1] = 2; llms[2] = 3;
        return llms;
    }

    // -- Access Control --

    function test_onlyAuthorizedCanCreateTask() public {
        vm.prank(attacker);
        vm.expectRevert("Unauthorized");
        tm.createTask("t", "d", keccak256("x"), _defaultLLMs(), 0);
    }

    function test_authorizedCanCreateTask() public {
        vm.prank(backend);
        uint256 id = tm.createTask("Title", "Desc", keccak256("x"), _defaultLLMs(), 0);
        assertEq(id, 1);
    }

    function test_ownerCanCreateTask() public {
        uint256 id = tm.createTask("Title", "Desc", keccak256("x"), _defaultLLMs(), 0);
        assertEq(id, 1);
    }

    // -- Validation --

    function test_requireMinLLMs() public {
        uint256[] memory llms = new uint256[](1);
        llms[0] = 1;
        vm.expectRevert("Need at least 2 LLMs");
        tm.createTask("T", "D", keccak256("x"), llms, 0);
    }

    function test_requireMaxLLMs() public {
        uint256[] memory llms = new uint256[](21);
        for (uint i = 0; i < 21; i++) llms[i] = i + 1;
        vm.expectRevert("Max 20 LLMs");
        tm.createTask("T", "D", keccak256("x"), llms, 0);
    }

    function test_requireDescription() public {
        vm.expectRevert("Description required");
        tm.createTask("T", "", keccak256("x"), _defaultLLMs(), 0);
    }

    function test_requireTitle() public {
        vm.expectRevert("Title required");
        tm.createTask("", "D", keccak256("x"), _defaultLLMs(), 0);
    }

    // -- Task Completion --

    function test_completeTask() public {
        uint256 id = tm.createTask("T", "D", keccak256("x"), _defaultLLMs(), 0);
        assertEq(tm.activeTaskCount(), 1);

        tm.completeTask(id);
        assertEq(tm.activeTaskCount(), 0);

        TaskManager.TaskInfo memory info = tm.getTask(id);
        assertFalse(info.isActive);
    }

    function test_cannotCompleteAlready() public {
        uint256 id = tm.createTask("T", "D", keccak256("x"), _defaultLLMs(), 0);
        tm.completeTask(id);
        vm.expectRevert("Already completed");
        tm.completeTask(id);
    }

    function test_completeNonexistentTask() public {
        vm.expectRevert("Task does not exist");
        tm.completeTask(999);
    }

    // -- Active Tasks --

    function test_activeTasksWithPagination() public {
        for (uint i = 0; i < 5; i++) {
            tm.createTask("T", "D", keccak256("x"), _defaultLLMs(), 0);
        }
        tm.completeTask(2);
        tm.completeTask(4);

        uint256[] memory active = tm.getActiveTasks(0, 100);
        assertEq(active.length, 3);
        assertEq(active[0], 1);
        assertEq(active[1], 3);
        assertEq(active[2], 5);
    }

    function test_getActiveTasksCount() public {
        tm.createTask("T", "D", keccak256("x"), _defaultLLMs(), 0);
        tm.createTask("T", "D", keccak256("x"), _defaultLLMs(), 0);
        assertEq(tm.getActiveTasksCount(), 2);

        tm.completeTask(1);
        assertEq(tm.getActiveTasksCount(), 1);
    }

    // -- Pause --

    function test_pauseBlocksCreate() public {
        tm.pause();
        vm.expectRevert("Contract paused");
        tm.createTask("T", "D", keccak256("x"), _defaultLLMs(), 0);
    }

    function test_onlyOwnerCanPause() public {
        vm.prank(attacker);
        vm.expectRevert("Only owner");
        tm.pause();
    }

    // -- Creator tracking --

    function test_creatorIsRecorded() public {
        vm.prank(backend);
        uint256 id = tm.createTask("T", "D", keccak256("x"), _defaultLLMs(), 0);
        TaskManager.TaskInfo memory info = tm.getTask(id);
        assertEq(info.creator, backend);
    }
}
