import type {
  ConsumedJoinRequestRef,
  ConsumedWelcomeRef,
  FetchManyGroupMessagesInput,
  FetchManyPendingJoinRequestsInput,
  FetchGroupMessagesInput,
  IterateGroupMessagesInput,
  GroupMessageRecord,
  GroupRoutingRecord,
  JoinRequestRecord,
  PublishedKeyPackageRecord,
  WelcomeQueueRecord,
} from "../types.js";

import {
  type AppendGroupMessageParams,
  type CoordinatorStorage,
  MAX_PENDING_JOIN_REQUESTS_PER_GROUP,
  ROOM_DELETED_BY_HOST_ERROR,
} from "./storage.js";
import { decodeBase64, encodeBase64 } from "../../server/base64.js";
import {
  decodeKeyPackage,
  decodeWelcome,
  encodeKeyPackage,
  encodeWelcome,
} from "../../mls/mlsCodec.js";

interface GroupLog {
  nextCursor: number;
  routing: GroupRoutingRecord;
  messages: GroupMessageRecord[];
}

export interface CoordinatorStorageSnapshot {
  version: 1;
  /** Next monotonic sequence for finite coordinator reads. Absent in legacy snapshots. */
  nextSequence?: number;
  /** Optional to preserve compatibility with snapshots written before room deletion. */
  deletedGroups?: string[];
  keyPackages: Array<{
    stablePubkey: string;
    keyPackageRef: string;
    isLastResort: boolean;
    publishedAt: number;
    publicationEvent: PublishedKeyPackageRecord["publicationEvent"];
    keyPackage64: string;
    sequence?: number;
  }>;
  welcomes: Array<{
    targetStablePubkey: string;
    keyPackageReference: string;
    welcome64: string;
    createdAt: number;
    readAt: number | null;
    joinAfterCursor?: number;
    /** Legacy field written by the browser coordinator before canonical alignment. */
    afterCursor?: number;
    sequence?: number;
  }>;
  joinRequests: JoinRequestRecord[];
  groups: Array<{
    groupId: string;
    nextCursor: number;
    routing: {
      groupId: string;
      latestHandshakeEpoch: string;
      lastMessageCursor: number;
    };
    messages: Array<{
      cursor: number;
      groupId: string;
      epoch: string;
      ephemeralSenderPubkey: string;
      opaqueMessage64: string;
      createdAt: number;
    }>;
  }>;
}

function createGroupLog(groupId: string, epoch: bigint, firstCursor: number): GroupLog {
  return {
    nextCursor: firstCursor,
    routing: {
      groupId,
      latestHandshakeEpoch: epoch,
      lastMessageCursor: 0,
    },
    messages: [],
  };
}

export class InMemoryCoordinatorStorage implements CoordinatorStorage {
  private readonly keyPackagesByIdentity = new Map<
    string,
    PublishedKeyPackageRecord[]
  >();
  /** Keeps globally ordered key packages iterable without snapshotting or sorting a queue. */
  private readonly keyPackagesBySequence = new Map<
    number,
    PublishedKeyPackageRecord
  >();
  private readonly welcomesByIdentity = new Map<string, WelcomeQueueRecord[]>();
  private readonly joinRequestsByGroup = new Map<string, JoinRequestRecord[]>();
  private readonly groups = new Map<string, GroupLog>();
  private readonly deletedGroups = new Set<string>();
  private nextSequence = 1;

  constructor(
    snapshot?: CoordinatorStorageSnapshot | null,
    private readonly onChange?: (snapshot: CoordinatorStorageSnapshot) => void,
    /**
     * Cursor for the first message of a new group. A store that does not keep its
     * log across restarts should pass an increasing value, because members keep
     * their last cursor and only ask for messages after it.
     */
    private readonly firstCursor: number = 1,
  ) {
    if (snapshot) {
      this.restoreSnapshot(snapshot);
    }
  }

  toSnapshot(): CoordinatorStorageSnapshot {
    return {
      version: 1,
      nextSequence: this.nextSequence,
      deletedGroups: [...this.deletedGroups].sort(),
      keyPackages: this.listAllKeyPackages().map((record) => ({
        stablePubkey: record.stablePubkey,
        keyPackageRef: record.keyPackageRef,
        isLastResort: record.isLastResort,
        publishedAt: record.publishedAt,
        publicationEvent: record.publicationEvent,
        keyPackage64: encodeBase64(encodeKeyPackage(record.keyPackage)),
        sequence: record.sequence,
      })),
      welcomes: [...this.welcomesByIdentity.values()].flatMap((records) =>
        records.map((record) => ({
          targetStablePubkey: record.targetStablePubkey,
          keyPackageReference: record.keyPackageReference,
          welcome64: encodeBase64(encodeWelcome(record.welcome)),
          createdAt: record.createdAt,
          readAt: record.readAt,
          joinAfterCursor: record.joinAfterCursor,
          sequence: record.sequence,
        })),
      ),
      joinRequests: [...this.joinRequestsByGroup.values()].flatMap((records) =>
        records.map((record) => ({ ...record, sequence: record.sequence })),
      ),
      groups: [...this.groups.values()].map((group) => ({
        groupId: group.routing.groupId,
        nextCursor: group.nextCursor,
        routing: {
          groupId: group.routing.groupId,
          latestHandshakeEpoch: group.routing.latestHandshakeEpoch.toString(),
          lastMessageCursor: group.routing.lastMessageCursor,
        },
        messages: group.messages.map((record) => ({
          cursor: record.cursor,
          groupId: record.groupId,
          epoch: record.epoch.toString(),
          ephemeralSenderPubkey: record.ephemeralSenderPubkey,
          opaqueMessage64: encodeBase64(record.opaqueMessage),
          createdAt: record.createdAt,
        })),
      })),
    };
  }

  publishKeyPackage(
    record: PublishedKeyPackageRecord,
  ): PublishedKeyPackageRecord {
    const stored = this.withSequence<PublishedKeyPackageRecord>(
      { ...record },
      this.takeNextSequence(),
    );
    const records = this.keyPackagesByIdentity.get(record.stablePubkey) ?? [];
    records.push(stored);
    this.keyPackagesByIdentity.set(record.stablePubkey, records);
    this.keyPackagesBySequence.set(stored.sequence!, stored);

    this.persist();
    return stored;
  }

  listKeyPackagesForIdentity(
    stablePubkey: string,
  ): PublishedKeyPackageRecord[] {
    return this.keyPackagesByIdentity.get(stablePubkey) ?? [];
  }

  listAllKeyPackages(): PublishedKeyPackageRecord[] {
    return [...this.iterateAllKeyPackages()];
  }

  *iterateAllKeyPackages(
    afterSequence: number = 0,
    beforeSequence: number = Number.POSITIVE_INFINITY,
  ): Iterable<PublishedKeyPackageRecord> {
    for (const record of this.keyPackagesBySequence.values()) {
      const sequence = record.sequence!;
      if (sequence > afterSequence && sequence < beforeSequence) {
        yield record;
      }
    }
  }

  getLastKeyPackageSequence(): number {
    return this.nextSequence - 1;
  }

  getKeyPackage(keyPackageRef: string): PublishedKeyPackageRecord | null {
    const located = this.findKeyPackage(keyPackageRef);
    if (located) {
      return located.record;
    }

    return null;
  }

  removeKeyPackage(keyPackageRef: string): PublishedKeyPackageRecord | null {
    const located = this.findKeyPackage(keyPackageRef);
    if (!located) {
      return null;
    }

    const { stablePubkey, index, records, record } = located;
    records.splice(index, 1);
    if (records.length === 0) {
      this.keyPackagesByIdentity.delete(stablePubkey);
    }
    this.keyPackagesBySequence.delete(record.sequence!);

    this.persist();
    return record;
  }

  consumeKeyPackage(identifier: string): PublishedKeyPackageRecord | null {
    const directRecord = this.consumeKeyPackageByReference(identifier);
    if (directRecord) return directRecord;

    return this.consumeKeyPackageByIdentity(identifier);
  }

  storeWelcome(record: WelcomeQueueRecord): WelcomeQueueRecord {
    const stored = this.withSequence<WelcomeQueueRecord>(
      { ...record },
      this.takeNextSequence(),
    );
    const existing =
      this.welcomesByIdentity.get(stored.targetStablePubkey) ?? [];
    existing.push(stored);
    this.welcomesByIdentity.set(stored.targetStablePubkey, existing);

    this.persist();
    return stored;
  }

  fetchPendingWelcomes(
    targetStablePubkey: string,
    now: number,
    consumed?: ConsumedWelcomeRef[],
  ): WelcomeQueueRecord[] {
    const existing = this.welcomesByIdentity.get(targetStablePubkey) ?? [];
    const records = consumed?.length
      ? existing.filter((record) => !consumed.some((entry) =>
          entry.keyPackageReference === record.keyPackageReference &&
          entry.createdAt === record.createdAt))
      : existing;
    let changed = records.length !== existing.length;
    if (changed) {
      if (records.length === 0) this.welcomesByIdentity.delete(targetStablePubkey);
      else this.welcomesByIdentity.set(targetStablePubkey, records);
    }
    for (const record of records) {
      if (record.readAt === null) {
        record.readAt = now;
        changed = true;
      }
    }
    if (changed) {
      this.persist();
    }
    return records;
  }

  consumePendingWelcomes(
    targetStablePubkey: string,
    consumed: ConsumedWelcomeRef[],
  ): void {
    if (consumed.length === 0) {
      return;
    }
    const existing = this.welcomesByIdentity.get(targetStablePubkey) ?? [];
    const records = existing.filter((record) => !consumed.some((entry) =>
      entry.keyPackageReference === record.keyPackageReference &&
      entry.createdAt === record.createdAt));
    if (records.length === existing.length) {
      return;
    }
    if (records.length === 0) this.welcomesByIdentity.delete(targetStablePubkey);
    else this.welcomesByIdentity.set(targetStablePubkey, records);
    this.persist();
  }

  *iteratePendingWelcomes(
    targetStablePubkey: string,
    afterSequence: number = 0,
    beforeSequence: number = Number.POSITIVE_INFINITY,
  ): Iterable<WelcomeQueueRecord> {
    for (const record of this.welcomesByIdentity.get(targetStablePubkey) ?? []) {
      const sequence = record.sequence!;
      if (sequence > afterSequence && sequence < beforeSequence) {
        yield record;
      }
    }
  }

  getLastWelcomeSequence(_targetStablePubkey: string): number {
    return this.nextSequence - 1;
  }

  deleteExpiredWelcomes(
    readThreshold: number,
    unreadThreshold: number,
  ): number {
    let deleted = 0;

    for (const [targetStablePubkey, records] of this.welcomesByIdentity) {
      const kept = records.filter(
        (record) =>
          (record.readAt === null && record.createdAt >= unreadThreshold) ||
          (record.readAt !== null && record.readAt >= readThreshold),
      );
      deleted += records.length - kept.length;

      if (kept.length === 0) {
        this.welcomesByIdentity.delete(targetStablePubkey);
      } else {
        this.welcomesByIdentity.set(targetStablePubkey, kept);
      }
    }

    if (deleted > 0) {
      this.persist();
    }
    return deleted;
  }

  storeJoinRequest(record: JoinRequestRecord): JoinRequestRecord {
    this.assertGroupAvailable(record.groupId);
    const existing = this.joinRequestsByGroup.get(record.groupId) ?? [];
    const duplicate = existing.find(
      (req) => req.requesterStablePubkey === record.requesterStablePubkey,
    );
    if (duplicate) {
      // Match Cordn's consume-ack model: a retry from the same identity is
      // the same logical request, but it must carry the requester's newest
      // KeyPackage and timestamp. Refreshing in place prevents a host's old
      // consumed reference from discarding the retried request.
      duplicate.keyPackageRef = record.keyPackageRef;
      duplicate.inviteToken = record.inviteToken;
      duplicate.createdAt = record.createdAt;
      duplicate.readAt = null;
      this.persist();
      return { ...duplicate };
    }

    // Enforce the cap only for a genuinely new requester. Re-requests must
    // remain possible even when the queue is full.
    if (existing.length >= MAX_PENDING_JOIN_REQUESTS_PER_GROUP) {
      throw new Error("Too many pending join requests for this group");
    }

    const stored = this.withSequence<JoinRequestRecord>(
      { ...record },
      this.takeNextSequence(),
    );
    existing.push(stored);
    this.joinRequestsByGroup.set(record.groupId, existing);

    this.persist();
    return stored;
  }

  fetchPendingJoinRequests(
    groupId: string,
    now: number,
    consumed?: ConsumedJoinRequestRef[],
  ): JoinRequestRecord[] {
    const existing = this.joinRequestsByGroup.get(groupId) ?? [];
    const records = consumed?.length
      ? existing.filter((record) => !consumed.some((entry) =>
          entry.requesterStablePubkey === record.requesterStablePubkey &&
          entry.createdAt === record.createdAt))
      : existing;
    let changed = records.length !== existing.length;
    if (changed) {
      if (records.length === 0) this.joinRequestsByGroup.delete(groupId);
      else this.joinRequestsByGroup.set(groupId, records);
    }
    for (const record of records) {
      if (record.readAt === null) {
        record.readAt = now;
        changed = true;
      }
    }
    if (changed) {
      this.persist();
    }
    return records;
  }

  consumePendingJoinRequests(
    groupId: string,
    consumed: ConsumedJoinRequestRef[],
  ): void {
    if (consumed.length === 0) {
      return;
    }
    const existing = this.joinRequestsByGroup.get(groupId) ?? [];
    const records = existing.filter((record) => !consumed.some((entry) =>
      entry.requesterStablePubkey === record.requesterStablePubkey &&
      entry.createdAt === record.createdAt));
    if (records.length === existing.length) {
      return;
    }
    if (records.length === 0) this.joinRequestsByGroup.delete(groupId);
    else this.joinRequestsByGroup.set(groupId, records);
    this.persist();
  }

  *iteratePendingJoinRequests(
    groupId: string,
    afterSequence: number = 0,
    beforeSequence: number = Number.POSITIVE_INFINITY,
  ): Iterable<JoinRequestRecord> {
    for (const record of this.joinRequestsByGroup.get(groupId) ?? []) {
      const sequence = record.sequence!;
      if (sequence > afterSequence && sequence < beforeSequence) {
        yield record;
      }
    }
  }

  getLastJoinRequestSequence(_groupId: string): number {
    return this.nextSequence - 1;
  }

  fetchManyPendingJoinRequests(
    input: FetchManyPendingJoinRequestsInput,
    now: number,
  ): JoinRequestRecord[] {
    return input.groups.flatMap((group) =>
      this.fetchPendingJoinRequests(
        group.groupId,
        now,
        input.consumed?.filter((entry) => entry.groupId === group.groupId),
      ),
    );
  }

  deleteExpiredJoinRequests(
    readThreshold: number,
    unreadThreshold: number,
  ): number {
    let deleted = 0;

    for (const [groupId, records] of this.joinRequestsByGroup) {
      const kept = records.filter(
        (record) =>
          (record.readAt === null && record.createdAt >= unreadThreshold) ||
          (record.readAt !== null && record.readAt >= readThreshold),
      );
      deleted += records.length - kept.length;

      if (kept.length === 0) {
        this.joinRequestsByGroup.delete(groupId);
      } else {
        this.joinRequestsByGroup.set(groupId, kept);
      }
    }

    if (deleted > 0) {
      this.persist();
    }
    return deleted;
  }

  isGroupDeleted(groupId: string): boolean {
    return this.deletedGroups.has(groupId);
  }

  deleteGroup(groupId: string): void {
    // A tombstoned group holds nothing: appends and join requests are refused,
    // and restoring a snapshot skips its rows.
    if (this.deletedGroups.has(groupId)) {
      return;
    }

    this.groups.delete(groupId);
    this.joinRequestsByGroup.delete(groupId);
    this.deletedGroups.add(groupId);
    this.persist();
  }

  appendGroupMessage(params: AppendGroupMessageParams): GroupMessageRecord {
    this.assertGroupAvailable(params.groupId);
    const group =
      this.groups.get(params.groupId) ??
      createGroupLog(params.groupId, params.latestHandshakeEpoch, this.firstCursor);

    const record: GroupMessageRecord = {
      cursor: group.nextCursor,
      groupId: params.groupId,
      epoch: params.epoch,
      ephemeralSenderPubkey: params.ephemeralSenderPubkey,
      opaqueMessage: params.opaqueMessage,
      createdAt: params.createdAt,
    };
    group.nextCursor += 1;

    group.messages.push(record);
    group.routing.latestHandshakeEpoch = params.latestHandshakeEpoch;
    group.routing.lastMessageCursor = record.cursor;

    this.groups.set(params.groupId, group);

    this.persist();
    return record;
  }

  fetchGroupMessages(input: FetchGroupMessagesInput): GroupMessageRecord[] {
    this.assertGroupAvailable(input.groupId);
    const messages = this.groups.get(input.groupId)?.messages ?? [];
    const sinceEpoch = input.sinceEpoch;
    const afterCursor = input.afterCursor;

    let filtered = messages;
    if (sinceEpoch !== undefined && sinceEpoch > 0n) {
      filtered = messages.filter((record) => record.epoch >= sinceEpoch);
    }

    if (afterCursor === undefined) {
      return filtered;
    }

    return filtered.filter((record) => record.cursor > afterCursor);
  }

  *iterateGroupMessages(
    input: IterateGroupMessagesInput,
  ): Iterable<GroupMessageRecord> {
    this.assertGroupAvailable(input.groupId);
    const afterCursor = input.afterCursor ?? 0;
    const beforeCursor = input.beforeCursor ?? Number.POSITIVE_INFINITY;
    const sinceEpoch = input.sinceEpoch;

    for (const record of this.groups.get(input.groupId)?.messages ?? []) {
      if (
        record.cursor > afterCursor
        && record.cursor < beforeCursor
        && (sinceEpoch === undefined || sinceEpoch === 0n || record.epoch >= sinceEpoch)
      ) {
        yield record;
      }
    }
  }

  fetchManyGroupMessages(
    input: FetchManyGroupMessagesInput,
  ): GroupMessageRecord[] {
    return input.groups.flatMap((group) => this.fetchGroupMessages(group));
  }

  getGroupRouting(groupId: string): GroupRoutingRecord | null {
    return this.groups.get(groupId)?.routing ?? null;
  }

  close(): void {}

  private consumeKeyPackageByIdentity(
    stablePubkey: string,
  ): PublishedKeyPackageRecord | null {
    const records = this.keyPackagesByIdentity.get(stablePubkey);
    if (!records) {
      return null;
    }

    // Match Cordn's canonical selection order. A room-scoped ordinary package
    // is consumed before falling back to the newest reusable last-resort
    // package. Reversing this order encrypts the Welcome for a different local
    // private package whenever both kinds have been published by one client.
    const regular = records.find((record) => !record.isLastResort);
    if (regular) return this.removeKeyPackage(regular.keyPackageRef);

    // Identities are removed with their last package, so this list is non-empty.
    return records.at(-1)!;
  }

  private consumeKeyPackageByReference(
    keyPackageRef: string,
  ): PublishedKeyPackageRecord | null {
    const record = this.getKeyPackage(keyPackageRef);
    if (!record) {
      return null;
    }

    return record.isLastResort ? record : this.removeKeyPackage(keyPackageRef);
  }

  private findKeyPackage(keyPackageRef: string):
    | {
        stablePubkey: string;
        index: number;
        records: PublishedKeyPackageRecord[];
        record: PublishedKeyPackageRecord;
      }
    | undefined {
    for (const [
      stablePubkey,
      records,
    ] of this.keyPackagesByIdentity.entries()) {
      const index = records.findIndex(
        (candidate) => candidate.keyPackageRef === keyPackageRef,
      );
      if (index >= 0) {
        return {
          stablePubkey,
          index,
          records,
          record: records[index]!,
        };
      }
    }

    return undefined;
  }

  private restoreSnapshot(snapshot: CoordinatorStorageSnapshot): void {
    if (snapshot.version !== 1) {
      throw new Error("Unsupported coordinator storage snapshot");
    }

    const assignedSequences = new Set<number>();
    let highestSequence = 0;
    const noteSequence = (sequence: number | undefined): void => {
      if (sequence === undefined) {
        return;
      }
      if (!Number.isSafeInteger(sequence) || sequence < 1) {
        throw new Error("Invalid coordinator storage sequence");
      }
      if (assignedSequences.has(sequence)) {
        throw new Error("Duplicate coordinator storage sequence");
      }
      assignedSequences.add(sequence);
      highestSequence = Math.max(highestSequence, sequence);
    };

    for (const record of snapshot.keyPackages) noteSequence(record.sequence);
    for (const record of snapshot.welcomes) noteSequence(record.sequence);
    for (const record of snapshot.joinRequests) noteSequence(record.sequence);

    const persistedNextSequence = snapshot.nextSequence;
    if (
      persistedNextSequence !== undefined &&
      (!Number.isSafeInteger(persistedNextSequence) || persistedNextSequence < 1)
    ) {
      throw new Error("Invalid coordinator storage next sequence");
    }
    this.nextSequence = Math.max(
      highestSequence + 1,
      persistedNextSequence ?? 1,
    );
    const restoreSequence = (sequence: number | undefined): number => {
      if (sequence !== undefined) {
        return sequence;
      }
      return this.takeNextSequence();
    };

    for (const groupId of snapshot.deletedGroups ?? []) {
      this.deletedGroups.add(groupId);
    }

    for (const record of snapshot.keyPackages) {
      const keyPackageRecords =
        this.keyPackagesByIdentity.get(record.stablePubkey) ?? [];
      const restored = this.withSequence<PublishedKeyPackageRecord>({
        stablePubkey: record.stablePubkey,
        keyPackageRef: record.keyPackageRef,
        keyPackage: decodeKeyPackage(decodeBase64(record.keyPackage64)),
        isLastResort: record.isLastResort,
        publishedAt: record.publishedAt,
        publicationEvent: record.publicationEvent,
      }, restoreSequence(record.sequence));
      keyPackageRecords.push(restored);
      this.keyPackagesByIdentity.set(record.stablePubkey, keyPackageRecords);
      this.keyPackagesBySequence.set(restored.sequence!, restored);
    }

    for (const record of snapshot.welcomes) {
      const records =
        this.welcomesByIdentity.get(record.targetStablePubkey) ?? [];
      records.push(this.withSequence<WelcomeQueueRecord>({
        targetStablePubkey: record.targetStablePubkey,
        keyPackageReference: record.keyPackageReference,
        welcome: decodeWelcome(decodeBase64(record.welcome64)),
        createdAt: record.createdAt,
        readAt: record.readAt,
        joinAfterCursor: record.joinAfterCursor ?? record.afterCursor,
      }, restoreSequence(record.sequence)));
      this.welcomesByIdentity.set(record.targetStablePubkey, records);
    }

    for (const record of snapshot.joinRequests) {
      if (this.isGroupDeleted(record.groupId)) {
        continue;
      }
      const records = this.joinRequestsByGroup.get(record.groupId) ?? [];
      records.push(this.withSequence<JoinRequestRecord>(
        { ...record },
        restoreSequence(record.sequence),
      ));
      this.joinRequestsByGroup.set(record.groupId, records);
    }

    for (const group of snapshot.groups) {
      if (this.isGroupDeleted(group.groupId)) {
        continue;
      }
      this.groups.set(group.groupId, {
        nextCursor: group.nextCursor,
        routing: {
          groupId: group.routing.groupId,
          latestHandshakeEpoch: BigInt(group.routing.latestHandshakeEpoch),
          lastMessageCursor: group.routing.lastMessageCursor,
        },
        messages: group.messages.map((record) => ({
          cursor: record.cursor,
          groupId: record.groupId,
          epoch: BigInt(record.epoch),
          ephemeralSenderPubkey: record.ephemeralSenderPubkey,
          // decodeBase64 refuses empty input, but toSnapshot writes "" for an
          // empty message, and one such record must not void the whole snapshot.
          opaqueMessage:
            record.opaqueMessage64 === ""
              ? new Uint8Array()
              : decodeBase64(record.opaqueMessage64),
          createdAt: record.createdAt,
        })),
      });
    }
  }

  private persist(): void {
    this.onChange?.(this.toSnapshot());
  }

  private takeNextSequence(): number {
    const sequence = this.nextSequence;
    this.nextSequence += 1;
    return sequence;
  }

  /**
   * Sequence is durable pagination metadata, not part of legacy record output.
   * Keeping it non-enumerable preserves historic object shapes while explicit
   * snapshot fields retain it across restarts.
   */
  private withSequence<T extends { sequence?: number }>(
    record: T,
    sequence: number,
  ): T {
    Object.defineProperty(record, "sequence", {
      value: sequence,
      enumerable: false,
      writable: false,
    });
    return record;
  }

  private assertGroupAvailable(groupId: string): void {
    if (this.isGroupDeleted(groupId)) {
      throw new Error(ROOM_DELETED_BY_HOST_ERROR);
    }
  }
}
