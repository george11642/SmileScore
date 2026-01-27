# Testing Patterns

**Analysis Date:** 2026-01-26

## Test Framework Status

**No formal test framework detected.** This codebase does not currently have:
- Jest/Vitest configuration
- Test files (*.test.ts, *.spec.ts)
- Test runners configured
- Coverage reports
- Automated test pipeline

## Testing Approach Going Forward

Since the codebase lacks a testing framework, new tests should follow these patterns:

### Framework Recommendation

**Vitest** is recommended for this Next.js + TypeScript codebase:
- Fast, ESM-native, TypeScript-first
- Compatible with Jest syntax (easy migration if needed)
- Native ESM support without babel transpilation
- Excellent IDE integration
- Minimal config for Next.js projects

Alternative: Jest with appropriate Next.js configuration.

## Proposed Test Structure

**Naming Convention:**
- Test files co-located with source: `src/lib/utils.ts` → `src/lib/utils.test.ts`
- Or in `__tests__` directories: `src/lib/__tests__/utils.test.ts`

**Test File Pattern:**
```
web/
├── lib/
│   ├── analysis/
│   │   ├── limits.ts
│   │   └── limits.test.ts          # Test file co-located
│   ├── routines/
│   │   ├── routineHealth.ts
│   │   └── routineHealth.test.ts
│   └── ...
├── app/
│   └── api/
│       ├── analyses/
│       │   ├── create/
│       │   │   ├── route.ts
│       │   │   └── route.test.ts   # API route test
│       │   └── ...
│       └── ...
└── __tests__/
    ├── integration/
    │   └── analysis-workflow.test.ts
    └── fixtures/
        └── test-data.ts
```

## Test Structure Patterns

### Proposed Suite Organization

Based on codebase patterns, tests should follow this structure:

```typescript
import { describe, it, expect, beforeEach, afterEach, vi } from 'vitest';
import { calculateRoutineHealth } from '@/lib/routines/routineHealth';

describe('calculateRoutineHealth', () => {
  let mockSupabase: any;

  beforeEach(() => {
    // Setup mocks before each test
    mockSupabase = {
      from: vi.fn().mockReturnValue({
        select: vi.fn().mockReturnValue({
          eq: vi.fn().mockReturnValue({
            eq: vi.fn().mockReturnValue({
              single: vi.fn().mockResolvedValue({
                data: { /* test data */ }
              })
            })
          })
        })
      })
    };
  });

  afterEach(() => {
    vi.clearAllMocks();
  });

  it('should calculate health score correctly', async () => {
    // Arrange
    const userId = 'test-user-123';
    const routineId = 'routine-456';

    // Act
    const result = await calculateRoutineHealth(userId, routineId);

    // Assert
    expect(result).toBeDefined();
    expect(result?.healthScore).toBeGreaterThanOrEqual(0);
    expect(result?.healthScore).toBeLessThanOrEqual(100);
  });

  it('should return null when routine not found', async () => {
    // Arrange - mockSupabase setup returns null
    mockSupabase.from().select().eq().eq().single.mockResolvedValueOnce({
      data: null
    });

    // Act
    const result = await calculateRoutineHealth('user-123', 'routine-456');

    // Assert
    expect(result).toBeNull();
  });
});
```

## Mocking Patterns

### Supabase Client Mocking

**Pattern for mocking database queries:**

```typescript
// For simple queries
vi.mock('@/lib/supabase/client', () => ({
  createClient: vi.fn(() => ({
    from: vi.fn((table) => ({
      select: vi.fn().mockReturnValue({
        eq: vi.fn().mockReturnValue({
          single: vi.fn().mockResolvedValue({
            data: { id: 'test-id', /* fields */ }
          })
        }),
        order: vi.fn().mockReturnValue({
          limit: vi.fn().mockResolvedValue({
            data: [/* array of items */]
          })
        })
      })
    }))
  }))
}));
```

**Pattern for chained Supabase calls (more realistic):**

```typescript
const mockSupabaseClient = {
  from: vi.fn((table) => {
    if (table === 'analyses') {
      return {
        select: vi.fn().mockReturnValue({
          eq: vi.fn().mockReturnValue({
            order: vi.fn().mockReturnValue({
              limit: vi.fn().mockResolvedValue({
                data: [
                  { id: '1', score: 85, created_at: '2025-01-01' },
                  { id: '2', score: 78, created_at: '2025-01-15' }
                ]
              })
            })
          })
        })
      };
    }
    // ... other tables
  })
};
```

### What to Mock

**DO mock:**
- Supabase client calls (database queries)
- External API calls (OpenAI, Resend, Stripe)
- Environment variables (process.env)
- Date/time (for predictable tests): `vi.useFakeTimers()`
- Random functions: `Math.random = vi.fn(() => 0.5)`

**DON'T mock:**
- Pure utility functions: `normalizeTaskName()`, `areTasksSimilar()`
- Type definitions
- Local helper functions (test alongside main function)
- Business logic functions (test as integration)

### Example: Mocking External Services

```typescript
// Mock OpenAI
vi.mock('@/lib/openai/client', () => ({
  openai: {
    chat: {
      completions: {
        create: vi.fn().mockResolvedValue({
          choices: [
            {
              message: {
                content: JSON.stringify({
                  score: 85,
                  what_looks_good: ['Teeth alignment is excellent'],
                  needs_attention: ['Some plaque buildup'],
                  concerns: [],
                  recommendations: { daily_routines: [], weekly_routines: [] }
                })
              }
            }
          ]
        })
      }
    }
  }
}));

// Mock Resend
vi.mock('@/lib/resend/client', () => ({
  resend: {
    emails: {
      send: vi.fn().mockResolvedValue({ id: 'email-123', error: null })
    }
  }
}));
```

## Fixtures and Test Data

### Test Data Fixtures

**Location:** `web/__tests__/fixtures/` or `web/lib/__tests__/fixtures.ts`

**Pattern:**

```typescript
// fixtures/analysisTestData.ts
export const mockAnalysis = {
  id: 'analysis-123',
  user_id: 'user-456',
  photo_url: 'https://example.com/photo.jpg',
  score: 78,
  summary: {
    what_looks_good: ['Clean teeth'],
    needs_attention: ['Morning flossing'],
    concerns: []
  },
  recommendations: {
    daily_routines: ['Brush twice daily'],
    weekly_routines: ['Deep cleaning']
  },
  created_at: '2025-01-20T10:00:00Z'
};

export const mockRoutineHealth = {
  healthScore: 85,
  effectiveness: 'good',
  insights: ['Your routine is working!'],
  scoreImprovement: 5.2,
  completionRate: 82.5
};

export const mockUser = {
  id: 'user-123',
  email: 'user@example.com',
  name: 'Test User'
};
```

**Usage:**

```typescript
import { mockAnalysis, mockUser } from '@/__tests__/fixtures/analysisTestData';

it('should process user analysis', async () => {
  // Use fixture
  const result = await processAnalysis(mockUser.id, mockAnalysis);
  expect(result).toEqual(mockAnalysis);
});
```

### Factory Pattern for Dynamic Test Data

```typescript
// fixtures/factories.ts
export function createMockAnalysis(overrides = {}) {
  return {
    id: 'analysis-' + Math.random().toString(36).substring(7),
    user_id: 'user-123',
    score: 75,
    summary: {
      what_looks_good: [],
      needs_attention: [],
      concerns: []
    },
    ...overrides
  };
}

export function createMockRoutine(overrides = {}) {
  return {
    id: 'routine-' + Math.random().toString(36).substring(7),
    name: 'Basic Hygiene Routine',
    type: 'basic_hygiene',
    tasks: [],
    ...overrides
  };
}

// Usage in tests
it('should handle multiple analyses', async () => {
  const analyses = [
    createMockAnalysis({ score: 85 }),
    createMockAnalysis({ score: 72 }),
    createMockAnalysis({ score: 91 })
  ];
  // ...
});
```

## Testing Priority Areas

### High Priority (Critical Business Logic)

1. **Analysis Calculation** (`/lib/routines/routineHealth.ts`):
   - Score improvement calculation
   - Completion rate computation
   - Health score weighting

2. **Rate Limiting** (`/lib/redis/client.ts`):
   - Redis sliding window algorithm
   - Fallback behavior when Redis unavailable
   - Token counting and reset calculation

3. **Subscription Checks** (`/lib/subscription/check.ts`):
   - Active subscription validation
   - Tier determination
   - Expiration date checking

4. **API Route Authentication** (`/app/api/analyses/create/route.ts`):
   - Bearer token extraction and validation
   - Cookie-based auth fallback
   - Authorization error handling

### Medium Priority (Important Features)

1. **Routine Merging** (`/lib/routines/taskMerging.ts`):
   - Task deduplication logic
   - Similarity matching for task names

2. **Notification Scheduling** (`/lib/notifications/scheduler.ts`):
   - Notification type matching
   - Scheduling logic

3. **Product Recommendations** (`/lib/products/recommendationEngine.ts`):
   - Recommendation filtering by user profile
   - Product matching logic

### Lower Priority (Utility Functions)

1. **Task Normalization** (`/lib/routines/taskNormalization.ts`):
   - String normalization
   - Similarity calculations

2. **Email Validation** (email routes):
   - Email sending (with mock)
   - Template rendering

## Coverage Goals

**Recommended Targets:**
- Critical path (authentication, analysis): 90%+ coverage
- Business logic (routines, health): 80%+ coverage
- Utilities: 70%+ coverage
- Overall: 75%+ coverage

## CI/CD Integration

**Recommended Setup:**
```bash
# Add to package.json scripts
"test": "vitest",
"test:watch": "vitest --watch",
"test:ui": "vitest --ui",
"test:coverage": "vitest --coverage"

# Run in CI with
npm run test -- --run --coverage
```

**GitHub Actions (recommended):**
```yaml
name: Tests
on: [push, pull_request]
jobs:
  test:
    runs-on: ubuntu-latest
    steps:
      - uses: actions/checkout@v3
      - uses: actions/setup-node@v3
        with:
          node-version: '20'
      - run: npm install
      - run: npm run test -- --run
      - run: npm run test:coverage
```

## Common Testing Scenarios

### Testing Async Functions

```typescript
it('should fetch user data', async () => {
  const result = await checkAnalysisLimit('user-123');
  expect(result.allowed).toBe(true);
  expect(result.limit).toBe(100);
});

// With errors
it('should handle database errors gracefully', async () => {
  mockSupabase.from().select().mockRejectedValueOnce(
    new Error('Database connection failed')
  );
  const result = await checkAnalysisLimit('user-123');
  expect(result.allowed).toBe(true); // Permissive fallback
});
```

### Testing Error Scenarios

```typescript
it('should return 401 for unauthorized requests', async () => {
  const request = new Request('http://localhost/api/test', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' }
    // Missing authorization
  });

  const response = await POST(request);
  expect(response.status).toBe(401);
  const json = await response.json();
  expect(json.error).toBe('Unauthorized');
});
```

### Testing Type Safety

```typescript
// Types are checked at compile time
const health: RoutineHealth = {
  healthScore: 85,
  effectiveness: 'good',
  insights: ['...'],
  // TypeScript error if missing fields or wrong types
};
```

---

*Testing analysis: 2026-01-26*

**Note:** Tests should be implemented incrementally, starting with highest-priority areas. Consider using snapshot testing for complex OpenAI responses.
