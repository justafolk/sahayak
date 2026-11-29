import { describe, expect, it } from 'vitest';
import { maskPii } from './pii.js';

describe('maskPii', () => {
  it('masks 16-digit and 12-digit card numbers with spaces or dashes', () => {
    const res1 = maskPii('My card is 4111 2222 3333 1234');
    expect(res1.maskedText).toBe('My card is •••• •••• •••• 1234');
    expect(res1.maskedCount).toBe(1);
    expect(res1.types).toContain('card_number');

    const res2 = maskPii('Card 5500-1111-2222-9876 par charge laga');
    expect(res2.maskedText).toBe('Card •••• •••• •••• 9876 par charge laga');
    expect(res2.types).toContain('card_number');

    const res3 = maskPii('123456789012');
    expect(res3.maskedText).toBe('•••• •••• •••• 9012');
  });

  it('masks OTP in English, Hindi, and Marathi phrasings', () => {
    const en = maskPii('My OTP is 483921');
    expect(en.maskedText).toBe('My OTP is ••••••');
    expect(en.types).toContain('otp');

    const hi = maskPii('मेरा ओटीपी 483921 है');
    expect(hi.maskedText).toBe('मेरा ओटीपी •••••• है');
    expect(hi.types).toContain('otp');

    const mr = maskPii('माझा ओटीपी ४८३९२१ आहे');
    expect(mr.maskedText).toBe('माझा ओटीपी •••••• आहे');
    expect(mr.types).toContain('otp');

    const hinglish = maskPii('OTP 918273 aaya hai');
    expect(hinglish.maskedText).toBe('OTP •••••• aaya hai');
  });

  it('masks passwords in English, Hindi, and Marathi phrasings', () => {
    const en = maskPii('My password is secret99');
    expect(en.maskedText).toBe('My password is ••••••');
    expect(en.types).toContain('password');

    const hi = maskPii('मेरा पासवर्ड mysecret123 है');
    expect(hi.maskedText).toBe('मेरा पासवर्ड •••••• है');
    expect(hi.types).toContain('password');

    const mr = maskPii('माझा पासवर्ड pune@2025 आहे');
    expect(mr.maskedText).toBe('माझा पासवर्ड •••••• आहे');
  });

  it('leaves non-PII text untouched', () => {
    const clean = maskPii('WiFi nahi chal raha, HX-200 router hai');
    expect(clean.maskedText).toBe('WiFi nahi chal raha, HX-200 router hai');
    expect(clean.maskedCount).toBe(0);
    expect(clean.types).toEqual([]);
  });
});
