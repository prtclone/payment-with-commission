// SPDX-License-Identifier: MIT
pragma solidity ^0.8.24;

import {IERC20} from "@openzeppelin/contracts/token/ERC20/IERC20.sol";
import {SafeERC20} from "@openzeppelin/contracts/token/ERC20/utils/SafeERC20.sol";
import {Ownable} from "@openzeppelin/contracts/access/Ownable.sol";
import {ReentrancyGuard} from "@openzeppelin/contracts/utils/ReentrancyGuard.sol";

contract Commission is Ownable, ReentrancyGuard {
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

    address public treasury;
    address public paymentToken;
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

    function pay(bytes32 refId, uint256 amount) external nonReentrant {
        Referrer memory r = referrers[refId];
        require(r.account != address(0) && r.enabled, "referrer disabled");
        require(amount > 0, "amount=0");

        IERC20 token = IERC20(paymentToken);
        token.safeTransferFrom(msg.sender, address(this), amount);

        uint256 commissionAmount = (amount * commissionBps) / 10_000;
        uint256 treasuryAmount = amount - commissionAmount;

        if (commissionAmount > 0) {
            token.safeTransfer(r.account, commissionAmount);
            emit CommissionPaid(refId, r.account, commissionAmount);
        }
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


