import { z } from "zod";

export const nostrEventSchema: z.ZodObject<{
  id: z.ZodString;
  pubkey: z.ZodString;
  created_at: z.ZodNumber;
  kind: z.ZodNumber;
  tags: z.ZodArray<z.ZodArray<z.ZodString>>;
  content: z.ZodString;
  sig: z.ZodString;
}, z.core.$strip> = z.object({
  id: z.string().min(1),
  pubkey: z.string().min(1),
  created_at: z.number(),
  kind: z.number(),
  tags: z.array(z.array(z.string())),
  content: z.string(),
  sig: z.string().min(1),
});

export const COORDINATOR_METHODS = {
  publishKeyPackage: "kp_publish",
  listAvailableKeyPackages: "kp_list",
  consumeKeyPackage: "kp_take",
  removeKeyPackages: "kp_remove",
  fetchPendingWelcomes: "welcome_take",
  storeWelcome: "welcome_store",
  storeJoinRequest: "join_request_store",
  fetchPendingJoinRequests: "join_request_take",
  fetchManyPendingJoinRequests: "join_request_take_many",
  postGroupMessage: "msg_post",
  fetchGroupMessages: "msg_fetch",
  fetchManyGroupMessages: "msg_fetch_many",
  subscribeGroupMessages: "msg_sub",
  subscribeManyGroupMessages: "msg_sub_many",
} as const;

export const emptyInputSchema: z.ZodObject<Record<never, never>, z.core.$strip> = z.object({});

/** Limits shared with the current Cordn coordinator wire contract. */
export const MAX_COORDINATOR_PAGE_LIMIT = 500;
export const MAX_COORDINATOR_GROUPS_PER_REQUEST = 500;
export const MAX_COORDINATOR_ACKS_PER_REQUEST = 500;
export const MAX_COORDINATOR_REMOVAL_REFS_PER_REQUEST = 500;
export const MAX_COORDINATOR_MLS_PAYLOAD_BYTES = 1024 * 1024;
export const MAX_COORDINATOR_KEY_PACKAGE_BYTES = 64 * 1024;
export const MAX_COORDINATOR_IDENTIFIER_CHARS = 256;
export const MAX_COORDINATOR_SEARCH_PUBKEYS_PER_REQUEST = 500;

const pageLimitSchema: z.ZodNumber = z.number().int().positive().max(MAX_COORDINATOR_PAGE_LIMIT);
const identifierSchema: z.ZodString = z.string().min(1).max(MAX_COORDINATOR_IDENTIFIER_CHARS);
const searchPubkeysSchema: z.ZodArray<z.ZodString> = z
  .array(identifierSchema)
  .min(1)
  .max(MAX_COORDINATOR_SEARCH_PUBKEYS_PER_REQUEST);
const cursorSchema: z.ZodString = z.string().min(1).max(64);
const maxBase64Chars = (bytes: number): number => Math.ceil(bytes / 3) * 4;
const boundedBase64Schema = (bytes: number): z.ZodString => z.string().min(1).max(maxBase64Chars(bytes));
const hasUniqueGroups = (groups: readonly { gid: string }[]): boolean =>
  new Set(groups.map((group) => group.gid)).size === groups.length;

export const publishKeyPackageInputSchema: z.ZodObject<{
  kp_ref: z.ZodString;
  kp_64: z.ZodString;
}, z.core.$strip> = z.object({
  kp_ref: identifierSchema,
  kp_64: boundedBase64Schema(MAX_COORDINATOR_KEY_PACKAGE_BYTES),
});

export const publishKeyPackageOutputSchema: z.ZodObject<{
  kp_ref: z.ZodString;
  last_resort: z.ZodBoolean;
  at: z.ZodNumber;
}, z.core.$strip> = z.object({
  kp_ref: z.string(),
  last_resort: z.boolean(),
  at: z.number(),
});

export const consumeKeyPackageInputSchema: z.ZodObject<{
  id: z.ZodString;
}, z.core.$strip> = z.object({
  id: identifierSchema,
});

export const consumedKeyPackageSchema: z.ZodObject<{
  pk: z.ZodString;
  kp_ref: z.ZodString;
  last_resort: z.ZodBoolean;
  at: z.ZodNumber;
  event: z.ZodObject<{
      id: z.ZodString;
      pubkey: z.ZodString;
      created_at: z.ZodNumber;
      kind: z.ZodNumber;
      tags: z.ZodArray<z.ZodArray<z.ZodString>>;
      content: z.ZodString;
      sig: z.ZodString;
  }, z.core.$strip>;
}, z.core.$strip> = z.object({
  pk: z.string(),
  kp_ref: z.string(),
  last_resort: z.boolean(),
  at: z.number(),
  event: nostrEventSchema,
});

export const consumeKeyPackageOutputSchema: z.ZodObject<{
  keyPackage: z.ZodNullable<z.ZodObject<{
      pk: z.ZodString;
      kp_ref: z.ZodString;
      last_resort: z.ZodBoolean;
      at: z.ZodNumber;
      event: z.ZodObject<{
          id: z.ZodString;
          pubkey: z.ZodString;
          created_at: z.ZodNumber;
          kind: z.ZodNumber;
          tags: z.ZodArray<z.ZodArray<z.ZodString>>;
          content: z.ZodString;
          sig: z.ZodString;
      }, z.core.$strip>;
  }, z.core.$strip>>;
}, z.core.$strip> = z.object({
  keyPackage: consumedKeyPackageSchema.nullable(),
});

export const availableKeyPackageSchema: z.ZodObject<{
  pk: z.ZodString;
  kp_ref: z.ZodString;
  last_resort: z.ZodBoolean;
  at: z.ZodNumber;
}, z.core.$strip> = z.object({
  pk: z.string(),
  kp_ref: z.string(),
  last_resort: z.boolean(),
  at: z.number(),
});

export const removeKeyPackagesInputSchema: z.ZodObject<{
  kp_refs: z.ZodArray<z.ZodString>;
}, z.core.$strip> = z.object({
  kp_refs: z
    .array(identifierSchema)
    .min(1)
    .max(MAX_COORDINATOR_REMOVAL_REFS_PER_REQUEST),
});

export const removeKeyPackagesOutputSchema: z.ZodObject<{
  kp_refs: z.ZodArray<z.ZodString>;
}, z.core.$strip> = z.object({
  kp_refs: z.array(z.string()),
});

export const listAvailableKeyPackagesInputSchema: z.ZodObject<{
  search: z.ZodOptional<z.ZodArray<z.ZodString>>;
  cursor: z.ZodOptional<z.ZodString>;
  limit: z.ZodOptional<z.ZodNumber>;
}, z.core.$strip> = z
  .object({
    search: searchPubkeysSchema.optional(),
    cursor: cursorSchema.optional(),
    limit: pageLimitSchema.optional(),
  })
  .refine((input) => input.limit !== undefined || input.cursor === undefined, {
    message: "cursor requires limit",
  });

export const listAvailableKeyPackagesOutputSchema: z.ZodObject<{
  keyPackages: z.ZodArray<typeof availableKeyPackageSchema>;
  next: z.ZodOptional<z.ZodObject<{
    search: z.ZodOptional<z.ZodArray<z.ZodString>>;
    cursor: z.ZodString;
    limit: z.ZodNumber;
  }, z.core.$strip>>;
}, z.core.$strip> = z.object({
  keyPackages: z.array(availableKeyPackageSchema),
  next: z
    .object({
      search: searchPubkeysSchema.optional(),
      cursor: cursorSchema,
      limit: pageLimitSchema,
    })
    .optional(),
});

export const pendingWelcomeSchema: z.ZodObject<{
  kp_ref: z.ZodString;
  welcome_64: z.ZodString;
  at: z.ZodNumber;
  after: z.ZodOptional<z.ZodNumber>;
}, z.core.$strip> = z.object({
  kp_ref: z.string(),
  welcome_64: z.string(),
  at: z.number(),
  after: z.number().int().positive().optional(),
});

export const consumedWelcomeRefSchema: z.ZodObject<{
  kp_ref: z.ZodString;
  at: z.ZodNumber;
}, z.core.$strip> = z.object({
  kp_ref: identifierSchema,
  at: z.number().int(),
});

export const consumedJoinRequestRefSchema: z.ZodObject<{
  pk: z.ZodString;
  at: z.ZodNumber;
}, z.core.$strip> = z.object({
  pk: identifierSchema,
  at: z.number().int(),
});

export const consumedJoinRequestWithGroupRefSchema: z.ZodObject<{
  pk: z.ZodString;
  at: z.ZodNumber;
  gid: z.ZodString;
}, z.core.$strip> =
  consumedJoinRequestRefSchema.extend({
    gid: identifierSchema,
  });

export const fetchPendingWelcomesInputSchema: z.ZodObject<{
  consumed: z.ZodOptional<z.ZodArray<typeof consumedWelcomeRefSchema>>;
  cursor: z.ZodOptional<z.ZodString>;
  limit: z.ZodOptional<z.ZodNumber>;
}, z.core.$strip> = z
  .object({
    consumed: z
      .array(consumedWelcomeRefSchema)
      .max(MAX_COORDINATOR_ACKS_PER_REQUEST)
      .optional(),
    cursor: cursorSchema.optional(),
    limit: pageLimitSchema.optional(),
  })
  .refine((input) => input.limit !== undefined || input.cursor === undefined, {
    message: "cursor requires limit",
  })
  .refine((input) => input.cursor === undefined || input.consumed === undefined, {
    message: "consumed requires the first page",
  });

export const fetchPendingWelcomesOutputSchema: z.ZodObject<{
  welcomes: z.ZodArray<typeof pendingWelcomeSchema>;
  next: z.ZodOptional<z.ZodObject<{
    cursor: z.ZodString;
    limit: z.ZodNumber;
  }, z.core.$strip>>;
}, z.core.$strip> = z.object({
  welcomes: z.array(pendingWelcomeSchema),
  next: z.object({ cursor: cursorSchema, limit: pageLimitSchema }).optional(),
});

export const storeWelcomeInputSchema: z.ZodObject<{
  target_pk: z.ZodString;
  kp_ref: z.ZodString;
  welcome_64: z.ZodString;
  after: z.ZodOptional<z.ZodNumber>;
}, z.core.$strip> = z.object({
  target_pk: identifierSchema,
  kp_ref: identifierSchema,
  welcome_64: boundedBase64Schema(MAX_COORDINATOR_MLS_PAYLOAD_BYTES),
  // Cursor of the Commit that made this Welcome. An invitee's MLS state
  // already contains that Commit, so replay must start after it.
  after: z.number().int().positive().optional(),
});

export const storeWelcomeOutputSchema: z.ZodObject<{
  at: z.ZodNumber;
}, z.core.$strip> = z.object({
  at: z.number(),
});

export const storeJoinRequestInputSchema: z.ZodObject<{
  gid: z.ZodString;
  kp_ref: z.ZodString;
  invite_token: z.ZodOptional<z.ZodString>;
}, z.core.$strip> = z.object({
  gid: identifierSchema,
  kp_ref: identifierSchema,
  invite_token: z.string().min(1).optional(),
});

export const storeJoinRequestOutputSchema: z.ZodObject<{
  at: z.ZodNumber;
}, z.core.$strip> = z.object({
  at: z.number(),
});

export const joinRequestSchema: z.ZodObject<{
  pk: z.ZodString;
  kp_ref: z.ZodString;
  at: z.ZodNumber;
  invite_token: z.ZodOptional<z.ZodString>;
}, z.core.$strip> = z.object({
  pk: z.string(),
  kp_ref: z.string(),
  at: z.number(),
  invite_token: z.string().optional(),
});

export const fetchPendingJoinRequestsInputSchema: z.ZodObject<{
  gid: z.ZodString;
}, z.core.$strip> = z.object({
  gid: z.string().min(1),
});

export const fetchPendingJoinRequestsOutputSchema: z.ZodObject<{
  requests: z.ZodArray<z.ZodObject<{
      pk: z.ZodString;
      kp_ref: z.ZodString;
      at: z.ZodNumber;
      invite_token: z.ZodOptional<z.ZodString>;
  }, z.core.$strip>>;
}, z.core.$strip> = z.object({
  requests: z.array(joinRequestSchema),
});

export const fetchManyPendingJoinRequestsGroupInputSchema: z.ZodObject<{
  gid: z.ZodString;
  cursor: z.ZodOptional<z.ZodString>;
}, z.core.$strip> = z.object({
  gid: identifierSchema,
  cursor: cursorSchema.optional(),
});

const fetchManyPendingJoinRequestsGroupsSchema: z.ZodArray<
  typeof fetchManyPendingJoinRequestsGroupInputSchema
> = z
  .array(fetchManyPendingJoinRequestsGroupInputSchema)
  .min(1)
  .max(MAX_COORDINATOR_GROUPS_PER_REQUEST)
  .refine(hasUniqueGroups, { message: "Duplicate group id" });

export const fetchManyPendingJoinRequestsInputSchema: z.ZodObject<{
  groups: typeof fetchManyPendingJoinRequestsGroupsSchema;
  consumed: z.ZodOptional<z.ZodArray<typeof consumedJoinRequestWithGroupRefSchema>>;
  limit: z.ZodOptional<z.ZodNumber>;
}, z.core.$strip> = z
  .object({
    groups: fetchManyPendingJoinRequestsGroupsSchema,
    consumed: z
      .array(consumedJoinRequestWithGroupRefSchema)
      .max(MAX_COORDINATOR_ACKS_PER_REQUEST)
      .optional(),
    limit: pageLimitSchema.optional(),
  })
  .refine(
    (input) =>
      input.limit !== undefined ||
      input.groups.every((group) => group.cursor === undefined),
    { message: "cursor requires limit" },
  )
  .refine(
    (input) =>
      input.consumed === undefined ||
      input.groups.every((group) => group.cursor === undefined),
    { message: "consumed requires the first page" },
  );

export const joinRequestWithGroupSchema: z.ZodObject<{
  pk: z.ZodString;
  kp_ref: z.ZodString;
  at: z.ZodNumber;
  invite_token: z.ZodOptional<z.ZodString>;
  gid: z.ZodString;
}, z.core.$strip> = joinRequestSchema.extend({
  gid: z.string(),
});

export const fetchManyPendingJoinRequestsOutputSchema: z.ZodObject<{
  requests: z.ZodArray<typeof joinRequestWithGroupSchema>;
  next: z.ZodOptional<z.ZodObject<{
    groups: typeof fetchManyPendingJoinRequestsGroupsSchema;
    limit: z.ZodNumber;
  }, z.core.$strip>>;
}, z.core.$strip> = z.object({
  requests: z.array(joinRequestWithGroupSchema),
  next: z
    .object({
      groups: fetchManyPendingJoinRequestsGroupsSchema,
      limit: pageLimitSchema,
    })
    .optional(),
});

export const postGroupMessageInputSchema: z.ZodObject<{
  msg_64: z.ZodString;
  gid: z.ZodString;
}, z.core.$strip> = z.object({
  msg_64: boundedBase64Schema(MAX_COORDINATOR_MLS_PAYLOAD_BYTES),
  gid: identifierSchema,
});

export const postGroupMessageOutputSchema: z.ZodObject<{
  cursor: z.ZodNumber;
  gid: z.ZodString;
  at: z.ZodNumber;
}, z.core.$strip> = z.object({
  cursor: z.number(),
  gid: z.string(),
  at: z.number(),
});

export const fetchGroupMessagesInputSchema: z.ZodObject<{
  gid: z.ZodString;
  after: z.ZodOptional<z.ZodNumber>;
  since_epoch: z.ZodOptional<z.ZodString>;
}, z.core.$strip> = z.object({
  gid: identifierSchema,
  after: z.number().int().positive().optional(),
  since_epoch: z
    .string()
    .regex(/^\d+$/, "since_epoch must be a non-negative integer string")
    .optional(),
});

export const groupMessageSchema: z.ZodObject<{
  cursor: z.ZodNumber;
  gid: z.ZodString;
  msg_64: z.ZodString;
  at: z.ZodNumber;
}, z.core.$strip> = z.object({
  cursor: z.number(),
  gid: z.string(),
  msg_64: z.string(),
  at: z.number(),
});

export const fetchGroupMessagesOutputSchema: z.ZodObject<{
  messages: z.ZodArray<z.ZodObject<{
      cursor: z.ZodNumber;
      gid: z.ZodString;
      msg_64: z.ZodString;
      at: z.ZodNumber;
  }, z.core.$strip>>;
}, z.core.$strip> = z.object({
  messages: z.array(groupMessageSchema),
});

const fetchGroupMessagesPageInputSchema: z.ZodObject<{
  gid: z.ZodString;
  after: z.ZodOptional<z.ZodNumber>;
  since_epoch: z.ZodOptional<z.ZodString>;
  before: z.ZodOptional<z.ZodNumber>;
}, z.core.$strip> = fetchGroupMessagesInputSchema.extend({
  /** Exclusive upper cursor captured by the first page of a bounded read. */
  before: z.number().int().positive().optional(),
});

export const fetchManyGroupMessagesInputSchema: z.ZodObject<{
  groups: z.ZodArray<typeof fetchGroupMessagesPageInputSchema>;
  limit: z.ZodOptional<z.ZodNumber>;
}, z.core.$strip> = z
  .object({
    groups: z
      .array(fetchGroupMessagesPageInputSchema)
      .min(1)
      .max(MAX_COORDINATOR_GROUPS_PER_REQUEST)
      .refine(hasUniqueGroups, { message: "Duplicate group id" }),
    limit: pageLimitSchema.optional(),
  })
  .refine(
    (input) =>
      input.limit !== undefined ||
      input.groups.every((group) => group.before === undefined),
    { message: "before requires limit" },
  );

export const fetchManyGroupMessagesOutputSchema: z.ZodObject<{
  messages: z.ZodArray<typeof groupMessageSchema>;
  next: z.ZodOptional<typeof fetchManyGroupMessagesInputSchema>;
}, z.core.$strip> = fetchGroupMessagesOutputSchema.extend({
  next: fetchManyGroupMessagesInputSchema.optional(),
});

export const subscribeGroupMessagesInputSchema = fetchGroupMessagesInputSchema;

export const subscribeGroupMessagesOutputSchema: z.ZodObject<{
  subscribed: z.ZodLiteral<true>;
}, z.core.$strip> = z.object({
  subscribed: z.literal(true),
});

export const subscribeManyGroupMessagesInputSchema: z.ZodObject<{
  groups: z.ZodArray<typeof fetchGroupMessagesInputSchema>;
}, z.core.$strip> = z.object({
  groups: z
    .array(fetchGroupMessagesInputSchema)
    .min(1)
    .max(MAX_COORDINATOR_GROUPS_PER_REQUEST)
    .refine(hasUniqueGroups, { message: "Duplicate group id" }),
});

export const subscribeManyGroupMessagesOutputSchema: z.ZodObject<{
  subscribed: z.ZodLiteral<true>;
  groups: z.ZodArray<z.ZodString>;
}, z.core.$strip> = z.object({
  subscribed: z.literal(true),
  groups: z.array(z.string()),
});

export type PublishKeyPackageInput = z.infer<
  typeof publishKeyPackageInputSchema
>;
export type PublishKeyPackageOutput = z.infer<
  typeof publishKeyPackageOutputSchema
>;
export type ConsumeKeyPackageInput = z.infer<
  typeof consumeKeyPackageInputSchema
>;
export type ConsumeKeyPackageOutput = z.infer<
  typeof consumeKeyPackageOutputSchema
>;
export type ListAvailableKeyPackagesInput = z.infer<
  typeof listAvailableKeyPackagesInputSchema
>;
export type ListAvailableKeyPackagesOutput = z.infer<
  typeof listAvailableKeyPackagesOutputSchema
>;
export type RemoveKeyPackagesInput = z.infer<
  typeof removeKeyPackagesInputSchema
>;
export type RemoveKeyPackagesOutput = z.infer<
  typeof removeKeyPackagesOutputSchema
>;
export type FetchPendingWelcomesInput = z.infer<
  typeof fetchPendingWelcomesInputSchema
>;
export type FetchPendingWelcomesOutput = z.infer<
  typeof fetchPendingWelcomesOutputSchema
>;
export type StoreWelcomeInput = z.infer<typeof storeWelcomeInputSchema>;
export type StoreWelcomeOutput = z.infer<typeof storeWelcomeOutputSchema>;
export type StoreJoinRequestInput = z.infer<typeof storeJoinRequestInputSchema>;
export type StoreJoinRequestOutput = z.infer<
  typeof storeJoinRequestOutputSchema
>;
export type JoinRequest = z.infer<typeof joinRequestSchema>;
export type JoinRequestWithGroup = z.infer<typeof joinRequestWithGroupSchema>;
export type FetchPendingJoinRequestsInput = z.infer<
  typeof fetchPendingJoinRequestsInputSchema
>;
export type FetchPendingJoinRequestsOutput = z.infer<
  typeof fetchPendingJoinRequestsOutputSchema
>;
export type FetchManyPendingJoinRequestsInput = z.infer<
  typeof fetchManyPendingJoinRequestsInputSchema
>;
export type FetchManyPendingJoinRequestsOutput = z.infer<
  typeof fetchManyPendingJoinRequestsOutputSchema
>;
export type PostGroupMessageInput = z.infer<typeof postGroupMessageInputSchema>;
export type PostGroupMessageOutput = z.infer<
  typeof postGroupMessageOutputSchema
>;
export type FetchGroupMessagesInput = z.infer<
  typeof fetchGroupMessagesInputSchema
>;
export type FetchGroupMessagesOutput = z.infer<
  typeof fetchGroupMessagesOutputSchema
>;
export type FetchManyGroupMessagesInput = z.infer<
  typeof fetchManyGroupMessagesInputSchema
>;
export type FetchManyGroupMessagesOutput = z.infer<
  typeof fetchManyGroupMessagesOutputSchema
>;
export type SubscribeGroupMessagesInput = z.infer<
  typeof subscribeGroupMessagesInputSchema
>;
export type SubscribeGroupMessagesOutput = z.infer<
  typeof subscribeGroupMessagesOutputSchema
>;
export type SubscribeManyGroupMessagesInput = z.infer<
  typeof subscribeManyGroupMessagesInputSchema
>;
export type SubscribeManyGroupMessagesOutput = z.infer<
  typeof subscribeManyGroupMessagesOutputSchema
>;
export type AvailableKeyPackage = z.infer<typeof availableKeyPackageSchema>;
export type PendingWelcome = z.infer<typeof pendingWelcomeSchema>;
export type GroupMessage = z.infer<typeof groupMessageSchema>;
