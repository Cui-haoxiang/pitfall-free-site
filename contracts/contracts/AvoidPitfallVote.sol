// SPDX-License-Identifier: MIT
pragma solidity ^0.8.24;

contract AvoidPitfallVote {
    enum TopicResult {
        Pending,
        Passed,
        Rejected,
        Tie
    }

    struct Topic {
        uint256 id;
        address creator;
        string title;
        string company;
        bytes32 reportHash;
        uint256 deadline;
        uint256 supportVotes;
        uint256 opposeVotes;
        bool finalized;
        TopicResult result;
    }

    uint256 private _topicCount;
    mapping(uint256 => Topic) private _topics;
    mapping(uint256 => mapping(address => bool)) public hasVoted;

    event TopicCreated(
        uint256 indexed topicId,
        address indexed creator,
        string title,
        string company,
        bytes32 reportHash,
        uint256 deadline
    );
    event Voted(uint256 indexed topicId, address indexed voter, bool support);
    event TopicFinalized(uint256 indexed topicId, TopicResult result);

    error InvalidDeadline();
    error TopicNotFound();
    error VotingClosed();
    error AlreadyVoted();
    error VotingNotEnded();
    error AlreadyFinalized();

    function createTopic(
        string calldata title,
        string calldata company,
        bytes32 reportHash,
        uint256 deadline
    ) external returns (uint256 topicId) {
        if (deadline <= block.timestamp) revert InvalidDeadline();

        topicId = _topicCount;
        _topics[topicId] = Topic({
            id: topicId,
            creator: msg.sender,
            title: title,
            company: company,
            reportHash: reportHash,
            deadline: deadline,
            supportVotes: 0,
            opposeVotes: 0,
            finalized: false,
            result: TopicResult.Pending
        });

        _topicCount += 1;

        emit TopicCreated(topicId, msg.sender, title, company, reportHash, deadline);
    }

    function vote(uint256 topicId, bool support) external {
        Topic storage topic = _getTopic(topicId);

        if (block.timestamp >= topic.deadline) revert VotingClosed();
        if (hasVoted[topicId][msg.sender]) revert AlreadyVoted();

        hasVoted[topicId][msg.sender] = true;

        if (support) {
            topic.supportVotes += 1;
        } else {
            topic.opposeVotes += 1;
        }

        emit Voted(topicId, msg.sender, support);
    }

    function finalizeTopic(uint256 topicId) external {
        Topic storage topic = _getTopic(topicId);

        if (block.timestamp < topic.deadline) revert VotingNotEnded();
        if (topic.finalized) revert AlreadyFinalized();

        topic.finalized = true;

        if (topic.supportVotes > topic.opposeVotes) {
            topic.result = TopicResult.Passed;
        } else if (topic.supportVotes < topic.opposeVotes) {
            topic.result = TopicResult.Rejected;
        } else {
            topic.result = TopicResult.Tie;
        }

        emit TopicFinalized(topicId, topic.result);
    }

    function getTopic(uint256 topicId) external view returns (Topic memory) {
        return _getTopic(topicId);
    }

    function getTopicCount() external view returns (uint256) {
        return _topicCount;
    }

    function _getTopic(uint256 topicId) internal view returns (Topic storage topic) {
        if (topicId >= _topicCount) revert TopicNotFound();
        topic = _topics[topicId];
    }
}
