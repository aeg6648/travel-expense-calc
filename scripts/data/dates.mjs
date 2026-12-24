// The days the collection asks about. For a refresh, move them here first, then
// look at SPECIAL, SHOWN and WINTER in build-fares.mjs: those are the holidays.

/** First departure day of the fare calendars. The server answers 180 days at a time. */
export const FIRST_DAY = '2026-12-25';
export const SECOND_HALF = '2027-06-23';
/** One ordinary Tuesday: every flight of the day is looked up, and most hotel rates. */
export const SEARCH_DAY = '2027-03-09';
/** Friday to Monday, twice, for what a weekend adds to a room: one alone may be that of a marathon or a fair. */
export const WEEKENDS = { wk: '2027-03-12', wk2: '2027-03-05' };
/** Decides where those two disagree by 15% or more. */
export const THIRD_WEEKEND = '2027-03-19';
/** An ordinary Tuesday to Friday in every other month, no holiday in Korea or at the destination. */
export const MONTH_DAYS = {
  '01': '2027-01-19', '02': '2027-02-23', '04': '2027-04-20', '05': '2027-05-25', '06': '2027-06-15', '07': '2027-07-20',
  '08': '2027-08-03', '09': '2027-09-07', '10': '2027-10-19', '11': '2027-11-16', '12': '2027-12-07',
};
/** Another ordinary week of each month, for the months far from the middle of the year. */
export const SECOND_WEEK = {
  '01': '2027-01-12', '02': '2027-02-16', '03': '2027-03-16', '04': '2027-04-13', '05': '2027-05-18', '06': '2027-06-22',
  '07': '2027-07-13', '08': '2027-08-24', '09': '2027-09-28', '10': '2027-10-26', '11': '2027-11-09', '12': '2027-12-14',
};
/**
 * Decides where those two weeks are far apart (half as much again): one of them is then a trade fair or a
 * festival, like the chemistry fair in Frankfurt from 14 June 2027 with rates of 3.5 times those of the week after.
 */
export const THIRD_WEEK = {
  '01': '2027-01-26', '02': '2027-02-02', '03': '2027-03-23', '04': '2027-04-06', '05': '2027-05-11', '06': '2027-06-08',
  '07': '2027-07-27', '08': '2027-08-17', '09': '2027-09-14', '10': '2027-10-12', '11': '2027-11-02', '12': '2027-12-21',
};
/** SEARCH_DAY falls into the feast at the end of Ramadan (9 to 12 March 2027): these countries get a second week of March too. */
export const FEAST_IN_MARCH = ['AE', 'TR', 'EG', 'MA', 'MY', 'ID'];
/** Japan in the cherry blossom weeks: March and April are each half with it and half without. */
export const BLOSSOM = { m04: '2027-04-06', x04: '2027-04-20', x03: '2027-03-30' };
