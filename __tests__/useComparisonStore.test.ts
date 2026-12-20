import { act, renderHook } from '@testing-library/react';
import { useComparisonStore } from '../stores/useComparisonStore';

describe('useComparisonStore', () => {
  beforeEach(() => {
    act(() => {
      useComparisonStore.getState().clear();
    });
  });

  it('starts with no selected assets', () => {
    const { result } = renderHook(() => useComparisonStore());
    expect(result.current.selectedAssets).toEqual([]);
  });

  it('adds an asset to the comparison selection', () => {
    const { result } = renderHook(() => useComparisonStore());

    act(() => {
      result.current.toggleAsset('BTC');
    });

    expect(result.current.selectedAssets).toEqual(['BTC']);
  });

  it('removes an asset when toggled twice', () => {
    const { result } = renderHook(() => useComparisonStore());

    act(() => {
      result.current.toggleAsset('ETH');
      result.current.toggleAsset('ETH');
    });

    expect(result.current.selectedAssets).toEqual([]);
  });

  it('supports comparing multiple assets side by side', () => {
    const { result } = renderHook(() => useComparisonStore());

    act(() => {
      result.current.toggleAsset('BTC');
      result.current.toggleAsset('ETH');
      result.current.toggleAsset('SOL');
    });

    expect(result.current.selectedAssets).toEqual(['BTC', 'ETH', 'SOL']);
  });

  it('clears all selected assets', () => {
    const { result } = renderHook(() => useComparisonStore());

    act(() => {
      result.current.toggleAsset('BTC');
      result.current.toggleAsset('ETH');
      result.current.clear();
    });

    expect(result.current.selectedAssets).toEqual([]);
  });
});
