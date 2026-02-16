// SPDX-License-Identifier: MIT
pragma solidity ^0.8.28;

import "./ConsensusEngine.sol";

contract TaskManager {
    ConsensusEngine public consensusEngine;

    uint256 public taskCount;
    uint256 public activeTaskCount;
    uint256 public defaultDuration = 1 hours;
    address public owner;
    mapping(address => bool) public authorized;
    bool public paused;

    struct TaskInfo {
        uint256 id;
        string title;
        string description;
        bytes32 dataHash;
        uint256[] assignedLLMs;
        uint256 createdAt;
        uint256 deadline;
        bool isActive;
        address creator;
    }

    mapping(uint256 => TaskInfo) public tasks;

    event TaskCreated(uint256 indexed taskId, string title, uint256[] assignedLLMs, address indexed creator);
    event TaskCompleted(uint256 indexed taskId);
    event AuthorizedUpdated(address indexed addr, bool status);
    event Paused(address account);
    event Unpaused(address account);

    constructor(address _consensusEngine) {
        require(_consensusEngine != address(0), "Invalid address");
        consensusEngine = ConsensusEngine(_consensusEngine);
        owner = msg.sender;
        authorized[msg.sender] = true;
    }

    modifier onlyOwner() {
        require(msg.sender == owner, "Only owner");
        _;
    }

    modifier onlyAuthorized() {
        require(authorized[msg.sender], "Unauthorized");
        _;
    }

    modifier whenNotPaused() {
        require(!paused, "Contract paused");
        _;
    }

    function pause() external onlyOwner {
        paused = true;
        emit Paused(msg.sender);
    }

    function unpause() external onlyOwner {
        paused = false;
        emit Unpaused(msg.sender);
    }

    function setAuthorized(address addr, bool status) external onlyOwner {
        require(addr != address(0), "Invalid address");
        authorized[addr] = status;
        emit AuthorizedUpdated(addr, status);
    }

    function createTask(
        string calldata title,
        string calldata description,
        bytes32 dataHash,
        uint256[] calldata assignedLLMs,
        uint256 duration
    ) external onlyAuthorized whenNotPaused returns (uint256) {
        require(assignedLLMs.length >= 2, "Need at least 2 LLMs");
        require(assignedLLMs.length <= 20, "Max 20 LLMs");
        require(bytes(description).length > 0, "Description required");
        require(bytes(title).length > 0, "Title required");

        taskCount++;
        uint256 taskId = taskCount;

        if (duration == 0) {
            duration = defaultDuration;
        }

        tasks[taskId] = TaskInfo({
            id: taskId,
            title: title,
            description: description,
            dataHash: dataHash,
            assignedLLMs: assignedLLMs,
            createdAt: block.timestamp,
            deadline: block.timestamp + duration,
            isActive: true,
            creator: msg.sender
        });

        activeTaskCount++;

        consensusEngine.createTask(description, dataHash, assignedLLMs, duration);

        emit TaskCreated(taskId, title, assignedLLMs, msg.sender);
        return taskId;
    }

    function completeTask(uint256 taskId) external onlyAuthorized whenNotPaused {
        TaskInfo storage task = tasks[taskId];
        require(task.id != 0, "Task does not exist");
        require(task.isActive, "Already completed");

        task.isActive = false;
        if (activeTaskCount > 0) {
            activeTaskCount--;
        }

        emit TaskCompleted(taskId);
    }

    function getTask(uint256 taskId) external view returns (TaskInfo memory) {
        return tasks[taskId];
    }

    function getActiveTasks(uint256 offset, uint256 limit) external view returns (uint256[] memory) {
        require(limit > 0 && limit <= 100, "Limit 1-100");

        uint256[] memory activeIds = new uint256[](limit);
        uint256 count = 0;
        uint256 start = offset + 1;
        uint256 end = taskCount + 1;

        for (uint256 i = start; i < end && count < limit; i++) {
            if (tasks[i].isActive) {
                activeIds[count] = i;
                count++;
            }
        }

        uint256[] memory result = new uint256[](count);
        for (uint256 i = 0; i < count; i++) {
            result[i] = activeIds[i];
        }

        return result;
    }

    function getActiveTasksCount() external view returns (uint256) {
        return activeTaskCount;
    }

    function setDefaultDuration(uint256 _duration) external onlyOwner {
        require(_duration > 0, "Duration must be > 0");
        defaultDuration = _duration;
    }
}
