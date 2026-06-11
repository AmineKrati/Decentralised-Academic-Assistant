// SPDX-License-Identifier: MIT
pragma solidity ^0.8.28;

import {RoleManager} from "./RoleManager.sol";
import {AnnouncementLog} from "./AnnouncementLog.sol";

/// @title  AcknowledgmentLog
/// @author Assistant Académique Décentralisé
/// @notice Records cryptographic, timestamped proof that a student has seen a specific
///         announcement. The student signs the `acknowledge` transaction with their own
///         wallet, so the signature itself is the proof of identity (M2). This permanently
///         resolves the "I was never informed" dispute (non-repudiation, M2/M3).
/// @dev    A student may only acknowledge announcements targeting "all" or their own group
///         (read from {RoleManager}). Double-acknowledgement is rejected. Authorisation and
///         announcement metadata are delegated to {RoleManager} and {AnnouncementLog}.
contract AcknowledgmentLog {
    /// @notice The "everyone" sentinel group: any student may acknowledge such announcements.
    string private constant GROUP_ALL = "all";

    /// @notice Single source of truth for roles & groups.
    RoleManager public immutable roleManager;

    /// @notice Source of announcement existence and target group.
    AnnouncementLog public immutable announcementLog;

    /// @dev announcementId => student => acknowledgement timestamp (0 = not acknowledged).
    mapping(uint256 => mapping(address => uint256)) private _acknowledgedAt;

    /// @dev announcementId => list of students who acknowledged (for the prof's tracker).
    mapping(uint256 => address[]) private _acknowledgers;

    /// @notice Emitted when a student acknowledges an announcement.
    event Acknowledged(
        uint256 indexed announcementId,
        address indexed student,
        uint256 timestamp
    );

    error NotStudent(address caller);
    error UnknownAnnouncement(uint256 id);
    error WrongGroup(address student, uint256 announcementId);
    error AlreadyAcknowledged(address student, uint256 announcementId);

    /// @dev Restricts a function to accounts holding STUDENT_ROLE in {RoleManager}.
    modifier onlyStudent() {
        if (!roleManager.isStudent(msg.sender)) revert NotStudent(msg.sender);
        _;
    }

    /// @param roleManager_     Address of the deployed {RoleManager}.
    /// @param announcementLog_ Address of the deployed {AnnouncementLog}.
    constructor(RoleManager roleManager_, AnnouncementLog announcementLog_) {
        roleManager = roleManager_;
        announcementLog = announcementLog_;
    }

    // ─────────────────────────────────────────────────────────────────────────
    // Write
    // ─────────────────────────────────────────────────────────────────────────

    /// @notice Acknowledge that the caller (a student) has read announcement `announcementId`.
    /// @dev    Requires the announcement to exist, to target "all" or the student's group,
    ///         and not to have been acknowledged before by this student.
    function acknowledge(uint256 announcementId) external onlyStudent {
        if (!announcementLog.exists(announcementId)) {
            revert UnknownAnnouncement(announcementId);
        }
        if (_acknowledgedAt[announcementId][msg.sender] != 0) {
            revert AlreadyAcknowledged(msg.sender, announcementId);
        }

        string memory target = announcementLog.getTargetGroup(announcementId);
        bool openToAll = keccak256(bytes(target)) == keccak256(bytes(GROUP_ALL));
        if (!openToAll && !roleManager.isInGroup(msg.sender, target)) {
            revert WrongGroup(msg.sender, announcementId);
        }

        _acknowledgedAt[announcementId][msg.sender] = block.timestamp;
        _acknowledgers[announcementId].push(msg.sender);

        emit Acknowledged(announcementId, msg.sender, block.timestamp);
    }

    // ─────────────────────────────────────────────────────────────────────────
    // Read (open to everyone)
    // ─────────────────────────────────────────────────────────────────────────

    /// @notice True if `student` has acknowledged `announcementId`.
    function hasAcknowledged(uint256 announcementId, address student)
        external
        view
        returns (bool)
    {
        return _acknowledgedAt[announcementId][student] != 0;
    }

    /// @notice The timestamp at which `student` acknowledged `announcementId` (0 if never).
    function acknowledgedAt(uint256 announcementId, address student)
        external
        view
        returns (uint256)
    {
        return _acknowledgedAt[announcementId][student];
    }

    /// @notice The list of students who acknowledged `announcementId` (prof's tracker).
    function getAcknowledgers(uint256 announcementId)
        external
        view
        returns (address[] memory)
    {
        return _acknowledgers[announcementId];
    }

    /// @notice How many students have acknowledged `announcementId`.
    function acknowledgmentCount(uint256 announcementId)
        external
        view
        returns (uint256)
    {
        return _acknowledgers[announcementId].length;
    }
}
