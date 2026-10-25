import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { apiFetch } from '../api/client';

describe('apiFetch client', () => {
  const originalFetch = globalThis.fetch;

  beforeEach(() => {
    localStorage.clear();
    globalThis.fetch = vi.fn();
  });

  afterEach(() => {
    globalThis.fetch = originalFetch;
    vi.restoreAllMocks();
  });

  it('makes a GET request without Authorization header when no token in localStorage', async () => {
    globalThis.fetch.mockResolvedValueOnce({
      ok: true,
      status: 200,
      text: () => Promise.resolve(JSON.stringify({ data: 'success' }))
    });

    const result = await apiFetch('/decks');
    expect(result).toEqual({ data: 'success' });
    expect(globalThis.fetch).toHaveBeenCalledWith('/api/decks', {
      headers: {
        'Content-Type': 'application/json'
      }
    });
  });

  it('includes Authorization Bearer header when token is present in localStorage', async () => {
    localStorage.setItem('token', 'my-jwt-token');
    globalThis.fetch.mockResolvedValueOnce({
      ok: true,
      status: 200,
      text: () => Promise.resolve(JSON.stringify([{ id: 1, name: 'Collection 1' }]))
    });

    const result = await apiFetch('/collections');
    expect(result).toEqual([{ id: 1, name: 'Collection 1' }]);
    expect(globalThis.fetch).toHaveBeenCalledWith('/api/collections', {
      headers: {
        'Content-Type': 'application/json',
        Authorization: 'Bearer my-jwt-token'
      }
    });
  });

  it('merges custom options and headers properly', async () => {
    localStorage.setItem('token', 'abc-123');
    globalThis.fetch.mockResolvedValueOnce({
      ok: true,
      status: 201,
      text: () => Promise.resolve(JSON.stringify({ id: 42 }))
    });

    const result = await apiFetch('/decks', {
      method: 'POST',
      headers: { 'X-Custom-Header': 'custom-val' },
      body: JSON.stringify({ title: 'New Deck' })
    });

    expect(result).toEqual({ id: 42 });
    expect(globalThis.fetch).toHaveBeenCalledWith('/api/decks', {
      method: 'POST',
      body: JSON.stringify({ title: 'New Deck' }),
      headers: {
        'Content-Type': 'application/json',
        Authorization: 'Bearer abc-123',
        'X-Custom-Header': 'custom-val'
      }
    });
  });

  it('handles 204 No Content or empty response body by returning empty object', async () => {
    globalThis.fetch.mockResolvedValueOnce({
      ok: true,
      status: 204,
      text: () => Promise.resolve('')
    });

    const result = await apiFetch('/decks/10', { method: 'DELETE' });
    expect(result).toEqual({});
  });

  it('throws error with server JSON message when response is not ok', async () => {
    globalThis.fetch.mockResolvedValueOnce({
      ok: false,
      status: 400,
      text: () => Promise.resolve(JSON.stringify({ message: 'Deck title is required' }))
    });

    await expect(apiFetch('/decks', { method: 'POST' })).rejects.toThrow('Deck title is required');
  });

  it('throws fallback status error when response is non-JSON error text', async () => {
    globalThis.fetch.mockResolvedValueOnce({
      ok: false,
      status: 500,
      text: () => Promise.resolve('Internal Server Error')
    });

    await expect(apiFetch('/study')).rejects.toThrow('API error: 500');
  });

  it('throws fallback status error when response.text() rejects on error response', async () => {
    globalThis.fetch.mockResolvedValueOnce({
      ok: false,
      status: 401,
      text: () => Promise.reject(new Error('Stream error'))
    });

    await expect(apiFetch('/auth/me')).rejects.toThrow('API error: 401');
  });

  it('throws fallback status error when error body is empty', async () => {
    globalThis.fetch.mockResolvedValueOnce({
      ok: false,
      status: 403,
      text: () => Promise.resolve('')
    });

    await expect(apiFetch('/collection-shares/1')).rejects.toThrow('API error: 403');
  });
});
