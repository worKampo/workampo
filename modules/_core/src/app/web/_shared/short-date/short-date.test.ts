import { expect, it } from 'vitest'
import {
  daysAgo,
  exactDateTime,
  longDay,
  mediumDate,
  nearDay,
  shortDateTime,
  timeAgo,
} from './short-date'

// Ticket #462. Local dates: the texts are in the time zone of whoever looks.
const NOW = new Date(2026, 11, 13, 12, 0, 0)
const short = (date: Date, language = 'es') => shortDateTime(date, { language, now: NOW })

it('#462 today and yesterday by name, with the time', () => {
  expect(short(new Date(2026, 11, 13, 10, 42))).toBe('Hoy, 10:42')
  expect(short(new Date(2026, 11, 12, 9, 30))).toBe('Ayer, 09:30')
  expect(short(new Date(2026, 11, 12, 9, 30), 'ca')).toBe('Ahir, 09:30')
  expect(short(new Date(2026, 11, 12, 9, 30), 'en')).toBe('Yesterday, 09:30 AM')
})

it('#462 yesterday is the day before, not the last 24 hours', () => {
  expect(short(new Date(2026, 11, 12, 0, 1))).toBe('Ayer, 00:01')
  expect(short(new Date(2026, 11, 11, 23, 59))).toBe('11 dic, 23:59')
})

it('#462 the year only when it is another one', () => {
  expect(short(new Date(2026, 9, 8, 18, 22))).toBe('8 oct, 18:22')
  expect(short(new Date(2025, 11, 31, 8, 5))).toBe('31 dic 2025, 08:05')
})

it('#462 the exact date says the year and the seconds', () => {
  expect(exactDateTime(new Date(2026, 11, 13, 10, 42, 18), 'es')).toBe('13 dic 2026, 10:42:18')
})

it('#596 the time gone by, in its largest whole unit', () => {
  const ago = (date: Date, language = 'es') => timeAgo(date, { language, now: NOW })

  expect(ago(new Date(2026, 11, 13, 11, 59, 40))).toBe('Hace 0 minutos')
  expect(ago(new Date(2026, 11, 13, 11, 15))).toBe('Hace 45 minutos')
  expect(ago(new Date(2026, 11, 13, 9, 30))).toBe('Hace 2 horas')
  expect(ago(new Date(2026, 11, 10, 11, 0))).toBe('Hace 3 días')
  expect(ago(new Date(2025, 5, 1), 'en')).toBe('1 year ago')
  // The clock of whoever looks may be behind.
  expect(ago(new Date(2026, 11, 13, 12, 5))).toBe('Hace 0 minutos')
})

it('#410 the day alone always says its year', () => {
  expect(mediumDate(new Date(2026, 2, 2, 1, 0), 'es')).toBe('2 mar 2026')
})

it('#770 today in full, in the language of the app', () => {
  const today = new Date(2026, 11, 14, 0, 5)

  expect(longDay(today, 'es')).toBe('Lunes, 14 de diciembre')
  expect(longDay(today, 'ca')).toBe('Dilluns, 14 de desembre')
  expect(longDay(today, 'en')).toBe('Monday, December 14')
})

it('#412 a day close to today, in words and with its date', () => {
  const near = (date: Date, language = 'es') => nearDay(date, { language, now: NOW })

  expect(near(new Date(2026, 11, 14, 12, 0))).toBe('mañana, 14 dic')
  expect(near(new Date(2026, 11, 14, 12, 0), 'en')).toBe('tomorrow, Dec 14')
})

it('#412 with less than a day left it says the time too', () => {
  const near = (date: Date) => nearDay(date, { language: 'es', now: NOW })

  expect(near(new Date(2026, 11, 13, 23, 0))).toBe('hoy, 13 dic, 23:00')
  expect(near(new Date(2026, 11, 14, 11, 59))).toBe('mañana, 14 dic, 11:59')
})

it('#412 a day close to today says its year when it is another one', () => {
  const now = new Date(2026, 11, 31, 12, 0)

  expect(nearDay(new Date(2027, 0, 1, 12, 0), { language: 'es', now })).toBe('mañana, 1 ene 2027')
})

it('#829 the day something happened, inside a phrase', () => {
  const day = (date: Date, language = 'es') => daysAgo(date, { language, now: NOW })

  expect(day(new Date(2026, 11, 13, 0, 5))).toBe('hoy')
  expect(day(new Date(2026, 11, 12, 23, 59))).toBe('ayer')
  expect(day(new Date(2026, 11, 10, 12, 0), 'en')).toBe('3 days ago')
  // A clock a little behind the server's.
  expect(day(new Date(2026, 11, 14, 0, 1))).toBe('hoy')
})

it('#411 inside a phrase, in lower case and «ahora» in its first minute', () => {
  const inside = (date: Date) => timeAgo(date, { language: 'es', now: NOW, inside: true })

  expect(inside(new Date(2026, 11, 13, 11, 59, 40))).toBe('ahora')
  expect(inside(new Date(2026, 11, 13, 11, 58, 0))).toBe('hace 2 minutos')
})
