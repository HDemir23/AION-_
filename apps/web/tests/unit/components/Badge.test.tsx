import { render, screen } from '@testing-library/react';
import { describe, it, expect } from 'vitest';
import { Badge } from '@/components/ui/Badge';

describe('Badge Component', () => {
  it('should render default badge', () => {
    render(<Badge>Default</Badge>);
    const badge = screen.getByText('Default');
    expect(badge).toBeInTheDocument();
  });

  it('should render with success variant', () => {
    render(<Badge variant="success">Success</Badge>);
    const badge = screen.getByText('Success');
    expect(badge).toHaveClass('border-[var(--accent-green)]', 'text-[var(--accent-green)]');
  });

  it('should render with warning variant', () => {
    render(<Badge variant="warning">Warning</Badge>);
    const badge = screen.getByText('Warning');
    expect(badge).toHaveClass('border-[var(--accent-yellow)]', 'text-[var(--accent-yellow)]');
  });

  it('should render with danger variant', () => {
    render(<Badge variant="danger">Danger</Badge>);
    const badge = screen.getByText('Danger');
    expect(badge).toHaveClass('border-[var(--accent-red)]', 'text-[var(--accent-red)]');
  });

  it('should render with info variant', () => {
    render(<Badge variant="info">Info</Badge>);
    const badge = screen.getByText('Info');
    expect(badge).toHaveClass('border-[var(--accent-blue)]', 'text-[var(--accent-blue)]');
  });

  it('should render children', () => {
    render(<Badge>Badge Text</Badge>);
    expect(screen.getByText('Badge Text')).toBeInTheDocument();
  });

  it('should apply custom className', () => {
    const { container } = render(
      <Badge className="custom-class">Custom Badge</Badge>
    );
    expect(container.firstChild).toHaveClass('custom-class');
  });
});
