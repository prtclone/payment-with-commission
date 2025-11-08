// SPDX-License-Identifier: MIT
pragma solidity ^0.8.24;

import {Ownable} from "@openzeppelin/contracts/access/Ownable.sol";

/// @title ReferrerRegistry
/// @notice Manages referrer hierarchy with parent-managed child shares
contract ReferrerRegistry is Ownable {
    struct ReferrerNode {
        address account;
        bytes32 parentId; // 0x0 for leaders
    }

    /// @notice Mapping from referrerId to referrer node
    mapping(bytes32 => ReferrerNode) public referrers;

    /// @notice Mapping from parentId to childId to child share in basis points
    /// @dev childShareBps[parentId][childId] = percentage child keeps (0-10000)
    mapping(bytes32 => mapping(bytes32 => uint16)) public childShareBps;

    /// @notice Maximum depth to prevent gas issues and cycles
    uint256 public constant MAX_DEPTH = 50;

    event ReferrerRegistered(bytes32 indexed referrerId, address indexed account, bytes32 indexed parentId);
    event ReferrerUpdated(bytes32 indexed referrerId, address indexed account);
    event ChildShareSet(bytes32 indexed parentId, bytes32 indexed childId, uint16 childShareBps);

    constructor(address _owner) Ownable(_owner) {}

    /// @notice Register a new referrer (admin-only for bootstrap)
    /// @param referrerId The unique identifier for the referrer
    /// @param account The address associated with the referrer
    /// @param parentId The parent referrer ID (0x0 for leaders)
    function registerReferrer(bytes32 referrerId, address account, bytes32 parentId) external onlyOwner {
        require(referrerId != bytes32(0), "referrerId=0");
        require(account != address(0), "account=0");
        require(referrers[referrerId].account == address(0), "exists");

        if (parentId != bytes32(0)) {
            require(referrers[parentId].account != address(0), "parent missing");
        }

        referrers[referrerId] = ReferrerNode({
            account: account,
            parentId: parentId
        });

        emit ReferrerRegistered(referrerId, account, parentId);
    }

    /// @notice Update referrer account address (admin or self)
    /// @param referrerId The referrer ID to update
    /// @param account The new account address
    function updateReferrer(bytes32 referrerId, address account) external {
        require(referrerId != bytes32(0), "referrerId=0");
        require(account != address(0), "account=0");
        require(referrers[referrerId].account != address(0), "not found");

        // Allow admin or the referrer themselves to update
        require(
            msg.sender == owner() || msg.sender == referrers[referrerId].account,
            "unauthorized"
        );

        referrers[referrerId].account = account;
        emit ReferrerUpdated(referrerId, account);
    }

    /// @notice Set child share percentage (parent-only)
    /// @param childId The child referrer ID
    /// @param shareBps The percentage the child keeps (0-10000 basis points)
    function setChildShare(bytes32 childId, uint16 shareBps) external {
        require(childId != bytes32(0), "childId=0");
        require(shareBps <= 10_000, "bps>10000");
        require(referrers[childId].account != address(0), "child missing");

        bytes32 parentId = referrers[childId].parentId;
        require(parentId != bytes32(0), "no parent");
        require(referrers[parentId].account == msg.sender, "not parent");

        childShareBps[parentId][childId] = shareBps;
        emit ChildShareSet(parentId, childId, shareBps);
    }

    /// @notice Get referrer information
    /// @param referrerId The referrer ID
    /// @return account The account address
    /// @return parentId The parent referrer ID
    function getReferrer(bytes32 referrerId) external view returns (address account, bytes32 parentId) {
        ReferrerNode memory node = referrers[referrerId];
        return (node.account, node.parentId);
    }

    /// @notice Get lineage from leaf to leader
    /// @param leafId The leaf referrer ID to start from
    /// @return lineage Array of referrer IDs from leaf to leader
    function getLineage(bytes32 leafId) external view returns (bytes32[] memory lineage) {
        require(referrers[leafId].account != address(0), "leaf missing");

        // First pass: count depth
        bytes32 current = leafId;
        uint256 depth = 0;
        while (current != bytes32(0)) {
            if (depth >= MAX_DEPTH) {
                revert("depth exceeded");
            }
            depth++;
            current = referrers[current].parentId;
        }

        require(current == bytes32(0), "cycle detected");

        // Second pass: build array
        lineage = new bytes32[](depth);
        current = leafId;
        for (uint256 i = 0; i < depth; i++) {
            lineage[i] = current;
            current = referrers[current].parentId;
        }
    }

    /// @notice Get child share for a parent-child relationship
    /// @param parentId The parent referrer ID
    /// @param childId The child referrer ID
    /// @return shareBps The child share in basis points
    function getChildShare(bytes32 parentId, bytes32 childId) external view returns (uint16 shareBps) {
        return childShareBps[parentId][childId];
    }
}

