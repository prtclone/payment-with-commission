import {
  ReferrerRegistered,
  ReferrerUpdated,
  ChildShareSet,
} from "../generated/ReferrerRegistry/ReferrerRegistry";
import { Referrer } from "../generated/schema";
import { BigInt, Bytes } from "@graphprotocol/graph-ts";

export function handleReferrerRegistered(event: ReferrerRegistered): void {
  let referrerId = event.params.referrerId.toHexString();
  let referrer = Referrer.load(referrerId);

  if (referrer == null) {
    referrer = new Referrer(referrerId);
    referrer.totalRewards = BigInt.fromI32(0);
    referrer.totalOrders = 0;
  }

  referrer.account = event.params.account;
  referrer.parentId = event.params.parentId;

  // Set parent relationship if parent exists
  if (event.params.parentId != Bytes.fromI32(0)) {
    let parentId = event.params.parentId.toHexString();
    let parent = Referrer.load(parentId);
    if (parent != null) {
      referrer.parent = parentId;
    }
  } else {
    referrer.parent = null;
  }

  referrer.registeredAt = event.block.timestamp;
  referrer.updatedAt = event.block.timestamp;
  referrer.save();
}

export function handleReferrerUpdated(event: ReferrerUpdated): void {
  let referrerId = event.params.referrerId.toHexString();
  let referrer = Referrer.load(referrerId);

  if (referrer != null) {
    referrer.account = event.params.account;
    referrer.updatedAt = event.block.timestamp;
    referrer.save();
  }
}

export function handleChildShareSet(event: ChildShareSet): void {
  let childId = event.params.childId.toHexString();
  let child = Referrer.load(childId);

  if (child != null) {
    // The childShareBps field represents the share this referrer keeps when they are a child
    // This is set by the parent for this specific child
    child.childShareBps = event.params.childShareBps;
    child.updatedAt = event.block.timestamp;
    child.save();
  }
}

