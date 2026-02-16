import { render, screen, waitFor, act } from '@testing-library/react';
import { describe, it, expect, beforeEach, vi } from 'vitest';
import WalletConnection from '@/components/WalletConnection';

// Mock the wallet store
const mockConnect = vi.fn();
const mockDisconnect = vi.fn();

let mockStoreState = {
  address: null as string | null,
  balance: '0.0',
  isConnected: false,
  isLoading: false,
  connect: mockConnect,
  disconnect: mockDisconnect,
  fetchBalance: vi.fn(),
  checkConnection: vi.fn(),
};

vi.mock('@/lib/store/wallet', () => ({
  useWalletStore: () => mockStoreState,
}));

// Mock navigator.clipboard
Object.assign(navigator, {
  clipboard: {
    writeText: vi.fn(),
  },
});

// Mock alert
vi.stubGlobal('alert', vi.fn());

describe('WalletConnection Component', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mockStoreState = {
      address: null,
      balance: '0.0',
      isConnected: false,
      isLoading: false,
      connect: mockConnect,
      disconnect: mockDisconnect,
      fetchBalance: vi.fn(),
      checkConnection: vi.fn(),
    };
  });

  it('should render wallet connection component', async () => {
    await act(async () => {
      render(<WalletConnection />);
    });
    expect(screen.getByText('Wallet')).toBeInTheDocument();
  });

  it('should show "Not Connected" badge initially', async () => {
    await act(async () => {
      render(<WalletConnection />);
    });
    expect(screen.getByText('Disconnected')).toBeInTheDocument();
  });

  it('should call connect when button is clicked', async () => {
    await act(async () => {
      render(<WalletConnection />);
    });

    await act(async () => {
      screen.getByText('Connect Wallet').click();
    });

    expect(mockConnect).toHaveBeenCalled();
  });

  it('should show wallet address when connected', async () => {
    mockStoreState = {
      ...mockStoreState,
      address: '0x4be94d5e5f3e4b1c55c6eb78e18aa3e3810ef5a94fad5f8b08b89c6eae0ac8fc',
      isConnected: true,
      balance: '12.5',
    };

    await act(async () => {
      render(<WalletConnection />);
    });

    await waitFor(() => {
      expect(screen.getByText(/0x4be9/)).toBeInTheDocument();
    });
  });

  it('should show "Connected" badge when connected', async () => {
    mockStoreState = {
      ...mockStoreState,
      address: '0x4be94d5e5f3e4b1c55c6eb78e18aa3e3810ef5a94fad5f8b08b89c6eae0ac8fc',
      isConnected: true,
    };

    await act(async () => {
      render(<WalletConnection />);
    });

    await waitFor(() => {
      expect(screen.getByText('Connected')).toBeInTheDocument();
    });
  });

  it('should call disconnect when disconnect button is clicked', async () => {
    mockStoreState = {
      ...mockStoreState,
      address: '0x4be94d5e5f3e4b1c55c6eb78e18aa3e3810ef5a94fad5f8b08b89c6eae0ac8fc',
      isConnected: true,
    };

    await act(async () => {
      render(<WalletConnection />);
    });

    await act(async () => {
      screen.getByText('Disconnect').click();
    });

    expect(mockDisconnect).toHaveBeenCalled();
  });

  it('should show network name when connected', async () => {
    mockStoreState = {
      ...mockStoreState,
      address: '0x4be94d5e5f3e4b1c55c6eb78e18aa3e3810ef5a94fad5f8b08b89c6eae0ac8fc',
      isConnected: true,
    };

    await act(async () => {
      render(<WalletConnection />);
    });

    await waitFor(() => {
      expect(screen.getByText('Monad Testnet')).toBeInTheDocument();
    });
  });

  it('should show balance when connected', async () => {
    mockStoreState = {
      ...mockStoreState,
      address: '0x4be94d5e5f3e4b1c55c6eb78e18aa3e3810ef5a94fad5f8b08b89c6eae0ac8fc',
      isConnected: true,
      balance: '42.1234',
    };

    await act(async () => {
      render(<WalletConnection />);
    });

    await waitFor(() => {
      expect(screen.getByText(/42.1234 MON/)).toBeInTheDocument();
    });
  });
});
