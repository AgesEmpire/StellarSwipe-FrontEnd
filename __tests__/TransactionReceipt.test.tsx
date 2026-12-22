import React from 'react';
import { render, screen, fireEvent, waitFor } from '@testing-library/react';
import '@testing-library/jest-dom';
import TransactionReceipt from '@/components/swap/TransactionReceipt';

const mockTx = {
  hash: 'a1b2c3d4e5f6a1b2c3d4e5f6a1b2c3d4e5f6a1b2c3d4e5f6a1b2c3d4e5f6a1b2',
  inputAmount: '100.00',
  inputToken: 'XLM',
  outputAmount: '25.50',
  outputToken: 'USDC',
  fee: '0.00001',
};

describe('TransactionReceipt', () => {
  const onClose = jest.fn();

  beforeEach(() => {
    jest.clearAllMocks();
    Object.assign(navigator, {
      clipboard: { writeText: jest.fn().mockResolvedValue(undefined) },
    });
  });

  it('renders transaction details when open', () => {
    render(<TransactionReceipt transaction={mockTx} isOpen onClose={onClose} />);

    expect(screen.getByText('100.00 XLM')).toBeInTheDocument();
    expect(screen.getByText('25.50 USDC')).toBeInTheDocument();
    expect(screen.getByText('0.00001')).toBeInTheDocument();
    expect(screen.getByText(mockTx.hash)).toBeInTheDocument();
  });

  it('does not render when closed', () => {
    render(<TransactionReceipt transaction={mockTx} isOpen={false} onClose={onClose} />);
    expect(screen.queryByText(mockTx.hash)).not.toBeInTheDocument();
  });

  it('copies the transaction hash to clipboard', async () => {
    render(<TransactionReceipt transaction={mockTx} isOpen onClose={onClose} />);

    fireEvent.click(screen.getByLabelText('Copy transaction hash'));

    await waitFor(() => {
      expect(navigator.clipboard.writeText).toHaveBeenCalledWith(mockTx.hash);
    });
  });

  it('links to Stellar Expert in a new tab', () => {
    render(<TransactionReceipt transaction={mockTx} isOpen onClose={onClose} />);

    const link = screen.getByRole('link', { name: /view on stellar expert/i });
    expect(link).toHaveAttribute(
      'href',
      `https://stellar.expert/explorer/public/tx/${mockTx.hash}`
    );
    expect(link).toHaveAttribute('target', '_blank');
    expect(link).toHaveAttribute('rel', expect.stringContaining('noopener'));
  });

  it('calls onClose when close button is clicked', () => {
    render(<TransactionReceipt transaction={mockTx} isOpen onClose={onClose} />);

    fireEvent.click(screen.getByLabelText('Close'));
    expect(onClose).toHaveBeenCalledTimes(1);
  });

  it('calls onClose when backdrop is clicked', () => {
    render(<TransactionReceipt transaction={mockTx} isOpen onClose={onClose} />);

    fireEvent.click(screen.getByTestId('transaction-receipt-backdrop'));
    expect(onClose).toHaveBeenCalledTimes(1);
  });
});
