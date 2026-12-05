import { resolve } from "node:path";
import { pathToFileURL } from "node:url";

const [upstreamPath, browserPath, revision] = process.argv.slice(2);
const load = (path) => import(pathToFileURL(resolve(path)).href);
const [upstream, browser] = await Promise.all([load(upstreamPath), load(browserPath)]);
const differences = [];
for (const [key, method] of Object.entries(upstream.COORDINATOR_METHODS)) {
  if (browser.COORDINATOR_METHODS[key] !== method) differences.push(`Missing or changed method ${key}: ${method}`);
}

function compareFields(expected, actual, path) {
  if (!actual || expected.type !== actual.type) {
    differences.push(`${path}: expected ${expected.type}, found ${actual?.type ?? "missing"}`);
    return;
  }
  for (const bound of ["minimum", "maximum", "exclusiveMinimum", "exclusiveMaximum", "minLength", "maxLength", "minItems", "maxItems"]) {
    if (expected[bound] !== actual[bound]) differences.push(`${path}: ${bound} differs`);
  }
  const required = new Set(expected.required);
  const localRequired = new Set(actual.required);
  for (const key of new Set([...required, ...localRequired])) {
    if (required.has(key) !== localRequired.has(key)) differences.push(`${path}.${key}: required status differs`);
  }
  for (const [key, field] of Object.entries(expected.properties ?? {})) {
    compareFields(field, actual.properties?.[key], `${path}.${key}`);
  }
  if (expected.items) compareFields(expected.items, actual.items, `${path}[]`);
}

const schemas = [
  "listAvailableKeyPackagesInputSchema", "listAvailableKeyPackagesOutputSchema",
  "fetchPendingWelcomesInputSchema", "fetchPendingWelcomesOutputSchema",
  "storeJoinRequestInputSchema",
  "fetchManyPendingJoinRequestsInputSchema", "fetchManyPendingJoinRequestsOutputSchema",
  "postGroupMessageInputSchema", "fetchGroupMessagesInputSchema",
  "fetchManyGroupMessagesInputSchema", "fetchManyGroupMessagesOutputSchema",
  "subscribeManyGroupMessagesInputSchema",
];
for (const name of schemas) {
  const expected = upstream[name].toJSONSchema({ io: "input" });
  const actual = browser[name]?.toJSONSchema({ io: "input" });
  compareFields(expected, actual, name);
}
if (differences.length) throw new Error(`Cordn contract drift at ${revision}\n${differences.join("\n")}`);
console.log(`Matched ${Object.keys(upstream.COORDINATOR_METHODS).length} methods and ${schemas.length} wire schemas at ${revision}`);
