import {
  createCategoryReviewSubmission, type PendingCategoryReview,
  type CategoryReviewTarget, type CategoryReviewScope,
} from '../src/features/catalog/createCategoryReviewSubmission';
import type {PosSessionSnapshot} from '../src/features/session/posSessionModel';
import type {InternalCategoryReviewEvidence} from '../src/infrastructure/http/PosApiClient';

const uid = (n: number) => '47b92363-b8a2-4cc3-8dc1-a27782a282' + String(n).padStart(2, '0');
const actorId = uid(1), merchantId = uid(2), storeId = uid(3),
  categoryId = uid(4), requestId = uid(5);
const origin = 'https://pos.example.test';
const scope: CategoryReviewScope = {origin, actorId, merchantId, storeId};
const target: CategoryReviewTarget = {categoryId, expectedVersion: '0', decision: 'NEEDS_REVISION'};
const pending: PendingCategoryReview = {...target, requestId};
const session: PosSessionSnapshot = {
  accessToken: 'test-token', accessTokenExpiresAt: '2099-01-01T00:00:00Z',
  user: {id: actorId, displayName: 'Owner'},
  context: {userId: actorId, merchants: [{id: merchantId, name: 'Merchant',
    role: 'OWNER', stores: [{id: storeId, name: 'Store', code: 'S'}]}]},
};
const input = {baseUrl: origin, session, merchantId, storeId};
const submission = {...input, target, confirmed: true};
const query = {accessToken: session.accessToken, merchantId, storeId, ...pending};
const review: InternalCategoryReviewEvidence = {
  requestId, merchantId, storeId, categoryId, version: '1', decision: 'NEEDS_REVISION',
  status: 'REVIEW_ONLY_UNVERIFIED', recordedAt: '2026-12-11T00:00:00Z',
};
const emptyPage = {merchantId, storeId, categoryId, categoryStatus: 'PROPOSED_UNVERIFIED',
  page: 0, limit: 1, hasNext: false, reviews: []};
const readiness = {merchantId, storeId, categoryId, expectedVersion: '0',
  status: 'REVIEW_ONLY_UNVERIFIED'};
function setup() {
  let stored: PendingCategoryReview | null = null;
  const client = {
    context: jest.fn().mockResolvedValue(session.context),
    listInternalCategoryOwnerReviews: jest.fn().mockResolvedValue(emptyPage),
    getInternalCategoryReviewReadiness: jest.fn().mockResolvedValue(readiness),
    submitInternalCategoryOwnerReview: jest.fn().mockResolvedValue({review, replayed: false}),
    getOwnInternalCategoryReviewReceipt: jest.fn().mockResolvedValue(review),
  };
  const journal = {
    pending: jest.fn().mockImplementation(async () => stored),
    prepare: jest.fn().mockImplementation(async () => {stored = pending; return stored;}),
    observe: jest.fn().mockImplementation(async () => {stored = null;}),
  };
  const deps = {clientForOrigin: jest.fn().mockReturnValue(client), journal,
    isCurrent: jest.fn().mockReturnValue(true)};
  return {client, journal, deps, coordinator: createCategoryReviewSubmission(deps)};
}

test('fresh owner and version, durable preparation and readback precede single POST; only GET observes', async () => {
  const {client, journal, coordinator} = setup();
  await expect(coordinator.submit(submission)).resolves.toEqual({review, replayed: false});
  expect(client.listInternalCategoryOwnerReviews).toHaveBeenCalledWith({
    accessToken: session.accessToken, merchantId, storeId, categoryId, page: 0, limit: 1,
  });
  expect(client.getInternalCategoryReviewReadiness).toHaveBeenCalledWith({
    accessToken: session.accessToken, merchantId, storeId, categoryId,
  });
  expect(client.context.mock.invocationCallOrder[1])
    .toBeLessThan(client.getInternalCategoryReviewReadiness.mock.invocationCallOrder[0]);
  expect(client.getInternalCategoryReviewReadiness.mock.invocationCallOrder[0])
    .toBeLessThan(journal.prepare.mock.invocationCallOrder[0]);
  expect(journal.prepare).toHaveBeenCalledWith(scope, target);
  expect(client.context).toHaveBeenCalledTimes(3);
  expect(client.listInternalCategoryOwnerReviews.mock.invocationCallOrder[0])
    .toBeLessThan(journal.prepare.mock.invocationCallOrder[0]);
  expect(journal.prepare.mock.invocationCallOrder[0])
    .toBeLessThan(journal.pending.mock.invocationCallOrder[1]);
  expect(journal.pending.mock.invocationCallOrder[1])
    .toBeLessThan(client.submitInternalCategoryOwnerReview.mock.invocationCallOrder[0]);
  expect(client.submitInternalCategoryOwnerReview).toHaveBeenCalledWith(query);
  expect(journal.observe).not.toHaveBeenCalled();
  expect(coordinator.isBlocked()).toBe(true);
  await expect(coordinator.submit(submission)).rejects.toThrow();
  await expect(coordinator.recover(input)).resolves.toEqual(review);
  expect(client.getOwnInternalCategoryReviewReceipt).toHaveBeenCalledWith(query);
  expect(journal.observe).toHaveBeenCalledWith(scope, pending);
  expect(client.submitInternalCategoryOwnerReview).toHaveBeenCalledTimes(1);
  expect(coordinator.isBlocked()).toBe(false);
});

test('uncertain POST survives recreated coordinator and never automatically resubmits', async () => {
  const {client, journal, deps, coordinator} = setup();
  client.submitInternalCategoryOwnerReview.mockRejectedValueOnce(new Error('timeout'));
  await expect(coordinator.submit(submission)).rejects.toThrow();
  const restarted = createCategoryReviewSubmission(deps);
  await expect(restarted.submit(submission)).rejects.toThrow();
  client.getOwnInternalCategoryReviewReceipt.mockRejectedValueOnce(new Error('404'));
  await expect(restarted.recover(input)).rejects.toThrow();
  expect(restarted.isBlocked()).toBe(true);
  expect(journal.observe).not.toHaveBeenCalled();
  await expect(restarted.recover(input)).resolves.toEqual(review);
  expect(client.submitInternalCategoryOwnerReview).toHaveBeenCalledTimes(1);
  expect(journal.observe).toHaveBeenCalledTimes(1);
});

test('explicit confirmation and live same-owner context required before accessing journal', async () => {
  const {client, journal, coordinator} = setup();
  await expect(coordinator.submit({...submission, confirmed: false})).rejects.toThrow();
  await expect(coordinator.submit({...submission, session: {...session,
    accessTokenExpiresAt: '2000-01-01T00:00:00Z'}})).rejects.toThrow();
  client.context.mockResolvedValueOnce({...session.context, userId: uid(7)});
  await expect(coordinator.submit(submission)).rejects.toThrow();
  client.context.mockResolvedValueOnce({...session.context,
    merchants: [{...session.context.merchants[0], role: 'MANAGER'}]});
  await expect(coordinator.submit(submission)).rejects.toThrow();
  expect(journal.pending).not.toHaveBeenCalled();
  expect(journal.prepare).not.toHaveBeenCalled();
  expect(client.submitInternalCategoryOwnerReview).not.toHaveBeenCalled();
});

test.each([
  {...emptyPage, merchantId: uid(7)}, {...emptyPage, storeId: uid(7)},
  {...emptyPage, categoryId: uid(7)}, {...emptyPage, categoryStatus: 'APPROVED'},
  {...emptyPage, page: 1}, {...emptyPage, limit: 20},
  {...emptyPage, hasNext: true}, {...emptyPage, reviews: [null]},
  {...emptyPage, reviews: [review]},
  {...emptyPage, reviews: [{...review, merchantId: uid(7)}]},
])('stale or inconsistent latest version blocks durable preparation %#', async page => {
  const {client, journal, coordinator} = setup();
  client.listInternalCategoryOwnerReviews.mockResolvedValueOnce(page);
  await expect(coordinator.submit(submission)).rejects.toThrow();
  expect(journal.prepare).not.toHaveBeenCalled();
  expect(client.submitInternalCategoryOwnerReview).not.toHaveBeenCalled();
});

test('merchant-wide history from another store supplies version, not store authority', async () => {
  const {client, journal, coordinator} = setup();
  const nextTarget: CategoryReviewTarget = {...target, expectedVersion: '1'};
  const nextPending = {...nextTarget, requestId};
  client.listInternalCategoryOwnerReviews.mockResolvedValueOnce({...emptyPage,
    reviews: [{...review, storeId: uid(7)}]});
  client.getInternalCategoryReviewReadiness.mockResolvedValueOnce({...readiness, expectedVersion: '1'});
  journal.prepare.mockResolvedValueOnce(nextPending);
  journal.pending.mockResolvedValueOnce(null).mockResolvedValueOnce(nextPending);
  const next = {...review, version: '2'};
  client.submitInternalCategoryOwnerReview.mockResolvedValueOnce({review: next, replayed: false});
  await expect(coordinator.submit({...submission, target: nextTarget}))
    .resolves.toEqual({review: next, replayed: false});
  expect(journal.prepare).toHaveBeenCalledWith(scope, nextTarget);
  expect(client.submitInternalCategoryOwnerReview)
    .toHaveBeenCalledWith({...query, expectedVersion: '1'});
});

test('lost preparation response, busy duplicate and empty recovery remain blocked', async () => {
  const {client, journal, coordinator} = setup();
  journal.prepare.mockRejectedValueOnce(new Error('storage unavailable'));
  const first = coordinator.submit(submission);
  await expect(coordinator.submit(submission)).rejects.toThrow();
  await expect(first).rejects.toThrow();
  expect(coordinator.isBlocked()).toBe(true);
  await expect(coordinator.recover(input)).rejects.toThrow();
  expect(client.submitInternalCategoryOwnerReview).not.toHaveBeenCalled();
});

test.each([
  {...pending, categoryId: uid(7)}, {...pending, expectedVersion: '1'},
  {...pending, decision: 'READY_FOR_FURTHER_VERIFICATION'}, {...pending, requestId: 'invalid'},
])('malformed or mismatched prepared record never dispatches %#', async prepared => {
  const {client, journal, coordinator} = setup();
  journal.prepare.mockResolvedValueOnce(prepared);
  await expect(coordinator.submit(submission)).rejects.toThrow();
  expect(coordinator.isBlocked()).toBe(true);
  expect(client.submitInternalCategoryOwnerReview).not.toHaveBeenCalled();
});

test('readback mismatch or changed session after prepare never dispatches', async () => {
  const first = setup();
  first.journal.pending.mockResolvedValueOnce(null)
    .mockResolvedValueOnce({...pending, requestId: uid(7)});
  await expect(first.coordinator.submit(submission)).rejects.toThrow();
  expect(first.client.submitInternalCategoryOwnerReview).not.toHaveBeenCalled();
  const second = setup();
  const mutable = {...session};
  second.journal.prepare.mockImplementationOnce(async () => {
    mutable.accessToken = 'new-session'; return pending;
  });
  await expect(second.coordinator.submit({...submission, session: mutable})).rejects.toThrow();
  expect(second.coordinator.isBlocked()).toBe(true);
  expect(second.client.submitInternalCategoryOwnerReview).not.toHaveBeenCalled();
});

test('foreground invalidation during preparation or recovery prevents dispatch or observation', async () => {
  const first = setup();
  first.journal.prepare.mockImplementationOnce(async () => {
    first.deps.isCurrent.mockReturnValue(false); return pending;
  });
  await expect(first.coordinator.submit(submission)).rejects.toThrow();
  expect(first.client.submitInternalCategoryOwnerReview).not.toHaveBeenCalled();
  const second = setup();
  await second.coordinator.submit(submission);
  second.client.getOwnInternalCategoryReviewReceipt.mockImplementationOnce(async () => {
    second.deps.isCurrent.mockReturnValue(false); return review;
  });
  await expect(second.coordinator.recover(input)).rejects.toThrow();
  expect(second.journal.observe).not.toHaveBeenCalled();
  expect(second.coordinator.isBlocked()).toBe(true);
});

test.each([
  {...review, requestId: uid(7)}, {...review, merchantId: uid(7)},
  {...review, storeId: uid(7)}, {...review, categoryId: uid(7)},
  {...review, version: '2'}, {...review, decision: 'READY_FOR_FURTHER_VERIFICATION'},
  {...review, status: 'APPROVED'}, {...review, recordedAt: 'invalid'},
  {...review, recordedAt: '2026-02-30T12:00:00Z'},
  {...review, recordedAt: '2026-12-08T24:00:00Z'},
  {...review, recordedAt: '2026-12-08'},
  {...review, approved: true},
])('nonmatching GET cannot observe a durable intent %#', async evidence => {
  const {client, journal, coordinator} = setup();
  await coordinator.submit(submission);
  client.getOwnInternalCategoryReviewReceipt.mockResolvedValueOnce(evidence);
  await expect(coordinator.recover(input)).rejects.toThrow();
  expect(journal.observe).not.toHaveBeenCalled();
  expect(coordinator.isBlocked()).toBe(true);
  expect(client.submitInternalCategoryOwnerReview).toHaveBeenCalledTimes(1);
});

test.each(['2026-02-30T12:00:00Z', '2026-12-08T24:00:00Z', '2026-12-08'])(
  'invalid POST evidence %s keeps the original obligation and denies resend', async recordedAt => {
    const {client, journal, coordinator} = setup();
    client.submitInternalCategoryOwnerReview.mockResolvedValueOnce({
      review: {...review, recordedAt}, replayed: false,
    });
    await expect(coordinator.submit(submission)).rejects.toThrow();
    expect(coordinator.isBlocked()).toBe(true);
    expect(journal.observe).not.toHaveBeenCalled();
    await expect(coordinator.submit(submission)).rejects.toThrow();
    expect(client.submitInternalCategoryOwnerReview).toHaveBeenCalledTimes(1);
    await expect(coordinator.recover(input)).resolves.toEqual(review);
    expect(journal.observe).toHaveBeenCalledWith(scope, pending);
  },
);

test('successful GET is insufficient if fresh OWNER context is revoked before observing', async () => {
  const {client, journal, coordinator} = setup();
  await coordinator.submit(submission);
  client.context.mockResolvedValueOnce(session.context)
    .mockResolvedValueOnce({...session.context, merchants: []});
  await expect(coordinator.recover(input)).rejects.toThrow();
  expect(journal.observe).not.toHaveBeenCalled();
  expect(coordinator.isBlocked()).toBe(true);
});

test('failed observation or remaining local intent cannot unlock the coordinator', async () => {
  const {client, journal, coordinator} = setup();
  await coordinator.submit(submission);
  journal.observe.mockRejectedValueOnce(new Error('unreadable'));
  await expect(coordinator.recover(input)).rejects.toThrow();
  expect(coordinator.isBlocked()).toBe(true);
  journal.observe.mockResolvedValueOnce(undefined);
  await expect(coordinator.recover(input)).rejects.toThrow();
  expect(coordinator.isBlocked()).toBe(true);
  expect(client.submitInternalCategoryOwnerReview).toHaveBeenCalledTimes(1);
});

test('blocked coordinator rejects scope switch; empty restart does not access network receipt', async () => {
  const {client, journal, coordinator} = setup();
  await expect(coordinator.recover(input)).resolves.toBeNull();
  expect(client.getOwnInternalCategoryReviewReceipt).not.toHaveBeenCalled();
  await coordinator.submit(submission);
  await expect(coordinator.recover({...input, baseUrl: 'https://other.example.test'}))
    .rejects.toThrow();
  expect(journal.observe).not.toHaveBeenCalled();
  expect(coordinator.isBlocked()).toBe(true);
});

test('changing caller target during version read cannot replace the confirmed decision', async () => {
  const {client, journal, coordinator} = setup();
  const mutable: {categoryId: string; expectedVersion: string; decision: CategoryReviewTarget['decision']} = {...target};
  client.listInternalCategoryOwnerReviews.mockImplementationOnce(async () => {
    mutable.decision = 'READY_FOR_FURTHER_VERIFICATION';
    return emptyPage;
  });
  await expect(coordinator.submit({...submission, target: mutable}))
    .resolves.toEqual({review, replayed: false});
  expect(journal.prepare).toHaveBeenCalledWith(scope, target);
  expect(client.submitInternalCategoryOwnerReview).toHaveBeenCalledWith(query);
});

test.each([401, 403, 404, 409, 500, 'timeout', 'offline'])(
  'preflight denial %s never creates durable intent or sends review', async reason => {
    const {client, journal, coordinator} = setup();
    client.getInternalCategoryReviewReadiness.mockRejectedValueOnce(new Error(String(reason)));
    await expect(coordinator.submit(submission)).rejects.toThrow();
    expect(client.getInternalCategoryReviewReadiness).toHaveBeenCalledTimes(1);
    expect(journal.prepare).not.toHaveBeenCalled();
    expect(client.submitInternalCategoryOwnerReview).not.toHaveBeenCalled();
    expect(journal.observe).not.toHaveBeenCalled();
    expect(coordinator.isBlocked()).toBe(false);
  },
);

test.each([
  null, {...readiness, merchantId: uid(7)}, {...readiness, storeId: uid(7)},
  {...readiness, categoryId: uid(7)}, {...readiness, expectedVersion: '1'},
  {...readiness, expectedVersion: '00'}, {...readiness, expectedVersion: 0},
  {...readiness, status: 'APPROVED'}, {...readiness, eligible: true},
])('malformed or changed preflight cannot prepare a request %#', async response => {
  const {client, journal, coordinator} = setup();
  client.getInternalCategoryReviewReadiness.mockResolvedValueOnce(response);
  await expect(coordinator.submit(submission)).rejects.toThrow();
  expect(journal.prepare).not.toHaveBeenCalled();
  expect(client.submitInternalCategoryOwnerReview).not.toHaveBeenCalled();
  expect(coordinator.isBlocked()).toBe(false);
});

test('foreground invalidation while checking independent owner stops before preparation', async () => {
  const {client, journal, deps, coordinator} = setup();
  client.getInternalCategoryReviewReadiness.mockImplementationOnce(async () => {
    deps.isCurrent.mockReturnValue(false);
    return readiness;
  });
  await expect(coordinator.submit(submission)).rejects.toThrow();
  expect(journal.prepare).not.toHaveBeenCalled();
  expect(client.submitInternalCategoryOwnerReview).not.toHaveBeenCalled();
  expect(coordinator.isBlocked()).toBe(false);
});

test('preflight still checks the originally confirmed target after caller changes it', async () => {
  const {client, journal, coordinator} = setup();
  const mutable = {...target};
  client.getInternalCategoryReviewReadiness.mockImplementationOnce(async () => {
    mutable.expectedVersion = '1';
    mutable.decision = 'READY_FOR_FURTHER_VERIFICATION';
    return readiness;
  });
  await expect(coordinator.submit({...submission, target: mutable}))
    .resolves.toEqual({review, replayed: false});
  expect(journal.prepare).toHaveBeenCalledWith(scope, target);
  expect(client.submitInternalCategoryOwnerReview).toHaveBeenCalledWith(query);
});

test('recovery never requires new-submission readiness or creates another intent', async () => {
  const {client, journal, coordinator} = setup();
  await coordinator.submit(submission);
  client.getInternalCategoryReviewReadiness.mockRejectedValue(new Error('unavailable'));
  await expect(coordinator.recover(input)).resolves.toEqual(review);
  expect(client.getInternalCategoryReviewReadiness).toHaveBeenCalledTimes(1);
  expect(journal.prepare).toHaveBeenCalledTimes(1);
  expect(client.submitInternalCategoryOwnerReview).toHaveBeenCalledTimes(1);
  expect(journal.observe).toHaveBeenCalledTimes(1);
});
