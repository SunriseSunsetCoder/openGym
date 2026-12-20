import { test } from 'node:test';
import assert from 'node:assert/strict';
import { parseIcs, travelDaysOf, eventDays, icsUrlOf } from '../travel-calendar.js';
import { coachBlocked } from '../coach/routes.js';

const ics = [
  'BEGIN:VCALENDAR',
  'BEGIN:VEVENT', 'SUMMARY:Flight to San Diego', 'DTSTART:20270111T140000Z', 'DTEND:20270111T190000Z', 'END:VEVENT',
  'BEGIN:VEVENT', 'SUMMARY:Park Hyatt Aviara', 'DTSTART;VALUE=DATE:20270111', 'DTEND;VALUE=DATE:20270114', 'END:VEVENT',
  'BEGIN:VEVENT', 'SUMMARY:1:1 with team', 'DTSTART:20270115T150000Z', 'DTEND:20270115T153000Z', 'END:VEVENT',
  'BEGIN:VEVENT', 'SUMMARY:Customer visit', 'LOCATION:Hilton Garden Inn\\, Dallas', 'DTSTART;VALUE=DATE:20270120', 'DTEND;VALUE=DATE:20270121', 'END:VEVENT',
  'END:VCALENDAR',
].join('\r\n');

test('parses events', () => assert.equal(parseIcs(ics).length, 4));
test('spans all-day events without their end day', () => {
  assert.deepEqual(eventDays(parseIcs(ics)[1]), ['2027-01-11', '2027-01-12', '2027-01-13']);
});
test('keeps only travel words', () => {
  assert.deepEqual(travelDaysOf(ics, '2027-01-01', '2027-01-31'), ['2027-01-11', '2027-01-12', '2027-01-13', '2027-01-20']);
});
test('reads webcal as https and refuses plain http', () => {
  assert.equal(icsUrlOf('webcal://calendar.google.com/x.ics').protocol, 'https:');
  assert.equal(icsUrlOf('http://example.com/x.ics'), null);
});
test('blocks the Coach for listed profiles only', () => {
  assert.equal(coachBlocked('abc', 'abc, def'), true);
  assert.equal(coachBlocked('xyz', 'abc,def'), false);
  assert.equal(coachBlocked('abc', ''), false);
});

import { blockedIdsOf, librarySlice, swapSlice } from '../coach/core/library.js';
test('the Coach library leaves out blocked exercises', () => {
  const S = { blockedEx: { '0043': { on: true, _ts: 1 }, '0025': { _ts: 2 } } };
  assert.deepEqual([...blockedIdsOf(S)], ['0043']);
  const ids = librarySlice(S, [], { keep: ['0043'], max: 5000 }).map(e => e.id);
  assert.equal(ids.includes('0043'), false);
  assert.equal(swapSlice(S, [], '0025', { keep: ['0043'] }).some(e => e.id === '0043'), false);
});
