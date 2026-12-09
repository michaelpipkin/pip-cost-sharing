import { describe, it, expect, beforeEach, afterEach, vi } from 'vitest';
import { TestBed } from '@angular/core/testing';
import * as functionsModule from 'firebase/functions';
import { HelpService } from './help.service';

const mockFunctions = {};
const SUBMITTED = {
  number: 42,
  url: 'https://github.com/michaelpipkin/pip-cost-sharing/issues/42',
};

describe('HelpService', () => {
  let service: HelpService;
  let fetchSpy: ReturnType<typeof vi.spyOn>;
  let httpsCallableSpy: ReturnType<typeof vi.spyOn>;
  let callableFn: ReturnType<typeof vi.fn>;

  beforeEach(() => {
    TestBed.configureTestingModule({
      providers: [
        HelpService,
        { provide: functionsModule.getFunctions, useValue: mockFunctions },
      ],
    });
    service = TestBed.inject(HelpService);
    fetchSpy = vi.spyOn(globalThis, 'fetch');
    callableFn = vi.fn().mockResolvedValue({ data: SUBMITTED });
    httpsCallableSpy = vi
      .spyOn(functionsModule, 'httpsCallable')
      .mockReturnValue(callableFn as any);
  });

  afterEach(() => {
    vi.restoreAllMocks();
  });

  describe('submitIssue', () => {
    it('should send the report to the submitIssue callable and return the created issue', async () => {
      const result = await service.submitIssue('T', 'B', 'user@example.com');

      expect(httpsCallableSpy).toHaveBeenCalledWith(
        mockFunctions,
        'submitIssue'
      );
      expect(callableFn.mock.calls[0]?.[0]).toStrictEqual({
        title: 'T',
        body: 'B',
        email: 'user@example.com',
      });
      expect(result).toEqual(SUBMITTED);
    });

    it.each([undefined, ''])(
      'should leave the email out of the payload when it is %j',
      async (email) => {
        await service.submitIssue('T', 'B', email);

        expect(callableFn.mock.calls[0]?.[0]).toStrictEqual({
          title: 'T',
          body: 'B',
        });
      }
    );

    // The browser used to call the GitHub API itself, with a token that
    // shipped in the bundle. It must only ever talk to the callable.
    it('should never call GitHub from the browser', async () => {
      await service.submitIssue('T', 'B');

      expect(fetchSpy).not.toHaveBeenCalled();
    });

    it('should propagate errors from the callable', async () => {
      callableFn.mockRejectedValueOnce(new Error('Callable failed'));

      await expect(service.submitIssue('T', 'B')).rejects.toThrow(
        'Callable failed'
      );
    });
  });
});
