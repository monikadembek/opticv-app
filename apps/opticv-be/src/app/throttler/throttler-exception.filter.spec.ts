import { ArgumentsHost } from '@nestjs/common';
import { ThrottlerException } from '@nestjs/throttler';
import { ThrottlerExceptionFilter } from './throttler-exception.filter';

const makeHost = (headers: Record<string, string>) => {
  const res = {
    getHeader: jest.fn((name: string) => headers[name]),
    status: jest.fn().mockReturnThis(),
    json: jest.fn(),
  };
  const host = {
    switchToHttp: () => ({ getResponse: () => res }),
  } as unknown as ArgumentsHost;
  return { host, res };
};

describe('ThrottlerExceptionFilter', () => {
  const filter = new ThrottlerExceptionFilter();

  it('uses the Retry-After value of the assist user bucket', () => {
    const { host, res } = makeHost({ 'Retry-After-assist-user': '1200' });

    filter.catch(new ThrottlerException(), host);

    expect(res.status).toHaveBeenCalledWith(429);
    expect(res.json).toHaveBeenCalledWith(
      expect.objectContaining({ retryAfter: 1200 }),
    );
  });

  it('uses the Retry-After value of the assist IP bucket', () => {
    const { host, res } = makeHost({ 'Retry-After-assist-ip': '30' });

    filter.catch(new ThrottlerException(), host);

    expect(res.json).toHaveBeenCalledWith(
      expect.objectContaining({ retryAfter: 30 }),
    );
  });

  it('falls back to 900 seconds when no Retry-After header is set', () => {
    const { host, res } = makeHost({});

    filter.catch(new ThrottlerException(), host);

    expect(res.json).toHaveBeenCalledWith(
      expect.objectContaining({ retryAfter: 900 }),
    );
  });
});
