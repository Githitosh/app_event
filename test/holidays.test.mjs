/* The public holidays of Japan and of the United States, worked out with no network. The days below are
   the two countries' own calendars for those years. */
import test from 'node:test';
import assert from 'node:assert/strict';
import { holidays, holidayOn } from '../src/lib/holidays.mjs';

const days = (y, r, k = 'ja') => Object.entries(holidays(y, r)).sort().map(([d, n]) => `${d.slice(5)} ${n[k]}`);

test("Japan 2026: a day in lieu in May, and the day between two holidays in September", () => {
  assert.deepEqual(days(2026, 'jp'), [
    '01-01 元日', '01-12 成人の日', '02-11 建国記念の日', '02-23 天皇誕生日', '03-20 春分の日', '04-29 昭和の日',
    '05-03 憲法記念日', '05-04 みどりの日', '05-05 こどもの日', '05-06 振替休日', '07-20 海の日', '08-11 山の日',
    '09-21 敬老の日', '09-22 国民の休日', '09-23 秋分の日', '10-12 スポーツの日', '11-03 文化の日', '11-23 勤労感謝の日',
  ]);
  assert.equal(holidayOn('2026-05-06', 'jp').kept, true);
  assert.equal(holidayOn('2026-09-22', 'jp').en, "Citizens' Holiday");
});

test('Japan: the equinoxes, and the Monday after a holiday on a Sunday', () => {
  assert.deepEqual([2025, 2026, 2027, 2028, 2029, 2030].map(y => Object.keys(holidays(y, 'jp')).find(d => holidays(y, 'jp')[d].ja === '春分の日').slice(5)), ['03-20', '03-20', '03-21', '03-20', '03-20', '03-20']);
  assert.deepEqual([2025, 2026, 2027, 2028, 2029, 2030].map(y => Object.keys(holidays(y, 'jp')).find(d => holidays(y, 'jp')[d].ja === '秋分の日').slice(5)), ['09-23', '09-23', '09-23', '09-22', '09-23', '09-23']);
  assert.equal(holidayOn('2027-03-22', 'jp').ja, '振替休日');           // 21 March 2027 is a Sunday
  assert.equal(holidayOn('2025-02-24', 'jp').ja, '振替休日');           // 23 February 2025 is a Sunday
  assert.equal(holidayOn('2025-05-06', 'jp').ja, '振替休日');           // 4 May 2025 is a Sunday; the 5th is a holiday already
  assert.equal(holidayOn('2025-11-24', 'jp').ja, '振替休日');
  assert.equal(holidayOn('2026-12-23', 'jp'), null);                    // the former Emperor's birthday is no holiday now
});

test('Japan 2020 and 2021: the three holidays moved for the Olympic Games', () => {
  assert.deepEqual(['2020-07-23', '2020-07-24', '2020-08-10'].map(d => holidayOn(d, 'jp').ja), ['海の日', 'スポーツの日', '山の日']);
  assert.deepEqual(['2021-07-22', '2021-07-23', '2021-08-08', '2021-08-09'].map(d => holidayOn(d, 'jp').ja), ['海の日', 'スポーツの日', '山の日', '振替休日']);
  assert.equal(holidayOn('2021-10-11', 'jp'), null);
});

test('the United States 2026: the eleven federal holidays, the Fourth of July kept on the Friday', () => {
  assert.deepEqual(days(2026, 'us', 'en'), [
    "01-01 New Year's Day", '01-19 Martin Luther King Jr. Day', "02-16 Presidents' Day", '05-25 Memorial Day', '06-19 Juneteenth',
    '07-03 Independence Day (observed)', '07-04 Independence Day', '09-07 Labor Day', '10-12 Columbus Day', '11-11 Veterans Day',
    '11-26 Thanksgiving Day', '12-25 Christmas Day',
  ]);
});

test('the United States: a holiday on a Sunday is kept on the Monday; New Year on a Saturday, on the last day of the year before', () => {
  assert.equal(holidayOn('2027-07-05', 'us').en, 'Independence Day (observed)');
  assert.equal(holidayOn('2027-12-24', 'us').en, 'Christmas Day (observed)');
  assert.equal(holidayOn('2027-12-31', 'us').en, "New Year's Day (observed)");   // 1 January 2028 is a Saturday
  assert.equal(holidayOn('2028-01-01', 'us').en, "New Year's Day");
  assert.equal(holidayOn('2027-05-31', 'us').en, 'Memorial Day');                 // the last Monday of May
  assert.equal(holidayOn('2028-11-23', 'us').en, 'Thanksgiving Day');             // the fourth Thursday
});

test('each calendar has its own days, in both languages, with a short name for the small squares', () => {
  assert.equal(holidayOn('2026-07-04', 'jp'), null);
  assert.equal(holidayOn('2026-11-03', 'us'), null);
  assert.equal(holidayOn('2026-11-26', 'us').ja, '感謝祭');
  assert.equal(holidayOn('2026-11-23', 'jp').en, 'Labor Thanksgiving Day');
  for (const r of ['jp', 'us']) for (const n of Object.values(holidays(2026, r))) {
    assert.ok(n.ja && n.en && n.jaShort && n.enShort);
    assert.ok([...n.jaShort].length <= 5, n.jaShort);
    assert.ok(n.enShort.length <= 13, n.enShort);
  }
  assert.deepEqual(holidays(2026, 'none'), {});
});
