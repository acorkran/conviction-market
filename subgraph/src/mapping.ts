import { BigInt, Bytes, Address } from "@graphprotocol/graph-ts";
import {
  BountyCreated,
  BountyCreatedWithUmaBonus,
  BountyAccepted,
  BountyCompleted,
  BountyCancelled,
  BountyExpired,
  UmaBonusClaimed,
  UmaBonusReclaimed,
} from "../generated/ConvictionMarket/ConvictionMarket";
import {
  Bounty,
  User,
  ProtocolStats,
  DailyStats,
  BountyCreatedEvent,
  BountyAcceptedEvent,
  BountyCompletedEvent,
} from "../generated/schema";

function getOrCreateUser(address: Address): User {
  let id = address.toHexString();
  let user = User.load(id);

  if (!user) {
    user = new User(id);
    user.address = address;
    user.totalBountiesSponsored = BigInt.zero();
    user.totalBountiesExpressed = BigInt.zero();
    user.totalAmountSponsored = BigInt.zero();
    user.totalAmountEarned = BigInt.zero();
    user.totalAmountRefunded = BigInt.zero();
    user.save();
  }

  return user;
}

function getOrCreateProtocolStats(): ProtocolStats {
  let stats = ProtocolStats.load("protocol");

  if (!stats) {
    stats = new ProtocolStats("protocol");
    stats.totalBounties = BigInt.zero();
    stats.totalBountiesCompleted = BigInt.zero();
    stats.totalBountiesCancelled = BigInt.zero();
    stats.totalBountiesExpired = BigInt.zero();
    stats.totalVolume = BigInt.zero();
    stats.totalFees = BigInt.zero();
    stats.totalPayouts = BigInt.zero();
    stats.uniqueSponsors = BigInt.zero();
    stats.uniqueExpressors = BigInt.zero();
    stats.save();
  }

  return stats;
}

function getOrCreateDailyStats(timestamp: BigInt): DailyStats {
  let dayId = timestamp.div(BigInt.fromI32(86400));
  let id = dayId.toString();
  let stats = DailyStats.load(id);

  if (!stats) {
    stats = new DailyStats(id);
    stats.date = dayId.times(BigInt.fromI32(86400));
    stats.bountiesCreated = BigInt.zero();
    stats.bountiesCompleted = BigInt.zero();
    stats.volumeCreated = BigInt.zero();
    stats.volumeCompleted = BigInt.zero();
    stats.feesCollected = BigInt.zero();
    stats.uniqueSponsors = BigInt.zero();
    stats.uniqueExpressors = BigInt.zero();
    stats.save();
  }

  return stats;
}

function bountyTypeToString(bountyType: i32): string {
  if (bountyType == 0) {
    return "NEW_POSITION";
  } else {
    return "HOLDING";
  }
}

// Simplified BountyCreated event - only 5 indexed params now
export function handleBountyCreated(event: BountyCreated): void {
  let bountyId = event.params.bountyId.toString();

  let bounty = new Bounty(bountyId);
  bounty.bountyId = event.params.bountyId;
  bounty.sponsor = event.params.sponsor;
  bounty.adapter = event.params.adapter;
  bounty.conditionId = Bytes.empty(); // Will be filled by contract call if needed
  bounty.desiredOutcome = BigInt.zero(); // Will be filled by contract call if needed
  bounty.bountyAmount = event.params.bountyAmount;
  bounty.minStakeRequired = BigInt.zero(); // Will be filled by contract call if needed
  bounty.createdAt = event.block.timestamp;
  bounty.expiresAt = BigInt.zero(); // Will be filled by contract call if needed
  bounty.status = "OPEN";
  bounty.bountyType = bountyTypeToString(event.params.bountyType);
  bounty.umaBonus = BigInt.zero();
  bounty.requiresUmaStaker = false;
  bounty.umaBonusClaimed = false;
  bounty.creationTx = event.transaction.hash;
  bounty.creationBlock = event.block.number;

  let sponsor = getOrCreateUser(event.params.sponsor);
  sponsor.totalBountiesSponsored = sponsor.totalBountiesSponsored.plus(BigInt.fromI32(1));
  sponsor.totalAmountSponsored = sponsor.totalAmountSponsored.plus(event.params.bountyAmount);
  sponsor.save();
  bounty.sponsorUser = sponsor.id;

  bounty.save();

  let eventId = event.transaction.hash.toHexString() + "-" + event.logIndex.toString();
  let createdEvent = new BountyCreatedEvent(eventId);
  createdEvent.bountyId = event.params.bountyId;
  createdEvent.sponsor = event.params.sponsor;
  createdEvent.adapter = event.params.adapter;
  createdEvent.bountyAmount = event.params.bountyAmount;
  createdEvent.bountyType = bountyTypeToString(event.params.bountyType);
  createdEvent.timestamp = event.block.timestamp;
  createdEvent.blockNumber = event.block.number;
  createdEvent.transactionHash = event.transaction.hash;
  createdEvent.save();

  let protocolStats = getOrCreateProtocolStats();
  protocolStats.totalBounties = protocolStats.totalBounties.plus(BigInt.fromI32(1));
  protocolStats.totalVolume = protocolStats.totalVolume.plus(event.params.bountyAmount);
  protocolStats.save();

  let dailyStats = getOrCreateDailyStats(event.block.timestamp);
  dailyStats.bountiesCreated = dailyStats.bountiesCreated.plus(BigInt.fromI32(1));
  dailyStats.volumeCreated = dailyStats.volumeCreated.plus(event.params.bountyAmount);
  dailyStats.save();
}

export function handleBountyCreatedWithUmaBonus(event: BountyCreatedWithUmaBonus): void {
  let bounty = Bounty.load(event.params.bountyId.toString());
  if (!bounty) return;

  bounty.umaBonus = event.params.umaBonus;
  bounty.requiresUmaStaker = event.params.requiresUmaStaker;
  bounty.save();
}

export function handleBountyAccepted(event: BountyAccepted): void {
  let bounty = Bounty.load(event.params.bountyId.toString());
  if (!bounty) return;

  bounty.expressor = event.params.expressor;
  bounty.acceptedAt = event.block.timestamp;
  bounty.status = "ACCEPTED";

  let expressor = getOrCreateUser(event.params.expressor);
  expressor.totalBountiesExpressed = expressor.totalBountiesExpressed.plus(BigInt.fromI32(1));
  expressor.save();
  bounty.expressorUser = expressor.id;

  bounty.save();

  let eventId = event.transaction.hash.toHexString() + "-" + event.logIndex.toString();
  let acceptedEvent = new BountyAcceptedEvent(eventId);
  acceptedEvent.bountyId = event.params.bountyId;
  acceptedEvent.expressor = event.params.expressor;
  acceptedEvent.acceptedAt = event.block.timestamp;
  acceptedEvent.priorBalance = BigInt.zero();
  acceptedEvent.timestamp = event.block.timestamp;
  acceptedEvent.blockNumber = event.block.number;
  acceptedEvent.transactionHash = event.transaction.hash;
  acceptedEvent.save();
}

// ProofSubmitted handler removed - no longer exists in simplified contract

export function handleBountyCompleted(event: BountyCompleted): void {
  let bounty = Bounty.load(event.params.bountyId.toString());
  if (!bounty) return;

  bounty.status = "COMPLETED";
  bounty.completedAt = event.block.timestamp;
  bounty.payout = event.params.payout;
  bounty.fee = event.params.fee;
  bounty.save();

  let expressor = User.load(event.params.expressor.toHexString());
  if (expressor) {
    expressor.totalAmountEarned = expressor.totalAmountEarned.plus(event.params.payout);
    expressor.save();
  }

  let eventId = event.transaction.hash.toHexString() + "-" + event.logIndex.toString();
  let completedEvent = new BountyCompletedEvent(eventId);
  completedEvent.bountyId = event.params.bountyId;
  completedEvent.expressor = event.params.expressor;
  completedEvent.payout = event.params.payout;
  completedEvent.fee = event.params.fee;
  completedEvent.timestamp = event.block.timestamp;
  completedEvent.blockNumber = event.block.number;
  completedEvent.transactionHash = event.transaction.hash;
  completedEvent.save();

  let protocolStats = getOrCreateProtocolStats();
  protocolStats.totalBountiesCompleted = protocolStats.totalBountiesCompleted.plus(BigInt.fromI32(1));
  protocolStats.totalFees = protocolStats.totalFees.plus(event.params.fee);
  protocolStats.totalPayouts = protocolStats.totalPayouts.plus(event.params.payout);
  protocolStats.save();

  let dailyStats = getOrCreateDailyStats(event.block.timestamp);
  dailyStats.bountiesCompleted = dailyStats.bountiesCompleted.plus(BigInt.fromI32(1));
  dailyStats.volumeCompleted = dailyStats.volumeCompleted.plus(event.params.payout.plus(event.params.fee));
  dailyStats.feesCollected = dailyStats.feesCollected.plus(event.params.fee);
  dailyStats.save();
}

export function handleBountyCancelled(event: BountyCancelled): void {
  let bounty = Bounty.load(event.params.bountyId.toString());
  if (!bounty) return;

  let sponsor = User.load(bounty.sponsor.toHexString());
  if (sponsor) {
    sponsor.totalAmountRefunded = sponsor.totalAmountRefunded.plus(bounty.bountyAmount);
    sponsor.save();
  }

  bounty.status = "CANCELLED";
  bounty.save();

  let protocolStats = getOrCreateProtocolStats();
  protocolStats.totalBountiesCancelled = protocolStats.totalBountiesCancelled.plus(BigInt.fromI32(1));
  protocolStats.save();
}

export function handleBountyExpired(event: BountyExpired): void {
  let bounty = Bounty.load(event.params.bountyId.toString());
  if (!bounty) return;

  bounty.status = "EXPIRED";
  bounty.save();

  let protocolStats = getOrCreateProtocolStats();
  protocolStats.totalBountiesExpired = protocolStats.totalBountiesExpired.plus(BigInt.fromI32(1));
  protocolStats.save();
}

export function handleUmaBonusClaimed(event: UmaBonusClaimed): void {
  let bounty = Bounty.load(event.params.bountyId.toString());
  if (!bounty) return;

  bounty.umaBonusClaimed = true;
  bounty.save();
}

export function handleUmaBonusReclaimed(event: UmaBonusReclaimed): void {
  let bounty = Bounty.load(event.params.bountyId.toString());
  if (!bounty) return;

  bounty.umaBonusClaimed = true;
  bounty.save();
}
