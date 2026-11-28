import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import test from 'node:test';
import {fileURLToPath} from 'node:url';
import {LISTENER_EVENT_TYPE} from '../scripts/private-ci-listener.mjs';
import {CALLBACK_SCHEMA, JOURNAL_SCHEMA} from '../scripts/private-ci-journal.mjs';
import {MISSION_SCHEMA_VERSION, validateMission} from '../scripts/private-ci-mission.mjs';

const here = path.dirname(fileURLToPath(import.meta.url));
const root = path.resolve(here, '..');
const handoffPath = path.join(root, 'docs/arena-dyad-handoff.v1.json');
const handoffText = fs.readFileSync(handoffPath, 'utf8');
const handoff = JSON.parse(handoffText);

function mission(overrides = {}) {
  return {
    schemaVersion: MISSION_SCHEMA_VERSION,
    missionId: 'handoff-test-001',
    repository: 'owner/repo',
    sha: 'a'.repeat(40),
    issuedAt: 1_700_000_000_000,
    ...overrides,
  };
}

test('Home-to-DYAD handoff is versioned and anchored to immutable public Home refs', () => {
  assert.equal(handoff.schema, 'wolf.home.dyad.handoff/v1');
  assert.equal(handoff.status, 'OWNER_CONTRACT_REQUIRED');
  assert.match(handoff.homeReference.mergedFoundationCommit, /^[a-f0-9]{40}$/);
  assert.equal(handoff.homeReference.reviewCandidatePullRequest, 4);
  assert.match(handoff.homeReference.reviewCandidateCommit, /^[a-f0-9]{40}$/);
  assert.match(handoff.homeReference.candidateExecutorCommit, /^[a-f0-9]{40}$/);
  assert.equal(handoff.homeReference.candidateQualification, 'REVIEW_ONLY_VALIDATE_PASSED_MISSION_JOBS_SKIPPED');
  assert.equal(handoff.homeReference.activation, 'NOT_AUTHORIZED');
});

test('handoff mission contract matches the existing Home validator and listener', () => {
  const missionEntry = handoff.homeInterfaces.missionEntry;
  assert.equal(missionEntry.eventType, LISTENER_EVENT_TYPE);
  assert.equal(missionEntry.schemaVersion, MISSION_SCHEMA_VERSION);

  const full = mission({
    checks: ['unit'],
    attempt: 2,
    requestedBy: 'test-suite',
  });
  assert.equal(validateMission(full, {now: full.issuedAt}).accepted, true);

  for (const requiredField of missionEntry.requiredFields) {
    const omitted = mission();
    delete omitted[requiredField];
    assert.equal(
      validateMission(omitted, {now: omitted.issuedAt ?? 1_700_000_000_000}).accepted,
      false,
      `${requiredField} must remain required by Home`,
    );
  }

  for (const optionalField of missionEntry.optionalFields) {
    const withoutOptional = mission();
    assert.equal(validateMission(withoutOptional, {now: withoutOptional.issuedAt}).accepted, true);
    const withOptional = mission({[optionalField]: optionalField === 'checks' ? ['unit'] : 2});
    // `requestedBy` is display metadata, not authority; its value is deliberately
    // harmless and the validator accepts it as such.
    if (optionalField === 'requestedBy') withOptional.requestedBy = 'test-suite';
    assert.equal(validateMission(withOptional, {now: withOptional.issuedAt}).accepted, true);
  }
});

test('synthetic callback and local journal scope are explicit and code-aligned', () => {
  assert.equal(handoff.homeInterfaces.callbackModel.schema, CALLBACK_SCHEMA);
  assert.equal(handoff.homeInterfaces.callbackModel.scope, 'synthetic local journal harness only');
  assert.equal(handoff.homeInterfaces.callbackModel.productionContractEstablished, false);
  assert.equal(handoff.homeInterfaces.journalModel.schema, JOURNAL_SCHEMA);
  assert.equal(handoff.homeInterfaces.journalModel.crossHostDurability, false);
  assert.equal(handoff.homeInterfaces.journalModel.productionWorkerWiring, false);
});

test('no DYAD host-binding wire schema is invented in Home', () => {
  const binding = handoff.arenaDyadBinding;
  assert.equal(binding.owner, 'Arena DYAD');
  assert.equal(binding.authoritativeContractStatus, 'NOT_PRESENT_IN_ACCESSIBLE_HOME_EVIDENCE');
  assert.equal(binding.authoritativeContractReference, null);
  assert.equal(binding.wireFormatDefinedByHome, false);
  assert.equal(binding.activation, 'BLOCKED_PENDING_OWNER_CONTRACT_AND_AUTHORIZATION');
  assert.ok(binding.requiredOwnerEvidence.length >= 6);
  assert.deepEqual(Object.keys(binding).sort(), [
    'activation',
    'authoritativeContractReference',
    'authoritativeContractStatus',
    'owner',
    'requiredOwnerEvidence',
    'wireFormatDefinedByHome',
  ].sort());
});

test('handoff preserves economic denies, acceptance requirements, and non-claims', () => {
  assert.deepEqual(handoff.policy, {
    EUR_SPEND: 0,
    COST_UNKNOWN: 'DENY',
    PAID_FALLBACK: 'DENY',
    TRIAL_CREDIT: 'DENY',
    UNVERIFIED_PROVIDER: 'DENY',
    ENTITLEMENT_BYPASS: 'DENY',
    JULES: 'DENY',
  });
  assert.ok(handoff.acceptanceEvidenceRequired.some(item => item.includes('interactive preview')));
  assert.ok(handoff.acceptanceEvidenceRequired.some(item => item.includes('Durable recovery')));
  assert.ok(handoff.nonClaims.length >= 5);
});

test('evidence paths in the handoff exist in this Home checkout', () => {
  for (const evidenceFile of handoff.evidenceFiles) {
    assert.equal(fs.existsSync(path.join(root, evidenceFile)), true, `${evidenceFile} must exist`);
  }
});

test('handoff contains no credential values or wire-level host selectors', () => {
  const forbiddenKeys = new Set([
    'token',
    'secret',
    'privatekey',
    'credentialvalue',
    'installationid',
    'hostid',
    'endpoint',
    'activationfile',
    'payloadschema',
  ]);
  const visit = value => {
    if (Array.isArray(value)) {
      for (const item of value) visit(item);
      return;
    }
    if (value && typeof value === 'object') {
      for (const [key, child] of Object.entries(value)) {
        assert.equal(forbiddenKeys.has(key.toLowerCase()), false, `unsafe or invented wire key: ${key}`);
        visit(child);
      }
    }
  };
  visit(handoff);
  assert.doesNotMatch(handoffText, /-----BEGIN [A-Z ]*PRIVATE KEY-----/);
});
