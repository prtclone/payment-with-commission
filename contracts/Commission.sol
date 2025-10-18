// SPDX-License-Identifier: MIT
pragma solidity ^0.8.24;

import {IERC20} from "@openzeppelin/contracts/token/ERC20/IERC20.sol";
import {SafeERC20} from "@openzeppelin/contracts/token/ERC20/utils/SafeERC20.sol";
import {Ownable} from "@openzeppelin/contracts/access/Ownable.sol";
import {ReentrancyGuard} from "@openzeppelin/contracts/utils/ReentrancyGuard.sol";
import {Pausable} from "@openzeppelin/contracts/utils/Pausable.sol";
import {IAllowanceTransfer} from "./interfaces/IAllowanceTransfer.sol";

contract Commission is Ownable, ReentrancyGuard, Pausable {
    using SafeERC20 for IERC20;

    struct Referrer { address account; bool enabled; }

    event PaymentProcessed(bytes32 indexed refId, address indexed payer, uint256 amount, uint256 commissionAmount, uint256 treasuryAmount);
    event CommissionPaid(bytes32 indexed refId, address indexed referrer, uint256 amount);
    event TreasuryPaid(uint256 amount);
    event ReferrerSet(bytes32 indexed refId, address account);
    event ReferrerEnabled(bytes32 indexed refId, bool enabled);
    event ReferrerRemoved(bytes32 indexed refId);
    event TreasurySet(address indexed treasury);
    event CommissionBpsSet(uint16 commissionBps);
    event PaymentTokenSet(address indexed token);
    event Permit2Set(address indexed permit2);

    address public treasury;
    address public paymentToken;
    address public permit2; // optional Permit2 address
    uint16 public commissionBps; // 0..10000
    mapping(bytes32 => Referrer) public referrers;

    constructor(address _owner, address _treasury, address _paymentToken, uint16 _commissionBps) Ownable(_owner) {
        require(_treasury != address(0), "treasury=0");
        require(_paymentToken != address(0), "token=0");
        require(_commissionBps <= 10_000, "bps>10000");
        treasury = _treasury;
        paymentToken = _paymentToken;
        commissionBps = _commissionBps;
        emit TreasurySet(_treasury);
        emit PaymentTokenSet(_paymentToken);
        emit CommissionBpsSet(_commissionBps);
    }

    function setTreasury(address _treasury) external onlyOwner {
        require(_treasury != address(0), "treasury=0");
        treasury = _treasury;
        emit TreasurySet(_treasury);
    }

    function setPaymentToken(address _token) external onlyOwner {
        require(_token != address(0), "token=0");
        paymentToken = _token;
        emit PaymentTokenSet(_token);
    }

    function setPermit2(address _permit2) external onlyOwner {
        permit2 = _permit2;
        emit Permit2Set(_permit2);
    }

    function pause() external onlyOwner {
        _pause();
    }

    function unpause() external onlyOwner {
        _unpause();
    }

    function setCommissionBps(uint16 _bps) external onlyOwner {
        require(_bps <= 10_000, "bps>10000");
        commissionBps = _bps;
        emit CommissionBpsSet(_bps);
    }

    function setReferrer(bytes32 refId, address account) external onlyOwner {
        require(account != address(0), "ref=0");
        referrers[refId].account = account;
        emit ReferrerSet(refId, account);
    }

    function enableReferrer(bytes32 refId, bool enabled) external onlyOwner {
        referrers[refId].enabled = enabled;
        emit ReferrerEnabled(refId, enabled);
    }

    function removeReferrer(bytes32 refId) external onlyOwner {
        delete referrers[refId];
        emit ReferrerRemoved(refId);
    }

    function pay(bytes32 refId, uint256 amount) public nonReentrant whenNotPaused {
        require(amount > 0, "amount=0");

        IERC20 token = IERC20(paymentToken);
        token.safeTransferFrom(msg.sender, address(this), amount);

        _splitAndForward(refId, amount);
    }

    function payWithPermit2(bytes32 refId, uint256 amount, IAllowanceTransfer.PermitSingle calldata permit, bytes calldata signature) external nonReentrant whenNotPaused {
        require(amount > 0, "amount=0");
        require(permit2 != address(0), "permit2 unset");
        require(permit.permitted.token == paymentToken, "wrong token");
        require(permit.permitted.amount >= amount, "permit<amount");

        // Collect tokens to this contract using Permit2
        IAllowanceTransfer(permit2).permit(msg.sender, permit, signature);
        IAllowanceTransfer(permit2).transferFrom(msg.sender, address(this), uint160(amount), paymentToken);

        _splitAndForward(refId, amount);
    }

    function _splitAndForward(bytes32 refId, uint256 amount) internal {
        Referrer memory r = referrers[refId];
        IERC20 token = IERC20(paymentToken);

        uint256 commissionAmount;
        address commissionTo = r.enabled && r.account != address(0) ? r.account : address(0);
        if (commissionTo != address(0)) {
            commissionAmount = (amount * commissionBps) / 10_000;
            if (commissionAmount > 0) {
                token.safeTransfer(commissionTo, commissionAmount);
                emit CommissionPaid(refId, commissionTo, commissionAmount);
            }
        } else {
            commissionAmount = 0; // full amount goes to treasury when ref is missing/disabled
        }

        uint256 treasuryAmount = amount - commissionAmount;
        if (treasuryAmount > 0) {
            token.safeTransfer(treasury, treasuryAmount);
            emit TreasuryPaid(treasuryAmount);
        }

        emit PaymentProcessed(refId, msg.sender, amount, commissionAmount, treasuryAmount);
    }

    function rescueTokens(address token, uint256 amount) external onlyOwner {
        IERC20(token).safeTransfer(treasury, amount);
    }
}


