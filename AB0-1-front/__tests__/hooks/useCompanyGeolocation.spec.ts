import { renderHook, act } from '@testing-library/react';
import { useCompanyGeolocation } from '@/hooks/useCompanyGeolocation';

describe('useCompanyGeolocation', () => {
  const originalGeolocation = navigator.geolocation;

  afterEach(() => {
    Object.defineProperty(navigator, 'geolocation', {
      configurable: true,
      value: originalGeolocation,
    });
  });

  it('rounds returned coordinates to 3 decimal places for privacy', async () => {
    const getCurrentPosition = jest.fn((success: PositionCallback) => {
      success({
        coords: {
          latitude: -27.5954123,
          longitude: -48.5480987,
          accuracy: 25,
          altitude: null,
          altitudeAccuracy: null,
          heading: null,
          speed: null,
        },
        timestamp: Date.now(),
      } as GeolocationPosition);
    });

    Object.defineProperty(navigator, 'geolocation', {
      configurable: true,
      value: { getCurrentPosition },
    });

    const { result } = renderHook(() => useCompanyGeolocation());

    let coords: { lat: number; lng: number } | undefined;
    await act(async () => {
      coords = await result.current.getCoordinates();
    });

    expect(coords).toEqual({ lat: -27.595, lng: -48.548 });
    expect(result.current.gpsError).toBeNull();
  });

  it('sets user-friendly error message and rejects with denied when permission is denied', async () => {
    const getCurrentPosition = jest.fn((_success: PositionCallback, error?: PositionErrorCallback) => {
      error?.({
        code: 1,
        message: 'User denied Geolocation',
        PERMISSION_DENIED: 1,
        POSITION_UNAVAILABLE: 2,
        TIMEOUT: 3,
      } as GeolocationPositionError);
    });

    Object.defineProperty(navigator, 'geolocation', {
      configurable: true,
      value: { getCurrentPosition },
    });

    const { result } = renderHook(() => useCompanyGeolocation());

    await act(async () => {
      await expect(result.current.getCoordinates()).rejects.toBe('denied');
    });

    expect(result.current.gpsError).toMatch(/Permita o acesso/i);

    act(() => {
      result.current.clearError();
    });
    expect(result.current.gpsError).toBeNull();
  });
});
