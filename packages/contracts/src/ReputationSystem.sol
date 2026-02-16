// SPDX-License-Identifier: MIT
pragma solidity ^0.8.28;

contract ReputationSystem {
    struct VoteRecord {
        uint256 voterLLMId;
        uint256 candidateLLMId;
        uint256 taskId;
        int256 impact;
        uint256 timestamp;
    }

    mapping(uint256 => VoteRecord[]) public llmVotes;
    mapping(uint256 => uint256) public reputationScores;
    mapping(uint256 => uint256) public lastActivityTime;
    mapping(address => bool) public authorized;

    address public owner;
    bool public paused;

    uint256 public constant DECAY_PERIOD = 30 days;
    uint256 public constant DECAY_RATE = 5;
    uint256 public constant MAX_SCORE = 100 * 1e18;

    event ReputationUpdated(uint256 indexed llmId, uint256 newScore, int256 delta);
    event VoteRecorded(uint256 indexed taskId, uint256 voterId, uint256 candidateId, int256 impact);
    event DecayApplied(uint256 indexed llmId, uint256 oldScore, uint256 newScore);
    event AuthorizedUpdated(address indexed addr, bool status);
    event Paused(address account);
    event Unpaused(address account);

    constructor() {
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

    function updateReputation(uint256 llmId, int256 delta) external onlyAuthorized whenNotPaused {
        uint256 currentScore = reputationScores[llmId];
        int256 newScore = int256(currentScore) + delta;

        newScore = newScore < 0 ? int256(0) : newScore;
        newScore = newScore > int256(MAX_SCORE) ? int256(MAX_SCORE) : newScore;

        reputationScores[llmId] = uint256(newScore);
        lastActivityTime[llmId] = block.timestamp;
        emit ReputationUpdated(llmId, uint256(newScore), delta);
    }

    function recordVote(
        uint256 taskId,
        uint256 voterId,
        uint256 candidateId,
        int256 impact
    ) external onlyAuthorized whenNotPaused {
        llmVotes[candidateId].push(VoteRecord({
            voterLLMId: voterId,
            candidateLLMId: candidateId,
            taskId: taskId,
            impact: impact,
            timestamp: block.timestamp
        }));

        lastActivityTime[candidateId] = block.timestamp;
        emit VoteRecorded(taskId, voterId, candidateId, impact);
    }

    function applyDecay(uint256 llmId) external onlyAuthorized whenNotPaused {
        uint256 decay = this.calculateDecay(llmId);
        if (decay == 0) return;

        uint256 oldScore = reputationScores[llmId];
        uint256 reduction = (oldScore * decay) / 100;
        uint256 newScore = oldScore > reduction ? oldScore - reduction : 0;

        reputationScores[llmId] = newScore;
        lastActivityTime[llmId] = block.timestamp;
        emit DecayApplied(llmId, oldScore, newScore);
    }

    function getReputation(uint256 llmId) external view returns (uint256) {
        return reputationScores[llmId];
    }

    function calculateDecay(uint256 llmId) external view returns (uint256) {
        uint256 lastTime = lastActivityTime[llmId];
        if (lastTime == 0) return 0;

        uint256 timePassed = block.timestamp - lastTime;
        if (timePassed < DECAY_PERIOD) return 0;

        uint256 periods = timePassed / DECAY_PERIOD;
        uint256 maxDecay = 50;
        uint256 decay = periods * DECAY_RATE;
        return decay > maxDecay ? maxDecay : decay;
    }

    function getLastActivity(uint256 llmId) external view returns (uint256) {
        return lastActivityTime[llmId];
    }

    function getVoteCount(uint256 llmId) external view returns (uint256) {
        return llmVotes[llmId].length;
    }
}
