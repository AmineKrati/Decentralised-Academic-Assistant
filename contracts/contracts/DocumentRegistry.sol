// SPDX-License-Identifier: MIT
pragma solidity ^0.8.28;

import {RoleManager} from "./RoleManager.sol";

/// @title  DocumentRegistry
/// @author Assistant Académique Décentralisé
/// @notice Anchors the SHA-256 hash of academic documents (PDFs, exercise sheets) on-chain.
///         Anyone can later recompute a file's SHA-256 and check it against the registry to
///         prove the document has not been tampered with — the hash-pointer concept (M2)
///         applied to real files.
/// @dev    The backend computes the SHA-256 (Node.js `crypto`) and submits the resulting
///         32-byte digest. Only PROFESSOR_ROLE may register documents; verification is open.
contract DocumentRegistry {
    /// @notice Single source of truth for roles & groups.
    RoleManager public immutable roleManager;

    /// @notice An immutable on-chain document fingerprint.
    /// @param sha256Hash  The 32-byte SHA-256 digest of the file.
    /// @param fileName    Original file name (metadata, for display).
    /// @param targetGroup Group the document is intended for ("all", "MF1", ...).
    /// @param registrar   The professor who registered it.
    /// @param timestamp   Block timestamp at registration.
    struct Document {
        bytes32 sha256Hash;
        string fileName;
        string targetGroup;
        address registrar;
        uint256 timestamp;
    }

    /// @dev Append-only store; the document id is its index in this array.
    Document[] private _documents;

    /// @dev Fast membership lookup: digest => true once registered (any document).
    mapping(bytes32 => bool) private _registered;

    /// @notice Emitted on every registration. `id`, `registrar`, `sha256Hash` indexed.
    event DocumentRegistered(
        uint256 indexed id,
        address indexed registrar,
        bytes32 indexed sha256Hash,
        string fileName,
        string targetGroup,
        uint256 timestamp
    );

    error NotProfessor(address caller);
    error EmptyHash();
    error EmptyGroup();
    error UnknownDocument(uint256 id);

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

    /// @notice Register a document's SHA-256 digest. Professor only.
    /// @param sha256Hash  Non-zero 32-byte SHA-256 digest of the file.
    /// @param fileName    Original file name.
    /// @param targetGroup Non-empty target group ("all" for everyone).
    /// @return id The id (index) assigned to the document.
    function register(
        bytes32 sha256Hash,
        string calldata fileName,
        string calldata targetGroup
    ) external onlyProfessor returns (uint256 id) {
        if (sha256Hash == bytes32(0)) revert EmptyHash();
        if (bytes(targetGroup).length == 0) revert EmptyGroup();

        id = _documents.length;
        _documents.push(
            Document({
                sha256Hash: sha256Hash,
                fileName: fileName,
                targetGroup: targetGroup,
                registrar: msg.sender,
                timestamp: block.timestamp
            })
        );
        _registered[sha256Hash] = true;

        emit DocumentRegistered(
            id,
            msg.sender,
            sha256Hash,
            fileName,
            targetGroup,
            block.timestamp
        );
    }

    // ─────────────────────────────────────────────────────────────────────────
    // Read / verify (open to everyone)
    // ─────────────────────────────────────────────────────────────────────────

    /// @notice Verify that document `id` has exactly the given SHA-256 digest.
    /// @dev    Reverts if the id does not exist. Returns false on a tampered file.
    function verifyDocument(uint256 id, bytes32 sha256Hash)
        external
        view
        returns (bool)
    {
        if (id >= _documents.length) revert UnknownDocument(id);
        return _documents[id].sha256Hash == sha256Hash;
    }

    /// @notice True if *any* document with this digest has been registered.
    /// @dev    Lets a verifier check a file by hash without knowing its id.
    function isRegistered(bytes32 sha256Hash) external view returns (bool) {
        return _registered[sha256Hash];
    }

    /// @notice Returns the full document record for `id`.
    function getDocument(uint256 id) external view returns (Document memory) {
        if (id >= _documents.length) revert UnknownDocument(id);
        return _documents[id];
    }

    /// @notice Total number of documents registered.
    function getCount() external view returns (uint256) {
        return _documents.length;
    }
}
