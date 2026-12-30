import assert from 'node:assert/strict';
import { test } from 'node:test';
import type { JourneyFacts, StepRow } from './journey.types';
import { defaultSteps, isAhead, journeyOf, lastDoneStep } from './journey.util';

const AT = new Date('2026-12-30T10:00:00Z');
const STEPS = defaultSteps();
const APPROVAL: StepRow = { code: 'finance_approval', label: 'Finance Approval', position: 65 };
const WITH_APPROVAL = [...STEPS.slice(0, -1), APPROVAL, ...STEPS.slice(-1)];

const lead = (facts: Partial<JourneyFacts> = {}): JourneyFacts => ({
  journeyStage: 'created',
  tickedSteps: [],
  appointments: [],
  firstContactAt: null,
  firstBookingAt: null,
  firstVisitAt: null,
  firstDriveAt: null,
  firstQuoteAt: null,
  soldAt: null,
  ...facts,
});

/** ✓ done, – skipped, o pending. */
const line = (facts: Partial<JourneyFacts>, steps = STEPS): string =>
  journeyOf(lead(facts), steps)
    .map(({ state }) => ({ done: '✓', skipped: '–', pending: 'o' })[state])
    .join('');

void test('a new lead has only Created', () => {
  assert.equal(line({}), '✓oooooo');
});

void test('a visit without an appointment ticks Appt. and Visit', () => {
  assert.equal(line({ journeyStage: 'visit', firstVisitAt: AT }), '✓–✓✓ooo');
  assert.equal(line({ journeyStage: 'test_drive', firstDriveAt: AT }), '✓–✓✓✓oo');
});

void test('a stage without its work gives no tick', () => {
  assert.equal(line({ journeyStage: 'visit' }), '✓–––ooo');
});

void test('a cancelled appointment or a no-show loses its tick until it is booked again', () => {
  const booked = { journeyStage: 'appointment', firstContactAt: AT, firstBookingAt: AT };
  assert.equal(line({ ...booked, appointments: [{ status: 'booked' }] }), '✓✓✓oooo');
  assert.equal(line({ ...booked, appointments: [{ status: 'cancelled' }] }), '✓✓ooooo');
  assert.equal(line({ ...booked, appointments: [{ status: 'no_show' }] }), '✓✓ooooo');
  const again = [{ status: 'no_show' }, { status: 'confirmed' }];
  assert.equal(line({ ...booked, appointments: again }), '✓✓✓oooo');
});

void test('an appointment the customer came to stays ticked', () => {
  const appointments = [{ status: 'completed' }];
  assert.equal(line({ journeyStage: 'visit', firstVisitAt: AT, appointments }), '✓–✓✓ooo');
});

void test('a step of the dealership is ticked by hand and shows in its place', () => {
  const facts = { journeyStage: 'numbers', firstQuoteAt: AT };
  assert.equal(line(facts, WITH_APPROVAL), '✓––––✓oo');
  const ticked = { ...facts, journeyStage: APPROVAL.code, tickedSteps: [APPROVAL.code] };
  assert.equal(line(ticked, WITH_APPROVAL), '✓––––✓✓o');
  const items = journeyOf(lead(ticked), WITH_APPROVAL);
  assert.deepEqual(
    items.filter(({ isManual }) => isManual).map(({ code }) => code),
    [APPROVAL.code],
  );
});

void test('undoing a step goes back to the last work', () => {
  assert.equal(lastDoneStep(lead({ firstVisitAt: AT }), WITH_APPROVAL), 'visit');
  assert.equal(lastDoneStep(lead(), WITH_APPROVAL), 'created');
});

void test('the order of the dealership decides what is ahead', () => {
  assert.equal(isAhead(STEPS, 'visit', 'appointment'), true);
  assert.equal(isAhead(STEPS, 'appointment', 'visit'), false);
  assert.equal(isAhead([...STEPS].reverse(), 'appointment', 'visit'), true);
});
