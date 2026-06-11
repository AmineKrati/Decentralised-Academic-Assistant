// SPDX-License-Identifier: MIT
pragma solidity ^0.8.28;

import {RoleManager} from "./RoleManager.sol";

/// @title  AnnouncementLog
/// @author Assistant Académique Décentralisé
/// @notice Central, immutable log of critical academic announcements (exam dates,
///         deadlines, schedule changes). Each announcement stores a hash of its content,
///         a category, a target group, the publisher and a timestamp. Once published an
///         announcement can never be altered or removed — that immutability is the whole
///         point (Module 3: the Scrooge problem).
/// @dev    Authorisation is delegated to {RoleManager}: only PROFESSOR_ROLE may publish.
///         The content itself lives off-chain; only its hash is anchored here so anyone
///         can later prove a given text matches what was published (hash pointer, M2).
contract AnnouncementLog {
    /// @notice Single source of truth for roles & groups.
    RoleManager public immutable roleManager;

    /// @notice An immutable on-chain announcement record.
    /// @param contentHash Hash (e.g. SHA-256/keccak of the content) anchoring the text.
    /// @param category    Free-form category ("exam", "deadline", "schedule", ...).
    /// @param targetGroup Group code the announcement targets ("all", "MF1", ...).
    /// @param publisher   The professor who published it.
    /// @param timestamp   Block timestamp at publication.
    struct Announcement {
        bytes32 contentHash;
        string category;
        string targetGroup;
        address publisher;
        uint256 timestamp;
    }

    /// @dev Append-only store; the announcement id is its index in this array.
    Announcement[] private _announcements;

    /// @notice Emitted on every publication. `id`, `publisher` indexed for easy filtering.
    event AnnouncementPublished(
        uint256 indexed id,
        address indexed publisher,
        bytes32 contentHash,
        string category,
        string targetGroup,
        uint256 timestamp
    );

    error NotProfessor(address caller);
    error EmptyHash();
    error EmptyGroup();
    error UnknownAnnouncement(uint256 id);

    /// @dev Restricts a function to accounts holding PROFESSOR_ROLE in {RoleManager}.
    modifier onlyProfessor() {
        if (!roleManager.isProfessor(msg.sender)) revert NotProfessor(msg.sender);
        _;
    }

    /// @param roleManager_ Address of the deployed {RoleManager}.
    constructor(RoleManager roleManager_) {
        roleManager = roleManager_;
    }

    // ─────────────────────────────────────────────────────────────────────────
    // Write
    // ─────────────────────────────────────────────────────────────────────────

    /// @notice Publish a new announcement. Professor only.
    /// @param contentHash Non-zero hash of the announcement content.
    /// @param category    Category label.
    /// @param targetGroup Non-empty target group ("all" for everyone).
    /// @return id The id (index) assigned to the announcement.
    function publish(
        bytes32 contentHash,
        string calldata category,
        string calldata targetGroup
    ) external onlyProfessor returns (uint256 id) {
        if (contentHash == bytes32(0)) revert EmptyHash();
        if (bytes(targetGroup).length == 0) revert EmptyGroup();

        id = _announcements.length;
        _announcements.push(
            Announcement({
                contentHash: contentHash,
                category: category,
                targetGroup: targetGroup,
                publisher: msg.sender,
                timestamp: block.timestamp
            })
        );

        emit AnnouncementPublished(
            id,
            msg.sender,
            contentHash,
            category,
            targetGroup,
            block.timestamp
        );
    }

    // ─────────────────────────────────────────────────────────────────────────
    // Read / verify (open to everyone)
    // ─────────────────────────────────────────────────────────────────────────

    /// @notice Verify that `contentHash` matches the stored hash of announcement `id`.
    /// @dev    Reverts if the id does not exist. Returns false on a tampered hash.
    function verify(uint256 id, bytes32 contentHash) external view returns (bool) {
        if (id >= _announcements.length) revert UnknownAnnouncement(id);
        return _announcements[id].contentHash == contentHash;
    }

    /// @notice True if an announcement with this id exists.
    function exists(uint256 id) public view returns (bool) {
        return id < _announcements.length;
    }

    /// @notice Returns the full announcement record for `id`.
    function getAnnouncement(uint256 id)
        external
        view
        returns (Announcement memory)
    {
        if (id >= _announcements.length) revert UnknownAnnouncement(id);
        return _announcements[id];
    }

    /// @notice Returns the target group of announcement `id` (used by AcknowledgmentLog).
    function getTargetGroup(uint256 id) external view returns (string memory) {
        if (id >= _announcements.length) revert UnknownAnnouncement(id);
        return _announcements[id].targetGroup;
    }

    /// @notice Total number of announcements published.
    function getCount() external view returns (uint256) {
        return _announcements.length;
    }
}
