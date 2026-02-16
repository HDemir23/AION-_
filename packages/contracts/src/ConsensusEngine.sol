// SPDX-License-Identifier: MIT
pragma solidity ^0.8.28;

contract ConsensusEngine {
    enum Phase { Created, Analysis, Debate, Voting, Completed }

    struct Task {
        uint256 id;
        string description;
        bytes32 dataHash;
        uint256[] assignedLLMs;
        Phase phase;
        mapping(uint256 => bytes32) votes;
        mapping(uint256 => bool) hasVoted;
        bytes32 finalDecision;
        uint256 createdAt;
        uint256 deadline;
    }

    mapping(uint256 => Task) private tasks;
    mapping(uint256 => uint256) public taskVotesCount;

    uint256 public taskCount;
    uint256 public consensusThreshold = 70; // percentage required for consensus
    address public owner;
    address public taskManager;
    address public oracleConnector;
    bool public paused;

    event TaskCreated(uint256 indexed taskId, uint256[] assignedLLMs);
    event PhaseChanged(uint256 indexed taskId, Phase newPhase);
    event VoteSubmitted(uint256 indexed taskId, uint256 llmId, bytes32 decision);
    event ConsensusReached(uint256 indexed taskId, bytes32 finalDecision);
    event TaskManagerUpdated(address indexed oldManager, address indexed newManager);
    event OracleConnectorUpdated(address indexed oldOracle, address indexed newOracle);
    event Paused(address account);
    event Unpaused(address account);

    constructor() {
        owner = msg.sender;
        taskManager = msg.sender;
        oracleConnector = msg.sender;
    }

    modifier onlyOwner() {
        require(msg.sender == owner, "Only owner");
        _;
    }

    modifier onlyTaskManager() {
        require(msg.sender == taskManager, "Unauthorized");
        _;
    }

    modifier onlyOracle() {
        require(msg.sender == oracleConnector, "Only oracle");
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

    function setTaskManager(address _taskManager) external onlyOwner {
        require(_taskManager != address(0), "Invalid address");
        address old = taskManager;
        taskManager = _taskManager;
        emit TaskManagerUpdated(old, _taskManager);
    }

    function setOracleConnector(address _oracle) external onlyOwner {
        require(_oracle != address(0), "Invalid address");
        address old = oracleConnector;
        oracleConnector = _oracle;
        emit OracleConnectorUpdated(old, _oracle);
    }

    function createTask(
        string calldata description,
        bytes32 dataHash,
        uint256[] calldata assignedLLMs,
        uint256 duration
    ) external onlyTaskManager whenNotPaused returns (uint256) {
        require(assignedLLMs.length >= 2, "Need at least 2 LLMs");
        require(assignedLLMs.length <= 20, "Too many LLMs");
        require(duration > 0, "Duration must be > 0");
        require(duration <= 7 days, "Duration too long");
        require(bytes(description).length > 0, "Description required");
        require(dataHash != bytes32(0), "Data hash required");

        taskCount++;
        uint256 taskId = taskCount;

        Task storage task = tasks[taskId];
        task.id = taskId;
        task.description = description;
        task.dataHash = dataHash;
        task.assignedLLMs = assignedLLMs;
        task.phase = Phase.Created;
        task.createdAt = block.timestamp;
        task.deadline = block.timestamp + duration;

        emit TaskCreated(taskId, assignedLLMs);
        emit PhaseChanged(taskId, Phase.Created);

        return taskId;
    }

    function updatePhase(uint256 taskId, Phase newPhase) external onlyTaskManager whenNotPaused {
        Task storage task = tasks[taskId];
        require(task.id != 0, "Task does not exist");
        require(uint8(newPhase) == uint8(task.phase) + 1, "Invalid phase transition");
        require(newPhase != Phase.Completed, "Use finalizeTask");

        task.phase = newPhase;
        emit PhaseChanged(taskId, newPhase);
    }

    function submitVote(uint256 taskId, uint256 llmId, bytes32 decision) external onlyOracle whenNotPaused {
        Task storage task = tasks[taskId];
        require(task.id != 0, "Task does not exist");
        require(task.phase == Phase.Voting, "Not in voting phase");
        require(block.timestamp <= task.deadline, "Deadline passed");
        require(!task.hasVoted[llmId], "Already voted");
        require(_isLLMAssigned(taskId, llmId), "LLM not assigned to task");
        require(decision != bytes32(0), "Empty decision");

        task.votes[llmId] = decision;
        task.hasVoted[llmId] = true;
        taskVotesCount[taskId]++;

        emit VoteSubmitted(taskId, llmId, decision);

        if (taskVotesCount[taskId] == task.assignedLLMs.length) {
            _checkConsensus(taskId);
        }
    }

    function setFinalDecision(uint256 taskId, bytes32 decision) external onlyTaskManager whenNotPaused {
        Task storage task = tasks[taskId];
        require(task.id != 0, "Task does not exist");
        task.finalDecision = decision;
        task.phase = Phase.Completed;
        emit ConsensusReached(taskId, decision);
        emit PhaseChanged(taskId, Phase.Completed);
    }

    function _isLLMAssigned(uint256 taskId, uint256 llmId) internal view returns (bool) {
        uint256[] storage assigned = tasks[taskId].assignedLLMs;
        for (uint256 i = 0; i < assigned.length; i++) {
            if (assigned[i] == llmId) return true;
        }
        return false;
    }

    function _checkConsensus(uint256 taskId) internal {
        Task storage task = tasks[taskId];
        uint256 totalVotes = task.assignedLLMs.length;

        // O(n) approach: collect unique decisions and count in single pass
        bytes32[] memory uniqueDecisions = new bytes32[](totalVotes);
        uint256[] memory counts = new uint256[](totalVotes);
        uint256 uniqueCount = 0;

        for (uint256 i = 0; i < totalVotes; i++) {
            bytes32 decision = task.votes[task.assignedLLMs[i]];
            if (decision == bytes32(0)) continue; // skip unvoted

            bool found = false;
            for (uint256 j = 0; j < uniqueCount; j++) {
                if (uniqueDecisions[j] == decision) {
                    counts[j]++;
                    found = true;
                    break;
                }
            }
            if (!found) {
                uniqueDecisions[uniqueCount] = decision;
                counts[uniqueCount] = 1;
                uniqueCount++;
            }
        }

        // Find max agreement
        uint256 maxAgreement = 0;
        bytes32 winningDecision;
        for (uint256 i = 0; i < uniqueCount; i++) {
            if (counts[i] > maxAgreement) {
                maxAgreement = counts[i];
                winningDecision = uniqueDecisions[i];
            }
        }

        uint256 agreementPct = totalVotes > 0 ? (maxAgreement * 100) / totalVotes : 0;
        if (agreementPct >= consensusThreshold) {
            task.finalDecision = winningDecision;
            task.phase = Phase.Completed;
            emit ConsensusReached(taskId, winningDecision);
            emit PhaseChanged(taskId, Phase.Completed);
        }
    }

    // View functions
    function getTaskPhase(uint256 taskId) external view returns (Phase) {
        return tasks[taskId].phase;
    }

    function getVote(uint256 taskId, uint256 llmId) external view returns (bytes32) {
        return tasks[taskId].votes[llmId];
    }

    function hasVoted(uint256 taskId, uint256 llmId) external view returns (bool) {
        return tasks[taskId].hasVoted[llmId];
    }

    function getConsensusResult(uint256 taskId) external view returns (bytes32) {
        return tasks[taskId].finalDecision;
    }

    function getTaskAssignedLLMs(uint256 taskId) external view returns (uint256[] memory) {
        return tasks[taskId].assignedLLMs;
    }

    function getTaskDeadline(uint256 taskId) external view returns (uint256) {
        return tasks[taskId].deadline;
    }

    function setConsensusThreshold(uint256 _threshold) external onlyOwner {
        require(_threshold > 50 && _threshold <= 100, "Threshold 51-100");
        consensusThreshold = _threshold;
    }
}
