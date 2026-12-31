// src/lib/pipeline/http.test.ts
import { describe, expect, it, vi } from 'vitest';
import { z } from 'zod';

vi.mock('@/lib/auth/session', () => ({ getUserId: vi.fn(async () => 'user-1') }));

import { CrosscheckRequestSchema, ExtractRequestSchema } from '@/lib/contracts/schemas';
import { MAX_BODY_CHARS, parseBody } from './http';

const post = (body: string) => new Request('http://localhost/api/x', { method: 'POST', body });

describe('parseBody', () => {
  const schema = z.object({ note: z.string() });
  const bodyOf = (length: number) => {
    const empty = JSON.stringify({ note: '' });
    return JSON.stringify({ note: 'a'.repeat(length - empty.length) });
  };

  it('accepts a body at the size limit', async () => {
    expect((await parseBody(post(bodyOf(MAX_BODY_CHARS)), schema)).ok).toBe(true);
  });

  it('refuses a body over the size limit', async () => {
    const parsed = await parseBody(post(bodyOf(MAX_BODY_CHARS + 1)), schema);
    expect(parsed.ok).toBe(false);
    if (parsed.ok) return;
    expect(parsed.response.status).toBe(400);
    expect((await parsed.response.json()).error.message).toBe('Request body is too large');
  });

  it('still refuses invalid JSON', async () => {
    const parsed = await parseBody(post('{'), schema);
    expect(parsed.ok).toBe(false);
  });
});

describe('docIds', () => {
  const four = ['mgmt-pres', 'contracts', 'cap-table', 'options'];

  it('accepts the four documents of a deal', () => {
    expect(ExtractRequestSchema.safeParse({ runId: 'r', docIds: four }).success).toBe(true);
  });

  it('refuses the same documents repeated', () => {
    const docIds = [...four, 'contracts'];
    expect(ExtractRequestSchema.safeParse({ runId: 'r', docIds }).success).toBe(false);
    expect(CrosscheckRequestSchema.shape.docIds.safeParse(docIds).success).toBe(false);
  });
});
