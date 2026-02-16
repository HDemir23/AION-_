// SPDX-License-Identifier: MIT
pragma solidity ^0.8.28;

contract LLMRegistry {
    struct LLM {
        uint256 id;
        string modelId;
        address owner;
        string endpoint;
        bytes32 metadataHash;
        bool isActive;
        uint256 registeredAt;
        uint256 reputationScore;
    }

    mapping(uint256 => LLM) public llms;
    mapping(address => uint256[]) public ownerLLMs;
    mapping(string => uint256) public modelIdToLLMId;

    uint256 public llmCount;
    uint256 public registrationFee = 0.01 ether;
    address public owner;
    address public reputationSystem;
    bool private locked;
    bool public paused;

    event LLMRegistered(uint256 indexed llmId, address indexed llmOwner, string modelId);
    event LLMDeactivated(uint256 indexed llmId);
    event LLMReactivated(uint256 indexed llmId);
    event LLMUpdated(uint256 indexed llmId);
    event ReputationSystemUpdated(address oldSystem, address newSystem);
    event FeesWithdrawn(address indexed to, uint256 amount);
    event Paused(address account);
    event Unpaused(address account);

    modifier nonReentrant() {
        require(!locked, "Reentrant call");
        locked = true;
        _;
        locked = false;
    }

    modifier onlyOwner() {
        require(msg.sender == owner, "Only owner");
        _;
    }

    modifier onlyReputationSystem() {
        require(msg.sender == reputationSystem, "Only reputation system");
        _;
    }

    modifier whenNotPaused() {
        require(!paused, "Contract paused");
        _;
    }

    constructor() {
        owner = msg.sender;
        reputationSystem = msg.sender;
    }

    function pause() external onlyOwner {
        paused = true;
        emit Paused(msg.sender);
    }

    function unpause() external onlyOwner {
        paused = false;
        emit Unpaused(msg.sender);
    }

    function registerLLM(
        string calldata modelId,
        string calldata endpoint,
        bytes32 metadataHash
    ) external payable nonReentrant whenNotPaused returns (uint256) {
        require(msg.value >= registrationFee, "Insufficient fee");
        require(modelIdToLLMId[modelId] == 0, "Model already registered");
        require(bytes(modelId).length > 0, "Model ID required");
        require(bytes(modelId).length <= 100, "Model ID too long");

        llmCount++;
        uint256 llmId = llmCount;

        llms[llmId] = LLM({
            id: llmId,
            modelId: modelId,
            owner: msg.sender,
            endpoint: endpoint,
            metadataHash: metadataHash,
            isActive: true,
            registeredAt: block.timestamp,
            reputationScore: 50 * 1e18
        });

        modelIdToLLMId[modelId] = llmId;
        ownerLLMs[msg.sender].push(llmId);

        emit LLMRegistered(llmId, msg.sender, modelId);

        // Refund excess (after all state changes - CEI pattern)
        if (msg.value > registrationFee) {
            (bool success, ) = msg.sender.call{value: msg.value - registrationFee}("");
            require(success, "Refund failed");
        }

        return llmId;
    }

    function deactivateLLM(uint256 llmId) external nonReentrant whenNotPaused {
        LLM storage llm = llms[llmId];
        require(llm.owner == msg.sender || msg.sender == owner, "Not authorized");
        require(llm.isActive, "Already inactive");

        llm.isActive = false;
        // Clear model mapping so it can be re-registered
        delete modelIdToLLMId[llm.modelId];

        emit LLMDeactivated(llmId);
    }

    function reactivateLLM(uint256 llmId) external whenNotPaused {
        LLM storage llm = llms[llmId];
        require(llm.owner == msg.sender, "Not owner");
        require(!llm.isActive, "Already active");
        require(modelIdToLLMId[llm.modelId] == 0, "Model ID taken by another LLM");

        llm.isActive = true;
        modelIdToLLMId[llm.modelId] = llmId;

        emit LLMReactivated(llmId);
    }

    function setReputationSystem(address _reputationSystem) external onlyOwner {
        require(_reputationSystem != address(0), "Invalid address");
        address oldSystem = reputationSystem;
        reputationSystem = _reputationSystem;
        emit ReputationSystemUpdated(oldSystem, reputationSystem);
    }

    function updateReputation(uint256 llmId, int256 delta) external onlyReputationSystem {
        LLM storage llm = llms[llmId];
        require(llm.id != 0, "LLM does not exist");

        int256 currentScore = int256(llm.reputationScore);
        int256 newScore = currentScore + delta;

        newScore = newScore < 0 ? int256(0) : newScore;
        newScore = newScore > int256(100 * 1e18) ? int256(100 * 1e18) : newScore;

        llm.reputationScore = uint256(newScore);
        emit LLMUpdated(llmId);
    }

    function getReputation(uint256 llmId) external view returns (uint256) {
        return llms[llmId].reputationScore;
    }

    function getActiveLLMs(uint256 offset, uint256 limit) external view returns (uint256[] memory) {
        require(limit > 0 && limit <= 100, "Limit 1-100");

        uint256[] memory activeIds = new uint256[](limit);
        uint256 count = 0;
        uint256 start = offset + 1;
        uint256 end = llmCount + 1;

        for (uint256 i = start; i < end && count < limit; i++) {
            if (llms[i].isActive) {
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

    function withdrawFees() external onlyOwner nonReentrant {
        uint256 bal = address(this).balance;
        require(bal > 0, "No fees to withdraw");
        (bool success, ) = owner.call{value: bal}("");
        require(success, "Transfer failed");
        emit FeesWithdrawn(owner, bal);
    }

    function setRegistrationFee(uint256 _fee) external onlyOwner {
        registrationFee = _fee;
    }

    function getOwnerLLMs(address llmOwner) external view returns (uint256[] memory) {
        return ownerLLMs[llmOwner];
    }
}
