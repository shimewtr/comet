import * as fc from 'fast-check';
import { describe, expect, it } from 'vitest';
import { COMMENT_COLORS, COMMENT_SIZE_OPTIONS } from '../constants/index.js';
import { WebSocketMessageType } from '../types/index.js';
import {
  isAllowedStampImageUrl,
  MAX_ROOM_NAME_LENGTH,
  normalizeRoomName,
  sanitizeCommentStyle,
} from './validation.js';
import { parseIncomingWebSocketMessage } from './websocket.js';

/**
 * 外部入力を受ける関数が、どんな入力でも守るべき性質を乱数入力で確かめる。
 * 個別の例はvalidation.test.ts・websocket.test.tsに置く。
 */
describe('properties of untrusted-input handling', () => {
  const messageTypes: string[] = Object.values(WebSocketMessageType);

  it('never throws on arbitrary message bodies and only yields known types', async () => {
    const body = fc.oneof(
      fc.string(),
      fc.json(),
      fc
        .record({
          type: fc.oneof(fc.constantFrom(...messageTypes), fc.string()),
          payload: fc.jsonValue(),
          timestamp: fc.jsonValue(),
          roomId: fc.jsonValue(),
        })
        .map((message) => JSON.stringify(message))
    );
    await fc.assert(
      fc.property(body, (value) => {
        const message = parseIncomingWebSocketMessage(value);
        if (message === null) return;
        expect(messageTypes).toContain(message.type);
        if ('timestamp' in message) {
          expect(typeof message.timestamp).toBe('number');
        }
        if ('roomId' in message) expect(typeof message.roomId).toBe('string');
      })
    );
  });

  it('always sanitizes a comment style into renderable values', async () => {
    const colors: string[] = Object.values(COMMENT_COLORS);
    const sizes: string[] = [...COMMENT_SIZE_OPTIONS];
    await fc.assert(
      fc.property(fc.anything(), (input) => {
        const style = sanitizeCommentStyle(input);
        expect(colors).toContain(style.color);
        expect(sizes).toContain(style.size);
        expect(style.speed).toBeGreaterThanOrEqual(1);
        expect(style.speed).toBeLessThanOrEqual(10);
        expect(['none', 'blink', 'bounce', 'shake']).toContain(style.animation);
        expect(sanitizeCommentStyle(style)).toEqual(style);
      })
    );
  });

  it('normalizes room names to a bounded, printable, stable value', async () => {
    await fc.assert(
      fc.property(fc.anything(), (input) => {
        const name = normalizeRoomName(input);
        if (name === null) return;
        expect(name.length).toBeGreaterThan(0);
        expect(name.length).toBeLessThanOrEqual(MAX_ROOM_NAME_LENGTH);
        expect(name).toBe(name.trim());
        expect(
          [...name].every((char) => {
            const code = char.charCodeAt(0);
            return code > 0x1f && code !== 0x7f;
          })
        ).toBe(true);
        expect(normalizeRoomName(name)).toBe(name);
      })
    );
  });

  it('only allows stamp images served over https from the CDN', async () => {
    const url = fc.oneof(
      fc.string(),
      fc.webUrl(),
      fc.webUrl().map((value) => `${value}.cloudfront.net`)
    );
    await fc.assert(
      fc.property(url, (value) => {
        if (!isAllowedStampImageUrl(value)) return;
        const parsed = new URL(value);
        expect(parsed.protocol).toBe('https:');
        expect(parsed.hostname.endsWith('.cloudfront.net')).toBe(true);
      })
    );
  });
});
