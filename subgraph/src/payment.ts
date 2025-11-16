import {
  OrderCreated,
  OrderCancelled,
  OrderPaid,
  RewardPaid,
  TreasuryPaid,
  TreasurySet,
  ReferrerRegistrySet,
  UsdStableSet,
  OracleAllowedSet,
} from "../generated/Payment/Payment";
import {
  Order,
  Payment,
  Reward,
  TreasuryPayment,
  AdminAction,
  Token,
  Referrer,
} from "../generated/schema";
import { BigInt, Bytes } from "@graphprotocol/graph-ts";

function getOrCreateToken(tokenAddress: Bytes): Token {
  let token = Token.load(tokenAddress.toHexString());
  if (token == null) {
    token = new Token(tokenAddress.toHexString());
    token.isUsdStable = false;
    token.isOracleAllowed = false;
    token.totalOrders = 0;
    token.totalPayments = 0;
    token.totalRewards = 0;
    token.save();
  }
  return token;
}

function getOrCreateReferrer(referrerId: Bytes): Referrer {
  let referrer = Referrer.load(referrerId.toHexString());
  if (referrer == null) {
    referrer = new Referrer(referrerId.toHexString());
    referrer.account = Bytes.fromI32(0);
    referrer.parentId = null;
    referrer.parent = null;
    referrer.registeredAt = BigInt.fromI32(0);
    referrer.updatedAt = BigInt.fromI32(0);
    referrer.totalRewards = BigInt.fromI32(0);
    referrer.totalOrders = 0;
    referrer.save();
  }
  return referrer;
}

export function handleOrderCreated(event: OrderCreated): void {
  let orderId = event.params.orderId.toHexString();
  let order = new Order(orderId);

  order.priceUsd = event.params.priceUsd;

  let acceptedToken = getOrCreateToken(event.params.acceptedToken);
  order.acceptedToken = acceptedToken.id;
  acceptedToken.totalOrders = acceptedToken.totalOrders + 1;
  acceptedToken.save();

  // Note: OrderCreated event doesn't include acceptedTokenOracle, toleranceBps, maxOracleAge, or referral config
  // These will need to be fetched via call handler or updated when order is paid
  order.acceptedTokenOracle = null;
  order.referrerId = event.params.referrerId;

  let referrer = getOrCreateReferrer(event.params.referrerId);
  order.referrer = referrer.id;
  referrer.totalOrders = referrer.totalOrders + 1;
  referrer.save();

  // Note: OrderCreated event doesn't include all order fields
  // We'll need to fetch from contract or update on OrderPaid
  order.toleranceBps = 0;
  order.maxOracleAge = 0;
  order.status = "Pending";
  order.rewardBps = 0;
  order.rewardTokens = [];
  order.tokenBps = [];
  order.tokenOracles = [];

  order.createdAt = event.block.timestamp;
  order.updatedAt = event.block.timestamp;
  order.payer = null;
  order.paidAmount = null;
  order.paidAt = null;

  order.save();
}

export function handleOrderCancelled(event: OrderCancelled): void {
  let orderId = event.params.orderId.toHexString();
  let order = Order.load(orderId);

  if (order != null) {
    order.status = "Cancelled";
    order.updatedAt = event.block.timestamp;
    order.save();
  }
}

export function handleOrderPaid(event: OrderPaid): void {
  let orderId = event.params.orderId.toHexString();
  let order = Order.load(orderId);

  if (order != null) {
    order.status = "Paid";
    order.payer = event.params.payer;
    order.paidAmount = event.params.acceptedAmount;
    order.paidAt = event.block.timestamp;
    order.updatedAt = event.block.timestamp;
    order.save();
  }

  // Create Payment entity
  let paymentId = event.transaction.hash.toHexString() + "-" + event.logIndex.toString();
  let payment = new Payment(paymentId);
  payment.order = orderId;
  payment.payer = event.params.payer;

  let acceptedToken = getOrCreateToken(event.params.acceptedToken);
  payment.acceptedToken = acceptedToken.id;
  acceptedToken.totalPayments = acceptedToken.totalPayments + 1;
  acceptedToken.save();

  payment.acceptedAmount = event.params.acceptedAmount;
  payment.blockNumber = event.block.number;
  payment.blockTimestamp = event.block.timestamp;
  payment.transactionHash = event.transaction.hash;
  payment.save();
}

export function handleRewardPaid(event: RewardPaid): void {
  let orderId = event.params.orderId.toHexString();
  let order = Order.load(orderId);

  if (order == null) {
    return;
  }

  // Create Reward entity
  let rewardId = event.transaction.hash.toHexString() + "-" + event.logIndex.toString();
  let reward = new Reward(rewardId);
  reward.order = orderId;

  let token = getOrCreateToken(event.params.token);
  reward.token = token.id;
  token.totalRewards = token.totalRewards + 1;
  token.save();

  reward.referrerAddress = event.params.referrer;

  // Try to find referrer by account address
  // Since we can't easily query by account in subgraph, we'll set a placeholder
  // The referrer relationship will be set if we can find a matching referrer
  // For now, create a placeholder referrer entry if needed
  let referrerPlaceholder = Referrer.load(event.params.referrer.toHexString());
  if (referrerPlaceholder == null) {
    // Create a placeholder referrer with address as ID
    // This allows the relationship to work, but referrerId will be null
    referrerPlaceholder = new Referrer(event.params.referrer.toHexString());
    referrerPlaceholder.account = event.params.referrer;
    referrerPlaceholder.parentId = null;
    referrerPlaceholder.parent = null;
    referrerPlaceholder.registeredAt = event.block.timestamp;
    referrerPlaceholder.updatedAt = event.block.timestamp;
    referrerPlaceholder.totalRewards = BigInt.fromI32(0);
    referrerPlaceholder.totalOrders = 0;
    referrerPlaceholder.save();
  }

  reward.referrer = referrerPlaceholder.id;
  reward.referrerId = null; // May be updated later if we can match by account
  reward.amount = event.params.amount;
  reward.blockNumber = event.block.number;
  reward.blockTimestamp = event.block.timestamp;
  reward.transactionHash = event.transaction.hash;
  reward.save();

  // Update referrer total rewards
  referrerPlaceholder.totalRewards = referrerPlaceholder.totalRewards.plus(event.params.amount);
  referrerPlaceholder.save();
}

export function handleTreasuryPaid(event: TreasuryPaid): void {
  let orderId = event.params.orderId.toHexString();
  let order = Order.load(orderId);

  if (order == null) {
    return;
  }

  // Create TreasuryPayment entity
  let treasuryPaymentId = event.transaction.hash.toHexString() + "-" + event.logIndex.toString();
  let treasuryPayment = new TreasuryPayment(treasuryPaymentId);
  treasuryPayment.order = orderId;

  let token = getOrCreateToken(event.params.token);
  treasuryPayment.token = token.id;
  token.save();

  treasuryPayment.amount = event.params.amount;
  treasuryPayment.blockNumber = event.block.number;
  treasuryPayment.blockTimestamp = event.block.timestamp;
  treasuryPayment.transactionHash = event.transaction.hash;
  treasuryPayment.save();
}

export function handleTreasurySet(event: TreasurySet): void {
  let adminActionId = event.transaction.hash.toHexString() + "-" + event.logIndex.toString();
  let adminAction = new AdminAction(adminActionId);
  adminAction.action = "TreasurySet";
  adminAction.target = event.params.treasury;
  adminAction.value = null;
  adminAction.blockNumber = event.block.number;
  adminAction.blockTimestamp = event.block.timestamp;
  adminAction.transactionHash = event.transaction.hash;
  adminAction.save();
}

export function handleReferrerRegistrySet(event: ReferrerRegistrySet): void {
  let adminActionId = event.transaction.hash.toHexString() + "-" + event.logIndex.toString();
  let adminAction = new AdminAction(adminActionId);
  adminAction.action = "RegistrySet";
  adminAction.target = event.params.registry;
  adminAction.value = null;
  adminAction.blockNumber = event.block.number;
  adminAction.blockTimestamp = event.block.timestamp;
  adminAction.transactionHash = event.transaction.hash;
  adminAction.save();
}

export function handleUsdStableSet(event: UsdStableSet): void {
  let token = getOrCreateToken(event.params.token);
  token.isUsdStable = event.params.allowed;
  token.save();

  let adminActionId = event.transaction.hash.toHexString() + "-" + event.logIndex.toString();
  let adminAction = new AdminAction(adminActionId);
  adminAction.action = "UsdStableSet";
  adminAction.target = event.params.token;
  adminAction.value = event.params.allowed;
  adminAction.blockNumber = event.block.number;
  adminAction.blockTimestamp = event.block.timestamp;
  adminAction.transactionHash = event.transaction.hash;
  adminAction.save();
}

export function handleOracleAllowedSet(event: OracleAllowedSet): void {
  let adminActionId = event.transaction.hash.toHexString() + "-" + event.logIndex.toString();
  let adminAction = new AdminAction(adminActionId);
  adminAction.action = "OracleAllowedSet";
  adminAction.target = event.params.oracle;
  adminAction.value = event.params.allowed;
  adminAction.blockNumber = event.block.number;
  adminAction.blockTimestamp = event.block.timestamp;
  adminAction.transactionHash = event.transaction.hash;
  adminAction.save();

  // Note: Oracle is not a token, but we could track it separately if needed
}

