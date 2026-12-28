import { describe, test, expect, vi, beforeEach } from 'vitest'
import { render } from '@testing-library/react'
import { ApiProvider } from './ApiProvider'
import { apiVersionMismatchHook } from './apiVersionMismatchHook'
import {
  earningTypeCategoryHook,
  informationRequestEnumHook,
  payrollDeductionAmountHook,
  payrollOffCycleReasonEnumHook,
  payScheduleAssignmentPreviewHook,
  payScheduleCustomNameHook,
  taxRequirementValidationHook,
} from './compatibilityHooks'
import type { SDKHooks } from '@/types/hooks'
import { requireDefined } from '@/test-utils/assertions'

const mockSDKHooksInstance = {
  registerBeforeCreateRequestHook: vi.fn(),
  registerBeforeRequestHook: vi.fn(),
  registerAfterSuccessHook: vi.fn(),
  registerAfterErrorHook: vi.fn(),
}

vi.mock('@gusto/embedded-api/core', () => ({
  GustoEmbeddedCore: vi.fn().mockImplementation(function (config: Record<string, unknown>) {
    return { _options: { hooks: null }, config }
  }),
}))

vi.mock('@gusto/embedded-api/hooks/hooks', () => ({
  SDKHooks: vi.fn().mockImplementation(function () {
    return mockSDKHooksInstance
  }),
}))

vi.mock('@gusto/embedded-api/react-query/_context', () => ({
  GustoEmbeddedProvider: ({ children }: { children: React.ReactNode }) => (
    <div data-testid="gusto-provider">{children}</div>
  ),
}))

describe('ApiProvider', () => {
  beforeEach(() => {
    vi.clearAllMocks()
  })

  test('renders without crashing', () => {
    render(
      <ApiProvider url="https://api.example.com">
        <div>Test child</div>
      </ApiProvider>,
    )
  })

  test('registers hooks with SDK when provided', async () => {
    const { GustoEmbeddedCore } = await import('@gusto/embedded-api/core')

    const mockHooks: SDKHooks = {
      beforeCreateRequest: [{ beforeCreateRequest: vi.fn() }],
      beforeRequest: [{ beforeRequest: vi.fn() }],
      afterSuccess: [{ afterSuccess: vi.fn() }],
      afterError: [{ afterError: vi.fn() }],
    }

    render(
      <ApiProvider url="https://api.example.com" hooks={mockHooks}>
        <div>Test</div>
      </ApiProvider>,
    )

    expect(GustoEmbeddedCore).toHaveBeenCalledWith({
      serverURL: 'https://api.example.com',
    })

    expect(mockSDKHooksInstance.registerBeforeCreateRequestHook).toHaveBeenCalledWith(
      requireDefined(mockHooks.beforeCreateRequest)[0],
    )
    expect(mockSDKHooksInstance.registerBeforeRequestHook).toHaveBeenCalledWith(
      requireDefined(mockHooks.beforeRequest)[0],
    )
    expect(mockSDKHooksInstance.registerAfterSuccessHook).toHaveBeenCalledWith(
      requireDefined(mockHooks.afterSuccess)[0],
    )
    expect(mockSDKHooksInstance.registerAfterErrorHook).toHaveBeenCalledWith(
      requireDefined(mockHooks.afterError)[0],
    )
  })

  test('adds headers to requests when headers provided', () => {
    const headers = { 'X-API-Key': 'test-key', Authorization: 'Bearer token' }

    render(
      <ApiProvider url="https://api.example.com" headers={headers}>
        <div>Test</div>
      </ApiProvider>,
    )

    expect(mockSDKHooksInstance.registerBeforeRequestHook).toHaveBeenCalled()

    const hookCalls = mockSDKHooksInstance.registerBeforeRequestHook.mock.calls
    expect(hookCalls).toHaveLength(2)

    const headerHook = requireDefined(hookCalls[1])[0] as {
      beforeRequest: (context: object, request: Request) => Request
    }

    const mockRequest = new Request('https://example.com')
    const mockContext = { operationID: 'test', baseURL: 'https://example.com' }

    const modifiedRequest = headerHook.beforeRequest(mockContext, mockRequest)

    expect(modifiedRequest.headers.get('X-API-Key')).toBe('test-key')
    expect(modifiedRequest.headers.get('Authorization')).toBe('Bearer token')
  })

  test('combines headers prop with custom hooks', () => {
    const headers = { 'X-API-Key': 'prop-key' }
    const customHook = {
      beforeRequest: vi.fn((context: object, request: Request) => {
        request.headers.set('X-Custom-Hook', 'hook-value')
        return request
      }),
    }

    render(
      <ApiProvider
        url="https://api.example.com"
        headers={headers}
        hooks={{ beforeRequest: [customHook] }}
      >
        <div>Test</div>
      </ApiProvider>,
    )

    expect(mockSDKHooksInstance.registerBeforeRequestHook).toHaveBeenCalledTimes(3)

    const mockRequest = new Request('https://example.com')
    const mockContext = { operationID: 'test', baseURL: 'https://example.com' }
    const headerHookCalls = mockSDKHooksInstance.registerBeforeRequestHook.mock.calls
    const headerHook = requireDefined(headerHookCalls[1])[0] as {
      beforeRequest: (context: object, request: Request) => Request
    }

    const afterHeaderHook = headerHook.beforeRequest(mockContext, mockRequest)
    const finalRequest = customHook.beforeRequest(mockContext, afterHeaderHook)

    expect(finalRequest.headers.get('X-API-Key')).toBe('prop-key')
    expect(finalRequest.headers.get('X-Custom-Hook')).toBe('hook-value')
  })

  test('works without hooks or headers', async () => {
    const { GustoEmbeddedCore } = await import('@gusto/embedded-api/core')

    render(
      <ApiProvider url="https://api.example.com">
        <div>Test</div>
      </ApiProvider>,
    )

    expect(GustoEmbeddedCore).toHaveBeenCalledWith({
      serverURL: 'https://api.example.com',
    })
  })

  test('always sets API version header to 2025-06-15', () => {
    render(
      <ApiProvider url="https://api.example.com">
        <div>Test</div>
      </ApiProvider>,
    )

    expect(mockSDKHooksInstance.registerBeforeRequestHook).toHaveBeenCalled()

    const hookCalls = mockSDKHooksInstance.registerBeforeRequestHook.mock.calls
    const apiVersionHook = requireDefined(hookCalls[0])[0] as {
      beforeRequest: (context: object, request: Request) => Request
    }

    const mockRequest = new Request('https://example.com')
    const mockContext = { operationID: 'test', baseURL: 'https://example.com' }

    const modifiedRequest = apiVersionHook.beforeRequest(mockContext, mockRequest)

    expect(modifiedRequest.headers.get('X-Gusto-API-Version')).toBe('2026-06-15')
  })

  test('always registers the built-in response hooks', () => {
    render(
      <ApiProvider url="https://api.example.com">
        <div>Test</div>
      </ApiProvider>,
    )

    expect(mockSDKHooksInstance.registerAfterSuccessHook.mock.calls).toEqual([
      [apiVersionMismatchHook],
      [earningTypeCategoryHook],
      [informationRequestEnumHook],
      [payrollDeductionAmountHook],
      [payrollOffCycleReasonEnumHook],
      [payScheduleCustomNameHook],
      [payScheduleAssignmentPreviewHook],
      [taxRequirementValidationHook],
    ])
    expect(mockSDKHooksInstance.registerAfterErrorHook.mock.calls).toEqual([
      [apiVersionMismatchHook],
    ])
  })
})
