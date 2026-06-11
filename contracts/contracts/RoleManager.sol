// SPDX-License-Identifier: MIT
pragma solidity ^0.8.28;

import {AccessControl} from "@openzeppelin/contracts/access/AccessControl.sol";

/// @title  RoleManager
/// @author Assistant Académique Décentralisé
/// @notice On-chain source of truth for *identity* in the platform. Maps every wallet
///         address to a role (ADMIN / PROFESSOR / STUDENT) and to a course group
///         (e.g. "MF1", "MF2"). The backend reads this contract to enforce
///         permission-aware behaviour: announcement filtering and RAG access control.
/// @dev    Built on OpenZeppelin v5 {AccessControl}. The wallet address IS the identity
///         (Module 2: public key = identity). The deployer-designated `admin` receives
///         {DEFAULT_ADMIN_ROLE} and acts as the platform ADMIN; it is the role admin of
///         PROFESSOR_ROLE and STUDENT_ROLE, so it can grant/revoke them. The other three
///         contracts (AnnouncementLog, DocumentRegistry, AcknowledgmentLog) hold a
///         reference to this contract and call its `is*` helpers to authorise callers,
///         keeping role logic in a single place.
contract RoleManager is AccessControl {
    // ─────────────────────────────────────────────────────────────────────────
    // Roles
    // ─────────────────────────────────────────────────────────────────────────

    /// @notice Professors may publish announcements and register documents.
    bytes32 public constant PROFESSOR_ROLE = keccak256("PROFESSOR_ROLE");

    /// @notice Students may acknowledge announcements and query the assistant.
    bytes32 public constant STUDENT_ROLE = keccak256("STUDENT_ROLE");

    /// @notice Off-chain-friendly view of an account's highest role.
    /// @dev    Mirrored by {getRole}. NONE = no role assigned.
    enum Role {
        NONE,
        STUDENT,
        PROFESSOR,
        ADMIN
    }

    // ─────────────────────────────────────────────────────────────────────────
    // Storage
    // ─────────────────────────────────────────────────────────────────────────

    /// @dev account => course group code (e.g. "MF1"). Empty string = unassigned.
    mapping(address => string) private _groupOf;

    // ─────────────────────────────────────────────────────────────────────────
    // Events
    // ─────────────────────────────────────────────────────────────────────────
    // Role grants/revocations already emit AccessControl's {RoleGranted}/{RoleRevoked};
    // we only add the domain-specific group event.

    /// @notice Emitted when an account's group changes.
    /// @param account The wallet whose group was set.
    /// @param group   The newly assigned group code.
    /// @param by      The admin who performed the change.
    event GroupAssigned(address indexed account, string group, address indexed by);

    // ─────────────────────────────────────────────────────────────────────────
    // Errors
    // ─────────────────────────────────────────────────────────────────────────

    error ZeroAddress();
    error UnknownRole(bytes32 role);
    error EmptyGroup();

    // ─────────────────────────────────────────────────────────────────────────
    // Constructor
    // ─────────────────────────────────────────────────────────────────────────

    /// @param admin The platform administrator (receives DEFAULT_ADMIN_ROLE).
    constructor(address admin) {
        if (admin == address(0)) revert ZeroAddress();
        _grantRole(DEFAULT_ADMIN_ROLE, admin);
    }

    // ─────────────────────────────────────────────────────────────────────────
    // Admin actions
    // ─────────────────────────────────────────────────────────────────────────

    /// @notice Assign a platform role to an account. Admin only.
    /// @dev    Restricted to the known roles to avoid granting arbitrary role ids.
    ///         To grant another ADMIN, pass `DEFAULT_ADMIN_ROLE`.
    /// @param account The wallet receiving the role.
    /// @param role    One of PROFESSOR_ROLE, STUDENT_ROLE or DEFAULT_ADMIN_ROLE.
    function assignRole(address account, bytes32 role)
        external
        onlyRole(DEFAULT_ADMIN_ROLE)
    {
        if (account == address(0)) revert ZeroAddress();
        if (
            role != PROFESSOR_ROLE &&
            role != STUDENT_ROLE &&
            role != DEFAULT_ADMIN_ROLE
        ) revert UnknownRole(role);
        _grantRole(role, account);
    }

    /// @notice Assign (or change) the course group of an account. Admin only.
    /// @param account The wallet whose group is set.
    /// @param group   A non-empty group code (e.g. "MF1", "MF2").
    function assignGroup(address account, string calldata group)
        external
        onlyRole(DEFAULT_ADMIN_ROLE)
    {
        if (account == address(0)) revert ZeroAddress();
        if (bytes(group).length == 0) revert EmptyGroup();
        _groupOf[account] = group;
        emit GroupAssigned(account, group, msg.sender);
    }

    /// @notice Convenience: register a student (role + group) in one transaction.
    /// @param account The student wallet.
    /// @param group   The student's course group.
    function registerStudent(address account, string calldata group)
        external
        onlyRole(DEFAULT_ADMIN_ROLE)
    {
        if (account == address(0)) revert ZeroAddress();
        if (bytes(group).length == 0) revert EmptyGroup();
        _grantRole(STUDENT_ROLE, account);
        _groupOf[account] = group;
        emit GroupAssigned(account, group, msg.sender);
    }

    // ─────────────────────────────────────────────────────────────────────────
    // Views (consumed by the backend and the other contracts)
    // ─────────────────────────────────────────────────────────────────────────

    /// @notice Returns the highest role held by `account` as a {Role} enum.
    /// @dev    Precedence: ADMIN > PROFESSOR > STUDENT > NONE.
    function getRole(address account) external view returns (Role) {
        if (hasRole(DEFAULT_ADMIN_ROLE, account)) return Role.ADMIN;
        if (hasRole(PROFESSOR_ROLE, account)) return Role.PROFESSOR;
        if (hasRole(STUDENT_ROLE, account)) return Role.STUDENT;
        return Role.NONE;
    }

    /// @notice Returns the course group of `account` ("" if unassigned).
    function getGroup(address account) external view returns (string memory) {
        return _groupOf[account];
    }

    /// @notice True if `account` is the/an admin.
    function isAdmin(address account) external view returns (bool) {
        return hasRole(DEFAULT_ADMIN_ROLE, account);
    }

    /// @notice True if `account` is a professor.
    function isProfessor(address account) external view returns (bool) {
        return hasRole(PROFESSOR_ROLE, account);
    }

    /// @notice True if `account` is a student.
    function isStudent(address account) external view returns (bool) {
        return hasRole(STUDENT_ROLE, account);
    }

    /// @notice True if `account` belongs to `group` (exact match, case-sensitive).
    /// @dev    Used by AnnouncementLog/AcknowledgmentLog to gate group-targeted actions.
    function isInGroup(address account, string calldata group)
        external
        view
        returns (bool)
    {
        return
            keccak256(bytes(_groupOf[account])) == keccak256(bytes(group));
    }
}
