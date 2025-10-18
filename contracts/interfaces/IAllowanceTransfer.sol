// SPDX-License-Identifier: MIT
pragma solidity ^0.8.24;

interface IAllowanceTransfer {
    struct TokenPermissions {
        address token;
        uint256 amount;
    }

    struct PermitSingle {
        TokenPermissions permitted;
        uint256 nonce;
        uint256 deadline;
        address spender;
        uint256 sigDeadline; // optional in some impls; kept for compatibility
    }

    function permit(address owner, PermitSingle calldata permitSingle, bytes calldata signature) external;

    function transferFrom(address from, address to, uint160 amount, address token) external;
}


