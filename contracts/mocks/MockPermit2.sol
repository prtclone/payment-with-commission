// SPDX-License-Identifier: MIT
pragma solidity ^0.8.24;

import {IAllowanceTransfer} from "../interfaces/IAllowanceTransfer.sol";
import {IERC20} from "@openzeppelin/contracts/token/ERC20/IERC20.sol";

// Simple mock that ignores signatures and relies on standard ERC20 allowance
contract MockPermit2 is IAllowanceTransfer {
    function permit(address /*owner*/, PermitSingle calldata /*permitSingle*/, bytes calldata /*signature*/) external override {}

    function transferFrom(address from, address to, uint160 amount, address token) external override {
        IERC20(token).transferFrom(from, to, amount);
    }
}


