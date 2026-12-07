/**
 * One-off migration: backfill `changeKind` for messages edited before the field existed.
 *
 * Reproduces the labels users currently see on the frontend:
 *   isUpdated && type === 'text'  -> 'edited'   ("updated at")
 *   isUpdated && type !== 'text'  -> 'replaced' ("replaced at")
 *
 * Idempotent: only documents without a `changeKind` are touched, so it is safe to re-run.
 *
 * Usage:
 *   npm run migrate:message-change-kind            # apply
 *   npm run migrate:message-change-kind -- --dry   # only count matching documents
 */
import { existsSync } from 'fs';
import { resolve } from 'path';
import mongoose from 'mongoose';

const envPath = resolve(__dirname, '../../.env');
if (existsSync(envPath)) {
  process.loadEnvFile(envPath);
}

const {MONGODB_USER, MONGODB_PASSWORD, MONGODB_CLUSTER_STRING, MONGODB_CLUSTER_APP_NAME} = process.env;
if (!MONGODB_USER || !MONGODB_PASSWORD || !MONGODB_CLUSTER_STRING) {
  throw new Error('MONGODB_USER, MONGODB_PASSWORD and MONGODB_CLUSTER_STRING must be set');
}

// Same connection string as MessageModule.
const uri = `mongodb+srv://${MONGODB_USER}:${MONGODB_PASSWORD}@${MONGODB_CLUSTER_STRING}/?appName=${MONGODB_CLUSTER_APP_NAME}`;
const isDryRun = process.argv.includes('--dry');

// `changeKind: null` matches both a missing field and an explicit null.
const editedFilter = {isUpdated: true, type: 'text', changeKind: null};
const replacedFilter = {isUpdated: true, type: {$ne: 'text'}, changeKind: null};

async function run() {
  await mongoose.connect(uri);
  // Default Mongoose collection name for the `Message` model.
  const messages = mongoose.connection.collection('messages');

  if (isDryRun) {
    const [edited, replaced] = await Promise.all([
      messages.countDocuments(editedFilter),
      messages.countDocuments(replacedFilter)
    ]);
    console.log(`[dry run] would set changeKind='edited' on ${edited}, 'replaced' on ${replaced} messages`);
    return;
  }

  const edited = await messages.updateMany(editedFilter, {$set: {changeKind: 'edited'}});
  const replaced = await messages.updateMany(replacedFilter, {$set: {changeKind: 'replaced'}});
  console.log(`changeKind='edited': ${edited.modifiedCount}, changeKind='replaced': ${replaced.modifiedCount}`);
}

run()
  .catch((error) => {
    console.error('Migration failed:', error);
    process.exitCode = 1;
  })
  .finally(() => mongoose.disconnect());
