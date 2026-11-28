# Wolf Home — Integration Contract

For **Factory**, **Factory 2** and **LEGO Wolf Development**.

This document is the complete interface. If you need something not described
here, that is a contract change, not a configuration detail.

Status as of 2026-11-24: **BLOCKED — no mission dispatch or worker acceptance is
claimed.** The older direct-dispatch contract below is superseded where noted;
its historical run claims were not revalidated in this session. The engineering
branch contains an authenticated listener and reusable-workflow admission gate,
but neither is activated on `main`. The current PR #2 listener pin is
`b3f397fd959f41c1a843e917b35e0a5914f53c11`; that immutable commit has the expected
reusable inputs and durable admission checks, but the exact-SHA review in PR #4
found it lacks the `target_verification` and isolated `publish_status` jobs and
leaves write permissions in `execute`. It is **not qualified for activation**.
PR #4 proposes pinning the published commit
`1c13579433540d377d254fda3089216d2925c60f` and adds at-pin tests, but remains open
without approval; do not move the pin or activate until that review is accepted
through the authorized integration path. Factory/Factory 2 P1.59/P1.47+ contracts
have not been reconciled from authoritative sources, and no durable execution
lease/recovery path is enabled. See
[`executor-pin-recovery.md`](executor-pin-recovery.md) for the verification boundary.

---

## 1. What this service does

The intended Home verifier executes a **pinned commit of
`donraposo1-source/project-wolf`** on a GitHub-hosted runner and emits a receipt
bound to that exact SHA. This path is currently blocked and has not been
accepted as a real worker or Factory mission in this session.

Home is a verifier, not a builder or a worker. A local `VERIFIED` check receipt
would not by itself establish external worker output, callback authentication,
zero cost, or independent acceptance.

```
mission payload  →  validate  →  execute required checks  →  private exact-SHA status
   (JSON)            (schema)      (immutable SHA)              (aggregate only)
                                                    public view: no source selectors, logs or per-check detail
```

## 2. How to call it

### 2.1 Transport — blocked pending activation and contract reconciliation

**Do not dispatch using the historical command.** The direct
`repository_dispatch` trigger has been removed from `private-ci-bridge.yml`; a
raw event cannot enter privileged execution. The intended path is:

1. An authenticated, authorized sender submits `wolf-private-ci` to the
   repository's default-branch mission listener.
2. The listener derives `sender` from GitHub's event envelope, derives delivery
   identity from the GitHub-assigned run id, validates the exact mission and
   immutable executor pin, and durably records admission plus its ledger anchor.
3. Only an admitted listener run invokes the reusable bridge at its immutable
   SHA. A dedicated `contents: read` admission job re-reads the durable record
   before the privileged `execute` job (including its service containers) can
   start. `execute` then verifies the same mission id, target repository/SHA,
   delivery id, executor SHA, and caller run id again before private checkout or
   App-token mint. Neither gate alone is worker acceptance.

The candidate bridge now separates exact-target metadata verification, private
source execution, and aggregate status publication into three separate jobs. A
least-privilege source-read App token is revoked immediately after the immutable
checkout and before dependency installation or private code runs. Private package
manager and test output is kept in runner-local files and deleted; the publisher
job receives only the trusted execution-job conclusion and writes one
SHA-bound aggregate check. No source, diff, test log, receipt, or artifact is
passed between jobs or attached to the check.

That limits intentional publication; it is **not** proof of network-egress
isolation. The current candidate uses `ubuntu-latest`, and arbitrary code/tests
can make outbound network requests from that runner. Private execution therefore
remains blocked unless the actual runner/network isolation, zero-cost billing,
and provider authorization are independently verified. Every mission job also
fails closed unless `WOLF_CI_ZERO_COST_RUNNER_AUTHORIZED`,
`WOLF_CI_BILLING_VERIFIED`, `WOLF_CI_PROVIDER_VERIFIED`, and
`WOLF_CI_PRIVATE_RUNNER_ISOLATION_VERIFIED` are explicitly set to `true`. These
workflow variables are gates, not evidence; do not set them based on this PR or a
public canary. None has been changed or verified in this session.

That listener is present only on this engineering branch. No default-branch
activation or permission change was performed. An upstream caller needs only the
minimum permission approved for dispatching the listener; it must not receive
private-source access, and it must not send credentials in payloads.

The current anti-replay identity is the GitHub run id plus the durable opaque
commitment described above; the full `missionId@sha` key exists only in memory
while validating the exact repository/SHA. There is no separate nonce field, HMAC,
or signed callback contract in this repository. Compatibility with Factory P1.59 /
Factory 2 P1.47+ is therefore **NOT VERIFIED** until their authoritative envelope,
nonce, callback-signature, receipt and retry schemas are reviewed side by side.

The old `gh api .../dispatches` example is withdrawn. A 2xx dispatch response is
not evidence of an admitted mission, a workflow run, or worker acceptance. The
legacy raw private-workflow dispatcher and "dispatch capability probe" now return
`BLOCKED` without making a request; even a probe payload can create a real run.

### 2.2 Public-data boundary — not approved for activation

The public Home candidate writes no raw mission ID, target repository/SHA,
per-check result, private command, log, credential name, or installation identity
to public ledger records, Actions summaries, checks, or comments. Admission-ledger
schema 2 stores only a domain-separated SHA-256 commitment over the exact
repository + mission ID + target SHA tuple. The bridge re-computes that commitment
from the caller's exact values at the execution gate. The commitment is a
same-writer replay-binding mechanism, **not** a signature or independent verifier;
old schema-1 records containing raw selectors fail closed.

The `repository_dispatch` event and reusable-workflow inputs still carry the raw
private target SHA into the public Home workflow context. No live listener exists,
and this review does not establish that GitHub exposes or withholds that event
payload from public viewers. If this metadata must remain confidential, use an
owner-approved opaque/encrypted envelope before activation. Likewise, the local
receipt hash is not signed: the public projection reports
`CHECKS_MATCHED_UNAUTHENTICATED`, never `VERIFIED`, and cannot create an
acceptance-pass check from an unsigned local JSON receipt. The separate private
status job is intended to publish only its aggregate conclusion to the exact
private SHA, but is not active or independently accepted.

### 2.3 Payload — code contract, not an activated API

The current local validator expects this mission data in `client_payload`:

| Field | Type | Rule |
| --- | --- | --- |
| `schemaVersion` | integer | Must be `1` |
| `missionId` | string | `[A-Za-z0-9][A-Za-z0-9._:-]{7,127}` |
| `repository` | string | Must be allowlisted; current listener allows `donraposo1-source/project-wolf` |
| `sha` | string | Full 40-character lowercase hex commit SHA |
| `issuedAt` | number / numeric string | Unix epoch milliseconds; no more than 5 minutes in the future or 1 hour old |
| `checks` | optional array | 1–64 lowercase names matching `[a-z0-9][a-z0-9-]{0,63}` |
| `attempt` | optional positive integer | Metadata only; cannot skip replay protection or start a retry |
| `requestedBy` | optional string | Non-authoritative display metadata only |

The authenticated `sender` is read from `github.event.sender.login`, never from
`client_payload`. Delivery identity is derived from the GitHub run id; executor
identity is fixed by the reviewed workflow pin and must match the admitted record.
Neither is a caller-selected permission.

The validator rejects any presence of `workflow`, `workflowFile`, `token`,
`permissions`, `credentials`, `ref`, `paid`, or `allowPaidExecution`.
Credentials, callback signatures, nonce fields, execution leases, fences, and
callback receipts are **not** part of this local schema. Do not treat an extra
`nonce` property as protected: the current validator does not authenticate or
persist it. This is one of the unresolved compatibility points with Factory
P1.59 and Factory 2 P1.47+; no compatibility claim is made until their exact
schemas are available and compared.

### 2.4 Replay and idempotency

The durable admission key is **`missionId@sha`**, paired with a delivery id
derived from the GitHub run id. The admission ledger and external head anchor
must both verify before the bridge proceeds. Same-run retries may repair the
exact pending anchor; a new run carrying the same mission key is refused.
Only admitted missions are written to the durable ledger. A refusal is reported
in its GitHub Actions run log; it is not currently a separately durable ledger
record.

This protects admission replay. It is **not** execution-effect idempotency for
Factory, Factory 2, DBOS, or external workers. The Home bridge currently has no
production durable lease/fence state, callback signature verification, or
schedule-backed retry/recovery. Do not change `missionId` to bypass a duplicate,
and do not replay work with unknown external effects; reconcile with the existing
Factory owner/controller first.

### 2.5 Retries — no automatic recovery is enabled

A failed, cancelled, or ambiguous run is not automatically retried. A same-run
GitHub rerun still requires the exact durable admission and must be reviewed
against external-effect evidence. No schedule trigger or local file journal is
used as a production queue. `state: VERIFIED` is not worker acceptance; it is
only the bridge's check receipt for the exact target SHA.

## 3. Historical receipt shape — no current receipt produced

The old bridge emitted a **public check run** attached to the executed commit. Read it
with a token that can see `wolf-factory-home`:

```bash
gh api repos/insidethemarginmedia-cpu/wolf-factory-home/commits/<full-sha>/check-runs \
  --jq '.check_runs[] | select(.name=="wolf-app-diagnosis") | .output.text'
```

The check is named **`wolf-app-diagnosis`** and its output is JSON.

### 3.1 Historical receipt fields — not an active interface

The fields below describe old receipt formats only. No current receipt was
produced in this session, and the current code/pin has not been accepted as a
service contract. Do not use this table as proof of a current run or worker.

| Field | Historical meaning | Current status |
| --- | --- | --- |
| `state` | `VERIFIED` after the then-configured checks passed | historical only |
| `checks[]` | Per-check `name`, `status`, `detail` | not revalidated |
| `authentication.mode` | Previously reported auth mechanism | not revalidated |
| `appAcceptance.state` | Prior `ACCEPTED` / `BLOCKED` / `FAILED` field | not worker acceptance |
| `fallbackRetirement.state` | Prior retirement decision | not revalidated |
| `privateStatusCheck.state` | Prior private-check publication state | not revalidated |
| `privateReceipt.state` | Prior receipt-publication state | not revalidated |

Even a historical `state == \"VERIFIED\"` means only the code's checks for an
exact SHA passed at that time; it is not Factory mission acceptance or private
worker acceptance. An HTTP 2xx, a workflow appearing `active`, or a green run
cannot establish worker output, callback authenticity, or external effects.

### 3.2 What the receipt never contains

No private source, no tokens, no credential fragments, no private log bodies.
`credentialsPrinted`, `privateLogsPublished` and `privateSourcePublished` are
always `false`. If you ever see private content in a receipt, that is a
security defect — report it, do not consume it.

## 4. Limits and refusal behaviour

| Limit | Current local rule |
| --- | --- |
| Mission age | 1 hour; up to 5 minutes future skew |
| Missions per sender | 12 per rolling hour (admission policy) |
| Delivery replay | GitHub-assigned run id plus durable ledger check |
| Mission replay | `missionId@sha`, durably anchored before handoff |
| Automatic retry / lease recovery | **Disabled / not implemented as a durable Home queue** |
| Unknown or paid cost | `DENY`; no mission run is authorized by this document |

The policy and fake-GitHub tests establish local admission/ledger behavior only.
The synthetic journal tests exercise a separate local lease/fence/callback model;
neither proves upstream nonce compatibility, a real worker's idempotency or fence
enforcement, authenticated production callbacks, durable cross-host recovery, or
any external effect. A refusal is not permission to try another transport or
credential.

## 5. Current status — blocked, no mission executed

| Capability | Status on 2026-11-24 | Evidence / boundary |
| --- | --- | --- |
| Target SHA fallback | **REPAIRED IN LOCAL CODE; NOT LIVE-ACCEPTED** | `WOLF_CI_SHA` resolves only from typed `inputs.sha`; missing input stays empty and fails closed |
| Listener executor pin | **CURRENT PIN REJECTED FOR ACTIVATION; PR #4 CORRECTION UNAPPROVED** | Current PR #2 still pins `b3f397fd959f41c1a843e917b35e0a5914f53c11`; its exact tree lacks `target_verification` and isolated `publish_status` and leaves write permissions in `execute`. PR #4 at `0ddebd8c3c41b570c7fbfe091b0d6567aca236cb` proposes published pin `1c13579433540d377d254fda3089216d2925c60f` and at-pin tests. PR #4 has no recorded approval; no activation is authorized |
| Regression suite | **523/523 LOCAL; PUBLIC VALIDATE PASSED AT THE RECOVERY CODE COMMIT; PRIVATE PATHS SKIPPED** | `node --test tests/*.test.mjs`: 523 passed, 0 failed for recovery implementation commit `fc41490de35a2dcbfed4eba879cf84033eed7a4f`. Public run [46090648591](https://github.com/insidethemarginmedia-cpu/wolf-factory-home/actions/runs/46090648591) passed `validate` at that exact SHA; `probe`, `inventory`, `mission_admission`, `target_verification`, `execute`, and `publish_status` were skipped. Public validation does not constitute a private run |
| Private mission entrypoint | **IMPLEMENTED IN THE PR WORKTREE; NOT ACTIVATED** | Fake-GitHub tests exercise admission/anchor logic; the listener is absent from `main`, and no production admission occurred |
| Exact-SHA private CI and aggregate status | **CANDIDATE CODE ONLY; EXECUTION BLOCKED** | Target metadata, private execution, and status publication are separate jobs; the source token is revoked before code runs and only the aggregate job result is published. The current `ubuntu-latest` runner has outbound network access, so private-code non-disclosure is not established; runner isolation, billing, provider and owner approvals remain unverified |
| Raw bridge `repository_dispatch` | **REMOVED** | The bridge has no raw dispatch trigger; a read-only pre-job gate and an in-job re-check require the trusted default-branch listener caller and typed mission inputs before private access |
| Direct manual private execution | **DENIED BY CONDITION** | Full execute job is limited to a `repository_dispatch` call from `mission-listener.yml@refs/heads/main`; manual inputs cannot satisfy it |
| Durable admission/replay ledger | **UNIT-TESTED, LIVE PERSISTENCE UNKNOWN** | Fake GitHub API exercises anchored append, stale/conflict refusal, replay and gate; no production admission run occurred |
| Resident lease/fence/recovery model | **SYNTHETIC LOCAL MODEL IMPLEMENTED; PRODUCTION BLOCKED** | The existing `private-ci-journal.mjs` now tests atomic restartable snapshots, lock, exact-SHA executor admission, fencing, heartbeat, timeout, cancellation, callback signature/replay, safe retry, receipts, and terminal reconciliation. It is not wired to production, is not cross-host storage, and cannot establish live acceptance |
| Factory P1.59 / Factory 2 P1.47+ envelope compatibility | **NOT VERIFIED** | The authoritative versioned contracts were not present in this checkout or independently fetched |
| Real Compute worker output / authenticated callback | **NOT VERIFIED** | The public-standard-runner canary is not a private worker callback or acceptance receipt |
| Build Wolf / Wolf Compute contract coordination | **REQUESTED; RESPONSE PENDING** | [Issue #2](https://github.com/donraposo1-source/wolf-compute/issues/2) asks for authoritative admission, callback, recovery, receipt, and zero-cost approval contracts; no schema is inferred |
| Independent verification | **NOT AVAILABLE IN THIS RUN** | No new verifier result was obtained; prior acceptance remains blocked |
| Mission, spend, production deploy, default-branch change | **NONE** | `EUR_SPEND=0`; no mission dispatch or production action occurred |

### 5.1 Minimum Founder actions before any dispatch

1. **Approve the default-branch listener activation** (or provide the authoritative existing dispatch entrypoint) and confirm the exact sender allowlist. No `main` change is authorized from this session.
2. **Provide/review the canonical Build Wolf / Factory P1.59 and Factory 2 P1.47+ contract artifacts**: authenticated envelope, nonce/replay rules, signature/callback verification, lease/fence fields, idempotency key, and durable terminal receipt. A request is open in [Wolf Compute issue #2](https://github.com/donraposo1-source/wolf-compute/issues/2); no authoritative response is available yet. Reconcile the versioned artifacts against this code before widening its schema.
3. **Confirm the existing Home/Compute authorization path and durable queue owner**, including safe `contents:write` or approved store access for the admission/receipt ledger. Do not create a second scheduler or queue.
4. **Authorize one bounded, zero-cost validation only after all prior gates**, with exact target and executor SHAs, real worker output, authenticated callback, and an independent verifier. No public canary substitutes for this.

Until those actions are complete, no caller should send a mission, and no result in the historical evidence sections should be treated as current worker acceptance.

## 6. What you must not do

- Do not send a mission while the default-branch listener, upstream envelope,
  nonce/callback, durable queue/recovery, and independent-verification gates are
  unresolved.
- Do not grant credentials to arbitrary caller workflows. Keep each token/key
  scoped to the exact job/step and repository permission it needs; no
  `secrets: inherit` is used for the reusable mission handoff.
- Do not send a token, key or credential in a payload.
- Do not send branch names, tags or short SHAs as a target.
- Do not change `missionId` to bypass replay denial, or replay work with unknown
  external effects.
- Do not create a second queue, scheduler, publisher, or control plane; reconcile
  with the existing Factory/Compute owner contract first.

## 7. Cost

`EUR_SPEND=0`. `COST_UNKNOWN=DENY`. `PAID_FALLBACK=DENY`. `TRIAL_CREDIT=DENY`.

There is no paid endpoint, no billing configuration and no artefact upload in
this path. Any integration that would incur cost is outside this contract and
requires explicit Founder authorisation before it exists.

## 8. Where to look when something goes wrong

| Symptom | First thing to check |
| --- | --- |
| No listener on the default branch | Do not dispatch; obtain Founder approval for the existing listener handoff |
| Reusable bridge refuses before checkout | Check the durable admission ledger/anchor and exact run, delivery, executor and target SHAs |
| `WOLF_CI_SHA` is empty | The run did not receive a typed immutable target input; do not restore a baked-in fallback |
| `DUPLICATE` / replay refusal | Reconcile the existing admission/worker effect; do not mint a new mission id to bypass it |
| Missing terminal receipt | Treat as UNKNOWN; inspect the existing owner-controlled run and callback evidence before any retry |
| Worker output is a public canary | Not real worker acceptance; do not mark the mission accepted |

## 9. Proposed public-safe resident callback profile — synthetic only

This section documents the local recovery model added to the existing journal. It
is a proposal for review, **not** the private Factory, Build Wolf, Compute, or Dyad
contract. No endpoint or worker is configured, and no production queue or callback
path is wired. The owner-approved protocol may differ; do not enable this profile
without owner agreement and independent verification. This model does not provide
economic admission or provider qualification; it cannot authorize a worker run.
Production must retain `EUR_SPEND=0`, `COST_UNKNOWN=DENY`, and
`PAID_FALLBACK=DENY` at the existing admission boundary.

### Request identity

A request is bound to a stable `idempotencyKey`, opaque `requestKey`, opaque
`targetDigest`, exact `executorSha`, monotonic per-request `fence`, bounded
`leaseExpiresAt`, and an explicit execution `deadlineAt`. Raw repository/SHA values
stay inside the trusted controller/worker boundary and are not included in the
public-safe receipt projection. A worker must durably deduplicate `idempotencyKey`
and reject any fence lower than the highest fence it has accepted for that request.
An idempotency key is not a substitute for the fencing check.

### Callback envelope

The local synthetic model accepts only this allowlisted field set:

```json
{
  "schema": "wolf.worker.callback/v1",
  "callbackId": "opaque-unique-id",
  "requestKey": "32-hex-opaque-key",
  "idempotencyKey": "64-hex-stable-key",
  "targetDigest": "64-hex-target-commitment",
  "executorSha": "40-hex-public-executor-commit",
  "fence": 1,
  "outcome": "COMPLETED | FAILED | CANCELLED | NO_EFFECT",
  "resultDigest": "64-hex-digest",
  "occurredAt": "UTC timestamp",
  "workerKeyId": "pinned-public-key-id",
  "signature": "detached Ed25519 signature over canonical allowlisted fields"
}
```

The model verifies the detached signature against explicitly supplied Ed25519
SPKI **public** keys, rejects private-key material and unknown envelope fields,
and records a digest of the actual public-key bytes (not just its label). It never
stores the signature in a receipt; no private signing key is present here. A
callback is accepted only when the target commitment, executor SHA, idempotency
key, and fence match the stored request. Replays with the same callback identity
and signer are idempotent; conflicting reuse is denied. `resultDigest` must commit
only to an approved non-sensitive result summary; hashing private output is not
redaction and is not authorized by this proposal.

### Recovery and receipt rules

- A lease expiry before dispatch is safe to requeue with a higher fence.
- A lease expiry after dispatch has an unknown external outcome: it enters
  `reconciling`, blocks redispatch, and accepts only a valid callback for the
  original fence. A confirmed `NO_EFFECT` is the only callback that can release a
  retry; it retains the same idempotency key and receives a higher fence.
- Heartbeats require the current owner and exact fence, cannot extend beyond the
  explicit deadline, and stop extending once cancellation is requested. Cancellation
  after dispatch is cooperative and is not terminal until a verified worker result
  arrives.
- A deadline before dispatch can be terminal. A deadline after dispatch is
  `UNKNOWN`/`reconciling`, not proof that no effect occurred.
- Enqueue, lease claim, dispatch intent, cancellation request, recovery, callback,
  and terminal transitions append to a local SHA-256 hash chain. Receipts contain
  only opaque request/target digests, executor SHA, fence, event/state/outcome,
  callback/result digests, signer public-key digest, safe reason code, and
  timestamp. Heartbeat state remains in the checksummed snapshot. The chain is
  same-writer integrity, not an independent signature or acceptance proof.

The implementation in `scripts/private-ci-journal.mjs` is a persistent-file
synthetic harness with atomic snapshots and a local process lock. It is not
cross-host storage and is not safe as a GitHub-hosted production queue. It is not
connected to the existing private executor or admission ledger. The synthetic
worker tests are recovery tests only; they make no live-worker or mission claim.

### Existing systems and future Dyad adapter

No DBOS, KCT, Ruflo, OmniRoute, or Dyad adapter/configuration is present in this
Home checkout. Nothing was installed, replaced, or activated. Reuse any existing
owner-controlled adapter only after verifying its API, exact execution identity,
zero-cost policy, fencing/idempotency guarantees, durable callback/receipt path,
and isolation. Dyad remains a possible future construction worker only: no
supported automation API is assumed, no Dyad action was invoked, and its use must
not duplicate Work's activation mission or the existing controller. The public-safe,
machine-checked Home-to-Arena DYAD handoff is recorded in
[`arena-dyad-handoff.v1.json`](arena-dyad-handoff.v1.json); it lists owner evidence
requirements without inventing a DYAD host-binding wire schema.
