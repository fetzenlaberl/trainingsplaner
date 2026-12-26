import { expect, it } from 'vitest'
import { pdfText } from './pdfText'

it('keeps what the PDF font knows and takes the accent off the rest', () => {
  expect(pdfText('Goran Petrović-Đurić')).toBe('Goran Petrovic-Duric')
  expect(pdfText('Müller Šarić Žižek Łukasz Yıldız Çelik – 5 % …')).toBe('Müller Šaric Žižek Lukasz Yildiz Çelik – 5 % …')
  expect(pdfText('Mu\u0308ller')).toBe('Müller')
  expect(pdfText('Иван')).toBe('????')
})
