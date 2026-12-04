import { describe, expect, it } from 'vitest';
import {
  canTransitionDevTodo,
  DEV_TODO_EVENT_TYPES,
  DEV_TODO_PRIORITIES,
  DEV_TODO_STATUSES,
  DEV_TODO_TRANSITIONS,
  DEV_TODO_TYPES,
  devTodoCreateSchema,
  devTodoListQuerySchema,
  devTodoSpawnBugSchema,
  devTodoTransitionSchema,
  devTodoUpdateSchema,
} from './dev-todos';

describe('dev-todos constants and transitions', () => {
  it('defines expected enums', () => {
    expect(DEV_TODO_TYPES).toEqual(['feature', 'bug']);
    expect(DEV_TODO_STATUSES).toEqual(['draft', 'reported', 'processing', 'development', 'published']);
    expect(DEV_TODO_PRIORITIES).toEqual(['low', 'medium', 'high', 'critical']);
    expect(DEV_TODO_EVENT_TYPES).toEqual([
      'created',
      'status_changed',
      'bug_spawned',
      'comment_added',
      'attachment_added',
    ]);
  });

  it('validates allowed and disallowed status transitions', () => {
    expect(canTransitionDevTodo('reported', 'processing')).toBe(true);
    expect(canTransitionDevTodo('draft', 'published')).toBe(true);
    expect(canTransitionDevTodo('published', 'development')).toBe(true);
    expect(canTransitionDevTodo('draft', 'reported')).toBe(true);
    expect(canTransitionDevTodo('reported', 'draft')).toBe(true);
    expect(canTransitionDevTodo('processing', 'development')).toBe(true);
    expect(canTransitionDevTodo('processing', 'reported')).toBe(true);
    expect(canTransitionDevTodo('development', 'published')).toBe(true);
    expect(canTransitionDevTodo('development', 'processing')).toBe(true);
    expect(canTransitionDevTodo('draft', 'draft')).toBe(false);
    expect(DEV_TODO_TRANSITIONS.published).toEqual(['development']);
  });
});

describe('devTodoCreateSchema', () => {
  it('defaults priority to medium and initialStatus to reported', () => {
    const parsed = devTodoCreateSchema.parse({
      title: 'إضافة تتبع التطوير',
      type: 'feature',
    });
    expect(parsed.priority).toBe('medium');
    expect(parsed.initialStatus).toBe('reported');
  });

  it('accepts draft as initialStatus and nullable description', () => {
    const parsed = devTodoCreateSchema.parse({
      title: 'ميزة قيد التحضير',
      description: null,
      type: 'bug',
      priority: 'critical',
      initialStatus: 'draft',
    });
    expect(parsed.initialStatus).toBe('draft');
    expect(parsed.description).toBeNull();
  });

  it('rejects title shorter than 3 characters', () => {
    expect(() =>
      devTodoCreateSchema.parse({
        title: 'ab',
        type: 'feature',
      }),
    ).toThrow();
  });

  it('rejects invalid initialStatus such as uppercase or spaces', () => {
    expect(() =>
      devTodoCreateSchema.parse({
        title: 'ميزة جديدة',
        type: 'feature',
        initialStatus: 'INVALID STATUS!',
      }),
    ).toThrow();
  });
});

describe('devTodoUpdateSchema', () => {
  it('allows partial updates', () => {
    const parsed = devTodoUpdateSchema.parse({ priority: 'high' });
    expect(parsed.priority).toBe('high');
  });

  it('rejects title shorter than 3 characters when provided', () => {
    expect(() => devTodoUpdateSchema.parse({ title: 'hi' })).toThrow();
  });
});

describe('devTodoTransitionSchema', () => {
  it('accepts valid target status with optional note', () => {
    const parsed = devTodoTransitionSchema.parse({
      toStatus: 'processing',
      note: 'بدء المراجعة',
    });
    expect(parsed.toStatus).toBe('processing');
    expect(parsed.note).toBe('بدء المراجعة');
  });

  it('rejects invalid target status key', () => {
    expect(() =>
      devTodoTransitionSchema.parse({
        toStatus: 'INVALID STATUS!',
      }),
    ).toThrow();
  });
});

describe('devTodoSpawnBugSchema', () => {
  it('defaults priority to high and rejects short title', () => {
    const parsed = devTodoSpawnBugSchema.parse({
      title: 'خطأ في الحفظ',
    });
    expect(parsed.priority).toBe('high');

    expect(() => devTodoSpawnBugSchema.parse({ title: 'no' })).toThrow();
  });
});

describe('devTodoListQuerySchema', () => {
  it('defaults limit to 50 and offset to 0', () => {
    const parsed = devTodoListQuerySchema.parse({});
    expect(parsed.limit).toBe(50);
    expect(parsed.offset).toBe(0);
  });

  it('coerces numeric query parameters', () => {
    const parsed = devTodoListQuerySchema.parse({
      parentTodoId: '12',
      limit: '25',
      offset: '10',
    });
    expect(parsed.parentTodoId).toBe(12);
    expect(parsed.limit).toBe(25);
    expect(parsed.offset).toBe(10);
  });

  it('rejects limit greater than 100', () => {
    expect(() => devTodoListQuerySchema.parse({ limit: 101 })).toThrow();
  });
});
